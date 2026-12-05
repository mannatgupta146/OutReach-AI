'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  RefreshCw,
  Play,
  CheckCircle2,
  AlertCircle,
  Clock,
  Terminal,
  Cpu,
  Zap,
  Copy,
  Check,
  Activity
} from 'lucide-react';
import type { PrimaryAIProvider, ProviderDiagnosticResult } from '@/lib/ai/types';

interface AIDebuggerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PROVIDER_METADATA: Record<PrimaryAIProvider, { label: string; icon: string; defaultModel: string; badge: string }> = {
  cohere: {
    label: 'Cohere',
    icon: 'https://www.google.com/s2/favicons?domain=cohere.com&sz=64',
    defaultModel: 'command-a-plus-05-2026',
    badge: 'Enterprise Flagship'
  },
  openrouter: {
    label: 'OpenRouter',
    icon: 'https://www.google.com/s2/favicons?domain=openrouter.ai&sz=64',
    defaultModel: 'particle-ai/particle-1:free',
    badge: 'Free Router Pool'
  },
  groq: {
    label: 'Groq',
    icon: 'https://www.google.com/s2/favicons?domain=groq.com&sz=64',
    defaultModel: 'openai/gpt-oss-20b',
    badge: 'Ultra Fast LPU'
  },
  gemini: {
    label: 'Gemini',
    icon: 'https://www.google.com/s2/favicons?domain=gemini.google.com&sz=64',
    defaultModel: 'gemini-3.8-flash',
    badge: 'Google AI'
  },
  mistral: {
    label: 'Mistral',
    icon: 'https://www.google.com/s2/favicons?domain=mistral.ai&sz=64',
    defaultModel: 'mistral-medium-latest',
    badge: 'European AI'
  }
};

export default function AIDebuggerModal({ isOpen, onClose }: AIDebuggerModalProps) {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<'health' | 'tester'>('health');
  const [diagnostics, setDiagnostics] = useState<Record<string, ProviderDiagnosticResult>>({});
  const [loadingAll, setLoadingAll] = useState(false);
  const [testingProvider, setTestingProvider] = useState<string | null>(null);

  // Playground state
  const [selectedProvider, setSelectedProvider] = useState<PrimaryAIProvider>('cohere');
  const [testPrompt, setTestPrompt] = useState('Write a 1-sentence opening hook for a Software Engineer applying to a tech company.');
  const [testResponse, setTestResponse] = useState<string | null>(null);
  const [testModelUsed, setTestModelUsed] = useState<string | null>(null);
  const [testLatency, setTestLatency] = useState<number | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [isExecutingTest, setIsExecutingTest] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const runAllDiagnostics = useCallback(async () => {
    setLoadingAll(true);
    try {
      const res = await fetch('/api/ai-diagnostics');
      const data = await res.json();
      if (data.ok && Array.isArray(data.results)) {
        const mapped: Record<string, ProviderDiagnosticResult> = {};
        for (const item of data.results) {
          mapped[item.provider] = item;
        }
        setDiagnostics(mapped);
      }
    } catch (e: any) {
      console.error('Failed to run diagnostics', e);
    } finally {
      setLoadingAll(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      runAllDiagnostics();
    }
  }, [isOpen, runAllDiagnostics]);

  const testSingleProvider = async (provider: PrimaryAIProvider) => {
    setTestingProvider(provider);
    try {
      const res = await fetch(`/api/ai-diagnostics?provider=${provider}`);
      const data = await res.json();
      if (data.ok && data.results?.[0]) {
        setDiagnostics((prev) => ({
          ...prev,
          [provider]: data.results[0]
        }));
      }
    } catch (e: any) {
      setDiagnostics((prev) => ({
        ...prev,
        [provider]: {
          provider,
          name: PROVIDER_METADATA[provider]?.label || provider,
          model: PROVIDER_METADATA[provider]?.defaultModel || '',
          configured: true,
          status: 'error',
          message: e.message || 'Request failed'
        }
      }));
    } finally {
      setTestingProvider(null);
    }
  };

  const executeCustomPrompt = async () => {
    if (!testPrompt.trim()) return;
    setIsExecutingTest(true);
    setTestResponse(null);
    setTestError(null);
    setTestLatency(null);
    setTestModelUsed(null);

    try {
      const res = await fetch('/api/ai-diagnostics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: selectedProvider,
          prompt: testPrompt
        })
      });
      const data = await res.json();
      if (data.ok) {
        setTestResponse(data.output);
        setTestModelUsed(data.model);
        setTestLatency(data.latencyMs);
      } else {
        setTestError(data.error || 'Test request failed');
      }
    } catch (e: any) {
      setTestError(e.message || 'Network request failed');
    } finally {
      setIsExecutingTest(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isOpen || !mounted) return null;

  const providerList: PrimaryAIProvider[] = ['cohere', 'openrouter', 'groq', 'gemini', 'mistral'];

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-stone-900/20 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[90vh] z-10 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 bg-stone-50/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-xs">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-stone-900">AI Engine Debugger & Status</h2>
                <span className="text-[11px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded-full bg-blue-100/70 text-blue-700">
                  5 Providers
                </span>
              </div>
              <p className="text-xs text-stone-500">
                Inspect live model health, monitor latencies, and isolate API errors
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={runAllDiagnostics}
              disabled={loadingAll}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 border border-stone-200 transition-all active:scale-95 disabled:opacity-50"
              title="Ping all AI providers"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAll ? 'animate-spin text-blue-600' : ''}`} />
              <span>{loadingAll ? 'Testing All...' : 'Refresh All'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-stone-100 px-6 bg-white">
          <button
            onClick={() => setActiveTab('health')}
            className={`flex items-center gap-2 py-3 px-1 text-xs font-bold border-b-2 transition-all mr-6 ${
              activeTab === 'health'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Provider Health & Diagnostics</span>
          </button>
          <button
            onClick={() => setActiveTab('tester')}
            className={`flex items-center gap-2 py-3 px-1 text-xs font-bold border-b-2 transition-all ${
              activeTab === 'tester'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <Terminal className="w-4 h-4" />
            <span>Interactive Prompt Tester</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6 overflow-y-auto space-y-4">
          {activeTab === 'health' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-stone-500 pb-1">
                <span>Integrated LLM Providers & Current Status</span>
                <span>Click &quot;Ping&quot; to test a specific model</span>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {providerList.map((provider) => {
                  const meta = PROVIDER_METADATA[provider];
                  const diag = diagnostics[provider];
                  const isTesting = testingProvider === provider;

                  const status = isTesting ? 'testing' : diag ? diag.status : 'idle';

                  return (
                    <div
                      key={provider}
                      className="p-4 rounded-xl border border-stone-200 bg-white hover:border-stone-300 transition-all shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start sm:items-center gap-3">
                        <img
                          src={meta.icon}
                          alt={meta.label}
                          className="w-7 h-7 rounded-lg object-contain p-0.5 border border-stone-200 bg-stone-50 shrink-0"
                        />
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-stone-900">{meta.label}</span>
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-stone-100 text-stone-600">
                              {meta.badge}
                            </span>
                            {status === 'ok' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                Operational
                              </span>
                            )}
                            {status === 'not_configured' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 bg-stone-100 px-2 py-0.5 rounded-full">
                                Not Configured
                              </span>
                            )}
                            {status === 'error' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200/60 px-2 py-0.5 rounded-full">
                                <AlertCircle className="w-3 h-3 text-red-500" />
                                Error
                              </span>
                            )}
                            {status === 'testing' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200/60 px-2 py-0.5 rounded-full">
                                <RefreshCw className="w-3 h-3 animate-spin text-blue-500" />
                                Pinging...
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-xs text-stone-500 mt-1 font-mono">
                            <span>Model: {diag?.model || meta.defaultModel}</span>
                            {diag?.latencyMs !== undefined && (
                              <span className="flex items-center gap-0.5 text-stone-600 font-sans">
                                <Clock className="w-3 h-3 text-stone-400" />
                                {diag.latencyMs}ms
                              </span>
                            )}
                          </div>

                          {diag?.message && (
                            <div className={`mt-1.5 text-xs rounded-md px-2.5 py-1 font-mono break-all ${
                              diag.status === 'error'
                                ? 'bg-red-50/70 text-red-700 border border-red-100'
                                : 'bg-stone-50 text-stone-600'
                            }`}>
                              {diag.status === 'ok' ? `Preview: "${diag.message}"` : `Reason: ${diag.message}`}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                        <button
                          onClick={() => testSingleProvider(provider)}
                          disabled={isTesting || loadingAll}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-stone-50 hover:bg-stone-100 text-stone-700 border border-stone-200 transition-all active:scale-95 disabled:opacity-50"
                        >
                          <Play className={`w-3 h-3 ${isTesting ? 'animate-spin text-blue-600' : 'text-stone-500'}`} />
                          <span>Ping</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'tester' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-50 p-3.5 rounded-xl border border-stone-200">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-stone-700">Target Model:</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {providerList.map((p) => (
                      <button
                        key={p}
                        onClick={() => setSelectedProvider(p)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                          selectedProvider === p
                            ? 'bg-white border-blue-500 text-blue-700 shadow-xs'
                            : 'bg-stone-100/70 border-stone-200 text-stone-600 hover:bg-white'
                        }`}
                      >
                        <img src={PROVIDER_METADATA[p].icon} alt={p} className="w-3.5 h-3.5 object-contain rounded-xs" />
                        <span>{PROVIDER_METADATA[p].label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={executeCustomPrompt}
                  disabled={isExecutingTest || !testPrompt.trim()}
                  className="flex items-center justify-center gap-2 px-4 py-1.5 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-all active:scale-95 disabled:opacity-50"
                >
                  {isExecutingTest ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-3.5 h-3.5" />
                      <span>Run Prompt</span>
                    </>
                  )}
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">
                  Test Prompt
                </label>
                <textarea
                  value={testPrompt}
                  onChange={(e) => setTestPrompt(e.target.value)}
                  rows={3}
                  className="w-full text-xs font-mono p-3 bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-stone-800 transition-all resize-y"
                  placeholder="Enter a prompt to verify raw LLM output and check latency..."
                />
              </div>

              {/* Execution Results */}
              {(testResponse !== null || testError !== null) && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-700">Execution Output</span>
                    <div className="flex items-center gap-3 text-xs text-stone-500">
                      {testModelUsed && (
                        <span className="font-mono text-[11px] bg-stone-100 px-2 py-0.5 rounded text-stone-600">
                          {testModelUsed}
                        </span>
                      )}
                      {testLatency !== null && (
                        <span className="flex items-center gap-1 font-semibold text-stone-700">
                          <Clock className="w-3 h-3 text-stone-400" />
                          {testLatency}ms
                        </span>
                      )}
                      {testResponse && (
                        <button
                          onClick={() => copyToClipboard(testResponse)}
                          className="flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800 transition-colors"
                        >
                          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {testResponse && (
                    <div className="p-3.5 rounded-xl border border-stone-200 bg-stone-900 text-stone-100 text-xs font-mono whitespace-pre-wrap leading-relaxed shadow-inner max-h-52 overflow-y-auto">
                      {testResponse}
                    </div>
                  )}

                  {testError && (
                    <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-mono whitespace-pre-wrap leading-relaxed flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold">Execution Failed:</div>
                        <div>{testError}</div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-stone-100 bg-stone-50 flex items-center justify-between text-xs text-stone-500">
          <span>Active Pipeline Order: Cohere &rarr; OpenRouter &rarr; Groq &rarr; Gemini &rarr; Mistral</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-stone-200 font-semibold text-stone-700 hover:bg-stone-100 transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>,
    document.body
  );
}
