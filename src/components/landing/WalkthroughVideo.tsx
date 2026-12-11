"use client"

import { useEffect, useRef, useState } from "react"
import {
  BarChart3,
  Check,
  ChevronDown,
  FileText,
  Image as ImageIcon,
  Keyboard,
  Link2,
  Mail,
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
  shortTitle: string
  caption: string
  startMs: number
  endMs: number
}

const TOTAL_DURATION_MS = 30000

const CHAPTERS: readonly ChapterSpec[] = [
  {
    id: 0,
    shortTitle: "01 Profile & PDFs",
    caption: "Add your phone number, social links and default or role-specific resume PDFs.",
    startMs: 0,
    endMs: 5000,
  },
  {
    id: 1,
    shortTitle: "02 Add Leads",
    caption: "Add leads manually, from Image/PDF OCR or by pasting a raw job description.",
    startMs: 5000,
    endMs: 10000,
  },
  {
    id: 2,
    shortTitle: "03 AI Models",
    caption: "Choose any primary AI engine across OpenRouter, Gemini, Groq, Cohere or Mistral.",
    startMs: 10000,
    endMs: 15000,
  },
  {
    id: 3,
    shortTitle: "04 Smart Route",
    caption: "Saved roles reuse templates with 0 AI tokens; new roles generate live via AI.",
    startMs: 15000,
    endMs: 20000,
  },
  {
    id: 4,
    shortTitle: "05 Gmail Send",
    caption: "Auto-attaches your role PDF, includes phone & links in signature and sends via Gmail.",
    startMs: 20000,
    endMs: 25000,
  },
  {
    id: 5,
    shortTitle: "06 Analytics",
    caption: "Track every dispatched email in Analytics across Day/Week/Month charts & 2-Page PDF.",
    startMs: 25000,
    endMs: 30000,
  },
]

const SAMPLE_PASTED_POST =
  "HIRING | FULL STACK DEVELOPER · Example Corp\nAlso hiring: AI Integration Engineer\nApply: alex.k@example.com"

function formatClock(ms: number): string {
  const sec = Math.min(30, Math.floor(ms / 1000))
  return `00:${sec.toString().padStart(2, "0")}`
}

interface CameraState {
  scale: number
  xPct: number
  yPct: number
}

interface CursorPose {
  x: number
  y: number
  clicking: boolean
}

function getCameraForScene(sceneId: number, tMs: number): CameraState {
  // Subtle non-clipping cinema zoom/pan that keeps full cards and top app bar readable
  if (sceneId === 0) {
    if (tMs < 700) return { scale: 1, xPct: 0, yPct: 0 }
    if (tMs < 2450) return { scale: 1.05, xPct: 2.2, yPct: 0 }
    if (tMs < 4300) return { scale: 1.05, xPct: -2.2, yPct: 0 }
    return { scale: 1, xPct: 0, yPct: 0 }
  }
  if (sceneId === 1) {
    if (tMs < 650) return { scale: 1, xPct: 0, yPct: 0 }
    if (tMs < 2100) return { scale: 1.06, xPct: -2.5, yPct: 2 }
    if (tMs < 4300) return { scale: 1.05, xPct: -1, yPct: -1.5 }
    return { scale: 1, xPct: 0, yPct: 0 }
  }
  if (sceneId === 2) {
    if (tMs < 650) return { scale: 1, xPct: 0, yPct: 0 }
    if (tMs < 4300) return { scale: 1.07, xPct: 0, yPct: -1.5 }
    return { scale: 1.01, xPct: 0, yPct: 0 }
  }
  if (sceneId === 3) {
    if (tMs < 750) return { scale: 1, xPct: 0, yPct: 0 }
    if (tMs < 2600) return { scale: 1.05, xPct: 2.2, yPct: 0 }
    if (tMs < 4400) return { scale: 1.05, xPct: -2.2, yPct: 0 }
    return { scale: 1, xPct: 0, yPct: 0 }
  }
  if (sceneId === 4) {
    if (tMs < 1400) return { scale: 1.03, xPct: 1.5, yPct: 0 }
    if (tMs < 4100) return { scale: 1.06, xPct: -2.5, yPct: -2 }
    return { scale: 1.01, xPct: 0, yPct: 0 }
  }
  if (tMs < 900) return { scale: 1, xPct: 0, yPct: 0 }
  if (tMs < 3800) return { scale: 1.05, xPct: 1, yPct: -1 }
  return { scale: 1, xPct: 0, yPct: 0 }
}

function getCursorForScene(sceneId: number, tMs: number): CursorPose {
  if (sceneId === 0) {
    if (tMs < 1400) return { x: 28, y: 40, clicking: false }
    if (tMs < 2100) return { x: 28, y: 66, clicking: tMs > 1700 } // clicks Add Link
    if (tMs < 3600) return { x: 74, y: 52, clicking: tMs > 3150 && tMs < 3500 } // attaches Resume PDF
    return { x: 82, y: 78, clicking: tMs > 3950 && tMs < 4300 } // saves
  }
  if (sceneId === 1) {
    if (tMs < 850) return { x: 24, y: 26, clicking: false }
    if (tMs < 1450) return { x: 46, y: 26, clicking: false }
    if (tMs < 1850) return { x: 70, y: 26, clicking: tMs > 1600 }
    if (tMs < 3500) return { x: 48, y: 54, clicking: false }
    return { x: 80, y: 80, clicking: tMs > 3950 && tMs < 4350 }
  }
  if (sceneId === 2) {
    if (tMs < 1050) return { x: 50, y: 22, clicking: tMs > 750 }
    if (tMs < 2000) return { x: 50, y: 42, clicking: false }
    if (tMs < 2800) return { x: 50, y: 58, clicking: false }
    if (tMs < 3800) return { x: 50, y: 72, clicking: tMs > 3450 }
    return { x: 54, y: 24, clicking: false }
  }
  if (sceneId === 3) {
    if (tMs < 2200) return { x: 27, y: 52, clicking: tMs > 1800 }
    return { x: 73, y: 54, clicking: tMs > 3800 && tMs < 4150 }
  }
  if (sceneId === 4) {
    if (tMs < 1300) return { x: 34, y: 62, clicking: false } // shows phone + links in signature
    return { x: 82, y: 79, clicking: tMs > 2300 && tMs < 2700 }
  }
  if (tMs < 1400) return { x: 74, y: 22, clicking: tMs > 1100 }
  if (tMs < 3000) return { x: 45, y: 76, clicking: false }
  return { x: 86, y: 22, clicking: false }
}

/**
 * Silent 60fps motion-choreographed product walkthrough player covering
 * phone/links/resumes setup, input modes, 5-provider selection, 0-token routing,
 * Gmail dispatch and Analytics tracking with a matching downloadable WebM export.
 */
export default function WalkthroughVideo({
  autoStart = true,
}: {
  autoStart?: boolean
}) {
  const [elapsedMs, setElapsedMs] = useState(0)
  const [isPlaying, setIsPlaying] = useState(true)
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5>(1)
  const rafRef = useRef<number | null>(null)
  const lastFrameRef = useRef<number | null>(null)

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
  const camera = getCameraForScene(activeChapter.id, sceneElapsed)
  const cursor = getCursorForScene(activeChapter.id, sceneElapsed)

  // Chapter 1 typewriter progression
  const typedChars =
    activeChapter.id === 1 && sceneElapsed > 2000
      ? Math.min(
          SAMPLE_PASTED_POST.length,
          Math.floor(((sceneElapsed - 2000) / 1400) * SAMPLE_PASTED_POST.length),
        )
      : activeChapter.id === 1
        ? 0
        : SAMPLE_PASTED_POST.length
  const typedText = SAMPLE_PASTED_POST.slice(0, typedChars)

  // Chapter 2 dropdown flags
  const menuOpen =
    activeChapter.id === 2 && sceneElapsed >= 950 && sceneElapsed < 3950
  const selectedProvider =
    activeChapter.id === 2 && sceneElapsed >= 3600
      ? AI_PROVIDERS[0]
      : AI_PROVIDERS[1]
  const hoveredProviderIdx =
    sceneElapsed < 1950 ? 1 : sceneElapsed < 2750 ? 2 : 0

  // Chapter 4 sent state
  const emailDispatched = activeChapter.id === 4 && sceneElapsed >= 2450

  const handleSeekBar = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)),
    )
    setElapsedMs(ratio * TOTAL_DURATION_MS)
  }

  const jumpToChapter = (chapter: ChapterSpec) => {
    setElapsedMs(chapter.startMs + 60)
    setIsPlaying(true)
  }

  return (
    <div className="hero-spec-panel mx-auto w-full">
      {/* Sleek Dark Cinema Frame */}
      <div className="overflow-hidden rounded-2xl border border-stone-800/90 bg-stone-950 p-2 shadow-[0_32px_90px_-28px_rgba(28,25,23,0.45)] sm:p-2.5">
        <div className="relative aspect-16/10 max-h-[calc(100vh-158px)] w-full overflow-hidden rounded-xl border border-stone-200/75 bg-background sm:aspect-video">
          {/* Soft Dotted Background Inside Simulated Viewport */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-50"
            style={{
              backgroundImage: "radial-gradient(#e4dfd3 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          />

          {/* Camera Layer: Smooth Zoom & Pan Choreography */}
          <div
            className="relative z-10 h-full w-full origin-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
            style={{
              transform: `scale(${camera.scale}) translate3d(${camera.xPct}%, ${camera.yPct}%, 0)`,
            }}
          >
            {/* Compact App Header Inside Stage */}
            <div className="flex items-center justify-between border-b border-card-border bg-card/90 px-4 py-2 backdrop-blur-xs sm:px-5">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-orange">
                  <Send className="h-3 w-3 text-white!" strokeWidth={2.4} />
                </span>
                <span className="text-xs font-black tracking-tight text-stone-900">
                  OUTREACH AI
                </span>
                <span className="hidden rounded-md bg-secondary px-2 py-0.5 font-mono text-[9.5px] font-semibold text-stone-500 sm:inline-block">
                  {activeChapter.id === 0
                    ? "/settings · Profile, Links & Resumes"
                    : activeChapter.id === 1
                      ? "/dashboard · Add Leads"
                      : activeChapter.id === 2
                        ? "AI Engine Switcher"
                        : activeChapter.id === 3
                          ? "Template vs AI Routing"
                          : activeChapter.id === 4
                            ? "/contacts · Composer"
                            : "/analytics · Velocity"}
                </span>
              </div>

              <div className="flex items-center gap-2 font-mono text-[10px]">
                <span className="hidden items-center gap-1 rounded-full bg-success/12 px-2 py-0.5 font-bold text-success sm:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-success" />
                  Gmail Connected
                </span>
                <span className="rounded-full bg-secondary px-2 py-0.5 font-semibold text-stone-600">
                  Visual Guide
                </span>
              </div>
            </div>

            {/* SCENE STAGE */}
            <div className="relative h-[calc(100%-37px)] w-full p-4 pb-14 sm:p-6 sm:pb-16">
              {/* CHAPTER 0: PHONE NUMBER, PROFILE LINKS & DEFAULT/ROLE RESUME PDFS */}
              {activeChapter.id === 0 && (
                <div className="mx-auto grid h-full max-w-5xl grid-cols-1 items-center gap-3 sm:grid-cols-12 sm:gap-4">
                  {/* Left: Phone Number & Social Links */}
                  <div
                    className={`flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs transition-all duration-300 sm:col-span-6 ${
                      sceneElapsed >= 700 && sceneElapsed < 2450
                        ? "border-orange/60 ring-2 ring-orange/15"
                        : "border-card-border"
                    }`}
                  >
                    <div>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-orange">
                        Signature Credentials
                      </span>
                      <h4 className="mt-0.5 text-sm font-extrabold text-stone-900">
                        Add Phone Number &amp; Profile Links
                      </h4>
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-card-border bg-background px-3 py-2">
                      <span className="inline-flex items-center gap-2 font-mono text-[11px] text-stone-800">
                        <Phone className="h-3.5 w-3.5 text-orange" />
                        +91 98765 43210
                      </span>
                      <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-stone-600">
                        Edit-Locked
                      </span>
                    </div>

                    <div className="space-y-1.5 rounded-lg border border-card-border bg-background p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-stone-500">
                          <Link2 className="h-3 w-3 text-primary" />
                          Signature Links
                        </span>
                        <span className="rounded bg-orange/12 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-orange">
                          Auto-Appended
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {[
                          "GitHub",
                          "LinkedIn",
                          "Portfolio",
                          ...(sceneElapsed > 1750 ? ["Custom URL ✓"] : []),
                        ].map((lnk) => (
                          <span
                            key={lnk}
                            className="rounded-md border border-card-border bg-card px-2 py-0.5 font-mono text-[10px] font-semibold text-stone-700"
                          >
                            {lnk}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-lg border border-dashed border-card-border bg-background/70 px-3 py-2 font-mono text-[10px] leading-relaxed text-stone-600">
                      <span className="block font-bold text-stone-800">
                        Email Footer Preview:
                      </span>
                      Best regards, Your Name · +91 98765 43210 · Clickable Links
                    </div>
                  </div>

                  {/* Right: Attach Default Resume PDF + Role-Specific Resumes */}
                  <div
                    className={`flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs transition-all duration-300 sm:col-span-6 ${
                      sceneElapsed >= 2450
                        ? "border-orange/60 ring-2 ring-orange/15"
                        : "border-card-border"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary">
                        Resume Attachments
                      </span>
                      <span className="rounded-md bg-success/12 px-2 py-0.5 font-mono text-[9.5px] font-bold text-success">
                        Stored in MongoDB
                      </span>
                    </div>

                    <div className="space-y-2 text-[11px]">
                      <div className="flex items-center justify-between rounded-lg border border-card-border bg-background p-2.5">
                        <span className="inline-flex items-center gap-2 font-semibold text-stone-800">
                          <FileText className="h-3.5 w-3.5 text-primary" />
                          Default_Resume.pdf
                        </span>
                        <span className="rounded bg-success/12 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-success">
                          Attached ✓
                        </span>
                      </div>

                      <div
                        className={`flex items-center justify-between rounded-lg border p-2.5 transition-all duration-300 ${
                          sceneElapsed > 3250
                            ? "border-success/50 bg-success/5"
                            : "border-dashed border-orange/45 bg-orange/5"
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 font-semibold text-stone-800">
                          <FileText className="h-3.5 w-3.5 text-orange" />
                          FullStack_Resume.pdf
                        </span>
                        <span className="rounded bg-card px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-orange">
                          {sceneElapsed > 3250 ? "Role PDF ✓" : "Attach PDF"}
                        </span>
                      </div>

                      <div className="rounded-lg border border-card-border bg-background/80 p-2.5 text-[10.5px] text-stone-600">
                        Role Template Subject:{" "}
                        <strong className="font-mono text-stone-800">
                          [Target Role] at [Company] - Your Name
                        </strong>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-dashed border-card-border pt-2.5">
                      <span className="font-mono text-[10px] text-stone-500">
                        Role PDF overrides Default on match
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[10.5px] font-bold transition-colors ${
                          sceneElapsed > 4050
                            ? "bg-success text-stone-50!"
                            : "bg-orange text-stone-50!"
                        }`}
                      >
                        {sceneElapsed > 4050 ? (
                          <>
                            <Check className="h-3 w-3" /> Saved
                          </>
                        ) : (
                          "Save Settings"
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* CHAPTER 1: CHOOSE HOW TO ADD LEADS (MANUAL | IMAGE/PDF | DESCRIPTION) */}
              {activeChapter.id === 1 && (
                <div className="flex h-full items-center justify-center">
                  <div className="w-full max-w-4xl rounded-xl border border-card-border bg-card p-4 shadow-sm sm:p-5">
                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-stone-500">
                        Choose Input Method
                      </span>
                      <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold text-stone-600">
                        Manual · Image/PDF · Description
                      </span>
                    </div>

                    <div className="mb-3.5 grid grid-cols-3 gap-2.5">
                      <div
                        className={`flex items-center gap-2 rounded-xl border p-2.5 transition-all duration-300 ${
                          sceneElapsed < 1000
                            ? "border-orange bg-orange/6"
                            : "border-card-border bg-background/70"
                        }`}
                      >
                        <Keyboard className="h-4 w-4 shrink-0 text-stone-600" />
                        <div className="min-w-0">
                          <span className="block truncate text-[11px] font-bold text-stone-900">
                            Manual Entry
                          </span>
                          <span className="block truncate text-[9.5px] text-stone-500">
                            Email &amp; MX check
                          </span>
                        </div>
                      </div>

                      <div
                        className={`flex items-center gap-2 rounded-xl border p-2.5 transition-all duration-300 ${
                          sceneElapsed >= 1000 && sceneElapsed < 1700
                            ? "border-orange bg-orange/6"
                            : "border-card-border bg-background/70"
                        }`}
                      >
                        <ImageIcon className="h-4 w-4 shrink-0 text-stone-600" />
                        <div className="min-w-0">
                          <span className="block truncate text-[11px] font-bold text-stone-900">
                            Image / PDF
                          </span>
                          <span className="block truncate text-[9.5px] text-stone-500">
                            Screenshot OCR
                          </span>
                        </div>
                      </div>

                      <div
                        className={`flex items-center gap-2 rounded-xl border p-2.5 transition-all duration-300 ${
                          sceneElapsed >= 1700
                            ? "border-orange bg-orange/12 shadow-2xs"
                            : "border-card-border bg-background/70"
                        }`}
                      >
                        <Upload className="h-4 w-4 shrink-0 text-orange" />
                        <div className="min-w-0">
                          <span className="block truncate text-[11px] font-bold text-stone-900">
                            Description
                          </span>
                          <span className="block truncate text-[9.5px] text-orange">
                            {sceneElapsed >= 1800 ? "Selected ✓" : "Paste raw post"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-card-border bg-background p-3">
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold text-stone-400">
                          RAW JOB POST
                        </span>
                        {typedChars > 35 && (
                          <span className="rounded bg-orange/12 px-2 py-0.5 font-mono text-[9.5px] font-bold text-orange">
                            1 email · 2 roles detected
                          </span>
                        )}
                      </div>
                      <pre className="min-h-14 whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-stone-700">
                        {typedText || "Select an input method to add recruiter leads..."}
                      </pre>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-mono text-[10px] text-stone-500">
                      Zero manual formatting needed
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[11px] font-bold transition-colors duration-300 ${
                        sceneElapsed >= 4100
                          ? "bg-success text-stone-50!"
                          : "bg-orange text-stone-50!"
                      }`}
                    >
                      {sceneElapsed >= 4100 ? (
                        <>
                          <Check className="h-3 w-3" /> Leads Extracted
                        </>
                      ) : (
                        "Extract Leads"
                      )}
                    </span>
                  </div>
                </div>
                </div>
              )}

              {/* CHAPTER 2: CHOOSE ANY AI MODEL FROM ALL 5 PROVIDERS */}
              {activeChapter.id === 2 && (
                <div className="relative mx-auto flex h-full max-w-xl flex-col items-center justify-start pt-2">
                  <div className="flex w-full items-center justify-between rounded-xl border border-card-border bg-card px-4 py-2.5 shadow-xs">
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-stone-500">
                      Primary AI Engine
                    </span>

                    <div className="inline-flex items-center gap-2 rounded-xl border border-card-border bg-background px-3 py-1.5 text-xs font-bold text-stone-900 shadow-2xs">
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
                    className={`mt-2 w-full overflow-hidden rounded-xl border border-card-border bg-card shadow-xl transition-all duration-300 ${
                      menuOpen || sceneElapsed >= 3950
                        ? "translate-y-0 opacity-100"
                        : "-translate-y-2 opacity-40"
                    }`}
                  >
                    <div className="divide-y divide-card-border">
                      {AI_PROVIDERS.map((provider, idx) => {
                        const isPicked =
                          (menuOpen && idx === hoveredProviderIdx) ||
                          (!menuOpen && sceneElapsed >= 3600 && provider.id === "openrouter")
                        return (
                          <div
                            key={provider.id}
                            className={`flex items-center justify-between px-4 py-2 transition-colors ${
                              isPicked ? "bg-orange/8" : "bg-card"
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
                              <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[9px] font-bold text-stone-500">
                                {provider.badge}
                              </span>
                              {provider.id === selectedProvider.id && (
                                <Check className="h-3.5 w-3.5 text-orange" />
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* CHAPTER 3: SAVED ROLE (0 AI TOKENS) VS DYNAMIC AI GENERATION */}
              {activeChapter.id === 3 && (
                <div className="mx-auto grid h-full max-w-5xl grid-cols-1 items-center gap-3 sm:grid-cols-2 sm:gap-4">
                  <div
                    className={`flex flex-col gap-3 rounded-xl border bg-card p-4 transition-all duration-500 ${
                      sceneElapsed >= 750 && sceneElapsed < 2600
                        ? "border-success/60 shadow-md ring-2 ring-success/15"
                        : "border-card-border shadow-xs"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-success">
                        <Zap className="h-3 w-3" /> Saved Role Match
                      </span>
                      <span className="rounded-full bg-success/12 px-2.5 py-0.5 font-mono text-[10px] font-bold text-success">
                        0 AI Tokens Used
                      </span>
                    </div>

                    <div className="rounded-lg border border-card-border bg-background p-3 text-xs">
                      <div className="flex items-center justify-between font-bold text-stone-900">
                        <span>Full Stack Developer</span>
                        <span className="text-[10px] text-success">100% Match</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-stone-600">
                        Reuses your saved Settings template and attaches{" "}
                        <strong className="text-stone-800">FullStack_Resume.pdf</strong>.
                      </p>
                    </div>

                    <div className="rounded-lg border border-dashed border-card-border bg-background/70 p-2.5 text-[11px] leading-relaxed text-stone-600">
                      <p className="font-semibold text-stone-800">Hi Alex K,</p>
                      <p className="mt-0.5">
                        I am writing regarding your Full Stack Developer opening at
                        Example Corp. My template proof &amp; links populate
                        instantly without LLM calls.
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-dashed border-card-border pt-2 font-mono text-[10px] text-stone-500">
                      <span>alex.k@example.com</span>
                      <span className="font-bold text-success">0ms · Template Used</span>
                    </div>
                  </div>

                  <div
                    className={`flex flex-col gap-3 rounded-xl border bg-card p-4 transition-all duration-500 ${
                      sceneElapsed >= 2600
                        ? "border-orange/60 shadow-md ring-2 ring-orange/15"
                        : "border-card-border shadow-xs"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-orange">
                        <Sparkles className="h-3 w-3" /> Dynamic / New Role
                      </span>
                      <span className="rounded-full bg-orange/12 px-2.5 py-0.5 font-mono text-[10px] font-bold text-orange">
                        AI Generates Pitch
                      </span>
                    </div>

                    <div className="rounded-lg border border-card-border bg-background p-3 text-xs">
                      <div className="flex items-center justify-between font-bold text-stone-900">
                        <span>AI Integration Engineer</span>
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-orange">
                          {AI_PROVIDERS[0].name}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-stone-600">
                        Drafts tailored prose under 150 words and attaches{" "}
                        <strong className="text-stone-800">Default_Resume.pdf</strong>.
                      </p>
                    </div>

                    <div className="rounded-lg border border-dashed border-card-border bg-background/70 p-2.5 text-[11px] leading-relaxed text-stone-600">
                      <p className="font-semibold text-stone-800">Hi there,</p>
                      <p className="mt-0.5">
                        I noticed your AI Integration Engineer post and adapted my
                        LLM workflow experience for your project team.
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-dashed border-card-border pt-2 font-mono text-[10px] text-stone-500">
                      <span>user@gmail.example</span>
                      <span className="font-bold text-orange">Auto Cascade</span>
                    </div>
                  </div>
                </div>
              )}

              {/* CHAPTER 4: COMPOSER WITH SIGNATURE PHONE, LINKS, PDF & GMAIL DISPATCH */}
              {activeChapter.id === 4 && (
                <div className="flex h-full items-center justify-center">
                  <div className="w-full max-w-4xl rounded-xl border border-card-border bg-card p-4 shadow-sm sm:p-5">
                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-card-border pb-2 text-xs">
                      <span className="font-bold text-stone-900">
                        Subject: Full Stack Developer at Example Corp - Your Name
                      </span>
                      <span className="inline-flex items-center gap-1 rounded bg-success/12 px-2 py-0.5 font-mono text-[9.5px] font-bold text-success">
                        <FileText className="h-3 w-3" />
                        FullStack_Resume.pdf attached
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[11px] leading-relaxed text-stone-600">
                      <p className="font-semibold text-stone-800">Hi Alex K,</p>
                      <p>
                        I noticed Example Corp is hiring a Full Stack Developer
                        and wanted to share my work building Next.js, TypeScript
                        and MongoDB systems. My resume is attached—would you be
                        open to exploring next steps?
                      </p>
                      <div className="rounded-lg border border-dashed border-card-border bg-background/80 px-2.5 py-1.5 font-mono text-[10px] text-stone-700">
                        <span className="block font-semibold text-stone-900">
                          Best regards, Your Name · +91 98765 43210
                        </span>
                        <span className="block text-primary">
                          GitHub · LinkedIn · Portfolio
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-card-border pt-2.5">
                    <div className="flex items-center gap-2 font-mono text-[10px] text-stone-500">
                      <span className="inline-flex items-center gap-1 rounded bg-secondary px-2 py-0.5">
                        <ShieldCheck className="h-3 w-3 text-success" />
                        Idempotent Lock
                      </span>
                      <span>5s batch delay</span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[11px] font-bold transition-all duration-300 ${
                        emailDispatched
                          ? "bg-success text-stone-50!"
                          : "bg-orange text-stone-50!"
                      }`}
                    >
                      {emailDispatched ? (
                        <>
                          <Mail className="h-3 w-3" /> Email Sent via Gmail
                        </>
                      ) : (
                        <>
                          <Send className="h-3 w-3" /> Send Email
                        </>
                      )}
                    </span>
                  </div>
                </div>
                </div>
              )}

              {/* CHAPTER 5: SEE SENT EMAIL LIVE IN ANALYTICS + PDF EXPORT */}
              {activeChapter.id === 5 && (
                <div className="flex h-full flex-col justify-between gap-2.5 rounded-xl border border-card-border bg-card p-3.5 shadow-sm sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-card-border pb-2">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-orange" />
                      <span className="text-xs font-extrabold text-stone-900">
                        Analytics · Live Sent Tracking
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="inline-flex rounded-lg border border-card-border bg-background p-0.5 text-[10px] font-bold">
                        {["Day", "Week", "Month"].map((tab) => (
                          <span
                            key={tab}
                            className={`rounded-md px-2 py-0.5 transition-colors ${
                              tab === (sceneElapsed > 1250 ? "Week" : "Day")
                                ? "bg-orange text-stone-50!"
                                : "text-stone-500"
                            }`}
                          >
                            {tab}
                          </span>
                        ))}
                      </div>
                      <span className="rounded-lg border border-card-border bg-background px-2.5 py-1 font-mono text-[10px] font-bold text-stone-700">
                        2-Page PDF
                      </span>
                    </div>
                  </div>

                  <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-12">
                    <div className="flex items-end gap-2 rounded-xl border border-card-border bg-background/70 p-2.5 sm:col-span-7">
                      {(sceneElapsed > 1250
                        ? [34, 48, 58, 64, 74, 88, 96]
                        : [26, 38, 52, 40, 68, 56, 84]
                      ).map((h, i) => (
                        <div
                          key={i}
                          className="flex h-full flex-1 items-end justify-center"
                        >
                          <div
                            className={`w-full rounded-t-md transition-all duration-500 ${
                              i === 6 ? "bg-orange" : "bg-stone-300"
                            }`}
                            style={{ height: `${h}%` }}
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-col justify-between rounded-xl border border-card-border bg-background/70 p-2.5 text-[10px] sm:col-span-5">
                      <span className="font-mono font-bold uppercase tracking-wider text-stone-400">
                        Recent Sent Log
                      </span>
                      <div className="rounded-lg border border-orange/35 bg-card p-2 shadow-2xs">
                        <div className="flex items-center justify-between font-bold text-stone-900">
                          <span className="truncate">Alex K · Example Corp</span>
                          <span className="rounded bg-success/12 px-1.5 py-0.5 font-mono text-[9px] text-success">
                            Sent
                          </span>
                        </div>
                        <span className="block truncate font-mono text-[9.5px] text-stone-500">
                          Full Stack Developer · 0 AI tokens
                        </span>
                      </div>
                      <div className="rounded-lg border border-card-border bg-card p-2">
                        <div className="flex items-center justify-between font-bold text-stone-800">
                          <span className="truncate">Hiring Team · Direct</span>
                          <span className="rounded bg-success/12 px-1.5 py-0.5 font-mono text-[9px] text-success">
                            Sent
                          </span>
                        </div>
                        <span className="block truncate font-mono text-[9.5px] text-stone-500">
                          AI Integration Engineer · AI Draft
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Animated Cursor Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-30 transition-all duration-500 ease-out"
            style={{
              left: `${cursor.x}%`,
              top: `${cursor.y}%`,
              transform: `translate(-4px, -4px) scale(${cursor.clicking ? 0.85 : 1})`,
            }}
          >
            {cursor.clicking && (
              <span className="absolute -top-2 -left-2 h-7 w-7 animate-ping rounded-full bg-orange/40" />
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

          {/* Minimal Lower-Third Silent Walkthrough Caption */}
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-4">
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-stone-800/15 bg-stone-900/92 px-3.5 py-1.5 text-center text-[11px] font-medium text-stone-50! shadow-lg backdrop-blur-md sm:text-xs">
              <span className="shrink-0 font-mono text-[10px] font-bold uppercase text-orange">
                {activeChapter.shortTitle}
              </span>
              <span className="truncate text-stone-100">{activeChapter.caption}</span>
            </div>
          </div>
        </div>

        {/* Video Scrubber & Interactive Chapter Controls */}
        <div className="mt-2 px-2 pb-1">
          {/* Synchronous GPU Progress Track with Exact Chapter Divisions */}
          <div
            role="slider"
            tabIndex={0}
            aria-label="Walkthrough video progress"
            aria-valuemin={0}
            aria-valuemax={30}
            aria-valuenow={Math.round(elapsedMs / 1000)}
            onClick={handleSeekBar}
            className="group relative mb-2.5 h-2 w-full cursor-pointer overflow-hidden rounded-full bg-stone-800"
          >
            <div
              className="h-full w-full origin-left rounded-full bg-orange will-change-transform"
              style={{
                transform: `scaleX(${Math.max(0, Math.min(1, progressPct / 100))})`,
              }}
            />
            {[16.666, 33.333, 50, 66.666, 83.333].map((markPct) => (
              <span
                key={markPct}
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-stone-950/75"
                style={{ left: `${markPct}%` }}
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                aria-label={isPlaying ? "Pause walkthrough" : "Play walkthrough"}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-stone-800 text-stone-100! transition-colors hover:bg-orange hover:text-white!"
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
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-stone-900 text-stone-300 transition-colors hover:bg-stone-800 hover:text-stone-50!"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <span className="font-mono text-[11px] font-medium text-stone-400">
                {formatClock(elapsedMs)} / 00:30
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {CHAPTERS.map((chapter) => {
                const isActive = chapter.id === activeChapter.id
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => jumpToChapter(chapter)}
                    className={`rounded-md px-2 py-1 font-mono text-[10px] font-semibold transition-colors ${
                      isActive
                        ? "bg-orange text-stone-50!"
                        : "bg-stone-900 text-stone-400 hover:bg-stone-800 hover:text-stone-200"
                    }`}
                  >
                    {chapter.shortTitle}
                  </button>
                )
              })}

              <button
                type="button"
                onClick={() => setPlaybackRate(playbackRate === 1 ? 1.5 : 1)}
                className="ml-1 rounded-md border border-stone-800 bg-stone-900 px-2 py-1 font-mono text-[10px] font-bold text-stone-200 transition-colors hover:border-stone-700 hover:text-stone-50!"
              >
                {playbackRate}x
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
