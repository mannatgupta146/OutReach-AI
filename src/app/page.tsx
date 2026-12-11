"use client"

import Link from "next/link"
import {
  ArrowDownRight,
  ArrowRight,
  FileText,
  Mail,
  Send,
  Sparkles,
} from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { useLenis } from "lenis/react"

gsap.registerPlugin(ScrollTrigger)
import SmoothScroller from "@/components/SmoothScroller"
import AIModelsShowcase from "@/components/landing/AIModelsShowcase"
import AnalyticsShowcase from "@/components/landing/AnalyticsShowcase"
import FooterWordmark from "@/components/landing/FooterWordmark"
import Preloader from "@/components/landing/Preloader"
import StudioDemo from "@/components/landing/StudioDemo"
import WalkthroughVideo from "@/components/landing/WalkthroughVideo"

const CRAFT_LEDGER: readonly {
  tag: string
  title: string
  detail: string
}[] = [
  {
    tag: "01 · LENGTH & VOICE",
    title: "Concise pitches under 150 words",
    detail:
      "Generated drafts follow a direct hook, proof, flexible assessment CTA and signature in plain ASCII English with natural salutations instead of robotic Hiring Team greetings.",
  },
  {
    tag: "02 · CLEAN EXTRACTION",
    title: "Prompt guardrails and identity checks",
    detail:
      "System instructions ban semicolons and em dashes without post-hoc rewrites, while extraction ignores bare skill bullets and never guesses names from free webmail handles.",
  },
  {
    tag: "03 · MODEL RELIABILITY",
    title: "5-Provider cascade with live free sync",
    detail:
      "Routes across OpenRouter (auto-syncing active zero-cost :free models with 404 eviction and minimal reasoning), Cohere, Groq, Gemini and Mistral.",
  },
  {
    tag: "04 · SENDING & TRACKING",
    title: "Zero-cost templates and paced Gmail",
    detail:
      "Exact role matches reuse saved Settings templates without AI calls, attach role-specific PDFs, enforce idempotency locks and chart delivery velocity in Analytics.",
  },
]

export default function LandingPage() {
  const [isPreloaderDone, setIsPreloaderDone] = useState(false)

  return (
    <>
      <Preloader onComplete={() => setIsPreloaderDone(true)} />
      <SmoothScroller>
        <LandingCanvas isPreloaderDone={isPreloaderDone} />
      </SmoothScroller>
    </>
  )
}

function LandingCanvas({ isPreloaderDone }: { isPreloaderDone: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const heroTlRef = useRef<gsap.core.Timeline | null>(null)
  const videoRunwayRef = useRef<HTMLDivElement>(null)
  const videoExpandRef = useRef<HTMLDivElement>(null)
  const lenis = useLenis()

  const scrollToSection = useCallback(
    (sectionId: string) => {
      const target = document.getElementById(sectionId)
      if (!target) return
      if (lenis) {
        lenis.scrollTo(target, { offset: -72, duration: 1.05 })
        return
      }
      const top =
        target.getBoundingClientRect().top + window.scrollY - 72
      window.scrollTo({ top, behavior: "smooth" })
    },
    [lenis],
  )

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Hold hero entrance paused until Preloader begins lifting
      const tl = gsap.timeline({
        defaults: { ease: "power3.out" },
        paused: true,
      })
      heroTlRef.current = tl

      tl.fromTo(
        ".hero-navbar",
        { y: -12, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.55,
          onComplete: () => {
            const nav = document.querySelector(".hero-navbar")
            if (nav) nav.classList.remove("pointer-events-none")
          },
        },
        0,
      )
        .fromTo(
          ".hero-stagger > *",
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6, stagger: 0.06, ease: "power2.out" },
          0.04,
        )
        .fromTo(
          ".hero-spec-panel",
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.7, ease: "power2.out" },
          0.12,
        )

      if (videoRunwayRef.current && videoExpandRef.current) {
        const expandEl = videoExpandRef.current
        const applyVideoSpread = (progress: number) => {
          // Smooth curve: 0 -> 1 over first 34%, hold fullscreen 34%..66%, return 1 -> 0 by 100%
          let t = 1
          if (progress < 0.34) {
            const k = progress / 0.34
            t = 1 - Math.pow(1 - k, 3)
          } else if (progress > 0.66) {
            const k = (progress - 0.66) / 0.34
            t = 1 - (k * k * (3 - 2 * k))
          }
          const vw = window.innerWidth
          const baseMax = Math.min(896, vw - 32)
          // Full-page width takeover across viewport (stage max-h keeps player controls in view)
          const fullMax = Math.max(baseMax, vw - 24)
          expandEl.style.maxWidth = `${Math.round(baseMax + (fullMax - baseMax) * t)}px`
        }

        applyVideoSpread(0)
        ScrollTrigger.create({
          trigger: videoRunwayRef.current,
          start: "top 32%",
          end: "bottom 92%",
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => applyVideoSpread(self.progress),
        })
      }

      gsap.utils
        .toArray<HTMLElement>(".animate-on-scroll")
        .forEach((section) => {
          gsap.fromTo(
            section,
            { y: 36, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.75,
              ease: "power3.out",
              scrollTrigger: {
                trigger: section,
                start: "top 88%",
              },
            },
          )
        })
    }, containerRef)

    return () => {
      heroTlRef.current = null
      ctx.revert()
    }
  }, [])

  useEffect(() => {
    if (isPreloaderDone) {
      heroTlRef.current?.play()
      ScrollTrigger.refresh()
    }
  }, [isPreloaderDone])

  return (
    <main ref={containerRef} className="relative z-10 w-full bg-background">
      {/* MINIMAL TOP NAVIGATION */}
      <nav className="hero-navbar pointer-events-none fixed top-0 left-0 z-50 w-full border-b border-card-border/75 bg-background/90 backdrop-blur-md opacity-0">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <Link href="/" className="pointer-events-auto flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange shadow-xs">
              <Send className="h-4 w-4 text-white!" strokeWidth={2.4} />
            </span>
            <span className="text-[16px] font-black tracking-tight text-stone-900">
              OUTREACH <span className="text-orange">AI</span>
            </span>
          </Link>

          <div className="pointer-events-auto hidden items-center gap-1 rounded-full border border-card-border bg-card/85 p-1 text-xs font-semibold text-stone-600 md:flex">
            <button
              type="button"
              onClick={() => scrollToSection("studio")}
              className="rounded-full px-3 py-1.5 transition-colors hover:bg-secondary hover:text-stone-900"
            >
              Simulator
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("models")}
              className="rounded-full px-3 py-1.5 transition-colors hover:bg-secondary hover:text-stone-900"
            >
              Models
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("flow")}
              className="rounded-full px-3 py-1.5 transition-colors hover:bg-secondary hover:text-stone-900"
            >
              Pipeline
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("analytics")}
              className="rounded-full px-3 py-1.5 transition-colors hover:bg-secondary hover:text-stone-900"
            >
              Analytics
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("craft")}
              className="rounded-full px-3 py-1.5 transition-colors hover:bg-secondary hover:text-stone-900"
            >
              Standards
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange px-4 py-2 text-xs font-bold uppercase tracking-wider text-white! shadow-xs transition-all hover:brightness-105"
            >
              Open App <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </nav>

      {/* ARCHITECTURAL EDITORIAL HERO (overflow-x-clip keeps position:sticky intact) */}
      <section className="relative overflow-x-clip pt-28 pb-10 lg:pt-36 lg:pb-14">
        {/* Soft warm radial dot grid fading smoothly at perimeter */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage: "radial-gradient(#e4dfd3 1px, transparent 1px)",
            backgroundSize: "24px 24px",
            maskImage:
              "radial-gradient(ellipse 85% 75% at 50% 35%, rgba(0,0,0,0.9) 20%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 85% 75% at 50% 35%, rgba(0,0,0,0.9) 20%, transparent 100%)",
          }}
        />

        <div className="relative z-10 mx-auto max-w-6xl px-6">
          {/* Clean Centered Editorial Headline + Launch CTAs */}
          <div className="hero-stagger mx-auto mb-10 max-w-3xl text-center">
            <p className="mb-3 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-orange">
              OutReach AI · Gmail &amp; MongoDB
            </p>

            <h1 className="mb-4 text-4xl font-black leading-[1.03] tracking-[-0.035em] text-stone-900 sm:text-5xl lg:text-[58px]">
              From job post to{" "}
              <span className="text-orange">recruiter inbox.</span>
            </h1>

            <p className="mx-auto mb-7 max-w-xl text-base leading-relaxed text-stone-600 sm:text-[17px]">
              Extract leads from screenshots, PDFs or raw posts, match your best
              role and send tailored emails straight from Gmail.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/dashboard"
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-orange px-6 text-sm font-bold text-white! shadow-md shadow-orange/20 transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <button
                type="button"
                onClick={() => scrollToSection("studio")}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-card-border bg-card px-5 text-sm font-bold text-stone-700 shadow-xs transition-colors hover:border-stone-300 hover:text-stone-900"
              >
                Live Simulator
                <ArrowDownRight className="h-4 w-4 text-orange" />
              </button>
            </div>
          </div>
        </div>

        {/* Full-Page Scroll-Expand Runway: Expands to fill viewport on scroll, then returns to normal size */}
        <div ref={videoRunwayRef} className="relative z-20 h-[170vh] w-full">
          <div className="sticky top-16 flex w-full justify-center px-3 pt-4 sm:px-6">
            <div
              ref={videoExpandRef}
              className="mx-auto w-full will-change-[max-width]"
              style={{ maxWidth: "896px" }}
            >
              <WalkthroughVideo autoStart={isPreloaderDone} />
            </div>
          </div>
        </div>
      </section>

      {/* DEDICATED INTERACTIVE WORKFLOW SIMULATOR SECTION */}
      <section
        id="studio"
        className="animate-on-scroll scroll-mt-20 bg-background px-6 pt-16 pb-16 lg:pt-20 lg:pb-20"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div>
              <p className="mb-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-orange">
                Interactive Simulator
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight text-stone-900 md:text-3xl">
                Test role matching and drafting before opening the app.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => scrollToSection("flow")}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-700 transition-colors hover:text-orange"
            >
              See end-to-end flow <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <StudioDemo />
        </div>
      </section>

      {/* 5-PROVIDER AI ENGINE + ACTIVE MODELS & LOGOS */}
      <AIModelsShowcase />

      {/* CONCISE PIPELINE ARCHITECTURE STRIP */}
      <section
        id="flow"
        className="animate-on-scroll scroll-mt-20 bg-background px-6 py-16 lg:py-20"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="mb-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-orange">
                End-to-End Flow
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight text-stone-900 md:text-4xl">
                Built to go from post to inbox without friction.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => scrollToSection("craft")}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-700 transition-colors hover:text-orange"
            >
              See standards <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-card-border bg-card p-6 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <FileText className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs text-stone-400">
                  CAPTURE
                </span>
              </div>
              <h3 className="mb-2 text-lg font-bold text-stone-900">
                Screenshots, PDFs, Raw Posts or Manual
              </h3>
              <p className="text-sm leading-relaxed text-stone-600">
                Upload PDFs or job screenshots for OCR, paste raw posts with an
                interactive Combine toggle or add contacts manually with instant
                domain MX validation.
              </p>
            </div>

            <div className="rounded-2xl border border-card-border bg-card p-6 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-orange/12 text-orange">
                  <Sparkles className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs text-stone-400">
                  ROLE MATCH
                </span>
              </div>
              <h3 className="mb-2 text-lg font-bold text-stone-900">
                Role &amp; Recruiter Resolution
              </h3>
              <p className="text-sm leading-relaxed text-stone-600">
                Picks the single best role for your profile on multi-role posts,
                preserves explicit job titles and falls back cleanly to Hiring
                Team when a contact name is uncertain.
              </p>
            </div>

            <div className="rounded-2xl border border-card-border bg-card p-6 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-success/10 text-success">
                  <Mail className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs text-stone-400">
                  DELIVER
                </span>
              </div>
              <h3 className="mb-2 text-lg font-bold text-stone-900">
                Templates, Paced Send &amp; Analytics
              </h3>
              <p className="text-sm leading-relaxed text-stone-600">
                Reuses matching Settings templates at zero AI cost, attaches
                role-specific PDFs, sends paced Gmail batches safely and tracks
                velocity in Analytics.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CAMPAIGN ANALYTICS VELOCITY, ROLE MIX & PDF REPORTS */}
      <AnalyticsShowcase />

      {/* LIGHT-CONSISTENT ENGINEERING SPEC LEDGER */}
      <section
        id="craft"
        className="animate-on-scroll scroll-mt-20 relative overflow-hidden bg-background px-6 pt-16 pb-8 text-stone-900"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-55"
          style={{
            backgroundImage: "radial-gradient(#e4dfd3 1px, transparent 1px)",
            backgroundSize: "24px 24px",
            maskImage:
              "radial-gradient(ellipse 85% 75% at 50% 50%, rgba(0,0,0,0.8) 20%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 85% 75% at 50% 50%, rgba(0,0,0,0.8) 20%, transparent 100%)",
          }}
        />

        <div className="relative z-10 mx-auto max-w-6xl">
          <div className="mb-12 max-w-2xl">
            <p className="mb-3 font-mono text-xs font-bold uppercase tracking-[0.18em] text-orange">
              Engineering Discipline
            </p>
            <h2 className="text-3xl font-extrabold tracking-tight text-stone-900 md:text-5xl">
              Designed to respect the recruiter&apos;s inbox and your own.
            </h2>
          </div>

          <div className="divide-y divide-card-border rounded-2xl border border-card-border bg-card px-6 shadow-xs sm:px-8">
            {CRAFT_LEDGER.map((row) => (
              <div
                key={row.tag}
                className="grid grid-cols-1 gap-3 py-6 md:grid-cols-12 md:items-center md:gap-8"
              >
                <span className="font-mono text-xs font-bold tracking-wider text-orange md:col-span-3">
                  {row.tag}
                </span>
                <h3 className="text-lg font-bold text-stone-900 md:col-span-4">
                  {row.title}
                </h3>
                <p className="text-sm leading-relaxed text-stone-600 md:col-span-5">
                  {row.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-stone-500">
              Own your MongoDB, LLM provider keys &amp; Gmail OAuth
            </p>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-orange px-5 py-3 text-sm font-bold text-white! transition-all hover:brightness-105"
            >
              Open Workspace <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* EDITORIAL ARCHITECTURAL WORDMARK FOOTER */}
      <FooterWordmark />
    </main>
  )
}
