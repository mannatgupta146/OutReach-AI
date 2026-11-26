function resolveGeminiModel(rawModel?: string): string {
  const trimmed = (rawModel || process.env.GEMINI_MODEL || '').trim();
  if (!trimmed || trimmed === 'gemini-2.5-flash' || trimmed.includes('2.5') || trimmed === 'gemini-3.6-flash' || trimmed.includes('3.6')) {
    return 'gemini-3.8-flash';
  }
  return trimmed;
}

function resolveGroqModel(rawModel?: string): string {
  const trimmed = (rawModel || process.env.GROQ_MODEL || '').trim();
  if (
    !trimmed ||
    trimmed === 'openai/gpt-oss-120b' ||
    trimmed.includes('120b') ||
    trimmed === 'llama-3.1-8b-instant' ||
    trimmed === 'llama-3.3-70b-versatile' ||
    trimmed.includes('llama') ||
    trimmed.includes('3.1-8b') ||
    trimmed.includes('3.3-70b') ||
    trimmed.includes('llama3')
  ) {
    return 'openai/gpt-oss-20b';
  }
  return trimmed;
}

export function resolveCohereModel(
  taskType: 'text' | 'structured' | 'vision' = 'text',
  rawModel?: string
): string {
  const custom = (rawModel || process.env.COHERE_MODEL || '').trim();
  if (taskType === 'vision') {
    return custom && (custom.includes('vision') || custom.includes('aya-vision'))
      ? custom
      : 'command-a-vision-07-2025';
  }
  if (!custom || custom === 'command-r' || custom === 'command-light') {
    return 'command-a-plus-05-2026';
  }
  return custom;
}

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

export function getOpenRouterConcurrencyState() {
  return {
    active: openRouterActiveRequests,
    queued: openRouterWaitQueue.length
  };
}

const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_TIMEOUT_MS = Number(process.env.OPENROUTER_TIMEOUT_MS) || 30000;
const DEFAULT_OPENROUTER_MAX_CONCURRENCY = 2;
let openRouterActiveRequests = 0;
const openRouterWaitQueue: (() => void)[] = [];

async function acquireOpenRouterSlot(timeoutMs: number): Promise<() => void> {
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

function sanitizeErrorDetail(val: unknown): string {
  if (!val) return '';
  const text = typeof val === 'object' ? JSON.stringify(val) : String(val);
  return text
    .replace(/Bearer\s+[A-Za-z0-9_\-\.]+/gi, 'Bearer [redacted]')
    .replace(/(?:api[-_ ]?key|token|secret|password)[=:\s]+[A-Za-z0-9_\-\.]+/gi, '$1=[redacted]');
}

type JsonSchema = Record<string, unknown>;
type OpenRouterMessage = { role: string; content: string | Array<Record<string, unknown>> };

function openRouterHeaders(apiKey: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
    'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
    'X-Title': 'JobReach AI'
  };
}

function toJsonSchema(schema: unknown): JsonSchema | undefined {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return undefined;
  const converted: JsonSchema = { ...(schema as JsonSchema) };
  if (typeof converted.type === 'string') converted.type = converted.type.toLowerCase();
  if (converted.properties && typeof converted.properties === 'object') {
    const properties = converted.properties as Record<string, unknown>;
    const required = Array.isArray(converted.required)
      ? converted.required.filter((key): key is string => typeof key === 'string')
      : [];
    converted.properties = Object.fromEntries(
      Object.entries(properties).map(([key, value]) => {
        const normalized = toJsonSchema(value) || {};
        if (!required.includes(key)) {
          return [key, { anyOf: [normalized, { type: 'null' }] }];
        }
        return [key, normalized];
      })
    );
    converted.required = Object.keys(properties);
    converted.additionalProperties = false;
  }
  if (converted.items) converted.items = toJsonSchema(converted.items) || converted.items;
  if (Array.isArray(converted.anyOf)) {
    converted.anyOf = converted.anyOf.map((item) => toJsonSchema(item) || item);
  }
  if (Array.isArray(converted.oneOf)) {
    converted.oneOf = converted.oneOf.map((item) => toJsonSchema(item) || item);
  }
  return converted;
}

function extractOpenRouterContent(message: unknown): string {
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

function validateStructuredResult(result: unknown, schema?: JsonSchema): void {
  if (!schema) {
    if (
      result === null ||
      result === undefined ||
      typeof result !== 'object' ||
      (!Array.isArray(result) && Object.keys(result).length === 0)
    ) {
      throw new Error('Structured response was empty');
    }
    return;
  }

  const validateValue = (value: unknown, definition: JsonSchema, path: string): void => {
    const alternatives = Array.isArray(definition.anyOf)
      ? definition.anyOf
      : Array.isArray(definition.oneOf) ? definition.oneOf : null;
    if (alternatives) {
      const matches = alternatives.filter((alternative) => {
        try {
          if (alternative && typeof alternative === 'object') {
            validateValue(value, alternative as JsonSchema, path);
            return true;
          }
        } catch {
          return false;
        }
        return false;
      });
      if (matches.length === 0 || (Array.isArray(definition.oneOf) && matches.length !== 1)) {
        throw new Error(`Structured response failed schema validation: "${path}" did not match its alternatives`);
      }
      return;
    }
    const declaredTypes = Array.isArray(definition.type)
      ? definition.type.filter((item): item is string => typeof item === 'string').map((item) => item.toLowerCase())
      : typeof definition.type === 'string' ? [definition.type.toLowerCase()] : [];
    const validType =
      declaredTypes.length === 0 || declaredTypes.some((type) =>
        (type === 'null' && value === null) ||
        (type === 'string' && typeof value === 'string') ||
        (type === 'number' && typeof value === 'number' && Number.isFinite(value)) ||
        (type === 'integer' && typeof value === 'number' && Number.isInteger(value)) ||
        (type === 'boolean' && typeof value === 'boolean') ||
        (type === 'array' && Array.isArray(value)) ||
        (type === 'object' && value !== null && typeof value === 'object' && !Array.isArray(value))
      );
    if (!validType) throw new Error(`Structured response failed schema validation: "${path}" has type "${declaredTypes.join('|')}"`);

    if (typeof value === 'string') {
      if (definition.minLength !== undefined && value.length < Number(definition.minLength)) {
        throw new Error(`Structured response failed schema validation: "${path}" is too short`);
      }
      if (definition.maxLength !== undefined && value.length > Number(definition.maxLength)) {
        throw new Error(`Structured response failed schema validation: "${path}" is too long`);
      }
      if (definition.pattern !== undefined && !(new RegExp(String(definition.pattern))).test(value)) {
        throw new Error(`Structured response failed schema validation: "${path}" does not match its pattern`);
      }
    }
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new Error(`Structured response failed schema validation: "${path}" is not finite`);
    }
    if (typeof value === 'number') {
      if (definition.minimum !== undefined && value < Number(definition.minimum)) {
        throw new Error(`Structured response failed schema validation: "${path}" is below the minimum`);
      }
      if (definition.maximum !== undefined && value > Number(definition.maximum)) {
        throw new Error(`Structured response failed schema validation: "${path}" is above the maximum`);
      }
    }
    if (Array.isArray(value)) {
      if (definition.minItems !== undefined && value.length < Number(definition.minItems)) {
        throw new Error(`Structured response failed schema validation: "${path}" has too few items`);
      }
      if (definition.items && typeof definition.items === 'object') {
        value.forEach((item, index) => validateValue(item, definition.items as JsonSchema, `${path}[${index}]`));
      }
      if (definition.maxItems !== undefined && value.length > Number(definition.maxItems)) {
        throw new Error(`Structured response failed schema validation: "${path}" has too many items`);
      }
    }
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      const objectValue = value as Record<string, unknown>;
      if (definition.minProperties !== undefined && Object.keys(objectValue).length < Number(definition.minProperties)) {
        throw new Error(`Structured response failed schema validation: "${path}" has too few properties`);
      }
      if (definition.maxProperties !== undefined && Object.keys(objectValue).length > Number(definition.maxProperties)) {
        throw new Error(`Structured response failed schema validation: "${path}" has too many properties`);
      }
      const properties = definition.properties && typeof definition.properties === 'object'
        ? definition.properties as Record<string, unknown>
        : {};
      const required = Array.isArray(definition.required)
        ? definition.required.filter((key): key is string => typeof key === 'string')
        : [];
      for (const key of required) {
        if (!(key in objectValue)) throw new Error(`Structured response failed schema validation: missing required field "${path}.${key}"`);
      }
      if (definition.additionalProperties === false) {
        for (const key of Object.keys(objectValue)) {
          if (!(key in properties)) throw new Error(`Structured response failed schema validation: unexpected property "${path}.${key}"`);
        }
      }
      for (const [key, property] of Object.entries(properties)) {
        if (key in objectValue && property && typeof property === 'object') {
          validateValue(objectValue[key], property as JsonSchema, `${path}.${key}`);
        }
      }
    }
    if (Array.isArray(definition.enum) && !definition.enum.some((allowed) => Object.is(allowed, value))) {
      throw new Error(`Structured response failed schema validation: "${path}" has an invalid value`);
    }
  };

  validateValue(result, schema, '$');
}

async function requestOpenRouter(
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
      if (modelsList.length === 1) {
        requestBody.model = modelsList[0];
      }
      if (responseFormat) {
        requestBody.response_format = responseFormat;
      }

      try {
        response = await fetch(OPENROUTER_ENDPOINT, {
          method: 'POST',
          headers: openRouterHeaders(apiKey),
          body: JSON.stringify(requestBody),
          signal: AbortSignal.timeout(Math.min(timeoutMs, remainingMs))
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const elapsed = Date.now() - startedAt;
        const isTimeout = error instanceof DOMException
          && (error.name === 'TimeoutError' || error.name === 'AbortError');
        const failureType = isTimeout ? 'timed out' : 'network failure';
        console.warn(`[OpenRouter] Attempt ${attempt} ${failureType} after ${elapsed}ms (budget: ${timeoutMs}ms).`);
        throw new Error(`OpenRouter request failed on attempt ${attempt} after ${elapsed}ms: ${message}`, { cause: error });
      }

      const rawBody = await response.text();
      try {
        payload = rawBody ? JSON.parse(rawBody) as Record<string, unknown> : {};
      } catch {
        throw new Error(`OpenRouter returned invalid response JSON (HTTP ${response.status})`);
      }

      // Permanent errors: never retry 400, 401, 402, 403, 404
      if ([400, 401, 402, 403, 404].includes(response.status)) {
        break;
      }

      // Intelligent 429 rate limit & upstream error handling
      if (response.status === 429 && attempts === 0) {
        const retryAfterHeader = response.headers.get('retry-after');
        const resetHeader = response.headers.get('x-ratelimit-reset');
        const errorPayload = payload.error && typeof payload.error === 'object'
          ? payload.error as Record<string, unknown>
          : {};
        const errorMsg = String(errorPayload.message || '').toLowerCase();

        // Check if free-tier daily/monthly quota or credits are completely exhausted
        const isQuotaExhausted = errorMsg.includes('free-tier') ||
          errorMsg.includes('daily limit') ||
          errorMsg.includes('monthly limit') ||
          errorMsg.includes('credits') ||
          errorPayload.code === 'insufficient_credits';

        if (!isQuotaExhausted) {
          let delayMs = 0;
          let retrySource = '';

          if (retryAfterHeader) {
            const parsedSec = Number(retryAfterHeader);
            if (Number.isFinite(parsedSec) && parsedSec <= 3.0) {
              delayMs = Math.max(250, Math.ceil(parsedSec * 1000)) + Math.floor(Math.random() * 200);
              retrySource = `Retry-After (${parsedSec}s)`;
            }
          } else if (resetHeader) {
            const resetSec = (Number(resetHeader) * 1000 - Date.now()) / 1000;
            if (Number.isFinite(resetSec) && resetSec > 0 && resetSec <= 3.0) {
              delayMs = Math.max(250, Math.ceil(resetSec * 1000)) + Math.floor(Math.random() * 200);
              retrySource = `x-ratelimit-reset (${resetSec.toFixed(2)}s)`;
            }
          } else if (errorMsg.includes('provider returned error')) {
            // Transient upstream provider throttle - apply short jittered retry if within budget
            delayMs = 350 + Math.floor(Math.random() * 200);
            retrySource = 'upstream provider transient throttle';
          }

          if (delayMs > 0 && Date.now() + delayMs + 500 < deadline) {
            console.warn(`[OpenRouter] HTTP 429 received (${retrySource}). Retrying once after ${delayMs}ms (budget remaining: ${deadline - Date.now()}ms)...`);
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            attempts++;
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

export type PrimaryAIProvider = 'gemini' | 'mistral' | 'groq' | 'openrouter' | 'cohere';

function extractCohereContent(message: unknown): string {
  if (!message || typeof message !== 'object') return '';
  const msg = message as Record<string, unknown>;
  if (typeof msg.content === 'string') return msg.content.trim();
  if (Array.isArray(msg.content)) {
    return msg.content
      .filter((part): part is { text: string } =>
        Boolean(part && typeof part === 'object' && typeof (part as any).text === 'string' && (part as any).type !== 'thinking')
      )
      .map((part) => part.text)
      .join('')
      .trim();
  }
  return '';
}

function toCohereJsonSchema(schema: unknown): JsonSchema | undefined {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return undefined;
  const unsupportedKeys = new Set([
    'minLength', 'maxLength', 'pattern', 'minimum', 'maximum',
    'minItems', 'maxItems', 'minProperties', 'maxProperties',
    'exclusiveMinimum', 'exclusiveMaximum'
  ]);

  const converted: JsonSchema = {};
  for (const [k, v] of Object.entries(schema as Record<string, unknown>)) {
    if (unsupportedKeys.has(k)) continue;
    if (k === 'type' && typeof v === 'string') {
      converted[k] = v.toLowerCase();
    } else if (k === 'properties' && v && typeof v === 'object' && !Array.isArray(v)) {
      converted[k] = Object.fromEntries(
        Object.entries(v as Record<string, unknown>).map(([propKey, propVal]) => [propKey, toCohereJsonSchema(propVal) || {}])
      );
    } else if (k === 'items' && v && typeof v === 'object') {
      converted[k] = toCohereJsonSchema(v) || v;
    } else if (Array.isArray(v) && (k === 'anyOf' || k === 'oneOf')) {
      converted[k] = v.map((item) => toCohereJsonSchema(item) || item);
    } else {
      converted[k] = v;
    }
  }
  return converted;
}

async function requestCohere(
  apiKey: string,
  model: string,
  messages: Array<{ role: string; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }>,
  maxTokens = 2048,
  schema?: JsonSchema,
  timeoutMs = 15000,
  jsonMode = false
): Promise<string> {
  const responseFormat = schema
    ? {
      type: 'json_object',
      schema: toCohereJsonSchema(schema)
    }
    : jsonMode ? { type: 'json_object' } : undefined;

  const startedAt = Date.now();
  const requestBody: Record<string, unknown> = {
    model,
    messages,
    max_tokens: maxTokens,
    ...(responseFormat ? { response_format: responseFormat } : {})
  };

  const response = await fetch('https://api.cohere.com/v2/chat', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(requestBody),
    signal: AbortSignal.timeout(timeoutMs)
  });

  const latency = Date.now() - startedAt;
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errMsg = (payload as any).message || (payload as any).error?.message || response.statusText || 'Unknown Cohere error';
    console.error(`[Cohere] ❌ API Error HTTP ${response.status}: ${errMsg} (Latency: ${latency}ms)`);
    throw new Error(`Cohere API Error: ${response.status} ${errMsg}`);
  }

  const message = (payload as any).message;
  const finishReason = (payload as any).finish_reason || 'COMPLETE';
  console.log(`[Cohere] Model used: ${model} | Latency: ${latency}ms | Finish reason: ${finishReason}`);

  const content = extractCohereContent(message);
  if (!content) {
    throw new Error(`Cohere returned empty content (finish_reason: ${finishReason})`);
  }
  return content;
}

export async function generateText(
  prompt: string,
  fallbackToGemini = true,
  primaryAI: PrimaryAIProvider = 'gemini'
): Promise<string> {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const geminiModel = resolveGeminiModel();

  const mistralKey = (process.env.MISTRAL_API_KEY || '').trim();
  const mistralModel = (process.env.MISTRAL_MODEL || 'mistral-medium-latest').trim();

  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const groqModel = resolveGroqModel();

  const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const openrouterModels = resolveOpenRouterModels('text');
  const openrouterModel = openrouterModels[0];

  const cohereKey = (process.env.COHERE_API_KEY || '').trim();
  const cohereModel = resolveCohereModel('text');

  let lastError: Error | null = null;

  const runCohere = async () => {
    console.log(`[AI Engine: generateText] ⏳ Querying Cohere (${cohereModel}, Timeout: 12s)...`);
    return requestCohere(
      cohereKey,
      cohereModel,
      [{ role: 'user', content: prompt }],
      2048,
      undefined,
      12000,
      false
    );
  };

  const runOpenRouter = async () => {
    return requestOpenRouter(
      openrouterKey,
      openrouterModels,
      [{ role: 'user', content: prompt }],
      2048,
      undefined,
      OPENROUTER_TIMEOUT_MS,
      false,
      'text'
    );
  };

  const runMistral = async () => {
    console.log(`[AI Engine: generateText] ⏳ Querying Mistral (${mistralModel}, Timeout: 7s)...`);
    let response = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${mistralKey}` },
      body: JSON.stringify({ model: mistralModel, messages: [{ role: 'user', content: prompt }], max_tokens: 2048 }),
      signal: AbortSignal.timeout(7000)
    });

    if (!response.ok && response.status === 429) {
      console.warn('[AI Engine: generateText] ⚠️ Mistral 429 rate limit exceeded. Backing off 800ms and retrying with mistral-small-latest...');
      await new Promise(r => setTimeout(r, 800));
      response = await fetch('https://api.mistral.ai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${mistralKey}` },
        body: JSON.stringify({ model: 'mistral-small-latest', messages: [{ role: 'user', content: prompt }], max_tokens: 2048 }),
        signal: AbortSignal.timeout(5000)
      });
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Mistral Error: ${response.status} ${errText}`);
    }
    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  };

  const runGroq = async () => {
    console.log(`[AI Engine: generateText] ⏳ Querying Groq (${groqModel}, Timeout: 6s)...`);
    let response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${groqKey}` },
      body: JSON.stringify({ model: groqModel, messages: [{ role: 'user', content: prompt }], max_tokens: 2048 }),
      signal: AbortSignal.timeout(6000)
    });
    if (!response.ok && (response.status === 404 || response.status === 400)) {
      const errText = await response.text().catch(() => '');
      console.warn(`[AI Engine: generateText] ⚠️ Groq model (${groqModel}) returned ${response.status}: ${errText}. Retrying with production model openai/gpt-oss-20b...`);
      await new Promise((resolve) => setTimeout(resolve, 400));
      response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${groqKey}` },
        body: JSON.stringify({ model: 'openai/gpt-oss-20b', messages: [{ role: 'user', content: prompt }], max_tokens: 2048 }),
        signal: AbortSignal.timeout(6000)
      });
      if (!response.ok && (response.status === 404 || response.status === 400)) {
        response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${groqKey}` },
          body: JSON.stringify({ model: 'qwen/qwen3.8-27b', messages: [{ role: 'user', content: prompt }], max_tokens: 2048 }),
          signal: AbortSignal.timeout(6000)
        });
      }
    }
    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Groq Error: ${response.status} ${errText}`);
    }
    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  };

  const runGemini = async () => {
    console.log(`[AI Engine: generateText] ⏳ Querying Gemini (${geminiModel}, Timeout: 15s)...`);
    let response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 2048 }
      }),
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok && (response.status === 503 || response.status === 429 || response.status === 404)) {
      console.warn(`[AI Engine: generateText] ⚠️ Gemini returned ${response.status}. Retrying with gemini-3.8-flash...`);
      await new Promise((resolve) => setTimeout(resolve, 600));
      response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${geminiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 2048 }
        }),
        signal: AbortSignal.timeout(15000)
      });
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini Error: ${response.status} ${errText}`);
    }
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  };

  const attemptOrder = primaryAI === 'cohere'
    ? [
      { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
      { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') },
      { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
      { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
      { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel }
    ]
    : primaryAI === 'openrouter'
      ? [
        { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') },
        { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
        { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
        { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
        { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel }
      ]
      : primaryAI === 'groq'
        ? [
          { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
          { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
          { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') },
          { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
          { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel }
        ]
        : primaryAI === 'mistral'
          ? [
            { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel },
            { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
            { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
            { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
            { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') }
          ]
          : [
            { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
            { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
            { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
            { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') },
            { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel }
          ];

  console.log(`[AI Engine: generateText] 🚀 Starting generation. Primary: ${primaryAI.toUpperCase()}. Pipeline: ${attemptOrder.map(a => a.name).join(' -> ')}`);

  for (let i = 0; i < attemptOrder.length; i++) {
    const attempt = attemptOrder[i];
    if (attempt.key && !attempt.key.includes('your_')) {
      const stepTag = `[${i + 1}/${attemptOrder.length}]`;
      const startTime = Date.now();
      try {
        const result = await attempt.run();
        const duration = Date.now() - startTime;
        if (result && result.trim()) {
          console.log(`[AI Engine: generateText] ✅ ${stepTag} ${attempt.name} SUCCEEDED in ${duration}ms (${result.length} chars generated)`);
          return result;
        }
        console.warn(`[AI Engine: generateText] ⚠️ ${stepTag} ${attempt.name} returned empty text after ${duration}ms. Progressing to next provider...`);
      } catch (e: any) {
        const duration = Date.now() - startTime;
        console.error(`[AI Engine: generateText] ❌ ${stepTag} ${attempt.name} FAILED after ${duration}ms: ${e.message}`);
        lastError = e;
        if (!fallbackToGemini) throw e;
      }
    } else {
      console.log(`[AI Engine: generateText] ⏭️ Skipping ${attempt.name} (API key not configured or contains placeholder)`);
    }
  }

  console.error(`[AI Engine: generateText] 🛑 ALL AI PROVIDERS EXHAUSTED! Last error: ${lastError?.message || 'No valid keys'}`);
  throw lastError || new Error('No valid AI API keys configured (OpenRouter, Groq, Gemini, Mistral, or Cohere)');
}

function cleanAndParseJSON(content: string): any {
  let cleaned = content.replace(/^\s*```(json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
  let parsed: any;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    // If it still fails, try to extract just the first JSON object using regex
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsed = JSON.parse(match[0]);
      } catch (innerError) {
        throw new Error(`JSON parse error: ${(innerError as Error).message}. Output was: ${content.substring(0, 150)}...`);
      }
    } else {
      throw new Error(`Failed to extract JSON. Output was: ${content.substring(0, 150)}...`);
    }
  }

  // Deep-sanitize strings in parsed JSON: unescape literal \n if present, standardize dashes
  const sanitizeValue = (val: any): any => {
    if (typeof val === 'string') {
      let str = val;
      if (str.includes('\\n') || str.includes('\\r')) {
        str = str.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\\r/g, '');
      }
      str = str.replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, '-');
      return str;
    }
    if (Array.isArray(val)) {
      return val.map(sanitizeValue);
    }
    if (val && typeof val === 'object') {
      const res: any = {};
      for (const [k, v] of Object.entries(val)) {
        res[k] = sanitizeValue(v);
      }
      return res;
    }
    return val;
  };

  return sanitizeValue(parsed);
}

export async function generateStructuredData(
  prompt: string,
  fallbackToGemini = true,
  schema?: any,
  primaryAI: PrimaryAIProvider = 'gemini'
): Promise<any> {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const geminiModel = resolveGeminiModel();

  const mistralKey = (process.env.MISTRAL_API_KEY || '').trim();
  const mistralModel = (process.env.MISTRAL_MODEL || 'mistral-medium-latest').trim();

  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const groqModel = resolveGroqModel();

  const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const openrouterModels = resolveOpenRouterModels('structured');
  const openrouterModel = openrouterModels[0];

  const cohereKey = (process.env.COHERE_API_KEY || '').trim();
  const cohereModel = resolveCohereModel('structured');

  let lastError: Error | null = null;

  const runCohere = async () => {
    console.log(`[AI Engine: generateStructuredData] ⏳ Querying Cohere (${cohereModel}, Timeout: 15s)...`);
    const content = await requestCohere(
      cohereKey,
      cohereModel,
      [{ role: 'user', content: prompt }],
      4096,
      schema,
      15000,
      true
    );
    const result = cleanAndParseJSON(content);
    validateStructuredResult(result, schema);
    return result;
  };

  const runGemini = async () => {
    console.log(`[AI Engine: generateStructuredData] ⏳ Querying Gemini (${geminiModel}, Timeout: 20s)...`);
    let response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: schema ? {
          responseMimeType: "application/json",
          responseSchema: schema,
          maxOutputTokens: 4096
        } : { maxOutputTokens: 4096 }
      }),
      signal: AbortSignal.timeout(20000)
    });

    if (!response.ok && (response.status === 503 || response.status === 429 || response.status === 404)) {
      console.warn(`[AI Engine: generateStructuredData] ⚠️ Gemini returned ${response.status}. Retrying with gemini-3-flash-preview...`);
      await new Promise((resolve) => setTimeout(resolve, 600));
      response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${geminiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: schema ? {
            responseMimeType: "application/json",
            responseSchema: schema,
            maxOutputTokens: 4096
          } : { maxOutputTokens: 4096 }
        }),
        signal: AbortSignal.timeout(20000)
      });
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini API Error: ${response.status} ${errText}`);
    }

    const data = await response.json();
    const parts = data.candidates?.[0]?.content?.parts || [];
    const content = parts.map((p: any) => p.text).join('');

    const finishReason = data.candidates?.[0]?.finishReason;
    if (finishReason && finishReason !== 'STOP') {
      console.warn(`[AI Engine: generateStructuredData] ⚠️ Gemini finished with non-stop reason: ${finishReason}`);
    }

    if (content) return cleanAndParseJSON(content);
    return {};
  };

  const runMistral = async () => {
    console.log(`[AI Engine: generateStructuredData] ⏳ Querying Mistral (${mistralModel}, Timeout: 12s)...`);
    let response = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${mistralKey}`
      },
      body: JSON.stringify({
        model: mistralModel,
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' }
      }),
      signal: AbortSignal.timeout(12000)
    });

    if (!response.ok && response.status === 429) {
      console.warn('[AI Engine: generateStructuredData] ⚠️ Mistral 429 rate limit exceeded. Backing off 800ms and retrying with mistral-small-latest...');
      await new Promise((resolve) => setTimeout(resolve, 800));
      response = await fetch('https://api.mistral.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${mistralKey}`
        },
        body: JSON.stringify({
          model: 'mistral-small-latest',
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' }
        }),
        signal: AbortSignal.timeout(6000)
      });
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Mistral API Error: ${response.status} ${errText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (content) return cleanAndParseJSON(content);
    return {};
  };

  const runGroq = async () => {
    console.log(`[AI Engine: generateStructuredData] ⏳ Querying Groq (${groqModel}, Timeout: 6s)...`);
    const groqPrompt = /json/i.test(prompt) ? prompt : `${prompt}\nRespond in valid JSON format.`;
    let response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${groqKey}`
      },
      body: JSON.stringify({
        model: groqModel,
        messages: [{ role: 'user', content: groqPrompt }],
        response_format: { type: 'json_object' },
        max_tokens: 800
      }),
      signal: AbortSignal.timeout(6000)
    });

    if (!response.ok && (response.status === 404 || response.status === 400)) {
      const errText = await response.text().catch(() => '');
      console.warn(`[AI Engine: generateStructuredData] ⚠️ Groq model (${groqModel}) returned ${response.status}: ${errText}. Retrying with production model openai/gpt-oss-20b...`);
      await new Promise((resolve) => setTimeout(resolve, 400));
      response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${groqKey}`
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-20b',
          messages: [{ role: 'user', content: groqPrompt }],
          response_format: { type: 'json_object' },
          max_tokens: 2048
        }),
        signal: AbortSignal.timeout(6000)
      });
      if (!response.ok && (response.status === 404 || response.status === 400)) {
        response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${groqKey}`
          },
          body: JSON.stringify({
            model: 'qwen/qwen3.8-27b',
            messages: [{ role: 'user', content: groqPrompt }],
            response_format: { type: 'json_object' },
            max_tokens: 2048
          }),
          signal: AbortSignal.timeout(6000)
        });
      }
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Groq API Error: ${response.status} ${errText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (content) return cleanAndParseJSON(content);
    return {};
  };

  const runOpenRouter = async () => {
    const content = await requestOpenRouter(
      openrouterKey,
      openrouterModels,
      [{ role: 'user', content: prompt }],
      4096,
      schema,
      OPENROUTER_TIMEOUT_MS,
      true,
      'structured'
    );
    const result = cleanAndParseJSON(content);
    validateStructuredResult(result, schema);
    // If output contains non-Latin scripts (e.g. CJK Chinese), fail OpenRouter so it falls back to Groq/Gemini
    if (/[\u4E00-\u9FFF]/.test(JSON.stringify(result))) {
      throw new Error('OpenRouter response contained non-English script');
    }
    console.log('[OpenRouter] JSON validation: passed');
    return result;
  };

  const attemptOrder = primaryAI === 'cohere'
    ? [
      { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
      { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') },
      { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
      { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
      { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel }
    ]
    : primaryAI === 'openrouter'
      ? [
        { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') },
        { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
        { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
        { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
        { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel }
      ]
      : primaryAI === 'groq'
        ? [
          { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
          { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
          { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') },
          { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
          { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel }
        ]
        : primaryAI === 'mistral'
          ? [
            { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel },
            { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
            { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
            { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
            { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') }
          ]
          : [
            { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
            { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
            { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
            { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') },
            { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel }
          ];

  console.log(`[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: ${primaryAI.toUpperCase()}. Pipeline: ${attemptOrder.map(a => a.name).join(' -> ')}`);

  for (let i = 0; i < attemptOrder.length; i++) {
    const attempt = attemptOrder[i];
    if (attempt.key && attempt.key !== 'your_gemini_api_key_here' && attempt.key !== 'your_mistral_api_key_here' && attempt.key !== 'your_groq_api_key_here' && attempt.key !== 'your_openrouter_api_key_here' && attempt.key !== 'your_cohere_api_key_here') {
      const stepTag = `[${i + 1}/${attemptOrder.length}]`;
      const startTime = Date.now();
      try {
        const result = await attempt.run();
        const duration = Date.now() - startTime;
        validateStructuredResult(result, schema);
        const hasStructuredResult = result !== undefined && (result !== null || Boolean(schema));
        if (hasStructuredResult) {
          const keys = result !== null && typeof result === 'object' ? Object.keys(result).join(', ') : 'valid';
          console.log(`[AI Engine: generateStructuredData] ✅ ${stepTag} ${attempt.name} SUCCEEDED in ${duration}ms! Parsed payload keys: [${keys}]`);
          return result;
        }
        console.warn(`[AI Engine: generateStructuredData] ⚠️ ${stepTag} ${attempt.name} returned empty structured object after ${duration}ms. Progressing to next provider...`);
      } catch (e: any) {
        const duration = Date.now() - startTime;
        console.error(`[AI Engine: generateStructuredData] ❌ ${stepTag} ${attempt.name} FAILED after ${duration}ms: ${e.message}`);
        lastError = e;
      }
    } else {
      console.log(`[AI Engine: generateStructuredData] ⏭️ Skipping ${attempt.name} (API key not configured or contains placeholder)`);
    }
  }

  console.error(`[AI Engine: generateStructuredData] 🛑 ALL AI PROVIDERS EXHAUSTED for structured data! Last error: ${lastError?.message || 'No valid keys'}`);
  throw lastError || new Error('No valid AI API keys configured (OpenRouter, Groq, Gemini, Mistral, or Cohere)');
}

export async function extractFromImage(
  base64Image: string,
  mimeType: string,
  prompt: string,
  fallbackToGemini = true,
  primaryAI: PrimaryAIProvider = 'gemini'
): Promise<any> {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const geminiModel = resolveGeminiModel();

  const mistralKey = (process.env.MISTRAL_API_KEY || '').trim();

  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const groqModel = (process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b').trim();

  const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const openrouterModels = resolveOpenRouterModels('vision');
  const openrouterModel = openrouterModels[0];

  const cohereKey = (process.env.COHERE_API_KEY || '').trim();
  const cohereModel = resolveCohereModel('vision');

  let lastError: Error | null = null;

  const runCohere = async () => {
    console.log(`[AI Engine: extractFromImage] ⏳ Querying Cohere Vision (${cohereModel}, Timeout: 15s)...`);
    const content = await requestCohere(
      cohereKey,
      cohereModel,
      [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64Image}` } }
          ]
        }
      ],
      2048,
      undefined,
      15000,
      true
    );
    return cleanAndParseJSON(content);
  };

  const runMistral = async () => {
    console.log(`[AI Engine: extractFromImage] ⏳ Querying Mistral Vision (pixtral-12b-2409, Timeout: 12s)...`);
    let response = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${mistralKey}`
      },
      body: JSON.stringify({
        model: 'pixtral-12b-2409',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64Image}` } }
            ]
          }
        ],
        response_format: { type: 'json_object' }
      }),
      signal: AbortSignal.timeout(12000)
    });

    if (!response.ok && response.status === 429) {
      console.warn('[AI Engine: extractFromImage] ⚠️ Mistral Vision 429 rate limit reached. Waiting 800ms before retry...');
      await new Promise(r => setTimeout(r, 800));
      response = await fetch('https://api.mistral.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${mistralKey}`
        },
        body: JSON.stringify({
          model: 'pixtral-12b-2409',
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: prompt },
                { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64Image}` } }
              ]
            }
          ],
          response_format: { type: 'json_object' }
        }),
        signal: AbortSignal.timeout(10000)
      });
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Mistral Vision API Error: ${response.status} ${errText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (content) return cleanAndParseJSON(content);
    return {};
  };

  const runGemini = async () => {
    console.log(`[AI Engine: extractFromImage] ⏳ Querying Gemini Vision (${geminiModel}, Timeout: 10s)...`);
    let response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: mimeType,
                  data: base64Image
                }
              }
            ]
          }
        ],
        generationConfig: {
          maxOutputTokens: 2048
        }
      }),
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok && (response.status === 404 || response.status === 503 || response.status === 429)) {
      console.warn(`[AI Engine: extractFromImage] ⚠️ Gemini Vision returned ${response.status}. Retrying with gemini-3.8-flash...`);
      await new Promise((resolve) => setTimeout(resolve, 600));
      response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${geminiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType: mimeType,
                    data: base64Image
                  }
                }
              ]
            }
          ],
          generationConfig: {
            maxOutputTokens: 2048
          }
        }),
        signal: AbortSignal.timeout(10000)
      });
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini Vision API Error: ${response.status} ${errText}`);
    }

    const data = await response.json();
    const parts = data.candidates?.[0]?.content?.parts || [];
    const content = parts.map((p: any) => p.text).join('');
    if (content) return cleanAndParseJSON(content);
    return {};
  };

  const runGroq = async () => {
    console.log(`[AI Engine: extractFromImage] ⏳ Querying Groq Vision (${groqModel}, Timeout: 10s)...`);
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${groqKey}`
      },
      body: JSON.stringify({
        model: 'qwen/qwen3.8-27b',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64Image}` } }
            ]
          }
        ],
        response_format: { type: 'json_object' },
        max_tokens: 4096
      }),
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Groq Vision API Error: ${response.status} ${errText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (content) return cleanAndParseJSON(content);
    return {};
  };

  const runOpenRouter = async () => {
    const content = await requestOpenRouter(
      openrouterKey,
      openrouterModels,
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
  };

  const attemptOrder = primaryAI === 'cohere'
    ? [
      { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
      { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') },
      { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
      { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
      { name: 'Mistral', run: runMistral, key: mistralKey, model: 'pixtral-12b-2409' }
    ]
    : primaryAI === 'openrouter'
      ? [
        { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') },
        { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
        { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
        { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
        { name: 'Mistral', run: runMistral, key: mistralKey, model: 'pixtral-12b-2409' }
      ]
      : primaryAI === 'groq'
        ? [
          { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
          { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
          { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') },
          { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
          { name: 'Mistral', run: runMistral, key: mistralKey, model: 'pixtral-12b-2409' }
        ]
        : primaryAI === 'mistral'
          ? [
            { name: 'Mistral', run: runMistral, key: mistralKey, model: 'pixtral-12b-2409' },
            { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
            { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
            { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
            { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') }
          ]
          : [
            { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
            { name: 'Cohere', run: runCohere, key: cohereKey, model: cohereModel },
            { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
            { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModels.join(' -> ') },
            { name: 'Mistral', run: runMistral, key: mistralKey, model: 'pixtral-12b-2409' }
          ];

  console.log(`[AI Engine: extractFromImage] 🚀 Image Vision extraction initiated. Primary: ${primaryAI.toUpperCase()}. Pipeline: ${attemptOrder.map(a => a.name).join(' -> ')}`);

  for (let i = 0; i < attemptOrder.length; i++) {
    const attempt = attemptOrder[i];
    if (attempt.key && attempt.key !== 'your_gemini_api_key_here' && attempt.key !== 'your_mistral_api_key_here' && attempt.key !== 'your_groq_api_key_here' && attempt.key !== 'your_openrouter_api_key_here' && attempt.key !== 'your_cohere_api_key_here') {
      const stepTag = `[${i + 1}/${attemptOrder.length}]`;
      const startTime = Date.now();
      try {
        const result = await attempt.run();
        const duration = Date.now() - startTime;
        if (result && (typeof result === 'object' ? Object.keys(result).length > 0 : Boolean(result))) {
          const leadCount = result.leads?.length ?? (Object.keys(result).length > 0 ? 1 : 0);
          console.log(`[AI Engine: extractFromImage] ✅ ${stepTag} ${attempt.name} Vision SUCCEEDED in ${duration}ms! Found ${leadCount} lead(s).`);
          return result;
        }
        console.warn(`[AI Engine: extractFromImage] ⚠️ ${stepTag} ${attempt.name} Vision returned empty result after ${duration}ms. Progressing to next provider...`);
      } catch (e: any) {
        const duration = Date.now() - startTime;
        console.error(`[AI Engine: extractFromImage] ❌ ${stepTag} ${attempt.name} Vision FAILED after ${duration}ms: ${e.message}`);
        lastError = e;
      }
    } else {
      console.log(`[AI Engine: extractFromImage] ⏭️ Skipping ${attempt.name} Vision (API key not configured)`);
    }
  }

  console.error(`[AI Engine: extractFromImage] 🛑 ALL VISION PROVIDERS EXHAUSTED! Last error: ${lastError?.message || 'No valid keys'}`);
  throw lastError || new Error('No valid AI API keys configured (OpenRouter, Groq, Gemini, Mistral, or Cohere)');
}