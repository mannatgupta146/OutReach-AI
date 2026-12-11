"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, BarChart3, Download, PieChart } from "lucide-react"

type TimeHorizon = "day" | "week" | "month"

const VELOCITY_SERIES: Record<
  TimeHorizon,
  { label: string; heightPct: number; active?: boolean }[]
> = {
  day: [
    { label: "D-6", heightPct: 28 },
    { label: "D-5", heightPct: 45 },
    { label: "D-4", heightPct: 34 },
    { label: "D-3", heightPct: 68 },
    { label: "D-2", heightPct: 52 },
    { label: "D-1", heightPct: 86 },
    { label: "Today", heightPct: 74, active: true },
  ],
  week: [
    { label: "W1", heightPct: 35 },
    { label: "W2", heightPct: 48 },
    { label: "W3", heightPct: 62 },
    { label: "W4", heightPct: 54 },
    { label: "W5", heightPct: 78 },
    { label: "W6", heightPct: 90, active: true },
  ],
  month: [
    { label: "Jul", heightPct: 32 },
    { label: "Aug", heightPct: 46 },
    { label: "Sep", heightPct: 58 },
    { label: "Oct", heightPct: 72 },
    { label: "Nov", heightPct: 84 },
    { label: "Dec", heightPct: 92, active: true },
  ],
}

const ROLE_MIX: readonly { role: string; share: number; color: string }[] = [
  { role: "Fullstack Engineer", share: 42, color: "bg-orange" },
  { role: "Frontend Developer", share: 26, color: "bg-stone-800" },
  { role: "Backend Engineer", share: 20, color: "bg-stone-500" },
  { role: "UI/UX Designer", share: 12, color: "bg-stone-300" },
]

/**
 * Showcases OutReach AI's real Analytics workspace features:
 * Day/Week/Month sent-date velocity, normalized Role Distribution and 2-Page PDF export.
 */
export default function AnalyticsShowcase() {
  const [horizon, setHorizon] = useState<TimeHorizon>("week")
  const bars = VELOCITY_SERIES[horizon]

  return (
    <section
      id="analytics"
      className="animate-on-scroll scroll-mt-20 bg-background px-6 py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Real Analytics Feature Summary */}
          <div className="lg:col-span-5">
            <p className="mb-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-orange">
              Campaign Analytics
            </p>
            <h2 className="mb-4 text-3xl font-extrabold tracking-tight text-stone-900 md:text-4xl">
              Track sending velocity, role mix and export PDF reports.
            </h2>
            <p className="mb-6 text-sm leading-relaxed text-stone-600 sm:text-base">
              Every dispatched email logs its true timestamp and normalized role
              bucket in MongoDB so you always see outreach volume without losing
              older history to edits.
            </p>

            <div className="mb-7 space-y-3">
              <div className="flex items-start gap-3 rounded-xl border border-card-border bg-card p-3.5">
                <BarChart3 className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
                <p className="text-xs leading-relaxed text-stone-600">
                  <strong className="text-stone-900">
                    Day, Week &amp; Month Velocity:
                  </strong>{" "}
                  Click any bar to filter matching recipients by exact sent
                  period, search contacts or sort chronologically.
                </p>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-card-border bg-card p-3.5">
                <PieChart className="mt-0.5 h-4 w-4 shrink-0 text-stone-700" />
                <p className="text-xs leading-relaxed text-stone-600">
                  <strong className="text-stone-900">
                    Unified Role Distribution:
                  </strong>{" "}
                  Aggregates title variants into canonical disciplines alongside
                  open, reply and delivery KPIs.
                </p>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-card-border bg-card p-3.5">
                <Download className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p className="text-xs leading-relaxed text-stone-600">
                  <strong className="text-stone-900">
                    Filtered 2-Page PDF Export:
                  </strong>{" "}
                  Export clean summary reports across 1 Day, 1 Week, 1 Month,
                  All Time or custom date ranges.
                </p>
              </div>
            </div>

            <Link
              href="/analytics"
              className="inline-flex items-center gap-2 rounded-xl border border-card-border bg-card px-5 py-3 text-sm font-bold text-stone-800 shadow-xs transition-colors hover:border-stone-300 hover:text-orange"
            >
              Open Analytics Workspace <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Right Column: Interactive Velocity & Role Distribution Preview */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-card-border bg-card p-6 shadow-[0_20px_50px_-26px_rgba(28,25,23,0.12)] sm:p-7">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-card-border pb-4">
                <div>
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-stone-400">
                    Sending Velocity Preview
                  </span>
                  <h3 className="text-base font-extrabold text-stone-900">
                    Sent Pitches &amp; Role Breakdown
                  </h3>
                </div>

                {/* Interactive Timeframe Toggle */}
                <div className="inline-flex items-center rounded-xl border border-card-border bg-background p-1 text-xs font-bold">
                  {(["day", "week", "month"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setHorizon(mode)}
                      className={`rounded-lg px-3 py-1 capitalize transition-colors ${
                        horizon === mode
                          ? "bg-orange text-white! shadow-2xs"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {/* Clean Baseline Bar Chart matching Analytics style */}
              <div className="mb-6 rounded-xl border border-card-border bg-background/60 p-4">
                <div className="flex h-36 items-end gap-2.5 px-1">
                  {bars.map((bar) => (
                    <div
                      key={bar.label}
                      className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                    >
                      <div className="flex w-full flex-1 items-end justify-center">
                        <div
                          className={`w-full max-w-9 rounded-t-lg transition-all duration-300 ${
                            bar.active
                              ? "bg-orange shadow-xs"
                              : "bg-stone-300/80 hover:bg-stone-400/90"
                          }`}
                          style={{ height: `${bar.heightPct}%` }}
                        />
                      </div>
                      <span
                        className={`font-mono text-[10px] font-semibold whitespace-nowrap ${
                          bar.active ? "text-orange" : "text-stone-500"
                        }`}
                      >
                        {bar.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Role Distribution Strip + Export Tag */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-center">
                <div className="space-y-2 sm:col-span-8">
                  <span className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-stone-400">
                    Role Mix Aggregation
                  </span>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                    {ROLE_MIX.map((item) => (
                      <div
                        key={item.role}
                        className={item.color}
                        style={{ width: `${item.share}%` }}
                        title={`${item.role}: ${item.share}%`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                    {ROLE_MIX.map((item) => (
                      <span
                        key={item.role}
                        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-stone-600"
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${item.color}`}
                        />
                        {item.role}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-start sm:col-span-4 sm:justify-end">
                  <div className="rounded-xl border border-dashed border-card-border bg-background px-3.5 py-2.5 text-left sm:text-right">
                    <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-orange">
                      PDF Ready
                    </span>
                    <span className="text-xs font-semibold text-stone-700">
                      2-Page Summary
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
