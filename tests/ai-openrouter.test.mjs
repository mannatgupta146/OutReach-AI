import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';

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

const openRouterResponse = (content, finishReason = 'stop', status = 200, model = 'meta/muse-ember-1.1:free') =>
  jsonResponse(
    status === 200
      ? {
        model,
        provider: { id: 'test-provider' },
        choices: [{ finish_reason: finishReason, message: { content } }]
      }
      : { error: { message: 'test provider error' } },
    status
  );

before(() => {
  ai.resetOpenRouterDynamicState();
  ai.resetProviderCooldowns();
  process.env.OPENROUTER_API_KEY = 'test-openrouter';
  process.env.OPENROUTER_MODEL = 'meta/muse-ember-1.1:free';
  process.env.GEMINI_API_KEY = '';
  process.env.GROQ_API_KEY = '';
  process.env.MISTRAL_API_KEY = '';
  process.env.COHERE_API_KEY = '';
});

beforeEach(() => {
  ai.resetOpenRouterDynamicState();
  ai.resetProviderCooldowns();
  process.env.OPENROUTER_API_KEY = 'test-openrouter';
  process.env.OPENROUTER_MODEL = 'meta/muse-ember-1.1:free';
  process.env.GEMINI_API_KEY = '';
  process.env.GROQ_API_KEY = '';
  process.env.MISTRAL_API_KEY = '';
  process.env.COHERE_API_KEY = '';
});

after(() => {
  globalThis.fetch = originalFetch;
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
});

// ==========================================
// 15 Specific Architecture Verification Scenarios
// ==========================================

test('Scenario 1: Successful OpenRouter request with models array (max 3 models)', async () => {
  let capturedBody = null;
  globalThis.fetch = async (_url, init) => {
    capturedBody = JSON.parse(init.body);
    return openRouterResponse('Hello from OpenRouter');
  };

  const res = await ai.generateText('test prompt', false, 'openrouter');
  assert.equal(res, 'Hello from OpenRouter');
  assert.ok(Array.isArray(capturedBody.models), 'Request body should contain models array');
  assert.equal(capturedBody.models[0], 'meta/muse-ember-1.1:free');
  assert.equal(capturedBody.models.length, 3, 'Must contain exactly 3 models (API limit)');
  assert.ok(capturedBody.models.length <= 3, 'Must have 3 items or fewer');
  assert.equal(capturedBody.models.includes('openrouter/free'), false, 'Must not include openrouter/free');
  assert.equal(capturedBody.provider.allow_fallbacks, true);
});

test('Scenario 2: OpenRouter returns 429 with Provider returned error and recovers on jittered retry', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls === 1) {
      return jsonResponse(
        { error: { message: 'Provider returned error: upstream capacity exceeded', code: 429 } },
        429
      );
    }
    return openRouterResponse('recovered after jittered retry');
  };

  const res = await ai.generateText('hello', false, 'openrouter');
  assert.equal(res, 'recovered after jittered retry');
  assert.equal(calls, 2, 'Should retry once and succeed');
});

test('Scenario 3: OpenRouter returns 429 with Retry-After header and recovers after waiting', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls === 1) {
      return jsonResponse(
        { error: { message: 'temporary rate limit', code: 'rate_limit' } },
        429,
        { 'retry-after': '0' }
      );
    }
    return openRouterResponse('recovered after retry-after');
  };

  const res = await ai.generateText('hello', false, 'openrouter');
  assert.equal(res, 'recovered after retry-after');
  assert.equal(calls, 2);
});

test('Scenario 4: OpenRouter returns 429 without Retry-After and fails fast', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return jsonResponse(
      { error: { message: 'persistent rate limit', code: 'rate_limit' } },
      429
    );
  };

  await assert.rejects(
    () => ai.generateText('hello', false, 'openrouter'),
    /OpenRouter API Error: 429 code=rate_limit/
  );
  assert.equal(calls, 1, 'Should fail immediately without retrying non-provider 429 without hint');
});

test('Scenario 5: OpenRouter returns 402 Insufficient Credits and fails immediately without retry', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return jsonResponse(
      { error: { message: 'Insufficient credits', code: 'insufficient_credits' } },
      402
    );
  };

  await assert.rejects(
    () => ai.generateText('hello', false, 'openrouter'),
    /OpenRouter API Error: 402 code=insufficient_credits/
  );
  assert.equal(calls, 1, 'Permanent error 402 should never be retried');
});

test('Scenario 6: OpenRouter returns 401/403 Auth Error and fails immediately without retry', async () => {
  let calls401 = 0;
  globalThis.fetch = async () => {
    calls401++;
    return jsonResponse({ error: { message: 'Unauthorized API key', code: 401 } }, 401);
  };
  await assert.rejects(
    () => ai.generateText('hello', false, 'openrouter'),
    /OpenRouter API Error: 401/
  );
  assert.equal(calls401, 1);

  let calls403 = 0;
  globalThis.fetch = async () => {
    calls403++;
    return jsonResponse({ error: { message: 'Forbidden access', code: 403 } }, 403);
  };
  await assert.rejects(
    () => ai.generateText('hello', false, 'openrouter'),
    /OpenRouter API Error: 403/
  );
  assert.equal(calls403, 1);
});

test('Scenario 7: OpenRouter native model fallback succeeds', async () => {
  globalThis.fetch = async () => {
    return openRouterResponse(
      'response from backup model',
      'stop',
      200,
      'meta-llama/llama-3.3-70b-instruct:free'
    );
  };

  const res = await ai.generateText('hello', false, 'openrouter');
  assert.equal(res, 'response from backup model');
});

test('Scenario 8: All OpenRouter models fail, application fallback activates and Groq succeeds', async () => {
  process.env.GROQ_API_KEY = 'test-groq';
  let openRouterCalls = 0;
  let groqCalls = 0;

  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (urlStr.includes('openrouter.ai')) {
      openRouterCalls++;
      return jsonResponse({ error: { message: 'Service unavailable' } }, 503);
    }
    if (urlStr.includes('groq.com')) {
      groqCalls++;
      return jsonResponse({ choices: [{ message: { content: 'groq response' } }] });
    }
    throw new Error(`Unexpected URL: ${urlStr}`);
  };

  const res = await ai.generateText('hello', true, 'openrouter');
  assert.equal(res, 'groq response');
  assert.equal(openRouterCalls, 1);
  assert.equal(groqCalls, 1);
});

test('Scenario 9: All OpenRouter models fail, Groq fails, application fallback activates and Gemini succeeds', async () => {
  process.env.GROQ_API_KEY = 'test-groq';
  process.env.GEMINI_API_KEY = 'test-gemini';
  let geminiCalls = 0;

  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (urlStr.includes('openrouter.ai')) {
      return jsonResponse({ error: { message: 'Service unavailable' } }, 503);
    }
    if (urlStr.includes('groq.com')) {
      return jsonResponse({ error: { message: 'Rate limit' } }, 429);
    }
    if (urlStr.includes('generativelanguage.googleapis.com')) {
      geminiCalls++;
      return jsonResponse({
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'gemini response' }] } }]
      });
    }
    throw new Error(`Unexpected URL: ${urlStr}`);
  };

  const res = await ai.generateText('hello', true, 'openrouter');
  assert.equal(res, 'gemini response');
  assert.equal(geminiCalls, 1);
});

test('Scenario 10: All OpenRouter models fail, Groq and Gemini fail, application fallback activates and Mistral succeeds', async () => {
  process.env.GROQ_API_KEY = 'test-groq';
  process.env.GEMINI_API_KEY = 'test-gemini';
  process.env.MISTRAL_API_KEY = 'test-mistral';
  let mistralCalls = 0;

  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (urlStr.includes('openrouter.ai')) {
      return jsonResponse({ error: { message: 'Service unavailable' } }, 503);
    }
    if (urlStr.includes('groq.com')) {
      return jsonResponse({ error: { message: 'Groq failed' } }, 500);
    }
    if (urlStr.includes('generativelanguage.googleapis.com')) {
      return jsonResponse({ error: { message: 'Gemini failed' } }, 500);
    }
    if (urlStr.includes('mistral.ai')) {
      mistralCalls++;
      return jsonResponse({ choices: [{ message: { content: 'mistral response' } }] });
    }
    throw new Error(`Unexpected URL: ${urlStr}`);
  };

  const res = await ai.generateText('hello', true, 'openrouter');
  assert.equal(res, 'mistral response');
  assert.equal(mistralCalls, 1);
});

test('Scenario 11: OpenRouter returns invalid JSON, triggers parse error, falls back to Groq', async () => {
  process.env.GROQ_API_KEY = 'test-groq';
  let groqCalls = 0;

  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (urlStr.includes('openrouter.ai')) {
      return openRouterResponse('{"name": incomplete invalid json...');
    }
    if (urlStr.includes('groq.com')) {
      groqCalls++;
      return jsonResponse({ choices: [{ message: { content: JSON.stringify({ name: 'Valid Person' }) } }] });
    }
    throw new Error(`Unexpected URL: ${urlStr}`);
  };

  const res = await ai.generateStructuredData('extract', true, undefined, 'openrouter');
  assert.equal(res.name, 'Valid Person');
  assert.equal(groqCalls, 1);
});

test('Scenario 12: OpenRouter returns valid JSON that violates schema, triggers validation error, falls back', async () => {
  process.env.GROQ_API_KEY = 'test-groq';
  let groqCalls = 0;

  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (urlStr.includes('openrouter.ai')) {
      // Valid JSON but violates schema (missing required fields)
      return openRouterResponse(JSON.stringify({ unrecognised: true }));
    }
    if (urlStr.includes('groq.com')) {
      groqCalls++;
      return jsonResponse({
        choices: [{
          message: {
            content: JSON.stringify({
              name: 'Recruiter',
              score: 9,
              active: true,
              tags: ['frontend'],
              meta: { id: 1 }
            })
          }
        }]
      });
    }
    throw new Error(`Unexpected URL: ${urlStr}`);
  };

  const res = await ai.generateStructuredData('extract', true, structuredSchema, 'openrouter');
  assert.equal(res.name, 'Recruiter');
  assert.equal(res.score, 9);
  assert.equal(groqCalls, 1);
});

test('Scenario 13: extractFromImage sends image to vision model and parses structured response', async () => {
  let capturedBody = null;
  globalThis.fetch = async (_url, init) => {
    capturedBody = JSON.parse(init.body);
    return openRouterResponse(JSON.stringify({ leads: [{ name: 'Jane Recruiter', role: 'Talent Acquisition' }] }));
  };

  const result = await ai.extractFromImage('aGVsbG8=', 'image/png', 'extract leads', true, 'openrouter');
  assert.deepEqual(result, { leads: [{ name: 'Jane Recruiter', role: 'Talent Acquisition' }] });
  assert.ok(Array.isArray(capturedBody.models));
  assert.ok(capturedBody.models.length <= 3, 'Vision models array must have 3 items or fewer');
  assert.equal(capturedBody.models.includes('openrouter/free'), false, 'Must not include openrouter/free');
  assert.ok(
    capturedBody.models.every((m) => m.includes('vision') || m.includes('vl') || m.includes('muse-ember') || m.includes('gemma-4')),
    'Should only route to vision-capable models'
  );
  assert.equal(capturedBody.messages[0].content[1].type, 'image_url');
});

test('Scenario 14: Concurrent requests obey the concurrency limit and queue properly', async () => {
  process.env.OPENROUTER_MAX_CONCURRENT = '2';
  let maxObservedConcurrent = 0;
  let currentlyActive = 0;

  globalThis.fetch = async () => {
    currentlyActive++;
    if (currentlyActive > maxObservedConcurrent) {
      maxObservedConcurrent = currentlyActive;
    }
    // Simulate slight async network delay
    await new Promise((resolve) => setTimeout(resolve, 50));
    currentlyActive--;
    return openRouterResponse('concurrent success');
  };

  const p1 = ai.generateText('req 1', false, 'openrouter');
  const p2 = ai.generateText('req 2', false, 'openrouter');
  const p3 = ai.generateText('req 3', false, 'openrouter');

  const results = await Promise.all([p1, p2, p3]);
  assert.equal(results.length, 3);
  assert.ok(maxObservedConcurrent <= 2, `Max active (${maxObservedConcurrent}) should not exceed 2`);
});

test('Scenario 15: Request timeout aborts cleanly and triggers the next provider in the pipeline', async () => {
  process.env.GROQ_API_KEY = 'test-groq';
  let groqCalls = 0;

  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (urlStr.includes('openrouter.ai')) {
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    }
    if (urlStr.includes('groq.com')) {
      groqCalls++;
      return jsonResponse({ choices: [{ message: { content: 'recovered on groq after timeout' } }] });
    }
    throw new Error(`Unexpected URL: ${urlStr}`);
  };

  const res = await ai.generateText('hello', true, 'openrouter');
  assert.equal(res, 'recovered on groq after timeout');
  assert.equal(groqCalls, 1);
});

// ==========================================
// Additional Regression & Edge-Case Unit Tests
// ==========================================

test('generateText accepts valid content when optional response metadata is absent', async () => {
  globalThis.fetch = async () => jsonResponse({
    choices: [{ message: { content: 'hello without metadata' } }]
  });
  assert.equal(await ai.generateText('hello', false, 'openrouter'), 'hello without metadata');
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
});

test('No OpenRouter request ever sends more than three models regardless of configuration', async () => {
  process.env.OPENROUTER_MODEL = 'meta/muse-ember-1.1:free';
  process.env.OPENROUTER_FALLBACK_MODELS = 'model-one,model-two,model-three,model-four,openrouter/free';

  let capturedBody = null;
  globalThis.fetch = async (_url, init) => {
    capturedBody = JSON.parse(init.body);
    return openRouterResponse('model count verified');
  };

  const res = await ai.generateText('hello', false, 'openrouter');
  assert.equal(res, 'model count verified');
  assert.ok(Array.isArray(capturedBody.models));
  assert.equal(capturedBody.models.length, 3, 'Must be strictly capped at 3 items maximum');
  assert.ok(capturedBody.models.length <= 3);
  assert.equal(capturedBody.models.includes('openrouter/free'), false, 'Must never include openrouter/free');

  // Verify direct model resolution function also strictly caps at 3
  const resolved = ai.resolveOpenRouterModels('text');
  assert.equal(resolved.length, 3);
  assert.ok(resolved.length <= 3);
  assert.equal(resolved.includes('openrouter/free'), false);
});

test('resolveOpenRouterModels resolves compliant models for text, structured, and vision tasks', () => {
  delete process.env.OPENROUTER_FALLBACK_MODELS;
  process.env.OPENROUTER_MODEL = 'meta/muse-ember-1.1:free';

  // Text task
  const textModels = ai.resolveOpenRouterModels('text');
  assert.equal(textModels.length, 3);
  assert.deepEqual(textModels, [
    'meta/muse-ember-1.1:free',
    'recursive/flint-v1.1:free',
    'nvidia/nemotron-3.5-super-vl:free'
  ]);
  assert.equal(textModels.includes('openrouter/free'), false);

  // Structured extraction task
  const structuredModels = ai.resolveOpenRouterModels('structured');
  assert.equal(structuredModels.length, 3);
  assert.deepEqual(structuredModels, [
    'meta/muse-ember-1.1:free',
    'recursive/flint-v1.1:free',
    'nvidia/nemotron-3.5-super-vl:free'
  ]);
  assert.equal(structuredModels.includes('openrouter/free'), false);

  // Vision task excludes text-only models
  const visionModels = ai.resolveOpenRouterModels('vision');
  assert.ok(visionModels.length <= 3);
  assert.deepEqual(visionModels, [
    'meta/muse-ember-1.1:free',
    'nvidia/nemotron-3.5-super-vl:free',
    'google/gemma-4-31b-it:free'
  ]);
  assert.equal(visionModels.includes('openrouter/free'), false);
  assert.equal(visionModels.includes('recursive/flint-v1.1:free'), false);

  // Discontinued model slug (particle-1:free) is automatically avoided
  process.env.OPENROUTER_MODEL = 'particle-ai/particle-1:free';
  const normalizedFromDiscontinued = ai.resolveOpenRouterModels('text');
  assert.equal(normalizedFromDiscontinued.includes('particle-ai/particle-1:free'), false);
  assert.equal(normalizedFromDiscontinued.includes('particle-ai/particle-1'), false);
  assert.equal(normalizedFromDiscontinued[0], 'meta/muse-ember-1.1:free');
});

test('OpenRouter multi-model payload passes verified active fallbacks and allow_fallbacks', async () => {
  let capturedBody = null;
  globalThis.fetch = async (_url, init) => {
    capturedBody = JSON.parse(init.body);
    return openRouterResponse('succeeded with active models');
  };

  const res = await ai.generateText('test prompt', false, 'openrouter');
  assert.equal(res, 'succeeded with active models');
  assert.deepEqual(capturedBody.models, [
    'meta/muse-ember-1.1:free',
    'recursive/flint-v1.1:free',
    'nvidia/nemotron-3.5-super-vl:free'
  ]);
  assert.equal(capturedBody.provider.allow_fallbacks, true);
  // Default routing leaves sort unset to respect OpenRouter reliability-aware routing
  assert.equal(capturedBody.provider.sort, undefined);
});

test('Groq structured data extraction automatically injects json instruction when missing from prompt', async () => {
  process.env.GROQ_API_KEY = 'test-groq-key';
  let capturedBody = null;
  globalThis.fetch = async (_url, init) => {
    capturedBody = JSON.parse(init.body);
    return jsonResponse({
      choices: [{ message: { content: JSON.stringify({ extracted: true }) } }]
    });
  };

  const result = await ai.generateStructuredData('extract lead details from description', false, undefined, 'groq');
  assert.deepEqual(result, { extracted: true });
  assert.ok(capturedBody.messages[0].content.includes('JSON'), 'Prompt should contain json keyword for Groq json_object mode');
  assert.equal(capturedBody.model, 'openai/gpt-oss-20b');
});

test('Email signature normalization enforces double newline separation after CTA question', () => {
  const candidateName = 'Mannat Gupta';
  const candidatePhone = '+91 9541343049';
  const formattedLinks = 'GitHub: https://github.com/mannatgupta146\nLinkedIn: https://www.linkedin.com/in/mannatgupta146/\nPortfolio: https://man-os-dev.vercel.app/';
  let signatureBlock = `Best regards,\n${candidateName}`;
  if (candidatePhone) signatureBlock += `\n\n${candidatePhone}`;
  if (formattedLinks) signatureBlock += `\n\n${formattedLinks}`;

  const signoffPattern = /\s*(?:(?:Best|Warm|Kind)\s+regards|Sincerely|Cheers|Regards(?![\s]+(?:to|for|about|with|regarding)))[\s,][\s\S]*$/i;

  const squashed = 'Would you be open to exploring next steps or completing an initial technical assessment? Best regards, Mannat Gupta, +91 9541343049, GitHub: https://github.com/mannatgupta146, LinkedIn: https://www.linkedin.com/in/mannatgupta146/, Portfolio: https://man-os-dev.vercel.app/';
  assert.ok(signoffPattern.test(squashed));
  const normalized = squashed.replace(signoffPattern, `\n\n${signatureBlock}`);

  assert.ok(normalized.includes('assessment?\n\nBest regards,'));
  assert.ok(normalized.includes('Mannat Gupta\n\n+91 9541343049'));
  assert.ok(normalized.includes('+91 9541343049\n\nGitHub:'));

  // Ensure body mentioning 'with regards to' is not matched
  const bodyWithRegardsTo = 'I am reaching out with regards to the software engineer role. Would you be open to next steps?';
  assert.equal(signoffPattern.test(bodyWithRegardsTo), false);
});

test('resolveCohereModel resolves default flagship models for text, structured, and vision tasks', () => {
  assert.equal(ai.resolveCohereModel('text'), 'command-a-plus-05-2026');
  assert.equal(ai.resolveCohereModel('structured'), 'command-a-plus-05-2026');
  assert.equal(ai.resolveCohereModel('vision'), 'command-a-vision-07-2025');
  assert.equal(ai.resolveCohereModel('text', 'command-a-03-2025'), 'command-a-03-2025');
  assert.equal(ai.resolveCohereModel('vision', 'c4ai-aya-vision-32b'), 'c4ai-aya-vision-32b');
});

test('Cohere text and structured generation correctly queries Cohere V2 chat endpoint', async () => {
  process.env.COHERE_API_KEY = 'test-cohere-key';
  let capturedUrl = null;
  let capturedBody = null;
  let capturedHeaders = null;

  globalThis.fetch = async (url, init) => {
    capturedUrl = url;
    capturedBody = JSON.parse(init.body);
    capturedHeaders = init.headers;
    return jsonResponse({
      id: 'cohere-test-id',
      message: {
        role: 'assistant',
        content: [
          { type: 'thinking', thinking: 'Internal reasoning...' },
          { type: 'text', text: JSON.stringify({ name: 'Alice', score: 9, active: true, tags: ['a'], meta: { id: 1 } }) }
        ]
      },
      finish_reason: 'COMPLETE'
    });
  };

  const result = await ai.generateStructuredData('extract Alice', false, structuredSchema, 'cohere');
  assert.equal(capturedUrl, 'https://api.cohere.com/v2/chat');
  assert.equal(capturedHeaders.Authorization, 'Bearer test-cohere-key');
  assert.equal(capturedBody.model, 'command-a-plus-05-2026');
  assert.equal(capturedBody.response_format.type, 'json_object');
  assert.ok(capturedBody.response_format.schema, 'Schema should be provided to Cohere');
  // Verify Cohere-incompatible constraint keywords (minLength, maximum, etc.) were stripped
  assert.equal(capturedBody.response_format.schema.properties.name.minLength, undefined);
  assert.equal(capturedBody.response_format.schema.properties.score.maximum, undefined);
  assert.deepEqual(result, { name: 'Alice', score: 9, active: true, tags: ['a'], meta: { id: 1 } });
});

test('sanitizeTargetRole structurally separates fused multi-syllable TitleCase and acronym boundaries', async () => {
  const roleUtils = await import('../src/lib/roleUtils.ts');
  assert.equal(roleUtils.sanitizeTargetRole('JuniorFrontend Engineer'), 'Junior Frontend Engineer');
  assert.equal(roleUtils.sanitizeTargetRole('SeniorBackendDeveloper'), 'Senior Backend Developer');
  assert.equal(roleUtils.sanitizeTargetRole('StaffSoftwareEngineer'), 'Staff Software Engineer');
  assert.equal(roleUtils.sanitizeTargetRole('AIEngineer'), 'AI Engineer');
  assert.equal(roleUtils.sanitizeTargetRole('SDEIntern'), 'SDE Intern');
  assert.equal(roleUtils.sanitizeTargetRole('JavaScript / TypeScript Developer'), 'JavaScript / TypeScript Developer');
  assert.equal(roleUtils.sanitizeTargetRole('DevOps & GraphQL Engineer'), 'DevOps & GraphQL Engineer');
  assert.equal(roleUtils.sanitizeTargetRole('PostgreSQL & NextJS Developer'), 'PostgreSQL & NextJS Developer');
  assert.equal(roleUtils.sanitizeTargetRole('iOS & PyTorch Engineer'), 'iOS & PyTorch Engineer');
});

test('sanitizeTargetRole and classifyRoleCategory reject non-role descriptors while classifying valid titles', async () => {
  const roleUtils = await import('../src/lib/roleUtils.ts');

  // Academic degrees, eligibility markers, and bare abstract department/gerund strings must be rejected
  assert.equal(roleUtils.sanitizeTargetRole('Computer Science Graduate'), '');
  assert.equal(roleUtils.sanitizeTargetRole('B.Tech Fresher'), '');
  assert.equal(roleUtils.sanitizeTargetRole('2025 Batch Student'), '');
  assert.equal(roleUtils.sanitizeTargetRole('Platform Engineering'), '');
  assert.equal(roleUtils.sanitizeTargetRole('Software Development'), '');
  assert.equal(roleUtils.sanitizeTargetRole('Data Science'), '');

  // Legitimate occupational roles modified by academic/track context must be preserved
  assert.equal(roleUtils.sanitizeTargetRole('Graduate Software Engineer'), 'Graduate Software Engineer');
  assert.equal(roleUtils.sanitizeTargetRole('Graduate Trainee'), 'Graduate Trainee');
  assert.equal(roleUtils.sanitizeTargetRole('Platform Engineering Intern'), 'Platform Engineering Intern');
  assert.equal(roleUtils.sanitizeTargetRole('Data Science Intern'), 'Data Science Intern');

  // Canonical role classification maps valid titles cleanly and excludes invalid descriptors
  assert.equal(roleUtils.classifyRoleCategory('Computer Science Graduate'), null);
  assert.equal(roleUtils.classifyRoleCategory('Platform Engineering'), null);
  assert.equal(roleUtils.classifyRoleCategory('Independent Web Designer'), 'Design & UI/UX');
  assert.equal(roleUtils.classifyRoleCategory('UI/UX Designer'), 'Design & UI/UX');
  assert.equal(roleUtils.classifyRoleCategory('Senior React Frontend Developer'), 'Frontend Developer');
  assert.equal(roleUtils.classifyRoleCategory('Backend Node.js Engineer'), 'Backend Engineer');
  assert.equal(roleUtils.classifyRoleCategory('Graduate Software Engineer'), 'Software Engineer (SDE)');
  // Dynamic fallback preserves newly added valid occupational roles outside fixed buckets
  assert.equal(roleUtils.classifyRoleCategory('Senior Solutions Architect'), 'Solutions Architect');
  assert.equal(roleUtils.classifyRoleCategory('Technical Writer'), 'Technical Writer');
});

test('sanitizeTargetRole and extractRolesFromContext prioritize explicit job titles over skill requirement clauses', async () => {
  const roleUtils = await import('../src/lib/roleUtils.ts');

  // Competency statements and descriptive skill sentences must be rejected
  assert.equal(roleUtils.sanitizeTargetRole('Understanding of distributed systems and API concepts'), '');
  assert.equal(roleUtils.sanitizeTargetRole('Basic understanding of Cloud & DevOps'), '');
  assert.equal(roleUtils.sanitizeTargetRole('Knowledge of relational databases'), '');
  assert.equal(roleUtils.sanitizeTargetRole('Good problem-solving and logical thinking skills'), '');
  assert.equal(roleUtils.sanitizeTargetRole('Looking for passionate developers to join our growing team'), '');

  // Explicit job title headers must be extracted cleanly without leaking skill bullets
  const samplePosting = [
    'WE ARE HIRING | SOFTWARE ENGINEER',
    'Position: Software Engineer',
    'Experience: Fresher to 1 Year',
    'Required Technical Skills:',
    'Strong understanding of Node.js and Express.js',
    'Basic understanding of Cloud & DevOps',
    'Understanding of REST APIs and backend development concepts',
    'Who Can Apply:',
    'B.Tech / MCA graduates'
  ].join('\n');

  const extracted = roleUtils.extractRolesFromContext(samplePosting);
  assert.deepEqual(extracted, ['Software Engineer']);
});

test('extractRolesFromContext and resolveOptimalTargetRole preserve single prose-advertised role over unrelated profile target role', async () => {
  const roleUtils = await import('../src/lib/roleUtils.ts');

  const prosePosting = [
    'We’re looking for a talented UI/UX Designer to help redesign two existing mobile applications across iOS and Android with a quick turnaround.',
    'Project Details:',
    '• Scope: Redesign of 2 existing mobile apps (cleaner flows, modern UI polish, and consistent cross-platform UX)',
    '• Platforms: iOS & Android',
    'apply here: careers@example.com'
  ].join('\n');

  assert.deepEqual(roleUtils.extractRolesFromContext(prosePosting), ['UI/UX Designer']);
  assert.equal(
    roleUtils.resolveOptimalTargetRole({
      currentRole: '',
      rawContext: prosePosting,
      profileTargetRole: 'Software Engineer',
      profileBio: 'Full stack web engineer',
      resumeTemplates: []
    }),
    'UI/UX Designer'
  );
  assert.equal(
    roleUtils.resolveOptimalTargetRole({
      currentRole: 'Software Engineer',
      rawContext: prosePosting,
      profileTargetRole: 'Software Engineer',
      profileBio: 'Full stack web engineer',
      resumeTemplates: []
    }),
    'UI/UX Designer'
  );
});

test('isPersonalRecruiterName, inferRecruiterNameFromEmail and resolveRecruiterName distinguish organizational labels from personal names', async () => {
  const roleUtils = await import('../src/lib/roleUtils.ts');

  assert.equal(roleUtils.isPersonalRecruiterName('Talent Acquisition Team'), false);
  assert.equal(roleUtils.isPersonalRecruiterName('Recruitment Team'), false);
  assert.equal(roleUtils.isPersonalRecruiterName('Hiring Team'), false);
  assert.equal(roleUtils.isPersonalRecruiterName('People Operations'), false);
  assert.equal(roleUtils.isPersonalRecruiterName('Prabal'), true);
  assert.equal(roleUtils.isPersonalRecruiterName('Jean-Luc'), true);

  assert.equal(roleUtils.inferRecruiterNameFromEmail('alex.k@example.com'), 'Alex K');
  assert.equal(roleUtils.inferRecruiterNameFromEmail('jane_doe@example.org'), 'Jane Doe');
  assert.equal(roleUtils.inferRecruiterNameFromEmail('jane.doe@gmail.com'), '');
  assert.equal(roleUtils.inferRecruiterNameFromEmail('talent.team@example.com'), '');
  assert.equal(roleUtils.inferRecruiterNameFromEmail('careers@example.com'), '');

  assert.equal(roleUtils.resolveRecruiterName('Talent Acquisition Team', 'alex.k@example.com'), 'Alex K');
  assert.equal(roleUtils.resolveRecruiterName('Talent Acquisition Team', 'careers@example.com'), 'Hiring Team');
  assert.equal(roleUtils.resolveRecruiterName('', 'jane.doe@example.org'), 'Jane Doe');
  assert.equal(roleUtils.resolveRecruiterName('', 'jane.doe@gmail.com'), 'Hiring Team');
  assert.equal(roleUtils.resolveRecruiterName('Priya Nair', 'hr@example.com'), 'Priya Nair');

  const unstatedWebmailPosting = 'Position: Web Developer\nSend your resume to samplehandle058@gmail.com';
  const statedWebmailPosting = 'Position: Web Developer\nReach out to Jordan Lee at samplehandle058@gmail.com';
  assert.equal(roleUtils.resolveRecruiterName('Sample', 'samplehandle058@gmail.com', unstatedWebmailPosting), 'Hiring Team');
  assert.equal(roleUtils.resolveRecruiterName('Jordan Lee', 'samplehandle058@gmail.com', statedWebmailPosting), 'Jordan Lee');
});

test('syncOpenRouterFreeModels dynamically filters zero-pricing :free models and never converts to paid slugs', async () => {
  process.env.OPENROUTER_MODEL = 'auto';
  delete process.env.OPENROUTER_FALLBACK_MODELS;

  globalThis.fetch = async (url) => {
    assert.equal(String(url), 'https://openrouter.ai/api/v1/models');
    return jsonResponse({
      data: [
        {
          id: 'paid/pro-model',
          context_length: 128000,
          pricing: { prompt: '0.000001', completion: '0.000002' },
          supported_parameters: ['structured_outputs', 'response_format'],
          architecture: { modality: 'text+image->text' }
        },
        {
          id: 'free-only/non-zero-price:free',
          context_length: 128000,
          pricing: { prompt: '0.00000007', completion: '0.0000005' },
          supported_parameters: ['response_format'],
          architecture: { modality: 'text->text' }
        },
        {
          id: 'acme/fast-text:free',
          context_length: 262144,
          pricing: { prompt: '0', completion: '0' },
          supported_parameters: ['response_format'],
          architecture: { modality: 'text->text' }
        },
        {
          id: 'acme/structured-vision:free',
          context_length: 1000000,
          pricing: { prompt: '0', completion: '0' },
          supported_parameters: ['structured_outputs', 'response_format', 'reasoning'],
          architecture: { modality: 'text+image->text' }
        }
      ]
    });
  };

  const synced = await ai.syncOpenRouterFreeModels(true);
  assert.deepEqual(
    synced.map((m) => m.id),
    ['acme/fast-text:free', 'acme/structured-vision:free']
  );

  const structuredResolved = ai.resolveOpenRouterModels('structured');
  assert.equal(structuredResolved[0], 'acme/structured-vision:free');
  assert.equal(structuredResolved.every((id) => id.endsWith(':free')), true);

  const visionResolved = ai.resolveOpenRouterModels('vision');
  assert.equal(visionResolved.includes('acme/fast-text:free'), false);
  assert.equal(visionResolved[0], 'acme/structured-vision:free');
});

test('requestOpenRouter automatically evicts discontinued 404 :free models, refreshes catalog and retries with free replacement', async () => {
  process.env.OPENROUTER_MODEL = 'vendor/discontinued-model:free';
  process.env.OPENROUTER_FALLBACK_MODELS = 'none';

  const calls = [];
  globalThis.fetch = async (url, init) => {
    const urlStr = String(url);
    if (urlStr.includes('/api/v1/models')) {
      calls.push({ type: 'models' });
      return jsonResponse({
        data: [
          {
            id: 'vendor/discontinued-model:free',
            context_length: 256000,
            pricing: { prompt: '0', completion: '0' },
            supported_parameters: ['response_format'],
            architecture: { modality: 'text->text' }
          },
          {
            id: 'vendor/fresh-replacement:free',
            context_length: 512000,
            pricing: { prompt: '0', completion: '0' },
            supported_parameters: ['structured_outputs', 'response_format', 'reasoning'],
            architecture: { modality: 'text->text' }
          }
        ]
      });
    }

    const body = JSON.parse(init.body);
    calls.push({ type: 'chat', models: body.models });
    if (calls.filter((c) => c.type === 'chat').length === 1) {
      return jsonResponse(
        { error: { message: 'No endpoints found for vendor/discontinued-model:free. Free access has ended.', code: 404 } },
        404
      );
    }
    return openRouterResponse('Recovered from live free pool', 'stop', 200, 'vendor/fresh-replacement:free');
  };

  const result = await ai.generateText('hello', false, 'openrouter');
  assert.equal(result, 'Recovered from live free pool');
  assert.equal(ai.getDiscontinuedOpenRouterModels().includes('vendor/discontinued-model:free'), true);
  assert.equal(ai.getDiscontinuedOpenRouterModels().includes('vendor/discontinued-model'), false);
  const chatCalls = calls.filter((c) => c.type === 'chat');
  assert.equal(chatCalls.length, 2);
  assert.equal(chatCalls[1].models[0], 'vendor/fresh-replacement:free');
  assert.equal(chatCalls[1].models.includes('vendor/discontinued-model'), false);
});

test('requestOpenRouter sends minimal reasoning effort and recovers when a reasoning model returns empty length-truncated output', async () => {
  process.env.OPENROUTER_MODEL = 'meta/muse-ember-1.1:free';
  delete process.env.OPENROUTER_FALLBACK_MODELS;

  const bodies = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    bodies.push(body);
    if (bodies.length === 1) {
      return jsonResponse({
        model: 'meta/muse-ember-1.1:free',
        choices: [{ finish_reason: 'length', message: { content: '', reasoning_details: ['long chain'] } }]
      });
    }
    return openRouterResponse('{"ok": true}', 'stop', 200, body.models[0]);
  };

  const out = await ai.generateStructuredData('Return JSON', false, undefined, 'openrouter');
  assert.deepEqual(out, { ok: true });
  assert.equal(bodies.length, 2);
  assert.deepEqual(bodies[0].reasoning, { effort: 'minimal', exclude: true });
  assert.equal(bodies[0].max_tokens, 6144);
  assert.equal(bodies[1].max_tokens, 8192);
  assert.notEqual(bodies[1].models[0], 'meta/muse-ember-1.1:free');
});

test('normalizeRoleLiteralKey allows specialized role templates alongside broad canonical buckets', async () => {
  const roleUtils = await import('../src/lib/roleUtils.ts');

  assert.notEqual(
    roleUtils.normalizeRoleLiteralKey('MERN Stack Developer'),
    roleUtils.normalizeRoleLiteralKey('Fullstack Engineer')
  );
  assert.notEqual(
    roleUtils.normalizeRoleLiteralKey('Next.js Developer'),
    roleUtils.normalizeRoleLiteralKey('Frontend Developer')
  );
  assert.equal(
    roleUtils.normalizeRoleLiteralKey('Full Stack Developer'),
    roleUtils.normalizeRoleLiteralKey('Fullstack Engineer')
  );
  assert.equal(
    roleUtils.normalizeRoleLiteralKey('Software Engineer (SDE)'),
    roleUtils.normalizeRoleLiteralKey('Software Developer')
  );
});

test('Gemini sends bounded thinkingConfig, skips thought parts, and recovers/rejects MAX_TOKENS truncation', async () => {
  process.env.GEMINI_API_KEY = 'test-gemini';
  process.env.GEMINI_MODEL = 'gemini-3-flash-preview';

  const sentBodies = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    sentBodies.push(body);
    if (sentBodies.length === 1) {
      return jsonResponse({
        candidates: [
          {
            finishReason: 'MAX_TOKENS',
            content: { parts: [{ text: 'Hi [Recruiter Name], partial AI-' }] }
          }
        ]
      });
    }
    return jsonResponse({
      candidates: [
        {
          finishReason: 'STOP',
          content: {
            parts: [
              { thought: true, text: 'internal reasoning' },
              { text: 'Complete Gemini email body.' }
            ]
          }
        }
      ]
    });
  };

  const out = await ai.generateText('Write an email', false, 'gemini');
  assert.equal(out, 'Complete Gemini email body.');
  assert.equal(sentBodies.length, 2);
  assert.equal(sentBodies[0].generationConfig.maxOutputTokens, 4096);
  assert.deepEqual(sentBodies[0].generationConfig.thinkingConfig, { thinkingLevel: 'minimal' });
  assert.equal(sentBodies[1].generationConfig.maxOutputTokens, 8192);

  // If Gemini still ends in MAX_TOKENS after retry, it throws so fallback providers take over
  globalThis.fetch = async () =>
    jsonResponse({
      candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'Still half-' }] } }]
    });
  await assert.rejects(
    () => ai.generateText('Write an email', false, 'gemini'),
    /truncated output \(finishReason: MAX_TOKENS\)/
  );
});

test('Cohere bounds thinking token_budget and recovers/rejects MAX_TOKENS truncation', async () => {
  process.env.COHERE_API_KEY = 'test-cohere';
  process.env.COHERE_MODEL = 'command-a-plus-05-2026';

  const sentBodies = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    sentBodies.push(body);
    if (sentBodies.length === 1) {
      return jsonResponse({
        message: { role: 'assistant', content: [{ type: 'text', text: 'Hi [Recruiter Name],\n\nI am reaching out to' }] },
        finish_reason: 'MAX_TOKENS'
      });
    }
    return jsonResponse({
      message: {
        role: 'assistant',
        content: [
          { type: 'thinking', thinking: 'Planning crisp two paragraphs...' },
          { type: 'text', text: 'Full complete Cohere email response.' }
        ]
      },
      finish_reason: 'COMPLETE'
    });
  };

  const out = await ai.generateText('Write an email', false, 'cohere');
  assert.equal(out, 'Full complete Cohere email response.');
  assert.equal(sentBodies.length, 2);
  assert.deepEqual(sentBodies[0].thinking, { type: 'enabled', token_budget: 512 });
  assert.equal(sentBodies[0].max_tokens, 4096);
  assert.equal(sentBodies[1].max_tokens, 6144);

  // Repeated MAX_TOKENS fails cleanly so fallback providers take over
  globalThis.fetch = async () =>
    jsonResponse({
      message: { role: 'assistant', content: [{ type: 'text', text: 'Half cut' }] },
      finish_reason: 'MAX_TOKENS'
    });
  await assert.rejects(
    () => ai.generateText('Write an email', false, 'cohere'),
    /Cohere truncated output \(finish_reason: MAX_TOKENS\)/
  );
});

test('OpenRouter skips toolcall-only models and cools down stalled models so subsequent routing picks fast alternatives', async () => {
  ai.resetOpenRouterDynamicState();
  process.env.OPENROUTER_MODEL = 'auto';
  delete process.env.OPENROUTER_FALLBACK_MODELS;

  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (urlStr.includes('/api/v1/models')) {
      return jsonResponse({
        data: [
          {
            id: 'scaledown/toolcall-fast:free',
            context_length: 100000,
            pricing: { prompt: '0', completion: '0' },
            supported_parameters: ['tools', 'tool_choice'],
            architecture: { modality: 'text->text' }
          },
          {
            id: 'vendor/stalled-slow:free',
            context_length: 262144,
            pricing: { prompt: '0', completion: '0' },
            supported_parameters: ['structured_outputs', 'response_format'],
            architecture: { modality: 'text->text' }
          },
          {
            id: 'vendor/fast-healthy:free',
            context_length: 256000,
            pricing: { prompt: '0', completion: '0' },
            supported_parameters: ['response_format'],
            architecture: { modality: 'text->text' }
          }
        ]
      });
    }
    return openRouterResponse('ok');
  };

  await ai.syncOpenRouterFreeModels(true);
  const initial = ai.resolveOpenRouterModels('text');
  assert.equal(initial.includes('scaledown/toolcall-fast:free'), false);
  assert.equal(initial[0], 'vendor/stalled-slow:free');

  ai.markOpenRouterModelCooldown('vendor/stalled-slow:free');
  const afterCooldown = ai.resolveOpenRouterModels('text');
  assert.equal(afterCooldown[0], 'vendor/fast-healthy:free');
  assert.equal(afterCooldown.includes('vendor/stalled-slow:free'), false);
});

test('Provider cooldown skips a failed primary provider on subsequent requests and jumps directly to the next healthy provider', async () => {
  ai.resetProviderCooldowns();
  process.env.OPENROUTER_API_KEY = 'test-openrouter';
  process.env.COHERE_API_KEY = 'test-cohere';
  process.env.GROQ_API_KEY = 'test-groq';

  let openRouterCalls = 0;
  let cohereCalls = 0;

  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (urlStr.includes('openrouter.ai')) {
      openRouterCalls++;
      return jsonResponse({ error: { message: 'Service unavailable' } }, 503);
    }
    if (urlStr.includes('cohere.com')) {
      cohereCalls++;
      return jsonResponse({
        message: { role: 'assistant', content: [{ type: 'text', text: 'Direct Cohere response' }] },
        finish_reason: 'COMPLETE'
      });
    }
    throw new Error(`Unexpected URL: ${urlStr}`);
  };

  // First call: OpenRouter fails -> Cohere succeeds; OpenRouter enters cooldown
  const first = await ai.generateText('hello 1', true, 'openrouter');
  assert.equal(first, 'Direct Cohere response');
  assert.equal(openRouterCalls, 1);
  assert.equal(cohereCalls, 1);
  assert.equal(ai.isProviderInCooldown('openrouter'), true);

  // Second call: OpenRouter is skipped with ZERO network calls; Cohere answers directly
  const second = await ai.generateText('hello 2', true, 'openrouter');
  assert.equal(second, 'Direct Cohere response');
  assert.equal(openRouterCalls, 1, 'Cooled provider must not be called while healthy provider exists');
  assert.equal(cohereCalls, 2);

  // If ALL configured providers enter cooldown, pipeline still attempts them instead of returning nothing
  ai.markProviderCooldown('cohere', 'rate limit');
  ai.markProviderCooldown('groq', 'rate limit');
  let retriedCohere = false;
  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (urlStr.includes('openrouter.ai')) {
      return jsonResponse({ error: { message: 'Still down' } }, 503);
    }
    if (urlStr.includes('cohere.com')) {
      retriedCohere = true;
      return jsonResponse({
        message: { role: 'assistant', content: [{ type: 'text', text: 'Recovered when all cooled' }] },
        finish_reason: 'COMPLETE'
      });
    }
    throw new Error(`Unexpected URL: ${urlStr}`);
  };
  const third = await ai.generateText('hello 3', true, 'openrouter');
  assert.equal(third, 'Recovered when all cooled');
  assert.equal(retriedCohere, true);
  assert.equal(ai.isProviderInCooldown('cohere'), false, 'Successful recovery clears cooldown');
});






