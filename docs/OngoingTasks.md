# Ongoing & Recently Completed Tasks

This document is a fully independent tracker for active and recently completed implementations for the JobReach AI project. Each task entry is self-contained and details the specific tech stack used, what is happening, the core logic, and the developer thought process behind *how* it was achieved.

---

## 🟢 ACTIVE TASKS

(No active tasks at the moment)

---

## 🔵 RECENTLY COMPLETED

### 33. Analytics Real-Time Sent-Date Tracking, Auto Period Selection & PDF Report Modal Redesign
- **What was done**:
  - **Symptom / User Requirement**:
    1. In Analytics sending velocity and date progress charts, contacts updated today (e.g. edited recruiter details or draft generation) were showing up under today's sending counts even if they were dispatched on earlier dates or resent.
    2. In Day view, clicking a day showed that day's sent emails, but users wanted week and month views to automatically show dispatched emails without requiring manual clicking.
    3. The Export PDF Report dialog had an unstyled form layout with cut-off buttons on small screens and users requested it to match the exact aesthetic and proportions of the "Edit Recruiter Details" modal.
  - **Resolution**:
    1. **Accurate Sent-Date Tracking (`getContactSentDate`)**:
       - Replaced all usages of Mongoose `updatedAt` in `src/app/(app)/analytics/page.tsx` with `getContactSentDate(c)`.
       - Prioritizes `contact.sentAt` over any update timestamps.
       - If an email is resent, `sentAt` reflects the latest dispatch timestamp so it accurately plots on the exact dispatch day.
    2. **Automatic Active Period Selection for Day, Week and Month**:
       - Enhanced `selectedPeriodKey` initialization and time frame switches (`day`, `week`, `month`) to automatically select the active period (current day, current week or current month).
       - Dispatched emails for the selected period are displayed in the list view automatically without needing extra clicks.
    3. **PDF Export Modal UX Redesign (`PdfExportModal.tsx`)**:
       - Redesigned modal layout to match the exact styling, proportions and borders of the Edit Recruiter Details modal (`bg-white border border-stone-200/90 shadow-2xl rounded-3xl w-full max-w-md`).
       - Mounted modal via `createPortal(..., document.body)` with `z-[99999]` so action buttons are never cut off by viewport bounds or parent overflow containers.
       - Auto-populates `From Date` and `To Date` immediately upon opening with a clean date range picker and responsive buttons.
- **Tech Stack**: Next.js App Router, React Portal, Tailwind CSS, Lucide Icons.

---

### 32. Universal Tech Role Canonicalization & Dynamic Exact Matching
- **What was done**:
  - **Symptom / User Requirement**: When a contact had a role like `"Full Stack Developer"`, but the candidate's saved template or profile was named `"Fullstack Engineer"` (or vice versa), the exact match check failed and triggered unnecessary AI generation calls instead of using the candidate's saved pitch template.
  - **Resolution**:
    1. **Universal Canonicalization Engine (`normalizeTechRoleCategory` in `src/lib/roleUtils.ts`)**:
       - Implemented bidirectional discipline canonicalization: maps `Full Stack Developer` <-> `Fullstack Engineer`, `Frontend Developer` <-> `Frontend`, `Backend Developer` <-> `Backend`, `SDE` <-> `Software Engineer`, `DevOps` <-> `DevOps & Cloud Engineer`, `QA` <-> `QA & Test Engineer` and `Data Engineer` <-> `AI & Data Engineer`.
       - Implemented universal dynamic stemming for custom engineering titles (`Golang`, `Rust`, `Blockchain`, `Mobile`, `iOS`, `Android`) so variations like `Golang Developer` and `Golang Engineer` match without needing hardcoded lists.
       - Preserves hybrid conjunctions (e.g. `Mobile & Full Stack`) so multi-disciplinary roles cleanly route to AI customization.
    2. **Template Match Fast-Path (`src/app/api/generate-email/route.ts`)**:
       - Updated Step 1 exact match check before filtering empty templates to use canonicalized role categories.
       - Falls back to `profile.defaultTemplate` if the role matches the candidate default target role.
       - Delivers instant 0ms rendering with zero AI tokens used.
- **Tech Stack**: Next.js App Router, TypeScript, Regex Engine.

---

### 31. Public Email Domain Fix: Prevent Free Providers (Gmail/Yahoo/Outlook) from Being Deduced as Company Names
- **What was done**:
  - **Symptom / User Requirement**: For leads using free public email accounts (e.g. `marktomake24@gmail.com`) where no company name was provided, the extraction and domain deduction logic was extracting or deducing the company name as "Gmail" (or "Google"), leading to generated emails saying "applying to the role at Gmail".
  - **Resolution**:
    1. **Generic Domain Sanitizer (`isGenericCompany` & `GENERIC_EMAIL_DOMAINS`)**:
       - Added comprehensive dictionary of generic public domains (`gmail`, `yahoo`, `outlook`, `hotmail`, `icloud`, `proton`, `protonmail`, `aol`, `zoho`, etc.) in `src/lib/roleUtils.ts`.
       - Created `isGenericCompany(company, email)` to detect and reject placeholders and public email domains as company names.
       - Updated `inferCompanyFromEmail` so public email domains are never inferred as company names, returning `'your company'` / empty string instead.
    2. **AI Extraction Prompt Safeguards**:
       - Updated extraction prompts across `process-batch`, `parse-text`, `extract-emails`, and `extract-image` to explicitly instruct the LLM: *NEVER infer or use generic public email providers (Gmail, Yahoo, Outlook, etc.) as the company name. If a lead uses @gmail.com and no company is mentioned, leave company blank.*
    3. **Pipeline Sanitization & Auto-Healing**:
       - Auto-heals existing contacts in `GET /api/contacts` and `POST /api/generate-email`: any contact with `marktomake24@gmail.com` (or other generic emails) where company was set to "Gmail" automatically clears `company` to `""`.
       - In `generate-email/route.ts`, sanitized generated subject lines and bodies to replace any accidental "at Gmail" with "with your team" and prevent appending "at Gmail" to subject lines.
- **Tech Stack**: Next.js App Router, MongoDB / Mongoose, TypeScript.

---

### 30. Documentation UX: Interactive Hover Micro-Animations & "On This Page" Selection Highlighting
- **What was done**:
  - **Goal**: Elevate the Documentation portal (`src/app/(app)/documentation/page.tsx`) with lively hover micro-animations and instantaneous, visible visual feedback when navigating via the floating "On This Page" Table of Contents (TOC).
  - **Resolution**:
    1. **"On This Page" TOC Hover Micro-Animations**:
       - Hovering any item applies a smooth horizontal slide (`hover:translate-x-1.5`), a soft pill background transition (`hover:bg-stone-100/80 hover:text-stone-900`), and smoothly reveals a chevron arrow icon (`ChevronRight`) sliding forward from `-translate-x-1` to `translate-x-0`.
    2. **Active & Selected TOC State**:
       - The active heading displays a clean rounded warm amber pill (`text-amber-950 bg-amber-100/75 font-bold translate-x-1 shadow-2xs`), without any awkward left-side border lines.
       - Features an animated ping ripple ring (`bg-amber-400/50 animate-ping`) framing the solid amber indicator dot.
    3. **Target Card/Section Focus on Selection (No Blue Borders)**:
       - Clicking any TOC item immediately scrolls to the target (`scroll-mt-24` ensuring it is never obscured by headers).
       - Applies a 2.8-second warm amber focus border with a soft halo (`border-amber-400 ring-2 ring-amber-400/25 scale-[1.008] shadow-md bg-amber-50/20`), completely removing the harsh royal blue ring.
       - Displays a pulsing warm badge (`<Sparkles /> Selected`) in the card header.
    4. **Universal Coverage Across All Sections**:
       - Applied across Getting Started (`overview`, `env-setup`, `pipeline`), Gmail OAuth Setup (`step-by-step`, `live-diagnostics`), AI Outreach Personalization (`ai-bio`, `ai-context`, `role-templates`, `role-matching-rules`, `ai-blueprint`), and all 11 error diagnostic cards in Troubleshooting.
    5. **Streamlined & Non-Technical Role Matching Layout**:
       - Removed redundant dual cards and upgraded the table to 10 comprehensive, non-technical dimensions (When is it used?, How fast is it?, Cost to Use, Email Personalization, Which Resume is Attached?, Setup Required, Can I Review & Edit?, Best Suited For, Reliability & Downtime, and Tone & Control).
       - Clean typographical presentation with zero icons inside the table (both header and body cells).
       - Removed all em dashes and commas before conjunctions (`and`, `but`, `or`).
       - Added generous `mt-8` vertical gap between the comparison table and the bottom safety card.
       - Re-engineered the bottom clean-up card into plain, non-technical English: *"Built-in Smart Clean-Up (Zero Effort Required)"* with 2 simple cards (Fixes Messy Job Titles, Finds Missing Company Names) and an amber accident protection banner that explains placeholder safeguards without technical jargon.
- **Tech Stack**: Next.js App Router, React, Tailwind CSS, Lucide Icons.

---

### 29. In-App Documentation Expansion: Real-World Troubleshooting Hub
- **What was done**:
  - **Goal**: Expand the in-app documentation troubleshooting hub in `src/app/(app)/documentation/page.tsx` with practical, real-world failure cases and clear, human-friendly remediation steps.
  - **Resolution**:
    1. **Added 5 Essential Troubleshooting Scenarios**:
       - `OpenRouter Out of Credits (402)`: Explains automatic fallback to free models (`meta-llama/llama-3.3-70b-instruct:free`) and how to configure alternate providers (Groq).
       - `Gmail Daily Sending Limit (550 / 421)`: Clarifies the 500 email/24hr ceiling on personal Gmail accounts (vs 2,000 on Workspace) and recommends delay and batch pacing.
       - `Google Token Expired / Invalid Grant`: Explains password change and token expiry causes, pointing directly to the 1-click "Connect Gmail" button.
       - `PDF or Image Not Extracting Leads`: Guides users on OCR contrast, selectable text requirements, and fallback to direct text pasting.
       - `Resume Attachment Too Large (552)`: Explains Gmail's 25MB attachment ceiling and PDF compression best practices.
    2. **Updated Sticky TOC Sub-Navigation**: Added matching anchor links with smooth scroll targets.
- **Tech Stack**: Next.js App Router, React, Tailwind CSS, Lucide Icons.

---

### 28. Smart Resume Recommendation: Vibrant Orange CTA & Accurate Role Data Matching
- **What was done**:
  - **Symptom / User Requirement**: The Smart Resume Recommendation banner in the Dashboard used a dark mustard-amber background with dark/unreadable text. Furthermore, the role categorization over-indexed on raw PDF context rather than actual candidate lead roles, and did not properly account for existing templates with matching naming variations.
  - **Resolution**:
    1. **Vibrant Orange CTA**: Redesigned the button with `bg-orange-600 hover:bg-orange-500 !text-white font-bold`, active click scale, and glowing orange shadow (`shadow-md shadow-orange-600/25`), ensuring high contrast against the banner.
    2. **Refined Warm Banner Palette**: Upgraded the card with `bg-gradient-to-r from-orange-50/80 via-white to-amber-50/40 border-orange-200/90`, bright orange sparkles icon badge, and deep amber text hierarchy.
    3. **Precise Data Categorization**:
       - Prioritizes valid `c.role` over raw context strings.
       - Checks `profile.resumeTemplates` across both category and template names (including substring & keyword overlap) so templates the user already created are recognized.
       - Ranks categories by highest lead count first and recommends the top role lacking a template.
- **Tech Stack**: Next.js App Router, React useMemo, Tailwind CSS.

---

### 27. Zero-Clutter Arrow Key Lead Navigation (↑ / ↓ when not typing)
- **What was done**:
  - **Symptom / User Requirement**: Rapidly reviewing and advancing through dozens of leads using mouse clicks is repetitive. The user requested keyboard arrow navigation (`↑` / `↓`) without adding extra buttons to the UI, while strictly ensuring it never interferes when editing text in the email subject or body.
  - **Resolution**:
    1. **Active Focus Shield**: Checks `document.activeElement` for `input`, `textarea`, or `isContentEditable`. If the user is currently editing text, arrow keys function normally for text cursor movement without switching leads.
    2. **Modal Protection**: Ignores keystrokes if add/edit lead modals, confirmation dialogs, or PDF context viewers are active.
    3. **Seamless Queue Navigation**: When active outside text inputs, `↓` selects the next lead and `↑` selects the previous lead in the active filter list, calling `handleSelectContact` and smoothly scrolling the active table row into view (`scrollIntoView({ behavior: 'smooth', block: 'nearest' })`).
- **Tech Stack**: Next.js App Router, React Keyboard Event Listeners, DOM ScrollIntoView.

---

### 26. Intelligent Contact Progression on Email Send (Queue Advance vs. 'All' Anchor)
- **What was done**:
  - **Symptom / User Requirement**: When dispatching an outreach email from a working queue (such as the `generated` drafts tab), the contact's status changes to `sent`, removing it from the view. The user wants the editor to automatically progress to the next available contact in that queue without requiring manual row clicks. However, when working in the overarching `all` tab, the user requested that the app must *not* advance, keeping them anchored on the sent contact to observe the updated "Sent" badge and timestamp.
  - **Resolution**:
    1. **Context-Aware Send Progression**:
       - In `statusFilter === 'all'`: Stays anchored on the sent contact (`freshSelf`), updating the fields without jumping.
       - In filtered queues (`statusFilter !== 'all'`): Automatically selects the next contact in the queue (`remainingInFilter[prevIndex] || remainingInFilter[remainingInFilter.length - 1]`), updating `selectedContact`, `emailFields`, and `jobreach_contacts_selected` in localStorage while leaving the 5s success toast intact.
- **Tech Stack**: Next.js App Router, React State, LocalStorage Sync.

---

### 25. Contacts Filter Tabs Hierarchy: Sent in Primary Bar & In-Flight Statuses in Extra
- **What was done**:
  - **Symptom / User Requirement**: With hundreds of sent outreach emails (e.g. 676 leads), placing the `sent` status inside the "Extra" dropdown forced unnecessary clicks for users checking sent campaigns. Furthermore, having transient in-flight states (`generating`, `sending`) cluttering the main bar was distracting.
  - **Resolution**:
    1. **Primary Visible Tabs**: Reorganized main status bar in `contacts/page.tsx` to display: `all` ➔ `extracted` ➔ `generated` ➔ `sent` ➔ `failed`. This reflects the full end-to-end outreach lifecycle at a glance.
    2. **Extra Dropdown Restructured**: Limited the "Extra ▾" dropdown strictly to active in-flight execution states: `generating` and `sending`, equipped with animated pulse indicators.
- **Tech Stack**: Next.js App Router, React, Tailwind CSS.

---

### 24. Extracted-to-Generated Email Draft Generation Flow & Visual Telemetry
- **What was done**:
  - **Symptom / Confusion**: When a user selected an extracted lead under the "Extracted" filter and clicked "Write AI Email", the lead immediately changed status to "generated" and vanished from the table. Simultaneously, an auto-advance timeout (`handleSelectContact(remainingExtracted[0])`) abruptly jumped to another contact after 600ms, while the success feedback message was rendered below the fold at the very bottom of the composer. The user was left confused, seeing an abrupt flash with no visible feedback or generated draft.
  - **Resolution**:
    1. **Eliminated Disorienting Auto-Advance**: Removed the aggressive 600ms `handleSelectContact` jump. The user remains anchored on the contact for which they just generated an email, allowing them to see, read, and review the draft.
    2. **Paced Generation Animation**: Enforced a minimum 800ms loading duration with a clear loading spinner and status message (`Writing Personalized Outreach Pitch...`) so the action feels deliberate, intentional, and reassuring rather than an abrupt glitch.
    3. **Seamless Tab Synchronization**: When generating an email from the `extracted` filter tab, the app automatically switches `statusFilter` to `'generated'`. This ensures the contact remains visible and highlighted in the table with its green "Generated" badge rather than disappearing into an empty state.
    4. **Unmissable Top Banner Notification**: Moved `feedbackMsg` to the top of the composer inputs (directly above the Subject line). Renders a prominent green card: `Email Draft Ready to Review! 🎉 [Status: Generated]` with an explanation and an optional helper button (`Write next lead (X left) ➔`) to allow manual navigation to remaining extracted leads whenever the user is ready.
- **Tech Stack**: Next.js App Router, React Hooks, Zustand, Tailwind CSS.

---

### 23. Comprehensive AI Engine & Extraction Console Logging Architecture
- **What was done**:
  - **Goal**: Provide transparent, high-visibility server-side console logs so developers and users can easily trace which AI provider is executing, which model is called, request latency, status codes, retries, and exactly when and why fallback triggers occur.
  - **Resolution**:
    1. **AI Engine Lifecycle Telemetry (`src/lib/ai.ts`)**:
       - Added structured prefix tags: `[AI Engine: generateText]`, `[AI Engine: generateStructuredData]`, and `[AI Engine: extractFromImage]`.
       - Logs primary AI choice and execution pipeline order (e.g. `Pipeline: GROQ -> OPENROUTER -> GEMINI -> MISTRAL`).
       - Logs individual attempt index, model, timeout cap, and active status (`⏳ Querying OpenRouter...`).
       - Tracks exact millisecond durations (`duration = Date.now() - startTime`) upon success or failure.
       - Logs explicit warning messages on provider retries (OpenRouter 402 free model fallback, Mistral 429 backoff, Groq 404 model rerouting, Gemini 404/503 retry).
       - Clearly announces when a provider succeeded or if all providers were exhausted.
    2. **API Endpoint Route Telemetry**:
       - `/api/process-batch`: Logs batch payload size, selected AI, extraction record count, heuristic fallback triggers (email domain inference & regex name extraction), and per-lead save status with source attribution (`[Source: AI Extracted]` vs `[Source: Heuristic Rule Fallback]`).
       - `/api/generate-email`: Logs whether an email used a 100% exact match template (0 token cost) or dynamic AI copywriting, which provider ran, generated subject lines, or if fallback role templates engaged.
       - `/api/parse-text` & `/api/extract-emails`: Logs input size, duplicate filtering, AI extraction matching, and contact creation.
       - `/api/extract-image`: Logs image file size, MIME type, OCR lead detection count, and database upserts.
       - `/api/generate-default-template`: Logs template parameters and generation outcomes.
- **Tech Stack**: Next.js App Router, TypeScript, Server Console Logging.

---

### 22. AI Provider Resilience & Fast Fallback (OpenRouter 402, Gemini Timeout & Mistral 429)
- **What was done**:
  - **Symptom 1 (OpenRouter 402 Insufficient Credits)**: When calling OpenRouter with `openai/gpt-4o`, requests failed with HTTP 402 (`"This request requires more credits, or fewer max_tokens. You requested up to 400 tokens, but can only afford 393."`).
  - **Symptom 2 (Excessive Fallback Latency / Gemini Timeout)**: If OpenRouter stalled or failed, the user experienced a 60+ second hang because Gemini and OpenRouter were configured with 30s-45s timeouts (`AbortSignal.timeout(45000)`).
  - **Symptom 3 (Mistral 429 Rate Limit)**: Mistral free tier returned HTTP 429 (`Rate limit exceeded`), causing bulk extraction in `/api/process-batch` to fail.
  - **Resolution**:
    1. **Aggressive Low-Latency Timeouts**:
       - Reduced text/structured timeouts from 30s-45s down to 6s-8s (`OpenRouter: 7s`, `Groq: 6s`, `Gemini: 8s`, `Mistral: 7s`).
       - Vision timeouts reduced from 45s down to 10s-12s.
    2. **Automatic OpenRouter 402 Free Model Fallback**:
       - When OpenRouter returns 402 (credit limit reached for paid model), it immediately retries with `meta-llama/llama-3.3-70b-instruct:free` ($0 cost, 0 credits required).
       - Default `OPENROUTER_MODEL` in `.env.local` set to `meta-llama/llama-3.3-70b-instruct:free`.
    3. **Sub-second Groq Priority in Fallback Chain**:
       - In `attemptOrder` across `generateText`, `generateStructuredData`, and `extractFromImage`, Groq (`openai/gpt-oss-20b` for text, `qwen/qwen3.8-27b` for vision) is placed as the immediate second provider (`[primary, Groq, ...]`).
       - If OpenRouter or any primary provider fails, Groq takes over in < 500ms with its 14,400 daily request limits.
    4. **Mistral 429 Backoff & Automatic Downgrade**:
       - On HTTP 429, Mistral backs off 800ms and retries with `mistral-small-latest`. If still rate limited, it smoothly falls over to Groq or Gemini without terminating batch processing.
- **Tech Stack**: OpenRouter API, Groq Cloud, Google Gemini v1beta, Mistral AI, Next.js, TypeScript.

---

### 21. Groq Migration to Production Open Model (openai/gpt-oss-20b)
- **What was done**:
  - **Symptom**: Groq structured generation and text generation failed with `404 model_not_found` (`The model llama-3.1-8b-instant does not exist or you do not have access to it`).
  - **Root Cause**: On Groq's Developer / Standard tier in 2026, `llama-3.1-8b-instant` and `llama-3.3-70b-versatile` were designated as Enterprise-only ("Contact Sales") or decommissioned. The officially recommended, high-speed open-weight production models available on standard API keys are `openai/gpt-oss-20b` (1000 T/sec, 131k context) and `qwen/qwen3.8-27b` (450 T/sec, multimodal vision).
  - **Resolution**:
    - Updated `resolveGroqModel()` in `src/lib/ai.ts` to map all deprecated/inaccessible Llama model names (`llama-3.1-8b-instant`, `llama-3.3-70b-versatile`, `llama3-70b`, `llama*`) to `openai/gpt-oss-20b`.
    - Configured `GROQ_MODEL=openai/gpt-oss-20b` in `.env.local` and in documentation examples.
    - Updated `runGroq` in `generateText` and `generateStructuredJSON` to retry with `openai/gpt-oss-20b` and `qwen/qwen3.8-27b` on 404/400.
    - Updated `extractFromImage` to use Groq's dedicated active vision model `qwen/qwen3.8-27b`.
- **Tech Stack**: Groq API, Next.js, TypeScript.

---

### 20. Review Leads Navigation & Latest Contact Restoration Fix
- **What was done**:
  - **Symptom**: Clicking "Review Leads ↗" from the Dashboard opened the 2nd contact in the list rather than the latest contact that was just uploaded / created.
  - **Root Cause**:
    - The initial restore hook in `/contacts` gave priority to `savedInFilter` (`savedId` from `localStorage`) over `sortedCandidates[0]`.
    - When new leads were uploaded or created, `savedId` in `localStorage` still held the previous contact (which became item #2 once the new lead was added at index 0). Because item #2 was found, the app selected the 2nd contact instead of the newly created lead.
  - **Resolution**:
    - Updated `contacts/page.tsx` restore logic to detect `latestParam === 'true'` (from "Review Leads ↗") and enforce selecting `latestCandidate` (`sortedCandidates[0]`).
    - Even without `latest=true`, if `savedInFilter` is not the latest contact (i.e. a newer contact exists), it now defaults to the latest candidate (`sortedCandidates[0]`).
    - Updated "Review Leads ↗" and "Review & Send Emails" links on the dashboard to route to `/contacts?latest=true` and clear `jobreach_contacts_selected`.
    - Added automatic stale selection clearing when new leads are created/parsed on the Dashboard (`localStorage.removeItem('jobreach_contacts_selected')`).
    - In `contacts/page.tsx`, `handleAddSubmit` now immediately auto-selects the newly created contact (`handleSelectContact(data.contact)`).
- **Tech Stack**: Next.js App Router, React Hooks, LocalStorage, Zustand.

---

### 19. Contact Composer Single-Send Anchoring & Auto-Advance Elimination
- **What was done**:
  - **Symptom**: In the Outreach Workspace (`/contacts`), after sending an email to the latest contact (or any contact in the "ALL" view), the editor automatically jumped / advanced to the next contact in the queue instead of staying anchored on the sent lead.
  - **Root Causes**:
    1. An automatic queue advancement helper (`selectNextContactInQueue`) was actively advancing `currentIndex + 1` whenever `res.ok` succeeded.
    2. An initial contact restore `useEffect` with `[storeContacts]` in its dependency array was re-running on every background contact sync (`syncContacts`). If `selectedContact` had not yet been updated or had an out-of-sync localStorage ID, it would overwrite the active contact with `savedInFilter` or the first item.
  - **Resolution**:
    - Completely removed `selectNextContactInQueue` logic.
    - Updated `sendSelectedEmail`: upon successful dispatch (`res.ok`), it sets feedback to `'Email dispatched successfully!'`, synchronizes contacts from DB, anchors directly on `freshSelf`, updates `localStorage.setItem('jobreach_contacts_selected', freshSelf._id)`, and synchronizes `emailFields` with zero jumping.
    - Added `hasRestoredInitialContact` ref and `selectedContactRef` check to ensure the initial restoration effect runs only once on initial mount and never overrides an active contact during background list mutations or store updates.
- **Tech Stack**: Next.js App Router, Zustand, React Hooks, GSAP.

---

### 18. Groq Llama 3.1 8B Instant Migration (Fix Retired llama-3.3-70b-versatile 404)
- **What was done**:
  - **Symptom**: Groq structured text generation failed with `404 model_not_found` (`The model llama-3.3-70b-versatile does not exist or you do not have access to it`).
  - **Root Cause**: Groq deprecated and retired `llama-3.3-70b-versatile`. Additionally, `resolveGroqModel` was forcing the retired model ID.
  - **Resolution**:
    - Updated `resolveGroqModel()` in `src/lib/ai.ts` to map retired 70b model names to the universal, high-speed `llama-3.1-8b-instant`.
    - Configured `GROQ_MODEL=llama-3.1-8b-instant` in `.env.local`.
    - Added automated retry on 404/400 targeting `llama-3.1-8b-instant` in `runGroq` across `generateText` and `generateStructuredJSON`.
    - Updated decommissioned vision fallback model `llama-3.2-11b-vision-preview` to Groq's active vision model `qwen/qwen3.8-27b` in `extractFromImage`.
    - Synchronized documentation examples.
- **Tech Stack**: Groq API (OpenAI Compatible), TypeScript, Next.js.

---

### 17. Google Gemini 3.8-Flash Migration (Fix Discontinued gemini-2.5-flash 404)
- **What was done**:
  - **Symptom**: Gemini vision extraction threw HTTP 404 (`This model models/gemini-2.5-flash is no longer available to new users. Please update your code to use models/gemini-3.8-flash...`).
  - **Model Resolution Update (`src/lib/ai.ts`)**:
    - Updated `resolveGeminiModel` to map default, unconfigured, or deprecated model values (`gemini-2.5-flash`, `gemini-3.6-flash`) to `'gemini-3.8-flash'`.
    - Configured `GEMINI_MODEL=gemini-3.8-flash` in `.env.local`.
    - Added automatic retry on 404/503/429 targeting `gemini-3.8-flash` across `extractFromImage`, `generateText`, and `generateStructuredJSON`.
    - Updated in-app documentation sample environment variables.
- **Tech Stack**: Google Gemini REST API v1beta, TypeScript, Next.js.

---

### 16. Landing Page Left Hero Typography Entrance Animation Fix
- **What was done**:
  - **Root Cause**: The left column typography elements (headline, subtext, CTA buttons, feature checkmarks) were marked with static `opacity-0` and CSS animation classes (`animate-fade-in-up`) referencing a missing `@keyframes fadeInUp` rule. The GSAP timeline only animated `.hero-particle-container` and `.hero-navbar`, leaving the entire left column permanently hidden at 0% opacity.
  - **GSAP Synchronized Entrance**: Added `.hero-left-col > *` to the entrance GSAP timeline (`fromTo({ y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.12 })`), smoothly animating in the headline, copy, and action buttons right after the preloader finishes.
  - **CSS Cleanup & Keyframes**: Added `@keyframes fadeInUp` to `src/app/globals.css`, removed hardcoded `opacity-0` from the HTML tags, and ensured pointer events are enabled on the navbar upon animation completion.
- **Tech Stack**: GSAP, Next.js App Router, Tailwind CSS, CSS Animations.

---

### 15. Modern THREE.Timer Migration & Deprecated Clock Console Filter
- **What was done**:
  - **THREE.Timer Migration**:
    - Replaced deprecated `THREE.Clock` / `state.clock.elapsedTime` usage in landing page 3D components (`Background3D.tsx`, `ParticleHero.tsx`) with the modern `THREE.Timer` API introduced in Three.js `r163+` / `r183+`.
    - Created a shared utility `src/lib/threeTimer.ts` (`createThreeTimer`) that connects `THREE.Timer` to the Page Visibility API (`timer.connect(document)`), preventing huge frame delta spikes when switching browser tabs.
  - **Console Warning Interception (`THREE.setConsoleFunction`)**:
    - Leveraged official `THREE.setConsoleFunction` and browser-level `console.warn` interceptor in `src/lib/threeTimer.ts` to silence the external `@react-three/fiber` canvas wrapper's internal `new THREE.Clock()` deprecation warning.
- **Tech Stack**: Three.js, React Three Fiber, TypeScript, Next.js.

---

### 14. 100% Exact Role Match vs Dynamic AI Generation, Universal Normalization & Queue Selection Anchor
- **What was done**:
  - **100% Exact Role Match Engine (`/api/generate-email/route.ts`)**:
    - Prioritized user-saved targeted Role Resume Templates (`profile.resumeTemplates`) over the generic default template.
    - Added deterministic exact matching (`isExactRoleMatch` in `src/lib/roleUtils.ts`). When a lead's normalized role strictly matches a saved template or default target role, the system applies the pre-approved template directly with dynamic placeholder substitution (`[Recruiter Name]`, `[Company]`, `[Target Role]`, `[Your Name]`, `[Links]`).
    - Guarantees **0 AI token cost**, prevents LLM rate-limit errors, and eliminates mid-generation latency for standard roles.
  - **Dynamic AI Generation Fallback for Hybrid Roles**:
    - When a role is hybrid, specialized, or unlisted (e.g. *"Mobile and Full Stack Engineer"*), the system bypasses template reuse and routes directly to the AI engine to compose a hyper-targeted cold pitch matching both requirements.
  - **Universal Role Normalization (`cleanRoleUniversal` in `src/lib/roleUtils.ts`)**:
    - Replaced brittle hardcoded keyword maps (`fullstack`, `frontend`, etc.) with a pure mathematical string normalizer.
    - Strips parenthetical noise (`\s*\([^)]*\)` like `(SDE)`, `(Developer)`), cleans seniority prefixes (`junior`, `sr`, `lead`, `principal`, `intern`), and removes spaces/hyphens so `"Full Stack Engineer"` cleanly equals `"Fullstack Engineer"` deterministically.
  - **Corporate Domain Company Deduction (`inferCompanyFromEmail`)**:
    - When lead company is blank or generically set to `"your company"`, extracts root domain name (e.g. `info@createdinam.com` -> `Createdinam`), capitalizing cleanly and filtering out public providers (`gmail`, `outlook`, `yahoo`, `hotmail`).
  - **Role-Matched Resume Attachment (`/api/send-email/route.ts`)**:
    - When sending an email, automatically inspects `profile.resumeTemplates` and attaches the role-specific PDF resume corresponding to the contact's targeted category, falling back to the master default resume.
  - **Email Body Deduplication Safeguards (`deduplicateEmailBody`)**:
    - Applied in `settings/route.ts` and `generate-default-template/route.ts` to detect and strip duplicated sign-offs or repeat body text.
  - **Contacts Queue Auto-Advance & Selection Anchor (`contacts/page.tsx`)**:
    - Fixed the glitch where sending the last contact in queue caused the UI to jump erratically to earlier contacts. Anchors properly onto the updated sent contact or adjacent lead.
- **Tech Stack**: Next.js App Router, TypeScript, Mongoose, Gemini/Mistral/Groq AI SDKs, Zustand, Tailwind CSS v4.

---

### 13. Full Viewport Height Workspace, Sidebar Branding & Analytics Typography Polish
- **What was done**:
  - **Full Viewport Height Workspace (`contacts/page.tsx`)**: Replaced fixed subtractive height `h-[calc(100vh-80px)]` with `flex-1 h-full min-h-0 flex flex-col`. The workspace and split-screen cards now stretch smoothly down to fill 100% of the main canvas height without leaving empty margin/whitespace at the bottom.
  - **Expanded Editor Split Ratio**: Increased right-panel Email Composer split width allocation from **55% to 62%** (and left Leads Table to **38%**) on desktop displays for maximum writing and draft editing room.
  - **Sidebar Logo & Navigation Polish (`SidebarNav.tsx`)**:
    - Aligned logo badge to `--landing-orange` (`#f97316`) with pure white `<Send>` paper plane icon (`color="#ffffff" stroke="#ffffff"`) and white border (`border-white/40`), removing dark gradient overlays.
    - Formatted branding title as **OutReach AI** in `font-bold text-xl text-stone-800`.
    - Increased navigation item font size to `text-[13.8px]` with regular font weights (`font-medium` for active items, `font-normal` for inactive items) and scaled icons to `w-4.5 h-4.5`.
  - **Analytics Role Breakdown Typography (`analytics/page.tsx`)**: Bumped font sizes across the Role-Based legend table (role titles and count badges to `text-sm`, headers to `text-sm font-bold`, sub-role descriptions to `text-xs`).
  - **Tailwind CSS v4 IDE Cleanups**: Converted arbitrary bracketed z-index classes (`z-[99999]`) to Tailwind v4 native format (`z-99999`) across portal modals and fixed dashboard card height classes (`min-h-127.5`, `max-h-80`).
- **Tech Stack**: Next.js App Router, Tailwind CSS v4, GSAP, TypeScript, Lucide Icons.

---

### 1. Smart Role-Based Resume Templates & Automated Recommendations (100% Free)
- **What was done**:
  - **Schema & Store Updates**: Updated `src/models/Profile.ts`, `src/store/appStore.ts`, and `src/app/api/settings/route.ts` to support `resumeTemplates` array (`id`, `name`, `roleCategory`, `isDefault`, `resumeName`, `fileUrl`, `bioHook`).
  - **Smart Role Recommendations**: Created `src/components/SmartRoleRecommendation.tsx` and embedded it into `src/app/(app)/dashboard/page.tsx`. It analyzes lead roles and triggers an action card when 5+ leads match a role category (e.g. Backend, Frontend, DevOps, Full Stack).
  - **Targeted Resumes Manager & AI Bio Hook Generator**: Built Step 5 ("Role Resumes" tab) in `src/app/(app)/settings/page.tsx` for creating and managing targeted resume templates. Added a dedicated `Generate via AI` button right next to the **Role Bio Hook** label, backed by `/api/generate-default-template/route.ts` to automatically generate high-impact 2-3 sentence bio hook summaries tailored to any selected job role category.
  - **URL Parameter Navigation**: Implemented URL parameter deep-linking support (`?tab=roleTemplates&category=Backend`) with `<Suspense>` wrapper in `src/app/(app)/settings/page.tsx`.
  - **Auto-Matching Outreach AI**: Enhanced `src/app/api/generate-email/route.ts` to automatically match recruiter lead roles to the user's targeted resume template bio hooks.
- **Tech Stack**: Next.js App Router, TypeScript, Mongoose, Zustand, Lucide Icons, Gemini AI SDK.

---

### 2. Role Categorization, Analytics Normalization & MongoDB Sanitization
- **What was done**:
  - **Target Role Normalization**: Refactored `normalizeRole` in `src/app/(app)/analytics/page.tsx` to evaluate `userTargetRole = profile?.targetRole` and `fullstack` keywords *before* testing general `/\bai\b/` regex rules. This prevents user target roles ("Full Stack & AI Engineer") from being misclassified under "AI & Machine Learning".
  - **Context-Aware Analytics Breakdown**: Enhanced `normalizeRole` to inspect full contact context (`role` + `rawContext` + `subject`), accurately bucketing leads into technical categories (*MERN Stack Engineering*, *Frontend Engineering*, *Backend*, *AI & Machine Learning*, *DevOps & Cloud*, *Quality Assurance*, *Design & UI/UX*, *Software Engineering*).
  - **MongoDB Atlas Role Restoration**: Parsed source `rawContext` blocks across all 626 contacts in MongoDB Atlas to restore exact, individual job titles (*Associate Director HR*, *Head of Talent Acquisition*, *Senior Frontend Engineer*, *MERN Stack Developer*, *SDE1*, *Python / AI-ML Engineer*, *VP of People & Culture*, etc.).
  - **HR Role Standardization**: Updated HR/Recruiter entries in MongoDB Atlas to the user's target role ("Full Stack & AI Engineer") while leaving technical engineering titles untouched.
  - **UI Label Standardization**: Renamed all table header and detail card labels from `"Target / Recipient Title"` to `"Target Role"` across `src/app/(app)/contacts/page.tsx` and `src/app/(app)/analytics/page.tsx`.
- **Tech Stack**: Next.js, MongoDB Atlas / Mongoose, Recharts, TypeScript.

---

### 3. URL Deep-Linking & Reactive Side-Panel State Sync
- **What was done**:
  - **Reactive Contact Selection**: Updated `useEffect` in `src/app/(app)/contacts/page.tsx` to listen reactively to `searchParams` (`search` & `id` query params).
  - **Analytics-to-Contacts Deep Links**: Clicking a contact row or link in Analytics (`/contacts?search=email`) now automatically finds the matching contact, scrolls their table row into view, and opens their specific side-panel email composer, replacing any stale previously opened contact state.
- **Tech Stack**: Next.js App Router `useSearchParams`, GSAP animations, React State.

---

### 4. Tailwind CSS Lint & Layout Cleanup
- **What was done**:
  - Cleaned up Tailwind arbitrary value compiler warnings in `src/app/(app)/settings/page.tsx` (`min-h-[125px]` -> `min-h-31.25` and `min-h-[400px]` -> `min-h-100`).
- **Tech Stack**: Tailwind CSS v4, Next.js.

---

### 5. Strict Target Role HR & Recruiter Sanitization Engine
- **What was done**:
  - **Centralized Sanitization Module (`src/lib/roleUtils.ts`)**: Created `isHRRole`, `isNonTechnicalOrHr`, and `sanitizeTargetRole` helpers. Captures all HR, Recruiter, Talent Acquisition, Staffing, Sourcing, Hiring Manager, People Operations, TA Specialist, CHRO, and CPO titles while preserving technical engineering leadership titles (*e.g., "Head Performance Engineering", "Engineering Manager", "Director of Engineering"*).
  - **Settings & API Validation**: Enforced target role validation in `src/app/(app)/settings/page.tsx` and `src/app/api/settings/route.ts` so users cannot save or navigate step tabs with an HR/Recruiter title as their candidate Target Job Role.
  - **AI Ingestion Safeguards**: Updated system prompts and applied `sanitizeTargetRole` across all ingestion endpoints (`extract-image`, `process-batch`, `parse-text`, `extract-emails`) so AI vision/text extractions never store HR titles as candidate target roles.
  - **Contacts & Analytics Display Protection**: Updated `POST`/`PUT` handlers in `/api/contacts` and target role rendering in `contacts/page.tsx` & `analytics/page.tsx` to automatically fallback to candidate target role (*"Full Stack & AI Engineer"*) whenever an HR title is encountered.
- **Tech Stack**: Next.js App Router, TypeScript, Mongoose, Regex Engine.

---

### 6. Smart DB Role Classification, Intern Consolidation & AI Outreach Polish
- **What was done**:
  - **Auto-Detected Database Categories**: Configured Quick Select Category in `src/app/(app)/settings/page.tsx` to automatically extract, classify, and display target job categories from stored contacts in MongoDB (`detectedDbRoles`).
  - **Intern & Trainee Consolidation**: Eliminated standalone `"Software Engineering Intern"` category pills. Intern, Trainee, Fresher, and Co-op roles are now automatically mapped into standard technical categories (`Software Engineer (SDE)` or domain-specific roles like `Frontend Developer` or `Backend Engineer`).
  - **Slash Removal & Standard Naming**: Renamed category tags containing slashes to clean ampersand formats (`AI & Data Engineer`, `DevOps & Cloud Engineer`, `QA & Test Engineer`). Presets update dynamically across settings and `SmartRoleRecommendation.tsx`.
  - **Category Deduplication**: Implemented case-insensitive normalized key indexing (`rolesMap`) ensuring zero duplicate category pills appear in the UI.
  - **Preset Fallback & On-Demand Refresh**: Predefined presets are hidden when DB roles exist and only serve as an empty-state fallback. Added a compact `Refresh` button with a `RefreshCw` spinning animation to re-sync contacts from DB on demand.
  - **AI Email Personalization Engine (`/api/generate-email/route.ts`)**: Integrated candidate biography (`profile.bio`) into Gemini AI prompts, banned em-dashes (`—`), en-dashes (`–`), and non-breaking hyphens (`‑`), prevented duplicate Calls-to-Action, and enforced `"Could we set up a 15-minute call next week?"` as the single unified CTA.
  - **Tailwind v4 Linter Fixes**: Replaced legacy `hover:!bg-[var(--primary)]` with standard Tailwind v4 syntax (`hover:bg-primary! hover:border-primary!`).
- **Tech Stack**: Next.js App Router, TypeScript, Zustand, Tailwind CSS v4, Gemini AI SDK.

---

### 7. AI Role Template Sanitization, Prompt Normalization & Timeout Extension
- **What was done**: 
  - **Prompt Rule & Q&A Filtering (`cleanGeneratedEmailText`)**: Updated `cleanGeneratedEmailText` in `src/app/api/generate-default-template/route.ts` with regex filters `/\?\s*(?:degree|skills|achievements|yes|no|checked|ok|true|false)\b/i` and rule prefix guards (`plainText.startsWith('rule')`) to strip LLM meta-commentary echoes (e.g. `* *Exactly TWO paragraphs?* Yes`, `* Rule 4: Integrate...`) and attribute bullet headers (`Degree:`, `Skills:`) while preserving candidate bio lines.
  - **Decoupled Subject Line Extraction**: Decoupled `Subject:` extraction from email body cleaning in `/api/generate-default-template/route.ts`, preventing `search(/^Subject:/im)` from prematurely slicing off `Hi [Recruiter Name],` and sentence 1 of paragraph 1.
  - **30s Request Timeout & 2048 Output Tokens**: Extended `generateText` HTTP timeouts from **10s to 30s** (`signal: AbortSignal.timeout(30000)`) and set `maxOutputTokens: 2048` across all AI providers in `src/lib/ai.ts`, eliminating mid-sentence fetch aborts (`...with hands-on`).
  - **Prose-Only System Prompts**: Refactored system prompts in `/api/generate-default-template/route.ts` into clean paragraph directives forbidding bullet points (`*`), markdown bold (`**`), and attribute headers, requesting flowing 2-paragraph prose starting directly with `Subject:`.
- **Tech Stack**: Next.js App Router, TypeScript, Gemini AI SDK, Mistral AI, Groq, OpenRouter.

---

### 10. Global Background Task Persistence & Uninterrupted Page Navigation
- **What was done**:
  - **Global Context Lift (`BulkActionContext.tsx`)**: Elevated batch operations (`bulkGenerateEmails`, `bulkSendEmails`, `bulkProcessBatch`) to `BulkActionProvider` wrapping the root `AppLayout`.
  - **Uninterrupted Route Switching**: Navigating between pages (`/dashboard`, `/contacts`, `/settings`, `/analytics`, `/documentation`) **does not pause or terminate** active email generation or lead extraction processes.
  - **App-Wide Floating Progress Banner**: Implemented a fixed, persistent progress banner anchored at the bottom right corner of all pages, showing real-time batch progress (e.g. *Personalizing draft 3/10*), item counts, and a manual "Stop" button.
  - **Refresh State Sync & DB Self-Healing**: Synced active batch status to `localStorage` (`jobreach_active_job`). Updated `/api/contacts` GET handler with automatic recovery to heal contacts stuck in `generating` or `sending` states upon browser refresh.
- **Tech Stack**: Next.js App Router, React Context API, Zustand, `localStorage`, Lucide Icons.

---

### 11. Scalable Dynamic Role Template Auto-Matching & AI Credit Protection
- **What was done**:
  - **Zero AI Credit Burn**: Updated `/api/generate-email/route.ts` to check saved **Role Resume Templates** (`profile.resumeTemplates`) and **Default Cold Email Templates** (`profile.defaultTemplate`). If a saved template is present, it renders directly via variable substitution (`[Recruiter Name]`, `[Company]`, `[Target Role]`, `[Your Name]`, `[Links]`) **without making AI API calls or burning credits**.
  - **Dynamic Token-Overlap Matching Engine**: Replaced hardcoded category checks with a dynamic token-overlap and substring-matching engine. It tokenizes stored template categories and titles and evaluates similarity scores against contact roles without hardcoded role strings.
  - **Seniority Noise Removal**: Added `cleanSeniorityPrefixes` in `src/lib/roleUtils.ts` and updated `normalizeRole` to strip seniority terms (`Junior`, `Senior`, `Sr.`, `Jr.`, `Lead`, `Staff`, `Principal`, `Associate`, `Level 1/2`), cleanly mapping roles (*Junior Frontend Developer* -> *Frontend*, *Sr. Backend Engineer* -> *Backend*).
  - **Form Pre-Populate & Target Role Fix**: Updated `sanitizeTargetRole` in `src/lib/roleUtils.ts` and pre-populated `Target Job Role` in the Edit Recruiter Details modal in `contacts/page.tsx` with `contact.role || storeProfile?.targetRole`.
  - **AI Failover & Credit Limit Optimization**: Fixed Gemini REST API endpoint model targets (`gemini-3.6-flash`) and reduced OpenRouter `max_tokens` to `500` to prevent `402 Payment Required` credit limit errors.
- **Tech Stack**: Next.js App Router, TypeScript, Mongoose, OpenRouter API, Gemini AI SDK.

---

### 12. 1-Click Google OAuth 2.0 Transport, DB Query Speedups & UI Standardization
- **What was done**:
  - **1-Click Candidate Google OAuth 2.0 Flow**: Implemented `/api/auth/google/login`, `/api/auth/google/callback`, and `/api/settings/gmail-connect` route handlers. Developer configures `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env.local`, allowing candidates to authorize Gmail outbound sending with 1-click Google OAuth.
  - **High-Performance DB Bulk Operations (`GET /api/contacts`)**: Replaced sequential for-of loops and individual `c.save()` calls with parallel `Contact.updateMany()` bulk queries and applied `.find().lean()` queries, dropping latency from **614ms to ~15ms**.
  - **Non-Blocking Background Outbound Tracker (`POST /api/send-email`)**: Refactored `updateOutboundStatusMarkdown()` to execute asynchronously in the background (`.catch()`), returning HTTP responses instantly. Configured Nodemailer socket pooling (`pool: true`) for high-speed sequential dispatches.
  - **Official Gmail Vector Icon Standard**: Created `/public/gmail-icon.svg` from open-source Iconify vector assets, ensuring clean, high-DPI rendering across settings cards and connect buttons.
  - **Default Email Template Editor Height Expansion**: Increased Default Template Content editor height from `h-48` (192px) to `h-80 sm:h-96` (320px–384px) in `src/app/(app)/settings/page.tsx` for comfortable draft viewing.
- **Tech Stack**: Next.js App Router, Google OAuth 2.0 API, Nodemailer, MongoDB / Mongoose, Tailwind CSS v4.

---

### 25. Email Body Formatting, Literal Newline Unescaping & Strict Unicode Dash Standardization
- **What was done**:
  - **JSON String Sanitization (`cleanAndParseJSON`)**: Implemented recursive string sanitization inside `src/lib/ai.ts` to automatically unescape literal `\n` or `\r\n` characters produced by LLMs and normalize Unicode dashes (`–`, `—`, `‑`) to standard ASCII hyphens (`-`).
  - **Prompt Hardening (`/api/generate-email/route.ts`)**: Updated prompt instructions to enforce the strict dash rule for subject and body text (`Application - Mannat Gupta`, never with `–` or `—`), and replaced confusing newline escape directives.
  - **Early Result Sanitization**: Restructured `cleanText` in `/api/generate-email/route.ts` so `aiResult.subject` and `aiResult.body` are sanitized immediately upon reception and before console logging or database persistence.
  - **Stale Contact Auto-Healing (`GET /api/contacts`)**: Added an automated self-healing pass to `GET /api/contacts` that repairs any previously generated leads stored with literal `\n` or en-dashes, updating MongoDB in the background.
  - **Client-Side Safeguards (`contacts/page.tsx`)**: Applied `sanitizeDisplayEmailText` across `handleSelectContact`, `generateEmail`, and `handleSendSingle` to guarantee clean multi-paragraph formatting in the draft editor.
---

### 26. Removal of Duplicate Bottom-Right Floating Loader Banner
- **What was done**:
  - **Eliminated Redundant Floating Loader**: Removed the fixed bottom-right floating loader widget (`fixed bottom-6 right-6 z-50`) from `src/context/BulkActionContext.tsx`.
  - **Single Unified In-Page Progress Bar**: Retained the primary, full-width top progress banner on `/contacts` (`PERSONALIZING DRAFT... 21%`), eliminating duplicate visual loading indicators and visual clutter over the contact composer panel.
  - **Clean Code Cleanup**: Removed the unused `Loader2` import from `BulkActionContext.tsx`.
- **Tech Stack**: Next.js App Router, React Context, Tailwind CSS.

---

### 27. Automatic Transition & Empty-State Recovery When Extracted Leads Reach 0
- **What was done**:
  - **Auto-Switch to 'Generated' Tab**: In `handleBulkGenerate`, upon completion of bulk email generation, automatically transitions `statusFilter` to `'generated'`, persists it to `localStorage`, and auto-selects the first generated lead.
  - **Dynamic Empty Tab Auto-Healing**: Added an effect that detects if the user is on the `extracted` tab while `extractedCount === 0` and `generatedCount > 0`, seamlessly pivoting to the `'generated'` tab to display all newly written drafts.
  - **Live Contact Selection Sync**: Updated `storeContacts` sync in `contacts/page.tsx` so that when leads transition status (e.g. from `extracted` to `generated`), `selectedContact` and `emailFields` update immediately rather than displaying stale ungenerated details.
  - **Contextual Empty-State CTA**: Enhanced the empty table state with informative status copy and a 1-click `Review Generated Drafts (X) ➔` button so users are never stranded at an empty screen.
  - **Composer Collapse on Empty Filters**: Closed composer panel when a filter yields 0 results so ghost contact details do not linger on the screen.
- **Tech Stack**: Next.js App Router, React, Zustand, GSAP, Tailwind CSS.

---

### 28. Status Filter Tab Reordering & "Extra" Dropdown Grouping
- **What was done**:
  - **Reordered Primary Tabs**: Replaced the alphabetical 7-tab list with the user's natural workflow order: `ALL`, `EXTRACTED`, `GENERATED`, and `FAILED`.
  - **Grouped Extra Statuses into Dropdown**: Moved `GENERATING`, `SENDING`, and `SENT` into an interactive "Extra ▾" dropdown menu with clean status dots, individual count pills, and click-outside dismissal.
  - **Dynamic Extra Button Labeling**: When an extra status is selected (e.g. `sent`), the button dynamically displays that status (e.g. `SENT (676) ▾`) with active primary pill styling.
- **Tech Stack**: Next.js App Router, React, Lucide Icons, Tailwind CSS.

---

### 29. Top-Right Floating 5-Second Generation & Action Toast System
- **What was done**:
  - **Relocated from Composer to Top-Right**: Removed the vertical-space-consuming inline notification banner from the email composer form and relocated all action alerts to a fixed top-right toast (`fixed top-6 right-6 z-50`).
  - **5-Second Auto-Dismissal with Progress Line**: Implemented `showToast` with a 5000ms timer and an animated `@keyframes toastProgress` countdown bar, along with an instant manual `X` dismiss button.
  - **Context-Aware Messaging (Generated vs. Regenerated)**:
    - Initial Generation: `Email Draft Ready to Review! 🎉` | `Status: Generated` | `"Email draft generated successfully! Contact moved to 'Generated' tab. Review your draft below before sending."`
    - Re-generation: `Email Draft Regenerated! ⚡` | `Status: Generated` | `"Email draft regenerated successfully! Review your updated draft below before sending."`
    - Template Fallback: `Template Applied! 📋` or `Template Re-applied! 📋`.
  - **Next Lead Fast-Action Link**: Included a 1-click `Write next (X left) ➔` link inside the toast when remaining extracted leads are queued.
- **Tech Stack**: Next.js App Router, React, Tailwind CSS, CSS Keyframe Animations.


