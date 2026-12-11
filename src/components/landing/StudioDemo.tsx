"use client"

import { useState } from "react"
import {
  Check,
  Edit2,
  Loader2,
  Paperclip,
  Play,
  RotateCw,
  Send,
} from "lucide-react"
import {
  extractRolesFromContext,
  formatOptimalSubject,
  inferCompanyFromEmail,
  isGenericCompany,
  isPersonalRecruiterName,
  resolveOptimalTargetRole,
  resolveRecruiterName,
} from "@/lib/roleUtils"

interface RoleOption {
  title: string
  keywords: readonly string[]
  proof: string
}

const ROLE_OPTIONS: readonly RoleOption[] = [
  {
    title: "Frontend Engineer",
    keywords: ["frontend", "front-end", "react", "next.js", "ui"],
    proof:
      "My background centers on building fast, responsive web interfaces using React, Next.js and TypeScript.",
  },
  {
    title: "Backend Developer",
    keywords: ["backend", "back-end", "node", "api", "postgres", "server"],
    proof:
      "I specialize in designing reliable Node.js APIs, clean database schemas and scalable backend services.",
  },
  {
    title: "Full Stack Developer",
    keywords: ["full stack", "fullstack", "full-stack"],
    proof:
      "I build production web applications end to end across Next.js, TypeScript, REST APIs and MongoDB.",
  },
  {
    title: "AI / ML Engineer",
    keywords: ["ai", "ml", "machine learning", "llm", "agent"],
    proof:
      "My work focuses on reliable LLM extraction pipelines, multi-provider routing and structured prompt systems.",
  },
]

interface QuickSample {
  id: "multirole" | "screenshot" | "direct"
  label: string
}

const QUICK_SAMPLES: readonly QuickSample[] = [
  { id: "multirole", label: "Multi-Role" },
  { id: "screenshot", label: "Screenshot OCR" },
  { id: "direct", label: "Direct Note" },
]

function articleForRole(roleTitle: string): string {
  return /^[AEIOU]/i.test(roleTitle.trim()) ? "an" : "a"
}

function buildPresetDescription(
  sampleId: QuickSample["id"],
  roleTitle: string,
): string {
  const article = articleForRole(roleTitle)
  if (sampleId === "multirole") {
    return "Example Corp is hiring across engineering! Open positions:\n- Frontend Engineer\n- Backend Developer\n- Full Stack Developer\n- AI / ML Engineer\nReach Talent Acquisition Team at alex.k@example.com with your resume."
  }
  if (sampleId === "screenshot") {
    return `WE ARE HIRING at Demo Company!\nPosition: ${roleTitle}\nSend your resume to careers@example.org.`
  }
  return `Looking for ${article} ${roleTitle} to help build workflows for an early project. Send your portfolio directly to user058@gmail.example.`
}

interface SimulatedResult {
  recruiter: string
  company: string
  email: string
  matchedRole: string
  totalDetected: number
  subject: string
  draft: string
}

function findBestProof(roleTitle: string, fallback: RoleOption): string {
  const lower = roleTitle.toLowerCase()
  const matched = ROLE_OPTIONS.find(
    (opt) =>
      opt.title.toLowerCase() === lower ||
      opt.keywords.some((kw) => lower.includes(kw)),
  )
  return (matched ?? fallback).proof
}

function analyzeDescription(
  rawText: string,
  preferredRoleTitle: string,
): SimulatedResult {
  const cleanText = rawText.trim()

  const emailMatch = cleanText.match(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
  )
  const email = emailMatch?.[0] ?? "careers@example.com"

  // Extract any explicit recruiter phrase then resolve through real name-certainty rules
  const recruiterMatch = cleanText.match(
    /(?:reach out to|contact|reach|email|send (?:your )?(?:resume|cv|profiles?|portfolio) (?:directly )?to)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/,
  )
  const recruiter = resolveRecruiterName(
    recruiterMatch?.[1]?.trim() ?? "",
    email,
    cleanText,
  )

  const leadingCompanyMatch = cleanText.match(
    /(?:^|[.!?\n]\s*)([A-Z][A-Za-z0-9]*(?:\s+[A-Z][A-Za-z0-9]*){0,2})\s+is\s+(?:hiring|looking|seeking|expanding)\b/,
  )
  const prepCompanyMatch = cleanText.match(
    /(?:at|join)\s+([A-Z][A-Za-z0-9]*(?:\s+[A-Z][A-Za-z0-9]*){0,2})(?=\s*[!.,:\n]|$|\s+(?:to|for|is|and|or))/,
  )
  const rawCompany = (
    leadingCompanyMatch?.[1] ??
    prepCompanyMatch?.[1] ??
    ""
  ).trim()
  const validCompany = !isGenericCompany(rawCompany, email) ? rawCompany : ""
  const inferredCompany = inferCompanyFromEmail(email, validCompany)
  const resolvedCompany =
    inferredCompany && inferredCompany !== "your company"
      ? inferredCompany
      : validCompany
  const isDirect =
    !resolvedCompany || isGenericCompany(resolvedCompany, email)
  const company = isDirect ? "Direct Opportunity" : resolvedCompany

  const preferredOption =
    ROLE_OPTIONS.find((r) => r.title === preferredRoleTitle) ?? ROLE_OPTIONS[0]

  const extractedRoles = extractRolesFromContext(cleanText)
  const matchedRole =
    resolveOptimalTargetRole({
      currentRole: extractedRoles[0] ?? "",
      rawContext: cleanText,
      profileTargetRole: preferredOption.title,
      profileBio: preferredOption.proof,
    }) || preferredOption.title

  const greeting = isPersonalRecruiterName(recruiter)
    ? `Hi ${recruiter},`
    : "Hi there,"

  const subject = formatOptimalSubject({
    targetRole: matchedRole,
    company: isDirect ? "" : company,
    candidateName: "Your Name",
  })

  const article = articleForRole(matchedRole)
  const proof = findBestProof(matchedRole, preferredOption)
  const opening = isDirect
    ? `I noticed you are looking for ${article} ${matchedRole} and wanted to reach out directly. ${proof}`
    : `I noticed ${company} is hiring ${article} ${matchedRole} and wanted to reach out directly. ${proof}`

  const closing = isDirect
    ? "I have attached my resume and would welcome the opportunity to discuss your team goals or complete an initial technical assessment. Would you be open to exploring next steps?"
    : `I have attached my resume and would welcome the opportunity to discuss how my background fits ${company} or complete an initial technical assessment. Would you be open to exploring next steps?`

  return {
    recruiter,
    company,
    email,
    matchedRole,
    totalDetected: extractedRoles.length,
    subject,
    draft: `${greeting}\n\n${opening}\n\n${closing}\n\nBest regards,\nYour Name`,
  }
}

function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

/**
 * Interactive OutReach AI workflow panel with locked layout geometry across presets,
 * clear fake placeholder leads and responsive role-based draft generation.
 */
export default function StudioDemo() {
  const [selectedRole, setSelectedRole] = useState<string>(
    ROLE_OPTIONS[0].title,
  )
  const [activeSampleId, setActiveSampleId] = useState<
    QuickSample["id"] | "custom"
  >("multirole")
  const [description, setDescription] = useState<string>(() =>
    buildPresetDescription("multirole", ROLE_OPTIONS[0].title),
  )
  const [simulated, setSimulated] = useState<SimulatedResult>(() =>
    analyzeDescription(
      buildPresetDescription("multirole", ROLE_OPTIONS[0].title),
      ROLE_OPTIONS[0].title,
    ),
  )
  const [customDraft, setCustomDraft] = useState<string | null>(null)
  const [isEditingDraft, setIsEditingDraft] = useState(false)
  const [isSimulating, setIsSimulating] = useState(false)
  const [sendStatus, setSendStatus] = useState<"idle" | "sending" | "sent">(
    "idle",
  )

  const currentDraft = customDraft ?? simulated.draft
  const wordCount = countWords(currentDraft)

  const runSimulation = (nextDesc: string, nextRole: string) => {
    setIsSimulating(true)
    setIsEditingDraft(false)
    setSendStatus("idle")
    setCustomDraft(null)
    window.setTimeout(() => {
      setSimulated(analyzeDescription(nextDesc, nextRole))
      setIsSimulating(false)
    }, 260)
  }

  const handleSampleClick = (sampleId: QuickSample["id"]) => {
    const nextText = buildPresetDescription(sampleId, selectedRole)
    setActiveSampleId(sampleId)
    setDescription(nextText)
    runSimulation(nextText, selectedRole)
  }

  const handleRoleSelect = (roleTitle: string) => {
    setSelectedRole(roleTitle)
    if (activeSampleId !== "custom") {
      const nextText = buildPresetDescription(activeSampleId, roleTitle)
      setDescription(nextText)
      runSimulation(nextText, roleTitle)
      return
    }
    runSimulation(description, roleTitle)
  }

  const handleSimulateSend = () => {
    if (sendStatus !== "idle" || isSimulating) return
    setIsEditingDraft(false)
    setSendStatus("sending")
    window.setTimeout(() => {
      setSendStatus("sent")
    }, 600)
  }

  const handleReset = () => {
    const initialRole = ROLE_OPTIONS[0].title
    const initialDesc = buildPresetDescription("multirole", initialRole)
    setActiveSampleId("multirole")
    setSelectedRole(initialRole)
    setDescription(initialDesc)
    setCustomDraft(null)
    setIsEditingDraft(false)
    setSendStatus("idle")
    setSimulated(analyzeDescription(initialDesc, initialRole))
  }

  return (
    <div className="hero-stage overflow-hidden rounded-2xl border border-card-border bg-card shadow-[0_24px_64px_-28px_rgba(28,25,23,0.12)]">
      {/* Clean Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-card-border bg-secondary/45 px-5 py-3.5 sm:px-7">
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-orange" />
          <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-stone-800">
            Live Workflow Simulator
          </span>
        </div>

        <span className="font-mono text-[11px] text-stone-500">
          OCR Screenshots · Raw Posts · Manual Entry
        </span>
      </div>

      {/* Symmetric Two-Pane Grid */}
      <div className="grid grid-cols-1 divide-y divide-card-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* LEFT PANE: Role Selector + Description Input */}
        <div className="flex flex-col justify-between gap-5 bg-background/55 p-6 lg:col-span-5 lg:p-7">
          <div className="space-y-5">
            {/* Step 1: Target Role */}
            <div>
              <span className="mb-2.5 block font-mono text-[11px] font-bold uppercase tracking-wider text-stone-500">
                1. Your Target Role
              </span>
              <div className="grid grid-cols-2 gap-2">
                {ROLE_OPTIONS.map((opt) => {
                  const active = selectedRole === opt.title
                  return (
                    <button
                      key={opt.title}
                      type="button"
                      onClick={() => handleRoleSelect(opt.title)}
                      className={`truncate rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all ${
                        active
                          ? "border-orange bg-orange text-white! shadow-xs"
                          : "border-card-border bg-card text-stone-700 hover:border-stone-300 hover:text-stone-900"
                      }`}
                    >
                      {opt.title}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Step 2: Job Description Input + Quick Example Presets */}
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  2. Example or Custom Post
                </span>
                <div className="flex items-center gap-1">
                  {QUICK_SAMPLES.map((sample) => {
                    const active = activeSampleId === sample.id
                    return (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => handleSampleClick(sample.id)}
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                          active
                            ? "bg-stone-900 text-white"
                            : "bg-secondary text-stone-600 hover:text-stone-900"
                        }`}
                      >
                        {sample.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <textarea
                value={description}
                onChange={(e) => {
                  setActiveSampleId("custom")
                  setDescription(e.target.value)
                }}
                placeholder="Paste any hiring post with company, roles and email..."
                aria-label="Job description input for outreach simulation"
                className="h-55 w-full resize-none rounded-xl border border-card-border bg-card p-4 text-xs leading-relaxed text-stone-700 outline-none transition-colors focus:border-orange/60 focus:ring-2 focus:ring-orange/15"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => runSimulation(description, selectedRole)}
            disabled={isSimulating || !description.trim()}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange px-5 text-xs font-bold uppercase tracking-wider text-white! shadow-xs transition-all hover:brightness-105 disabled:opacity-50"
          >
            {isSimulating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Extracting &amp; Drafting...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Simulate OutReach
              </>
            )}
          </button>
        </div>

        {/* RIGHT PANE: Fixed-Height Output Composer */}
        <div className="flex flex-col justify-between gap-5 p-6 lg:col-span-7 lg:p-7">
          <div className="space-y-4">
            {/* Fixed 2-row Header (zero line-count jump across presets) */}
            <div className="space-y-2.5 border-b border-card-border pb-4">
              <div className="flex min-h-7 items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2 text-xs">
                  <span className="shrink-0 rounded-md bg-orange/12 px-2.5 py-1 font-semibold text-orange">
                    {simulated.matchedRole}
                  </span>
                  <span className="truncate font-semibold text-stone-800">
                    {simulated.company}
                  </span>
                  {simulated.totalDetected > 1 && (
                    <span className="hidden shrink-0 rounded-md bg-secondary px-2 py-0.5 font-mono text-[10px] text-stone-500 sm:inline-block">
                      {simulated.totalDetected} roles
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingDraft(!isEditingDraft)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      isEditingDraft
                        ? "border-stone-900 bg-stone-900 text-white"
                        : "border-card-border bg-background text-stone-600 hover:border-stone-300 hover:text-stone-900"
                    }`}
                  >
                    <Edit2 className="h-3 w-3" />
                    {isEditingDraft ? "Done" : "Edit"}
                  </button>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider ${
                      sendStatus === "sent"
                        ? "bg-success/12 text-success"
                        : sendStatus === "sending"
                          ? "bg-orange/15 text-orange"
                          : "bg-secondary text-stone-600"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        sendStatus === "sent" ? "bg-success" : "bg-orange"
                      }`}
                    />
                    {sendStatus === "sent"
                      ? "Sent"
                      : sendStatus === "sending"
                        ? "Sending"
                        : "Ready"}
                  </span>
                </div>
              </div>

              <div className="flex min-h-6 items-center justify-between gap-3 text-xs text-stone-500">
                <p className="min-w-0 truncate font-bold text-stone-900">
                  Subject:{" "}
                  <span className="font-semibold">{simulated.subject}</span>
                </p>
                <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-stone-500">
                  <Paperclip className="h-3 w-3 text-orange" />
                  To: {simulated.email}
                </span>
              </div>
            </div>

            {/* Locked container (h-82.5) keeps full drafts visible without scrollbars and clips any overflow cleanly */}
            <div
              className={`h-82.5 overflow-hidden rounded-xl border transition-colors ${
                isEditingDraft
                  ? "border-orange/50 bg-background ring-2 ring-orange/15"
                  : "border-card-border bg-background/50"
              }`}
            >
              {isEditingDraft ? (
                <textarea
                  value={currentDraft}
                  onChange={(e) => setCustomDraft(e.target.value)}
                  aria-label="Editable simulated email draft"
                  className="h-full w-full resize-none overflow-y-auto bg-transparent p-4 text-sm leading-relaxed text-stone-800 outline-none"
                />
              ) : (
                <div className="h-full w-full overflow-y-auto whitespace-pre-line p-4 text-sm leading-relaxed text-stone-700">
                  {currentDraft}
                </div>
              )}
            </div>
          </div>

          {/* Balanced Footer Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-card-border pt-4">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-stone-500">
              <span
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  wordCount <= 150
                    ? "bg-secondary text-stone-700"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {wordCount} / 150 words
              </span>
              <span className="rounded-md bg-secondary px-2.5 py-1">
                Role PDF attached
              </span>
              {(customDraft !== null ||
                sendStatus === "sent" ||
                activeSampleId === "custom") && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 rounded-md border border-card-border bg-card px-2.5 py-1 font-semibold text-stone-600 transition-colors hover:border-stone-300 hover:text-stone-900"
                >
                  <RotateCw className="h-3 w-3" /> Reset
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleSimulateSend}
              disabled={sendStatus !== "idle" || isSimulating}
              className={`inline-flex h-11 items-center gap-2 rounded-xl px-5 text-xs font-bold transition-all ${
                sendStatus === "sent"
                  ? "bg-success/12 text-success"
                  : sendStatus === "sending"
                    ? "bg-orange/85 text-white!"
                    : "bg-orange text-white! shadow-sm shadow-orange/20 hover:brightness-105"
              }`}
            >
              {sendStatus === "sending" ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Sending via Gmail...
                </>
              ) : sendStatus === "sent" ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Dispatched
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  Simulate Send
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
