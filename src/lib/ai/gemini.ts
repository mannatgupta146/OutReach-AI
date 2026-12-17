import type { JsonSchema, ProviderDiagnosticResult } from './types.ts';
import { cleanAndParseJSON } from './utils.ts';

type GeminiThinkingLevel = 'minimal' | 'low' | null;

export function resolveGeminiModel(rawModel?: string): string {
  const trimmed = (rawModel || process.env.GEMINI_MODEL || '').trim();
  if (!trimmed || trimmed === 'gemini-2.5-flash' || trimmed.includes('2.5') || trimmed === 'gemini-3.6-flash' || trimmed.includes('3.6')) {
    return 'gemini-3.8-flash';
  }
  return trimmed;
}

/**
 * Selects a bounded thinking setting so Gemini reasoning models do not exhaust
 * maxOutputTokens on hidden thought tokens and truncate email prose mid-sentence.
 */
function resolveDefaultThinkingLevel(model: string): GeminiThinkingLevel {
  const lower = model.toLowerCase();
  if (lower.includes('gemini-3-flash') || lower.includes('3.0-flash')) return 'minimal';
  if (lower.includes('gemini-3') || lower.includes('2.5')) return 'low';
  return null;
}

function buildGeminiGenerationConfig(
  model: string,
  maxOutputTokens: number,
  thinkingLevel: GeminiThinkingLevel,
  schema?: JsonSchema
): Record<string, any> {
  const config: Record<string, any> = { maxOutputTokens };
  if (schema) {
    config.responseMimeType = 'application/json';
    config.responseSchema = schema;
  }
  if (thinkingLevel) {
    if (model.toLowerCase().includes('2.5')) {
      config.thinkingConfig = { thinkingBudget: 0 };
    } else {
      config.thinkingConfig = { thinkingLevel };
    }
  }
  return config;
}

function extractGeminiCandidateText(data: any): { text: string; finishReason: string } {
  const candidate = data?.candidates?.[0];
  const finishReason = typeof candidate?.finishReason === 'string' ? candidate.finishReason : 'STOP';
  const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
  // Skip internal thought summaries so only visible model output is returned.
  const text = parts
    .filter((p: any) => p && !p.thought && typeof p.text === 'string')
    .map((p: any) => p.text)
    .join('');
  return { text, finishReason };
}

function getGeminiFallbackModel(primaryModel: string): string {
  return primaryModel === 'gemini-3.8-flash' ? 'gemini-3-flash-preview' : 'gemini-3.8-flash';
}

async function postGeminiContent(
  model: string,
  apiKey: string,
  contents: any[],
  generationConfig: Record<string, any>,
  timeoutMs: number
): Promise<Response> {
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents, generationConfig }),
    signal: AbortSignal.timeout(timeoutMs)
  });
}

/**
 * Shared Gemini generateContent executor handling transient status failover,
 * thinking-level 400 compatibility downgrades, non-thought part extraction,
 * and MAX_TOKENS truncation recovery.
 */
async function requestGeminiContent(opts: {
  logTag: string;
  model: string;
  apiKey: string;
  contents: any[];
  maxOutputTokens: number;
  timeoutMs: number;
  schema?: JsonSchema;
  errorPrefix: string;
}): Promise<string> {
  let activeModel = opts.model;
  let thinkingLevel = resolveDefaultThinkingLevel(activeModel);
  let maxTokens = opts.maxOutputTokens;

  console.log(`[AI Engine: ${opts.logTag}] ⏳ Querying Gemini (${activeModel}, Timeout: ${Math.round(opts.timeoutMs / 1000)}s)...`);

  for (let attempt = 0; attempt < 3; attempt++) {
    const config = buildGeminiGenerationConfig(activeModel, maxTokens, thinkingLevel, opts.schema);
    const response = await postGeminiContent(activeModel, opts.apiKey, opts.contents, config, opts.timeoutMs);

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      const isThinkingUnsupported =
        response.status === 400 &&
        /thinking/i.test(errText) &&
        thinkingLevel !== null;

      if (isThinkingUnsupported) {
        const nextLevel: GeminiThinkingLevel = thinkingLevel === 'minimal' ? 'low' : null;
        console.warn(`[AI Engine: ${opts.logTag}] ⚠️ Gemini (${activeModel}) rejected thinkingLevel="${thinkingLevel}". Retrying with ${nextLevel || 'default'}...`);
        thinkingLevel = nextLevel;
        continue;
      }

      if (response.status === 503 || response.status === 429 || response.status === 404) {
        const fallbackModel = getGeminiFallbackModel(activeModel);
        if (fallbackModel !== activeModel && attempt < 2) {
          console.warn(`[AI Engine: ${opts.logTag}] ⚠️ Gemini (${activeModel}) returned ${response.status}. Retrying with ${fallbackModel}...`);
          await new Promise((resolve) => setTimeout(resolve, 600));
          activeModel = fallbackModel;
          thinkingLevel = resolveDefaultThinkingLevel(activeModel);
          continue;
        }
      }

      throw new Error(`${opts.errorPrefix}: ${response.status} ${errText}`);
    }

    const data = await response.json();
    const { text, finishReason } = extractGeminiCandidateText(data);

    if (finishReason === 'MAX_TOKENS') {
      if (attempt < 2) {
        console.warn(`[AI Engine: ${opts.logTag}] ⚠️ Gemini (${activeModel}) truncated output (finishReason: MAX_TOKENS, maxOutputTokens=${maxTokens}). Retrying with 8192 tokens and minimal/low thinking...`);
        maxTokens = 8192;
        if (thinkingLevel === 'low') thinkingLevel = 'minimal';
        continue;
      }
      throw new Error(`${opts.errorPrefix} truncated output (finishReason: MAX_TOKENS)`);
    }

    if (finishReason && finishReason !== 'STOP') {
      throw new Error(`${opts.errorPrefix} stopped early (finishReason: ${finishReason})`);
    }

    return text;
  }

  throw new Error(`${opts.errorPrefix} exhausted retry attempts`);
}

export async function runGeminiText(prompt: string, apiKey: string, model: string): Promise<string> {
  return requestGeminiContent({
    logTag: 'generateText',
    model,
    apiKey,
    contents: [{ parts: [{ text: prompt }] }],
    maxOutputTokens: 4096,
    timeoutMs: 20000,
    errorPrefix: 'Gemini Error'
  });
}

export async function runGeminiStructured(prompt: string, apiKey: string, model: string, schema?: JsonSchema): Promise<any> {
  const content = await requestGeminiContent({
    logTag: 'generateStructuredData',
    model,
    apiKey,
    contents: [{ parts: [{ text: prompt }] }],
    maxOutputTokens: 8192,
    timeoutMs: 22000,
    schema,
    errorPrefix: 'Gemini Error'
  });
  if (content) return cleanAndParseJSON(content);
  return {};
}

export async function runGeminiVision(prompt: string, base64Image: string, mimeType: string, apiKey: string, model: string): Promise<any> {
  const content = await requestGeminiContent({
    logTag: 'extractFromImage',
    model,
    apiKey,
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType,
              data: base64Image
            }
          }
        ]
      }
    ],
    maxOutputTokens: 4096,
    timeoutMs: 12000,
    errorPrefix: 'Gemini Vision API Error'
  });
  if (content) return cleanAndParseJSON(content);
  return {};
}

export async function diagnoseGemini(): Promise<ProviderDiagnosticResult> {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  const model = resolveGeminiModel();
  const configured = Boolean(key && !key.includes('your_'));
  if (!configured) {
    return { provider: 'gemini', name: 'Gemini', model, configured: false, status: 'not_configured', message: 'API key not configured' };
  }
  const start = Date.now();
  try {
    const text = await runGeminiText('Hello, reply with OK', key, model);
    return { provider: 'gemini', name: 'Gemini', model, configured: true, status: 'ok', latencyMs: Date.now() - start, message: text.slice(0, 50) };
  } catch (e: any) {
    return { provider: 'gemini', name: 'Gemini', model, configured: true, status: 'error', latencyMs: Date.now() - start, message: e.message };
  }
}
