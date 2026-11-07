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

function resolveOpenRouterModel(rawModel?: string): string {
  const trimmed = (rawModel || process.env.OPENROUTER_MODEL || '').trim();
  if (
    !trimmed ||
    trimmed === 'meta-llama/llama-3.3-70b-instruct:free' ||
    trimmed === 'meta-llama/llama-3.1-8b-instruct:free' ||
    trimmed === 'meta-llama/llama-3-8b-instruct:free' ||
    (trimmed.endsWith(':free') && (trimmed.includes('llama-3.3') || trimmed.includes('llama-3.1')))
  ) {
    return 'openrouter/free';
  }
  return trimmed;
}

const OPENROUTER_FREE_MODEL = 'openrouter/free';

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
  const openrouterModel = resolveOpenRouterModel();

  let lastError: Error | null = null;

  const runOpenRouter = async () => {
    console.log(`[AI Engine: generateText] ⏳ Querying OpenRouter (${openrouterModel}, Timeout: 7s)...`);
    let response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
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
      signal: AbortSignal.timeout(7000)
    });

    if (!response.ok && (response.status === 402 || response.status === 404)) {
      const fallbackModel = (openrouterModel === OPENROUTER_FREE_MODEL) ? 'meta-llama/llama-3.3-70b-instruct' : OPENROUTER_FREE_MODEL;
      console.warn(`[AI Engine: generateText] ⚠️ OpenRouter ${response.status} for ${openrouterModel}. Immediately retrying with fallback model (${fallbackModel})...`);
      response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openrouterKey}`,
          'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
          'X-Title': 'JobReach AI'
        },
        body: JSON.stringify({
          model: fallbackModel,
          messages: [{ role: 'user', content: prompt }],
          max_tokens: 400
        }),
        signal: AbortSignal.timeout(6000)
      });
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenRouter Error: ${response.status} ${errText}`);
    }
    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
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
      console.warn(`[AI Engine: generateText] ⚠️ Groq model returned ${response.status}. Retrying with production model openai/gpt-oss-20b...`);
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

  const attemptOrder = primaryAI === 'openrouter'
    ? [
        { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModel },
        { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
        { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
        { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel }
      ]
    : primaryAI === 'groq'
      ? [
          { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
          { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModel },
          { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
          { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel }
        ]
      : primaryAI === 'mistral'
        ? [
            { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel },
            { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
            { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
            { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModel }
          ]
        : [
            { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
            { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
            { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModel },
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
  throw lastError || new Error('No valid AI API keys configured');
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
  primaryAI: 'gemini' | 'mistral' | 'groq' | 'openrouter' = 'gemini'
): Promise<any> {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const geminiModel = resolveGeminiModel();

  const mistralKey = (process.env.MISTRAL_API_KEY || '').trim();
  const mistralModel = (process.env.MISTRAL_MODEL || 'mistral-medium-latest').trim();

  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const groqModel = resolveGroqModel();

  const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const openrouterModel = resolveOpenRouterModel();

  let lastError: Error | null = null;

  const runGemini = async () => {
    console.log(`[AI Engine: generateStructuredData] ⏳ Querying Gemini (${geminiModel}, Timeout: 15s)...`);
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
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok && (response.status === 503 || response.status === 429 || response.status === 404)) {
      console.warn(`[AI Engine: generateStructuredData] ⚠️ Gemini returned ${response.status}. Retrying with gemini-3.8-flash...`);
      await new Promise((resolve) => setTimeout(resolve, 600));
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
        signal: AbortSignal.timeout(15000)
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
      signal: AbortSignal.timeout(6000)
    });

    if (!response.ok && (response.status === 404 || response.status === 400)) {
      console.warn(`[AI Engine: generateStructuredData] ⚠️ Groq model returned ${response.status}. Retrying with production model openai/gpt-oss-20b...`);
      await new Promise((resolve) => setTimeout(resolve, 400));
      response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${groqKey}`
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-20b',
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' },
          max_tokens: 4096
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
            messages: [{ role: 'user', content: prompt }],
            response_format: { type: 'json_object' },
            max_tokens: 4096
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
    console.log(`[AI Engine: generateStructuredData] ⏳ Querying OpenRouter (${openrouterModel}, Timeout: 14s)...`);
    let response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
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
      signal: AbortSignal.timeout(14000)
    });

    if (!response.ok && (response.status === 402 || response.status === 404)) {
      const fallbackModel = (openrouterModel === OPENROUTER_FREE_MODEL) ? 'meta-llama/llama-3.3-70b-instruct' : OPENROUTER_FREE_MODEL;
      console.warn(`[AI Engine: generateStructuredData] ⚠️ OpenRouter ${response.status} for ${openrouterModel}. Immediately attempting fallback model (${fallbackModel})...`);
      response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openrouterKey}`,
          'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
          'X-Title': 'JobReach AI'
        },
        body: JSON.stringify({
          model: fallbackModel,
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' },
          max_tokens: 400
        }),
        signal: AbortSignal.timeout(10000)
      });
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenRouter API Error: ${response.status} ${errText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (content) return cleanAndParseJSON(content);
    return {};
  };

  const attemptOrder = primaryAI === 'openrouter'
    ? [
        { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModel },
        { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
        { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
        { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel }
      ]
    : primaryAI === 'groq'
      ? [
          { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
          { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModel },
          { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
          { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel }
        ]
      : primaryAI === 'mistral'
        ? [
            { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel },
            { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
            { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
            { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModel }
          ]
        : [
            { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
            { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
            { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModel },
            { name: 'Mistral', run: runMistral, key: mistralKey, model: mistralModel }
          ];

  console.log(`[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: ${primaryAI.toUpperCase()}. Pipeline: ${attemptOrder.map(a => a.name).join(' -> ')}`);

  for (let i = 0; i < attemptOrder.length; i++) {
    const attempt = attemptOrder[i];
    if (attempt.key && attempt.key !== 'your_gemini_api_key_here' && attempt.key !== 'your_mistral_api_key_here' && attempt.key !== 'your_groq_api_key_here' && attempt.key !== 'your_openrouter_api_key_here') {
      const stepTag = `[${i + 1}/${attemptOrder.length}]`;
      const startTime = Date.now();
      try {
        const result = await attempt.run();
        const duration = Date.now() - startTime;
        if (result && (typeof result === 'object' ? Object.keys(result).length > 0 : Boolean(result))) {
          const keys = typeof result === 'object' ? Object.keys(result).join(', ') : 'valid';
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
  throw lastError || new Error('No valid AI API keys configured (OpenRouter, Groq, Gemini, or Mistral)');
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
  const openrouterModel = resolveOpenRouterModel();

  let lastError: Error | null = null;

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
    console.log(`[AI Engine: extractFromImage] ⏳ Querying OpenRouter Vision (${openrouterModel}, Timeout: 10s)...`);
    let response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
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
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok && (response.status === 402 || response.status === 404)) {
      console.warn('[AI Engine: extractFromImage] ⚠️ OpenRouter Vision insufficient credits or model unavailable. Attempting free vision model...');
      response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openrouterKey}`,
          'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
          'X-Title': 'JobReach AI'
        },
        body: JSON.stringify({
          model: OPENROUTER_FREE_MODEL,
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
        signal: AbortSignal.timeout(8000)
      });
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenRouter Vision API Error: ${response.status} ${errText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (content) return cleanAndParseJSON(content);
    return {};
  };

  const attemptOrder = primaryAI === 'openrouter'
    ? [
        { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModel },
        { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
        { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
        { name: 'Mistral', run: runMistral, key: mistralKey, model: 'pixtral-12b-2409' }
      ]
    : primaryAI === 'groq'
      ? [
          { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
          { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModel },
          { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
          { name: 'Mistral', run: runMistral, key: mistralKey, model: 'pixtral-12b-2409' }
        ]
      : primaryAI === 'mistral'
        ? [
            { name: 'Mistral', run: runMistral, key: mistralKey, model: 'pixtral-12b-2409' },
            { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
            { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
            { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModel }
          ]
        : [
            { name: 'Gemini', run: runGemini, key: geminiKey, model: geminiModel },
            { name: 'Groq', run: runGroq, key: groqKey, model: groqModel },
            { name: 'OpenRouter', run: runOpenRouter, key: openrouterKey, model: openrouterModel },
            { name: 'Mistral', run: runMistral, key: mistralKey, model: 'pixtral-12b-2409' }
          ];

  console.log(`[AI Engine: extractFromImage] 🚀 Image Vision extraction initiated. Primary: ${primaryAI.toUpperCase()}. Pipeline: ${attemptOrder.map(a => a.name).join(' -> ')}`);

  for (let i = 0; i < attemptOrder.length; i++) {
    const attempt = attemptOrder[i];
    if (attempt.key && attempt.key !== 'your_gemini_api_key_here' && attempt.key !== 'your_mistral_api_key_here' && attempt.key !== 'your_groq_api_key_here' && attempt.key !== 'your_openrouter_api_key_here') {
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
  throw lastError || new Error('No valid AI API keys configured (OpenRouter, Groq, Gemini, or Mistral)');
}