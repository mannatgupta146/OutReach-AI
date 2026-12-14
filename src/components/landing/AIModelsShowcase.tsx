"use client"

import { useEffect, useRef, type ReactNode } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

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

const ENGINE_MECHANICS: readonly {
  index: string
  kicker: string
  title: string
  detail: string
}[] = [
  {
    index: "A",
    kicker: "Zero-Token Cache",
    title: "Exact role matches skip the LLM completely",
    detail:
      "When a parsed job title matches one of your saved Settings Role Templates, subject, copy and Role PDF populate locally at zero cost.",
  },
  {
    index: "B",
    kicker: "Catalog Safety",
    title: "15-minute live :free sync with 404 eviction",
    detail:
      "Refreshes active zero-cost OpenRouter endpoints automatically without ever stripping :free suffixes into paid usage.",
  },
  {
    index: "C",
    kicker: "Workspace Control",
    title: "One-click primary engine switcher in header",
    detail:
      "Set OpenRouter, Gemini, Groq, Cohere or Mistral as your primary writer directly inside the app navbar at any time.",
  },
  {
    index: "D",
    kicker: "Live Diagnostics",
    title: "Real-time 5-key latency & JSON probe",
    detail:
      "Run live checks inside AI Models & Debugger to inspect HTTP status, active model resolution and response latency across keys.",
  },
]

/**
 * Scroll-choreographed dual-track editorial card showcase for OutReach AI's
 * 5-provider cascade and zero-cost routing guarantees.
 * Top track glides right-to-left and bottom track glides left-to-right on scroll.
 */
export default function AIModelsShowcase() {
  const sectionRef = useRef<HTMLElement>(null)
  const providerViewportRef = useRef<HTMLDivElement>(null)
  const providerTrackRef = useRef<HTMLDivElement>(null)
  const mechanicsViewportRef = useRef<HTMLDivElement>(null)
  const mechanicsTrackRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (
        !sectionRef.current ||
        !providerViewportRef.current ||
        !providerTrackRef.current ||
        !mechanicsViewportRef.current ||
        !mechanicsTrackRef.current
      ) {
        return
      }

      const sectionEl = sectionRef.current
      const pViewport = providerViewportRef.current
      const pTrack = providerTrackRef.current
      const mViewport = mechanicsViewportRef.current
      const mTrack = mechanicsTrackRef.current

      const getProviderTravel = () =>
        Math.max(80, pTrack.scrollWidth - (pViewport.clientWidth - 48))
      const getMechanicsTravel = () =>
        Math.max(80, mTrack.scrollWidth - (mViewport.clientWidth - 48))

      gsap.fromTo(
        pTrack,
        { x: 32 },
        {
          x: () => -getProviderTravel(),
          ease: "none",
          scrollTrigger: {
            trigger: sectionEl,
            start: "top 88%",
            end: "bottom 18%",
            scrub: 0.7,
            invalidateOnRefresh: true,
          },
        },
      )

      gsap.fromTo(
        mTrack,
        { x: () => -getMechanicsTravel() },
        {
          x: 24,
          ease: "none",
          scrollTrigger: {
            trigger: sectionEl,
            start: "top 88%",
            end: "bottom 18%",
            scrub: 0.7,
            invalidateOnRefresh: true,
          },
        },
      )
    }, sectionRef)

    return () => ctx.revert()
  }, [])

  return (
    <section
      ref={sectionRef}
      id="models"
      className="scroll-mt-20 overflow-x-clip bg-background py-14 lg:py-20"
    >
      <div className="mx-auto mb-9 max-w-6xl px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="mb-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-orange">
              5-Provider AI Engine
            </p>
            <h2 className="text-3xl font-extrabold tracking-tight text-stone-900 md:text-4xl">
              Live models under the hood, zero-cost reuse when matched.
            </h2>
          </div>

          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Scroll to glide cascade tracks
          </p>
        </div>
      </div>

      {/* Track 1: 5 Provider Index Plates (glides right-to-left on downward scroll) */}
      <div
        ref={providerViewportRef}
        className="mx-auto max-w-7xl overflow-hidden px-6"
        style={{
          maskImage:
            "linear-gradient(to right, transparent 0%, black 4%, black 96%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent 0%, black 4%, black 96%, transparent 100%)",
        }}
      >
        <div
          ref={providerTrackRef}
          className="flex w-max gap-5 will-change-transform"
        >
          {AI_PROVIDERS.map((provider, idx) => (
            <article
              key={provider.id}
              className="group flex w-80 shrink-0 flex-col justify-between rounded-2xl border border-card-border bg-card p-6 shadow-[0_18px_45px_-30px_rgba(28,25,23,0.16)] transition-colors duration-300 hover:border-stone-300 sm:w-84"
            >
              <div>
                <div className="mb-5 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-card-border bg-background">
                      {provider.logo}
                    </span>
                    <div>
                      <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-orange">
                        {provider.badge}
                      </span>
                      <h3 className="text-base font-extrabold tracking-tight text-stone-900">
                        {provider.name}
                      </h3>
                    </div>
                  </div>

                  <span className="font-mono text-2xl font-black leading-none tracking-tighter text-stone-200 transition-colors group-hover:text-orange/35">
                    0{idx + 1}
                  </span>
                </div>

                <div className="mb-5 space-y-1.5">
                  {provider.models.map((modelId) => (
                    <code
                      key={modelId}
                      className="block w-full rounded-lg border border-card-border bg-background px-3 py-1.5 font-mono text-[11px] font-semibold text-stone-800"
                    >
                      {modelId}
                    </code>
                  ))}
                </div>
              </div>

              <p className="border-t border-dashed border-card-border pt-3.5 text-xs leading-relaxed text-stone-600">
                {provider.note}
              </p>
            </article>
          ))}
        </div>
      </div>

      {/* Track 2: 4 Engine Mechanics Plates (glides left-to-right on downward scroll) */}
      <div
        ref={mechanicsViewportRef}
        className="mx-auto mt-5 max-w-7xl overflow-hidden px-6"
        style={{
          maskImage:
            "linear-gradient(to right, transparent 0%, black 4%, black 96%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent 0%, black 4%, black 96%, transparent 100%)",
        }}
      >
        <div
          ref={mechanicsTrackRef}
          className="flex w-max gap-5 will-change-transform"
        >
          {ENGINE_MECHANICS.map((item) => (
            <article
              key={item.index}
              className="flex w-80 shrink-0 flex-col justify-between gap-3 rounded-2xl border border-card-border bg-card/85 p-5 shadow-2xs sm:w-96"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-stone-500">
                  {item.kicker}
                </span>
                <span className="font-mono text-xs font-black text-orange">
                  /{item.index}
                </span>
              </div>

              <h4 className="text-sm font-extrabold leading-snug text-stone-900">
                {item.title}
              </h4>

              <p className="text-xs leading-relaxed text-stone-600">
                {item.detail}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
