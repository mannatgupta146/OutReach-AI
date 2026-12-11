"use client"

import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { LANDING_ORANGE } from "@/lib/brand"

const WARMUP_SECONDS = 3
const WARMUP_STEP_MS = 550
const WARMUP_TOTAL_MS = WARMUP_SECONDS * WARMUP_STEP_MS

interface PreloaderProps {
  onComplete?: () => void
}

export default function Preloader({ onComplete }: PreloaderProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [isReadyToFly, setIsReadyToFly] = useState(false)
  const [countdown, setCountdown] = useState(WARMUP_SECONDS)

  const svgRef = useRef<SVGSVGElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const hasRevealedRef = useRef(false)
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  // Spans 2000 units across the virtual SVG world
  // Adds an aerial stunt (high swoop + hook) on screen 2 before hitting EXACTLY at (1570, 200) - targeting the 'A'
  const flightPath =
    "M -100 200 C 200 100, 300 300, 450 300 C 600 300, 600 100, 450 100 C 300 100, 400 300, 700 300 C 1000 300, 1100 -50, 1250 50 C 1400 150, 1300 250, 1570 200"

  // Phase 1: Wait until document & fonts settle cleanly + brief 3-2-1 readiness countdown
  // so SVG SMIL and GSAP launch together on a settled main thread instead of mid-hydration.
  useEffect(() => {
    document.body.style.overflow = "hidden"

    let cancelled = false
    let rafId = 0
    const startTime = performance.now()

    const pageLoadedPromise = new Promise<void>((resolve) => {
      if (document.readyState === "complete") {
        resolve()
        return
      }
      const onLoad = () => {
        window.removeEventListener("load", onLoad)
        resolve()
      }
      window.addEventListener("load", onLoad, { once: true })
    })

    const fontsReadyPromise =
      typeof document.fonts?.ready?.then === "function"
        ? document.fonts.ready.then(() => undefined).catch(() => undefined)
        : Promise.resolve()

    let assetsSettled = false
    const safetyTimer = window.setTimeout(() => {
      assetsSettled = true
    }, 4000)
    Promise.all([pageLoadedPromise, fontsReadyPromise]).then(() => {
      assetsSettled = true
    })

    const tick = (now: number) => {
      if (cancelled) return
      const elapsed = now - startTime
      const remaining = Math.max(
        1,
        Math.ceil((WARMUP_TOTAL_MS - elapsed) / WARMUP_STEP_MS)
      )
      setCountdown(remaining)

      if (elapsed >= WARMUP_TOTAL_MS && assetsSettled) {
        setIsReadyToFly(true)
        return
      }
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)

    return () => {
      cancelled = true
      window.clearTimeout(safetyTimer)
      window.cancelAnimationFrame(rafId)
      document.body.style.overflow = ""
    }
  }, [])

  // Phase 2: Start SVG SMIL <animate>/<animateMotion> and GSAP timeline simultaneously at t=0.000s
  useEffect(() => {
    if (!isReadyToFly) return

    document.body.style.overflow = "hidden"

    // Reset SVG viewBox & restart all indefinite SMIL elements synchronously
    if (svgRef.current) {
      svgRef.current.setAttribute("viewBox", "0 0 1000 400")
      const smilNodes = svgRef.current.querySelectorAll("animate, animateMotion")
      smilNodes.forEach((node) => {
        const el = node as SVGAnimationElement
        if (typeof el.beginElement === "function") {
          try {
            el.beginElement()
          } catch {}
        }
      })
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          if (!hasRevealedRef.current) {
            hasRevealedRef.current = true
            onCompleteRef.current?.()
          }
          setIsLoading(false)
          document.body.style.overflow = ""
        },
      })

      // 1. SMOOTH CAMERA PAN (2.0s - 3.5s)
      // The camera stays on screen 1 initially, then gracefully glides to screen 2.
      // It takes a full 1.5 seconds to glide over, arriving at 3.5s,
      // waiting a full second before the plane swoops in and crashes at 4.5s.
      tl.to(
        "#preloader-svg",
        {
          attr: { viewBox: "1000 0 1000 400" },
          duration: 1.5,
          ease: "power2.inOut",
        },
        2.0,
      )

      // We slide the HTML text overlay in perfectly synced with the SVG virtual camera pan
      tl.to(
        ".text-overlay",
        {
          x: 0,
          duration: 1.5,
          ease: "power2.inOut",
        },
        2.0,
      )

      // Swap the solid plane for the shattered pieces at the exact moment of impact
      tl.set(".plane-solid", { opacity: 0 }, 4.5)
      tl.set(".plane-shatter", { opacity: 1 }, 4.5)

      // Instantly hide the dashed flight path at impact!
      tl.set(".dashed-path", { opacity: 0 }, 4.5)

      // Cinematic Slow-Motion Burst
      // Pieces gently float outwards and dissolve into nothingness in slow motion
      tl.to(
        ".plane-piece",
        {
          x: () => gsap.utils.random(-200, 200),
          y: () => gsap.utils.random(-150, 150),
          rotation: () => gsap.utils.random(-180, 180),
          opacity: 0,
          transformOrigin: "center",
          duration: 2.5,
          ease: "power1.out",
        },
        4.5,
      )

      // 4. GRAVITY FALL FOR LETTERS (7.0s - 2.5 second gap after impact!)
      // Only the text falls, because the plane pieces have already dissolved!
      tl.to(
        ".crash-letter",
        {
          y: 1000,
          rotation: () => gsap.utils.random(-180, 180),
          duration: 1.2,
          ease: "power3.in",
          stagger: {
            amount: 0.4,
            from: "random",
          },
        },
        7.0,
      )

      // 5. FADE OUT (8.6s) - Fade out only AFTER the gravity fall is completely finished
      tl.to(
        ".preloader-overlay",
        {
          opacity: 0,
          duration: 0.8,
          ease: "power2.inOut",
          onStart: () => {
            if (!hasRevealedRef.current) {
              hasRevealedRef.current = true
              onCompleteRef.current?.()
            }
          },
        },
        8.6,
      )
    }, overlayRef)

    return () => {
      ctx.revert()
      document.body.style.overflow = ""
    }
  }, [isReadyToFly])

  if (!isLoading) return null

  const outreachLetters = "OutReach".split("")
  const aiLetters = "AI".split("")

  return (
    <div
      ref={overlayRef}
      className="preloader-overlay fixed inset-0 z-50 flex items-center justify-center bg-background overflow-hidden"
    >
      {/* Pre-flight readiness countdown pill shown briefly until document + fonts settle */}
      {!isReadyToFly && (
        <div className="relative z-20 flex flex-col items-center gap-3 animate-fade-in">
          <div className="w-12 h-12 rounded-full border-2 border-stone-200 bg-white shadow-xs flex items-center justify-center">
            <span
              key={countdown}
              className="text-xl font-black tabular-nums text-stone-800 animate-in fade-in zoom-in-95 duration-200"
            >
              {countdown}
            </span>
          </div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-stone-400">
            Loading...
          </span>
        </div>
      )}

      {/* VIRTUAL CAMERA: Starts at X=0, pans to X=1000 once ready */}
      <svg
        ref={svgRef}
        id="preloader-svg"
        className={`absolute inset-0 w-full h-full pointer-events-none z-10 transition-opacity duration-200 ${
          isReadyToFly ? "opacity-100" : "opacity-0"
        }`}
        viewBox="0 0 1000 400"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <path id="flightPath" d={flightPath} />

          <mask id="path-mask">
            <path
              d={flightPath}
              pathLength="1"
              fill="none"
              stroke="white"
              strokeWidth="20"
              strokeDasharray="0.05 1"
              strokeDashoffset="0.05"
              opacity="1"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="0.05"
                to="-0.95"
                begin="indefinite"
                dur="4.5s"
                fill="freeze"
                calcMode="spline"
                keyTimes="0;1"
                keySplines="0.42 0 0.58 1"
              />
            </path>
            <path
              d={flightPath}
              pathLength="1"
              fill="none"
              stroke="white"
              strokeWidth="20"
              strokeDasharray="0.05 1"
              strokeDashoffset="0.10"
              opacity="0.6"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="0.10"
                to="-0.90"
                begin="indefinite"
                dur="4.5s"
                fill="freeze"
                calcMode="spline"
                keyTimes="0;1"
                keySplines="0.42 0 0.58 1"
              />
            </path>
            <path
              d={flightPath}
              pathLength="1"
              fill="none"
              stroke="white"
              strokeWidth="20"
              strokeDasharray="0.10 1"
              strokeDashoffset="0.20"
              opacity="0.2"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="0.20"
                to="-0.80"
                begin="indefinite"
                dur="4.5s"
                fill="freeze"
                calcMode="spline"
                keyTimes="0;1"
                keySplines="0.42 0 0.58 1"
              />
            </path>
          </mask>
        </defs>

        {/* The dashed line itself (Vibrant Orange) */}
        <use
          className="dashed-path"
          href="#flightPath"
          fill="none"
          stroke={LANDING_ORANGE}
          strokeWidth="4"
          strokeDasharray="10 15"
          mask="url(#path-mask)"
        />

        {/* The Paper Plane Container */}
        <g className="plane-container">
          <g>
            <g transform="scale(1.5) rotate(45) translate(-12, -12)">
              {/* Solid Plane - Visible during flight, hidden on impact */}
              <g
                className="plane-solid"
                fill={`${LANDING_ORANGE}33`}
                stroke={LANDING_ORANGE}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m22 2-7 20-4-9-9-4Z" />
                <path d="M22 2 11 13" />
              </g>

              {/* Shattered Pieces (24-Piece Ultra-Fine Shatter, Perfectly Tiled) */}
              <g
                className="plane-shatter"
                opacity="0"
                fill={`${LANDING_ORANGE}66`}
                stroke={LANDING_ORANGE}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {/* Edge AB Fragments (6) */}
                <path
                  className="plane-piece"
                  d="M 16 8 L 22 2 L 18.65 3.15 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 18.65 3.15 L 15.3 4.3 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 15.3 4.3 L 11.95 5.45 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 11.95 5.45 L 8.6 6.6 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 8.6 6.6 L 5.3 7.8 Z"
                />
                <path className="plane-piece" d="M 16 8 L 5.3 7.8 L 2 9 Z" />

                {/* Edge BC Fragments (6) */}
                <path className="plane-piece" d="M 16 8 L 2 9 L 3.5 9.65 Z" />
                <path
                  className="plane-piece"
                  d="M 16 8 L 3.5 9.65 L 5 10.3 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 5 10.3 L 6.5 10.95 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 6.5 10.95 L 8 11.6 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 8 11.6 L 9.5 12.3 Z"
                />
                <path className="plane-piece" d="M 16 8 L 9.5 12.3 L 11 13 Z" />

                {/* Edge CD Fragments (6) */}
                <path
                  className="plane-piece"
                  d="M 16 8 L 11 13 L 11.65 14.5 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 11.65 14.5 L 12.3 16 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 12.3 16 L 12.95 17.5 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 12.95 17.5 L 13.6 19 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 13.6 19 L 14.3 20.5 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 14.3 20.5 L 15 22 Z"
                />

                {/* Edge DA Fragments (6) */}
                <path
                  className="plane-piece"
                  d="M 16 8 L 15 22 L 16.15 18.65 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 16.15 18.65 L 17.3 15.3 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 17.3 15.3 L 18.45 11.95 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 18.45 11.95 L 19.6 8.6 Z"
                />
                <path
                  className="plane-piece"
                  d="M 16 8 L 19.6 8.6 L 20.8 5.3 Z"
                />
                <path className="plane-piece" d="M 16 8 L 20.8 5.3 L 22 2 Z" />
              </g>
            </g>

            <animateMotion
              begin="indefinite"
              dur="4.5s"
              repeatCount="1"
              rotate="auto"
              fill="freeze"
              calcMode="spline"
              keyTimes="0;1"
              keySplines="0.42 0 0.58 1"
            >
              <mpath href="#flightPath" />
            </animateMotion>
          </g>
        </g>
      </svg>

      {/* HTML Text Overlay - Starts positioned off-screen to the right (100vw), slides in perfectly synced with the camera pan */}
      <div
        className={`text-overlay absolute inset-0 flex items-center justify-center pointer-events-none ${
          isReadyToFly ? "opacity-100" : "opacity-0"
        }`}
        style={{ transform: "translateX(100vw)" }}
      >
        <h1 className="flex gap-2 text-7xl md:text-9xl font-black tracking-tighter drop-shadow-sm">
          <div className="flex">
            {outreachLetters.map((l, i) => (
              <span
                key={i}
                className={`crash-letter inline-block text-foreground ${i === 0 ? "knocked-letter" : ""}`}
              >
                {l}
              </span>
            ))}
          </div>
          <div className="flex">
            {aiLetters.map((l, i) => (
              <span
                key={i}
                className="crash-letter inline-block text-foreground"
              >
                {l}
              </span>
            ))}
          </div>
        </h1>
      </div>
    </div>
  )
}
