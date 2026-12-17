import type { JsonSchema, OpenRouterMessage, ProviderDiagnosticResult } from './types.ts';
import { cleanAndParseJSON, sanitizeErrorDetail, toJsonSchema, validateStructuredResult } from './utils.ts';

const OPENROUTER_MODELS_API = 'https://openrouter.ai/api/v1/models';
const OPENROUTER_MODELS_CACHE_TTL_MS = Number(process.env.OPENROUTER_MODELS_CACHE_TTL_MS) || 15 * 60 * 1000;

export interface DynamicOpenRouterModel {
  id: string;
  contextLength: number;
  supportsStructured: boolean;
  supportsResponseFormat: boolean;
  supportsVision: boolean;
  hasReasoning: boolean;
  isStealthPreview: boolean;
}

const KNOWN_DISCONTINUED_FREE_MODELS = new Set<string>([
  'openrouter/free',
  'particle-ai/particle-1:free',
  'baidu/ernie-5.5-flash-preview:free',
  'inclusionai/ling-3.2-flash:free',
  'meta-llama/llama-3.3-70b-instruct:free',
  'qwen/qwen-2.5-coder-32b-instruct:free',
  'meta-llama/llama-3.2-11b-vision-instruct:free',
  'meta-llama/llama-3.1-8b-instruct:free',
  'meta-llama/llama-3-8b-instruct:free'
]);

const DEFAULT_FALLBACK_FREE_TEXT_MODELS = [
  'meta/muse-ember-1.1:free',
  'recursive/flint-v1.1:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
  'google/gemma-4-31b-it:free'
];

const DEFAULT_FALLBACK_FREE_VISION_MODELS = [
  'meta/muse-ember-1.1:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free'
];

interface ModelHealthEntry {
  penaltyUntil: number;
  avgLatencyMs: number;
}

let runtimeDiscontinuedModels = new Set<string>(KNOWN_DISCONTINUED_FREE_MODELS);
let runtimeModelHealth = new Map<string, ModelHealthEntry>();
let cachedCatalogModels: DynamicOpenRouterModel[] = [];
let catalogLastFetchedAt = 0;
let inflightCatalogSync: Promise<DynamicOpenRouterModel[]> | null = null;

function isModelInCooldown(modelId: string): boolean {
  const entry = runtimeModelHealth.get(modelId.trim());
  return Boolean(entry && entry.penaltyUntil > Date.now());
}

export function markOpenRouterModelCooldown(modelId: string, cooldownMs = 10 * 60 * 1000): void {
  const trimmed = (modelId || '').trim();
  if (!trimmed || trimmed === 'none' || trimmed === 'unknown') return;
  const prev = runtimeModelHealth.get(trimmed);
  runtimeModelHealth.set(trimmed, {
    penaltyUntil: Date.now() + cooldownMs,
    avgLatencyMs: prev?.avgLatencyMs || 0
  });
}

function recordOpenRouterModelSuccess(modelId: string, latencyMs: number): void {
  const trimmed = (modelId || '').trim();
  if (!trimmed || trimmed === 'none' || trimmed === 'unknown') return;
  const prev = runtimeModelHealth.get(trimmed);
  const smoothed = prev && prev.avgLatencyMs > 0
    ? Math.round(prev.avgLatencyMs * 0.6 + latencyMs * 0.4)
    : Math.round(latencyMs);
  runtimeModelHealth.set(trimmed, {
    penaltyUntil: 0,
    avgLatencyMs: smoothed
  });
}

function isRetiredFreeModel(modelId: string): boolean {
  const normalized = modelId.trim();
  if (!normalized || normalized === 'none') return true;
  if (runtimeDiscontinuedModels.has(normalized)) return true;
  if (normalized.includes('llama-3.1')) return true;
  return false;
}

export function markOpenRouterModelDiscontinued(modelId: string): void {
  const trimmed = (modelId || '').trim();
  if (!trimmed || trimmed === 'none') return;
  runtimeDiscontinuedModels.add(trimmed);
  cachedCatalogModels = cachedCatalogModels.filter((m) => m.id !== trimmed);
}

export function getDiscontinuedOpenRouterModels(): string[] {
  return Array.from(runtimeDiscontinuedModels);
}

export function resetOpenRouterDynamicState(): void {
  runtimeDiscontinuedModels = new Set<string>(KNOWN_DISCONTINUED_FREE_MODELS);
  runtimeModelHealth = new Map<string, ModelHealthEntry>();
  cachedCatalogModels = [];
  catalogLastFetchedAt = 0;
  inflightCatalogSync = null;
}

function rankCatalogModelsForTask(
  models: DynamicOpenRouterModel[],
  taskType: 'text' | 'structured' | 'vision'
): string[] {
  const active = models.filter((m) => !isRetiredFreeModel(m.id));
  const pool = taskType === 'vision'
    ? active.filter((m) => m.supportsVision)
    : active;

  const scored = [...pool].sort((a, b) => {
    const score = (m: DynamicOpenRouterModel): number => {
      let s = 0;
      if (!isModelInCooldown(m.id)) s += 1000;
      if (!m.isStealthPreview) s += 100;
      if (taskType === 'structured') {
        if (m.supportsStructured) s += 60;
        if (m.supportsResponseFormat) s += 40;
      } else if (taskType === 'vision') {
        if (m.supportsResponseFormat) s += 35;
        if (m.supportsStructured) s += 25;
      } else {
        if (m.supportsResponseFormat) s += 30;
        if (m.supportsStructured) s += 20;
      }
      const health = runtimeModelHealth.get(m.id);
      if (health && health.avgLatencyMs > 0) {
        if (health.avgLatencyMs < 5000) s += 50;
        else if (health.avgLatencyMs < 9000) s += 20;
      }
      // Mild preference for larger context windows within reasonable bounds
      s += Math.min(20, Math.floor((m.contextLength || 0) / 100000));
      return s;
    };
    return score(b) - score(a);
  });

  return scored.map((m) => m.id);
}

/**
 * Fetches OpenRouter's public /api/v1/models catalog and caches active zero-cost `:free` models.
 * Rejects any paid models and never strips `:free` suffixes.
 */
export async function syncOpenRouterFreeModels(forceRefresh = false): Promise<DynamicOpenRouterModel[]> {
  const now = Date.now();
  if (!forceRefresh && cachedCatalogModels.length > 0 && now - catalogLastFetchedAt < OPENROUTER_MODELS_CACHE_TTL_MS) {
    return cachedCatalogModels;
  }

  if (inflightCatalogSync) {
    return inflightCatalogSync;
  }

  inflightCatalogSync = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(OPENROUTER_MODELS_API, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: controller.signal
      });
      if (!res.ok) {
        throw new Error(`OpenRouter models catalog returned HTTP ${res.status}`);
      }
      const json = await res.json();
      const rawList = Array.isArray(json?.data) ? json.data : [];

      const freePool: DynamicOpenRouterModel[] = [];
      for (const item of rawList) {
        if (!item || typeof item.id !== 'string') continue;
        const id = item.id.trim();
        // Strictly enforce `:free` suffix and zero prompt/completion pricing
        if (!id.endsWith(':free')) continue;
        if (Number(item.pricing?.prompt) !== 0 || Number(item.pricing?.completion) !== 0) continue;
        if (isRetiredFreeModel(id)) continue;

        const params = Array.isArray(item.supported_parameters)
          ? item.supported_parameters.map((p: unknown) => String(p).toLowerCase())
          : [];
        // Exclude dedicated tool-calling-only endpoints that reject plain text/JSON chat prompts
        const isToolOnlyEndpoint =
          /toolcall/i.test(id) ||
          (params.length > 0 && params.includes('tools') && !params.includes('max_tokens') && !params.includes('temperature'));
        if (isToolOnlyEndpoint) continue;
        const modality = String(item.architecture?.modality || '').toLowerCase();
        const inputModalities = Array.isArray(item.architecture?.input_modalities)
          ? item.architecture.input_modalities.map((m: unknown) => String(m).toLowerCase())
          : [];

        freePool.push({
          id,
          contextLength: Number(item.context_length) || 0,
          supportsStructured: params.includes('structured_outputs'),
          supportsResponseFormat: params.includes('response_format'),
          supportsVision: modality.includes('image') || inputModalities.includes('image'),
          hasReasoning: params.includes('reasoning') || params.includes('include_reasoning'),
          isStealthPreview: id.startsWith('~')
        });
      }

      if (freePool.length > 0) {
        cachedCatalogModels = freePool;
        catalogLastFetchedAt = Date.now();
        console.log(`[OpenRouter] 🔄 Synced ${freePool.length} active zero-cost :free models from live catalog.`);
      }
      return cachedCatalogModels;
    } catch (err: any) {
      console.warn(`[OpenRouter] ⚠️ Could not sync live free models catalog (${err?.message || 'unknown error'}). Using active fallback pool.`);
      return cachedCatalogModels;
    } finally {
      clearTimeout(timer);
      inflightCatalogSync = null;
    }
  })();

  return inflightCatalogSync;
}

export function resolveOpenRouterModels(
  taskType: 'text' | 'structured' | 'vision' = 'text',
  rawModel?: string
): string[] {
  const customModel = (rawModel || process.env.OPENROUTER_MODEL || '').trim();
  const rawFallbackEnv = process.env.OPENROUTER_FALLBACK_MODELS;
  const isExplicitlySingle =
    rawFallbackEnv !== undefined &&
    (rawFallbackEnv.trim() === '' || rawFallbackEnv.trim().toLowerCase() === 'none');

  const dynamicTaskPool = rankCatalogModelsForTask(cachedCatalogModels, taskType);
  const rawFallbackPool = (taskType === 'vision'
    ? DEFAULT_FALLBACK_FREE_VISION_MODELS
    : DEFAULT_FALLBACK_FREE_TEXT_MODELS
  ).filter((m) => !isRetiredFreeModel(m));

  const healthyFallbackPool = rawFallbackPool.filter((m) => !isModelInCooldown(m));
  const fallbackPool = healthyFallbackPool.length > 0 ? healthyFallbackPool : rawFallbackPool;

  const combinedCandidates = Array.from(new Set([...dynamicTaskPool, ...fallbackPool]));
  const healthyCombined = combinedCandidates.filter((m) => !isModelInCooldown(m));
  const prioritizedPool = healthyCombined.length > 0 ? healthyCombined : combinedCandidates;

  let primary = customModel;
  // Normalize empty, 'auto', discontinued, or cooled-down auto picks cleanly to an active healthy model
  if (!primary || primary.toLowerCase() === 'auto' || isRetiredFreeModel(primary)) {
    primary = prioritizedPool[0] || (taskType === 'vision' ? 'nvidia/nemotron-3.5-super-vl:free' : 'meta/muse-ember-1.1:free');
  }

  // Only honor single-model mode when the user configured a live custom model (not auto/empty/retired)
  if (isExplicitlySingle && customModel && customModel.toLowerCase() !== 'auto' && !isRetiredFreeModel(customModel)) {
    return [primary];
  }

  const envFallbacks = (rawFallbackEnv || '')
    .split(',')
    .map((m) => m.trim())
    .filter((m) => Boolean(m) && !isRetiredFreeModel(m));

  const combined = [primary, ...envFallbacks, ...prioritizedPool];
  // Deduplicate while preserving order, excluding retired models, and strictly cap at 3 per OpenRouter API constraints
  const filtered = Array.from(new Set(combined.filter((m) => Boolean(m) && !isRetiredFreeModel(m))));
  return filtered.slice(0, 3);
}

/**
 * Ensures the live OpenRouter free model catalog is fresh before resolving models in runtime environments,
 * while remaining side-effect-free when running inside `node --test` suites unless explicitly synced.
 */
export async function resolveOpenRouterModelsAsync(
  taskType: 'text' | 'structured' | 'vision' = 'text',
  rawModel?: string
): Promise<string[]> {
  if (!process.env.NODE_TEST_CONTEXT) {
    await syncOpenRouterFreeModels(false);
  }
  return resolveOpenRouterModels(taskType, rawModel);
}

export function resolveOpenRouterModel(rawModel?: string): string {
  return resolveOpenRouterModels('text', rawModel)[0];
}

const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_TIMEOUT_MS = Number(process.env.OPENROUTER_TIMEOUT_MS) || 15000;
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
  const triedModels = new Set<string>();
  let includeReasoningEffort = true;
  let currentMaxTokens = maxTokens;

  const releaseSlot = await acquireOpenRouterSlot(Math.min(timeoutMs, 5000));

  try {
    while (true) {
      const attempt = attempts + 1;
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) {
        throw new Error(`OpenRouter request timed out before attempt ${attempt} (total budget: ${timeoutMs}ms)`);
      }

      for (const m of currentModels) triedModels.add(m);
      const attemptStart = Date.now();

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
        models: currentModels,
        messages,
        max_tokens: currentMaxTokens,
        provider: providerConfig,
        reasoning: includeReasoningEffort
          ? { effort: 'minimal', exclude: true }
          : { exclude: true }
      };
      if (responseFormat) {
        requestBody.response_format = responseFormat;
      }

      // Cap single attempt at ~60% of budget (min 8.5s) when alternatives exist so slow upstream stalls leave time to rotate
      const singleAttemptCap = attempts === 0 && timeoutMs >= 12000
        ? Math.max(8500, Math.floor(timeoutMs * 0.6))
        : remainingMs;
      const attemptTimeout = Math.max(1500, Math.min(remainingMs, singleAttemptCap));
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
        // Read body while controller.signal is active and let AbortError propagate instead of swallowing timeouts
        const rawBodyText = await response.text();
        if (rawBodyText) {
          try {
            payload = JSON.parse(rawBodyText);
          } catch {
            payload = {};
          }
        } else {
          payload = {};
        }
      } catch (fetchErr: any) {
        clearTimeout(timer);
        if (fetchErr.name === 'AbortError') {
          for (const m of currentModels) {
            markOpenRouterModelCooldown(m, 10 * 60 * 1000);
          }
          attempts++;
          const timeLeft = deadline - Date.now();
          const freshPool = resolveOpenRouterModels(taskType).filter((m) => !triedModels.has(m));
          if (attempts < 2 && timeLeft > 2500 && freshPool.length > 0) {
            currentModels = freshPool.slice(0, 3);
            console.warn(`[OpenRouter] ⏱️ Attempt ${attempt} timed out after ${attemptTimeout}ms. Cooled stalled models and rotating to [${currentModels.join(', ')}] (${timeLeft}ms left)...`);
            continue;
          }
          throw new Error(`OpenRouter request timed out after ${attemptTimeout}ms on attempt ${attempt}`);
        }
        throw fetchErr;
      }
      clearTimeout(timer);
      const attemptLatencyMs = Date.now() - attemptStart;
      attempts++;

      if (response.status === 429 && attempts < 2) {
        for (const m of currentModels) {
          markOpenRouterModelCooldown(m, 3 * 60 * 1000);
        }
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

      // Auto-evict discontinued/unavailable free models on HTTP 404, refresh catalog and retry with live free alternatives
      if (!response.ok && attempts < 3) {
        const errorPayload = payload.error && typeof payload.error === 'object'
          ? payload.error as Record<string, unknown>
          : {};
        const errorMsg = String(errorPayload.message || '');
        const isToolOnlyError = response.status === 400 && /requires a non-empty 'tools' array/i.test(errorMsg);
        const isDiscontinuedFree =
          response.status === 404 ||
          isToolOnlyError ||
          /no endpoints found|unavailable for free|free.*(?:ended|discontinued)|paid version/i.test(errorMsg);

        if (isDiscontinuedFree) {
          const matchedDead = currentModels.filter((m) => errorMsg.includes(m));
          const toEvict = matchedDead.length > 0 ? matchedDead : currentModels;
          for (const deadModel of toEvict) {
            // Never automatically strip ':free'; evict dead slug completely and fall back within zero-cost pool
            if (deadModel.endsWith(':free')) {
              markOpenRouterModelDiscontinued(deadModel);
            }
          }
          console.warn(`[OpenRouter] 🗑️ Evicted unusable free model(s): [${toEvict.join(', ')}]. Refreshing live free model pool...`);

          const timeLeft = deadline - Date.now();
          if (timeLeft > 1500) {
            await syncOpenRouterFreeModels(true).catch(() => []);
            const replacementModels = resolveOpenRouterModels(taskType).filter(
              (m) => !currentModels.includes(m)
            );
            const fallbackPool = replacementModels.length > 0
              ? replacementModels
              : resolveOpenRouterModels(taskType);

            const hasNewCandidate = fallbackPool.some((m) => !currentModels.includes(m));
            if (fallbackPool.length > 0 && hasNewCandidate) {
              currentModels = fallbackPool.slice(0, 3);
              console.log(`[OpenRouter] 🔁 Retrying seamlessly with replacement free model(s): [${currentModels.join(', ')}]`);
              continue;
            }
          }
        }
      }

      // If an endpoint rejects reasoning.effort, fall back cleanly to { exclude: true } without failing
      if (response.status === 400 && includeReasoningEffort && attempts < 3) {
        const errorPayload = payload.error && typeof payload.error === 'object'
          ? payload.error as Record<string, unknown>
          : {};
        const errorMsg = String(errorPayload.message || '');
        if (/reasoning|effort/i.test(errorMsg)) {
          includeReasoningEffort = false;
          console.warn('[OpenRouter] ⚠️ Endpoint rejected reasoning.effort; retrying with reasoning.exclude=true only.');
          continue;
        }
      }

      // If a reasoning model consumes all max_tokens internally (finish_reason === 'length' with empty content),
      // penalize the stalled model, bump token headroom and rotate cleanly away
      if (response.ok && attempts < 3) {
        const choicesList = Array.isArray(payload.choices) ? payload.choices : [];
        const firstChoice = choicesList[0] && typeof choicesList[0] === 'object'
          ? choicesList[0] as Record<string, unknown>
          : {};
        const firstMessage = firstChoice.message && typeof firstChoice.message === 'object'
          ? firstChoice.message
          : {};
        const firstFinish = typeof firstChoice.finish_reason === 'string' ? firstChoice.finish_reason : '';
        const textOut = extractOpenRouterContent(firstMessage);

        if (firstFinish === 'length' && !textOut) {
          const exhaustedModel = typeof payload.model === 'string' ? payload.model : currentModels[0];
          markOpenRouterModelCooldown(exhaustedModel, 10 * 60 * 1000);
          const timeLeft = deadline - Date.now();
          if (timeLeft > 2000) {
            currentMaxTokens = Math.min(8192, currentMaxTokens * 2);
            const remainingModels = currentModels.filter((m) => m !== exhaustedModel && !isModelInCooldown(m));
            const poolCandidates = resolveOpenRouterModels(taskType).filter((m) => m !== exhaustedModel && !isModelInCooldown(m));
            const rotated = Array.from(new Set([...remainingModels, ...poolCandidates, exhaustedModel])).slice(0, 3);
            if (rotated.length > 0) {
              currentModels = rotated;
            }
            console.warn(`[OpenRouter] ⚠️ "${exhaustedModel}" exhausted ${maxTokens} tokens reasoning with empty content (finish_reason: length). Retrying with max_tokens=${currentMaxTokens} and models=[${currentModels.join(', ')}]...`);
            continue;
          }
        } else if (textOut && firstFinish !== 'length') {
          const wonModel = typeof payload.model === 'string' ? payload.model : currentModels[0];
          recordOpenRouterModelSuccess(wonModel, attemptLatencyMs);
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
    4096,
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
    6144,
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
  const models = await resolveOpenRouterModelsAsync('text');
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
