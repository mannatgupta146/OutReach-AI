export async function generateText(prompt: string, fallbackToGemini = true): Promise<string> {
  const mistralKey = (process.env.MISTRAL_API_KEY || '').trim();
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const mistralModel = (process.env.MISTRAL_MODEL || 'mistral-medium-latest').trim();
  const geminiModel = (process.env.GEMINI_MODEL || 'gemini-3.6-flash').trim();

  let lastError: Error | null = null;

  if (mistralKey && mistralKey !== 'your_mistral_api_key_here') {
    try {
      const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${mistralKey}`
        },
        body: JSON.stringify({
          model: mistralModel,
          messages: [{ role: 'user', content: prompt }]
        }),
        signal: AbortSignal.timeout(10000)
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Mistral API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      return data.choices?.[0]?.message?.content || '';
    } catch (e: any) {
      console.error('Mistral text generation failed:', e.message);
      lastError = e;
      if (!fallbackToGemini || (!geminiKey || geminiKey === 'your_gemini_api_key_here')) {
        throw e;
      }
    }
  }

  if (geminiKey && geminiKey !== 'your_gemini_api_key_here') {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            maxOutputTokens: 1024
          }
        }),
        signal: AbortSignal.timeout(10000)
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } catch (e: any) {
      console.error('Gemini text generation failed:', e.message);
      throw e;
    }
  }

  throw lastError || new Error('No valid AI API keys configured (MISTRAL_API_KEY or GEMINI_API_KEY)');
}

function cleanAndParseJSON(content: string): any {
  let cleaned = content.replace(/^\s*```(json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    // If it still fails, try to extract just the first JSON object using regex
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (innerError) {
        throw new Error(`JSON parse error: ${(innerError as Error).message}. Output was: ${content.substring(0, 150)}...`);
      }
    }
    throw new Error(`Failed to extract JSON. Output was: ${content.substring(0, 150)}...`);
  }
}

export async function generateStructuredData(
  prompt: string, 
  fallbackToGemini = true, 
  schema?: any, 
  primaryAI: 'gemini' | 'mistral' = 'gemini'
): Promise<any> {
  const mistralKey = (process.env.MISTRAL_API_KEY || '').trim();
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const mistralModel = (process.env.MISTRAL_MODEL || 'mistral-medium-latest').trim();
  const geminiModel = (process.env.GEMINI_MODEL || 'gemini-3.6-flash').trim();

  let lastError: Error | null = null;

  const runGemini = async () => {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: schema ? {
            responseMimeType: "application/json",
            responseSchema: schema,
            maxOutputTokens: 8192
          } : { maxOutputTokens: 8192 }
        }),
        signal: AbortSignal.timeout(45000)
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      const parts = data.candidates?.[0]?.content?.parts || [];
      const content = parts.map((p: any) => p.text).join('');
      
      const finishReason = data.candidates?.[0]?.finishReason;
      if (finishReason && finishReason !== 'STOP') {
        console.warn(`WARNING: Gemini API terminated early with finishReason: ${finishReason}. String length: ${content.length}`);
      }
      
      if (content) return cleanAndParseJSON(content);
      return {};
    } catch (e: any) {
      console.error('Gemini structured generation failed:', e.message);
      lastError = e;
      throw e;
    }
  };

  const runMistral = async () => {
    try {
      const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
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
        signal: AbortSignal.timeout(10000)
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Mistral API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (content) return cleanAndParseJSON(content);
      return {};
    } catch (e: any) {
      console.error('Mistral structured generation failed:', e.message);
      lastError = e;
      throw e;
    }
  };

  if (primaryAI === 'gemini') {
    if (geminiKey && geminiKey !== 'your_gemini_api_key_here') {
      try { return await runGemini(); } catch (e) { /* ignore to fallback */ }
    }
    if (mistralKey && mistralKey !== 'your_mistral_api_key_here') {
      try { return await runMistral(); } catch (e) { /* ignore to fallback */ }
    }
  } else {
    if (mistralKey && mistralKey !== 'your_mistral_api_key_here') {
      try { return await runMistral(); } catch (e) { /* ignore to fallback */ }
    }
    if (geminiKey && geminiKey !== 'your_gemini_api_key_here') {
      try { return await runGemini(); } catch (e) { /* ignore to fallback */ }
    }
  }

  throw lastError || new Error('No valid AI API keys configured (MISTRAL_API_KEY or GEMINI_API_KEY)');
}

export async function extractFromImage(base64Image: string, mimeType: string, prompt: string, fallbackToGemini = true): Promise<any> {
  const mistralKey = (process.env.MISTRAL_API_KEY || '').trim();
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const geminiModel = (process.env.GEMINI_MODEL || 'gemini-3.6-flash').trim();

  let lastError: Error | null = null;

  if (mistralKey && mistralKey !== 'your_mistral_api_key_here') {
    try {
      const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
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
        signal: AbortSignal.timeout(45000)
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Mistral Vision API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (content) return cleanAndParseJSON(content);
      return {};
    } catch (e: any) {
      console.error('Mistral vision extraction failed:', e.message);
      lastError = e;
      if (!fallbackToGemini || (!geminiKey || geminiKey === 'your_gemini_api_key_here')) {
        throw e;
      }
    }
  }

  if (geminiKey && geminiKey !== 'your_gemini_api_key_here') {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`, {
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
        signal: AbortSignal.timeout(45000)
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini Vision API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      const parts = data.candidates?.[0]?.content?.parts || [];
      const content = parts.map((p: any) => p.text).join('');
      if (content) return cleanAndParseJSON(content);
      return {};
    } catch (e: any) {
      console.error('Gemini vision extraction failed:', e.message);
      throw e;
    }
  }

  throw lastError || new Error('No valid AI API keys configured (MISTRAL_API_KEY or GEMINI_API_KEY)');
}
