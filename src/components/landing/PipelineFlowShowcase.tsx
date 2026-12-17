"use client"

import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import {
  Check,
  FileText,
  Image as ImageIcon,
  Keyboard,
  Mail,
  Send,
  ShieldCheck,
  Target,
  Upload,
} from "lucide-react"

gsap.registerPlugin(ScrollTrigger)

const PIPELINE_KEYFRAMES = `
@keyframes pfDashStream {
  0% { stroke-dashoffset: 32; }
  100% { stroke-dashoffset: 0; }
}
.pf-dash-stream {
  stroke-dasharray: 5 5;
  animation: pfDashStream 1.1s linear infinite;
}
`

/**
 * Animated 3-stage pipeline showcase (`Capture -> Role Match -> Deliver`)
 * pairing ScrollTrigger directional card entrance with live signal connectors
 * and interactive micro-previews per stage.
 */
export default function PipelineFlowShowcase() {
  const sectionRef = useRef<HTMLElement>(null)
  const card0Ref = useRef<HTMLElement>(null)
  const card1Ref = useRef<HTMLElement>(null)
  const card2Ref = useRef<HTMLElement>(null)
  const [activeStage, setActiveStage] = useState(0)
  const [isHovering, setIsHovering] = useState(false)
  const [intakeStep, setIntakeStep] = useState(0)

  useEffect(() => {
    if (isHovering) return
    const timer = window.setInterval(() => {
      setActiveStage((prev) => (prev + 1) % 3)
      setIntakeStep((prev) => (prev + 1) % 3)
    }, 2400)
    return () => window.clearInterval(timer)
  }, [isHovering])

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (
        !sectionRef.current ||
        !card0Ref.current ||
        !card1Ref.current ||
        !card2Ref.current
      ) {
        return
      }

      gsap.fromTo(
        card0Ref.current,
        { x: -36, y: 24, opacity: 0.25 },
        {
          x: 0,
          y: 0,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 92%",
            end: "top 46%",
            scrub: 0.6,
            fastScrollEnd: true,
          },
        },
      )

      gsap.fromTo(
        card1Ref.current,
        { y: 36, opacity: 0.25 },
        {
          y: 0,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 92%",
            end: "top 46%",
            scrub: 0.6,
            fastScrollEnd: true,
          },
        },
      )

      gsap.fromTo(
        card2Ref.current,
        { x: 36, y: 24, opacity: 0.25 },
        {
          x: 0,
          y: 0,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 92%",
            end: "top 46%",
            scrub: 0.6,
            fastScrollEnd: true,
          },
        },
      )
    }, sectionRef)

    return () => ctx.revert()
  }, [])

  return (
    <section
      ref={sectionRef}
      id="flow"
      className="scroll-mt-20 overflow-x-clip bg-background px-6 py-16 lg:py-20"
    >
      <style>{PIPELINE_KEYFRAMES}</style>

      <div className="mx-auto max-w-6xl">
        <div className="mb-8 max-w-2xl">
          <p className="mb-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-orange">
            End-to-End Flow
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-stone-900 md:text-4xl">
            Built to go from post to inbox without friction.
          </h2>
        </div>

        {/* Connected Animated Signal Track (Desktop) */}
        <div className="mb-5 hidden items-center justify-between px-12 md:flex">
          {["01 CAPTURE", "02 ROLE MATCH", "03 DELIVER"].map((step, idx) => {
            const isActive = activeStage === idx
            return (
              <div
                key={step}
                className="flex flex-1 items-center last:flex-none"
              >
                <button
                  type="button"
                  onMouseEnter={() => {
                    setIsHovering(true)
                    setActiveStage(idx)
                  }}
                  onMouseLeave={() => setIsHovering(false)}
                  onClick={() => setActiveStage(idx)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[10.5px] font-bold transition-all duration-300 ${
                    isActive
                      ? "border-orange bg-orange text-stone-50! shadow-xs"
                      : "border-card-border bg-card text-stone-500 hover:border-stone-300 hover:text-stone-900"
                  }`}
                >
                  <span>{step}</span>
                </button>

                {idx < 2 && (
                  <svg
                    viewBox="0 0 180 12"
                    className="mx-3 h-3 flex-1"
                    fill="none"
                    aria-hidden="true"
                  >
                    <line
                      x1="0"
                      y1="6"
                      x2="180"
                      y2="6"
                      stroke={activeStage >= idx ? "#f97316" : "#d6d3d1"}
                      strokeWidth="1.75"
                      className={activeStage === idx ? "pf-dash-stream" : ""}
                    />
                  </svg>
                )}
              </div>
            )
          })}
        </div>

        {/* 3 Choreographed Pipeline Stage Cards */}
        <div
          className="grid grid-cols-1 gap-5 md:grid-cols-3"
          onMouseLeave={() => setIsHovering(false)}
        >
          {/* STAGE 01: CAPTURE */}
          <article
            ref={card0Ref}
            onMouseEnter={() => {
              setIsHovering(true)
              setActiveStage(0)
            }}
            className={`group flex flex-col justify-between rounded-2xl border bg-card p-6 transition-all duration-300 will-change-transform ${
              activeStage === 0
                ? "border-orange/55 shadow-[0_18px_45px_-28px_rgba(249,115,22,0.3)] ring-1 ring-orange/15"
                : "border-card-border shadow-xs hover:border-stone-300"
            }`}
          >
            <div>
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div>
                    <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      Capture
                    </span>
                    <h3 className="text-base font-extrabold text-stone-900">
                      Screenshots, PDFs or Posts
                    </h3>
                  </div>
                </div>
                <span
                  className={`font-mono text-2xl font-black leading-none tracking-tighter transition-colors ${
                    activeStage === 0 ? "text-orange/40" : "text-stone-200"
                  }`}
                >
                  01
                </span>
              </div>

              {/* Animated Mini Input Stack */}
              <div className="mb-4 space-y-1.5 rounded-xl border border-card-border bg-background p-3">
                {[
                  {
                    label: "Image / PDF",
                    status: "Vision OCR",
                    Icon: ImageIcon,
                  },
                  {
                    label: "Raw Job Post",
                    status: "Combine On",
                    Icon: Upload,
                  },
                  {
                    label: "Manual Lead",
                    status: "MX Validated",
                    Icon: Keyboard,
                  },
                ].map(({ label, status, Icon }, idx) => {
                  const focused = activeStage === 0 && intakeStep === idx
                  return (
                    <div
                      key={label}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 font-mono text-[10.5px] transition-all duration-300 ${
                        focused
                          ? "border-orange/50 bg-card text-stone-900 shadow-2xs"
                          : "border-transparent bg-card/50 text-stone-500"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Icon
                          className={`h-3 w-3 ${
                            focused ? "text-orange" : "text-stone-400"
                          }`}
                        />
                        {label}
                      </span>
                      <span
                        className={`text-[9.5px] font-bold ${
                          focused ? "text-orange" : "text-stone-400"
                        }`}
                      >
                        {status}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>

            <p className="border-t border-dashed border-card-border pt-3 text-xs leading-relaxed text-stone-600">
              Upload PDFs or screenshots for OCR, paste raw posts with Combine or
              add leads with instant domain MX validation.
            </p>
          </article>

          {/* STAGE 02: ROLE MATCH */}
          <article
            ref={card1Ref}
            onMouseEnter={() => {
              setIsHovering(true)
              setActiveStage(1)
            }}
            className={`group flex flex-col justify-between rounded-2xl border bg-card p-6 transition-all duration-300 will-change-transform ${
              activeStage === 1
                ? "border-orange/55 shadow-[0_18px_45px_-28px_rgba(249,115,22,0.3)] ring-1 ring-orange/15"
                : "border-card-border shadow-xs hover:border-stone-300"
            }`}
          >
            <div>
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-orange/12 text-orange">
                    <Target className="h-5 w-5" />
                  </span>
                  <div>
                    <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      Role Match
                    </span>
                    <h3 className="text-base font-extrabold text-stone-900">
                      Role &amp; Recruiter Guard
                    </h3>
                  </div>
                </div>
                <span
                  className={`font-mono text-2xl font-black leading-none tracking-tighter transition-colors ${
                    activeStage === 1 ? "text-orange/40" : "text-stone-200"
                  }`}
                >
                  02
                </span>
              </div>

              {/* Animated Mini Resolution Card */}
              <div className="mb-4 space-y-2 rounded-xl border border-card-border bg-background p-3">
                <div
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-2 font-mono text-[10.5px] transition-all duration-300 ${
                    activeStage === 1
                      ? "border-success/45 bg-card shadow-2xs"
                      : "border-card-border bg-card/70"
                  }`}
                >
                  <span className="font-bold text-stone-800">
                    Multi-Role Post
                  </span>
                  <span className="inline-flex items-center gap-1 rounded bg-success/12 px-1.5 py-0.5 text-[9.5px] font-bold text-success">
                    <Check className="h-2.5 w-2.5" /> Best Fit Picked
                  </span>
                </div>

                <div
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-2 font-mono text-[10.5px] transition-all duration-300 ${
                    activeStage === 1
                      ? "border-orange/45 bg-card shadow-2xs"
                      : "border-card-border bg-card/70"
                  }`}
                >
                  <span className="font-bold text-stone-800">
                    Uncertain Name
                  </span>
                  <span className="rounded bg-orange/12 px-1.5 py-0.5 text-[9.5px] font-bold text-orange">
                    -&gt; Hiring Team
                  </span>
                </div>
              </div>
            </div>

            <p className="border-t border-dashed border-card-border pt-3 text-xs leading-relaxed text-stone-600">
              Picks the best matching role for your profile on multi-role posts
              and falls back safely to Hiring Team when a contact is uncertain.
            </p>
          </article>

          {/* STAGE 03: DELIVER */}
          <article
            ref={card2Ref}
            onMouseEnter={() => {
              setIsHovering(true)
              setActiveStage(2)
            }}
            className={`group flex flex-col justify-between rounded-2xl border bg-card p-6 transition-all duration-300 will-change-transform ${
              activeStage === 2
                ? "border-orange/55 shadow-[0_18px_45px_-28px_rgba(249,115,22,0.3)] ring-1 ring-orange/15"
                : "border-card-border shadow-xs hover:border-stone-300"
            }`}
          >
            <div>
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-success/10 text-success">
                    <Mail className="h-5 w-5" />
                  </span>
                  <div>
                    <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      Deliver
                    </span>
                    <h3 className="text-base font-extrabold text-stone-900">
                      Templates, Gmail &amp; Logs
                    </h3>
                  </div>
                </div>
                <span
                  className={`font-mono text-2xl font-black leading-none tracking-tighter transition-colors ${
                    activeStage === 2 ? "text-orange/40" : "text-stone-200"
                  }`}
                >
                  03
                </span>
              </div>

              {/* Animated Mini Delivery Strip */}
              <div className="mb-4 space-y-2 rounded-xl border border-card-border bg-background p-3">
                <div className="flex items-center justify-between rounded-lg border border-card-border bg-card px-2.5 py-2 font-mono text-[10.5px]">
                  <span className="font-bold text-stone-800">Role PDF</span>
                  <span className="rounded bg-success/12 px-1.5 py-0.5 text-[9.5px] font-bold text-success">
                    Auto-Attached
                  </span>
                </div>

                <div
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-2 font-mono text-[10.5px] transition-all duration-300 ${
                    activeStage === 2
                      ? "border-orange/55 bg-orange/8 text-stone-900"
                      : "border-card-border bg-card text-stone-600"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <ShieldCheck className="h-3 w-3 text-success" />
                    5s Batch Pace
                  </span>
                  <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-orange">
                    <Send className="h-2.5 w-2.5" /> Gmail + Analytics
                  </span>
                </div>
              </div>
            </div>

            <p className="border-t border-dashed border-card-border pt-3 text-xs leading-relaxed text-stone-600">
              Reuses matching Settings templates at zero AI cost, attaches
              role-specific PDFs, paces Gmail dispatch and logs Analytics.
            </p>
          </article>
        </div>
      </div>
    </section>
  )
}
