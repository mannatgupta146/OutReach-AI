"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { Inter } from "next/font/google"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

const interDisplay = Inter({
  subsets: ["latin"],
  weight: ["900"],
})

const CONTOUR_WAVES: readonly string[] = [
  "M 110 260 C 380 244, 610 140, 940 154 C 1140 164, 1265 116, 1375 64",
  "M 125 272 C 395 256, 625 154, 952 168 C 1150 178, 1275 128, 1386 76",
  "M 140 284 C 410 268, 640 168, 964 182 C 1160 192, 1285 140, 1397 88",
  "M 95 248 C 365 232, 595 126, 928 140 C 1130 150, 1255 104, 1364 52",
]

const VERTICAL_GUIDES: readonly number[] = [
  72, 240, 424, 616, 808, 996, 1184, 1368,
]

const HORIZONTAL_GUIDES: readonly number[] = [56, 118, 182, 234]

const FLIGHT_PATH = "M 920 212 C 1075 188, 1225 118, 1390 26"

/**
 * Cohesive architectural OutReach AI footer wordmark featuring Inter Black
 * typography, radial dot canvas, drifting airflow contours and an animated
 * paper plane that flies onto its hover spot centered above "I" on scroll.
 */
export default function FooterWordmark() {
  const containerRef = useRef<HTMLDivElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const maskPathRef = useRef<SVGPathElement>(null)
  const planeRef = useRef<SVGGElement>(null)

  useEffect(() => {
    const el = containerRef.current
    const pathEl = pathRef.current
    const maskPathEl = maskPathRef.current
    const planeEl = planeRef.current
    if (!el || !pathEl || !maskPathEl || !planeEl) return

    const totalLen = pathEl.getTotalLength()
    const progress = { t: 0 }

    const positionPlaneAt = (t: number) => {
      const clamped = Math.max(0, Math.min(1, t))
      const dist = clamped * totalLen
      const pt = pathEl.getPointAtLength(dist)
      const ptPrev = pathEl.getPointAtLength(Math.max(0, dist - 2))
      const ptNext = pathEl.getPointAtLength(Math.min(totalLen, dist + 2))
      const angleDeg =
        (Math.atan2(ptNext.y - ptPrev.y, ptNext.x - ptPrev.x) * 180) / Math.PI
      planeEl.setAttribute(
        "transform",
        `translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`,
      )
      maskPathEl.style.strokeDashoffset = `${(1 - clamped).toFixed(4)}`
    }

    positionPlaneAt(0)

    const ctx = gsap.context(() => {
      gsap.to(progress, {
        t: 1,
        ease: "none",
        onUpdate: () => positionPlaneAt(progress.t),
        scrollTrigger: {
          trigger: el,
          start: "top 86%",
          end: "bottom bottom",
          scrub: 0.45,
          fastScrollEnd: true,
        },
      })
    }, containerRef)

    return () => ctx.revert()
  }, [])

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden bg-background pt-6"
    >
      <style>{`
        @keyframes footerPlaneHover {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-9px) rotate(-2deg); }
        }
        @keyframes footerWaveDrift {
          0% { stroke-dashoffset: 0; }
          100% { stroke-dashoffset: -260; }
        }
        @keyframes footerTrailStream {
          0% { stroke-dashoffset: 0; }
          100% { stroke-dashoffset: -30; }
        }
        .footer-plane-hover {
          transform-box: fill-box;
          transform-origin: center;
          animation: footerPlaneHover 2.8s ease-in-out infinite;
          animation-delay: 1.5s;
        }
        .footer-trail-stream {
          animation: footerTrailStream 1.4s linear infinite;
        }
        .footer-wave-drift {
          stroke-dasharray: 220 40;
          animation: footerWaveDrift 14s linear infinite;
        }
      `}</style>

      {/* Radial Soft Warm Dot Backdrop matching Hero & Craft sections cleanly */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage: "radial-gradient(#e4dfd3 1px, transparent 1px)",
          backgroundSize: "24px 24px",
          maskImage:
            "radial-gradient(ellipse 82% 72% at 50% 48%, rgba(0,0,0,0.85) 15%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 82% 72% at 50% 48%, rgba(0,0,0,0.85) 15%, transparent 100%)",
        }}
      />

      {/* Editorial Wordmark + Animated Trajectory Above Footer Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none relative z-10 mx-auto w-full max-w-6xl px-6"
      >
        <svg
          viewBox="0 0 1440 296"
          className="block h-auto w-full overflow-visible"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <path ref={pathRef} id="footerFlightPath" d={FLIGHT_PATH} />

            <mask id="footer-trail-mask">
              <path
                ref={maskPathRef}
                d={FLIGHT_PATH}
                pathLength="1"
                fill="none"
                stroke="white"
                strokeWidth="12"
                strokeDasharray="1"
                strokeDashoffset="1"
              />
            </mask>

            <linearGradient
              id="footer-word-stone"
              x1="0%"
              y1="0%"
              x2="0%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#1c1917" stopOpacity="0.92" />
              <stop offset="72%" stopColor="#292524" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#44403c" stopOpacity="0.45" />
            </linearGradient>

            <linearGradient
              id="footer-word-orange"
              x1="0%"
              y1="0%"
              x2="0%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#f97316" stopOpacity="0.98" />
              <stop offset="75%" stopColor="#fb923c" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#fdba74" stopOpacity="0.58" />
            </linearGradient>

            <radialGradient
              id="footer-guide-vignette"
              cx="50%"
              cy="50%"
              r="52%"
            >
              <stop offset="0%" stopColor="white" stopOpacity="0.9" />
              <stop offset="75%" stopColor="white" stopOpacity="0.45" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </radialGradient>

            <mask id="footer-guide-mask">
              <rect
                x="0"
                y="0"
                width="1440"
                height="296"
                fill="url(#footer-guide-vignette)"
              />
            </mask>
          </defs>

          {/* Soft radially-masked dashed architectural guides */}
          <g
            mask="url(#footer-guide-mask)"
            stroke="#d6d3d1"
            strokeWidth="1"
            strokeDasharray="4 5"
            opacity="0.7"
          >
            {HORIZONTAL_GUIDES.map((y) => (
              <line key={`h-${y}`} x1="20" y1={y} x2="1420" y2={y} />
            ))}
            {VERTICAL_GUIDES.map((x) => (
              <line key={`v-${x}`} x1={x} y1="18" x2={x} y2="278" />
            ))}
          </g>

          {/* Warm Subtle Airflow Contours */}
          <g
            mask="url(#footer-guide-mask)"
            fill="none"
            stroke="#e4dfd3"
            strokeWidth="1.25"
            opacity="0.8"
          >
            {CONTOUR_WAVES.map((d, idx) => (
              <path key={`bg-wave-${idx}`} d={d} />
            ))}
          </g>

          {/* Larger Inter Black Display Wordmark aligned across max-w-6xl bounds */}
          <text
            x="720"
            y="234"
            textAnchor="middle"
            fill="url(#footer-word-stone)"
            style={{
              fontSize: "250px",
              fontWeight: 900,
              letterSpacing: "-0.058em",
              fontFamily: `${interDisplay.style.fontFamily}, system-ui, -apple-system, sans-serif`,
            }}
          >
            OutReach
            <tspan dx="10" fill="url(#footer-word-orange)">
              AI
            </tspan>
          </text>

          {/* Gently drifting Cream Airflow Ribbons across Typography */}
          <g
            className="footer-wave-drift"
            fill="none"
            stroke="#fcfbf8"
            strokeWidth="1.5"
            opacity="0.72"
          >
            {CONTOUR_WAVES.slice(0, 3).map((d, idx) => (
              <path key={`fg-wave-${idx}`} d={d} />
            ))}
          </g>

          {/* Animated Dashed Flight Trail & Paper Plane flying onto Centered Perch Above "I" */}
          <g>
            <use
              href="#footerFlightPath"
              fill="none"
              stroke="#f97316"
              strokeWidth="2"
              strokeDasharray="6 9"
              strokeOpacity="0.55"
              className="footer-trail-stream"
              mask="url(#footer-trail-mask)"
            />

            <g ref={planeRef}>
              <g transform="scale(1.18) rotate(45) translate(-12, -12)">
                <path
                  d="m22 2-7 20-4-9-9-4Z"
                  fill="#f9731633"
                  stroke="#f97316"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M22 2 11 13"
                  fill="none"
                  stroke="#f97316"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          </g>
        </svg>
      </div>

      {/* Clean Bottom Footer Bar */}
      <footer className="relative z-20 mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 pt-12 pb-10 md:flex-row md:items-center">
        <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">
          OutReach AI · Workspace
        </span>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-6 font-mono text-xs uppercase tracking-[0.14em] text-stone-500"
        >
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
        </nav>
      </footer>
    </div>
  )
}
