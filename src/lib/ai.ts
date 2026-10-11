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
    trimmed === 'llama-3.3-70b-versatile' ||
    trimmed.includes('3.3-70b') ||
    trimmed.includes('llama3-70b')
  ) {
    return 'llama-3.1-8b-instant';
  }
  return trimmed;
}

export async function generateText(
  prompt: string,
  fallbackToGemini = true,
  primaryAI: 'gemini' | 'mistral' | 'groq' | 'openrouter' = 'gemini'
): Promise<string> {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const geminiModel = resolveGeminiModel();

  const mistralKey = (process.env.MISTRAL_API_KEY || '').trim();
  const mistralModel = (process.env.MISTRAL_MODEL || 'mistral-medium-latest').trim();

  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const groqModel = resolveGroqModel();

  const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const openrouterModel = (process.env.OPENROUTER_MODEL || 'openai/gpt-4o').trim();

  let lastError: Error | null = null;

  const runOpenRouter = async () => {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${openrouterKey}`,
        'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
        'X-Title': 'JobReach AI'
      },
      body: JSON.stringify({
        model: openrouterModel,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 400
      }),
      signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) throw new Error(`OpenRouter Error: ${await response.text()}`);
    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  };

  const runMistral = async () => {
    const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${mistralKey}` },
      body: JSON.stringify({ model: mistralModel, messages: [{ role: 'user', content: prompt }], max_tokens: 2048 }),
      signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) throw new Error(`Mistral Error: ${await response.text()}`);
    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  };

  const runGroq = async () => {
    let response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${groqKey}` },
      body: JSON.stringify({ model: groqModel, messages: [{ role: 'user', content: prompt }], max_tokens: 2048 }),
      signal: AbortSignal.timeout(30000)
    });
    if (!response.ok && (response.status === 404 || response.status === 400)) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${groqKey}` },
        body: JSON.stringify({ model: 'llama-3.1-8b-instant', messages: [{ role: 'user', content: prompt }], max_tokens: 2048 }),
        signal: AbortSignal.timeout(30000)
      });
    }
    if (!response.ok) throw new Error(`Groq Error: ${await response.text()}`);
    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  };

  const runGemini = async () => {
    let response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 2048 }
      }),
      signal: AbortSignal.timeout(30000)
    });

    if (!response.ok && (response.status === 503 || response.status === 429 || response.status === 404)) {
      // Retry using gemini-3.8-flash model
      await new Promise((resolve) => setTimeout(resolve, 1000));
      response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${geminiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 2048 }
        }),
        signal: AbortSignal.timeout(30000)
      });
    }

    if (!response.ok) throw new Error(`Gemini Error: ${await response.text()}`);
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  };

  const attemptOrder = primaryAI === 'openrouter'
    ? [{ run: runOpenRouter, key: openrouterKey }, { run: runGroq, key: groqKey }, { run: runGemini, key: geminiKey }, { run: runMistral, key: mistralKey }]
    : primaryAI === 'groq'
      ? [{ run: runGroq, key: groqKey }, { run: runOpenRouter, key: openrouterKey }, { run: runGemini, key: geminiKey }, { run: runMistral, key: mistralKey }]
      : primaryAI === 'mistral'
        ? [{ run: runMistral, key: mistralKey }, { run: runOpenRouter, key: openrouterKey }, { run: runGemini, key: geminiKey }, { run: runGroq, key: groqKey }]
        : [{ run: runGemini, key: geminiKey }, { run: runOpenRouter, key: openrouterKey }, { run: runMistral, key: mistralKey }, { run: runGroq, key: groqKey }];

  for (const attempt of attemptOrder) {
    if (attempt.key && !attempt.key.includes('your_')) {
      try { return await attempt.run(); } catch (e: any) { lastError = e; if (!fallbackToGemini) throw e; }
    }
  }

  throw lastError || new Error('No valid AI API keys configured');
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
  primaryAI: 'gemini' | 'mistral' | 'groq' | 'openrouter' = 'gemini'
): Promise<any> {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const geminiModel = resolveGeminiModel();

  const mistralKey = (process.env.MISTRAL_API_KEY || '').trim();
  const mistralModel = (process.env.MISTRAL_MODEL || 'mistral-medium-latest').trim();

  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const groqModel = resolveGroqModel();

  const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const openrouterModel = (process.env.OPENROUTER_MODEL || 'openai/gpt-4o').trim();

  let lastError: Error | null = null;

  const runGemini = async () => {
    try {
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
        signal: AbortSignal.timeout(45000)
      });

      if (!response.ok && (response.status === 503 || response.status === 429 || response.status === 404)) {
        // Quick 1s delay & retry using gemini-3.8-flash model
        await new Promise((resolve) => setTimeout(resolve, 1000));
        response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${geminiKey}`, {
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
          signal: AbortSignal.timeout(45000)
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
        console.warn(`WARNING: Gemini API terminated early with finishReason: ${finishReason}. String length: ${content.length}`);
      }

      if (content) return cleanAndParseJSON(content);
      return {};
    } catch (e: any) {
      console.error('Gemini structured generation failed:', e.message);
      lastError = e;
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
        signal: AbortSignal.timeout(15000)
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
    }
  };

  const runGroq = async () => {
    try {
      let response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${groqKey}`
        },
        body: JSON.stringify({
          model: groqModel,
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' },
          max_tokens: 4096
        }),
        signal: AbortSignal.timeout(15000)
      });

      if (!response.ok && (response.status === 404 || response.status === 400)) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${groqKey}`
          },
          body: JSON.stringify({
            model: 'llama-3.1-8b-instant',
            messages: [{ role: 'user', content: prompt }],
            response_format: { type: 'json_object' },
            max_tokens: 4096
          }),
          signal: AbortSignal.timeout(15000)
        });
      }

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Groq API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (content) return cleanAndParseJSON(content);
      return {};
    } catch (e: any) {
      console.error('Groq structured generation failed:', e.message);
      lastError = e;
    }
  };

  const runOpenRouter = async () => {
    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openrouterKey}`,
          'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
          'X-Title': 'JobReach AI'
        },
        body: JSON.stringify({
          model: openrouterModel,
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' },
          max_tokens: 400
        }),
        signal: AbortSignal.timeout(15000)
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`OpenRouter API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (content) return cleanAndParseJSON(content);
      return {};
    } catch (e: any) {
      console.error('OpenRouter structured generation failed:', e.message);
      lastError = e;
    }
  };

  const attemptOrder = primaryAI === 'openrouter'
    ? [{ run: runOpenRouter, key: openrouterKey }, { run: runGroq, key: groqKey }, { run: runGemini, key: geminiKey }, { run: runMistral, key: mistralKey }]
    : primaryAI === 'groq'
      ? [{ run: runGroq, key: groqKey }, { run: runOpenRouter, key: openrouterKey }, { run: runGemini, key: geminiKey }, { run: runMistral, key: mistralKey }]
      : primaryAI === 'mistral'
        ? [{ run: runMistral, key: mistralKey }, { run: runOpenRouter, key: openrouterKey }, { run: runGemini, key: geminiKey }, { run: runGroq, key: groqKey }]
        : [{ run: runGemini, key: geminiKey }, { run: runOpenRouter, key: openrouterKey }, { run: runMistral, key: mistralKey }, { run: runGroq, key: groqKey }];

  for (const attempt of attemptOrder) {
    if (attempt.key && attempt.key !== 'your_gemini_api_key_here' && attempt.key !== 'your_mistral_api_key_here' && attempt.key !== 'your_groq_api_key_here' && attempt.key !== 'your_openrouter_api_key_here') {
      try {
        const result = await attempt.run();
        if (result && (typeof result === 'object' ? Object.keys(result).length > 0 : Boolean(result))) {
          return result;
        }
      } catch (e: any) {
        lastError = e;
      }
    }
  }

  throw lastError || new Error('No valid AI API keys configured (MISTRAL_API_KEY or GEMINI_API_KEY)');
}

export async function extractFromImage(
  base64Image: string,
  mimeType: string,
  prompt: string,
  fallbackToGemini = true,
  primaryAI: 'gemini' | 'mistral' | 'groq' | 'openrouter' = 'gemini'
): Promise<any> {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const geminiModel = resolveGeminiModel();

  const mistralKey = (process.env.MISTRAL_API_KEY || '').trim();

  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const groqModel = (process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b').trim();

  const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const openrouterModel = (process.env.OPENROUTER_MODEL || 'openai/gpt-4o').trim();

  let lastError: Error | null = null;

  const runMistral = async () => {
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
      throw e;
    }
  };

  const runGemini = async () => {
    try {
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
        signal: AbortSignal.timeout(45000)
      });

      if (!response.ok && (response.status === 404 || response.status === 503 || response.status === 429)) {
        // Quick 1s delay & retry using gemini-3.8-flash model
        await new Promise((resolve) => setTimeout(resolve, 1000));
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
          signal: AbortSignal.timeout(45000)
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
    } catch (e: any) {
      console.error('Gemini vision extraction failed:', e.message);
      lastError = e;
      throw e;
    }
  };

  const runGroq = async () => {
    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${groqKey}`
        },
        body: JSON.stringify({
          model: groqModel,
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
          max_tokens: 8192
        }),
        signal: AbortSignal.timeout(45000)
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Groq Vision API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (content) return cleanAndParseJSON(content);
      return {};
    } catch (e: any) {
      console.error('Groq vision extraction failed:', e.message);
      lastError = e;
      throw e;
    }
  };

  const runOpenRouter = async () => {
    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openrouterKey}`,
          'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
          'X-Title': 'JobReach AI'
        },
        body: JSON.stringify({
          model: openrouterModel,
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
          max_tokens: 700
        }),
        signal: AbortSignal.timeout(45000)
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`OpenRouter Vision API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (content) return cleanAndParseJSON(content);
      return {};
    } catch (e: any) {
      console.error('OpenRouter vision extraction failed:', e.message);
      lastError = e;
      throw e;
    }
  };

  const attemptOrder = primaryAI === 'openrouter'
    ? [{ run: runOpenRouter, key: openrouterKey }, { run: runGemini, key: geminiKey }, { run: runMistral, key: mistralKey }]
    : primaryAI === 'mistral'
      ? [{ run: runMistral, key: mistralKey }, { run: runOpenRouter, key: openrouterKey }, { run: runGemini, key: geminiKey }]
      : [{ run: runGemini, key: geminiKey }, { run: runOpenRouter, key: openrouterKey }, { run: runMistral, key: mistralKey }];

  for (const attempt of attemptOrder) {
    if (attempt.key && attempt.key !== 'your_gemini_api_key_here' && attempt.key !== 'your_mistral_api_key_here' && attempt.key !== 'your_groq_api_key_here' && attempt.key !== 'your_openrouter_api_key_here') {
      try { return await attempt.run(); } catch (e) { /* fallback */ }
    }
  }

  throw lastError || new Error('No valid AI API keys configured (MISTRAL_API_KEY or GEMINI_API_KEY)');
}
