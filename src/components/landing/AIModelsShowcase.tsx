"use client"

import type { ReactNode } from "react"
import { ArrowRight, Cpu, Layers } from "lucide-react"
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

/**
 * Displays the 5 integrated AI providers with custom vector logos,
 * exact active model IDs used across src/lib/ai/* and zero-token template reuse.
 */
export default function AIModelsShowcase() {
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

        {/* 5-Provider Card Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {AI_PROVIDERS.map((provider) => (
            <div
              key={provider.id}
              className="flex flex-col justify-between rounded-2xl border border-card-border bg-card p-5 shadow-xs transition-colors hover:border-stone-300"
            >
              <div>
                <div className="mb-4 flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-card-border bg-background shadow-2xs">
                    {provider.logo}
                  </span>
                  <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-stone-500">
                    {provider.badge}
                  </span>
                </div>

                <h3 className="mb-2 text-base font-extrabold text-stone-900">
                  {provider.name}
                </h3>

                <div className="mb-3 flex flex-wrap gap-1.5">
                  {provider.models.map((modelId) => (
                    <code
                      key={modelId}
                      className="max-w-full truncate rounded-md border border-card-border bg-background px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-stone-700"
                      title={modelId}
                    >
                      {modelId}
                    </code>
                  ))}
                </div>
              </div>

              <p className="border-t border-dashed border-card-border pt-3 text-xs leading-relaxed text-stone-500">
                {provider.note}
              </p>
            </div>
          ))}
        </div>

        {/* Bottom Highlight Bar: Zero-Token Template Reuse + Live Debugger */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex items-start gap-3.5 rounded-2xl border border-card-border bg-card/90 p-5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange/12 text-orange">
              <Layers className="h-4 w-4" />
            </span>
            <div>
              <h4 className="text-sm font-bold text-stone-900">
                Exact Role Matches Consume Zero AI Tokens
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                When an extracted role matches a saved Settings Role Template,
                OutReach AI populates your pre-approved copy and subject directly
                without spending LLM credits.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 rounded-2xl border border-card-border bg-card/90 p-5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Cpu className="h-4 w-4" />
            </span>
            <div>
              <h4 className="text-sm font-bold text-stone-900">
                Built-In Engine Switcher &amp; Live Latency Debugger
              </h4>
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
