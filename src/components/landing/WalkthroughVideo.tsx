"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import {
  BarChart3,
  Check,
  ChevronDown,
  FileText,
  Image as ImageIcon,
  Keyboard,
  Link2,
  Mail,
  Maximize2,
  Minimize2,
  Pause,
  Phone,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  Zap,
} from "lucide-react"
import { AI_PROVIDERS } from "@/components/landing/AIModelsShowcase"

interface ChapterSpec {
  id: number
  tabLabel: string
  shortTitle: string
  routeLabel: string
  caption: string
  startMs: number
  endMs: number
}

const TOTAL_DURATION_MS = 30000

const CHAPTERS: readonly ChapterSpec[] = [
  {
    id: 0,
    tabLabel: "01 Profile",
    shortTitle: "01 Profile & PDFs",
    routeLabel: "/settings · Profile, Links & Resumes",
    caption:
      "Add your phone number, social links and default or role-specific resume PDFs.",
    startMs: 0,
    endMs: 5000,
  },
  {
    id: 1,
    tabLabel: "02 Intake",
    shortTitle: "02 Add Leads",
    routeLabel: "/dashboard · Add Leads",
    caption:
      "Add leads manually, from Image/PDF OCR or by pasting a raw job description.",
    startMs: 5000,
    endMs: 10000,
  },
  {
    id: 2,
    tabLabel: "03 Models",
    shortTitle: "03 AI Models",
    routeLabel: "AI Engine Switcher · 5 Providers",
    caption:
      "Choose any primary AI engine across OpenRouter, Gemini, Groq, Cohere or Mistral.",
    startMs: 10000,
    endMs: 15000,
  },
  {
    id: 3,
    tabLabel: "04 Routing",
    shortTitle: "04 Smart Route",
    routeLabel: "Template Reuse vs Live AI Generation",
    caption:
      "Saved roles reuse templates with 0 AI tokens while new roles generate live via AI.",
    startMs: 15000,
    endMs: 20000,
  },
  {
    id: 4,
    tabLabel: "05 Gmail",
    shortTitle: "05 Gmail Send",
    routeLabel: "/contacts · Smart Composer",
    caption:
      "Auto-attaches your role PDF, includes phone & links in signature and sends via Gmail.",
    startMs: 20000,
    endMs: 25000,
  },
  {
    id: 5,
    tabLabel: "06 Analytics",
    shortTitle: "06 Analytics",
    routeLabel: "/analytics · Velocity & Reports",
    caption:
      "Track every dispatched email in Analytics across Day/Week/Month charts & 2-Page PDF.",
    startMs: 25000,
    endMs: 30000,
  },
]

const SAMPLE_PASTED_POST =
  "HIRING | FULL STACK DEVELOPER · Example Corp\nAlso hiring: AI Integration Engineer\nApply: alex.k@example.com"

const WALKTHROUGH_KEYFRAMES = `
@keyframes wvSceneEnter {
  0% { opacity: 0; transform: translateY(8px) scale(0.988); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes wvPopIn {
  0% { opacity: 0; transform: translateY(5px) scale(0.96); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes wvSlideRight {
  0% { opacity: 0; transform: translateX(-10px); }
  100% { opacity: 1; transform: translateX(0); }
}
@keyframes wvDashFlow {
  0% { stroke-dashoffset: 48; }
  100% { stroke-dashoffset: 0; }
}
@keyframes wvPlaneLaunch {
  0% { opacity: 0; transform: translate(0, 0) scale(0.84) rotate(-10deg); }
  18% { opacity: 1; transform: translate(24px, -12px) scale(1.06) rotate(-4deg); }
  82% { opacity: 0.95; transform: translate(170px, -88px) scale(0.94) rotate(5deg); }
  100% { opacity: 0; transform: translate(215px, -112px) scale(0.74) rotate(9deg); }
}
@keyframes wvRipple {
  0% { opacity: 0.7; transform: scale(0.35); }
  100% { opacity: 0; transform: scale(2.2); }
}
.wv-scene-enter {
  animation: wvSceneEnter 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.wv-pop-in {
  animation: wvPopIn 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.wv-slide-right {
  animation: wvSlideRight 340ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.wv-dash-flow {
  stroke-dasharray: 6 6;
  animation: wvDashFlow 1.15s linear infinite;
}
.wv-plane-launch {
  animation: wvPlaneLaunch 1.3s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.wv-ripple {
  animation: wvRipple 560ms cubic-bezier(0.16, 1, 0.3, 1) infinite;
}
`

interface CursorKeyframe {
  t: number
  x: number
  y: number
}

interface CursorPose {
  x: number
  y: number
  clicking: boolean
}

const SCENE_CURSOR_PATHS: Record<number, readonly CursorKeyframe[]> = {
  0: [
    { t: 0, x: 24, y: 34 },
    { t: 850, x: 28, y: 40 },
    { t: 1550, x: 30, y: 60 },
    { t: 2250, x: 68, y: 49 },
    { t: 3100, x: 75, y: 54 },
    { t: 3850, x: 82, y: 78 },
    { t: 5000, x: 82, y: 78 },
  ],
  1: [
    { t: 0, x: 22, y: 27 },
    { t: 750, x: 24, y: 27 },
    { t: 1150, x: 48, y: 27 },
    { t: 1650, x: 73, y: 27 },
    { t: 2250, x: 36, y: 56 },
    { t: 3750, x: 78, y: 79 },
    { t: 5000, x: 78, y: 79 },
  ],
  2: [
    { t: 0, x: 46, y: 24 },
    { t: 750, x: 64, y: 24 },
    { t: 1500, x: 46, y: 42 },
    { t: 2300, x: 46, y: 56 },
    { t: 3200, x: 46, y: 70 },
    { t: 3900, x: 64, y: 24 },
    { t: 5000, x: 64, y: 24 },
  ],
  3: [
    { t: 0, x: 28, y: 32 },
    { t: 1400, x: 28, y: 56 },
    { t: 2700, x: 72, y: 56 },
    { t: 4100, x: 74, y: 72 },
    { t: 5000, x: 74, y: 72 },
  ],
  4: [
    { t: 0, x: 34, y: 58 },
    { t: 1100, x: 44, y: 63 },
    { t: 2150, x: 78, y: 78 },
    { t: 3400, x: 78, y: 78 },
    { t: 5000, x: 68, y: 48 },
  ],
  5: [
    { t: 0, x: 66, y: 23 },
    { t: 1150, x: 69, y: 23 },
    { t: 2300, x: 44, y: 64 },
    { t: 3600, x: 82, y: 23 },
    { t: 5000, x: 82, y: 23 },
  ],
}

const SCENE_CLICK_WINDOWS: Record<number, readonly [number, number][]> = {
  0: [
    [1600, 1950],
    [3100, 3450],
    [3950, 4300],
  ],
  1: [
    [1600, 1900],
    [3850, 4200],
  ],
  2: [
    [700, 1000],
    [3350, 3700],
  ],
  3: [
    [1400, 1750],
    [3600, 3950],
  ],
  4: [[2250, 2650]],
  5: [
    [1150, 1500],
    [3650, 4000],
  ],
}

function easeInOutCubic(u: number): number {
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
}

function getSmoothCursorForScene(sceneId: number, tMs: number): CursorPose {
  const path = SCENE_CURSOR_PATHS[sceneId] ?? SCENE_CURSOR_PATHS[0]
  const windows = SCENE_CLICK_WINDOWS[sceneId] ?? []
  const clicking = windows.some(([s, e]) => tMs >= s && tMs <= e)

  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]
    const b = path[i + 1]
    if (tMs >= a.t && tMs <= b.t) {
      const span = Math.max(1, b.t - a.t)
      const u = easeInOutCubic(Math.max(0, Math.min(1, (tMs - a.t) / span)))
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        clicking,
      }
    }
  }

  const tail = path[path.length - 1]
  return { x: tail.x, y: tail.y, clicking }
}

function formatClock(ms: number): string {
  const sec = Math.min(30, Math.floor(ms / 1000))
  return `00:${sec.toString().padStart(2, "0")}`
}

/**
 * Light-editorial 60fps product walkthrough showcase matching OutReach AI's
 * warm paper design system with unobstructed stage geometry, interactive chapter
 * navigation, GPU scrubber and optional click-to-expand theater mode.
 */
export default function WalkthroughVideo({
  autoStart = true,
}: {
  autoStart?: boolean
}) {
  const [elapsedMs, setElapsedMs] = useState(0)
  const [isPlaying, setIsPlaying] = useState(true)
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5>(1)
  const [isExpanded, setIsExpanded] = useState(false)
  const rafRef = useRef<number | null>(null)
  const lastFrameRef = useRef<number | null>(null)

  useEffect(() => {
    if (!isExpanded) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsExpanded(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [isExpanded])

  useEffect(() => {
    if (!autoStart || !isPlaying) {
      lastFrameRef.current = null
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      return
    }

    const step = (now: number) => {
      if (lastFrameRef.current !== null) {
        const dt = Math.min(80, now - lastFrameRef.current) * playbackRate
        setElapsedMs((prev) => (prev + dt) % TOTAL_DURATION_MS)
      }
      lastFrameRef.current = now
      rafRef.current = requestAnimationFrame(step)
    }

    rafRef.current = requestAnimationFrame(step)
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      lastFrameRef.current = null
    }
  }, [autoStart, isPlaying, playbackRate])

  const activeChapter =
    CHAPTERS.find((c) => elapsedMs >= c.startMs && elapsedMs < c.endMs) ??
    CHAPTERS[0]
  const sceneElapsed = elapsedMs - activeChapter.startMs
  const progressPct = (elapsedMs / TOTAL_DURATION_MS) * 100
  const cursor = getSmoothCursorForScene(activeChapter.id, sceneElapsed)

  // Chapter 1: staggered input highlight + typing + extraction
  const activeModeIndex =
    sceneElapsed < 900 ? 0 : sceneElapsed < 1550 ? 1 : 2
  const typedChars =
    activeChapter.id === 1 && sceneElapsed > 1850
      ? Math.min(
          SAMPLE_PASTED_POST.length,
          Math.floor(((sceneElapsed - 1850) / 1450) * SAMPLE_PASTED_POST.length),
        )
      : activeChapter.id === 1
        ? 0
        : SAMPLE_PASTED_POST.length
  const typedText = SAMPLE_PASTED_POST.slice(0, typedChars)

  // Chapter 2: provider dropdown & cascade
  const menuOpen =
    activeChapter.id === 2 && sceneElapsed >= 850 && sceneElapsed < 3850
  const selectedProvider =
    activeChapter.id === 2 && sceneElapsed >= 3450
      ? AI_PROVIDERS[0]
      : AI_PROVIDERS[1]
  const hoveredProviderIdx =
    sceneElapsed < 1750 ? 1 : sceneElapsed < 2600 ? 2 : 0

  // Chapter 4: Gmail send state
  const emailDispatched = activeChapter.id === 4 && sceneElapsed >= 2450

  // Chapter 5: smooth animated bar heights (interpolates 0 -> dayBars -> weekBars)
  const dayBars = [28, 42, 54, 46, 68, 58, 86]
  const weekBars = [38, 52, 62, 70, 78, 90, 96]
  const weekBlend =
    activeChapter.id === 5
      ? easeInOutCubic(Math.max(0, Math.min(1, (sceneElapsed - 1250) / 650)))
      : 0
  const enterGrow =
    activeChapter.id === 5
      ? easeInOutCubic(Math.max(0, Math.min(1, sceneElapsed / 520)))
      : 1
  const currentBars = dayBars.map(
    (d, i) => (d + (weekBars[i] - d) * weekBlend) * enterGrow,
  )

  const handleSeekBar = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)),
    )
    setElapsedMs(ratio * TOTAL_DURATION_MS)
  }

  const jumpToChapter = (chapter: ChapterSpec) => {
    setElapsedMs(chapter.startMs + 40)
    setIsPlaying(true)
  }

  const playerShell = (
    <>
      <style>{WALKTHROUGH_KEYFRAMES}</style>

      {/* Light Editorial Showcase Container */}
      <div
        className={`flex w-full flex-col overflow-hidden rounded-2xl border border-card-border bg-card shadow-[0_24px_70px_-28px_rgba(28,25,23,0.16)] ${
          isExpanded ? "max-h-[calc(100vh-32px)] max-w-6xl shadow-2xl" : ""
        }`}
      >
        {/* Single-Row Interactive Header (Never Wraps Or Collides) */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-card-border bg-background/80 px-4 py-2 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-orange shadow-2xs">
              <Send className="h-3 w-3 text-stone-50!" strokeWidth={2.4} />
            </span>
            <span className="shrink-0 text-xs font-black tracking-tight text-stone-900">
              OUTREACH AI
            </span>
            <span
              key={`route-${activeChapter.id}`}
              className="wv-slide-right hidden max-w-44 truncate rounded-md border border-card-border bg-card px-2 py-0.5 font-mono text-[10px] font-semibold text-stone-600 xl:inline-block"
            >
              {activeChapter.routeLabel}
            </span>
          </div>

          {/* Desktop Inline Chapter Tabs */}
          <div className="hidden shrink-0 items-center gap-0.5 rounded-xl border border-card-border bg-card p-1 lg:flex">
            {CHAPTERS.map((chapter) => {
              const isActive = chapter.id === activeChapter.id
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => jumpToChapter(chapter)}
                  className={`rounded-lg px-2 py-1 font-mono text-[10px] font-bold transition-colors ${
                    isActive
                      ? "bg-orange text-stone-50! shadow-2xs"
                      : "text-stone-500 hover:bg-background hover:text-stone-900"
                  }`}
                >
                  {chapter.tabLabel}
                </button>
              )
            })}
          </div>

          {/* Playback Controls */}
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="mr-1 hidden font-mono text-[11px] font-semibold text-stone-500 tabular-nums sm:inline">
              {formatClock(elapsedMs)} / 00:30
            </span>

            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              aria-label={isPlaying ? "Pause walkthrough" : "Play walkthrough"}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-card-border bg-card text-stone-700 transition-colors hover:border-orange/50 hover:text-orange"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5 translate-x-px" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setElapsedMs(0)
                setIsPlaying(true)
              }}
              aria-label="Restart walkthrough"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-card-border bg-card text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setPlaybackRate(playbackRate === 1 ? 1.5 : 1)}
              className="h-7 rounded-lg border border-card-border bg-card px-2 font-mono text-[10px] font-bold text-stone-700 transition-colors hover:border-stone-300 hover:text-stone-900"
            >
              {playbackRate}x
            </button>

            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              aria-label={
                isExpanded ? "Exit theater view" : "Expand theater view"
              }
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-card-border bg-card text-stone-600 transition-colors hover:border-orange/50 hover:text-orange"
            >
              {isExpanded ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Seamless Scrubber Hairline Flush Under Header */}
        <div
          role="slider"
          tabIndex={0}
          aria-label="Walkthrough video progress"
          aria-valuemin={0}
          aria-valuemax={30}
          aria-valuenow={Math.round(elapsedMs / 1000)}
          onClick={handleSeekBar}
          className="relative h-1.5 w-full shrink-0 cursor-pointer overflow-hidden bg-secondary"
        >
          <div
            className="h-full w-full origin-left bg-orange will-change-transform"
            style={{
              transform: `scaleX(${Math.max(0, Math.min(1, progressPct / 100))})`,
            }}
          />
          {[16.666, 33.333, 50, 66.666, 83.333].map((markPct) => (
            <span
              key={markPct}
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 w-px bg-card-border"
              style={{ left: `${markPct}%` }}
            />
          ))}
        </div>

        {/* Unobstructed 16:9 / 16:10 Animated Stage */}
        <div
          className={`relative aspect-16/10 w-full min-h-0 flex-1 overflow-hidden bg-background sm:aspect-video ${
            isExpanded ? "max-h-[calc(100vh-140px)]" : "max-h-145"
          }`}
        >
          {/* Warm Paper Dot Grid & Ambient Spotlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                "radial-gradient(circle at 50% 0%, rgba(249,115,22,0.06), transparent 64%), radial-gradient(#e4dfd3 1px, transparent 1px)",
              backgroundSize: "100% 100%, 20px 20px",
            }}
          />

          <div className="relative z-10 flex h-full w-full items-center justify-center px-4 py-4 sm:px-10 sm:py-6">
            {/* CHAPTER 0: PROFILE, PHONE, LINKS & ROLE-SPECIFIC RESUMES */}
            {activeChapter.id === 0 && (
              <div
                key="scene-0"
                className="wv-scene-enter grid w-full max-w-4xl grid-cols-1 items-stretch gap-4 sm:grid-cols-12 sm:gap-5"
              >
                <div
                  className={`flex flex-col justify-between gap-3 rounded-2xl border bg-card p-4 shadow-xs transition-all duration-500 sm:col-span-6 sm:p-5 ${
                    sceneElapsed < 2200
                      ? "border-orange/60 shadow-[0_14px_34px_-18px_rgba(249,115,22,0.28)] ring-2 ring-orange/15"
                      : "border-card-border"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-orange">
                          Signature Identity
                        </span>
                        <h4 className="mt-0.5 text-sm font-extrabold text-stone-900">
                          Phone Number &amp; Social Links
                        </h4>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold transition-colors ${
                          sceneElapsed > 700
                            ? "bg-success/12 text-success"
                            : "bg-secondary text-stone-500"
                        }`}
                      >
                        {sceneElapsed > 700 ? "Verified ✓" : "Configuring"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-card-border bg-background px-3 py-2.5">
                      <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-stone-800">
                        <Phone className="h-3.5 w-3.5 text-orange" />
                        +91 98765 43210
                      </span>
                      <span className="rounded bg-secondary px-2 py-0.5 font-mono text-[9.5px] font-semibold text-stone-600">
                        Edit-Locked
                      </span>
                    </div>

                    <div className="space-y-2 rounded-xl border border-card-border bg-background p-3">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-stone-500">
                        <Link2 className="h-3 w-3 text-primary" />
                        Auto-Appended Footer Links
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {["GitHub", "LinkedIn", "Portfolio"].map((lnk, i) => (
                          <span
                            key={lnk}
                            style={{ animationDelay: `${i * 90}ms` }}
                            className="wv-pop-in rounded-lg border border-card-border bg-card px-2.5 py-1 font-mono text-[10.5px] font-semibold text-stone-700"
                          >
                            {lnk}
                          </span>
                        ))}
                        {sceneElapsed > 1650 && (
                          <span className="wv-pop-in rounded-lg border border-orange/45 bg-orange/10 px-2.5 py-1 font-mono text-[10.5px] font-bold text-orange">
                            + Custom URL ✓
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`rounded-xl border border-dashed px-3 py-2 font-mono text-[10.5px] leading-relaxed transition-colors duration-300 ${
                      sceneElapsed > 1700
                        ? "border-orange/45 bg-orange/5 text-stone-700"
                        : "border-card-border bg-background/70 text-stone-500"
                    }`}
                  >
                    <span className="block text-[9.5px] font-bold uppercase tracking-wider text-stone-400">
                      Live Email Footer
                    </span>
                    Best regards, Your Name · +91 98765 43210
                  </div>
                </div>

                <div
                  className={`flex flex-col justify-between gap-3 rounded-2xl border bg-card p-4 shadow-xs transition-all duration-500 sm:col-span-6 sm:p-5 ${
                    sceneElapsed >= 2200
                      ? "border-orange/60 shadow-[0_14px_34px_-18px_rgba(249,115,22,0.28)] ring-2 ring-orange/15"
                      : "border-card-border"
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary">
                          PDF Resume Vault
                        </span>
                        <h4 className="mt-0.5 text-sm font-extrabold text-stone-900">
                          Default &amp; Role Overrides
                        </h4>
                      </div>
                      <span className="rounded-full bg-success/12 px-2.5 py-0.5 font-mono text-[9.5px] font-bold text-success">
                        MongoDB Binary
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-card-border bg-background px-3 py-2.5">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-stone-800">
                        <FileText className="h-4 w-4 text-primary" />
                        Default_Resume.pdf
                      </span>
                      <span className="rounded bg-success/12 px-2 py-0.5 font-mono text-[9.5px] font-bold text-success">
                        Fallback ✓
                      </span>
                    </div>

                    <div
                      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 transition-all duration-500 ${
                        sceneElapsed > 3150
                          ? "translate-y-0 border-success/55 bg-success/8 shadow-2xs"
                          : "-translate-y-0.5 border-dashed border-orange/50 bg-orange/6"
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-2 text-xs font-bold text-stone-900">
                          <FileText className="h-4 w-4 text-orange" />
                          FullStack_Resume.pdf
                        </span>
                        <span className="block font-mono text-[9.5px] text-stone-500">
                          Matched Role: Full Stack Developer
                        </span>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[9.5px] font-bold ${
                          sceneElapsed > 3150
                            ? "bg-success text-stone-50!"
                            : "bg-card text-orange"
                        }`}
                      >
                        {sceneElapsed > 3150 ? "Role PDF ✓" : "Attach PDF"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-dashed border-card-border pt-3">
                    <span className="font-mono text-[10px] text-stone-500">
                      Role PDF auto-replaces Default
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-[11px] font-bold transition-all duration-300 ${
                        sceneElapsed > 4000
                          ? "scale-105 bg-success text-stone-50!"
                          : "bg-orange text-stone-50!"
                      }`}
                    >
                      {sceneElapsed > 4000 ? (
                        <>
                          <Check className="h-3 w-3" /> Settings Saved
                        </>
                      ) : (
                        "Save Settings"
                      )}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* CHAPTER 1: MULTI-MODAL LEAD INTAKE */}
            {activeChapter.id === 1 && (
              <div
                key="scene-1"
                className="wv-scene-enter w-full max-w-4xl rounded-2xl border border-card-border bg-card p-5 shadow-xs sm:p-6"
              >
                <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-stone-500">
                    Select Lead Intake Mode
                  </span>
                  <span className="rounded-md bg-secondary px-2.5 py-0.5 font-mono text-[10px] font-semibold text-stone-600">
                    Zero Manual Formatting
                  </span>
                </div>

                <div className="relative mb-4 grid grid-cols-3 rounded-xl border border-card-border bg-background p-1">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-orange shadow-xs transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      transform: `translateX(${activeModeIndex * 100}%)`,
                    }}
                  />
                  {[
                    { label: "Manual Entry", sub: "MX check", Icon: Keyboard },
                    { label: "Image / PDF", sub: "Vision OCR", Icon: ImageIcon },
                    { label: "Description", sub: "Paste raw post", Icon: Upload },
                  ].map(({ label, sub, Icon }, idx) => {
                    const active = idx === activeModeIndex
                    return (
                      <div
                        key={label}
                        className="relative z-10 flex items-center justify-center gap-2 rounded-lg px-2 py-2 transition-colors duration-300"
                      >
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            active ? "text-stone-50!" : "text-stone-500"
                          }`}
                        />
                        <div className="min-w-0 text-left">
                          <span
                            className={`block truncate text-[11px] font-bold ${
                              active ? "text-stone-50!" : "text-stone-700"
                            }`}
                          >
                            {label}
                          </span>
                          <span
                            className={`hidden truncate font-mono text-[9.5px] sm:block ${
                              active ? "text-stone-100!" : "text-stone-400"
                            }`}
                          >
                            {sub}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                  <div className="rounded-xl border border-card-border bg-background p-3.5 sm:col-span-7">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold text-stone-400">
                        RAW JOB POST
                      </span>
                      {typedChars > 32 && (
                        <span className="wv-pop-in rounded bg-orange/12 px-2 py-0.5 font-mono text-[9.5px] font-bold text-orange">
                          1 email · 2 roles detected
                        </span>
                      )}
                    </div>
                    <pre className="min-h-20 whitespace-pre-wrap font-mono text-[11.5px] leading-relaxed text-stone-700">
                      {typedText || "Waiting for pasted hiring post..."}
                      {sceneElapsed > 1850 && typedChars < SAMPLE_PASTED_POST.length && (
                        <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-orange align-middle" />
                      )}
                    </pre>
                  </div>

                  <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-card-border bg-background/70 p-3.5 sm:col-span-5">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      Parsed Output Preview
                    </span>

                    <div className="space-y-1.5">
                      {sceneElapsed >= 3000 ? (
                        <>
                          <div className="wv-slide-right flex items-center justify-between rounded-lg border border-success/40 bg-card px-2.5 py-2 text-[11px]">
                            <span className="font-bold text-stone-900">
                              Full Stack Developer
                            </span>
                            <span className="font-mono text-[9.5px] text-success">
                              Saved Role
                            </span>
                          </div>
                          <div
                            style={{ animationDelay: "120ms" }}
                            className="wv-slide-right flex items-center justify-between rounded-lg border border-orange/40 bg-card px-2.5 py-2 text-[11px]"
                          >
                            <span className="font-bold text-stone-900">
                              AI Integration Eng.
                            </span>
                            <span className="font-mono text-[9.5px] text-orange">
                              New Role
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="rounded-lg border border-dashed border-card-border px-2.5 py-4 text-center font-mono text-[10px] text-stone-400">
                          Extracting email &amp; roles...
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end pt-1">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[11px] font-bold transition-all duration-300 ${
                          sceneElapsed >= 3900
                            ? "scale-105 bg-success text-stone-50!"
                            : "bg-orange text-stone-50!"
                        }`}
                      >
                        {sceneElapsed >= 3900 ? (
                          <>
                            <Check className="h-3 w-3" /> 2 Leads Added
                          </>
                        ) : (
                          "Extract Leads"
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* CHAPTER 2: 5-PROVIDER ENGINE PICKER */}
            {activeChapter.id === 2 && (
              <div
                key="scene-2"
                className="wv-scene-enter grid w-full max-w-4xl grid-cols-1 items-start gap-4 sm:grid-cols-12"
              >
                <div className="sm:col-span-7">
                  <div className="flex w-full items-center justify-between rounded-xl border border-card-border bg-card px-4 py-2.5 shadow-xs">
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-stone-500">
                      Primary AI Engine
                    </span>
                    <div className="inline-flex items-center gap-2 rounded-xl border border-card-border bg-background px-3 py-1.5 text-xs font-bold text-stone-900">
                      <span className="flex h-4 w-4 items-center justify-center [&>svg]:h-4 [&>svg]:w-4">
                        {selectedProvider.logo}
                      </span>
                      <span>{selectedProvider.name}</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-stone-400 transition-transform duration-300 ${
                          menuOpen ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                  </div>

                  <div
                    className={`mt-2 overflow-hidden rounded-xl border border-card-border bg-card shadow-sm transition-all duration-400 ${
                      menuOpen || sceneElapsed >= 3850
                        ? "translate-y-0 opacity-100"
                        : "-translate-y-2 opacity-60"
                    }`}
                  >
                    <div className="divide-y divide-card-border">
                      {AI_PROVIDERS.map((provider, idx) => {
                        const isHovered = menuOpen && idx === hoveredProviderIdx
                        const isSelected = provider.id === selectedProvider.id
                        return (
                          <div
                            key={provider.id}
                            style={{ animationDelay: `${idx * 45}ms` }}
                            className={`wv-slide-right flex items-center justify-between px-4 py-2.5 transition-colors duration-200 ${
                              isHovered
                                ? "bg-orange/10"
                                : isSelected
                                  ? "bg-success/6"
                                  : "bg-card"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-card-border bg-background [&>svg]:h-3.5 [&>svg]:w-3.5">
                                {provider.logo}
                              </span>
                              <div>
                                <span className="block text-xs font-bold text-stone-900">
                                  {provider.name}
                                </span>
                                <span className="block font-mono text-[9.5px] text-stone-500">
                                  {provider.models[0]}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[9px] font-bold text-stone-600">
                                {provider.badge}
                              </span>
                              {isSelected && (
                                <Check className="h-3.5 w-3.5 text-orange" />
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-card-border bg-card p-5 shadow-xs sm:col-span-5">
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-orange">
                      Zero-Stall Failover
                    </span>
                    <h4 className="mt-0.5 text-sm font-extrabold text-stone-900">
                      Live 5-Provider Cascade
                    </h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                      Dynamic OpenRouter{" "}
                      <code className="rounded bg-secondary px-1 font-mono text-[10px]">
                        :free
                      </code>{" "}
                      sync polls zero-cost models automatically and fails over
                      within milliseconds.
                    </p>
                  </div>

                  <div className="space-y-2 rounded-xl border border-card-border bg-background p-3.5 font-mono text-[10px]">
                    <div className="flex items-center justify-between text-stone-700">
                      <span>Active Engine</span>
                      <span className="font-bold text-orange">
                        {selectedProvider.name}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-stone-500">
                      <span>Fallback Chain</span>
                      <span>4 Ready Providers</span>
                    </div>
                    <div className="flex items-center justify-between text-success">
                      <span>Token Cost Guard</span>
                      <span className="font-bold">:free Enforced ✓</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* CHAPTER 3: ANIMATED SMART ROUTING */}
            {activeChapter.id === 3 && (
              <div
                key="scene-3"
                className="wv-scene-enter flex w-full max-w-4xl flex-col gap-3"
              >
                <div className="hidden flex-col items-center sm:flex">
                  <span className="inline-flex items-center gap-2 rounded-full border border-card-border bg-card px-3.5 py-1 font-mono text-[10px] font-bold text-stone-700 shadow-2xs">
                    <span className="h-1.5 w-1.5 rounded-full bg-orange" />
                    Role Matcher · Routing 2 Leads
                  </span>
                  <svg
                    viewBox="0 0 400 28"
                    className="h-6 w-80 overflow-visible"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M200 0 C200 14, 90 10, 90 28"
                      stroke="#16a34a"
                      strokeWidth="2"
                      className="wv-dash-flow"
                    />
                    <path
                      d="M200 0 C200 14, 310 10, 310 28"
                      stroke="#f97316"
                      strokeWidth="2"
                      className="wv-dash-flow"
                    />
                  </svg>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                  <div
                    className={`flex flex-col justify-between gap-3 rounded-2xl border bg-card p-4 transition-all duration-500 sm:p-5 ${
                      sceneElapsed >= 600 && sceneElapsed < 2550
                        ? "border-success/65 shadow-[0_14px_34px_-18px_rgba(22,163,74,0.28)] ring-2 ring-success/15"
                        : "border-card-border shadow-xs"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-success">
                        <Zap className="h-3.5 w-3.5" /> Saved Role Match
                      </span>
                      <span className="rounded-full bg-success/12 px-2.5 py-0.5 font-mono text-[10px] font-bold text-success">
                        0 AI Tokens Used
                      </span>
                    </div>

                    <div className="rounded-xl border border-card-border bg-background p-3 text-xs">
                      <div className="flex items-center justify-between font-bold text-stone-900">
                        <span>Full Stack Developer</span>
                        <span className="font-mono text-[10px] text-success">
                          100% Match
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-stone-600">
                        Reuses your saved Settings template &amp; attaches{" "}
                        <strong className="text-stone-800">
                          FullStack_Resume.pdf
                        </strong>
                        .
                      </p>
                    </div>

                    <div className="rounded-xl border border-dashed border-card-border bg-background/70 p-2.5 text-[11px] leading-relaxed text-stone-600">
                      <p className="font-semibold text-stone-800">Hi Alex K,</p>
                      <p className="mt-0.5">
                        Instant template pitch &amp; verified signature links
                        populated locally with zero LLM delay.
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-dashed border-card-border pt-2 font-mono text-[10px] text-stone-500">
                      <span>alex.k@example.com</span>
                      <span className="font-bold text-success">
                        0ms · Instant
                      </span>
                    </div>
                  </div>

                  <div
                    className={`flex flex-col justify-between gap-3 rounded-2xl border bg-card p-4 transition-all duration-500 sm:p-5 ${
                      sceneElapsed >= 2550
                        ? "border-orange/65 shadow-[0_14px_34px_-18px_rgba(249,115,22,0.28)] ring-2 ring-orange/15"
                        : "border-card-border shadow-xs"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-orange">
                        <Sparkles className="h-3.5 w-3.5" /> Dynamic Role
                      </span>
                      <span className="rounded-full bg-orange/12 px-2.5 py-0.5 font-mono text-[10px] font-bold text-orange">
                        Live AI Pitch
                      </span>
                    </div>

                    <div className="rounded-xl border border-card-border bg-background p-3 text-xs">
                      <div className="flex items-center justify-between font-bold text-stone-900">
                        <span>AI Integration Engineer</span>
                        <span className="font-mono text-[10px] text-orange">
                          {AI_PROVIDERS[0].name}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-stone-600">
                        Generates crisp prose under 150 words &amp; attaches{" "}
                        <strong className="text-stone-800">
                          Default_Resume.pdf
                        </strong>
                        .
                      </p>
                    </div>

                    <div className="rounded-xl border border-dashed border-card-border bg-background/70 p-2.5 text-[11px] leading-relaxed text-stone-600">
                      <p className="font-semibold text-stone-800">Hi there,</p>
                      <p className="mt-0.5">
                        {sceneElapsed > 2650
                          ? "I noticed your AI Integration Engineer opening and built LLM pipelines directly aligned with your team."
                          : "Drafting tailored pitch under 150 words..."}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-dashed border-card-border pt-2 font-mono text-[10px] text-stone-500">
                      <span>user@gmail.example</span>
                      <span className="font-bold text-orange">
                        Auto Cascade ✓
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* CHAPTER 4: COMPOSER WITH PHONE, LINKS, PDF & GMAIL DISPATCH */}
            {activeChapter.id === 4 && (
              <div
                key="scene-4"
                className="wv-scene-enter relative w-full max-w-4xl rounded-2xl border border-card-border bg-card p-5 shadow-xs sm:p-6"
              >
                {emailDispatched && (
                  <div
                    aria-hidden="true"
                    className="wv-plane-launch pointer-events-none absolute right-24 bottom-10 z-30 flex items-center gap-1.5 rounded-full bg-orange px-2.5 py-1 text-stone-50! shadow-lg"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span className="font-mono text-[10px] font-bold">
                      Sending...
                    </span>
                  </div>
                )}

                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-card-border pb-2.5 text-xs">
                  <span className="font-bold text-stone-900">
                    Subject: Full Stack Developer at Example Corp - Your Name
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2.5 py-0.5 font-mono text-[10px] font-bold text-success">
                    <FileText className="h-3 w-3" />
                    FullStack_Resume.pdf attached
                  </span>
                </div>

                <div className="space-y-2.5 text-xs leading-relaxed text-stone-600">
                  <p className="font-semibold text-stone-900">Hi Alex K,</p>
                  <p>
                    I noticed Example Corp is hiring a Full Stack Developer and
                    wanted to share my work building Next.js, TypeScript and
                    MongoDB systems. My resume is attached - would you be open
                    to exploring next steps?
                  </p>
                  <div
                    className={`rounded-xl border border-dashed px-3.5 py-2.5 font-mono text-[10.5px] transition-colors duration-300 ${
                      sceneElapsed < 2000
                        ? "border-orange/50 bg-orange/5 text-stone-800 ring-1 ring-orange/15"
                        : "border-card-border bg-background/80 text-stone-700"
                    }`}
                  >
                    <span className="block font-semibold text-stone-900">
                      Best regards, Your Name · +91 98765 43210
                    </span>
                    <span className="block text-primary">
                      GitHub · LinkedIn · Portfolio
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-card-border pt-3">
                  <div className="flex items-center gap-2 font-mono text-[10px] text-stone-500">
                    <span className="inline-flex items-center gap-1 rounded bg-secondary px-2 py-0.5">
                      <ShieldCheck className="h-3 w-3 text-success" />
                      Idempotent Lock
                    </span>
                    <span>5s batch interval</span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold transition-all duration-300 ${
                      emailDispatched
                        ? "scale-105 bg-success text-stone-50! shadow-sm"
                        : "bg-orange text-stone-50!"
                    }`}
                  >
                    {emailDispatched ? (
                      <>
                        <Mail className="h-3.5 w-3.5" /> Dispatched via Gmail
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" /> Send Email
                      </>
                    )}
                  </span>
                </div>
              </div>
            )}

            {/* CHAPTER 5: LIVE ANIMATED ANALYTICS VELOCITY & LOGS */}
            {activeChapter.id === 5 && (
              <div
                key="scene-5"
                className="wv-scene-enter flex w-full max-w-4xl flex-col gap-3.5 rounded-2xl border border-card-border bg-card p-5 shadow-xs sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-card-border pb-2.5">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-orange" />
                    <span className="text-xs font-extrabold text-stone-900 sm:text-sm">
                      Analytics · Live Outreach Velocity
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-lg border border-card-border bg-background p-0.5 text-[10px] font-bold">
                      {["Day", "Week", "Month"].map((tab) => (
                        <span
                          key={tab}
                          className={`rounded-md px-2.5 py-0.5 transition-colors duration-300 ${
                            tab === (sceneElapsed > 1250 ? "Week" : "Day")
                              ? "bg-orange text-stone-50!"
                              : "text-stone-500"
                          }`}
                        >
                          {tab}
                        </span>
                      ))}
                    </div>
                    <span
                      className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold transition-all duration-300 ${
                        sceneElapsed >= 3600
                          ? "border-orange bg-orange/10 text-orange"
                          : "border-card-border bg-background text-stone-700"
                      }`}
                    >
                      2-Page PDF
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                  <div className="relative flex h-48 flex-col justify-between rounded-xl border border-card-border bg-background/70 p-3.5 sm:col-span-7">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="text-stone-400">DISPATCH VELOCITY</span>
                      <span className="rounded-full bg-success/12 px-2 py-0.5 font-bold text-success">
                        124 Sent · +18 Today
                      </span>
                    </div>

                    <div className="flex h-32 items-end gap-2 pt-2">
                      {currentBars.map((h, i) => (
                        <div
                          key={i}
                          className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                        >
                          <div
                            className={`w-full rounded-t-md transition-colors duration-300 ${
                              i === 6
                                ? "bg-orange shadow-[0_0_16px_rgba(249,115,22,0.3)]"
                                : "bg-stone-300/90"
                            }`}
                            style={{ height: `${Math.max(4, h)}%` }}
                          />
                          <span className="font-mono text-[8.5px] text-stone-400">
                            D{i + 1}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-card-border bg-background/70 p-3.5 text-[10.5px] sm:col-span-5">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      Recent Sent Log
                    </span>
                    <div className="wv-slide-right rounded-xl border border-orange/45 bg-card p-3 shadow-2xs">
                      <div className="flex items-center justify-between font-bold text-stone-900">
                        <span className="truncate">Alex K · Example Corp</span>
                        <span className="rounded bg-success/12 px-1.5 py-0.5 font-mono text-[9px] text-success">
                          Just Sent
                        </span>
                      </div>
                      <span className="mt-0.5 block truncate font-mono text-[9.5px] text-stone-500">
                        Full Stack Developer · 0 AI tokens
                      </span>
                    </div>
                    <div className="rounded-xl border border-card-border bg-card p-3">
                      <div className="flex items-center justify-between font-bold text-stone-800">
                        <span className="truncate">Hiring Team · Direct</span>
                        <span className="rounded bg-success/12 px-1.5 py-0.5 font-mono text-[9px] text-success">
                          Sent
                        </span>
                      </div>
                      <span className="mt-0.5 block truncate font-mono text-[9.5px] text-stone-500">
                        AI Integration Engineer · AI Pitch
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 60fps Interpolated Cursor Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-30 will-change-transform"
            style={{
              left: `${cursor.x}%`,
              top: `${cursor.y}%`,
              transform: `translate(-4px, -4px) scale(${cursor.clicking ? 0.84 : 1})`,
            }}
          >
            {cursor.clicking && (
              <span className="wv-ripple absolute -top-2 -left-2 h-7 w-7 rounded-full border border-orange/60 bg-orange/25" />
            )}
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              className="drop-shadow-md"
            >
              <path
                d="M4 2 20 10.5 12.5 13 9.5 21 4 2Z"
                fill="#1c1917"
                stroke="#ffffff"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* Clean Uncluttered Caption & Mobile Chapter Footer */}
        <div className="flex shrink-0 flex-col gap-2 border-t border-card-border bg-background/80 px-4 py-2.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              key={`caption-${activeChapter.id}`}
              className="wv-pop-in flex min-w-0 items-center gap-2.5 text-xs"
            >
              <span className="shrink-0 rounded-md bg-orange/12 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-orange">
                {activeChapter.shortTitle}
              </span>
              <span className="truncate font-medium text-stone-700">
                {activeChapter.caption}
              </span>
            </div>

            <span className="hidden items-center gap-1.5 font-mono text-[10px] font-semibold text-success sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              Gmail Connected
            </span>
          </div>

          {/* Mobile / Tablet Compact Chapter Strip */}
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 lg:hidden">
            {CHAPTERS.map((chapter) => {
              const isActive = chapter.id === activeChapter.id
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => jumpToChapter(chapter)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold transition-colors ${
                    isActive
                      ? "bg-orange text-stone-50!"
                      : "border border-card-border bg-card text-stone-600"
                  }`}
                >
                  {chapter.tabLabel}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </>
  )

  if (isExpanded && typeof document !== "undefined") {
    return (
      <>
        <div
          aria-hidden="true"
          className="aspect-16/10 max-h-145 w-full rounded-2xl border border-card-border bg-card/50 sm:aspect-video"
        />
        {createPortal(
          <div
            className="fixed inset-0 z-70 flex items-center justify-center bg-stone-900/30 p-3 backdrop-blur-xs sm:p-6"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setIsExpanded(false)
              }
            }}
          >
            {playerShell}
          </div>,
          document.body,
        )}
      </>
    )
  }

  return <div className="hero-spec-panel w-full">{playerShell}</div>
}
