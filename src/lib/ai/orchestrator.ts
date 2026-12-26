import type { JsonSchema, PrimaryAIProvider, ProviderDiagnosticResult } from './types.ts';
import { validateStructuredResult } from './utils.ts';
import { diagnoseOpenRouter, resolveOpenRouterModelsAsync, runOpenRouterStructured, runOpenRouterText, runOpenRouterVision } from './openrouter.ts';
import { diagnoseCohere, resolveCohereModel, runCohereStructured, runCohereText, runCohereVision } from './cohere.ts';
import { diagnoseGroq, resolveGroqModel, runGroqStructured, runGroqText, runGroqVision } from './groq.ts';
import { diagnoseGemini, resolveGeminiModel, runGeminiStructured, runGeminiText, runGeminiVision } from './gemini.ts';
import { diagnoseMistral, resolveMistralModel, runMistralStructured, runMistralText, runMistralVision } from './mistral.ts';

const TRANSIENT_PROVIDER_COOLDOWN_MS = 3 * 60 * 1000;
const PERMANENT_PROVIDER_COOLDOWN_MS = 10 * 60 * 1000;

interface ProviderCooldownEntry {
  until: number;
  reason: string;
}

const providerCooldowns = new Map<PrimaryAIProvider, ProviderCooldownEntry>();

const PROVIDER_DISPLAY_NAMES: Record<PrimaryAIProvider, string> = {
  cohere: 'Cohere',
  openrouter: 'OpenRouter',
  groq: 'Groq',
  gemini: 'Gemini',
  mistral: 'Mistral'
};

const PROVIDER_PRIORITY_ORDERS: Record<PrimaryAIProvider, readonly PrimaryAIProvider[]> = {
  cohere: ['cohere', 'openrouter', 'groq', 'gemini', 'mistral'],
  openrouter: ['openrouter', 'cohere', 'groq', 'gemini', 'mistral'],
  groq: ['groq', 'cohere', 'openrouter', 'gemini', 'mistral'],
  mistral: ['mistral', 'cohere', 'groq', 'gemini', 'openrouter'],
  gemini: ['gemini', 'cohere', 'groq', 'openrouter', 'mistral']
};

function isConfiguredApiKey(key: string): boolean {
  const trimmed = key.trim();
  return Boolean(trimmed && !trimmed.includes('your_'));
}

function resolveCooldownDurationMs(reason: string): number {
  const configured = Number(process.env.AI_PROVIDER_COOLDOWN_MS);
  if (Number.isFinite(configured) && configured > 0) {
    return configured;
  }
  if (/\b(401|402|403)\b|insufficient_credits|unauthorized|invalid.*api.?key|expired/i.test(reason)) {
    return PERMANENT_PROVIDER_COOLDOWN_MS;
  }
  return TRANSIENT_PROVIDER_COOLDOWN_MS;
}

/**
 * Returns true if the provider is currently in temporary failure cooldown.
 */
export function isProviderInCooldown(provider: PrimaryAIProvider): boolean {
  const entry = providerCooldowns.get(provider);
  if (!entry) return false;
  if (entry.until <= Date.now()) {
    providerCooldowns.delete(provider);
    return false;
  }
  return true;
}

/**
 * Puts a failing provider into temporary cooldown so subsequent requests jump
 * directly to the next healthy provider without repeating slow failures.
 */
export function markProviderCooldown(
  provider: PrimaryAIProvider,
  reason = 'request failed',
  durationMs?: number
): void {
  const ms = durationMs ?? resolveCooldownDurationMs(reason);
  providerCooldowns.set(provider, {
    until: Date.now() + ms,
    reason: reason.slice(0, 140)
  });
}

export function clearProviderCooldown(provider: PrimaryAIProvider): void {
  providerCooldowns.delete(provider);
}

export function resetProviderCooldowns(): void {
  providerCooldowns.clear();
}

export function getProviderCooldownState(): Partial<Record<PrimaryAIProvider, { remainingMs: number; reason: string }>> {
  const now = Date.now();
  const state: Partial<Record<PrimaryAIProvider, { remainingMs: number; reason: string }>> = {};
  for (const [provider, entry] of providerCooldowns.entries()) {
    if (entry.until > now) {
      state[provider] = {
        remainingMs: entry.until - now,
        reason: entry.reason
      };
    } else {
      providerCooldowns.delete(provider);
    }
  }
  return state;
}

interface ProviderAttempt<T> {
  id: PrimaryAIProvider;
  name: string;
  key: string;
  run: () => Promise<T>;
}

/**
 * Executes an ordered list of AI providers with cooldown-aware skipping:
 * cooled-down providers are bypassed immediately while at least one healthy
 * configured provider exists, falling back to full order if all are cooled.
 */
async function runProviderPipeline<T>(opts: {
  logTag: string;
  primaryAI: PrimaryAIProvider;
  allowFallback: boolean;
  attempts: ProviderAttempt<T>[];
  isValidResult: (result: T) => boolean;
  onSuccessLog: (attempt: ProviderAttempt<T>, stepTag: string, durationMs: number, result: T) => void;
  emptyWarningMessage: string;
  exhaustedLog: string;
}): Promise<T> {
  const configured = opts.attempts.filter((a) => isConfiguredApiKey(a.key));
  const hasHealthyAlternative = configured.some((a) => !isProviderInCooldown(a.id));
  let lastError: Error | null = null;

  for (let i = 0; i < opts.attempts.length; i++) {
    const attempt = opts.attempts[i];
    const stepTag = `[${i + 1}/${opts.attempts.length}]`;

    if (!isConfiguredApiKey(attempt.key)) {
      console.log(`[AI Engine: ${opts.logTag}] ⏭️ Skipping ${attempt.name} (API key not configured or contains placeholder)`);
      continue;
    }

    if (opts.allowFallback && hasHealthyAlternative && isProviderInCooldown(attempt.id)) {
      const entry = providerCooldowns.get(attempt.id);
      const secsLeft = entry ? Math.max(1, Math.ceil((entry.until - Date.now()) / 1000)) : 0;
      console.log(`[AI Engine: ${opts.logTag}] ⏭️ Skipping ${attempt.name} (cooldown ${secsLeft}s remaining) -> jumping directly to next healthy provider`);
      continue;
    }

    const startTime = Date.now();
    try {
      const result = await attempt.run();
      const duration = Date.now() - startTime;
      if (opts.isValidResult(result)) {
        clearProviderCooldown(attempt.id);
        opts.onSuccessLog(attempt, stepTag, duration, result);
        return result;
      }
      console.warn(`[AI Engine: ${opts.logTag}] ⚠️ ${stepTag} ${attempt.name} ${opts.emptyWarningMessage} after ${duration}ms. Marking cooldown and progressing to next provider...`);
      markProviderCooldown(attempt.id, opts.emptyWarningMessage);
    } catch (e: any) {
      const duration = Date.now() - startTime;
      console.error(`[AI Engine: ${opts.logTag}] ❌ ${stepTag} ${attempt.name} FAILED after ${duration}ms: ${e.message}`);
      markProviderCooldown(attempt.id, e.message || 'provider error');
      lastError = e;
      if (!opts.allowFallback) throw e;
    }
  }

  console.error(`[AI Engine: ${opts.logTag}] 🛑 ${opts.exhaustedLog} Last error: ${lastError?.message || 'No valid keys'}`);
  throw lastError || new Error('No valid AI API keys configured (OpenRouter, Groq, Gemini, Mistral, or Cohere)');
}

function getOrderedProviderIds(primaryAI: PrimaryAIProvider): readonly PrimaryAIProvider[] {
  return PROVIDER_PRIORITY_ORDERS[primaryAI] || PROVIDER_PRIORITY_ORDERS.gemini;
}

export async function generateText(
  prompt: string,
  fallbackToGemini = true,
  primaryAI: PrimaryAIProvider = 'gemini'
): Promise<string> {
  const keys: Record<PrimaryAIProvider, string> = {
    gemini: (process.env.GEMINI_API_KEY || '').trim(),
    mistral: (process.env.MISTRAL_API_KEY || '').trim(),
    groq: (process.env.GROQ_API_KEY || '').trim(),
    openrouter: (process.env.OPENROUTER_API_KEY || '').trim(),
    cohere: (process.env.COHERE_API_KEY || '').trim()
  };

  const orderedIds = getOrderedProviderIds(primaryAI);
  const hasOtherHealthy = orderedIds.some((id) => id !== 'openrouter' && isConfiguredApiKey(keys[id]) && !isProviderInCooldown(id));
  const skipOpenRouterCatalog = fallbackToGemini && hasOtherHealthy && isProviderInCooldown('openrouter');

  const geminiModel = resolveGeminiModel();
  const mistralModel = resolveMistralModel();
  const groqModel = resolveGroqModel();
  const cohereModel = resolveCohereModel('text');
  const openrouterModels = isConfiguredApiKey(keys.openrouter) && !skipOpenRouterCatalog
    ? await resolveOpenRouterModelsAsync('text')
    : [];

  const runners: Record<PrimaryAIProvider, () => Promise<string>> = {
    cohere: () => runCohereText(prompt, keys.cohere, cohereModel),
    openrouter: () => runOpenRouterText(prompt, keys.openrouter, openrouterModels),
    groq: () => runGroqText(prompt, keys.groq, groqModel),
    gemini: () => runGeminiText(prompt, keys.gemini, geminiModel),
    mistral: () => runMistralText(prompt, keys.mistral, mistralModel)
  };

  const attempts = orderedIds.map((id) => ({
    id,
    name: PROVIDER_DISPLAY_NAMES[id],
    key: keys[id],
    run: runners[id]
  }));

  console.log(`[AI Engine: generateText] 🚀 Starting generation. Primary: ${primaryAI.toUpperCase()}. Pipeline: ${attempts.map(a => a.name).join(' -> ')}`);

  return runProviderPipeline<string>({
    logTag: 'generateText',
    primaryAI,
    allowFallback: fallbackToGemini,
    attempts,
    isValidResult: (res) => Boolean(res && res.trim()),
    onSuccessLog: (attempt, stepTag, duration, res) => {
      console.log(`[AI Engine: generateText] ✅ ${stepTag} ${attempt.name} SUCCEEDED in ${duration}ms (${res.length} chars generated)`);
    },
    emptyWarningMessage: 'returned empty text',
    exhaustedLog: 'ALL AI PROVIDERS EXHAUSTED!'
  });
}

export async function generateStructuredData(
  prompt: string,
  fallbackToGemini = true,
  schema?: JsonSchema,
  primaryAI: PrimaryAIProvider = 'gemini'
): Promise<any> {
  const keys: Record<PrimaryAIProvider, string> = {
    gemini: (process.env.GEMINI_API_KEY || '').trim(),
    mistral: (process.env.MISTRAL_API_KEY || '').trim(),
    groq: (process.env.GROQ_API_KEY || '').trim(),
    openrouter: (process.env.OPENROUTER_API_KEY || '').trim(),
    cohere: (process.env.COHERE_API_KEY || '').trim()
  };

  const orderedIds = getOrderedProviderIds(primaryAI);
  const hasOtherHealthy = orderedIds.some((id) => id !== 'openrouter' && isConfiguredApiKey(keys[id]) && !isProviderInCooldown(id));
  const skipOpenRouterCatalog = fallbackToGemini && hasOtherHealthy && isProviderInCooldown('openrouter');

  const geminiModel = resolveGeminiModel();
  const mistralModel = resolveMistralModel();
  const groqModel = resolveGroqModel();
  const cohereModel = resolveCohereModel('structured');
  const openrouterModels = isConfiguredApiKey(keys.openrouter) && !skipOpenRouterCatalog
    ? await resolveOpenRouterModelsAsync('structured')
    : [];

  const runners: Record<PrimaryAIProvider, () => Promise<any>> = {
    cohere: async () => {
      const result = await runCohereStructured(prompt, keys.cohere, cohereModel, schema);
      validateStructuredResult(result, schema);
      return result;
    },
    openrouter: async () => {
      const result = await runOpenRouterStructured(prompt, keys.openrouter, openrouterModels, schema);
      validateStructuredResult(result, schema);
      return result;
    },
    groq: async () => {
      const result = await runGroqStructured(prompt, keys.groq, groqModel, schema);
      validateStructuredResult(result, schema);
      return result;
    },
    gemini: async () => {
      const result = await runGeminiStructured(prompt, keys.gemini, geminiModel, schema);
      validateStructuredResult(result, schema);
      return result;
    },
    mistral: async () => {
      const result = await runMistralStructured(prompt, keys.mistral, mistralModel, schema);
      validateStructuredResult(result, schema);
      return result;
    }
  };

  const attempts = orderedIds.map((id) => ({
    id,
    name: PROVIDER_DISPLAY_NAMES[id],
    key: keys[id],
    run: runners[id]
  }));

  console.log(`[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: ${primaryAI.toUpperCase()}. Pipeline: ${attempts.map(a => a.name).join(' -> ')}`);

  return runProviderPipeline<any>({
    logTag: 'generateStructuredData',
    primaryAI,
    allowFallback: fallbackToGemini,
    attempts,
    isValidResult: (res) => res !== undefined && (res !== null || Boolean(schema)),
    onSuccessLog: (attempt, stepTag, duration, res) => {
      const keysLabel = res !== null && typeof res === 'object' ? Object.keys(res).join(', ') : 'valid';
      console.log(`[AI Engine: generateStructuredData] ✅ ${stepTag} ${attempt.name} SUCCEEDED in ${duration}ms! Parsed payload keys: [${keysLabel}]`);
    },
    emptyWarningMessage: 'returned empty structured object',
    exhaustedLog: 'ALL AI PROVIDERS EXHAUSTED for structured data!'
  });
}

export async function extractFromImage(
  base64Image: string,
  mimeType: string,
  prompt: string,
  fallbackToGemini = true,
  primaryAI: PrimaryAIProvider = 'gemini'
): Promise<any> {
  const keys: Record<PrimaryAIProvider, string> = {
    gemini: (process.env.GEMINI_API_KEY || '').trim(),
    mistral: (process.env.MISTRAL_API_KEY || '').trim(),
    groq: (process.env.GROQ_API_KEY || '').trim(),
    openrouter: (process.env.OPENROUTER_API_KEY || '').trim(),
    cohere: (process.env.COHERE_API_KEY || '').trim()
  };

  const orderedIds = getOrderedProviderIds(primaryAI);
  const hasOtherHealthy = orderedIds.some((id) => id !== 'openrouter' && isConfiguredApiKey(keys[id]) && !isProviderInCooldown(id));
  const skipOpenRouterCatalog = fallbackToGemini && hasOtherHealthy && isProviderInCooldown('openrouter');

  const geminiModel = resolveGeminiModel();
  const groqModel = (process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b').trim();
  const cohereModel = resolveCohereModel('vision');
  const openrouterModels = isConfiguredApiKey(keys.openrouter) && !skipOpenRouterCatalog
    ? await resolveOpenRouterModelsAsync('vision')
    : [];

  const runners: Record<PrimaryAIProvider, () => Promise<any>> = {
    cohere: () => runCohereVision(prompt, base64Image, mimeType, keys.cohere, cohereModel),
    openrouter: () => runOpenRouterVision(prompt, base64Image, mimeType, keys.openrouter, openrouterModels),
    groq: () => runGroqVision(prompt, base64Image, mimeType, keys.groq, groqModel),
    gemini: () => runGeminiVision(prompt, base64Image, mimeType, keys.gemini, geminiModel),
    mistral: () => runMistralVision(prompt, base64Image, mimeType, keys.mistral)
  };

  const attempts = orderedIds.map((id) => ({
    id,
    name: PROVIDER_DISPLAY_NAMES[id],
    key: keys[id],
    run: runners[id]
  }));

  console.log(`[AI Engine: extractFromImage] 🚀 Image Vision extraction initiated. Primary: ${primaryAI.toUpperCase()}. Pipeline: ${attempts.map(a => a.name).join(' -> ')}`);

  return runProviderPipeline<any>({
    logTag: 'extractFromImage',
    primaryAI,
    allowFallback: fallbackToGemini,
    attempts,
    isValidResult: (res) => Boolean(res && (typeof res === 'object' ? Object.keys(res).length > 0 : Boolean(res))),
    onSuccessLog: (attempt, stepTag, duration, res) => {
      const leadCount = res.leads?.length ?? (Object.keys(res).length > 0 ? 1 : 0);
      console.log(`[AI Engine: extractFromImage] ✅ ${stepTag} ${attempt.name} Vision SUCCEEDED in ${duration}ms! Found ${leadCount} lead(s).`);
    },
    emptyWarningMessage: 'Vision returned empty result',
    exhaustedLog: 'ALL VISION PROVIDERS EXHAUSTED!'
  });
}

export async function diagnoseAllProviders(): Promise<ProviderDiagnosticResult[]> {
  return Promise.all([
    diagnoseCohere(),
    diagnoseOpenRouter(),
    diagnoseGroq(),
    diagnoseGemini(),
    diagnoseMistral()
  ]);
}
