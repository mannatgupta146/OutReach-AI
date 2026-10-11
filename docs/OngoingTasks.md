# Ongoing & Recently Completed Tasks

This document is a fully independent tracker for active and recently completed implementations for the JobReach AI project. Each task entry is self-contained and details the specific tech stack used, what is happening, the core logic, and the developer thought process behind *how* it was achieved.

---

## 🟢 ACTIVE TASKS

(No active tasks at the moment)

---

## 🔵 RECENTLY COMPLETED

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


