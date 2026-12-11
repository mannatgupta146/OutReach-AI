"use client"

import { useEffect, useState } from "react"

export type WordMatrixPhase = "countdown" | "flight" | "fading"

interface MatrixToken {
  text: string
  x: number
  y: number
  tier: "faint" | "mid" | "accent"
  desktopOnly?: boolean
}

const UNIQUE_OUTREACH_TOKENS: readonly MatrixToken[] = [
  // Top-left cluster
  { text: "OAUTH 2.0", x: 6, y: 10, tier: "accent" },
  { text: "PARSED", x: 17, y: 9, tier: "mid", desktopOnly: true },
  { text: "INBOX", x: 27, y: 13, tier: "faint", desktopOnly: true },
  { text: "CONTEXT", x: 8, y: 19, tier: "faint", desktopOnly: true },
  { text: "VERIFIED", x: 19, y: 21, tier: "accent" },
  { text: "RESUME PDF", x: 5, y: 28, tier: "mid" },
  { text: "ROLE MATCH", x: 18, y: 30, tier: "faint", desktopOnly: true },
  { text: "SYNCED", x: 27, y: 25, tier: "mid", desktopOnly: true },

  // Bottom-left cluster
  { text: "FOLLOW-UP", x: 6, y: 65, tier: "mid" },
  { text: "TAILORED", x: 18, y: 68, tier: "accent", desktopOnly: true },
  { text: "RECRUITER", x: 5, y: 75, tier: "faint", desktopOnly: true },
  { text: "SUBJECT LINE", x: 17, y: 78, tier: "mid" },
  { text: "CLEAN ASCII", x: 8, y: 86, tier: "faint" },
  { text: "WARM INTRO", x: 22, y: 88, tier: "faint", desktopOnly: true },

  // Top-center subtle band
  { text: "LLM CASCADE", x: 37, y: 10, tier: "mid" },
  { text: "STRICT JSON", x: 51, y: 9, tier: "faint", desktopOnly: true },
  { text: "FOUNDER", x: 62, y: 12, tier: "faint" },
  { text: "OPENROUTER", x: 40, y: 18, tier: "faint", desktopOnly: true },
  { text: "COHERE", x: 54, y: 17, tier: "mid" },
  { text: "GROQ", x: 64, y: 21, tier: "faint", desktopOnly: true },

  // Top/mid-right cluster
  { text: "GEMINI", x: 74, y: 10, tier: "faint" },
  { text: "MISTRAL", x: 85, y: 12, tier: "mid", desktopOnly: true },
  { text: "DISPATCHED", x: 72, y: 19, tier: "accent" },
  { text: "TARGET ROLE", x: 83, y: 21, tier: "faint", desktopOnly: true },
  { text: "OCR SCAN", x: 75, y: 29, tier: "mid" },
  { text: "AUTO-HEALED", x: 85, y: 32, tier: "faint", desktopOnly: true },
  { text: "EXACT FIT", x: 72, y: 37, tier: "faint", desktopOnly: true },
  { text: "QUEUE", x: 84, y: 39, tier: "mid" },

  // Bottom-right cluster
  { text: "LIVE", x: 74, y: 64, tier: "accent" },
  { text: "TEMPLATE", x: 83, y: 67, tier: "faint", desktopOnly: true },
  { text: "BIO HOOK", x: 71, y: 74, tier: "mid" },
  { text: "SMTP", x: 84, y: 76, tier: "faint", desktopOnly: true },
  { text: "BATCH SEND", x: 74, y: 83, tier: "mid" },
  { text: "DELIVERED", x: 85, y: 88, tier: "accent", desktopOnly: true },

  // Bottom-center whisper band
  { text: "PERSONALIZED", x: 36, y: 78, tier: "faint" },
  { text: "SIGNATURE", x: 50, y: 81, tier: "mid", desktopOnly: true },
  { text: "VELOCITY", x: 61, y: 77, tier: "faint" },
  { text: "MONGODB", x: 42, y: 88, tier: "faint", desktopOnly: true },
  { text: "ANALYTICS", x: 56, y: 89, tier: "faint" },
] as const

// Order all 39 tokens strictly left-to-right so each emerges one-by-one after the 3-2-1 countdown
// across the full 0s -> 4.5s journey until plane impact
const FLIGHT_TOKEN_ORDER = new Map<string, number>(
  UNIQUE_OUTREACH_TOKENS.slice()
    .sort((a, b) => a.x - b.x || a.y - b.y)
    .map((t, index) => [t.text, index]),
)
const TOTAL_FLIGHT_TOKENS = FLIGHT_TOKEN_ORDER.size

const CROSSHAIR_MARKERS: readonly { x: number; y: number }[] = [
  { x: 13, y: 14 },
  { x: 32, y: 19 },
  { x: 47, y: 13 },
  { x: 68, y: 16 },
  { x: 89, y: 25 },
  { x: 12, y: 70 },
  { x: 30, y: 82 },
  { x: 67, y: 70 },
  { x: 80, y: 79 },
]

interface WordMatrixBgProps {
  phase: WordMatrixPhase
}

const ENTER_EASE = "cubic-bezier(0.16, 1, 0.3, 1)"
const EXIT_EASE = "cubic-bezier(0.4, 0, 0.2, 1)"
const MAX_CENTER_DISTANCE = 62

/**
 * Ambient telemetry word-matrix canvas for the preloader featuring subtle dot-matrix
 * clusters and 39 non-repeating OutReach AI pipeline keywords synced to preloader phases:
 * - countdown: stays clean/hidden so only the 3-2-1 readiness badge is shown
 * - flight: tokens emerge strictly one by one back-to-front across 0s-4.5s as camera pans right
 * - fading: tokens dissolve radially outward from center as the home screen reveals
 */
export default function WordMatrixBg({ phase }: WordMatrixBgProps) {
  const [hasMounted, setHasMounted] = useState(false)

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setHasMounted(true)
    })
    return () => window.cancelAnimationFrame(id)
  }, [])

  const isFading = phase === "fading"
  const isFlight = phase === "flight"

  return (
    <div
      aria-hidden="true"
      className="word-matrix-bg pointer-events-none select-none absolute inset-0 z-0 overflow-hidden"
    >
      {/* Pan-capable backdrop layer (108vw wide so GSAP camera pan shifts smoothly without edge gaps) */}
      <div className="word-matrix-parallax absolute inset-y-0 left-0 w-[108vw]">
        <div
          className="absolute inset-0"
          style={{
            opacity: !hasMounted || (!isFlight && !isFading) ? 0 : isFading ? 0 : 1,
            transform: !hasMounted
              ? "scale(1.02)"
              : isFading
                ? "scale(1.035)"
                : "scale(1)",
            transitionProperty: "opacity, transform",
            transitionDuration: isFading ? "1050ms, 1150ms" : "900ms, 1200ms",
            transitionDelay: isFading ? "180ms" : "0ms",
            transitionTimingFunction: isFading ? EXIT_EASE : ENTER_EASE,
          }}
        >
          {/* Subtle dotted matrix texture with radial center & edge softening */}
          <div
            className="absolute inset-0"
            style={{
              opacity: !hasMounted ? 0 : isFlight ? 0.52 : 0,
              backgroundImage: "radial-gradient(#d6d3d1 1px, transparent 1px)",
              backgroundSize: "24px 24px",
              maskImage:
                "radial-gradient(ellipse 80% 75% at 50% 50%, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0.85) 55%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 80% 75% at 50% 50%, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0.85) 55%, transparent 100%)",
              transition: `opacity ${isFading ? "950ms" : "1400ms"} ${isFading ? EXIT_EASE : ENTER_EASE}`,
            }}
          />

          {/* Fine crosshair coordinate markers */}
          {CROSSHAIR_MARKERS.map((pt, i) => {
            const markerVisible = hasMounted && isFlight && !isFading
            const distFromCenter = Math.hypot(pt.x - 50, pt.y - 50)
            const exitDelayMs = Math.round(
              Math.min(1, distFromCenter / MAX_CENTER_DISTANCE) * 380,
            )
            const enterDelayMs = 240 + i * 410

            return (
              <span
                key={`pt-${i}`}
                className="absolute font-mono text-[10px] text-stone-400/40 -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${pt.x}%`,
                  top: `${pt.y}%`,
                  opacity: markerVisible ? 1 : 0,
                  transform: markerVisible
                    ? "translate(-50%, -50%) scale(1)"
                    : isFading
                      ? "translate(-50%, -50%) scale(0.75)"
                      : "translate(-50%, -50%) scale(0.45)",
                  filter: markerVisible ? "blur(0px)" : "blur(2px)",
                  transitionProperty: "opacity, transform, filter",
                  transitionDuration: isFading ? "700ms" : "850ms",
                  transitionDelay: `${isFading ? exitDelayMs : enterDelayMs}ms`,
                  transitionTimingFunction: isFading ? EXIT_EASE : ENTER_EASE,
                }}
              >
                +
              </span>
            )
          })}

          {/* Non-repeating domain telemetry tokens revealed strictly one by one after countdown */}
          {UNIQUE_OUTREACH_TOKENS.map((item) => {
            const flightOrder = FLIGHT_TOKEN_ORDER.get(item.text) ?? 0
            const isVisible = hasMounted && isFlight && !isFading

            const tierClass =
              item.tier === "accent"
                ? "text-orange/55 font-semibold"
                : item.tier === "mid"
                  ? "text-stone-500/50 font-medium"
                  : "text-stone-400/40 font-normal"

            // Radial drift outward on exit so inner words melt away before outer perimeter words
            const dx = item.x - 50
            const dy = item.y - 50
            const distFromCenter = Math.hypot(dx, dy)
            const safeDist = distFromCenter || 1
            const driftX = Math.round((dx / safeDist) * 10)
            const driftY = Math.round((dy / safeDist) * 10 - 4)
            const exitDelayMs = Math.round(
              Math.min(1, distFromCenter / MAX_CENTER_DISTANCE) * 420,
            )

            // Spread all 39 tokens evenly from 120ms to 3650ms (~93ms apart, duration 800ms -> settled by 4.45s right at impact)
            const enterDelayMs =
              120 +
              Math.round(
                (flightOrder / Math.max(1, TOTAL_FLIGHT_TOKENS - 1)) * 3530,
              )

            const hiddenTransform = isFading
              ? `translate3d(${driftX}px, ${driftY}px, 0) scale(0.9)`
              : "scale(0.54)"

            return (
              <span
                key={item.text}
                className={`absolute font-mono text-[9.5px] sm:text-[10.5px] tracking-[0.16em] uppercase whitespace-nowrap ${tierClass} ${
                  item.desktopOnly ? "hidden md:inline-block" : "inline-block"
                }`}
                style={{
                  left: `${item.x}%`,
                  top: `${item.y}%`,
                  transformOrigin: "center center",
                  opacity: isVisible ? 1 : 0,
                  transform: isVisible ? "scale(1)" : hiddenTransform,
                  filter: isVisible
                    ? "blur(0px)"
                    : isFading
                      ? "blur(4px)"
                      : "blur(1.5px)",
                  transitionProperty: "opacity, transform, filter",
                  transitionDuration: isFading ? "850ms" : "800ms",
                  transitionDelay: `${isFading ? exitDelayMs : enterDelayMs}ms`,
                  transitionTimingFunction: isFading ? EXIT_EASE : ENTER_EASE,
                }}
              >
                {item.text}
              </span>
            )
          })}
        </div>
      </div>
    </div>
  )
}
