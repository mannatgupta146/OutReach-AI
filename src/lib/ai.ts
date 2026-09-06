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
        })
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
          contents: [{ parts: [{ text: prompt }] }]
        })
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

export async function generateStructuredData(prompt: string, fallbackToGemini = true): Promise<any> {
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
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' }
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Mistral API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (content) return JSON.parse(content);
      return {};
    } catch (e: any) {
      console.error('Mistral structured generation failed:', e.message);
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
            responseMimeType: "application/json"
          }
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (content) return JSON.parse(content);
      return {};
    } catch (e: any) {
      console.error('Gemini structured generation failed:', e.message);
      throw e;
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
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Mistral Vision API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (content) return JSON.parse(content);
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
            responseMimeType: "application/json"
          }
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini Vision API Error: ${response.status} ${errText}`);
      }

      const data = await response.json();
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (content) return JSON.parse(content);
      return {};
    } catch (e: any) {
      console.error('Gemini vision extraction failed:', e.message);
      throw e;
    }
  }

  throw lastError || new Error('No valid AI API keys configured (MISTRAL_API_KEY or GEMINI_API_KEY)');
}
