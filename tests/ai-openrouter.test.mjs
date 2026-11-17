import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

const ai = await import('../src/lib/ai.ts');
const originalFetch = globalThis.fetch;
const originalEnv = { ...process.env };

const structuredSchema = {
  type: 'OBJECT',
  properties: {
    name: { type: 'STRING', minLength: 1 },
    company: { type: 'STRING' },
    score: { type: 'NUMBER', minimum: 0, maximum: 10 },
    active: { type: 'BOOLEAN' },
    tags: { type: 'ARRAY', minItems: 1, maxItems: 2, items: { type: 'STRING', maxLength: 8 } },
    meta: {
      type: 'OBJECT',
      properties: { id: { type: 'INTEGER' }, note: { type: 'STRING' } },
      required: ['id']
    }
  },
  required: ['name', 'score', 'active', 'tags', 'meta']
};

const jsonResponse = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers }
  });

const openRouterResponse = (content, finishReason = 'stop', status = 200) =>
  jsonResponse(
    status === 200
      ? {
          model: 'inclusionai/ling-3.2-flash:free',
          provider: { id: 'test-provider' },
          choices: [{ finish_reason: finishReason, message: { content } }]
        }
      : { error: { message: 'test provider error' } },
    status
  );

before(() => {
  process.env.OPENROUTER_API_KEY = 'test-openrouter';
  process.env.OPENROUTER_MODEL = 'inclusionai/ling-3.2-flash:free';
  process.env.GEMINI_API_KEY = '';
  process.env.GROQ_API_KEY = '';
  process.env.MISTRAL_API_KEY = '';
});

after(() => {
  globalThis.fetch = originalFetch;
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
});

test('generateText accepts a stopped non-empty response', async () => {
  globalThis.fetch = async () => openRouterResponse('hello');
  assert.equal(await ai.generateText('hello', false, 'openrouter'), 'hello');
});

test('generateText accepts valid content when optional response metadata is absent', async () => {
  globalThis.fetch = async () => jsonResponse({
    choices: [{ message: { content: 'hello without metadata' } }]
  });
  assert.equal(await ai.generateText('hello', false, 'openrouter'), 'hello without metadata');
});

test('OpenRouter retries one short-hint 429 and then succeeds', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls === 1) {
      return jsonResponse(
        { error: { message: 'temporary capacity', code: 'rate_limit' } },
        429,
        { 'retry-after': '0' }
      );
    }
    return openRouterResponse('recovered');
  };
  assert.equal(await ai.generateText('hello', false, 'openrouter'), 'recovered');
  assert.equal(calls, 2);
});

test('OpenRouter does not retry a 429 without a bounded retry hint', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return jsonResponse(
      { error: { message: 'persistent capacity', code: 'rate_limit' } },
      429
    );
  };
  await assert.rejects(
    () => ai.generateText('hello', false, 'openrouter'),
    /OpenRouter API Error: 429 code=rate_limit/
  );
  assert.equal(calls, 1);
});

test('generateText rejects empty, non-stop, HTTP and timeout responses', async (t) => {
  await t.test('empty response', async () => {
    globalThis.fetch = async () => openRouterResponse('');
    await assert.rejects(() => ai.generateText('hello', false, 'openrouter'), /empty content/);
  });
  await t.test('truncated response', async () => {
    globalThis.fetch = async () => openRouterResponse('{', 'length');
    await assert.rejects(() => ai.generateText('hello', false, 'openrouter'), /non-STOP/);
  });
  for (const status of [400, 429]) {
    await t.test(`HTTP ${status}`, async () => {
      globalThis.fetch = async () => openRouterResponse('', 'stop', status);
      await assert.rejects(() => ai.generateText('hello', false, 'openrouter'), new RegExp(`OpenRouter API Error: ${status}`));
    });
  }
  await t.test('timeout', async () => {
    globalThis.fetch = async () => {
      throw new DOMException('The operation was aborted', 'TimeoutError');
    };
    await assert.rejects(() => ai.generateText('hello', false, 'openrouter'), /aborted/);
  });
});

test('OpenRouter timeout is reported as a first-attempt failure', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  };
  await assert.rejects(
    () => ai.generateText('hello', false, 'openrouter'),
    /OpenRouter request failed on attempt 1 .*aborted due to timeout/
  );
  assert.equal(calls, 1);
});

test('429 retry timeout is bounded to the original request budget', async () => {
  let calls = 0;
  globalThis.fetch = async (_url, init) => {
    calls++;
    assert.ok(init.signal);
    if (calls === 1) {
      return jsonResponse(
        { error: { message: 'temporary capacity' } },
        429,
        { 'retry-after': '0' }
      );
    }
    throw new DOMException('The operation was aborted during retry', 'TimeoutError');
  };
  await assert.rejects(
    () => ai.generateText('hello', false, 'openrouter'),
    /OpenRouter request failed on attempt 2 .*aborted during retry/
  );
  assert.equal(calls, 2);
});

test('OpenRouter timeout falls back to Groq', async () => {
  process.env.GROQ_API_KEY = 'test-groq';
  let openRouterCalls = 0;
  globalThis.fetch = async (url) => {
    if (String(url).includes('openrouter')) {
      openRouterCalls++;
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    }
    return jsonResponse({ choices: [{ message: { content: 'groq fallback' } }] });
  };
  assert.equal(await ai.generateText('hello', true, 'openrouter'), 'groq fallback');
  assert.equal(openRouterCalls, 1);
  process.env.GROQ_API_KEY = '';
});

test('structured generation preserves attempt-specific timeout diagnostics', async () => {
  process.env.GROQ_API_KEY = '';
  globalThis.fetch = async () => {
    throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  };
  await assert.rejects(
    () => ai.generateStructuredData('extract', false, structuredSchema, 'openrouter'),
    /OpenRouter request failed on attempt 1 .*aborted due to timeout/
  );
});

test('generateStructuredData preserves optional fields as nullable strict properties', async () => {
  let request;
  globalThis.fetch = async (_url, init) => {
    request = JSON.parse(init.body);
    return openRouterResponse(JSON.stringify({
      name: 'Recruiter',
      company: '',
      score: 8,
      active: true,
      tags: ['web'],
      meta: { id: 3 }
    }));
  };
  const result = await ai.generateStructuredData('extract', true, structuredSchema, 'openrouter');
  assert.equal(result.company, '');
  const normalized = request.response_format.json_schema.schema;
  assert.deepEqual(normalized.required.sort(), Object.keys(structuredSchema.properties).sort());
  assert.deepEqual(normalized.properties.company.anyOf, [{ type: 'string' }, { type: 'null' }]);
  assert.equal(normalized.properties.meta.additionalProperties, false);
  assert.deepEqual(normalized.properties.meta.required, ['id', 'note']);
  assert.deepEqual(normalized.properties.meta.properties.note.anyOf, [{ type: 'string' }, { type: 'null' }]);
});

test('generateStructuredData validates content when finish metadata is absent', async () => {
  globalThis.fetch = async () => jsonResponse({
    choices: [{
      message: {
        content: JSON.stringify({
          name: 'Recruiter',
          company: '',
          score: 8,
          active: true,
          tags: ['web'],
          meta: { id: 3 }
        })
      }
    }]
  });
  const result = await ai.generateStructuredData('extract', false, structuredSchema, 'openrouter');
  assert.equal(result.name, 'Recruiter');
});

test('non-OpenRouter providers may omit optional top-level and nested fields', async () => {
  let openRouterCalls = 0;
  globalThis.fetch = async (url) => {
    if (String(url).includes('openrouter')) {
      openRouterCalls++;
      return openRouterResponse('', 'stop', 400);
    }
    return jsonResponse({
      candidates: [{
        finishReason: 'STOP',
        content: {
          parts: [{
            text: JSON.stringify({
              name: 'Recruiter',
              score: 8,
              active: true,
              tags: ['web'],
              meta: { id: 3 }
            })
          }]
        }
      }]
    });
  };
  process.env.GEMINI_API_KEY = 'test-gemini';
  const result = await ai.generateStructuredData('extract', true, structuredSchema, 'openrouter');
  assert.equal(result.company, undefined);
  assert.equal(result.meta.note, undefined);
  assert.equal(openRouterCalls, 1);
  process.env.GEMINI_API_KEY = '';
});

test('generateStructuredData accepts an explicitly allowed empty optional string', async () => {
  globalThis.fetch = async () => openRouterResponse(JSON.stringify({
    name: 'Recruiter',
    company: '',
    score: 8,
    active: true,
    tags: ['web'],
    meta: { id: 3 }
  }));
  const result = await ai.generateStructuredData('extract', true, structuredSchema, 'openrouter');
  assert.equal(result.company, '');
});

test('application validation rejects missing required fields but allows permitted empty objects and null roots', async () => {
  globalThis.fetch = async () => openRouterResponse(JSON.stringify({ score: 8 }));
  await assert.rejects(
    () => ai.generateStructuredData('extract', false, structuredSchema, 'openrouter'),
    /missing required field/
  );

  globalThis.fetch = async () => openRouterResponse('{}');
  const emptyObject = await ai.generateStructuredData(
    'extract',
    false,
    { type: 'OBJECT', properties: {}, required: [] },
    'openrouter'
  );
  assert.deepEqual(emptyObject, {});

  globalThis.fetch = async () => openRouterResponse('null');
  const nullRoot = await ai.generateStructuredData(
    'extract',
    false,
    { type: ['NULL'] },
    'openrouter'
  );
  assert.equal(nullRoot, null);
});

test('generateStructuredData rejects invalid JSON and schema values then falls back', async () => {
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls++;
    if (String(url).includes('openrouter')) {
      return openRouterResponse('{"name":');
    }
    return jsonResponse({
      candidates: [{
        finishReason: 'STOP',
        content: { parts: [{ text: JSON.stringify({ results: [] }) }] }
      }]
    });
  };
  process.env.GEMINI_API_KEY = 'test-gemini';
  assert.deepEqual(await ai.generateStructuredData('extract', true, undefined, 'openrouter'), { results: [] });
  assert.ok(calls >= 2);
  process.env.GEMINI_API_KEY = '';

  globalThis.fetch = async () => openRouterResponse(JSON.stringify({
    name: 'Recruiter',
    company: '',
    score: 'bad',
    active: true,
    tags: ['web'],
    meta: { id: 3 }
  }));
  await assert.rejects(() => ai.generateStructuredData('extract', false, structuredSchema, 'openrouter'), /has type/);
});

test('extractFromImage sends image input and accepts structured output', async () => {
  let request;
  globalThis.fetch = async (_url, init) => {
    request = JSON.parse(init.body);
    return openRouterResponse('{"leads":[]}');
  };
  assert.deepEqual(
    await ai.extractFromImage('aGVsbG8=', 'image/png', 'extract', true, 'openrouter'),
    { leads: [] }
  );
  assert.equal(request.messages[0].content[1].type, 'image_url');
});
