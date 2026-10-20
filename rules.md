# Engineering & AI Modification Rules - OutReach AI

This document defines the strict, non-negotiable rules for any AI assistant or developer reading, modifying, adding or refactoring code in this repository. Follow these principles to maintain clean, scalable and defect-free software.

---

## 1. The Scalability Principle: Zero Hardcoded Domain Heuristics

- **Infinite Real-World Possibilities**: Real-world job titles, company names, candidate backgrounds and sentence structures have infinite variations. NEVER assume a finite list of words can represent the domain.
- **No Fragile String Hacks**: NEVER write hardcoded regex replacements to heal arbitrary English phrasing (e.g. NEVER write rules like `specializing in SDE Intern -> specializing in software engineering` or `intern engineering opportunities -> intern opportunities`).
- **No Hardcoded Keyword Buckets**: Avoid rigid keyword dictionaries that try to classify every tech role manually. Use universal token overlap, normalized literal matching or delegate nuanced linguistic decisions to the AI copywriter.
- **Leverage AI Where AI Excels**: If a task requires nuanced contextual understanding (like adapting tone, seniority or role context), supply the context cleanly to the AI copywriter rather than inventing hacky regex heuristics.
- **Clean Placeholders**: Keep template engines focused on explicit, well-defined placeholders (`[Target Role]`, `[Job Title]`, `[Company]`, `[Recruiter Name]`, `[Your Name]`, `[Links]`).

---

## 2. Punctuation, Typography & Formatting Constraints

- **Strict Standard Hyphen Rule**: Use standard ASCII keyboard hyphens (`-`) exclusively. NEVER use em dashes (`—`), en dashes (`–`), figure dashes or non-breaking hyphens (`‑`) in code, prompts, UI text or generated email templates.
- **Zero Pre-Conjunction Commas (No Oxford Comma)**: NEVER place a comma before "and", "but" or "&" in email generation prompts, subject formatters, AI outputs or documentation (e.g. write "Python, Go and AWS", NEVER "Python, Go, and AWS"; write "Kubernetes and AI/LLM", NEVER "Kubernetes, and AI/LLM").
- **Universal Plain ASCII English**: Strip accents and diacritics universally across all generation pipelines (e.g. write "resume", NEVER "résumé"; write "role", NEVER "rôle"; write "cafe", NEVER "café").
- **Clean Paragraph Breaks**: Keep emails punchy, human and skimmable (exactly two concise body paragraphs followed by a direct call to action and signature block).

---

## 3. Code Integrity & Bug Prevention

- **Verify Compilation Every Time**: Run `npx tsc --noEmit` before finishing any task. A response with syntax errors, broken imports or unmatched braces (`{`, `}`) is an automatic failure.
- **Preserve Comments and Docstrings**: Never strip, truncate or rewrite existing comments, license notices or docstrings unless the user explicitly requests their removal.
- **Single Source of Truth**: Before writing a helper, verify if a shared utility already exists in `src/lib/` (such as `roleUtils.ts`, `db.ts`, `tracker.ts`, `ai.ts`). Do not duplicate logic across routes.
- **Safe Database Mutations**:
  - In Mongoose models, guard against re-compilation with `mongoose.models.ModelName || mongoose.model(...)`.
  - Always use selective field updates (`$set` or explicit field assignment) to avoid accidentally overwriting unrelated document fields.
  - Prioritize timestamp order properly (`sentAt` > `generatedAt` > `extractedAt` > `updatedAt` > `createdAt`).

---

## 4. Architectural Modularity & File Size Limits

- **No "God Files"**: Avoid massive monolithic files. If a file grows beyond 300-400 lines, extract helper logic or subcomponents.
- **Extract Modals and Overlays**: Modals, slide-overs and complex dialogs must live in separate dedicated components inside `src/components/modals/`.
- **Server vs Client Boundary**:
  - Keep SMTP credentials, OpenAI/Gemini API keys and database connections strictly on the server (`src/app/api/` or `src/lib/`).
  - Never import server-only libraries (`nodemailer`, `mongoose`, `pdf-parse`) into client components (`'use client'`).

---

## 5. Email Pipeline & Dispatch Rules

- **Zero-Latency Direct SMTP**: Prioritize direct SMTP App Passwords (`SMTP_PASS`) over stale OAuth tokens to prevent connection socket timeouts. Persist working credentials to avoid redundant connection retries.
- **Real Company Detection**: Protect legitimate enterprise domains (such as AOL, Yahoo, Zoho, AT&T, Comcast) from being incorrectly flagged as generic email providers.
- **Public Webmail Guard**: Generic free webmail providers (such as Gmail, Outlook, Hotmail, iCloud, Proton) must NEVER be inferred as employer company names. If a lead uses a public webmail domain, address them as "your team" or "your company", never "at Gmail".
- **Leakage Prevention**: System prompts, bullet labels (`* Degree:`, `* Skills:`), and meta instructions must be rigorously stripped by post-sanitizers before saving or dispatching drafts.

---

## 6. Execution & Verification Checklist

Before reporting any task complete, verify:
1. `npx tsc --noEmit` completes with exit code 0.
2. No em dashes or en dashes exist in touched files.
3. No commas before "and" or "but" in touched copy or prompts.
4. No brittle hardcoded strings were added to handle infinite real-world variations.
5. All relevant progress is logged in `docs/OngoingTasks.md` and `docs/Memory.md`.
