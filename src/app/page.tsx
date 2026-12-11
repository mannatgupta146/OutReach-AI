"use client"

import Link from "next/link"
import {
  ArrowRight,
  ArrowUpRight,
  FileText,
  Mail,
  Send,
  Sparkles,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)
import SmoothScroller from "@/components/SmoothScroller"
import ParticleHero from "@/components/landing/ParticleHero"
import Preloader from "@/components/landing/Preloader"
import StudioDemo from "@/components/landing/StudioDemo"
import "@/lib/threeTimer"

const CRAFT_LEDGER: readonly {
  tag: string
  title: string
  detail: string
}[] = [
  {
    tag: "01 · LENGTH & VOICE",
    title: "Concise pitches under 150 words",
    detail:
      "Every generated draft follows a clean four-beat structure: hook, technical proof, flexible CTA and signature in plain ASCII English.",
  },
  {
    tag: "02 · PROMPT GUARDRAILS",
    title: "Zero semicolons, em dashes or canned fluff",
    detail:
      "Formatting rules live inside system instructions so the model composes crisp human prose naturally without post-hoc string replacement.",
  },
  {
    tag: "03 · MODEL RELIABILITY",
    title: "5-Provider cascade with seamless failover",
    detail:
      "Routes requests across OpenRouter, Gemini, Groq, Mistral and Cohere so rate limits on one key never stall your campaign.",
  },
  {
    tag: "04 · SENDING CONTROL",
    title: "Editable drafts and paced Gmail dispatch",
    detail:
      "Review every line, attach role-specific PDFs from Settings and send individual notes or paced batches straight from your inbox.",
  },
]

export default function LandingPage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const footerRef = useRef<HTMLElement>(null)
  const heroTlRef = useRef<gsap.core.Timeline | null>(null)
  const [isPreloaderDone, setIsPreloaderDone] = useState(false)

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
          { y: 0, opacity: 1, duration: 0.65, stagger: 0.06, ease: "power2.out" },
          0.05,
        )
        .fromTo(
          ".hero-stage",
          { y: 24, opacity: 0, scale: 0.985 },
          { y: 0, opacity: 1, scale: 1, duration: 0.75, ease: "power2.out" },
          0.16,
        )

      gsap.utils
        .toArray<HTMLElement>(".animate-on-scroll")
        .forEach((section) => {
          gsap.fromTo(
            section,
            { y: 40, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.8,
              ease: "power3.out",
              scrollTrigger: {
                trigger: section,
                start: "top 88%",
              },
            },
          )
        })

      if (footerRef.current) {
        gsap.fromTo(
          footerRef.current,
          { y: 36 },
          {
            y: 0,
            opacity: 1,
            ease: "power2.out",
            scrollTrigger: {
              trigger: footerRef.current,
              start: "top 95%",
              end: "top top",
              scrub: 1,
            },
          },
        )
      }
    }, containerRef)

    return () => {
      heroTlRef.current = null
      ctx.revert()
    }
  }, [])

  useEffect(() => {
    if (isPreloaderDone) {
      heroTlRef.current?.play()
    }
  }, [isPreloaderDone])

  return (
    <>
      <Preloader onComplete={() => setIsPreloaderDone(true)} />
      <SmoothScroller>
        <main ref={containerRef} className="relative z-10 w-full bg-background">
          {/* MINIMAL TOP NAVIGATION */}
          <nav className="hero-navbar pointer-events-none fixed top-0 left-0 z-50 w-full border-b border-card-border/75 bg-background/85 backdrop-blur-md opacity-0">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3.5">
              <Link href="/" className="pointer-events-auto flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange shadow-xs">
                  <Send className="h-4 w-4 text-white!" strokeWidth={2.4} />
                </span>
                <span className="text-[17px] font-black tracking-tight text-stone-900">
                  OUTREACH AI
                </span>
              </Link>

              <div className="pointer-events-auto hidden items-center gap-7 text-sm font-medium text-stone-600 md:flex">
                <a
                  href="#studio"
                  className="transition-colors hover:text-stone-900"
                >
                  Live Demo
                </a>
                <a
                  href="#flow"
                  className="transition-colors hover:text-stone-900"
                >
                  Pipeline
                </a>
                <a
                  href="#craft"
                  className="transition-colors hover:text-stone-900"
                >
                  Standards
                </a>
                <Link
                  href="/documentation"
                  className="transition-colors hover:text-stone-900"
                >
                  Docs
                </Link>
              </div>

              <div className="pointer-events-auto flex items-center gap-2.5">
                <Link
                  href="/contacts"
                  className="hidden rounded-lg border border-card-border bg-card px-3.5 py-1.5 text-xs font-semibold text-stone-700 transition-colors hover:border-stone-300 hover:text-stone-900 sm:inline-flex"
                >
                  Contacts
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-orange"
                >
                  Open App <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </nav>

          {/* CENTERED EDITORIAL HERO + INTERACTIVE STUDIO STAGE */}
          <section className="relative overflow-hidden pt-28 pb-20 lg:pt-32 lg:pb-24">
            {/* Soft dotted backdrop fading gently at perimeter */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-65"
              style={{
                backgroundImage: "radial-gradient(#e4dfd3 1px, transparent 1px)",
                backgroundSize: "24px 24px",
                maskImage:
                  "radial-gradient(ellipse 80% 70% at 50% 25%, rgba(0,0,0,0.9) 15%, transparent 100%)",
                WebkitMaskImage:
                  "radial-gradient(ellipse 80% 70% at 50% 25%, rgba(0,0,0,0.9) 15%, transparent 100%)",
              }}
            />

            <div className="relative z-10 mx-auto max-w-6xl px-6">
              {/* Centered Hero Headline */}
              <div className="hero-stagger mx-auto flex max-w-3xl flex-col items-center text-center">
                <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-card-border bg-card px-3.5 py-1 text-xs font-semibold text-stone-600 shadow-xs">
                  <span className="h-2 w-2 rounded-full bg-orange" />
                  <span>Direct Recruiter Outreach · Built for Job Seekers</span>
                </div>

                <h1 className="mb-5 text-5xl font-extrabold leading-[1.04] tracking-tight text-stone-900 sm:text-6xl lg:text-[66px]">
                  Cold emails that feel{" "}
                  <span className="font-serif font-normal italic text-orange">
                    personal,
                  </span>{" "}
                  sent at scale.
                </h1>

                <p className="mb-8 max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg">
                  Upload any hiring screenshot or PDF, paste raw job posts with
                  zero manual typing or add contacts manually. When a post lists
                  multiple openings, AI selects the best matching role for your
                  profile and drafts crisp emails sent straight from Gmail.
                </p>

                {/* Primary Launch Strip */}
                <div className="flex w-full max-w-md flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                  <Link
                    href="/dashboard"
                    className="group inline-flex items-center justify-center gap-2 rounded-xl bg-orange px-6 py-3.5 text-sm font-bold text-white! shadow-md shadow-orange/20 transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105"
                  >
                    Start your campaign
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  <a
                    href="#studio"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-card-border bg-card px-5 py-3.5 text-sm font-bold text-stone-700 shadow-xs transition-colors hover:border-stone-300 hover:text-stone-900"
                  >
                    Try interactive flow
                  </a>
                </div>
              </div>

              {/* INTERACTIVE OUTREACH STUDIO PREVIEW */}
              <StudioDemo />
            </div>
          </section>

          {/* CONCISE PIPELINE ARCHITECTURE STRIP */}
          <section
            id="flow"
            className="animate-on-scroll border-t border-card-border bg-secondary/50 px-6 py-20 lg:py-24"
          >
            <div className="mx-auto max-w-6xl">
              <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <p className="mb-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-orange">
                    End-to-End Flow
                  </p>
                  <h2 className="text-3xl font-extrabold tracking-tight text-stone-900 md:text-4xl">
                    Built to go from post to inbox without friction.
                  </h2>
                </div>
                <Link
                  href="/documentation"
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-700 transition-colors hover:text-orange"
                >
                  Explore full architecture <ArrowUpRight className="h-4 w-4" />
                </Link>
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
                    Extract contacts straight from hiring screenshots, PDFs or
                    raw posts with zero manual entry, or enter and edit leads
                    manually anytime.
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
                    Best Role Picked for Your Profile
                  </h3>
                  <p className="text-sm leading-relaxed text-stone-600">
                    When a job post lists multiple vacancies, AI compares every
                    role against your user description to pick the single best
                    fit cleanly.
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
                    Saved Resume &amp; Safe Dispatch
                  </h3>
                  <p className="text-sm leading-relaxed text-stone-600">
                    Attaches your saved resume, keeps drafts editable inline
                    under 150 words and tracks paced Gmail sends in Analytics.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* DARK CONTRAST ENGINEERING SPEC LEDGER */}
          <section
            id="craft"
            className="animate-on-scroll relative overflow-hidden bg-stone-900 px-6 py-24 text-white"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)",
                backgroundSize: "24px 24px",
              }}
            />

            <div className="relative z-10 mx-auto max-w-6xl">
              <div className="mb-12 max-w-2xl">
                <p className="mb-3 font-mono text-xs font-bold uppercase tracking-[0.18em] text-orange-soft">
                  Engineering Discipline
                </p>
                <h2 className="text-3xl font-extrabold tracking-tight text-white md:text-5xl">
                  Designed to respect the recruiter&apos;s inbox and your own.
                </h2>
              </div>

              <div className="divide-y divide-stone-800 border-y border-stone-800">
                {CRAFT_LEDGER.map((row) => (
                  <div
                    key={row.tag}
                    className="grid grid-cols-1 gap-3 py-6 md:grid-cols-12 md:items-center md:gap-8"
                  >
                    <span className="font-mono text-xs font-bold tracking-wider text-orange-soft md:col-span-3">
                      {row.tag}
                    </span>
                    <h3 className="text-lg font-bold text-white md:col-span-4">
                      {row.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-stone-300 md:col-span-5">
                      {row.detail}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
                <p className="font-mono text-xs uppercase tracking-[0.14em] text-stone-400">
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

          {/* PARTICLE TEXT FINALE & CLEAN FOOTER (Unobstructed "Find your next Opportunity") */}
          <section
            ref={footerRef}
            className="relative z-20 isolate flex h-svh min-h-140 w-full flex-col items-center justify-end overflow-hidden border-t border-card-border bg-background px-6 pb-8 shadow-[0_-20px_40px_-15px_rgba(0,0,0,0.04)]"
          >
            <div className="pointer-events-none absolute inset-0 z-0 opacity-100">
              <ParticleHero mode="text-only" />
            </div>

            <footer className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 border-t border-card-border/80 pt-5 font-mono text-xs uppercase tracking-[0.14em] text-stone-500 sm:flex-row">
              <span>OutReach AI · Workspace</span>
              <div className="flex flex-wrap items-center justify-center gap-6">
                <Link
                  href="/dashboard"
                  className="transition-colors hover:text-stone-900"
                >
                  Dashboard
                </Link>
                <Link
                  href="/contacts"
                  className="transition-colors hover:text-stone-900"
                >
                  Contacts
                </Link>
                <Link
                  href="/analytics"
                  className="transition-colors hover:text-stone-900"
                >
                  Analytics
                </Link>
                <Link
                  href="/settings"
                  className="transition-colors hover:text-stone-900"
                >
                  Settings
                </Link>
                <Link
                  href="/documentation"
                  className="transition-colors hover:text-orange"
                >
                  Docs
                </Link>
              </div>
            </footer>
          </section>
        </main>
      </SmoothScroller>
    </>
  )
}
