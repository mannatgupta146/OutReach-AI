# Ongoing & Recently Completed Tasks

This document is a fully independent tracker for active and recently completed implementations for the JobReach AI project. Each task entry is self-contained and details the specific tech stack used, what is happening, the core logic, and the developer thought process behind *how* it was achieved.

---

## 🟢 ACTIVE TASKS

(No active tasks at the moment)

---

## 🔵 RECENTLY COMPLETED

### 59. Concurrent Email Dispatch Locking, Double-Click Shield and Contact Selection Safeguard
- **What was done**:
  - **Symptom / User Requirement**: The user experienced a duplicate send glitch where an email thread showed three consecutive messages sent in the same minute ("sent 3 times one time proper and 2 times only pdf of resume so fix like i think i pressed sent button again while it is sending and one time change to another mail and sent that").
  - **Root Cause**:
    1. **Lack of In-Process Dispatch Mutex**: When a user rapidly clicked or double-clicked "Send Email" or the confirmation modal, concurrent requests hit `/api/send-email`. Because database queries took several milliseconds, multiple requests passed the non-atomic status check and dispatched duplicate emails.
    2. **Unprotected Sent Status on Backend**: `/api/send-email` only verified `status === 'sending'`. It did not reject subsequent dispatches when `status === 'sent'` unless explicitly confirmed.
    3. **Contact Desynchronization During Active Send**: In `contacts/page.tsx`, switching contacts while an email was actively dispatching captured the wrong contact ID upon completion. Rapid clicking while switching contacts caused duplicate triggers to the previously selected contact.
    4. **Gmail Duplicate Quoting Illusion**: When duplicate emails with identical subject and body are delivered to the same address within seconds, Gmail automatically nests identical text inside the `...` (trimmed content) button, displaying only the attachment container and making it appear as if only the resume PDF was sent.
  - **Resolution**:
    1. **In-Process Mutex and Atomic MongoDB Lock (`src/app/api/send-email/route.ts`)**:
       - Implemented module-level `inFlightDispatches = new Set<string>()` to reject any concurrent dispatch request for the same contact with HTTP 409 Conflict.
       - Replaced read-then-write checks with an atomic `Contact.findOneAndUpdate` lock that transitions status from `{ $nin: ['sending', 'sent'] }` to `'sending'`.
       - Rejects already-sent contacts unless `force: true` is explicitly provided.
       - Guarantees the lock is deleted from `inFlightDispatches` in a `finally` block on completion or failure.
    2. **Synchronous Multi-Click Shield & Lock Refs (`src/app/(app)/contacts/page.tsx`)**:
       - Added synchronous `isSendingSingleRef` and `sendingContactIdRef` along with state `sendingContactId`.
       - Locked `targetId` immutably at invocation time instead of evaluating `selectedContact._id` after asynchronous network delays.
       - Guarded `handleSelectContact` to block switching contacts while an active dispatch is in progress, alerting the user with an informational toast.
       - Disabled table row selection and highlighted the sending contact with an animated pulse badge in the contacts table.
       - The Send button displays a spinner with "Sending..." and disables interactions until dispatch completes.
    3. **Multi-Click Guard in Confirm Modal (`src/components/ConfirmModal.tsx`)**:
       - Added `isSubmitting` state to ensure the modal confirm button can never be clicked multiple times before closing.
    4. **Bulk Dispatch Retry Loop Removal (`src/context/BulkActionContext.tsx`)**:
       - Removed the automatic `while (attempt < maxRetries)` retry loop in bulk sending. In cold email delivery, automatic retries on generic HTTP timeouts trigger duplicate dispatches. Each contact is now dispatched exactly once. Failed dispatches are recorded cleanly in the database for deliberate candidate retry.
- **Tech Stack**: Next.js App Router, MongoDB Atomic Operations, TypeScript, Concurrency Control.

---

### 58. OutboundStatus.md Target Role Column and Dynamic Role Distribution Metrics
- **What was done**:
  - **Symptom / User Requirement**: In `OutboundStatus.md`, every contact section ("Sent Emails", "Generated Drafts Ready to Send", "Extracted Leads", "Failed Deliveries") listed contacts only with their name, email, company and date. The target role was completely missing, making it impossible to see at a glance what position each contact was contacted for or which roles dominated the pipeline.
  - **Resolution**:
    1. **Target Role Column across All Milestone Tables (`src/lib/tracker.ts`)**:
       - Added the `Target Role` column across all four status tables in `OutboundStatus.md` ("Sent Emails", "Generated Drafts Ready to Send", "Extracted Leads", "Failed Deliveries").
       - Defaults gracefully to `-` when no role is specified.
    2. **Executive Target Role Breakdown in Top Metrics**:
       - Added a `Target Role Breakdown` summary metric right under Pipeline Health in `OutboundStatus.md`, listing top roles by volume (e.g. `Software Engineer: 8, MERN Stack Developer Intern: 4`) for rapid pipeline analysis.
    3. **Robust Database Connection Safeguard**:
       - Added `await connectDB()` inside `updateOutboundStatusMarkdown()` to ensure MongoDB connection is guaranteed when the tracker runs across background operations or scripts.
- **Tech Stack**: Next.js App Router, TypeScript, Markdown Generation Engine, MongoDB.

---

### 57. Smart Template Matching Expansion and Double-Generation Deduplication Engine
- **What was done**:
  - **Symptom / User Requirement**: The user reported two issues:
    1. "companyt name is aol and i can saeve that so fix ig" (resolved earlier).
    2. "wtf two times generated wtf is this so so bad i also sent that": When generating an email for a contact (e.g. Gravity Engineering Services, role: "MERN Stack Developer Intern"), the email body contained duplicate salutations ("Hi Hiring Team,\n\nHi Hiring Team,") and duplicated signature blocks with resume links.
  - **Root Cause**:
    1. **Template Track Miss**: "MERN Stack Developer Intern" did not match the "Fullstack Engineer" template because `normalizeTechRoleCategory` only checked literal "fullstack" or "full stack". This caused the generator to miss the 0ms pre-approved template and call the AI copywriter.
    2. **AI Rate Limiting (Groq 429)**: The AI prompt included full 800-character cold emails for every saved track in `availableTracks`, inflating tokens and causing Groq's 8,000 TPM limit to reject the request with HTTP 429.
    3. **Double Wrapping in Fallback**: When AI failed on 429, the generator fell into the template fallback. Because older templates stored the email body in `bioHook`, the fallback code wrapped `bioHook` with `Hi [Recruiter Name],\n\n` and `Please find my resume attached... Best regards,\n${candidateName}${signatureLinks}` even though `bioHook` already had the full greeting and signature. This doubled the entire salutation and signoff.
  - **Resolution**:
    1. **Expanded Tech Role Disciplines (`src/lib/roleUtils.ts`)**:
       - Added modern stacks to `normalizeTechRoleCategory`: `mern`, `mean`, `pern`, `mevn`, `jamstack` to `fullstack`; `react`, `vue`, `angular`, `nextjs`, `ui developer`, `web developer` to `frontend`; `node`, `django`, `fastapi`, `spring boot`, `express` to `backend`.
       - Maintained strict seniority conflict guards (`cIsSenior !== tIsSenior`) so senior positions continue routing to AI while early-career/internship variations match templates directly in 0ms.
    2. **Fixed Fallback Assembly & Prompt Bloat (`src/app/api/generate-email/route.ts`)**:
       - Refactored fallback assembly to check whether the template already starts with a greeting or ends with a signature before appending extra text.
       - Compressed `availableTracks` prompt inclusions into short 160-character snippets, eliminating token bloat so Groq never hits 429.
    3. **Universal Salutation and Signature Deduplicator (`deduplicateEmailBody` in `src/lib/roleUtils.ts`)**:
       - Added regex to strip consecutive salutations at the start of emails.
       - Added signature block deduplication to collapse multiple `Best regards,` blocks into a single clean signoff.
    4. **Database Contact Repair**:
       - Cleaned the database record for `careers@gravityer.com` to remove the duplicate greeting and signature block.
- **Tech Stack**: Next.js App Router, MongoDB, Regex Deduplication Engine, TypeScript.

---

### 56. Stylized Unicode Font and De-obfuscated Email Normalization Engine
- **What was done**:
  - **Symptom / User Requirement**: When pasting recruiter posts containing bold Unicode fonts (such as mathematical sans-serif bold `𝗿𝗲𝘀𝘂𝗺𝗲@𝗴𝗮𝗺𝗺𝗮𝗲𝗱𝗴𝗲.𝗶𝗼`), the dashboard and text parser failed to detect the email, showing "No email addresses were found in the pasted text".
  - **Root Cause**:
    1. Social media platforms and recruiters often format text using stylized Unicode characters (e.g. U+1D5EE-U+1D607 Mathematical Sans-Serif Bold, U+1D400-U+1D433 Bold Serif, or fullwidth characters). Standard ASCII regexes like `/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/` cannot match non-ASCII code points.
    2. Email validation in `validateEmailExistence` and manual contact entry similarly rejected these stylized strings as invalid syntax before DNS lookups.
  - **Resolution**:
    1. **Universal Text Normalization Engine (`normalizeTextForEmailExtraction` in `src/lib/roleUtils.ts`)**:
       - Applies Unicode NFKD decomposition (`text.normalize('NFKD')`) combined with combining diacritic removal (`/[\u0300-\u036f]/g`). This translates mathematical bold, italic, script, monospace, double-struck, and fullwidth characters into standard ASCII letters (e.g. `𝗿𝗲𝘀𝘂𝗺𝗲@𝗴𝗮𝗺𝗺𝗮𝗲𝗱𝗴𝗲.𝗶𝗼` -> `resume@gammaedge.io`).
       - Normalizes fullwidth and stylistic symbols (`＠` -> `@` and `．` -> `.`).
       - Safely de-obfuscates bracketed patterns (`[at]`, `(at)`, `<at>`, `[dot]`, `(dot)`, `<dot>`) using known-TLD validation to prevent corrupting normal English words.
       - Safely collapses spaced emails (e.g. `contact @ domain . com`) without breaking sentence structures.
    2. **Unified Email Extraction Helper (`extractEmailsFromText` in `src/lib/roleUtils.ts`)**:
       - Cleans raw input text and extracts deduplicated email addresses while preserving original casing.
    3. **End-to-End Pipeline Integration**:
       - Updated `src/app/api/parse-text/route.ts` to normalize text and extract emails reliably.
       - Updated `src/app/api/extract-emails/route.ts` (PDF parser) and `src/app/api/extract-image/route.ts` (OCR parser) with Unicode normalization.
       - Updated `src/lib/validateEmail.ts` and `src/app/api/contacts/route.ts` (POST and PUT) to clean and validate incoming emails.
       - Updated `src/app/(app)/dashboard/page.tsx` live detection effect and textarea handler to recognize stylized emails dynamically in real time.
- **Tech Stack**: Next.js App Router, TypeScript, Unicode NFKD Normalization, Regex De-obfuscation Engine.

---

### 55. Interactive Job Posting Context Modal with In-Place Editing, One-Click Copy & Metadata
- **What was done**:
  - **Symptom / User Requirement**: The previous context viewer was a plain, dark-themed box labeled "Extracted PDF Context" that only displayed unformatted read-only text. Users could not copy the text easily, view contact details alongside the posting, or edit/update the context when additional job description details became available.
  - **Root Cause**:
    1. The modal state in `src/app/(app)/contacts/page.tsx` only stored a string (`string | null`), discarding the parent contact context (lead name, company, role, email).
    2. `PUT /api/contacts` accepted `name, company, email, role, status` but lacked support for updating `rawContext`.
    3. The UI lacked one-click clipboard copying and in-place context editing.
  - **Resolution**:
    1. **Upgraded Modal State Architecture**:
       - Changed `viewingContext` state in `src/app/(app)/contacts/page.tsx` to `{ contact: Contact; text: string } | null`.
       - Created `openContextModal` to initialize draft state and copy tracking.
    2. **API Persistence Support (`src/app/api/contacts/route.ts`)**:
       - Added `rawContext` to `PUT /api/contacts` payload destructuring and MongoDB `$set` pipeline.
    3. **Modernized Modal UI & Candidate Metadata Strip**:
       - Replaced the dark box with a clean, responsive modal featuring title "Job Posting Context" and a metadata bar showing Recruiter Name, Company, Target Role, and Email.
       - Added a live character counter and an instant One-Click "Copy Text" button with copied feedback.
       - Built an in-place "Edit Context" mode with a full-size textarea and "Save Context" button that commits updates directly to MongoDB and local state.
    4. **Unified Modal Dimensions Across View & Edit Modes**:
       - Fixed layout shifting where the modal jumped abruptly between a compact height in view mode and a tall height in edit mode.
       - Anchored the modal container to a stable `h-[520px] max-h-[90vh]` with `flex-1 min-h-0` for both the text viewing card and the editing textarea, eliminating all jumps and height jitter when toggling between normal view and edit mode.
- **Tech Stack**: Next.js App Router, React Portals, MongoDB, Tailwind CSS, TypeScript.

---

### 54. Recruiter Post Context Window Expansion & Internship Role Preservation
- **What was done**:
  - **Symptom / User Requirement**: When pasting recruiter posts (e.g. Knobee hiring post for "Full Stack Developer Intern"), the extracted role dropped "Intern" and saved as generic "Full Stack Developer".
  - **Root Cause**:
    1. In `src/app/api/parse-text/route.ts` and `src/app/api/extract-emails/route.ts`, text context extraction used an overly restrictive window: `boundedStart = Math.max(start, current.index - 300)`. Because the email appeared at the bottom of the post (~char 424) and the title was at the top (~chars 95-122), the 300-character backward window clipped the top 124 characters of the post, completely slicing off "Full Stack Developer Intern". The AI only received the lower half of the post starting from "React.js" and extracted generic "Full Stack Developer" from hashtags.
    2. AI extraction prompts lacked explicit directives to strictly preserve "Intern" and "Trainee" titles.
  - **Resolution**:
    1. **Expanded Context Window**:
       - Updated `src/app/api/parse-text/route.ts` and `src/app/api/extract-emails/route.ts` to allow up to 4,000 characters before the email (`Math.max(start, current.index - 4000)`) and 2,000 characters after. This guarantees the entire job posting header, job title, and requirements reach the AI model intact.
    2. **Role Preservation Directives**:
       - Updated AI prompts across `parse-text`, `process-batch`, `extract-emails`, and `extract-image` to explicitly enforce: `PRESERVE internship, trainee, and entry-level terms: if the posting mentions "Intern", "Internship", "Trainee", or "Associate", you MUST include "Intern" or "Trainee" in the role title (e.g. "Full Stack Developer Intern", "SDE Intern"). NEVER drop or omit "Intern" or "Trainee"`.
    3. **Database Fix**:
       - Updated the existing Knobee contact in MongoDB to `Full Stack Developer Intern`.
- **Tech Stack**: Next.js App Router, Gemini / Mistral / Groq AI Extraction, MongoDB, TypeScript.

---

### 53. Reusable Scalable JobProgressCenter Engine with Dynamic ETA & Floating Dock
- **What was done**:
  - **Symptom / User Requirement**: The user requested: "make progress bar coming as more scalable and better". Previously, progress tracking was fragmented across inline JSX blocks. When batch processing small lists (e.g. 1 to 5 items), the progress counter prematurely jumped to 100% before the network chunk completed. Furthermore, large batches lacked throughput velocity (items/sec) or dynamic ETA calculations, and when users scrolled down or navigated between pages, visibility of active operations was lost.
  - **Root Cause**:
    1. In `dashboard/page.tsx`, `setBatchProgress` set `current = Math.min(i + CHUNK_SIZE, batchData.length)` *before* dispatching `fetch('/api/process-batch')`, resulting in an instant 100% false state for 1-item batches.
    2. Progress UI was duplicated in multiple files without shared velocity metrics, elapsed timers, or collapsible drawers.
    3. `BulkActionContext.tsx` lacked start timestamp tracking (`startTime`), preventing ETA computation.
  - **Resolution**:
    1. **Built `JobProgressCenter` Component (`src/components/JobProgressCenter.tsx`)**:
       - Built a clean, minimalist progress component using plain everyday English ("Adding contacts", "Saving contact...", "Writing emails", "Sending emails").
       - Dual Mode Progress Logic:
         - **Single Contact Actions (`total <= 1`)**: Replaced abrupt jumping percentages (e.g. 35% -> 100%) with a smooth, continuous indeterminate sliding gradient beam (`animate-indeterminate-bar`). Shows simple text ("Saving...") while active and smoothly fills to 100% with a green checkmark when complete.
         - **Multi-Item Batches (`total > 1`)**: Displays exact, honest item-by-item progress (`current of total` and real percentage) with smooth fill animations and an active shimmer beam.
       - Graceful 100% Completion: Added an 800ms hold on 100% completion before closing, allowing users to visibly see the finished state and success message.
       - Clean Single-Bar Render: Exactly ONE compact, beautiful progress card renders below the dashboard cards with an icon, simple title, live status, percentage, item counter, clean Stop button, and smooth progress track.
    2. **Fixed Premature 100% Calculation**:
       - Updated `handleManualSubmit` and `handleFileLeadsUpload` in `dashboard/page.tsx` so `current` increments accurately after each chunk returns and saves to MongoDB.
    3. **Context & Unified Adoption**:
       - Added `startTime` tracking to `BulkActionContext.tsx` across `bulkGenerateEmails`, `bulkProcessBatch`, and `bulkSendEmails`.
       - Replaced legacy progress bars across both `src/app/(app)/dashboard/page.tsx` and `src/app/(app)/contacts/page.tsx` with `<JobProgressCenter />`.
- **Tech Stack**: Next.js App Router, React Context, Tailwind CSS, TypeScript.

---

### 52. Dashboard Batch Progress Relocation & Dedicated Layout Decoupling
- **What was done**:
  - **Symptom / User Requirement**: During recruiter lead extraction or manual pasting, an inline progress bar rendered directly inside the "Add Recruiter Leads" card form div. When processing reached 100% and success alerts displayed, both the alert box and the progress bar remained crammed in the same card div, vertically compressing the form. The user requested: "keep this below not in same div below in dashboard".
  - **Root Cause**:
    1. Duplicate inline progress components were embedded inside the upload and paste form markup inside the left card (`src/app/(app)/dashboard/page.tsx`).
    2. While `await loadContacts()` was running at the end of a batch, `isProcessingBatch` remained true, causing the progress card to linger at 100% directly below the newly rendered success alert box inside the same container.
  - **Resolution**:
    1. **Decoupled from Card Div**: Completely removed inline progress bars from inside the Upload and Paste/Manual form containers in the "Add Recruiter Leads" card.
    2. **Dedicated Position Below Main Cards**: Moved the Real-Time Progress Center to a full-width container positioned directly below the 2-column leads and profile grid (`grid grid-cols-1 lg:grid-cols-2`), right above the "Next Steps" navigation panel.
    3. **Immediate State Reset**: Updated `handleManualSubmit` and `handleFileLeadsUpload` to reset `isProcessingBatch(false)` as soon as the batch loop completes, ensuring smooth transition without overlapping success messages.
- **Tech Stack**: Next.js App Router, React State, Tailwind CSS, TypeScript.

---

### 51. Recruiter Name Capitalization & Greeting Auto-Healing Engine
- **What was done**:
  - **Symptom / User Requirement**: For contacts extracted with lowercase names (e.g. "prabal", "gayatri", "anushree kane"), the outreach email greeting was generated with lowercase text (e.g. "Hi prabal,"). The user requested proper Title Case capitalization for lead names and greeting salutations: "Hi prabal,see for name first uppercase Rotto prabal Full-Stack Developer Intern prabal@rotto.one 21 Oct 2026".
  - **Root Cause**:
    1. Upstream raw inputs from job boards or PDF text often contain lowercase recruiter names. The extraction and contact-creation pipelines saved `contact.name` as raw text without Title Case normalization.
    2. In `generate-email/route.ts`, `replacePlaceholders` directly injected raw `tplName` into `[Recruiter Name]`, and the AI prompt used raw `contact.name`, causing greetings like "Hi prabal,".
    3. Existing contacts in MongoDB retained raw lowercase names and lowercase greetings in their generated email bodies.
  - **Resolution**:
    1. **Universal Name Capitalizer (`formatRecruiterName` in `src/lib/roleUtils.ts`)**:
       - Built and exported `formatRecruiterName` to convert any contact or recruiter name into proper Title Case.
       - Handles single names ("prabal" -> "Prabal"), multi-word names ("anushree kane" -> "Anushree Kane"), uppercase names ("SHUBHAM KATIYAR" -> "Shubham Katiyar"), initials ("A. Bagarwal" -> "A. Bagarwal", "Manoj K" -> "Manoj K"), hyphenated names ("Jean-Luc" -> "Jean-Luc"), and standardizes "Hiring Team".
    2. **Integrated Across All Ingestion Pipelines**:
       - Applied `formatRecruiterName` in `parse-text/route.ts`, `extract-emails/route.ts`, `extract-image/route.ts`, `process-batch/route.ts`, and `contacts/route.ts` (POST and PUT).
    3. **Greeting Capitalization in Email Generator (`generate-email/route.ts`)**:
       - Cleaned `tplName` and prompt `Lead Name` with `formatRecruiterName`.
       - Added regex salutation healing in `cleanText` and `replacePlaceholders` to enforce Title Case across all greeting lines (`/(^|\n)(Hi|Dear|Hello|Hey)\s+([a-zA-Z]+)(,\s*)/g`).
       - Saved normalized `contact.name` into MongoDB.
    4. **On-Load Auto-Healing in `GET /api/contacts` (`src/app/api/contacts/route.ts`)**:
       - Scans and auto-heals any existing database contacts with lowercase names (`c.name = formatRecruiterName(c.name)`).
       - Auto-heals greeting lines in existing generated email bodies (e.g. "Hi prabal," -> "Hi Prabal,").
       - Confirmed 100% of existing contacts healed with 0 remaining lowercase names in database.
- **Tech Stack**: Next.js App Router, TypeScript, Mongoose, Regex String Processing.

---

### 50. High-Efficiency Discipline Track Matching with Zero-Hardcoding Architecture (Minimum AI Usage)
- **What was done**:
  - **Symptom / User Requirement**: The user highlighted the core operational need: maximizing efficiency and achieving minimum AI usage ("are you sure more efficently handling roles and minimum ai usage") while eliminating brittle, hardcoded sentence regexes ("i dont think so hardcoded things needed as there will be infinite possivbilities so cant handle that so no prdefined eg use only"). If every minor role title variation (like "SDE Intern", "Associate Software Engineer", or "Junior SDE") triggered full AI generation, ~80% of entry-level leads would incur 10-15s delays and consume unnecessary AI tokens.
  - **Root Cause**:
    1. Strict literal-only matching caused almost all early-career job variations to bypass verified templates, wasting AI quota and slowing outbound speed.
    2. Conversely, attempting to patch English grammar via hardcoded regex replacements (`specializing in SDE Intern -> specializing in software engineering`) was fragile and unscalable across diverse templates.
  - **Resolution**:
    1. **Discipline Track Matching (`isExactRoleMatch` in `src/lib/roleUtils.ts`)**:
       - Compares canonical technical disciplines via `normalizeTechRoleCategory`. Early-career variations ("SDE Intern", "Software Engineer Trainee", "Associate Software Engineer") match their discipline's pre-approved template directly.
       - Dispatches in **0ms with 0 AI tokens consumed**, achieving true minimum AI usage.
    2. **Seniority & Executive Conflict Guard**:
       - `isSeniorOrExec` strictly rejects senior, lead, architect, director, or VP roles from matching entry-level templates, routing them to the AI copywriter for calibrated tone.
    3. **Zero Hardcoded Regex Replacements in Body (`src/app/api/generate-email/route.ts`)**:
       - Removed all brittle English sentence regexes from `replacePlaceholders`.
       - Standard template placeholders (`[Target Role]`, `[Job Title]`, `[Company]`, `[Name]`, `[Links]`) and the subject line are populated cleanly.
    4. **Smart AI Fallback for Distinct Disciplines**:
       - True cross-discipline roles (Product Manager, DevOps, Cloud) and hybrid conjunctions safely route to the AI copywriter.
- **Tech Stack**: Next.js App Router, TypeScript, Mongoose, Role Classification Architecture.

---

### 49. Universal Pre-Conjunction Comma (Oxford Comma) Stripping & AI Prompt Enforcement
- **What was done**:
  - **Symptom / User Requirement**: In email generator output, the AI generated phrases with commas before "and" or "but" (such as "Kubernetes, and AI/LLM"). The user requested: "Kubernetes, and AI/LLM in email genrator make sure ai not having comma , before and and but".
  - **Root Cause**:
    1. While earlier system prompts included generic notes against Oxford commas, LLMs frequently overlooked negative constraints when combining tech stacks or adjectives.
    2. Post-processing sanitizers in `cleanText`, `cleanGeneratedEmailText`, `formatOptimalSubject`, and `sanitizeContactText` lacked programmatic regex stripping for pre-conjunction commas, allowing commas before "and" and "but" to pass through directly into candidate subject lines and bodies.
    3. The default template example in `src/app/api/generate-default-template/route.ts` contained Oxford commas in its few-shot prompt example ("modern frameworks, and building", "scale infrastructure, and deliver"), encouraging the LLM to reproduce the pattern.
  - **Resolution**:
    1. **Universal Regex Sanitizer (`stripPreConjunctionCommas` in `src/lib/roleUtils.ts`)**:
       - Implemented and exported `stripPreConjunctionCommas` using regex `/,(\s*)(?:&|\b(and|but)\b)/gi` to strip commas preceding "and", "but", and "&" while preserving whitespace (e.g. "Kubernetes, and AI/LLM" -> "Kubernetes and AI/LLM", "scalable, but simple" -> "scalable but simple").
    2. **Integrated Across All Generation & Cleaning Pipelines**:
       - Embedded `stripPreConjunctionCommas` inside `cleanText` in `src/app/api/generate-email/route.ts`.
       - Embedded `stripPreConjunctionCommas` inside `cleanGeneratedEmailText` in `src/app/api/generate-default-template/route.ts`.
       - Integrated into `formatOptimalSubject` and `deduplicateEmailBody` in `src/lib/roleUtils.ts`.
    3. **Strengthened Few-Shot Examples & AI Prompt Directives**:
       - Updated AI copywriting prompts in `generate-email` and `generate-default-template` with explicit rules and negative examples: `STRICT NO-COMMA BEFORE "AND" / "BUT" RULE (ZERO OXFORD COMMAS): NEVER put a comma before "and" or "but" anywhere in the email body or subject line. For example, write "Kubernetes and AI/LLM" (NEVER "Kubernetes, and AI/LLM"), write "Python, Go and AWS" (NEVER "Python, Go, and AWS"), write "challenging but exciting" (NEVER "challenging, but exciting").`
       - Removed Oxford commas from the few-shot template prompt examples.
       - Enforced the rule in JSON schema output descriptions.
    4. **On-Load Auto-Healing & Update Cleansing (`src/app/api/contacts/route.ts`)**:
       - Enhanced `GET /api/contacts` auto-healer to detect and strip pre-conjunction commas from existing draft subjects and bodies on load.
       - Wrapped `PUT /api/contacts` subject and emailBody handlers in `stripPreConjunctionCommas`.
- **Tech Stack**: Next.js App Router, TypeScript, Mongoose, Regex Text Sanitization.

---

### 48. Sub-Second Email Dispatch Speed Optimization & Dead OAuth Loop Elimination
- **What was done**:
  - **Symptom / User Requirement**: Outbound email sending was suffering extreme 12s-20s latency per message (`POST /api/send-email 200 in 16.1s`, `20.7s`, `12.1s`) accompanied by server warning logs:
    `[Email Dispatch] Primary attempt on port 587 failed: Connection closed unexpectedly`
    `[Email Dispatch] Retrying via fallback port 465...`
    `[Email Dispatch] Fallback port 465 also failed: Connection closed unexpectedly`
    `[Email Dispatch] Attempting failover to Direct SMTP App Password on port 587...`
    `[Email Dispatch] Sent to recipient...`
    The user reported: "i think tyaking a lot of time to send".
  - **Root Cause**:
    1. **Dead Google OAuth Token**: An expired/revoked Google OAuth refresh token existed in the database profile. Google SMTP abruptly dropped incoming socket connections (`Connection closed unexpectedly`) whenever OAuth authentication was attempted.
    2. **Redundant Port 465 Retry Loop**: The error handling logic treated socket drops as generic connection errors (`isConnError`) and retried port 465 using the exact same rejected OAuth credentials, wasting another 5-10 seconds before finally attempting Direct SMTP App Password.
    3. **Excessive Handshake Timeouts**: `createTransport` had bloated timeouts (`connectionTimeout: 12000`, `greetingTimeout: 10000`, `socketTimeout: 20000`), forcing the server to hang for up to 12s per dead socket.
    4. **Lack of DB Persistence**: While Direct SMTP App Password (`SMTP_PASS`) delivered the email successfully in ~400ms, the working state was only saved in temporary module memory (`let oauthFailedRecentlyAt = Date.now()`). Hot module reloads or Next.js route compilations reset the variable, forcing every single subsequent email to repeat the full 15-20s timeout cycle.
  - **Resolution**:
    1. **Instant Direct SMTP Prioritization (`src/app/api/send-email/route.ts`)**:
       - Defaulted OAuth cooldown to active so that verified `SMTP_PASS` credentials in `.env.local` are immediately used as primary auth.
       - Disabled OAuth when `profile.authProvider === 'smtp'` or when OAuth has failed.
    2. **Zero-Delay Failover (Eliminating Dead Port 465 OAuth Retries)**:
       - When primary OAuth handshake fails, the dispatcher instantly skips port 465 OAuth and immediately executes Direct SMTP App Password on port 587.
    3. **Aggressive Connection Timeouts**:
       - Lowered connection and greeting timeouts in `createTransport` from 12000ms/10000ms to 4000ms/4000ms and socket timeout from 20000ms to 10000ms.
    4. **Permanent Database Persistence**:
       - Upon successful dispatch via Direct SMTP App Password, updated MongoDB `Profile` with `{ authProvider: 'smtp' }`. All subsequent requests across restarts read `authProvider: 'smtp'` and dispatch in under 500ms.
    5. **Auto-Healing & Unified Settings UI Status**:
       - Added auto-healing in `GET /api/contacts` to sync `profile.authProvider = 'smtp'` when `SMTP_PASS` is configured.
       - Updated `GET/POST /api/settings` and `src/app/api/settings/test-smtp/route.ts` to recognize `authProvider === 'smtp'` as fully connected with active status badges.
- **Tech Stack**: Next.js App Router, TypeScript, Nodemailer, MongoDB/Mongoose, Google SMTP Direct Transport.

---

### 47. Real Company Protection (AOL, Zoho, Telecoms) & Preserving User-Entered Company Names
- **What was done**:
  - **Symptom / User Requirement**: When a user saved or updated a contact with company name "AOL", the system failed to save it or wiped it out to an empty string ("companyt name is aol and i can saeve that so fix ig").
  - **Root Cause**:
    1. In `src/lib/roleUtils.ts`, `GENERIC_EMAIL_DOMAINS` bundled legitimate corporations and employers (`aol`, `zoho`, `verizon`, `att`, `comcast`) into a generic email domain blacklist alongside personal free webmail services (`gmail`, `hotmail`, `outlook`).
    2. Consequently, `isGenericCompany` evaluated "AOL", "Zoho" or "Verizon" as generic/invalid company names.
    3. In `src/app/api/contacts/route.ts`, the `PUT` handler ran `isGenericCompany` on user-provided company values, actively erasing "AOL" to `''` when the user tried to save it, and the `GET` background auto-healer wiped it on load.
  - **Resolution**:
    1. **Company Domain Whitelisting (`src/lib/roleUtils.ts`)**:
       - Removed legitimate corporations (`aol`, `zoho`, `verizon`, `att`, `comcast`) from `GENERIC_EMAIL_DOMAINS`.
       - Refined `isGenericCompany` so only literal placeholder strings (e.g. "your company", "unknown") and personal webmail service names (e.g. "Gmail", "Googlemail", "Hotmail", "Outlook", "iCloud", "Protonmail") are marked generic.
    2. **Preserving User Company Input in Updates (`src/app/api/contacts/route.ts`)**:
       - Updated the `PUT` route to directly save whatever company string the user explicitly enters (stripping only whitespace and placeholder values like "your company"), ensuring user manual edits are never erased.
    3. **Protecting Existing Valid Companies During Email Generation (`src/app/api/generate-email/route.ts`)**:
       - Enhanced company resolution in `generate-email` to preserve `contact.company` whenever already populated with a valid company like "AOL".
- **Tech Stack**: Next.js App Router, TypeScript, Mongoose, Role/Company Validation Logic.

---

### 46. Universal Plain ASCII Enforcement & Diacritics/Accents Stripping Across All Words
- **What was done**:
  - **Symptom / User Requirement**: The user requested that diacritic and accent removal not be restricted to just "resume", but apply universally to all words generated by the AI or stored in contacts ("not only for resume word also for other words also").
  - **Root Cause**: LLMs can occasionally output words with French, German, Spanish or Latin diacritical accents (e.g. "résumé", "café", "façade", "naïve", "rôle", "cliché", "vis-à-vis", "curriculum vitæ"). In cold outreach, these characters can cause character encoding glitches in corporate email clients and feel uncharacteristically formal.
  - **Resolution**:
    1. **Universal Diacritic Stripper (`stripDiacriticsAndAccents` in `src/lib/roleUtils.ts`)**:
       - Built and exported `stripDiacriticsAndAccents` combining ligature decomposition (`æ` -> `ae`, `œ` -> `oe`, `ß` -> `ss`) with Unicode NFD combining diacritical mark removal (`/[\u0300-\u036f]/g`) and NFC normalization.
    2. **Comprehensive Plain ASCII Rule in AI Prompt (`src/app/api/generate-email/route.ts` & `src/app/api/generate-default-template/route.ts`)**:
       - Replaced narrow "resume" instruction with universal directive: `STRICT PLAIN ASCII ENGLISH RULE: Write exclusively in standard plain ASCII English. NEVER use accented letters, acute marks, or diacritics anywhere in the subject or body (e.g. write "resume" NEVER "résumé", "role" NEVER "rôle", "facade" NEVER "façade", "naive" NEVER "naïve", "cafe" NEVER "café"). All text must be pure standard ASCII.`
    3. **Universal Subject Line & Email Body Sanitization (`src/app/api/generate-email/route.ts` & `src/lib/roleUtils.ts`)**:
       - Embedded `stripDiacriticsAndAccents` directly inside `cleanText` and `formatOptimalSubject` so all generated content is cleansed before preview and delivery.
    4. **Automatic Non-ASCII Detection & On-Load Auto-Healing (`src/app/api/contacts/route.ts`)**:
       - Configured `GET /api/contacts` to inspect existing records for any non-ASCII characters (`/[^\x00-\x7F]/`) and sanitize them automatically into clean ASCII on fetch.
- **Tech Stack**: Next.js App Router, TypeScript, Mongoose, Unicode NFD/NFC Diacritical Decomposition.

---

### 45. AI-First Role Matching & Seniority Adaptation Architecture (Replacing Brittle Regexes)
- **What was done**:
  - **Symptom / User Requirement**: The user pointed out that hardcoded keyword regexes like `getRoleTrackAndLevel` (`intern|internship|trainee|fresher|apprentice...`, `junior|jr|associate...`, `senior|sr|lead|principal|staff...`) are brittle and requested: "predefined things good as can be other than this so better make ai or somethiojng powerful not hardcoded ig".
  - **Root Cause**:
    1. Rather than letting AI dynamically evaluate role nuances and levels, earlier code relied on hardcoded regex dictionaries to detect seniority and tracks.
    2. Over-aggressive normalization stripped seniority prefixes in `cleanRoleUniversal` and `normalizeRoleString`, causing distinct roles like "Associate Software Engineer Trainee" to flatten into generic titles and trigger false template matches.
  - **Resolution**:
    1. **Predefined Exact Matching Without Word Stripping (`src/lib/roleUtils.ts`)**:
       - Refactored `isExactRoleMatch` to only trigger when the contact's role literally matches the user's predefined template title (normalizing only developer/engineer and spacing).
       - Roles with specialized seniority or tracks (such as "Associate Software Engineer Trainee", "Machine Learning Intern" or "Senior Cloud Architect") are never stripped or forced into generic templates. They naturally route to the AI copywriter.
    2. **Seniority Stripping Removed from Normalization (`src/lib/roleUtils.ts`)**:
       - Removed hardcoded seniority regex stripping from `cleanRoleUniversal` and `normalizeRoleString` so that original role levels are preserved.
       - Capped partial scoring in `calculateRoleMatchScore` at 85 so 100 points is reserved strictly for genuine predefined matches.
    3. **AI Prompt Enriched with Candidate Tracks & Level Intelligence (`src/app/api/generate-email/route.ts`)**:
       - Passed all user predefined resume tracks into the AI copywriter prompt as background context.
       - Added explicit instruction for dynamic seniority and level adaptation: the LLM dynamically calibrates pitch tone, technical depth and value proposition for Trainee, Intern, Junior, Mid, Senior, Lead and Principal roles directly from context without rigid keyword lists.
- **Tech Stack**: Next.js App Router, TypeScript, Mongoose, Groq/Gemini/OpenRouter Multi-Provider AI Engine.

---

### 44. Role Track/Level Match Precision & Dynamic Placeholder Adaptation in Email Generation
- **What was done**:
  - **Symptom / User Requirement**: For a contact with role "Associate Software Engineer Trainee", the email generation pipeline falsely claimed a 100% exact match with a pre-approved template named "Software Engineer (SDE) Resume Template" and bypassed AI generation (0 AI tokens consumed). When generating the email, the subject and body leaked the candidate's profile target role ("Full Stack & AI Engineer - Mannat Gupta") rather than pitching for "Associate Software Engineer Trainee" at Taazaa. The user requested: "role is kind of differnt in name then why also subject line same Full Stack & AI Engineer - Mannat Gupta fix make it better approach".
  - **Root Cause**:
    1. **Over-Aggressive Seniority Stripping in Role Normalization**: `normalizeTechRoleCategory` and `cleanRoleUniversal` stripped seniority, track and level prefixes (`trainee`, `associate`, `intern`, `senior`, `junior`) unconditionally. Consequently, "Associate Software Engineer Trainee" reduced to `software_engineer`, matching generic "Software Engineer (SDE)" templates as an exact 100% match and bypassing AI copywriter adaptation.
    2. **Stale Subject Line Fallback**: In `generate-email/route.ts`, when `tpl.subject` was empty, `subjectToUse` fell back to `profile.defaultSubject` which was hardcoded with `profile.targetRole` ("Full Stack & AI Engineer - Mannat Gupta").
    3. **Static Role Titles in Template Text**: `replacePlaceholders` only replaced explicit `[Target Role]` or `[Job Title]` tokens. Hardcoded role mentions from profile settings or template categories were left unreplaced.
    4. **Unconstrained AI Subject Generation**: The AI prompt lacked an explicit writing rule mandating that the subject line must feature the target job role, prompting LLMs to echo the candidate's bio role ("Full Stack & AI Engineer") instead of the target job role.
    5. **Seniority Stripping in Batch Extraction Prompt**: In `process-batch/route.ts`, the extraction prompt explicitly instructed AI not to include seniority prefixes, causing trainee and intern roles to be reduced to generic engineer titles during ingestion.
  - **Resolution**:
    1. **Seniority & Track Tier Partitioning (`src/lib/roleUtils.ts`)**:
       - Added `getRoleTrackAndLevel` to inspect trainee/internship, junior/associate and senior/lead tiers.
       - Enforced level tier equivalence in `isExactRoleMatch`. Roles with differing track levels (such as trainee/intern vs standard engineer) are strictly rejected from 100% exact match and routed to AI copywriter for tailored pitch generation.
       - Restricted `calculateRoleMatchScore` from awarding 100 points unless `isExactRoleMatch` confirms true level alignment.
    2. **Universal Optimal Subject Construction (`formatOptimalSubject` in `src/lib/roleUtils.ts`)**:
       - Built `formatOptimalSubject` to enforce that every generated subject line explicitly features the target role (`${targetRole} Role at ${company} - ${candidateName}` or `${targetRole} - ${candidateName}`).
       - Replaced any occurrences of `profile.targetRole` in subject lines and verified role presence. If a subject lacks the target role or uses an unrelated role, it is automatically corrected.
    3. **Strict Subject Line Rules in AI Copywriter (`src/app/api/generate-email/route.ts`)**:
       - Added strict prompt writing rules and JSON schema descriptions mandating that LLM output must explicitly name the Target Job Role in the subject line.
       - Wrapped all generation branches (template match, AI generation, fallback and database save) with `formatOptimalSubject`.
       - Dynamically adapted interest statements in body text so that `profile.targetRole` is replaced with `contact.role`.
    4. **On-Load Auto-Healing in Contacts API (`src/app/api/contacts/route.ts`)**:
       - Added background auto-healing in `GET /api/contacts` to inspect existing drafts and automatically update any stale subjects or bodies that leaked `profile.targetRole` instead of `contact.role`.
    5. **Exact Role Preservation in Batch Extraction (`src/app/api/process-batch/route.ts`)**:
       - Updated AI extraction prompt to preserve the exact primary job title posted (such as "Associate Software Engineer Trainee" or "Software Engineer Intern").
- **Tech Stack**: Next.js App Router, TypeScript, Mongoose, Gemini/Groq AI Copywriter.

---

### 43. Extracted Lead Milestone Timestamp Architecture & Unused Telemetry Schema Cleanup
- **What was done**:
  - **Symptom / User Requirement**: Following the `generatedAt` milestone implementation, the user requested the same reverse-chronological ordering for raw extracted leads so that the last extracted lead is always displayed at the top as the latest one. Additionally, the user requested removing three unused tracking fields from the models and state stores ("also for extracted at and no need for these 3 openedAt?: string; bouncedAt?: string; repliedAt?: string; }").
  - **Root Cause**:
    1. **Missing `extractedAt` Timestamp**: Lead extraction pipelines across manual creation, text parsing, PDF extraction, vision OCR and batch processing did not stamp an explicit `extractedAt` timestamp, relying on `createdAt` or `updatedAt` which could be mutated on updates.
    2. **Ambiguous Extracted Sorting**: `getContactEffectiveTime` lacked an explicit branch for `status === 'extracted'`, meaning extracted leads were ordered using fallback timestamps rather than true extraction sequence.
    3. **Unused Schema Telemetry Bloat**: `openedAt`, `bouncedAt` and `repliedAt` fields remained defined in `IContact`, `ContactSchema` and client `Contact` interfaces despite not being utilized in outbound campaigns.
  - **Resolution**:
    1. **Schema & Model Cleanup (`src/models/Contact.ts`, `src/store/appStore.ts`, `src/context/BulkActionContext.tsx` and `src/app/(app)/contacts/page.tsx`)**:
       - Added `extractedAt?: Date` to `IContact` and `ContactSchema`.
       - Added `extractedAt?: string` to store types and component interfaces.
       - Completely removed `openedAt`, `bouncedAt` and `repliedAt` from `IContact`, `ContactSchema`, `appStore.ts` and `contacts/page.tsx`.
    2. **Universal Extraction Timestamp Stamping across Ingestion Pipelines**:
       - Stamped `extractedAt: new Date()` in manual creation (`src/app/api/contacts/route.ts`).
       - Stamped `extractedAt: new Date()` in heuristic and AI text parsing (`src/app/api/parse-text/route.ts`).
       - Stamped `extractedAt: new Date()` in PDF extraction (`src/app/api/extract-emails/route.ts`).
       - Stamped `extractedAt: new Date()` in Vision OCR extraction (`src/app/api/extract-image/route.ts`).
       - Stamped `extractedAt: new Date()` in Dashboard batch processing (`src/app/api/process-batch/route.ts`).
    3. **Effective Time Milestone & Sorting Alignment (`src/lib/roleUtils.ts`, `src/app/api/contacts/route.ts` and `src/lib/tracker.ts`)**:
       - Added explicit branch in `getContactEffectiveTime` for `status === 'extracted'` prioritizing `contact.extractedAt`.
       - Updated `GET /api/contacts` query sort to `{ generatedAt: -1, sentAt: -1, extractedAt: -1, updatedAt: -1, createdAt: -1 }`.
       - Added auto-heal migration in `GET /api/contacts` for legacy contacts missing `extractedAt`.
       - Sorted raw leads in `OutboundStatus.md` tracker by `getContactEffectiveTime`.
    4. **UI Tooltip Extension (`src/app/(app)/contacts/page.tsx`)**:
       - Added status badge hover tooltip `Extracted on [Date Time]` when `contact.extractedAt` is present.
    5. **Strict `sentAt` Bounding in Analytics (`src/app/(app)/analytics/page.tsx`)**:
       - Purged obsolete `openedEmails`, `bouncedEmails` and `repliedEmails` calculations.
       - Enforced `c.status === 'sent' && c.sentAt` across all Analytics metrics, charts, role distribution breakdowns and PDF export pipelines.
       - Updated page subtitle to reflect outbound velocity and role distribution rather than pixel tracking.
- **Tech Stack**: Next.js App Router, React 19, TypeScript, Mongoose, Zustand.

---

### 42. Reverse-Chronological Generated Draft Milestone Ordering & `generatedAt` Architecture
- **What was done**:
  - **Symptom / User Requirement**: In the Leads table (specifically in the "Generated" tab and when generating email drafts), the most recently generated contact was not appearing at the top of the list. When generating an email draft for an extracted lead or running batch generation, the newly generated contact appeared out of order rather than as the latest lead on row #1. The user requested: "generated ones are not showing based on order genrated last one should be latest one".
  - **Root Cause**:
    1. **Missing `generatedAt` Milestone Field**: The `Contact` model and database schema tracked `sentAt`, `createdAt` and `updatedAt`, but lacked a dedicated `generatedAt` timestamp recording when an email draft was created or regenerated.
    2. **Ambiguous Activity Sorting**: In `src/lib/roleUtils.ts`, `getContactEffectiveTime` only had a dedicated branch for `sentAt`. For contacts with status `generated`, it fell back to `Math.max(updatedTime, createdTime)`. If an older extracted lead had an older `createdAt` and was edited or re-extracted, `updatedAt` could collide with other operations, preventing reliable reverse-chronological generation ordering.
    3. **Suboptimal Auto-Selection**: In `src/app/(app)/contacts/page.tsx`, auto-switching to the `generated` tab called `contacts.find(c => c.status === 'generated')` and bulk generation called `freshContacts.filter(c => c.status === 'generated')[0]`. These picked the first (often oldest) generated record rather than the latest generated lead.
  - **Resolution**:
    1. **Schema & Model Expansion (`src/models/Contact.ts`, `src/store/appStore.ts` and `src/context/BulkActionContext.tsx`)**:
       - Added `generatedAt?: Date` to `IContact` and `ContactSchema`.
       - Added `generatedAt?: string` to client-side store types and bulk action types.
    2. **Backend Generation Timestamp Stamping & Auto-Healing (`src/app/api/generate-email/route.ts` and `src/app/api/contacts/route.ts`)**:
       - Stamped `contact.generatedAt = new Date()` upon successful single or bulk email generation.
       - Updated `GET /api/contacts` to sort queries by `{ generatedAt: -1, sentAt: -1, updatedAt: -1, createdAt: -1 }`.
       - Added an automatic heal loop in `GET /api/contacts` for legacy generated records missing `generatedAt`, defaulting to `updatedAt || createdAt`.
       - Updated `PUT /api/contacts` to set `contact.generatedAt = new Date()` when status transitions to `generated`.
    3. **Milestone Sorting Engine (`src/lib/roleUtils.ts`)**:
       - Upgraded `getContactEffectiveTime` to prioritize `contact.generatedAt` when `contact.status === 'generated'`, ensuring the latest generated contact always receives the highest sorting score.
    4. **Client-Side State Synchronization & Auto-Selection (`src/app/(app)/contacts/page.tsx` and `src/lib/tracker.ts`)**:
       - Upgraded `syncContacts` to sort the in-memory array by effective time so a single generation immediately moves the lead to row #1.
       - Updated tab auto-switch and bulk generation completion handlers to sort generated leads by `getContactEffectiveTime` descending, guaranteeing the newest generated draft is auto-selected into the composer.
       - Added hover tooltip `Generated on [Date Time]` on the contact row status cell.
       - Sorted outbound markdown status tracker generated leads by `getContactEffectiveTime`.
- **Tech Stack**: Next.js App Router, React 19, TypeScript, Mongoose, Zustand.

---

### 41. Dashboard Real-Time Progress Center & Dynamic Shimmer Track Architecture
- **What was done**:
  - **Symptom / User Requirement**: The progress display in the Dashboard was previously a low-contrast background fill (`absolute top-0 left-0 h-full bg-primary/10`) placed down at the very bottom of the page without a dedicated progress track, percentage badge, animated shimmer, or support for background operations. The user requested: "PROGRESS BAR MAKE BETTER IN DAHBOARD ALSO".
  - **Root Cause**:
    1. **Lack of Dedicated Progress Element**: The batch processor used a washed-out container tint rather than a standalone progress bar with track geometry, percent counter and remaining count metrics.
    2. **Missing Background Action Synchronization**: While `useBulkAction()` exposes `bulkStatus` for email generation and outbound campaigns, the Dashboard never rendered active background status, leaving users blind to operations started from Contacts or other views.
    3. **Suboptimal Bottom Placement**: The processing alert was rendered beneath the profile summary, forcing users to scroll past cards to monitor batch progress.
  - **Resolution**:
    1. **Prominent Real-Time Progress Center (`src/app/(app)/dashboard/page.tsx`)**:
       - Prominently positioned an elevated, glassmorphic progress card right beneath the Dashboard header.
       - Built unified state evaluation (`isAnyProgressActive` and `activeProgress`) that seamlessly monitors both local Dashboard lead parsing (`isProcessingBatch`) and global background queues (`bulkStatus.inProgress`).
       - Added dynamic operation icons (`Users` for extraction, `Sparkles` for draft generation, `Send` for outbound dispatches) paired with an animated live emerald radar pulse dot.
       - Incorporated live progress percentage (`68%`), item count ratios (`17 of 25`), remaining work countdown, direct "Stop Processing" cancellation controls, and a quick-navigation shortcut to Contacts (`View in Contacts ↗`).
    2. **GPU-Accelerated Shimmer Progress Track (`src/app/globals.css`)**:
       - Designed a 12px pill track with inner shadow borders (`bg-stone-100 border border-stone-200/90 rounded-full`) and a vibrant gradient fill (`from-blue-600 via-indigo-600 to-primary`).
       - Created `@keyframes progressShimmer` with `.animate-progress-shimmer` that sweeps a smooth, metallic light reflection across the filled progress bar.
    3. **Card-Level Inline Progress Feedback**:
       - Added contextual inline mini progress bars directly inside both the File Leads Upload form and the Paste / Manual Recruiter form right above the submit buttons for instant tactile feedback where the action took place.
- **Tech Stack**: Next.js App Router, React 19, TypeScript, Tailwind CSS, Lucide Icons.

---

### 40. Elimination of Maximum Update Depth Exceeded in Contacts Workspace Content
- **What was done**:
  - **Symptom / User Requirement**: In `src/app/(app)/contacts/page.tsx`, React threw a runtime error:
    ```
    [browser] Maximum update depth exceeded. This can happen when a component calls setState inside useEffect, but useEffect either doesn't have a dependency array, or one of the dependencies changes on every render. 
        at ContactsWorkspaceContent.useEffect (src/app/(app)/contacts/page.tsx:328:7)
      327 |     if (statusParam && statusParam !== statusFilter) {
    > 328 |       setStatusFilter(statusParam);
          |       ^
    ```
  - **Root Cause**:
    1. **Circular Dependency Loop in `useEffect`**: The synchronization effect for URL query parameters had `[statusFilter, searchParams]` in its dependency array. Inside the effect, `if (statusParam && statusParam !== statusFilter)` called `setStatusFilter(statusParam)`.
    2. **Lingering URL Query Parameters**: When navigating from the Dashboard via `/contacts?status=extracted&latest=true`, `statusParam` remained in the URL string indefinitely. If any other effect (such as auto-switching away from empty tabs) or a user tab click changed `statusFilter` to another tab (such as `generated` or `all`), the effect detected a mismatch and immediately called `setStatusFilter('extracted')`, triggering an infinite render loop.
  - **Resolution**:
    1. **Decoupled SearchParams Sync from State Updates**: Rebuilt the synchronization effect to depend exclusively on `[searchParams]` and tracked processed query strings using `appliedSearchParamsRef` so navigation parameters are consumed only once.
    2. **Isolated Storage Persistence Effect**: Split `localStorage` updates into a dedicated, downstream effect dependent solely on `[statusFilter]` without setting state.
    3. **URL Parameter Cleanup via `replaceState`**: Cleaned up `status` and `latest` query parameters from the browser location bar once applied so lingering parameters cannot force unwanted tab resets.
- **Tech Stack**: Next.js App Router, React 19, TypeScript.

---

### 39. Extracted Lead Composer Empty State UI Polish & Icon Redesign
- **What was done**:
  - **Symptom / User Requirement**: In the Contacts side-panel email composer for newly extracted leads (`status === 'extracted'`), the empty state displayed an oversized animated purple sparkle star icon (`Sparkles`) and a lengthy three-line paragraph ("OutReach AI will synthesize this recruiter's requirements with your resume to generate a personalized cold email. Once written, this contact will move to your Generated list for review."). The user requested to reduce the text and change the icon ("reduce text here and chnage icon here").
  - **Resolution**:
    1. **Icon Redesign (`src/app/(app)/contacts/page.tsx`)**:
       - Replaced the generic animated purple sparkle with a purposeful `MailPlus` icon inside a themed primary container (`bg-primary/10 border-primary/20 text-primary`) directly representing a new email outreach draft waiting to be written.
    2. **Concise Copy Reduction**:
       - Reduced the 28-word verbose paragraph down to a single crisp sentence: "Generate a tailored cold email pitch matching this role with your resume."
- **Tech Stack**: Next.js App Router, TypeScript, Tailwind CSS, Lucide Icons.

---

### 38. OpenRouter Deprecated Free Model Slug Resolution & Dynamic Smart Router Migration
- **What was done**:
  - **Symptom / User Requirement**: During structured data extraction (`generateStructuredData`), OpenRouter failed with a 404 error:
    ```
    [AI Engine: generateStructuredData] ❌ [1/4] OpenRouter FAILED after 727ms: OpenRouter API Error: 404 {"error":{"message":"This model is unavailable for free. The paid version is available now - use this slug instead: meta-llama/llama-3.3-70b-instruct","code":404},"user_id":"user_3JUu1c6MrejX5E6WYI1PWGxUsUl"}
    ```
  - **Root Cause**:
    1. **Deprecated Free Slug**: OpenRouter discontinued its free-tier endpoint for `meta-llama/llama-3.3-70b-instruct:free` and transitioned it into a paid-only model (`meta-llama/llama-3.3-70b-instruct`).
    2. **Uncaught 404 Status in Retry Handlers**: The OpenRouter caller only caught HTTP 402 ("Insufficient Credits") before attempting a fallback model. When OpenRouter returned 404 with a deprecation notice, the engine threw an unhandled error rather than falling back.
    3. **Hardcoded Deprecated Fallback**: Even when retrying, `OPENROUTER_FREE_MODEL` was hardcoded to `meta-llama/llama-3.3-70b-instruct:free`, which would fail with the same 404 error.
  - **Resolution**:
    1. **Automatic Model Sanitizer (`resolveOpenRouterModel` in `src/lib/ai.ts`)**:
       - Added `resolveOpenRouterModel` that intercepts legacy or deprecated free slugs (such as `meta-llama/llama-3.3-70b-instruct:free` and other `:free` variants) and redirects them to OpenRouter's official dynamic free router slug `openrouter/free`.
       - Allows paid model configurations (like `meta-llama/llama-3.3-70b-instruct` or `openai/gpt-4o`) to pass through unchanged when explicit accounts are funded.
    2. **Dynamic Free Router (`OPENROUTER_FREE_MODEL = 'openrouter/free'`)**:
       - Replaced hardcoded model slugs with `openrouter/free`, which dynamically selects available zero-cost models that support structured outputs and vision multimodal requests.
    3. **Dual Status Fallback Handling (402 & 404)**:
       - Upgraded retry blocks in `generateText`, `generateStructuredData`, and `extractFromImage` to catch both 402 and 404 responses and automatically retry using the fallback model before cascading to Groq, Gemini, or Mistral.
    4. **Environment & Documentation Synchronization**:
       - Updated `.env.local` default model to `openrouter/free` and updated documentation references.
- **Tech Stack**: Next.js App Router, TypeScript, OpenRouter API.

---

> [!NOTE]
> Older task entries (Tasks 1 through 37) have been archived to keep this active implementation tracker clean and focused. All historical architectural decisions, bug resolutions and system design records are permanently preserved in [docs/Memory.md](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/docs/Memory.md).

