"use client"

import { useState, type ReactNode } from "react"
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  GitBranch,
  Layers,
  RefreshCw,
  ShieldCheck,
  Zap,
} from "lucide-react"
import Link from "next/link"

export interface ProviderSpec {
  id: string
  name: string
  chipLabel: string
  badge: string
  models: readonly string[]
  note: string
  logo: ReactNode
}

interface ProviderDetailSpec {
  priority: string
  roleSummary: string
  highlights: readonly string[]
  modelTags: Record<string, string>
}

function OpenRouterLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
      <circle cx="5.5" cy="12" r="2.2" fill="#1c1917" />
      <circle cx="18.5" cy="6.5" r="2.2" fill="#f97316" />
      <circle cx="18.5" cy="17.5" r="2.2" fill="#1c1917" />
      <path
        d="M7.7 11.2 16.3 7.3M7.7 12.8l8.6 3.9"
        stroke="#57534e"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

function GeminiLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M12 2.5c.8 5.1 4.4 8.7 9.5 9.5-5.1.8-8.7 4.4-9.5 9.5-.8-5.1-4.4-8.7-9.5-9.5C7.6 11.2 11.2 7.6 12 2.5Z"
        fill="url(#landing-gemini-grad)"
      />
      <defs>
        <linearGradient id="landing-gemini-grad" x1="3" y1="3" x2="21" y2="21">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
    </svg>
  )
}

function GroqLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="#f97316" strokeWidth="2.2" />
      <path
        d="M12 8a4 4 0 1 0 4 4v5"
        stroke="#1c1917"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  )
}

function CohereLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M4.5 9.2C4.5 6.3 7 4 10.5 4h3.2c3.2 0 5.8 2 5.8 4.8 0 2.1-1.5 3.8-4 4.4l-5.2 1.2c-3.3.7-5.8-2-5.8-5.2Z"
        fill="#39594d"
      />
      <circle cx="8" cy="17.8" r="2.6" fill="#f97316" />
      <rect x="12.2" y="15.2" width="7.3" height="5.2" rx="2.6" fill="#d97757" />
    </svg>
  )
}

function MistralLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="3.5" height="3.2" fill="#facc15" />
      <rect x="17.5" y="4" width="3.5" height="3.2" fill="#facc15" />
      <rect x="3" y="7.5" width="7" height="3.2" fill="#fb923c" />
      <rect x="14" y="7.5" width="7" height="3.2" fill="#fb923c" />
      <rect x="3" y="11" width="18" height="3.2" fill="#f97316" />
      <rect x="3" y="14.5" width="3.5" height="5.5" fill="#ea580c" />
      <rect x="10.25" y="14.5" width="3.5" height="5.5" fill="#ea580c" />
      <rect x="17.5" y="14.5" width="3.5" height="5.5" fill="#ea580c" />
    </svg>
  )
}

export const AI_PROVIDERS: readonly ProviderSpec[] = [
  {
    id: "openrouter",
    name: "OpenRouter",
    chipLabel: "OpenRouter :free",
    badge: "DYNAMIC :FREE",
    models: [
      "meta/muse-ember-1.1:free",
      "recursive/flint-v1.1:free",
      "nvidia/nemotron-3.5-super-vl:free",
    ],
    note: "Syncs live zero-cost :free models every 15 min, caps minimal reasoning and evicts 404 endpoints.",
    logo: <OpenRouterLogo />,
  },
  {
    id: "gemini",
    name: "Google Gemini",
    chipLabel: "Gemini 3 / 3.8",
    badge: "JSON + OCR",
    models: ["gemini-3-flash-preview", "gemini-3.8-flash"],
    note: "Native schema generation and screenshot vision OCR extraction with automatic quota failover.",
    logo: <GeminiLogo />,
  },
  {
    id: "groq",
    name: "Groq",
    chipLabel: "Groq Qwen 3.8",
    badge: "LOW LATENCY",
    models: ["qwen/qwen3.8-27b", "openai/gpt-oss-20b"],
    note: "Fast structured JSON inference with automatic json keyword injection for rapid lead batches.",
    logo: <GroqLogo />,
  },
  {
    id: "cohere",
    name: "Cohere",
    chipLabel: "Cohere Command A+",
    badge: "V2 CHAT",
    models: ["command-a-plus-05-2026", "command-a-vision-07-2025"],
    note: "Sanitized V2 JSON Schema pipeline with thinking-token filtering and vision document parsing.",
    logo: <CohereLogo />,
  },
  {
    id: "mistral",
    name: "Mistral",
    chipLabel: "Mistral 7B / Pixtral",
    badge: "RESILIENT TIER",
    models: ["open-mistral-7b", "mistral-medium-latest", "pixtral-12b-2409"],
    note: "European fallback tier with 429 small-model backoff and Pixtral image extraction support.",
    logo: <MistralLogo />,
  },
]

const PROVIDER_DETAILS: Record<string, ProviderDetailSpec> = {
  openrouter: {
    priority: "01",
    roleSummary: "Zero-cost default gateway with live catalog discovery",
    highlights: ["15m Catalog Sync", "Effort: Minimal", "Never Strips :free"],
    modelTags: {
      "meta/muse-ember-1.1:free": "Structured JSON",
      "recursive/flint-v1.1:free": "Reasoning + JSON",
      "nvidia/nemotron-3.5-super-vl:free": "Vision OCR",
    },
  },
  gemini: {
    priority: "02",
    roleSummary: "Schema-locked extraction & multimodal screenshot OCR",
    highlights: ["Response Schema", "Multimodal OCR", "Quota Auto-Hop"],
    modelTags: {
      "gemini-3-flash-preview": "Primary Schema",
      "gemini-3.8-flash": "High-Speed Text",
    },
  },
  groq: {
    priority: "03",
    roleSummary: "Sub-second LPU JSON drafting & batch lead cleanup",
    highlights: ["LPU Inference", "json_object Mode", "Batch Extraction"],
    modelTags: {
      "qwen/qwen3.8-27b": "Structured Drafts",
      "openai/gpt-oss-20b": "Fast Fallback",
    },
  },
  cohere: {
    priority: "04",
    roleSummary: "Strict V2 structured JSON schema & document vision",
    highlights: ["V2 Chat API", "Thinking Strip", "Strict Schema"],
    modelTags: {
      "command-a-plus-05-2026": "V2 Structured JSON",
      "command-a-vision-07-2025": "Image Extraction",
    },
  },
  mistral: {
    priority: "05",
    roleSummary: "Resilient EU failover tier with small-model 429 recovery",
    highlights: ["429 Backoff", "Pixtral Vision", "EU Hosted"],
    modelTags: {
      "open-mistral-7b": "Lightweight JSON",
      "mistral-medium-latest": "Nuanced Prose",
      "pixtral-12b-2409": "Screenshot OCR",
    },
  },
}

/**
 * Interactive 5-provider AI cascade workbench showcasing full model identifiers
 * without truncation, live failover simulation and zero-token Settings reuse.
 */
export default function AIModelsShowcase() {
  const [activeIndex, setActiveIndex] = useState(0)
  const activeProvider = AI_PROVIDERS[activeIndex] ?? AI_PROVIDERS[0]
  const details =
    PROVIDER_DETAILS[activeProvider.id] ?? PROVIDER_DETAILS.openrouter

  const handleSimulateFailover = () => {
    setActiveIndex((prev) => (prev + 1) % AI_PROVIDERS.length)
  }

  return (
    <section
      id="models"
      className="animate-on-scroll scroll-mt-20 bg-background px-6 py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="mb-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-orange">
              5-Provider AI Engine
            </p>
            <h2 className="text-3xl font-extrabold tracking-tight text-stone-900 md:text-4xl">
              Live models under the hood, zero-cost reuse when matched.
            </h2>
          </div>

          <Link
            href="/documentation?section=ai-personalization"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-700 transition-colors hover:text-orange"
          >
            Inspect AI architecture <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Unified Interactive Cascade Workbench */}
        <div className="overflow-hidden rounded-2xl border border-card-border bg-card shadow-[0_24px_64px_-32px_rgba(28,25,23,0.14)]">
          {/* Top Cascade Telemetry Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-card-border bg-background/75 px-5 py-3.5 sm:px-6">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange/12 px-2.5 py-1 font-bold text-orange">
                <GitBranch className="h-3 w-3" />
                Failover Order
              </span>
              <div className="hidden items-center gap-1.5 sm:flex">
                {AI_PROVIDERS.map((provider, idx) => {
                  const isCurrent = idx === activeIndex
                  const isBypassed = idx < activeIndex
                  return (
                    <div key={provider.id} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold transition-colors ${
                          isCurrent
                            ? "border-orange bg-orange text-stone-50!"
                            : isBypassed
                              ? "border-dashed border-stone-300 bg-background text-stone-400 line-through"
                              : "border-card-border bg-card text-stone-600 hover:border-stone-300 hover:text-stone-900"
                        }`}
                      >
                        <span>0{idx + 1}</span>
                        <span>{provider.name}</span>
                      </button>
                      {idx < AI_PROVIDERS.length - 1 && (
                        <ArrowRight className="h-3 w-3 text-stone-300" />
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSimulateFailover}
              className="inline-flex items-center gap-1.5 rounded-lg border border-card-border bg-card px-3 py-1.5 font-mono text-[11px] font-bold text-stone-700 shadow-2xs transition-colors hover:border-orange/50 hover:text-orange"
            >
              <RefreshCw className="h-3 w-3" />
              Simulate Rate-Limit Hop
            </button>
          </div>

          {/* Interactive Split View: Left Provider Stack + Right Full Model Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Selector Column (5 cols) */}
            <div className="divide-y divide-card-border border-b border-card-border lg:col-span-5 lg:border-r lg:border-b-0">
              {AI_PROVIDERS.map((provider, idx) => {
                const isActive = idx === activeIndex
                const spec = PROVIDER_DETAILS[provider.id]
                return (
                  <button
                    key={provider.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`group relative flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors sm:px-6 ${
                      isActive
                        ? "bg-orange/4.5"
                        : "bg-card hover:bg-background/70"
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 left-0 w-1 bg-orange"
                      />
                    )}

                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-background shadow-2xs transition-colors ${
                          isActive
                            ? "border-orange/45"
                            : "border-card-border group-hover:border-stone-300"
                        }`}
                      >
                        {provider.logo}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-bold text-stone-400">
                            {spec.priority}
                          </span>
                          <h3 className="truncate text-sm font-extrabold text-stone-900">
                            {provider.name}
                          </h3>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-stone-500">
                          {spec.roleSummary}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider ${
                        isActive
                          ? "bg-orange text-stone-50!"
                          : "border border-card-border bg-background text-stone-500"
                      }`}
                    >
                      {provider.badge}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Right Active Provider Detail Panel (7 cols — zero clipped slugs) */}
            <div className="flex flex-col justify-between gap-5 bg-background/55 p-6 sm:p-7 lg:col-span-7">
              <div className="space-y-5">
                {/* Active Provider Identity */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-dashed border-card-border pb-4">
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-card-border bg-card shadow-xs">
                      {activeProvider.logo}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-extrabold text-stone-900">
                          {activeProvider.name}
                        </h3>
                        <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2.5 py-0.5 font-mono text-[10px] font-bold text-success">
                          <CheckCircle2 className="h-3 w-3" />
                          {activeIndex === 0
                            ? "Active Primary"
                            : `Failover Hop #${activeIndex + 1}`}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-stone-600">
                        {activeProvider.note}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Unclipped Active Model Slugs */}
                <div>
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-stone-500">
                      Configured Model Pool ({activeProvider.models.length})
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-stone-400">
                      {activeIndex === 0
                        ? "Zero-Cost :free Sync"
                        : "Auto Quota Failover"}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {activeProvider.models.map((modelId) => (
                      <div
                        key={modelId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-card-border bg-card px-3.5 py-2.5 shadow-2xs"
                      >
                        <code className="break-all font-mono text-xs font-semibold text-stone-900">
                          {modelId}
                        </code>
                        <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-[10px] font-bold text-stone-600">
                          {details.modelTags[modelId] ?? "Active Route"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Guardrail Highlights + Next Hop Preview */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-card-border pt-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  {details.highlights.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-lg border border-card-border bg-card px-2.5 py-1 font-mono text-[10.5px] font-semibold text-stone-700"
                    >
                      <ShieldCheck className="h-3 w-3 text-orange" />
                      {tag}
                    </span>
                  ))}
                </div>

                <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold text-stone-500">
                  <Zap className="h-3 w-3 text-orange" />
                  Next fallback:{" "}
                  <strong className="text-stone-800">
                    {
                      AI_PROVIDERS[(activeIndex + 1) % AI_PROVIDERS.length]
                        .name
                    }
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Highlight Bar: Zero-Token Template Reuse + Live Debugger */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex items-start gap-3.5 rounded-2xl border border-card-border bg-card p-5 shadow-2xs">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange/12 text-orange">
              <Layers className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-bold text-stone-900">
                  Exact Role Matches Consume Zero AI Tokens
                </h4>
                <span className="rounded-full bg-success/12 px-2 py-0.5 font-mono text-[10px] font-bold text-success">
                  0ms · 0 Tokens
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                When an extracted role matches a saved Settings Role Template,
                OutReach AI populates your pre-approved copy and subject directly
                without spending LLM credits.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 rounded-2xl border border-card-border bg-card p-5 shadow-2xs">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Cpu className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-bold text-stone-900">
                  Built-In Engine Switcher &amp; Live Latency Debugger
                </h4>
                <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] font-bold text-stone-600">
                  5-Key Test
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                Choose any primary provider inside the workspace header, run
                diagnostics across keys via AI Models &amp; Debugger and fall back
                automatically if one API throttles.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
