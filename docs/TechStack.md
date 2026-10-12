# Technology Stack Specifications - OutReach AI

OutReach AI uses a modern, light and performance-oriented JavaScript/TypeScript stack. By using Next.js, the codebase stays unified (no separate frontend/backend processes) and highly portable.

---

## 1. Core Framework
- **Next.js (v16.3.1)**: Uses React 19 and the App Router.
  - **Why?**: Allows building serverless API routes (`/api/...`) and interactive UI pages inside a single workspace. This eliminates cross-origin resource sharing (CORS) issues and coordinates frontend and database logic easily.

---

## 2. Styling & Visual System
- **Tailwind CSS (v4.0)**: Modern CSS compiler with theme configurations embedded in CSS variables.
  - **Why?**: Rapid component building, fluid responsiveness and native support for custom spacing and transitions. Cleaned up arbitrary bracketed class warnings (`z-[99999]` -> `z-99999`, `min-h-[510px]` -> `min-h-127.5`).
- **Lucide React**: Vector icon suite used throughout navigation, section headings and action buttons.
- **Custom Theme & Brand System**: Premium light-mode aesthetic with clean ivory tones (`--background: #FCFBF8`). Card containers use solid white backdrops with soft stone borders (`--card-border: #EAE6DB`), royal blue primary accent (`--primary: #1D4ED8`) and unified brand orange (`--landing-orange: #f97316`).
- **Full Viewport Height Flex System**: Replaced fixed subtractive container heights with `flex-1 h-full min-h-0 flex flex-col`. Workspace cards stretch down dynamically to fill 100% of the viewport canvas, eliminating bottom whitespace gaps.
- **Expanded Editor Split Ratio**: GSAP-animated split-screen layout expands the right-panel Email Composer to **62%** width (and left Leads Table to **38%**) on desktop displays for maximum drafting comfort.
- **CSS Tooltip System**: Custom `group-hover` inline tooltip pattern implemented in `globals.css`. Provides instant, styled hover tooltips on truncated table cells without relying on the unreliable native browser `title` attribute. Each truncated `<td>` wraps content in a `relative group` div whose sibling tooltip div appears on `group-hover:block`.

---

## 3. State Management & Animations
- **Zustand (v5.0)**: Lightweight, un-opinionated state management.
  - **Why?**: Provides a single in-memory cache for `profile` and `contacts` data that persists across client-side route transitions in Next.js App Router. Prevents redundant API/DB fetches every time the user navigates between Dashboard, Contacts and Settings.

## Advanced Frontend & Animations
- **GSAP (v3.15)**: Industry-standard animation library for performant, staggered entrance animations and complex timeline sequencing on the landing page.
- **Three.js & React Three Fiber**: Utilized for WebGL-based 3D background rendering (abstract particle fields) on the landing page, offering hardware-accelerated aesthetic immersion.
- **Lenis**: Smooth scrolling physics engine applied to the landing page to provide a buttery, eased scroll experience that replaces the native rigid scroll.
  - **Pattern**: Idempotent loaders (`loadProfile()`, `loadContacts()`) — each checks a `profileLoaded` / `contactsLoaded` flag and skips the fetch entirely on a cache hit. Direct setters (`setProfile()`, `setContacts()`) are called after mutations to keep the cache fresh. `invalidateContacts()` / `invalidateProfile()` mark the cache stale for the next read (e.g. after uploading a new leads PDF).

---

## 4. Database & Storage Layer
- **MongoDB**: Document-based storage.
  - **Why?**: Perfect for storing semi-structured JSON objects like contacts (which have varying fields like name, company, email, extracted context, dynamic links) and generated AI drafts.
- **Mongoose ODM (v8.x)**: Schema-based modelling tool.
  - **Why?**: Provides connection pooling caching in Next.js development server sessions (preventing connection limits from exceeding due to Hot Module Replacement reloads).
- **In-DB File Storage**: Candidate resumes are converted to base64 strings and stored directly in the `Profile` MongoDB collection.
  - **Why?**: Bypasses local filesystem write restrictions (e.g., EPERM errors, container limits in serverless deployments) and eliminates the need for expensive third-party S3 or Supabase Storage cloud setups.

---

## 5. Helper Engines & Libraries
- **Mistral Vision API (Pixtral)**: Evaluated via standard `fetch` completions hitting the `pixtral-12b-2409` vision endpoint.
  - **Why?**: Handles base64 image strings directly, enabling high-performance visual OCR and context extraction from recruiter screenshots.
- **Nodemailer (v6.x) & Exponential Backoff**: Direct Gmail OAuth 2.0 transport client for Node.js combined with a custom client-side exponential backoff loop.
  - **Why?**: Direct Gmail connection (`service: 'gmail'`) eliminates manual host/port/SSL configurations, ensuring seamless HTML + text rendering and PDF resume attachments. The backoff loop (1s, 2s, 4s) protects against socket drops or rate limit spikes.
- **Quadruple LLM Failover Engine (Gemini, Mistral, Groq, OpenRouter)**: Serves as the AI engine for personalized cold email generation (`gemini-3.6-flash`, `mistral-medium-latest`, `openai/gpt-oss-120b`, `openai/gpt-4o`).
  - **Why?**: Bypasses free-tier rate limits and 429 Resource Exhausted errors. Optimized token limits (`max_tokens: 500` on OpenRouter) prevent `402 Payment Required` credit exhaustion. Zero external SDK package dependencies, keeping bundling and deployments fast via native `fetch`.
- **Role Normalization & Seniority Sanitizer (`src/lib/roleUtils.ts`)**: Centralized regex and canonicalization engine providing `isHRRole`, `isNonTechnicalOrHr`, `sanitizeTargetRole`, `cleanSeniorityPrefixes` and `normalizeTechRoleCategory`.
  - **Why?**: Strips seniority noise (*Junior*, *Senior*, *Sr.*, *Jr.*, *Lead*, *Staff*, *Principal*, *Associate*) from scraped titles, canonicalizes equivalent engineering titles (`Full Stack Developer` <-> `Fullstack Engineer`, `Frontend Developer` <-> `Frontend`, `Backend Developer` <-> `Backend`, `SDE` <-> `Software Engineer`) and dynamically stems custom technical titles (`Golang`, `Rust`, `Blockchain`). Delivers instant 0ms template matching with zero AI credit consumption.
- **Analytics Sent-Date Tracking & React Portals**: Standardized date pipeline routing through `getContactSentDate` and modal architecture via `createPortal`.
  - **Why?**: Bypasses Mongoose's volatile `updatedAt` field so that editing contact notes never shifts historical dispatches into today's timeline, while `createPortal` with `z-[99999]` ensures the PDF export dialog is never clipped by parent cards.
- **Global Action Provider (`src/context/BulkActionContext.tsx`)**: React Context provider wrapping root layout with `localStorage` state synchronization.
  - **Why?**: Allows long-running bulk email generation and sending operations to continue executing in the background across route navigations, displaying real-time progress via a floating progress banner.
- **GSAP (GreenSock)**: Used for the split-screen panel animation in the Contacts workspace.
  - **Why?**: Provides smooth, physics-based `power4.out` easing for the contact editor slide-in panel that CSS transitions alone cannot achieve cleanly.

---

## 6. Security & Configuration
- **dotenv / Next.js Environment Handling**: Handles API keys and Google credentials using a local `.env.local` file.
- **Credential Masking**: Sensitive variables (like API keys and passwords) are kept strictly on the server and are masked/hidden in the Settings client browser layout.
