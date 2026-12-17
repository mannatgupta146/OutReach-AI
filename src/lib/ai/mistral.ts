import type { JsonSchema, ProviderDiagnosticResult } from './types.ts';
import { cleanAndParseJSON } from './utils.ts';

export function resolveMistralModel(rawModel?: string): string {
  return (rawModel || process.env.MISTRAL_MODEL || 'mistral-medium-latest').trim();
}

export async function runMistralText(prompt: string, apiKey: string, model: string): Promise<string> {
  console.log(`[AI Engine: generateText] ⏳ Querying Mistral (${model}, Timeout: 7s)...`);
  let response = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], max_tokens: 4096 }),
    signal: AbortSignal.timeout(9000)
  });

  if (!response.ok && response.status === 429) {
    console.warn('[AI Engine: generateText] ⚠️ Mistral 429 rate limit exceeded. Backing off 800ms and retrying with mistral-small-latest...');
    await new Promise((r) => setTimeout(r, 800));
    response = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({ model: 'mistral-small-latest', messages: [{ role: 'user', content: prompt }], max_tokens: 4096 }),
      signal: AbortSignal.timeout(6000)
    });
  }

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Mistral Error: ${response.status} ${errText}`);
  }
  const data = await response.json();
  const choice = data.choices?.[0];
  if (choice?.finish_reason && choice.finish_reason !== 'stop') {
    throw new Error(`Mistral truncated output (finish_reason: ${choice.finish_reason})`);
  }
  return choice?.message?.content || '';
}

export async function runMistralStructured(prompt: string, apiKey: string, model: string, _schema?: JsonSchema): Promise<any> {
  console.log(`[AI Engine: generateStructuredData] ⏳ Querying Mistral (${model}, Timeout: 7s)...`);
  let response = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: `${prompt}\n\nIMPORTANT: Respond ONLY with a valid JSON object. No explanation, no markdown ticks.` }],
      response_format: { type: 'json_object' },
      max_tokens: 4096
    }),
    signal: AbortSignal.timeout(7000)
  });

  if (!response.ok && response.status === 429) {
    console.warn('[AI Engine: generateStructuredData] ⚠️ Mistral 429 rate limit exceeded. Backing off 800ms and retrying with mistral-small-latest...');
    await new Promise((r) => setTimeout(r, 800));
    response = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'mistral-small-latest',
        messages: [{ role: 'user', content: `${prompt}\n\nIMPORTANT: Respond ONLY with a valid JSON object. No explanation, no markdown ticks.` }],
        response_format: { type: 'json_object' },
        max_tokens: 4096
      }),
      signal: AbortSignal.timeout(6000)
    });
  }

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Mistral API Error: ${response.status} ${errText}`);
  }

  const data = await response.json();
  const choice = data.choices?.[0];
  if (choice?.finish_reason && choice.finish_reason !== 'stop') {
    throw new Error(`Mistral structured output truncated (finish_reason: ${choice.finish_reason})`);
  }
  const content = choice?.message?.content;
  if (content) return cleanAndParseJSON(content);
  return {};
}

export async function runMistralVision(prompt: string, base64Image: string, mimeType: string, apiKey: string): Promise<any> {
  console.log(`[AI Engine: extractFromImage] ⏳ Querying Mistral Vision (pixtral-12b-2409, Timeout: 12s)...`);
  let response = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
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

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Mistral Vision API Error: ${response.status} ${errText}`);
  }

  const data = await response.json();
  const choice = data.choices?.[0];
  if (choice?.finish_reason && choice.finish_reason !== 'stop') {
    throw new Error(`Mistral Vision output truncated (finish_reason: ${choice.finish_reason})`);
  }
  const content = choice?.message?.content;
  if (content) return cleanAndParseJSON(content);
  return {};
}

export async function diagnoseMistral(): Promise<ProviderDiagnosticResult> {
  const key = (process.env.MISTRAL_API_KEY || '').trim();
  const model = resolveMistralModel();
  const configured = Boolean(key && !key.includes('your_'));
  if (!configured) {
    return { provider: 'mistral', name: 'Mistral', model, configured: false, status: 'not_configured', message: 'API key not configured' };
  }
  const start = Date.now();
  try {
    const text = await runMistralText('Hello, reply with OK', key, model);
    return { provider: 'mistral', name: 'Mistral', model, configured: true, status: 'ok', latencyMs: Date.now() - start, message: text.slice(0, 50) };
  } catch (e: any) {
    return { provider: 'mistral', name: 'Mistral', model, configured: true, status: 'error', latencyMs: Date.now() - start, message: e.message };
  }
}
