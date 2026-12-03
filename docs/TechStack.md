# Technology Stack Specifications - OutReach AI

OutReach AI uses a modern, light and performance-oriented JavaScript/TypeScript stack. By using Next.js App Router, the codebase stays unified (no separate frontend/backend processes) and highly portable.

---

## 1. Core Framework
- **Next.js (v15 / v16)**: Built with React 19 and the App Router architecture.
  - **Why?**: Allows building serverless API routes (`/api/...`) and interactive UI pages inside a single workspace. This eliminates cross-origin resource sharing (CORS) issues and coordinates frontend and database logic easily.
- **TypeScript**: Strict type checking throughout models, contexts, utilities and UI components for compile-time bug prevention.

---

## 2. Styling & Visual System
- **Tailwind CSS (v4.0)**: Modern CSS compiler with theme configurations embedded in CSS variables.
  - **Why?**: Rapid component building, fluid responsiveness and native support for custom spacing and transitions.
- **Lucide React**: Vector icon suite used throughout navigation, section headings and action buttons.
- **Custom Theme & Brand System**: Premium light-mode aesthetic with clean ivory tones (`--background: #FCFBF8`). Card containers use solid white backdrops with soft stone borders (`--card-border: #EAE6DB`), royal blue primary accent (`--primary: #1D4ED8`) and unified brand orange (`--landing-orange: #f97316`).
- **Full Viewport Height Flex System**: Replaced fixed subtractive container heights with `flex-1 h-full min-h-0 flex flex-col`. Workspace cards stretch down dynamically to fill 100% of the viewport canvas, eliminating bottom whitespace gaps.
- **Expanded Editor Split Ratio**: GSAP-animated split-screen layout expands the right-panel Email Composer to **62%** width (and left Leads Table to **38%**) on desktop displays for maximum drafting comfort.
- **CSS & Portaled Tooltip System**: Custom `group-hover` inline tooltip pattern implemented in `globals.css`, paired with `createPortal(..., document.body)` viewport-aware tooltips on the Contacts Email column (capped at 2 visible rows with a `+N more` badge) and Dashboard lead feedback toasts so overlays never clip inside `overflow-y-auto` tables or `.animate-fade-in` transform containers.

---

## 3. State Management & Frontend Animations
- **Zustand (v5.0)**: Lightweight, un-opinionated state management.
  - **Why?**: Provides a single in-memory cache for `profile` and `contacts` data that persists across client-side route transitions in Next.js App Router. Prevents redundant API/DB fetches every time the user navigates between Dashboard, Contacts and Settings.
  - **Pattern**: Idempotent loaders (`loadProfile()`, `loadContacts()`) check a `profileLoaded` or `contactsLoaded` flag and skip the fetch entirely on a cache hit. Direct setters (`setProfile()`, `setContacts()`) are called after mutations to keep the cache fresh. `invalidateContacts()` and `invalidateProfile()` mark the cache stale for the next read (e.g. after uploading a new leads PDF).
- **GSAP (v3.15)**: Industry-standard animation library for performant, staggered entrance animations, split-screen transitions and complex timeline sequencing on the landing page.
- **Three.js & React Three Fiber**: Utilized for WebGL-based 3D background rendering (abstract particle plane and interactive sand scratch card). Optimized via static GPU buffers, offscreen viewport culling with `IntersectionObserver` (`frameloop={isVisible ? "always" : "never"}`) and squared-distance physics tests to eliminate CPU bottlenecks.
- **Lenis**: Smooth scrolling physics engine applied to the landing page to provide a buttery, eased scroll experience that replaces the native rigid scroll.

---

## 4. Concurrency, Locking & Idempotency Layer
- **In-Process Mutex (`inFlightDispatches = new Set<string>()`)**: Module-level concurrency guard in `/api/send-email` that blocks duplicate parallel dispatch requests for the same contact, immediately returning HTTP 409 Conflict.
- **Atomic MongoDB Locking**: Uses atomic `Contact.findOneAndUpdate(..., { returnDocument: 'after' })` state transitions from `{ $nin: ['sending', 'sent'] }` to `'sending'` to prevent race conditions during rapid user clicks.
- **Cryptographic Idempotency Keys**: Generates unique keys (`idem_<contactId>_<timestamp>_<random>`) upon draft creation. Outbound dispatches verify the incoming key against `lastSentIdempotencyKey`. If an email was already delivered under that key, the server returns HTTP 200 with `{ idempotent: true, messageId }` without connecting to SMTP.
- **Synchronous Client Ref Shields**: Utilizes synchronous React ref guards (`isSendingSingleRef`, `isGeneratingSingleRef`, `isSavingDraftRef`, `isBulkStartingRef`) to block repeated button presses and prevent cross-contact desynchronization during network latency.

---

## 5. Database & Storage Layer
- **MongoDB**: Document-based storage.
  - **Why?**: Perfect for storing semi-structured JSON objects like contacts (which have varying fields like name, company, email, extracted context, dynamic links) and generated AI drafts.
- **Mongoose ODM (v9.x)**: Schema-based modelling tool (`^9.9.2`) using `returnDocument: 'after'` query semantics.
  - **Why?**: Provides connection pooling caching in Next.js development server sessions (preventing connection limits from exceeding due to Hot Module Replacement reloads).
- **In-DB File Storage**: Candidate resumes are converted to base64 strings and stored directly in the `Profile` MongoDB collection.
  - **Why?**: Bypasses local filesystem write restrictions (e.g. EPERM errors, container limits in serverless deployments) and eliminates the need for expensive third-party S3 or Supabase Storage cloud setups.

---

## 6. Helper Engines & Libraries
- **Multi-Provider Vision Extraction**: Supports visual OCR and structured lead extraction across Cohere (`command-a-vision-07-2025`), OpenRouter (`nvidia/nemotron-3.5-super-vl:free`), Groq, Gemini and Mistral (`pixtral-12b-2409`).
  - **Why?**: Handles base64 image strings directly, enabling resilient visual OCR and context extraction from recruiter screenshots even when an individual provider hits rate limits.
- **Nodemailer (v9.x) & Resilient Multi-Port Outbound Transport**: Direct Gmail transport (`^9.0.5`) with clean per-dispatch socket lifecycles, enforced IPv4 resolution (`family: 4`) to prevent 3-second IPv6 socket timeouts, automatic port fallback (RFC 6409 Port 587 STARTTLS / Port 465 SSL) and seamless failover between Google OAuth and SMTP App Passwords.
  - **Why?**: Eliminates stale connection pool resets (`ECONNECTION` / `CONN` errors) and ensures high deliverability with dual HTML + plain-text formatting and base64 PDF resume attachments.
- **Modular 5-Provider LLM Engine (`src/lib/ai/`) & Debugger Suite**: Isolated provider components for Cohere (`cohere.ts` via `cohere-ai` SDK), OpenRouter (`openrouter.ts`), Groq (`groq.ts`), Gemini (`gemini.ts`) and Mistral (`mistral.ts`), coordinated by `orchestrator.ts` and re-exported through `src/lib/ai.ts`, paired with `/api/ai-diagnostics` and [`AIDebuggerModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/AIDebuggerModal.tsx).
  - **Why?**: Isolates provider-specific schema handling (`toCohereJsonSchema`), concurrency queues, jittered 429 retries, foreign-script guards and live diagnostics per provider so debugging and failovers remain predictable across outages or rate limits.
- **Role Normalization, Track Matching & Name Engine (`src/lib/roleUtils.ts`)**: Centralized regex and canonicalization engine providing `isHRRole`, `isNonTechnicalOrHr`, `sanitizeTargetRole` (including `splitFusedCamelCaseWords` for universal structural word-boundary separation without word lists), `cleanSeniorityPrefixes`, `normalizeTechRoleCategory`, `isExactRoleMatch`, `formatRecruiterName` and `stripPreConjunctionCommas`.
  - **Why?**: Canonicalizes equivalent engineering titles (`engineering` <-> `engineer`, `Full Stack Developer` <-> `Fullstack Engineer`, `Frontend Developer` <-> `Frontend`, `Backend Developer` <-> `Backend`, `SDE` <-> `Software Engineer`) and enables early-career level variations (Software Engineering Intern, SDE Intern, Software Engineer Trainee, Associate Software Engineer) to inherit pre-approved discipline templates directly with zero AI tokens and 0ms latency. Strict seniority conflict checks (`isSeniorOrExec`) route leadership roles to AI. Programmatically capitalizes recruiter names into Title Case (`formatRecruiterName`) and eliminates Oxford commas (`stripPreConjunctionCommas`) before dispatches.
- **Analytics Sent-Date Tracking & React Portals**: Standardized date pipeline routing through `getContactSentDate` and modal architecture via `createPortal`.
  - **Why?**: Bypasses Mongoose's volatile `updatedAt` field so that editing contact notes never shifts historical dispatches into today's timeline, while `createPortal` with `z-[99999]` ensures the PDF export dialog is never clipped by parent cards.
- **Global Action Provider (`src/context/BulkActionContext.tsx`)**: React Context provider wrapping root layout with `localStorage` state synchronization.
  - **Why?**: Allows long-running bulk email generation and sending operations to continue executing in the background across route navigations, displaying real-time progress via a floating progress banner.

---

## 7. Security & Configuration
- **dotenv / Next.js Environment Handling**: Handles API keys and Google credentials using a local `.env.local` file.
- **Credential Masking**: Sensitive variables (like API keys and passwords) are kept strictly on the server and are masked/hidden in the Settings client browser layout.
