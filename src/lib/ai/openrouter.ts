import type { JsonSchema, OpenRouterMessage, ProviderDiagnosticResult } from './types.ts';
import { cleanAndParseJSON, sanitizeErrorDetail, toJsonSchema, validateStructuredResult } from './utils.ts';

export function resolveOpenRouterModels(
  taskType: 'text' | 'structured' | 'vision' = 'text',
  rawModel?: string
): string[] {
  const customModel = (rawModel || process.env.OPENROUTER_MODEL || '').trim();
  const rawFallbackEnv = process.env.OPENROUTER_FALLBACK_MODELS;
  const isExplicitlySingle = rawFallbackEnv !== undefined && (rawFallbackEnv.trim() === '' || rawFallbackEnv.trim().toLowerCase() === 'none');

  let primary = customModel;
  // Normalize deprecated or inactive free model slugs to active default
  if (
    !primary ||
    primary === 'openrouter/free' ||
    primary === 'baidu/ernie-5.5-flash-preview:free' ||
    primary === 'meta-llama/llama-3.3-70b-instruct:free' ||
    primary === 'qwen/qwen-2.5-coder-32b-instruct:free' ||
    primary === 'meta-llama/llama-3.2-11b-vision-instruct:free' ||
    primary === 'meta-llama/llama-3.1-8b-instruct:free' ||
    primary === 'meta-llama/llama-3-8b-instruct:free' ||
    primary.includes('llama-3.1')
  ) {
    primary = taskType === 'vision'
      ? 'nvidia/nemotron-3.5-super-vl:free'
      : 'particle-ai/particle-1:free';
  }

  if (isExplicitlySingle) {
    return [primary];
  }

  const envFallbacks = (rawFallbackEnv || '')
    .split(',')
    .map((m) => m.trim())
    .filter((m) => Boolean(m) && m !== 'openrouter/free' && m !== 'none');

  let defaultFallbacks: string[];
  if (taskType === 'vision') {
    defaultFallbacks = [
      'nvidia/nemotron-3.5-super-vl:free',
      'inclusionai/ling-3.2-flash:free'
    ];
  } else {
    // Text and structured extraction fallbacks: fast Flash models first, Nemotron as resilient backup
    defaultFallbacks = [
      'baidu/ernie-5.5-flash-preview:free',
      'nvidia/nemotron-3.5-super-vl:free',
      'inclusionai/ling-3.2-flash:free'
    ];
  }

  const combined = [primary, ...envFallbacks, ...defaultFallbacks];
  // Deduplicate while preserving order, strip openrouter/free, and enforce MAX 3 models strictly per OpenRouter API constraints
  const filtered = Array.from(new Set(combined.filter((m) => Boolean(m) && m !== 'openrouter/free')));
  return filtered.slice(0, 3);
}

export function resolveOpenRouterModel(rawModel?: string): string {
  return resolveOpenRouterModels('text', rawModel)[0];
}

const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_TIMEOUT_MS = Number(process.env.OPENROUTER_TIMEOUT_MS) || 30000;
const DEFAULT_OPENROUTER_MAX_CONCURRENCY = 2;
let openRouterActiveRequests = 0;
const openRouterWaitQueue: (() => void)[] = [];

export function getOpenRouterConcurrencyState() {
  return {
    active: openRouterActiveRequests,
    queued: openRouterWaitQueue.length
  };
}

export async function acquireOpenRouterSlot(timeoutMs: number): Promise<() => void> {
  const maxConcurrency = Math.max(
    1,
    Number(process.env.OPENROUTER_MAX_CONCURRENT) || DEFAULT_OPENROUTER_MAX_CONCURRENCY
  );

  if (openRouterActiveRequests < maxConcurrency) {
    openRouterActiveRequests++;
    let released = false;
    return () => {
      if (!released) {
        released = true;
        openRouterActiveRequests--;
        const next = openRouterWaitQueue.shift();
        if (next) next();
      }
    };
  }

  return new Promise<() => void>((resolve, reject) => {
    let released = false;
    const releaseFn = () => {
      if (!released) {
        released = true;
        openRouterActiveRequests--;
        const next = openRouterWaitQueue.shift();
        if (next) next();
      }
    };

    const timer = setTimeout(() => {
      const idx = openRouterWaitQueue.indexOf(onSlotAvailable);
      if (idx !== -1) openRouterWaitQueue.splice(idx, 1);
      reject(new Error(`OpenRouter concurrency queue timeout after waiting ${timeoutMs}ms`));
    }, timeoutMs);

    function onSlotAvailable() {
      clearTimeout(timer);
      openRouterActiveRequests++;
      resolve(releaseFn);
    }

    openRouterWaitQueue.push(onSlotAvailable);
  });
}

export function extractOpenRouterContent(message: unknown): string {
  if (!message || typeof message !== 'object') return '';
  const content = (message as { content?: unknown }).content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .filter((part): part is { text: string } => Boolean(part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string'))
      .map((part) => part.text)
      .join('')
      .trim();
  }
  return '';
}

export async function requestOpenRouter(
  apiKey: string,
  modelOrModels: string | string[],
  messages: OpenRouterMessage[],
  maxTokens: number,
  schema?: JsonSchema,
  timeoutMs = OPENROUTER_TIMEOUT_MS,
  jsonMode = true,
  taskType: 'text' | 'structured' | 'vision' = 'text'
): Promise<string> {
  const rawList = Array.isArray(modelOrModels)
    ? Array.from(new Set(modelOrModels.filter((m) => Boolean(m) && m !== 'openrouter/free')))
    : [modelOrModels].filter((m) => Boolean(m) && m !== 'openrouter/free');
  const modelsList = rawList.slice(0, 3);

  const responseFormat = schema
    ? {
      type: 'json_schema',
      json_schema: {
        name: 'jobreach_response',
        strict: true,
        schema: toJsonSchema(schema)
      }
    }
    : jsonMode ? { type: 'json_object' } : undefined;

  const startedAt = Date.now();
  const deadline = startedAt + timeoutMs;
  let response: Response;
  let payload: Record<string, unknown> = {};
  let attempts = 0;
  let currentModels = [...modelsList];

  const releaseSlot = await acquireOpenRouterSlot(Math.min(timeoutMs, 5000));

  try {
    while (true) {
      const attempt = attempts + 1;
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) {
        throw new Error(`OpenRouter request timed out before attempt ${attempt} (total budget: ${timeoutMs}ms)`);
      }

      const providerConfig: Record<string, unknown> = {
        require_parameters: Boolean(responseFormat),
        allow_fallbacks: true
      };

      const providerOrder = (process.env.OPENROUTER_PROVIDER_ORDER || '')
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      if (providerOrder.length > 0) {
        providerConfig.order = providerOrder;
      }

      const providerIgnore = (process.env.OPENROUTER_PROVIDER_IGNORE || '')
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      if (providerIgnore.length > 0) {
        providerConfig.ignore = providerIgnore;
      }

      const requestBody: Record<string, unknown> = {
        models: modelsList,
        messages,
        max_tokens: maxTokens,
        provider: providerConfig,
        reasoning: {
          exclude: true
        }
      };
      if (responseFormat) {
        requestBody.response_format = responseFormat;
      }

      const attemptTimeout = Math.min(remainingMs, timeoutMs);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), attemptTimeout);

      try {
        response = await fetch(OPENROUTER_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
            'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
            'X-Title': 'JobReach AI'
          },
          body: JSON.stringify(requestBody),
          signal: controller.signal
        });
      } catch (fetchErr: any) {
        clearTimeout(timer);
        if (fetchErr.name === 'AbortError') {
          throw new Error(`OpenRouter request timed out after ${attemptTimeout}ms on attempt ${attempt}`);
        }
        throw fetchErr;
      }
      clearTimeout(timer);

      payload = await response.json().catch(() => ({}));
      attempts++;

      if (response.status === 429 && attempts < 2) {
        const errorPayload = payload.error && typeof payload.error === 'object'
          ? payload.error as Record<string, unknown>
          : {};
        const errorMsg = String(errorPayload.message || '');
        const isProviderError = errorMsg.toLowerCase().includes('provider returned error');
        const retryHeader = response.headers.get('retry-after');
        const retrySec = retryHeader ? Number(retryHeader) : NaN;

        if (isProviderError || (!isNaN(retrySec) && retrySec <= 1)) {
          const jitterBackoffMs = 300 + Math.floor(Math.random() * 300);
          const backoffMs = !isNaN(retrySec) ? Math.min(Math.max(retrySec * 1000, 300), 1000) : jitterBackoffMs;
          const timeLeft = deadline - Date.now();
          if (timeLeft > backoffMs + 1000) {
            console.warn(`[OpenRouter] HTTP 429 received (${isProviderError ? 'upstream provider transient throttle' : `Retry-After (${retrySec}s)`}). Retrying once after ${backoffMs}ms (budget remaining: ${timeLeft}ms)...`);
            await new Promise((r) => setTimeout(r, backoffMs));
            continue;
          }
        }
      }

      break;
    }
  } finally {
    releaseSlot();
  }

  const latency = Date.now() - startedAt;
  if (!response.ok) {
    const errorPayload = payload.error && typeof payload.error === 'object'
      ? payload.error as Record<string, unknown>
      : {};
    const providerMessage = sanitizeErrorDetail(errorPayload.message || 'Unknown provider error');
    const providerCode = sanitizeErrorDetail(errorPayload.code);
    const retryAfter = response.headers.get('retry-after');
    const xProvider = response.headers.get('x-provider');
    const xModel = response.headers.get('x-model');
    const errorMetadata = errorPayload.metadata;

    const providerName = sanitizeErrorDetail(
      xProvider ||
      (typeof errorMetadata === 'object' && errorMetadata ? (errorMetadata as any).provider_name : undefined) ||
      'unknown'
    );
    const metadataStr = sanitizeErrorDetail(errorMetadata);

    console.error(`[OpenRouter] ❌ API Error HTTP ${response.status}:
  - Models Requested: [${currentModels.join(', ')}]
  - Model Actually Used: ${xModel || 'none'}
  - Upstream Provider: ${providerName}
  - Error Message: ${providerMessage}
  - Error Code: ${providerCode || 'none'}
  - Metadata: ${metadataStr || 'none'}
  - Retry-After: ${retryAfter || 'none'}
  - Latency: ${latency}ms`);

    const codeStr = providerCode ? ` code=${providerCode}` : '';
    const retryStr = retryAfter ? ` retry-after=${retryAfter}` : '';
    throw new Error(`OpenRouter API Error: ${response.status}${codeStr}${retryStr} ${providerMessage}`);
  }

  const choices = Array.isArray(payload.choices) ? payload.choices : [];
  const choice = choices[0] && typeof choices[0] === 'object'
    ? choices[0] as Record<string, unknown>
    : {};
  const message = choice.message && typeof choice.message === 'object'
    ? choice.message
    : {};
  const providerPayload = payload.provider && typeof payload.provider === 'object'
    ? payload.provider as Record<string, unknown>
    : {};
  const actualModel = typeof payload.model === 'string'
    ? payload.model
    : response.headers.get('x-model') || 'unknown';
  const provider = providerPayload.name || providerPayload.id || response.headers.get('x-provider') || 'unknown';
  const finishReason = typeof choice.finish_reason === 'string' ? choice.finish_reason : 'unknown';

  console.log(`[OpenRouter] Requested models: [${currentModels.join(', ')}]`);
  console.log(`[OpenRouter] Actual model used: ${actualModel}`);
  console.log(`[OpenRouter] Provider: ${provider}`);
  console.log(`[OpenRouter] Response latency: ${latency}ms`);
  console.log(`[OpenRouter] Finish reason: ${finishReason}`);
  console.log(`[OpenRouter] Response shape: keys=${Object.keys(payload).join(',')}, choices=${choices.length}, messageKeys=${Object.keys(message).join(',')}`);

  const content = extractOpenRouterContent(message);
  if (!content) {
    if (finishReason !== 'unknown') {
      throw new Error(`OpenRouter returned empty content (finish_reason: ${finishReason})`);
    }
    throw new Error('OpenRouter returned no usable message content');
  }
  if (finishReason !== 'unknown' && finishReason !== 'stop') {
    if (taskType === 'structured' && finishReason === 'length' && content) {
      console.warn(`[OpenRouter] ⚠️ Structured response finished with reason "length". Attempting schema validation...`);
    } else {
      throw new Error(`OpenRouter returned non-STOP finish reason: ${finishReason}`);
    }
  }
  return content;
}

export async function runOpenRouterText(prompt: string, apiKey: string, models: string[]): Promise<string> {
  return requestOpenRouter(
    apiKey,
    models,
    [{ role: 'user', content: prompt }],
    2048,
    undefined,
    OPENROUTER_TIMEOUT_MS,
    false,
    'text'
  );
}

export async function runOpenRouterStructured(prompt: string, apiKey: string, models: string[], schema?: JsonSchema): Promise<any> {
  const content = await requestOpenRouter(
    apiKey,
    models,
    [{ role: 'user', content: prompt }],
    4096,
    schema,
    OPENROUTER_TIMEOUT_MS,
    true,
    'structured'
  );
  const result = cleanAndParseJSON(content);
  validateStructuredResult(result, schema);
  if (/[\u4E00-\u9FFF]/.test(JSON.stringify(result))) {
    throw new Error('OpenRouter response contained non-English script');
  }
  console.log('[OpenRouter] JSON validation: passed');
  return result;
}

export async function runOpenRouterVision(prompt: string, base64Image: string, mimeType: string, apiKey: string, models: string[]): Promise<any> {
  const content = await requestOpenRouter(
    apiKey,
    models,
    [{
      role: 'user',
      content: [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64Image}` } }
      ]
    }],
    2048,
    undefined,
    OPENROUTER_TIMEOUT_MS,
    true,
    'vision'
  );
  return cleanAndParseJSON(content);
}

export async function diagnoseOpenRouter(): Promise<ProviderDiagnosticResult> {
  const key = (process.env.OPENROUTER_API_KEY || '').trim();
  const models = resolveOpenRouterModels('text');
  const configured = Boolean(key && !key.includes('your_'));
  if (!configured) {
    return { provider: 'openrouter', name: 'OpenRouter', model: models.join(', '), configured: false, status: 'not_configured', message: 'API key not configured' };
  }
  const start = Date.now();
  try {
    const text = await runOpenRouterText('Hello, reply with OK', key, models);
    return { provider: 'openrouter', name: 'OpenRouter', model: models[0], configured: true, status: 'ok', latencyMs: Date.now() - start, message: text.slice(0, 50) };
  } catch (e: any) {
    return { provider: 'openrouter', name: 'OpenRouter', model: models[0], configured: true, status: 'error', latencyMs: Date.now() - start, message: e.message };
  }
}
