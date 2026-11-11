# Ongoing & Recently Completed Tasks - OutReach AI

This document is the active task tracker for current and ongoing implementations in OutReach AI. Each active task entry details the specific tech stack, the implementation scope, the core logic and the developer thought process.

---

## 🟢 ACTIVE TASKS

(No active tasks in flight at the moment. System is stable and ready for the next sprint.)

---

## 🔵 RECENTLY COMPLETED

### 62. Prompt-Driven Flexible Call-to-Action Architecture
- **What was done**:
  - **Symptom / User Requirement**:
    1. AI cold email drafts, templates and default prompts concluded with rigid meeting requests ("Could we set up a 15-minute call next week?").
    2. Directly demanding phone calls caused awkward friction in tech recruiting where companies begin with online coding assessments, automated tests or portfolio reviews rather than immediate phone interviews.
    3. The solution must be handled purely through intelligent prompt engineering, rather than hardcoded programmatic string find-and-replace in the email and template generators.
  - **Resolution**:
    1. **AI Email Generator Prompt Refinement (`src/app/api/generate-email/route.ts`)**:
       - Updated the `CALL TO ACTION` prompt writing rule to explicitly prohibit meeting durations (no "15-minute call", "30-minute chat", "quick call", or "meetup") and forbid demanding immediate phone calls.
       - Instructed the LLM to conclude the second body paragraph with a polite, flexible call to action asking about next steps, mutual fit, or an initial technical assessment/coding test.
       - Removed all post-processing regex replacements so the output is generated naturally by the LLM without hardcoded overrides.
    2. **Default Template Generator Prompts (`src/app/api/generate-default-template/route.ts`)**:
       - Updated instruction 4 across role template and candidate default template prompts to mandate open next-step exploration or technical assessments instead of 15-minute call demands.
       - Updated prompt examples and fallback templates to demonstrate natural, varied closings without canned string scripts.
       - Kept `cleanGeneratedEmailText` strictly focused on dash normalization, diacritics stripping and rule deduplication without hardcoded sentence clobbering.
    3. **Settings Workspace Placeholders (`src/app/(app)/settings/page.tsx`)**:
       - Updated template textarea placeholders to display natural, non-presumptuous next-step exploration questions.
- **Tech Stack**: Next.js App Router, Prompt Engineering, LLM Alignment, TypeScript.

---

### 67. Prompt-Driven Natural Salutations: Elimination of Robotic "Hi Hiring Team"
- **What was done**:
  - **Symptom / User Requirement**:
    1. When a lead lacked an identified recruiter name, the system defaulted the metadata name to "Hiring Team".
    2. When drafting emails, the AI or template replacer previously opened with "Hi Hiring Team," or "Dear Hiring Team,", creating a robotic, canned, and impersonal impression.
    3. The recipient designation in database records and tables must remain "Hiring Team", but email greetings must open naturally with "Hi there," or "Hello," without hardcoded regex output overrides.
  - **Resolution**:
    1. **Prompt Engineering Instructions (`src/app/api/generate-email/route.ts`)**:
       - Added explicit instructions distinguishing metadata name from email greetings.
       - Added `STRICT NATURAL SALUTATION RULE (NO "HI HIRING TEAM")`: When a recruiter's personal name is known, greet them by name ("Hi Prabal,"); when no personal name is available or if name is "Hiring Team", greet naturally with "Hi there," or "Hello,".
    2. **Template Placeholder Adaptation (`replacePlaceholders`)**:
       - When resolving `[Recruiter Name]` placeholders for leads without a personal recruiter name, adapted `Hi [Recruiter Name],` to `Hi there,` and `Dear [Recruiter Name],` to `Hello,`, preventing "Hi Hiring Team," from ever being generated.
    3. **Fallback Generation Alignment**:
       - Aligned deterministic fallback templates to open with `Hi there,` when no individual recruiter name is present.
- **Tech Stack**: Next.js App Router, Prompt Engineering, TypeScript.

---

### 66. Universal Opportunity Alignment: Direct Opportunity Labeling & Elimination of Presumptuous "Your Company"
- **What was done**:
  - **Symptom / User Requirement**:
    1. Outreach leads extracted from freelance listings, independent projects, contract roles, or individual recruiters using personal email providers (@gmail.com) frequently lack an enterprise company name.
    2. Displaying "-" or "Unknown Company" in tables and status trackers looked unpolished and inaccurate for valid freelance or direct opportunities.
    3. Generating emails that blindly wrote "at your company" or "to your company" sounded unnatural and presumptuous when contacting freelance clients or independent project founders.
  - **Resolution**:
    1. **Universal Fallback Labeling (`Direct Opportunity`)**:
       - Standardized all UI displays and status trackers to use "Direct Opportunity" instead of "Unknown Company" or "-" across [`src/app/(app)/contacts/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/(app)/contacts/page.tsx), [`src/app/(app)/analytics/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/(app)/analytics/page.tsx), [`src/lib/tracker.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/tracker.ts), and [`OutboundStatus.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/OutboundStatus.md).
       - Added "direct opportunity" and "unknown company" to placeholder lists in [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts) so placeholder names are never falsely treated as corporate titles in subject lines.
    2. **Prompt-Driven Email Phrasing & Ban on "Your Company"**:
       - Updated AI copywriting instructions in [`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts) instructing the LLM to never use "your company" or "at your company" when no corporate company name is provided.
       - Directed the LLM to refer naturally to "your team", "your project", or simply reference the target job opening directly ("I noticed you are looking for a [Role]" or "I would love to contribute to your team as a [Role]").
    3. **Natural Template Placeholder Replacement**:
       - Refined placeholder substitution so that when no company is present, "at [Company]" cleanly translates to "with your team" and "[Company]" translates to "your team", ensuring smooth human phrasing across freelance gigs and enterprise postings alike.
- **Tech Stack**: Next.js App Router, Prompt Engineering, TypeScript, React.

---

### 65. Persistent AI Coding Rule: Prompt-Driven Generation & Hardcoded Replacement Prohibition
- **What was done**:
  - **Symptom / User Requirement**:
    1. Future AI coding assistants must never re-introduce hardcoded string replacements, regex overrides, or canned phrase injections into the codebase when addressing tone, grammar, punctuation, or style requirements.
    2. A permanent workspace rule must be defined across all standard agent discovery locations (`AGENTS.md`, `GEMINI.md`, and `.agents/rules/no-hardcoded-replacements.md`) to enforce this constraint across all sessions and models.
  - **Resolution**:
    1. **Workspace Rule Configuration (`AGENTS.md` and `GEMINI.md`)**:
       - Defined the cardinal rule: strict prompt-driven generation with zero hardcoded string replacements.
       - Mandated that all text generation, grammar, tone, formatting, and punctuation requirements must be implemented strictly via system prompts, negative constraints, and few-shot examples in `src/app/api/generate-email/route.ts` and `src/app/api/generate-default-template/route.ts`.
       - Prohibited post-processing regex replacements, string swaps, canned phrase insertions, and database auto-healing mutators that overwrite saved user drafts.
    2. **Hierarchical Rule Mirroring (`.agents/rules/no-hardcoded-replacements.md`)**:
       - Replicated the guidelines in the `.agents/rules/` directory to ensure universal enforcement across various coding agent environments.
    3. **Enforced Prompt Constraints**:
       - Re-iterated universal constraints: no semicolons (`;`), no Oxford commas, standard keyboard hyphens (`-`) only, standard plain ASCII English (no diacritics/accents), and flexible call-to-action requirements (no rigid 15-minute call demands).
- **Tech Stack**: Markdown, Antigravity Customizations, Agent Governance, System Architecture.

---

### 64. Prompt-Driven Semicolon Elimination & Conversational Punctuation
- **What was done**:
  - **Symptom / User Requirement**:
    1. AI-generated drafts occasionally generated semicolons (e.g. "My portfolio shows real-world projects that load fast and scale well; this is why..."), creating a stiff, robotic, academic tone in cold recruiter outreach.
    2. The fix must be implemented strictly via AI prompt engineering rather than hardcoded code-level text manipulation.
  - **Resolution**:
    1. **AI Email Generator Prompt (`src/app/api/generate-email/route.ts`)**:
       - Added `STRICT NO-SEMICOLON RULE` to writing rules:
         `NEVER use semicolons (;) anywhere in the subject line or email body. Do not join compound clauses with semicolons. Write clean, separate sentences ending with standard periods (.) or natural commas (,). For example, write "My portfolio shows real-world projects that load fast and scale well. I can bring this expertise to [Company]...", NEVER connect them with a semicolon (;).`
    2. **Default Template Generator Prompts (`src/app/api/generate-default-template/route.ts`)**:
       - Added `STRICT NO-SEMICOLON RULE` across role template and candidate default template prompts:
         `NEVER use semicolons (;) anywhere in the subject or body. Do not join clauses with semicolons, write separate sentences with periods (.) instead.`
    3. **Zero Hardcoded Overrides**:
       - Banned regex find-and-replace string clobbering across API routes, allowing the AI to naturally structure and punctuate flowing conversational prose.
- **Tech Stack**: Next.js App Router, Prompt Engineering, LLM Alignment, TypeScript.

---

> [!NOTE]
> All previous completed task entries (Tasks 1 through 60), root-cause analyses, architectural decisions and bug resolutions are permanently archived in [docs/Memory.md](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/docs/Memory.md). Keep this active tracker lightweight and focused on in-progress initiatives.
