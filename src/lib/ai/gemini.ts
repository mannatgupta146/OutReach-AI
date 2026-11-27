import type { JsonSchema, ProviderDiagnosticResult } from './types.ts';
import { cleanAndParseJSON } from './utils.ts';

export function resolveGeminiModel(rawModel?: string): string {
  const trimmed = (rawModel || process.env.GEMINI_MODEL || '').trim();
  if (!trimmed || trimmed === 'gemini-2.5-flash' || trimmed.includes('2.5') || trimmed === 'gemini-3.6-flash' || trimmed.includes('3.6')) {
    return 'gemini-3.8-flash';
  }
  return trimmed;
}

export async function runGeminiText(prompt: string, apiKey: string, model: string): Promise<string> {
  console.log(`[AI Engine: generateText] ⏳ Querying Gemini (${model}, Timeout: 15s)...`);
  let response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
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
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${apiKey}`, {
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
}

export async function runGeminiStructured(prompt: string, apiKey: string, model: string, schema?: JsonSchema): Promise<any> {
  console.log(`[AI Engine: generateStructuredData] ⏳ Querying Gemini (${model}, Timeout: 20s)...`);
  let response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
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
    console.warn(`[AI Engine: generateStructuredData] ⚠️ Gemini returned ${response.status}. Retrying with gemini-3.8-flash...`);
    await new Promise((resolve) => setTimeout(resolve, 600));
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${apiKey}`, {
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
    throw new Error(`Gemini Error: ${response.status} ${errText}`);
  }

  const data = await response.json();
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (content) return cleanAndParseJSON(content);
  return {};
}

export async function runGeminiVision(prompt: string, base64Image: string, mimeType: string, apiKey: string, model: string): Promise<any> {
  console.log(`[AI Engine: extractFromImage] ⏳ Querying Gemini Vision (${model}, Timeout: 10s)...`);
  let response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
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
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${apiKey}`, {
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
