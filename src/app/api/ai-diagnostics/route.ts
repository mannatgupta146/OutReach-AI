import { NextRequest, NextResponse } from 'next/server';
import {
  diagnoseAllProviders,
  diagnoseCohere,
  diagnoseOpenRouter,
  diagnoseGroq,
  diagnoseGemini,
  diagnoseMistral,
  runCohereText,
  runOpenRouterText,
  runGroqText,
  runGeminiText,
  runMistralText,
  resolveCohereModel,
  resolveOpenRouterModelsAsync,
  resolveGroqModel,
  resolveGeminiModel,
  resolveMistralModel,
  sanitizeErrorDetail
} from '@/lib/ai';
import type { PrimaryAIProvider, ProviderDiagnosticResult } from '@/lib/ai';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const provider = searchParams.get('provider') as PrimaryAIProvider | null;

    if (provider) {
      let result: ProviderDiagnosticResult;
      switch (provider) {
        case 'cohere':
          result = await diagnoseCohere();
          break;
        case 'openrouter':
          result = await diagnoseOpenRouter();
          break;
        case 'groq':
          result = await diagnoseGroq();
          break;
        case 'gemini':
          result = await diagnoseGemini();
          break;
        case 'mistral':
          result = await diagnoseMistral();
          break;
        default:
          return NextResponse.json(
            { ok: false, error: `Invalid provider: ${provider}` },
            { status: 400 }
          );
      }
      return NextResponse.json({ ok: true, results: [result], timestamp: new Date().toISOString() });
    }

    const results = await diagnoseAllProviders();
    return NextResponse.json({ ok: true, results, timestamp: new Date().toISOString() });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: sanitizeErrorDetail(err.message || 'Diagnostic failed') },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const provider = (body.provider || 'gemini') as PrimaryAIProvider;
    const prompt = (body.prompt || 'Reply with: AI Engine operational').trim();

    const start = Date.now();
    let responseText = '';
    let modelUsed = '';

    switch (provider) {
      case 'cohere': {
        const key = (process.env.COHERE_API_KEY || '').trim();
        modelUsed = resolveCohereModel('text');
        if (!key || key.includes('your_')) throw new Error('COHERE_API_KEY is not configured');
        responseText = await runCohereText(prompt, key, modelUsed);
        break;
      }
      case 'openrouter': {
        const key = (process.env.OPENROUTER_API_KEY || '').trim();
        const models = await resolveOpenRouterModelsAsync('text');
        modelUsed = models.join(', ');
        if (!key || key.includes('your_')) throw new Error('OPENROUTER_API_KEY is not configured');
        responseText = await runOpenRouterText(prompt, key, models);
        break;
      }
      case 'groq': {
        const key = (process.env.GROQ_API_KEY || '').trim();
        modelUsed = resolveGroqModel();
        if (!key || key.includes('your_')) throw new Error('GROQ_API_KEY is not configured');
        responseText = await runGroqText(prompt, key, modelUsed);
        break;
      }
      case 'gemini': {
        const key = (process.env.GEMINI_API_KEY || '').trim();
        modelUsed = resolveGeminiModel();
        if (!key || key.includes('your_')) throw new Error('GEMINI_API_KEY is not configured');
        responseText = await runGeminiText(prompt, key, modelUsed);
        break;
      }
      case 'mistral': {
        const key = (process.env.MISTRAL_API_KEY || '').trim();
        modelUsed = resolveMistralModel();
        if (!key || key.includes('your_')) throw new Error('MISTRAL_API_KEY is not configured');
        responseText = await runMistralText(prompt, key, modelUsed);
        break;
      }
      default:
        return NextResponse.json({ ok: false, error: `Invalid provider: ${provider}` }, { status: 400 });
    }

    const latencyMs = Date.now() - start;
    return NextResponse.json({
      ok: true,
      provider,
      model: modelUsed,
      output: responseText,
      latencyMs,
      timestamp: new Date().toISOString()
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: sanitizeErrorDetail(err.message || 'Test prompt failed') },
      { status: 500 }
    );
  }
}
