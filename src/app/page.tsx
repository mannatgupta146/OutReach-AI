"use client"

import Link from "next/link"
import { ArrowRight, Send } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { useLenis } from "lenis/react"

gsap.registerPlugin(ScrollTrigger)
import SmoothScroller from "@/components/SmoothScroller"
import AIModelsShowcase from "@/components/landing/AIModelsShowcase"
import AnalyticsShowcase from "@/components/landing/AnalyticsShowcase"
import FooterWordmark from "@/components/landing/FooterWordmark"
import PipelineFlowShowcase from "@/components/landing/PipelineFlowShowcase"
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
  const videoSectionRef = useRef<HTMLElement>(null)
  const videoFrameRef = useRef<HTMLDivElement>(null)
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
    if (!lenis) return
    const syncScroll = () => ScrollTrigger.update()
    lenis.on("scroll", syncScroll)
    return () => {
      lenis.off("scroll", syncScroll)
    }
  }, [lenis])

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Hold fullscreen video panel entrance paused until Preloader lifts
      const tl = gsap.timeline({
        defaults: { ease: "power3.out" },
        paused: true,
      })
      heroTlRef.current = tl

      tl.fromTo(
        ".hero-spec-panel",
        { y: 18, scale: 0.985, opacity: 0 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          duration: 0.65,
          ease: "power3.out",
        },
        0.04,
      )

      let removeTicker: (() => void) | null = null

      // Keep top navbar tucked above fullscreen video until scrolling into short framed mode
      const navEl = document.querySelector<HTMLElement>(".hero-navbar")
      const studioEl = document.getElementById("studio")
      const setNavVisible = (visible: boolean, immediate = false) => {
        if (!navEl) return
        gsap.to(navEl, {
          yPercent: visible ? 0 : -110,
          opacity: visible ? 1 : 0,
          pointerEvents: visible ? "auto" : "none",
          duration: immediate ? 0 : visible ? 0.35 : 0.24,
          ease: visible ? "power3.out" : "power2.in",
          overwrite: "auto",
        })
      }

      if (navEl) {
        gsap.set(navEl, {
          yPercent: -110,
          opacity: 0,
          pointerEvents: "none",
        })
      }

      if (videoSectionRef.current && videoFrameRef.current) {
        const sectionEl = videoSectionRef.current
        const frameEl = videoFrameRef.current
        let targetT = 0
        let currentT = 0
        let navShown = false

        const applyFrame = (t: number) => {
          const vw = window.innerWidth
          if (vw < 768) {
            frameEl.style.transform = "none"
            frameEl.style.borderRadius = "0px"
            frameEl.style.borderColor = "transparent"
            frameEl.style.boxShadow = "none"
            return
          }

          // Smooth shrink from 100vw x 100dvh fullscreen (t=0) into framed editorial card (t=1)
          const eased = 1 - Math.pow(1 - t, 2.2)
          const scale = 1 - 0.16 * eased
          const shiftY = 26 * eased
          frameEl.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`
          frameEl.style.borderRadius = `${(20 * eased).toFixed(1)}px`
          frameEl.style.borderColor = `rgba(234, 230, 219, ${eased.toFixed(2)})`
          frameEl.style.boxShadow =
            eased > 0.02
              ? `0 28px 75px -30px rgba(28, 25, 23, ${(0.22 * eased).toFixed(2)})`
              : "none"
        }

        applyFrame(0)

        const tickerFn = (_time: number, deltaTime: number) => {
          const dtRatio = Math.min(3, Math.max(0.2, deltaTime / 16.667))
          const alpha = 1 - Math.pow(1 - 0.24, dtRatio)
          if (Math.abs(targetT - currentT) > 0.001) {
            currentT += (targetT - currentT) * alpha
            applyFrame(currentT)
          } else if (currentT !== targetT) {
            currentT = targetT
            applyFrame(currentT)
          }
        }

        gsap.ticker.add(tickerFn)
        removeTicker = () => gsap.ticker.remove(tickerFn)

        ScrollTrigger.create({
          trigger: sectionEl,
          start: "top top",
          end: () =>
            `+=${Math.max(120, sectionEl.offsetHeight - window.innerHeight)}`,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            targetT = Math.min(1, self.progress / 0.46)
            const show =
              window.innerWidth < 768
                ? (studioEl?.getBoundingClientRect().top ?? 999) <
                  window.innerHeight * 0.86
                : self.progress > 0.14 || window.scrollY > window.innerHeight * 0.18
            if (show !== navShown) {
              navShown = show
              setNavVisible(show)
            }
          },
          onLeave: () => {
            targetT = 1
            if (!navShown) {
              navShown = true
              setNavVisible(true)
            }
          },
          onLeaveBack: () => {
            targetT = 0
            if (navShown) {
              navShown = false
              setNavVisible(false)
            }
          },
          onRefresh: (self) => {
            const p = Math.min(1, self.progress / 0.46)
            targetT = p
            currentT = p
            applyFrame(currentT)
            const show =
              window.scrollY > window.innerHeight * 0.18 || self.progress > 0.14
            navShown = show
            setNavVisible(show, true)
          },
        })
      } else if (navEl && studioEl) {
        ScrollTrigger.create({
          trigger: studioEl,
          start: "top 86%",
          onEnter: () => setNavVisible(true),
          onLeaveBack: () => setNavVisible(false),
        })
      }

      gsap.utils
        .toArray<HTMLElement>(".animate-on-scroll")
        .forEach((section) => {
          gsap.fromTo(
            section,
            { y: 18, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.45,
              ease: "power2.out",
              scrollTrigger: {
                trigger: section,
                start: "top 96%",
                fastScrollEnd: true,
              },
            },
          )
        })

      return () => {
        removeTicker?.()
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
      ScrollTrigger.refresh()
    }
  }, [isPreloaderDone])

  return (
    <main ref={containerRef} className="relative z-10 w-full bg-background">
      {/* MINIMAL TOP NAVIGATION (Hidden Over First-Screen Video, Slides In On Scroll) */}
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

      {/* FIRST SCREEN: EDGE-TO-EDGE FULLSCREEN VIDEO THAT SHRINKS INTO FRAMED CARD ON SCROLL */}
      <section
        ref={videoSectionRef}
        className="relative w-full overflow-x-clip bg-background md:h-[185vh]"
      >
        <div className="relative flex w-full items-center justify-center md:sticky md:top-0 md:h-dvh md:overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-50"
            style={{
              backgroundImage: "radial-gradient(#e4dfd3 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />
          <div
            ref={videoFrameRef}
            className="relative z-10 flex w-full flex-col overflow-hidden border border-transparent bg-card will-change-transform md:h-full"
          >
            <WalkthroughVideo
              autoStart={isPreloaderDone}
              fillViewport
              onExplore={() => scrollToSection("studio")}
            />
          </div>
        </div>
      </section>

      {/* DEDICATED INTERACTIVE WORKFLOW SIMULATOR SECTION */}
      <section
        id="studio"
        className="animate-on-scroll scroll-mt-20 bg-background px-6 pt-14 pb-16 lg:pt-18 lg:pb-20"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-8">
            <p className="mb-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-orange">
              Interactive Simulator
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight text-stone-900 md:text-3xl">
              Test role matching and drafting before opening the app.
            </h2>
          </div>

          <StudioDemo />
        </div>
      </section>

      {/* 5-PROVIDER AI ENGINE + ACTIVE MODELS & LOGOS */}
      <AIModelsShowcase />

      {/* ANIMATED 3-STAGE PIPELINE FLOW */}
      <PipelineFlowShowcase />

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
