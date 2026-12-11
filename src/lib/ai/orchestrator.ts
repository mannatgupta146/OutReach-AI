import type { JsonSchema, PrimaryAIProvider, ProviderDiagnosticResult } from './types.ts';
import { validateStructuredResult } from './utils.ts';
import { diagnoseOpenRouter, resolveOpenRouterModelsAsync, runOpenRouterStructured, runOpenRouterText, runOpenRouterVision } from './openrouter.ts';
import { diagnoseCohere, resolveCohereModel, runCohereStructured, runCohereText, runCohereVision } from './cohere.ts';
import { diagnoseGroq, resolveGroqModel, runGroqStructured, runGroqText, runGroqVision } from './groq.ts';
import { diagnoseGemini, resolveGeminiModel, runGeminiStructured, runGeminiText, runGeminiVision } from './gemini.ts';
import { diagnoseMistral, resolveMistralModel, runMistralStructured, runMistralText, runMistralVision } from './mistral.ts';

export async function generateText(
  prompt: string,
  fallbackToGemini = true,
  primaryAI: PrimaryAIProvider = 'gemini'
): Promise<string> {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const geminiModel = resolveGeminiModel();

  const mistralKey = (process.env.MISTRAL_API_KEY || '').trim();
  const mistralModel = resolveMistralModel();

  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const groqModel = resolveGroqModel();

  const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const openrouterModels = openrouterKey && !openrouterKey.includes('your_')
    ? await resolveOpenRouterModelsAsync('text')
    : [];

  const cohereKey = (process.env.COHERE_API_KEY || '').trim();
  const cohereModel = resolveCohereModel('text');

  let lastError: Error | null = null;

  const attemptOrder = primaryAI === 'cohere'
    ? [
      { name: 'Cohere', run: () => runCohereText(prompt, cohereKey, cohereModel), key: cohereKey, model: cohereModel },
      { name: 'OpenRouter', run: () => runOpenRouterText(prompt, openrouterKey, openrouterModels), key: openrouterKey, model: openrouterModels.join(' -> ') },
      { name: 'Groq', run: () => runGroqText(prompt, groqKey, groqModel), key: groqKey, model: groqModel },
      { name: 'Gemini', run: () => runGeminiText(prompt, geminiKey, geminiModel), key: geminiKey, model: geminiModel },
      { name: 'Mistral', run: () => runMistralText(prompt, mistralKey, mistralModel), key: mistralKey, model: mistralModel }
    ]
    : primaryAI === 'openrouter'
      ? [
        { name: 'OpenRouter', run: () => runOpenRouterText(prompt, openrouterKey, openrouterModels), key: openrouterKey, model: openrouterModels.join(' -> ') },
        { name: 'Cohere', run: () => runCohereText(prompt, cohereKey, cohereModel), key: cohereKey, model: cohereModel },
        { name: 'Groq', run: () => runGroqText(prompt, groqKey, groqModel), key: groqKey, model: groqModel },
        { name: 'Gemini', run: () => runGeminiText(prompt, geminiKey, geminiModel), key: geminiKey, model: geminiModel },
        { name: 'Mistral', run: () => runMistralText(prompt, mistralKey, mistralModel), key: mistralKey, model: mistralModel }
      ]
      : primaryAI === 'groq'
        ? [
          { name: 'Groq', run: () => runGroqText(prompt, groqKey, groqModel), key: groqKey, model: groqModel },
          { name: 'Cohere', run: () => runCohereText(prompt, cohereKey, cohereModel), key: cohereKey, model: cohereModel },
          { name: 'OpenRouter', run: () => runOpenRouterText(prompt, openrouterKey, openrouterModels), key: openrouterKey, model: openrouterModels.join(' -> ') },
          { name: 'Gemini', run: () => runGeminiText(prompt, geminiKey, geminiModel), key: geminiKey, model: geminiModel },
          { name: 'Mistral', run: () => runMistralText(prompt, mistralKey, mistralModel), key: mistralKey, model: mistralModel }
        ]
        : primaryAI === 'mistral'
          ? [
            { name: 'Mistral', run: () => runMistralText(prompt, mistralKey, mistralModel), key: mistralKey, model: mistralModel },
            { name: 'Cohere', run: () => runCohereText(prompt, cohereKey, cohereModel), key: cohereKey, model: cohereModel },
            { name: 'Groq', run: () => runGroqText(prompt, groqKey, groqModel), key: groqKey, model: groqModel },
            { name: 'Gemini', run: () => runGeminiText(prompt, geminiKey, geminiModel), key: geminiKey, model: geminiModel },
            { name: 'OpenRouter', run: () => runOpenRouterText(prompt, openrouterKey, openrouterModels), key: openrouterKey, model: openrouterModels.join(' -> ') }
          ]
          : [
            { name: 'Gemini', run: () => runGeminiText(prompt, geminiKey, geminiModel), key: geminiKey, model: geminiModel },
            { name: 'Cohere', run: () => runCohereText(prompt, cohereKey, cohereModel), key: cohereKey, model: cohereModel },
            { name: 'Groq', run: () => runGroqText(prompt, groqKey, groqModel), key: groqKey, model: groqModel },
            { name: 'OpenRouter', run: () => runOpenRouterText(prompt, openrouterKey, openrouterModels), key: openrouterKey, model: openrouterModels.join(' -> ') },
            { name: 'Mistral', run: () => runMistralText(prompt, mistralKey, mistralModel), key: mistralKey, model: mistralModel }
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
  throw lastError || new Error('No valid AI API keys configured (OpenRouter, Groq, Gemini, Mistral, or Cohere)');
}

export async function generateStructuredData(
  prompt: string,
  fallbackToGemini = true,
  schema?: any,
  primaryAI: PrimaryAIProvider = 'gemini'
): Promise<any> {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const geminiModel = resolveGeminiModel();

  const mistralKey = (process.env.MISTRAL_API_KEY || '').trim();
  const mistralModel = resolveMistralModel();

  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const groqModel = resolveGroqModel();

  const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const openrouterModels = openrouterKey && !openrouterKey.includes('your_') && openrouterKey !== 'your_openrouter_api_key_here'
    ? await resolveOpenRouterModelsAsync('structured')
    : [];

  const cohereKey = (process.env.COHERE_API_KEY || '').trim();
  const cohereModel = resolveCohereModel('structured');

  let lastError: Error | null = null;

  const attemptOrder = primaryAI === 'cohere'
    ? [
      { name: 'Cohere', run: () => runCohereStructured(prompt, cohereKey, cohereModel, schema), key: cohereKey, model: cohereModel },
      { name: 'OpenRouter', run: () => runOpenRouterStructured(prompt, openrouterKey, openrouterModels, schema), key: openrouterKey, model: openrouterModels.join(' -> ') },
      { name: 'Groq', run: () => runGroqStructured(prompt, groqKey, groqModel, schema), key: groqKey, model: groqModel },
      { name: 'Gemini', run: () => runGeminiStructured(prompt, geminiKey, geminiModel, schema), key: geminiKey, model: geminiModel },
      { name: 'Mistral', run: () => runMistralStructured(prompt, mistralKey, mistralModel, schema), key: mistralKey, model: mistralModel }
    ]
    : primaryAI === 'openrouter'
      ? [
        { name: 'OpenRouter', run: () => runOpenRouterStructured(prompt, openrouterKey, openrouterModels, schema), key: openrouterKey, model: openrouterModels.join(' -> ') },
        { name: 'Cohere', run: () => runCohereStructured(prompt, cohereKey, cohereModel, schema), key: cohereKey, model: cohereModel },
        { name: 'Groq', run: () => runGroqStructured(prompt, groqKey, groqModel, schema), key: groqKey, model: groqModel },
        { name: 'Gemini', run: () => runGeminiStructured(prompt, geminiKey, geminiModel, schema), key: geminiKey, model: geminiModel },
        { name: 'Mistral', run: () => runMistralStructured(prompt, mistralKey, mistralModel, schema), key: mistralKey, model: mistralModel }
      ]
      : primaryAI === 'groq'
        ? [
          { name: 'Groq', run: () => runGroqStructured(prompt, groqKey, groqModel, schema), key: groqKey, model: groqModel },
          { name: 'Cohere', run: () => runCohereStructured(prompt, cohereKey, cohereModel, schema), key: cohereKey, model: cohereModel },
          { name: 'OpenRouter', run: () => runOpenRouterStructured(prompt, openrouterKey, openrouterModels, schema), key: openrouterKey, model: openrouterModels.join(' -> ') },
          { name: 'Gemini', run: () => runGeminiStructured(prompt, geminiKey, geminiModel, schema), key: geminiKey, model: geminiModel },
          { name: 'Mistral', run: () => runMistralStructured(prompt, mistralKey, mistralModel, schema), key: mistralKey, model: mistralModel }
        ]
        : primaryAI === 'mistral'
          ? [
            { name: 'Mistral', run: () => runMistralStructured(prompt, mistralKey, mistralModel, schema), key: mistralKey, model: mistralModel },
            { name: 'Cohere', run: () => runCohereStructured(prompt, cohereKey, cohereModel, schema), key: cohereKey, model: cohereModel },
            { name: 'Groq', run: () => runGroqStructured(prompt, groqKey, groqModel, schema), key: groqKey, model: groqModel },
            { name: 'Gemini', run: () => runGeminiStructured(prompt, geminiKey, geminiModel, schema), key: geminiKey, model: geminiModel },
            { name: 'OpenRouter', run: () => runOpenRouterStructured(prompt, openrouterKey, openrouterModels, schema), key: openrouterKey, model: openrouterModels.join(' -> ') }
          ]
          : [
            { name: 'Gemini', run: () => runGeminiStructured(prompt, geminiKey, geminiModel, schema), key: geminiKey, model: geminiModel },
            { name: 'Cohere', run: () => runCohereStructured(prompt, cohereKey, cohereModel, schema), key: cohereKey, model: cohereModel },
            { name: 'Groq', run: () => runGroqStructured(prompt, groqKey, groqModel, schema), key: groqKey, model: groqModel },
            { name: 'OpenRouter', run: () => runOpenRouterStructured(prompt, openrouterKey, openrouterModels, schema), key: openrouterKey, model: openrouterModels.join(' -> ') },
            { name: 'Mistral', run: () => runMistralStructured(prompt, mistralKey, mistralModel, schema), key: mistralKey, model: mistralModel }
          ];

  console.log(`[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: ${primaryAI.toUpperCase()}. Pipeline: ${attemptOrder.map(a => a.name).join(' -> ')}`);

  for (let i = 0; i < attemptOrder.length; i++) {
    const attempt = attemptOrder[i];
    if (attempt.key && attempt.key !== 'your_gemini_api_key_here' && attempt.key !== 'your_mistral_api_key_here' && attempt.key !== 'your_groq_api_key_here' && attempt.key !== 'your_openrouter_api_key_here' && attempt.key !== 'your_cohere_api_key_here') {
      const stepTag = `[${i + 1}/${attemptOrder.length}]`;
      const startTime = Date.now();
      try {
        const result = await attempt.run();
        const duration = Date.now() - startTime;
        validateStructuredResult(result, schema);
        const hasStructuredResult = result !== undefined && (result !== null || Boolean(schema));
        if (hasStructuredResult) {
          const keys = result !== null && typeof result === 'object' ? Object.keys(result).join(', ') : 'valid';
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
  throw lastError || new Error('No valid AI API keys configured (OpenRouter, Groq, Gemini, Mistral, or Cohere)');
}

export async function extractFromImage(
  base64Image: string,
  mimeType: string,
  prompt: string,
  fallbackToGemini = true,
  primaryAI: PrimaryAIProvider = 'gemini'
): Promise<any> {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const geminiModel = resolveGeminiModel();

  const mistralKey = (process.env.MISTRAL_API_KEY || '').trim();

  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const groqModel = (process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b').trim();

  const openrouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const openrouterModels = openrouterKey && !openrouterKey.includes('your_') && openrouterKey !== 'your_openrouter_api_key_here'
    ? await resolveOpenRouterModelsAsync('vision')
    : [];

  const cohereKey = (process.env.COHERE_API_KEY || '').trim();
  const cohereModel = resolveCohereModel('vision');

  let lastError: Error | null = null;

  const attemptOrder = primaryAI === 'cohere'
    ? [
      { name: 'Cohere', run: () => runCohereVision(prompt, base64Image, mimeType, cohereKey, cohereModel), key: cohereKey, model: cohereModel },
      { name: 'OpenRouter', run: () => runOpenRouterVision(prompt, base64Image, mimeType, openrouterKey, openrouterModels), key: openrouterKey, model: openrouterModels.join(' -> ') },
      { name: 'Groq', run: () => runGroqVision(prompt, base64Image, mimeType, groqKey, groqModel), key: groqKey, model: groqModel },
      { name: 'Gemini', run: () => runGeminiVision(prompt, base64Image, mimeType, geminiKey, geminiModel), key: geminiKey, model: geminiModel },
      { name: 'Mistral', run: () => runMistralVision(prompt, base64Image, mimeType, mistralKey), key: mistralKey, model: 'pixtral-12b-2409' }
    ]
    : primaryAI === 'openrouter'
      ? [
        { name: 'OpenRouter', run: () => runOpenRouterVision(prompt, base64Image, mimeType, openrouterKey, openrouterModels), key: openrouterKey, model: openrouterModels.join(' -> ') },
        { name: 'Cohere', run: () => runCohereVision(prompt, base64Image, mimeType, cohereKey, cohereModel), key: cohereKey, model: cohereModel },
        { name: 'Groq', run: () => runGroqVision(prompt, base64Image, mimeType, groqKey, groqModel), key: groqKey, model: groqModel },
        { name: 'Gemini', run: () => runGeminiVision(prompt, base64Image, mimeType, geminiKey, geminiModel), key: geminiKey, model: geminiModel },
        { name: 'Mistral', run: () => runMistralVision(prompt, base64Image, mimeType, mistralKey), key: mistralKey, model: 'pixtral-12b-2409' }
      ]
      : primaryAI === 'groq'
        ? [
          { name: 'Groq', run: () => runGroqVision(prompt, base64Image, mimeType, groqKey, groqModel), key: groqKey, model: groqModel },
          { name: 'Cohere', run: () => runCohereVision(prompt, base64Image, mimeType, cohereKey, cohereModel), key: cohereKey, model: cohereModel },
          { name: 'OpenRouter', run: () => runOpenRouterVision(prompt, base64Image, mimeType, openrouterKey, openrouterModels), key: openrouterKey, model: openrouterModels.join(' -> ') },
          { name: 'Gemini', run: () => runGeminiVision(prompt, base64Image, mimeType, geminiKey, geminiModel), key: geminiKey, model: geminiModel },
          { name: 'Mistral', run: () => runMistralVision(prompt, base64Image, mimeType, mistralKey), key: mistralKey, model: 'pixtral-12b-2409' }
        ]
        : primaryAI === 'mistral'
          ? [
            { name: 'Mistral', run: () => runMistralVision(prompt, base64Image, mimeType, mistralKey), key: mistralKey, model: 'pixtral-12b-2409' },
            { name: 'Cohere', run: () => runCohereVision(prompt, base64Image, mimeType, cohereKey, cohereModel), key: cohereKey, model: cohereModel },
            { name: 'Groq', run: () => runGroqVision(prompt, base64Image, mimeType, groqKey, groqModel), key: groqKey, model: groqModel },
            { name: 'Gemini', run: () => runGeminiVision(prompt, base64Image, mimeType, geminiKey, geminiModel), key: geminiKey, model: geminiModel },
            { name: 'OpenRouter', run: () => runOpenRouterVision(prompt, base64Image, mimeType, openrouterKey, openrouterModels), key: openrouterKey, model: openrouterModels.join(' -> ') }
          ]
          : [
            { name: 'Gemini', run: () => runGeminiVision(prompt, base64Image, mimeType, geminiKey, geminiModel), key: geminiKey, model: geminiModel },
            { name: 'Cohere', run: () => runCohereVision(prompt, base64Image, mimeType, cohereKey, cohereModel), key: cohereKey, model: cohereModel },
            { name: 'Groq', run: () => runGroqVision(prompt, base64Image, mimeType, groqKey, groqModel), key: groqKey, model: groqModel },
            { name: 'OpenRouter', run: () => runOpenRouterVision(prompt, base64Image, mimeType, openrouterKey, openrouterModels), key: openrouterKey, model: openrouterModels.join(' -> ') },
            { name: 'Mistral', run: () => runMistralVision(prompt, base64Image, mimeType, mistralKey), key: mistralKey, model: 'pixtral-12b-2409' }
          ];

  console.log(`[AI Engine: extractFromImage] 🚀 Image Vision extraction initiated. Primary: ${primaryAI.toUpperCase()}. Pipeline: ${attemptOrder.map(a => a.name).join(' -> ')}`);

  for (let i = 0; i < attemptOrder.length; i++) {
    const attempt = attemptOrder[i];
    if (attempt.key && attempt.key !== 'your_gemini_api_key_here' && attempt.key !== 'your_mistral_api_key_here' && attempt.key !== 'your_groq_api_key_here' && attempt.key !== 'your_openrouter_api_key_here' && attempt.key !== 'your_cohere_api_key_here') {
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
  throw lastError || new Error('No valid AI API keys configured (OpenRouter, Groq, Gemini, Mistral, or Cohere)');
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
