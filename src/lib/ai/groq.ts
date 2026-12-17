import type { JsonSchema, ProviderDiagnosticResult } from './types.ts';
import { cleanAndParseJSON } from './utils.ts';

export function resolveGroqModel(rawModel?: string): string {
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

export async function runGroqText(prompt: string, apiKey: string, model: string): Promise<string> {
  console.log(`[AI Engine: generateText] ⏳ Querying Groq (${model}, Timeout: 6s)...`);
  let response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], max_tokens: 2048 }),
    signal: AbortSignal.timeout(6000)
  });

  if (!response.ok && (response.status === 404 || response.status === 400)) {
    const errText = await response.text().catch(() => '');
    console.warn(`[AI Engine: generateText] ⚠️ Groq model (${model}) returned ${response.status}: ${errText}. Retrying with production model openai/gpt-oss-20b...`);
    await new Promise((resolve) => setTimeout(resolve, 400));
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({ model: 'openai/gpt-oss-20b', messages: [{ role: 'user', content: prompt }], max_tokens: 2048 }),
      signal: AbortSignal.timeout(6000)
    });
    if (!response.ok && (response.status === 404 || response.status === 400)) {
      response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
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
  const choice = data.choices?.[0];
  if (choice?.finish_reason && choice.finish_reason !== 'stop') {
    throw new Error(`Groq truncated output (finish_reason: ${choice.finish_reason})`);
  }
  return choice?.message?.content || '';
}

export async function runGroqStructured(prompt: string, apiKey: string, model: string, _schema?: JsonSchema): Promise<any> {
  console.log(`[AI Engine: generateStructuredData] ⏳ Querying Groq (${model}, Timeout: 8s)...`);
  const groqPrompt = /json/i.test(prompt) ? prompt : `${prompt}\nRespond in valid JSON format.`;
  let response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: groqPrompt }],
      response_format: { type: 'json_object' },
      max_tokens: 2048
    }),
    signal: AbortSignal.timeout(8000)
  });

  if (!response.ok && (response.status === 404 || response.status === 400)) {
    const errText = await response.text().catch(() => '');
    console.warn(`[AI Engine: generateStructuredData] ⚠️ Groq model (${model}) returned ${response.status}: ${errText}. Retrying with production model openai/gpt-oss-20b...`);
    await new Promise((resolve) => setTimeout(resolve, 400));
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-20b',
        messages: [{ role: 'user', content: groqPrompt }],
        response_format: { type: 'json_object' },
        max_tokens: 4096
      }),
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok && (response.status === 404 || response.status === 400)) {
      response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'qwen/qwen3.8-27b',
          messages: [{ role: 'user', content: groqPrompt }],
          response_format: { type: 'json_object' },
          max_tokens: 4096
        }),
        signal: AbortSignal.timeout(8000)
      });
    }
  }

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq API Error: ${response.status} ${errText}`);
  }

  const data = await response.json();
  const choice = data.choices?.[0];
  if (choice?.finish_reason && choice.finish_reason !== 'stop') {
    throw new Error(`Groq structured output truncated (finish_reason: ${choice.finish_reason})`);
  }
  const content = choice?.message?.content;
  if (content) return cleanAndParseJSON(content);
  return {};
}

export async function runGroqVision(prompt: string, base64Image: string, mimeType: string, apiKey: string, model: string): Promise<any> {
  console.log(`[AI Engine: extractFromImage] ⏳ Querying Groq Vision (${model}, Timeout: 10s)...`);
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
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
  const choice = data.choices?.[0];
  if (choice?.finish_reason && choice.finish_reason !== 'stop') {
    throw new Error(`Groq Vision output truncated (finish_reason: ${choice.finish_reason})`);
  }
  const content = choice?.message?.content;
  if (content) return cleanAndParseJSON(content);
  return {};
}

export async function diagnoseGroq(): Promise<ProviderDiagnosticResult> {
  const key = (process.env.GROQ_API_KEY || '').trim();
  const model = resolveGroqModel();
  const configured = Boolean(key && !key.includes('your_'));
  if (!configured) {
    return { provider: 'groq', name: 'Groq', model, configured: false, status: 'not_configured', message: 'API key not configured' };
  }
  const start = Date.now();
  try {
    const text = await runGroqText('Hello, reply with OK', key, model);
    return { provider: 'groq', name: 'Groq', model, configured: true, status: 'ok', latencyMs: Date.now() - start, message: text.slice(0, 50) };
  } catch (e: any) {
    return { provider: 'groq', name: 'Groq', model, configured: true, status: 'error', latencyMs: Date.now() - start, message: e.message };
  }
}
