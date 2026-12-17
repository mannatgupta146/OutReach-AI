"use client"

import { useEffect, useRef } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { ArrowRight, FileSearch, MailCheck, SlidersHorizontal } from "lucide-react"

gsap.registerPlugin(ScrollTrigger)

interface FlowStage {
  step: string
  title: string
  subtitle: string
  details: readonly string[]
  Icon: typeof FileSearch
}

const FLOW_STAGES: readonly FlowStage[] = [
  {
    step: "01",
    title: "Capture from any format",
    subtitle: "Screenshots, PDFs, raw posts or manual entry",
    details: [
      "Extracts email, company & job title from flyers via Vision OCR",
      "Reads multi-role job posts in one pass with Combine toggle",
      "Checks domain MX records as you add or import contacts",
    ],
    Icon: FileSearch,
  },
  {
    step: "02",
    title: "Resolve role, name & route",
    subtitle: "Profile matching with zero-cost template reuse",
    details: [
      "Selects the single best-fit role when posts list several tracks",
      "Falls back safely to Hiring Team instead of guessing webmail prefixes",
      "Reuses exact Settings templates at $0 AI cost before calling models",
    ],
    Icon: SlidersHorizontal,
  },
  {
    step: "03",
    title: "Attach, pace & log sends",
    subtitle: "Role-specific PDFs over direct Gmail OAuth",
    details: [
      "Pairs the matching Backend, Frontend or default PDF automatically",
      "Spaces batch emails with a configurable delay & duplicate lock",
      "Records exact sent timestamps into Analytics charts & PDF exports",
    ],
    Icon: MailCheck,
  },
]

/**
 * Clean 3-column architectural flow (`01 -> 02 -> 03`) with replayable
 * staggered GSAP scroll reveal, hairline draw and subtle hover lift.
 */
export default function PipelineFlowShowcase() {
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return

    const ctx = gsap.context(() => {
      const cols = gsap.utils.toArray<HTMLElement>(".pf-step-col", el)
      const lines = gsap.utils.toArray<HTMLElement>(".pf-step-line", el)

      const offsets = [
        { x: -32, y: 28 },
        { x: 0, y: 38 },
        { x: 32, y: 28 },
      ]

      cols.forEach((col, i) => {
        const from = offsets[i] || { x: 0, y: 28 }
        gsap.fromTo(
          col,
          { x: from.x, y: from.y, opacity: 0.15 },
          {
            x: 0,
            y: 0,
            opacity: 1,
            ease: "power2.out",
            scrollTrigger: {
              trigger: el,
              start: "top 86%",
              end: "top 34%",
              scrub: 0.65,
              fastScrollEnd: true,
            },
          },
        )
      })

      gsap.fromTo(
        lines,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: "none",
          transformOrigin: "left center",
          scrollTrigger: {
            trigger: el,
            start: "top 84%",
            end: "top 36%",
            scrub: 0.65,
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
      className="scroll-mt-20 bg-background px-6 py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-10 max-w-2xl">
          <p className="mb-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-orange">
            End-to-End Flow
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-stone-900 md:text-4xl">
            From hiring post to sent email in three quiet steps.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-6">
          {FLOW_STAGES.map(({ step, title, subtitle, details, Icon }, idx) => (
            <div key={step} className="pf-step-col relative flex flex-col">
              {/* Top horizontal hairline connecting steps cleanly on desktop */}
              <div className="mb-5 flex items-center gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-card-border bg-card font-mono text-xs font-bold text-stone-900">
                  {step}
                </span>
                <div className="pf-step-line h-px flex-1 bg-card-border" />
                {idx < FLOW_STAGES.length - 1 ? (
                  <ArrowRight className="hidden h-3.5 w-3.5 shrink-0 text-stone-300 md:block" />
                ) : (
                  <span className="hidden h-2 w-2 rounded-full bg-orange md:block" />
                )}
              </div>

              <div className="flex flex-1 flex-col rounded-2xl border border-card-border bg-card p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-xs">
                <div className="mb-4 flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-card-border bg-background text-stone-800">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-base font-extrabold text-stone-900">
                      {title}
                    </h3>
                    <p className="text-xs text-stone-500">{subtitle}</p>
                  </div>
                </div>

                <ul className="mt-1 space-y-2.5 border-t border-dashed border-card-border pt-4 text-xs leading-relaxed text-stone-600">
                  {details.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange/75" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
