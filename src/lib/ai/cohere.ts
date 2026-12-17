import type { CohereMessage, JsonSchema, ProviderDiagnosticResult } from './types.ts';
import { cleanAndParseJSON, toCohereJsonSchema, validateStructuredResult } from './utils.ts';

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

export function extractCohereContent(message: unknown): string {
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

function isCohereReasoningModel(model: string): boolean {
  const lower = model.toLowerCase();
  return !lower.includes('vision') && (lower.includes('command-a-plus') || lower.includes('reasoning'));
}

export async function requestCohere(
  apiKey: string,
  model: string,
  messages: CohereMessage[],
  maxTokens = 4096,
  schema?: JsonSchema,
  timeoutMs = 18000,
  jsonMode = false
): Promise<string> {
  const responseFormat = schema
    ? {
      type: 'json_object',
      schema: toCohereJsonSchema(schema)
    }
    : jsonMode ? { type: 'json_object' } : undefined;

  let activeMaxTokens = maxTokens;
  let includeThinkingBudget = isCohereReasoningModel(model);

  for (let attempt = 0; attempt < 2; attempt++) {
    const startedAt = Date.now();
    const requestBody: Record<string, unknown> = {
      model,
      messages,
      max_tokens: activeMaxTokens,
      ...(includeThinkingBudget ? { thinking: { type: 'enabled', token_budget: 512 } } : {}),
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
      if (response.status === 400 && includeThinkingBudget && /thinking/i.test(errMsg) && attempt === 0) {
        console.warn(`[Cohere] ⚠️ Model "${model}" rejected thinking budget (${errMsg}). Retrying without thinking parameter...`);
        includeThinkingBudget = false;
        continue;
      }
      console.error(`[Cohere] ❌ API Error HTTP ${response.status}: ${errMsg} (Latency: ${latency}ms)`);
      throw new Error(`Cohere API Error: ${response.status} ${errMsg}`);
    }

    const message = (payload as any).message;
    const finishReason = (payload as any).finish_reason || 'COMPLETE';
    console.log(`[Cohere] Model used: ${model} | Latency: ${latency}ms | Finish reason: ${finishReason}`);

    if (finishReason === 'MAX_TOKENS') {
      if (attempt === 0) {
        console.warn(`[Cohere] ⚠️ Output truncated (finish_reason: MAX_TOKENS at max_tokens=${activeMaxTokens}). Retrying with max_tokens=6144...`);
        activeMaxTokens = Math.max(activeMaxTokens, 6144);
        continue;
      }
      throw new Error(`Cohere truncated output (finish_reason: MAX_TOKENS)`);
    }

    if (finishReason !== 'COMPLETE' && finishReason !== 'STOP_SEQUENCE') {
      throw new Error(`Cohere stopped early (finish_reason: ${finishReason})`);
    }

    const content = extractCohereContent(message);
    if (!content) {
      throw new Error(`Cohere returned empty content (finish_reason: ${finishReason})`);
    }
    return content;
  }

  throw new Error('Cohere exhausted retry attempts');
}

export async function runCohereText(prompt: string, apiKey: string, model: string): Promise<string> {
  console.log(`[AI Engine: generateText] ⏳ Querying Cohere (${model}, Timeout: 18s)...`);
  return requestCohere(
    apiKey,
    model,
    [{ role: 'user', content: prompt }],
    4096,
    undefined,
    18000,
    false
  );
}

export async function runCohereStructured(prompt: string, apiKey: string, model: string, schema?: JsonSchema): Promise<any> {
  console.log(`[AI Engine: generateStructuredData] ⏳ Querying Cohere (${model}, Timeout: 20s)...`);
  const content = await requestCohere(
    apiKey,
    model,
    [{ role: 'user', content: prompt }],
    6144,
    schema,
    20000,
    true
  );
  const result = cleanAndParseJSON(content);
  validateStructuredResult(result, schema);
  return result;
}

export async function runCohereVision(prompt: string, base64Image: string, mimeType: string, apiKey: string, model: string): Promise<any> {
  console.log(`[AI Engine: extractFromImage] ⏳ Querying Cohere Vision (${model}, Timeout: 15s)...`);
  const content = await requestCohere(
    apiKey,
    model,
    [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64Image}` } }
        ]
      }
    ],
    4096,
    undefined,
    15000,
    true
  );
  return cleanAndParseJSON(content);
}

export async function diagnoseCohere(): Promise<ProviderDiagnosticResult> {
  const key = (process.env.COHERE_API_KEY || '').trim();
  const model = resolveCohereModel('text');
  const configured = Boolean(key && !key.includes('your_'));
  if (!configured) {
    return { provider: 'cohere', name: 'Cohere', model, configured: false, status: 'not_configured', message: 'API key not configured' };
  }
  const start = Date.now();
  try {
    const text = await runCohereText('Hello, reply with OK', key, model);
    return { provider: 'cohere', name: 'Cohere', model, configured: true, status: 'ok', latencyMs: Date.now() - start, message: text.slice(0, 50) };
  } catch (e: any) {
    return { provider: 'cohere', name: 'Cohere', model, configured: true, status: 'error', latencyMs: Date.now() - start, message: e.message };
  }
}
