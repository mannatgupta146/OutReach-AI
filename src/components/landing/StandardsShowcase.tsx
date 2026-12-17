"use client"

import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { ArrowRight, Check, X } from "lucide-react"
import Link from "next/link"

gsap.registerPlugin(ScrollTrigger)

interface StandardRule {
  num: string
  tag: string
  title: string
  avoid: string
  enforce: string
  summary: string
}

const STANDARD_RULES: readonly StandardRule[] = [
  {
    num: "01",
    tag: "SHORT & HUMAN",
    title: "Gets read in under 30 seconds",
    avoid: "Long walls of text or stiff templates",
    enforce: "Tight hook, proof & easy readability",
    summary:
      "Recruiters scan fast. Every email stays under 150 words with crisp everyday phrasing and clear next steps.",
  },
  {
    num: "02",
    tag: "PERSONAL GREETING",
    title: "Never opens like a mass blast",
    avoid: "\"Hi Hiring Team,\" or guessing odd names",
    enforce: "Real name when verified or warm \"Hi there,\"",
    summary:
      "Uses the contact's first name only when clearly stated in the post or email domain so every opener feels personal.",
  },
  {
    num: "03",
    tag: "EASY NEXT STEPS",
    title: "Never pushes a rushed call",
    avoid: "Rigid \"15-min call\" asks or assuming a test",
    enforce: "Ready to move forward with any next steps",
    summary:
      "Lets hiring teams reply cleanly with whichever stage comes first, from a quick intro chat to an interview or task.",
  },
  {
    num: "04",
    tag: "SAFE & NATURAL",
    title: "Adapts cleanly to every job lead",
    avoid: "Awkward \"at your company\" phrasing on gigs",
    enforce: "Natural team tone + duplicate send guard",
    summary:
      "Adjusts smoothly for startups, founders or freelance posts while preventing accidental repeat sends through Gmail.",
  },
]

/**
 * Interactive 2x2 OutReach Standards section presenting avoid/enforce contrast strips
 * with directional scroll entrance above the architectural footer wordmark.
 */
export default function StandardsShowcase() {
  const sectionRef = useRef<HTMLElement>(null)
  const topRowRef = useRef<HTMLDivElement>(null)
  const botRowRef = useRef<HTMLDivElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (!sectionRef.current || !topRowRef.current || !botRowRef.current) {
        return
      }

      gsap.fromTo(
        topRowRef.current,
        { x: -48, opacity: 0.25 },
        {
          x: 0,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: topRowRef.current,
            start: "top 94%",
            end: "top 52%",
            scrub: 0.6,
            fastScrollEnd: true,
          },
        },
      )

      gsap.fromTo(
        botRowRef.current,
        { x: 48, opacity: 0.25 },
        {
          x: 0,
          opacity: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: botRowRef.current,
            start: "top 95%",
            end: "top 54%",
            scrub: 0.6,
            fastScrollEnd: true,
          },
        },
      )
    }, sectionRef)

    return () => ctx.revert()
  }, [])

  const renderCard = (rule: StandardRule, idx: number) => {
    const isActive = idx === activeIndex
    return (
      <article
        key={rule.num}
        onMouseEnter={() => setActiveIndex(idx)}
        className={`group flex flex-col justify-between rounded-2xl border bg-card p-6 transition-all duration-300 ${
          isActive
            ? "border-orange/50 shadow-[0_18px_45px_-28px_rgba(249,115,22,0.22)]"
            : "border-card-border shadow-xs hover:border-stone-300"
        }`}
      >
        <div>
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-orange">
                {rule.tag}
              </span>
              <h3 className="mt-1 text-base font-extrabold tracking-tight text-stone-900 sm:text-lg">
                {rule.title}
              </h3>
            </div>
            <span
              className={`font-mono text-2xl font-black leading-none tracking-tighter transition-colors ${
                isActive ? "text-orange/40" : "text-stone-200"
              }`}
            >
              {rule.num}
            </span>
          </div>

          {/* Contrast Strip: Avoid vs Enforce */}
          <div className="mb-4 space-y-1.5 rounded-xl border border-card-border bg-background p-3 font-mono text-[11px]">
            <div className="flex items-center gap-2 text-stone-400">
              <X className="h-3.5 w-3.5 shrink-0 text-stone-400" />
              <span className="truncate line-through">{rule.avoid}</span>
            </div>
            <div
              className={`flex items-center gap-2 font-semibold transition-colors ${
                isActive ? "text-stone-900" : "text-stone-700"
              }`}
            >
              <Check className="h-3.5 w-3.5 shrink-0 text-success" />
              <span className="truncate">{rule.enforce}</span>
            </div>
          </div>
        </div>

        <p className="border-t border-dashed border-card-border pt-3 text-xs leading-relaxed text-stone-600">
          {rule.summary}
        </p>
      </article>
    )
  }

  return (
    <section
      ref={sectionRef}
      id="craft"
      className="scroll-mt-20 relative overflow-x-clip bg-background px-6 pt-16 pb-8 text-stone-900"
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
        <div className="mb-10 max-w-2xl">
          <p className="mb-2.5 font-mono text-xs font-bold uppercase tracking-[0.18em] text-orange">
            Why It Works
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-stone-900 md:text-5xl">
            Designed to respect the recruiter&apos;s inbox.
          </h2>
        </div>

        <div
          ref={topRowRef}
          className="grid grid-cols-1 gap-4 md:grid-cols-2 will-change-transform"
        >
          {STANDARD_RULES.slice(0, 2).map((rule, i) => renderCard(rule, i))}
        </div>

        <div
          ref={botRowRef}
          className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 will-change-transform"
        >
          {STANDARD_RULES.slice(2).map((rule, i) => renderCard(rule, i + 2))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-stone-500">
            Own your MongoDB, LLM provider keys &amp; Gmail OAuth
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl bg-orange px-5 py-3 text-sm font-bold text-stone-50! transition-all hover:brightness-105"
          >
            Open Workspace <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}
