export type PrimaryAIProvider = 'gemini' | 'mistral' | 'groq' | 'openrouter' | 'cohere';

export const AI_PROVIDERS: readonly PrimaryAIProvider[] = ['cohere', 'openrouter', 'groq', 'gemini', 'mistral'] as const;

export type TaskType = 'text' | 'structured' | 'vision';

export type JsonSchema = Record<string, unknown>;

export interface OpenRouterMessage {
  role: string;
  content: string | Array<Record<string, unknown>>;
}

export interface CohereMessage {
  role: string;
  content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
}

export interface ProviderDiagnosticResult {
  provider: PrimaryAIProvider;
  name: string;
  model: string;
  configured: boolean;
  status: 'ok' | 'error' | 'not_configured';
  latencyMs?: number;
  message?: string;
}
