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
import StandardsShowcase from "@/components/landing/StandardsShowcase"
import StudioDemo from "@/components/landing/StudioDemo"
import WalkthroughVideo from "@/components/landing/WalkthroughVideo"

const NAV_SECTIONS = [
  { id: "studio", label: "Simulator" },
  { id: "models", label: "Models" },
  { id: "flow", label: "Pipeline" },
  { id: "analytics", label: "Analytics" },
  { id: "craft", label: "Standards" },
] as const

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
  const navProgressRef = useRef<HTMLSpanElement>(null)
  const [activeNav, setActiveNav] = useState<string>("studio")
  const [isNavCompact, setIsNavCompact] = useState(false)
  const lenis = useLenis()

  const scrollToSection = useCallback(
    (sectionId: string) => {
      const target = document.getElementById(sectionId)
      if (!target) return
      setActiveNav(sectionId)
      if (lenis) {
        lenis.scrollTo(target, { offset: -84, duration: 1.05 })
        return
      }
      const top =
        target.getBoundingClientRect().top + window.scrollY - 84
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

      // Keep top navbar tucked above fullscreen video until scrolling into framed mode
      const navEl = document.querySelector<HTMLElement>(".hero-navbar")
      const studioEl = document.getElementById("studio")
      const setNavVisible = (visible: boolean, immediate = false) => {
        if (!navEl) return
        gsap.to(navEl, {
          y: visible ? 0 : -28,
          scale: visible ? 1 : 0.96,
          opacity: visible ? 1 : 0,
          pointerEvents: visible ? "auto" : "none",
          duration: immediate ? 0 : visible ? 0.38 : 0.24,
          ease: visible ? "power3.out" : "power2.in",
          overwrite: "auto",
        })
      }

      if (navEl) {
        gsap.set(navEl, {
          y: -28,
          scale: 0.96,
          opacity: 0,
          pointerEvents: "none",
        })
      }

      // Track active section pill + compact floating state + page scroll progress bar
      ScrollTrigger.create({
        trigger: containerRef.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          if (navProgressRef.current) {
            navProgressRef.current.style.transform = `scaleX(${self.progress.toFixed(4)})`
          }
          setIsNavCompact(window.scrollY > window.innerHeight * 0.95)
        },
      })

      NAV_SECTIONS.forEach(({ id }) => {
        const sec = document.getElementById(id)
        if (!sec) return
        ScrollTrigger.create({
          trigger: sec,
          start: "top 48%",
          end: "bottom 48%",
          onEnter: () => setActiveNav(id),
          onEnterBack: () => setActiveNav(id),
        })
      })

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
    if (!isPreloaderDone) return
    heroTlRef.current?.play()
    lenis?.resize()
    ScrollTrigger.refresh()
  }, [lenis, isPreloaderDone])

  return (
    <main ref={containerRef} className="relative z-10 w-full bg-background">
      {/* FLOATING CAPSULE NAVIGATION (Hidden Over First-Screen Video, Morphs & Tracks Section On Scroll) */}
      <nav className="hero-navbar pointer-events-none fixed top-0 left-0 z-50 w-full px-4 pt-3 opacity-0 sm:px-6">
        <div
          className={`relative mx-auto flex items-center justify-between gap-4 overflow-hidden border border-card-border/85 bg-background/90 backdrop-blur-md transition-all duration-300 ${
            isNavCompact
              ? "max-w-4xl rounded-2xl px-4 py-2.5 shadow-[0_14px_38px_-18px_rgba(28,25,23,0.18)]"
              : "max-w-6xl rounded-2xl px-5 py-3 shadow-[0_10px_30px_-20px_rgba(28,25,23,0.12)]"
          }`}
        >
          <Link href="/" className="pointer-events-auto flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange shadow-xs">
              <Send className="h-4 w-4 text-white!" strokeWidth={2.4} />
            </span>
            <span className="text-[15px] font-black tracking-tight text-stone-900">
              OUTREACH <span className="text-orange">AI</span>
            </span>
          </Link>

          <div className="pointer-events-auto hidden items-center gap-6 text-xs font-semibold text-stone-500 md:flex">
            {NAV_SECTIONS.map(({ id, label }) => {
              const isCurrent = activeNav === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => scrollToSection(id)}
                  className={`relative py-1 transition-colors duration-200 cursor-pointer ${
                    isCurrent
                      ? "font-bold text-stone-900"
                      : "hover:text-stone-900"
                  }`}
                >
                  {label}
                  <span
                    aria-hidden="true"
                    className={`absolute right-0 -bottom-0.5 left-0 h-0.5 rounded-full bg-orange transition-transform duration-200 origin-center ${
                      isCurrent ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                </button>
              )
            })}
          </div>

          <div className="pointer-events-auto flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange px-4 py-2 text-xs font-bold uppercase tracking-wider text-white! shadow-xs transition-all hover:brightness-105"
            >
              Open App <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Subtle Bottom Reading Progress Indicator */}
          <span
            ref={navProgressRef}
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 h-0.5 w-full origin-left scale-x-0 bg-orange/80"
          />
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

      {/* INTERACTIVE 2x2 OUTREACH STANDARDS GRID */}
      <StandardsShowcase />

      {/* EDITORIAL ARCHITECTURAL WORDMARK FOOTER */}
      <FooterWordmark />
    </main>
  )
}
