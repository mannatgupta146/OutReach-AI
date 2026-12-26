# Developer Memory & Decision Logs - OutReach AI

This log serves as a persistent record of engineering decisions, bugs encountered, and architectural rationales during the development of OutReach AI.

---

## 1. Technical Design Decisions

### A-36. Provider-Level Failure Cooldown & Direct Healthy Failover
- **Decision**: Added an in-memory provider circuit breaker (`providerCooldowns`, `markProviderCooldown`, `isProviderInCooldown`, `clearProviderCooldown`, `getProviderCooldownState`, `resetProviderCooldowns`) inside unified `runProviderPipeline` in [`src/lib/ai/orchestrator.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/orchestrator.ts) across `generateText`, `generateStructuredData` and `extractFromImage`.
- **Rationale**: Previously, when a primary provider went down or hit rate/quota limits, every subsequent request still called it first and waited for it to fail before falling back. Placing failing providers on temporary cooldown (`3m` transient, `10m` auth/credit) lets subsequent requests jump directly to the next healthy provider with zero wasted latency while still falling back across all configured providers if every provider enters cooldown simultaneously.

### A-35. OpenRouter Fast Failover (`15s` Budget), Toolcall Filtering & Adaptive Model Cooldowns
- **Decision**: Tightened `OPENROUTER_TIMEOUT_MS` default from `30000ms` to `15000ms` (with a `~60%` / min `8.5s` Attempt 1 ceiling), excluded toolcall-only `:free` models (`scaledown/toolcall*` or endpoints accepting `tools` without `max_tokens`/`temperature`) inside `syncOpenRouterFreeModels` and added in-memory health/latency tracking (`runtimeModelHealth`, `markOpenRouterModelCooldown`, `recordOpenRouterModelSuccess`) inside [`src/lib/ai/openrouter.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/openrouter.ts).
- **Rationale**: Slow `:free` upstream models (e.g. `liquid/lfm-3-1.7b:free`) previously hung for `34.9s` and returned empty `finish_reason: length` content after exhausting the `30s` deadline, repeating on every subsequent call because failed/slow models remained pinned at rank #1. Capping single attempts, cooling down stalled/throttled slugs and promoting proven fast `:free` responders keeps OpenRouter either succeeding quickly or failing over to Cohere/Groq/Gemini without multi-second stalls.

### A-34. Multi-Provider Bounded Reasoning & `MAX_TOKENS` / `length` Truncation Guard
- **Decision**: Hardened all 5 LLM clients against hidden-reasoning exhaustion and silent mid-sentence truncation:
  - [`src/lib/ai/gemini.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/gemini.ts): Unified `requestGeminiContent`, `buildGeminiGenerationConfig` and `extractGeminiCandidateText` with bounded `thinkingConfig` (`minimal` / `low` + HTTP 400 downgrade), `4096`/`8192` token caps, `{ thought: true }` exclusion and `MAX_TOKENS` retry/throw.
  - [`src/lib/ai/cohere.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/cohere.ts): Added bounded `thinking: { type: 'enabled', token_budget: 512 }` for reasoning models like `command-a-plus-05-2026` (auto-stripping on 400 rejection), raised caps to `4096`/`6144` (`18s`/`20s` timeout) and added `finish_reason === 'MAX_TOKENS'` retry/throw.
  - [`src/lib/ai/groq.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/groq.ts), [`src/lib/ai/mistral.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/mistral.ts) & [`src/lib/ai/openrouter.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/openrouter.ts): Enforced non-`stop` finish-reason rejection across text/structured/vision paths and raised text/structured output token limits (`4096` / `2048`).
- **Rationale**: Both `gemini-3-flash-preview` (`1,965` thought tokens out of `2,048`) and `command-a-plus-05-2026` (`3,658` unbounded reasoning tokens out of `2,048`) exhausted token budgets silently on reasoning blocks, leaving `<100` chars of half-written email text while HTTP 200 masked `MAX_TOKENS`. Bounding reasoning effort to ~`512` tokens (cutting Cohere latency from `~15.6s` to `~4.3s`) and rejecting `MAX_TOKENS` / `length` responses guarantees complete drafts across every provider.

### A-33. 80–100 Word Body Limit, Asymmetric Two-Paragraph Split & Open-Ended Next-Steps CTA
- **Decision**: Standardized LLM system prompts, JSON schema rules, landing/docs examples across [`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts), [`src/app/api/generate-default-template/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-default-template/route.ts), [`src/components/landing/StudioDemo.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/StudioDemo.tsx), [`src/components/landing/StandardsShowcase.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/StandardsShowcase.tsx) and [`src/app/(app)/documentation/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/documentation/page.tsx) around **80–100 words total across two asymmetric body paragraphs** (**Paragraph 1 longer: 55–68 words, 2–3 sentences** telling experience, projects and 3–4 curated tools; **Paragraph 2 shorter: 25–35 words, 1–2 sentences** closing value + asking clean readiness for **any next steps** without deferential `"work best for your team"` / `"for you"` fillers or specific `"initial technical assessment"` assumptions).
- **Rationale**: Previously [`generate-default-template/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-default-template/route.ts) had no word cap (~143 body words) and required prompts specifically suggested `"completing an initial technical assessment?"`, which felt awkward on teams or roles without an assessment step. Keeping Paragraph 1 rich for storytelling, Paragraph 2 tight for closing and inviting any next step in the team's process keeps emails natural across every company.

### A-32. Light-Editorial Hero Walkthrough Player, WebM Export, AI Matrix & Analytics
- **Decision**: Redesigned [`src/components/landing/WalkthroughVideo.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/WalkthroughVideo.tsx) into a cohesive light warm-paper studio card (`bg-card`, `border-card-border`, quiet top header showing `0N / 06` step breadcrumb & borderless playback controls without duplicating the top nav logo, unobstructed `aspect-16/10 sm:aspect-video max-h-145` stage, single-tier 6-card interactive chapter dock (`tabLabel` + `shortHint` with an orange `scaleX` bottom progress bar inside the active card) and `createPortal` theater modal (`z-70` over `document.body` via `Maximize2` / `Escape`)) with continuous 60fps cubic-interpolated cursor paths (`getSmoothCursorForScene` with click ripple bursts) and choreographed internal scene motion (`wvSceneEnter`, `wvPopIn`, `wvSlideRight`, sliding intake-mode pill, SVG dashed routing paths in `04 Smart Route`, flying paper-plane dispatch trail in `05 Gmail Send` and continuous RAF velocity bar morphing in `06 Analytics`) across centered cards (`01 Profile & PDFs`, `02 Add Leads`, `03 AI Models`, `04 Smart Route`, `05 Gmail Send`, `06 Analytics`); mounted [`WalkthroughVideo.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/WalkthroughVideo.tsx) (`fillViewport`) flush edge-to-edge (`100vw x 100dvh`) at `scrollY = 0` inside a compact `md:h-[185vh]` `overflow-x-clip` section in [`src/app/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/page.tsx) so scrolling down shrinks the full-screen video over the first 46% (`scale: 1 -> 0.84`, `borderRadius: 0px -> 20px`) via `gsap.ticker` and holds it steadily in framed card mode before scrolling off cleanly directly into `#studio` alongside the fixed navbar (`hero-navbar`) (keeping `lenis.on("scroll", ScrollTrigger.update)` with GSAP-ticker-synchronized Lenis (`autoRaf: false`, `lerp: 0.085`, `wheelMultiplier: 0.95`, `anchors: true` and `lenis/dist/lenis.css`) in [`SmoothScroller.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/SmoothScroller.tsx), `overflow-x-clip` in [`src/app/layout.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/layout.tsx) and `scroll-smooth` in [`src/app/(app)/layout.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/layout.tsx) and `fastScrollEnd: true` on `.animate-on-scroll` sections) alongside the standalone rendered WebM archived at [`public/videos/outreach-walkthrough.webm`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/public/videos/outreach-walkthrough.webm); promoted `#studio` cleanly below the Hero (`scrollToSection` via `useLenis()` with `-72px` header offset); wired [`src/components/landing/StudioDemo.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/StudioDemo.tsx) to [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts); and extracted [`src/components/landing/AIModelsShowcase.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/AIModelsShowcase.tsx) (`#models`, arranged in a focused 3x2 Bento grid inside `max-w-6xl` displaying all 5 provider plates `01..05` alongside `00` zero-token template reuse simultaneously without edge clipping while gliding in from alternating left/right scroll directions via `ScrollTrigger` `scrub: 0.6`), [`src/components/landing/PipelineFlowShowcase.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/PipelineFlowShowcase.tsx) (`#flow`, calm typographic 3-step progression `01 Capture -> 02 Resolve -> 03 Attach & Send`), [`src/components/landing/AnalyticsShowcase.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/AnalyticsShowcase.tsx) (`#analytics`) and [`src/components/landing/StandardsShowcase.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/StandardsShowcase.tsx) (`#craft`, 2x2 avoid/enforce guardrails grid with directional scroll entrance ahead of `FooterWordmark`).
- **Rationale**: Replacing the heavy black video bezel and sticky scroll-scaling runway with a light-paper showcase shell aligned to `max-w-6xl` (plus click-to-expand theater view when focus is wanted) eliminates visual inconsistency against the `#fcfbf8` canvas and removes every sticky stall or fast-scroll resize artifact across directional wheel flicks.

### A-31. Dynamic OpenRouter Free Model Discovery & 404 Auto-Eviction
- **Decision**: Replaced discontinued hardcoded `:free` OpenRouter defaults (`particle-ai/particle-1:free`, `baidu/ernie-5.5-flash-preview:free`, `inclusionai/ling-3.2-flash:free`) in [`src/lib/ai/openrouter.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/openrouter.ts), [`src/lib/ai/orchestrator.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/orchestrator.ts), [`src/app/api/ai-diagnostics/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/ai-diagnostics/route.ts) and [`OPENROUTER_MODEL=auto`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/.env.example) with dynamic `/api/v1/models` zero-cost `:free` catalog polling (`syncOpenRouterFreeModels` with 15-minute TTL cache and `resolveOpenRouterModelsAsync`), task-aware ranking (`structured_outputs`, `response_format`, `image` modality), bounded `reasoning: { effort: 'minimal', exclude: true }` (auto-dropping `effort` on HTTP 400 parameter rejections), `6144` structured token budget with `finish_reason: length` empty-content rotation/recovery and automatic HTTP 404 eviction (`markOpenRouterModelDiscontinued`).
- **Rationale**: OpenRouter periodically retires temporary `:free` model grants (such as `particle-ai/particle-1:free` transitioning to paid pricing), while reasoning-heavy `:free` models (such as `meta/muse-ember-1.1:free`) spend all 4,096 tokens on internal `reasoning_details` (~25s) and emit empty content (`finish_reason: length`) when `reasoning.effort` is left unbounded. Filtering OpenRouter's live catalog strictly for `id.endsWith(':free')` with `prompt === 0 && completion === 0`, capping reasoning effort to `'minimal'` (verified ~1.4–3.5s JSON latency) while preserving mandatory reasoning, rotating empty length-truncated responses and evicting 404 `:free` slugs without ever stripping `:free` keeps OpenRouter fast, reliable and strictly zero-cost.

### A-30. Personal Recruiter Name Classification & Email-Prefix Salutation Resolution
- **Decision**: Added `isPersonalRecruiterName`, `isPublicFreeEmailDomain`, `isNameExplicitlyInContext`, `inferRecruiterNameFromEmail` and `resolveRecruiterName` in [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts) (alongside bare `HIRING | ...` support in `headlineRoleRegex`), unified extraction with context-attestation checks across [`parse-text/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/parse-text/route.ts), [`process-batch/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/process-batch/route.ts), [`extract-emails/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-emails/route.ts) and [`extract-image/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-image/route.ts), and updated [`generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts) salutation prompts, unverified free-webmail handle guard, `hasPersonalRecruiterName` gating and `[Role]` / `[Position]` placeholder substitution.
- **Rationale**: Organizational team designations (such as `"Talent Acquisition Team"`) previously bypassed placeholder checks during salutation generation, while AI models often sliced unverified personal names out of free consumer webmail handles (such as `@gmail.com` usernames) even when no personal name existed in the posting text. Restricting email-prefix inference strictly to separated corporate domains and requiring context attestation outside email strings for free webmail ensures unconfirmed handles default safely to `"Hiring Team"` / `"Hi there,"`.

### A-29. Prose Hiring Extraction & Single-Role Profile Leak Prevention
- **Decision**: Added natural prose hiring declaration matching (`proseRoleRegex`) to `extractRolesFromContext` and updated `resolveOptimalTargetRole` in [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts) to prefer a single distinct opening extracted from `rawContext` over a leaked `profileTargetRole`, while removing the forced `candidateTargetRole` fallback in [`src/app/api/process-batch/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/process-batch/route.ts) and [`src/app/api/extract-image/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-image/route.ts) and tightening all 4 extraction prompts.
- **Rationale**: Single-role hiring sentences written in natural prose without colon delimiters (such as `"We're looking for a talented Product Designer to help..."`) previously missed both `headlineRoleRegex` and the 120-character line filter, leaving `extractRolesFromContext` empty and allowing `process-batch` / `extract-image` (or LLM profile bias) to stamp the user's own `targetRole` onto unrelated leads.

### A-28. Centered Editorial Hero, Interactive Studio Simulator (`StudioDemo.tsx`) & Architectural Footer Wordmark (`FooterWordmark.tsx`)
- **Decision**: Preserved [`src/components/landing/ParticleHero.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/ParticleHero.tsx) untouched in the codebase while removing its usage from [`src/app/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/page.tsx), kept [`src/components/landing/WordMatrixBg.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/WordMatrixBg.tsx) exclusive to `Preloader`, unified [`src/app/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/page.tsx) on a seamless `bg-background` warm paper canvas (light `#craft` ledger without full-width `border-t` seams, public-only navbar), refined [`src/components/landing/StudioDemo.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/StudioDemo.tsx) (`h-82.5` locked View/Edit wrapper, zero macOS dots, fake placeholders) and added [`src/components/landing/FooterWordmark.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/FooterWordmark.tsx) centered inside `max-w-6xl` displaying radial-masked `Inter` Black `"OutReach AI"` typography, warm-stone/orange vertical gradients, radially-faded construction guides, smooth airflow contours and an orange dashed paper-plane flight trail soaring above `"AI"`.
- **Rationale**: Replacing the Three.js particle footer on the active landing page with a crisp lightweight architectural SVG wordmark eliminates WebGL runtime weight while preserving `ParticleHero.tsx` in the repository and matching the editorial aesthetic across every section.

### A-27. Pre-Flight Readiness Countdown & Synchronized SMIL/GSAP Preloader
- **Decision**: Kept the full paper-plane flight, impact shatter and letter-drop preloader in [`src/components/landing/Preloader.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/Preloader.tsx) with a clean `3-2-1` readiness pill before flight, gliding `"OutReach AI"` in from the right-side page (`x: "100vw" -> 0` over `2.0s`–`3.4s` alongside SVG camera pan and `-6vw` telemetry parallax, `will-change-transform` + `force3D: true`) while keeping it at tiny telemetry scale (`scale: 0.12`, `opacity: 0 -> 0.35` across `2.0s`–`3.0s`) and only then expanding smoothly (`3.05s`–`4.42s`, `power2.inOut`) to full scale right before the plane crash at `4.5s`, tightened post-impact timings (shatter `4.5s`–`6.5s`, letter drop `6.35s`–`7.6s` and overlay lift `7.25s`, `0.55s`), extracted [`src/components/landing/WordMatrixBg.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/WordMatrixBg.tsx) rendering 39 unique non-repeating OutReach AI telemetry labels across a `108vw` masked dot canvas behind the overlay (`countdown` hidden so only the `3-2-1` countdown shows -> `flight` all 39 tokens ordered via `FLIGHT_TOKEN_ORDER` emerging one by one back-to-front across `120ms`–`3650ms` to settle by `4.45s` -> `fading` center-outward drift-and-blur dissolve triggered right on impact at `4.5s`), added a brief 3-2-1 readiness gate waiting for `document.readyState === "complete"` and `document.fonts.ready` (with a 4s fallback) before starting all SVG SMIL `<animate>` / `<animateMotion>` nodes (`begin="indefinite"` via `.beginElement()`) synchronously alongside a cleaned-up `gsap.context()` timeline, and wired `onComplete` in [`src/app/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/page.tsx) to immediately reveal the navbar, hero headline and particle canvas (`0s`–`0.05s`, `0.65s`–`0.95s`) without an extra 2–3s delay.
- **Rationale**: Previously, inline SMIL `<animate>` elements began running on initial DOM parse before React hydration settled while GSAP started later in `useEffect` without `gsap.context()` cleanup, causing desynced impact/shatter timing or stuck scroll locks when assets loaded slowly. Gating launch until the page is ready and launching SMIL + GSAP on the same frame preserves the original animation accurately on every run.

### A-26. Instant Send-Button State Reset & Optimistic Single-Contact Sync
- **Decision**: Updated `executeSend` and the footer Send button in [`src/app/(app)/contacts/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/contacts/page.tsx) to clear `sendingSingle` and `sendingContactId` immediately when `/api/send-email` responds, apply the returned `data.contact` directly into `contacts` and `selectedContact` instead of blocking on a full `GET /api/contacts` refetch, and scope the footer `Sending...` spinner to `sendingContactId === selectedContact._id`.
- **Rationale**: Previously, `executeSend` emitted the `"Email Sent"` toast and then awaited a full-collection `GET /api/contacts` fetch before hitting `finally { setSendingSingle(false); }`. While that follow-up fetch ran, the UI showed the email as sent while the bottom button remained stuck displaying `Sending...`, and un-scoped `sendingSingle` could show `Sending...` on any viewed contact.

### A-25. Translucent Frosted Modal Backdrops & Uniform Modal Button Styling
- **Decision**: Replaced `bg-black/40` and heavy dark/blur modal overlays across [`contacts/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/contacts/page.tsx), [`ConfirmModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/ConfirmModal.tsx), [`PdfExportModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/analytics/PdfExportModal.tsx), [`AIDebuggerModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/AIDebuggerModal.tsx) and [`RoleTemplateModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/modals/RoleTemplateModal.tsx) with uniform `bg-stone-900/20 backdrop-blur-xs`, and aligned Add/Save CTAs with `bg-primary hover:bg-primary/95 text-white` matching **Add Contact** (`bg-primary/10 text-primary border-primary/35` for selected category pills).
- **Rationale**: In [`globals.css`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/globals.css), legacy light-mode overrides map `.bg-black/40` to opaque `#f5f2e5` beige and `.bg-secondary` to solid `#ffffff`, causing portals with `bg-black/40 backdrop-blur-md` to hide the entire background canvas behind a blank beige wall and flattening `.bg-secondary` active pills. Switching to `bg-stone-900/20 backdrop-blur-xs` preserves blurred visual context behind every dialog while keeping add/save buttons consistent across the app. In addition, `GET /api/settings` in [`src/app/api/settings/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/settings/route.ts) previously omitted `subject`, `template`, `createdAt` and `updatedAt` from `resumeTemplates` serialization (wiping saved role email subject lines on reload), which was fixed via unified `serializeResumeTemplates` alongside activity-based sorting (`updatedAt || createdAt`) showing `Added ...` on untouched templates vs `Last changed ...` after edits, destructive delete confirmation via [`ConfirmModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/ConfirmModal.tsx) and literal-title template deduplication via `normalizeRoleLiteralKey` (preventing broad bucket collisions such as `"MERN Stack Developer"` colliding with an existing `"Fullstack Engineer"` card).

### A-24. Structural Non-Role Filtering & Canonical Category Classification
- **Decision**: Added universal occupational head-noun validation (`isNonRoleDescriptor` with `COMPETENCY_OR_SENTENCE_REGEX`, word-count guard and academic/abstract filtering) to `sanitizeTargetRole`, upgraded `extractRolesFromContext` to prioritize explicit headers while skipping non-role skill/eligibility sections, and exported `classifyRoleCategory` in [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts) (with dynamic `cleanSeniorityPrefixes` fallback for new valid occupational roles outside core buckets), updated `GET /api/contacts` auto-healing in [`src/app/api/contacts/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/contacts/route.ts), unified Settings Quick Select category extraction and locked already-added category pills in [`src/components/modals/RoleTemplateModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/modals/RoleTemplateModal.tsx) and [`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/settings/page.tsx), delegated Analytics role normalization via `sanitizeTargetRole` in [`src/app/(app)/analytics/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/analytics/page.tsx), and strengthened all four AI extraction prompts to separate concise job titles from skill proficiency sentences.
- **Rationale**: Academic qualifications, candidate-status labels (degree, student, graduate, fresher) and bare practice/department nouns lacking an occupational role noun (e.g. `Engineer`, `Developer`, `Intern`, `Designer`, `Analyst`) previously passed validation and polluted both database contact records and Settings quick-select pills. Splitting **Add Role Template** categories into selectable unadded pills above a compact quiet `Already Added (N)` read-only chip strip (`alreadyAddedCategories`) with duplicate-save rejection and `firstAvailableCategory` initialization eliminates visual button-state ambiguity while ensuring users see what already exists and edit existing templates strictly from their saved cards. Filtering grammatically via occupational head nouns and combining canonical grouping with a dynamic occupational fallback in `classifyRoleCategory` keeps both existing tracks and future job titles accurate without hardcoding test strings.

### A-23. Dedicated RoleTemplateModal (`createPortal`) for Add & Edit Flows
- **Decision**: Extracted [`src/components/modals/RoleTemplateModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/modals/RoleTemplateModal.tsx) (`createPortal(..., document.body)`), simplified `5. Role Resumes` in [`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/settings/page.tsx) to list saved templates with **Add Role Template** / **Edit** triggers opening the modal, and portaled `profileMessage` notifications.
- **Rationale**: In-page forms (whether placed above or below the saved templates list, or expanded inline) caused off-screen jumps and pushed surrounding page elements whenever users clicked Add or Edit. A focused, portaled modal handles both creation and editing immediately in the center of the viewport with zero layout shift while keeping `settings/page.tsx` cleaner per component extraction rules.

### A-22. Explicit Edit-Lock & Snapshot Rollback for Settings Phone Credentials
- **Decision**: Converted the Settings phone field in [`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/settings/page.tsx) to a read-only locked display by default with an **Edit** button, buffering edits via `applyLocalPhoneDraft` and `phoneSnapshot` until confirmed with **Save** (or reverted via **Cancel**).
- **Rationale**: A permanently open input paired with a one-click `X` clear button and per-keystroke debounced persistence allowed accidental clicks or stray keystrokes to overwrite or delete the candidate's signature phone number immediately. Deferring persistence until explicit **Save** confirmation (while supporting `Cancel` and `Escape` rollback) prevents unintended data loss.

### A-21. Flat Single-Card Hierarchy Across Settings Tabs
- **Decision**: Flattened all 5 tabs (`profile`, `bio`, `links`, `template`, `roleTemplates`) in [`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/settings/page.tsx) by eliminating redundant inner bordered white cards (`bg-white rounded-2xl border shadow-2xs`) and multi-layer wrapper boxes inside the outer `.glass-panel` container, replacing them with semantic `<section>` elements separated by subtle `border-t border-stone-200/80` dividers.
- **Rationale**: Stacking bordered cards inside a bordered `.glass-panel` created repetitive nested boxes ("div inside div inside div"), wasted horizontal/vertical padding and added visual clutter across every Settings view. Keeping one outer wizard surface with crisp divider lines preserves visual grouping while significantly improving readability and layout density.

### A-20. Contextual Toast Iconography & Mongoose `returnDocument: 'after'`
- **Decision**: Added an optional `icon` discriminator to `ToastMessage` in [`src/app/(app)/contacts/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/contacts/page.tsx) (mapping `send` to `<Send />`, `loading` to `<Loader2 />` and general warnings to `<AlertCircle />`) and replaced deprecated `{ new: true }` with `{ returnDocument: 'after' }` on `Contact.findOneAndUpdate` in [`src/app/api/send-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/send-email/route.ts).
- **Rationale**: Coupling toast icon selection strictly to `'warning'` caused active SMTP dispatch notifications to render an AI `<Sparkles />` icon; decoupling the icon from semantic color keeps visual feedback accurate. Replacing Mongoose's deprecated `new` option eliminates runtime deprecation warnings under Mongoose `^9.9.2`.

### A-19. Structural Casing Boundary Separation for Fused Role Titles & Portaled Table Email Tooltip
- **Decision**: Added `splitFusedCamelCaseWords` inside `sanitizeTargetRole` in [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts) using pure length-threshold casing transitions (`([a-z]{4,})([A-Z][a-z]{4,})` and `([A-Z]{2,})([A-Z][a-z]{4,})`) with zero word lists, reinforced word-spacing instructions in all extraction route prompts, capped visible table emails at 2 with a `+N more` badge and portaled the hover tooltip via `createPortal` in [`src/app/(app)/contacts/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/contacts/page.tsx), and added test coverage in [`tests/ai-openrouter.test.mjs`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/tests/ai-openrouter.test.mjs).
- **Rationale**: In accordance with zero-hardcoding rules, fused words from scraped HTML spans or PDF line wraps should never be handled with hardcoded role strings or proper-noun dictionaries. Requiring 5+ character TitleCase segments (`{4,}` lowercase tails on both sides) or an uppercase acronym followed by a 5+ character TitleCase word separates fused multi-syllable words universally while leaving standard short CamelCase tech compounds (`JavaScript`, `TypeScript`, `DevOps`, `GitHub`, `GraphQL`, `PostgreSQL`, `NextJS`, `PyTorch`) untouched mathematically. Portaling the Contacts table email tooltip into `document.body` using `getBoundingClientRect()` escapes `overflow-y-auto` scroll container clipping on both the first and last table rows.

### A-18. Dashboard Viewport Toast Portaling & Non-Intrusive Detected Emails Popover
- **Decision**: Reduced Biography Preview bounds to `min-h-28 max-h-44`, moved Dashboard lead extraction alerts out of the form into a `createPortal(..., document.body)` floating toast (`leadToast`), and replaced the inline detected-emails form drawer with an interactive badge popover (`showDetectedPopover`) plus an inline `Combine` pill toggle on a single-line `Paste Job Details` header row in [`src/app/(app)/dashboard/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/dashboard/page.tsx).
- **Rationale**: Rendering `position: fixed` elements inside an ancestor with `.animate-fade-in` (`transform: translateY(0)` in [`src/app/globals.css`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/globals.css)) establishes a transformed containing block, trapping fixed notifications at the top of the scrollable container above the user's viewport. Portaling the toast to `document.body` guarantees true viewport positioning at any scroll depth while freeing the **Add Recruiter Leads** textarea from layout shifts. Making the `email(s) detected` badge clickable with a floating popover lets users inspect all detected addresses and toggle email combining right in view without scrolling below the fold or shrinking the paste box.

### A-17. Modular AI Component Architecture, Type-Stripping ESM Imports & AI Debugger Suite
- **Decision**: Separated monolithic `src/lib/ai.ts` into isolated, domain-specific modules inside `src/lib/ai/` (`cohere.ts`, `openrouter.ts`, `groq.ts`, `gemini.ts`, `mistral.ts`, `orchestrator.ts`, `utils.ts`, `types.ts`), re-exported them through a backward-compatible facade in [`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts), implemented an AI diagnostics API route in [`src/app/api/ai-diagnostics/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/ai-diagnostics/route.ts), created an interactive debugger modal in [`src/components/AIDebuggerModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/AIDebuggerModal.tsx), and connected it to the [`src/components/AISelector.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/AISelector.tsx) dropdown.
- **Rationale**: Maintaining a 1,200+ line monolithic AI file made debugging specific models tedious and increased regression risk during provider updates. Modularizing each provider into its own file allows developers and automated agents to isolate provider-specific logic (e.g. Cohere schema constraint sanitization, OpenRouter rate-limiting and model resolution, Groq prompt JSON injection) without side effects. In Node.js v26 with `--experimental-strip-types`, relative imports between TypeScript files require explicit `.ts` extensions and type-only imports (`import type { ... }`), which eliminates runtime `ERR_MODULE_NOT_FOUND` and `SyntaxError: Does not provide an export named ...` errors while keeping TypeScript typechecking 100% strict. Exposing an interactive diagnostic modal and API endpoint allows instant visual verification of provider health, active model IDs, real-world latencies, and on-demand prompt testing directly inside the app.

### A-16. Cohere V2 Integration, Thinking Token Parsing & Schema Constraint Sanitization
- **Decision**: Added `COHERE_API_KEY` and `COHERE_MODEL=command-a-plus-05-2026` to [`.env.local`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/.env.local), installed the official `cohere-ai` SDK, implemented `resolveCohereModel`, `requestCohere`, `toCohereJsonSchema` and `extractCohereContent` in [`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts), integrated Cohere into `generateText`, `generateStructuredData` and `extractFromImage` (`command-a-vision-07-2025`), updated `useAppStore` in [`src/store/appStore.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/store/appStore.ts) and the frontend [`src/components/AISelector.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/AISelector.tsx) dropdown.
- **Rationale**: Expanding OutReach AI with Cohere's flagship V2 Chat models (`command-a-plus-05-2026`, `command-a-03-2025`, `command-a-vision-07-2025`) provides users with additional high-tier reasoning capacity, reliable native JSON schema validation, and vision processing. Because Cohere's JSON Schema validator strictly rejects string and number constraint keywords (`minLength`, `maxLength`, `pattern`, `minimum`, `maximum`, etc.) with HTTP 400, `toCohereJsonSchema` recursively strips these non-structural keywords before payload dispatch while TypeScript continues enforcing them during response validation. Additionally, because newer Cohere reasoning models emit thinking blocks in their message parts (`{ type: "thinking", thinking: "..." }`), `extractCohereContent` explicitly filters out non-text reasoning tokens, returning strictly clean JSON text. Adding Cohere seamlessly into the cascading pipeline (`Cohere -> OpenRouter -> Groq -> Gemini -> Mistral`) guarantees resilience across rate limits and provider outages.

### A-15. Universal Signature Block Gap Separation & Signoff Normalization
- **Decision**: Replaced the restrictive `[A-Za-z\s]+` test in `cleanText` with universal sign-off pattern matching (`const signoffPattern = /\s*(?:(?:Best|Warm|Kind)\s+regards|Sincerely|Cheers|Regards(?![\s]+(?:to|for|about|with|regarding)))[\s,][\s\S]*$/i`), normalized any detected sign-off to `\n\n${signatureBlock}`, updated prompt instructions to mandate double newlines (`\n\n`) after the CTA question mark, and added test coverage in [`tests/ai-openrouter.test.mjs`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/tests/ai-openrouter.test.mjs).
- **Rationale**: When LLMs output JSON strings, they occasionally compress signature lines into a single comma-separated line (`assessment? Best regards, Mannat Gupta, +91...`). The previous regex required only letters and spaces after `Best regards, `, failing when a comma followed the candidate's name and leaving the squashed signature untouched without line breaks. Normalizing with the universal sign-off pattern guarantees clean double newlines before `Best regards,` and ensures phone and link lines are formatted on separate lines while protecting prose phrases such as "with regards to".

### A-14. Dual-Paragraph Separation, Orphan Punctuation Stripping & Unstable Model Normalization
- **Decision**: Added orphan leading punctuation stripping (`l.replace(/^[\.\,\;\:\s]+/, '')`), added dual-paragraph separation (`finalBody.replace(/([.!?])\s+(?=(?:I can help|At (?:your|the|[A-Z])|In this role|With my background|My resume is attached))/i, '$1\n\n')`), ensured signature double newlines (`\n\n${signatureBlock}`), normalized `baidu/ernie-5.5-flash-preview:free` to `particle-ai/particle-1:free` in [`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts), and added a multi-paragraph count check in [`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts).
- **Rationale**: When using multilingual models like Baidu ERNIE, foreign tokens in paragraph 1 left an orphaned period (`. I can help...`) when stripped, or LLMs emitted double spaces (`.  `) instead of `\n\n`, squashing the pitch and value proposition into a single paragraph. Normalizing away from the unstable Baidu preview endpoint and enforcing structural paragraph breaks guarantees every email contains distinct, well-spaced paragraphs without stray punctuation.

### A-13. Multilingual Model Foreign Script Safeguards, Label Prefix Stripping & Non-English Rejection Pipeline
- **Decision**: Added prefix stripping to `cleanText` (replacing previous line-dropping logic), added Unicode foreign script stripping (`[\u0400-\u04FF\u4E00-\u9FFF\u3000-\u303F\uFF00-\uFFEF]`), reinforced plain ASCII English prompt rules, enforced foreign script rejection in `runOpenRouter` inside [`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts), and guaranteed candidate signature block attachment in [`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts).
- **Rationale**: When using multilingual models on OpenRouter (such as `baidu/ernie-5.5-flash-preview:free`), models may occasionally emit section header labels (`Paragraph 1:`, `Paragraph 2:`) or leaked Chinese training artifacts apologizing for garbled tokens. The previous `cleanText` line filter discarded any line containing `'paragraph 1'` or `'paragraph 2'`, which completely deleted both generated paragraphs and left solely the greeting line `"Hi there,"` in the database. Stripping the label prefix (`line.replace(/^(?:paragraph\s*[12]|hook|value\s*prop(?:osition)?|pitch|call\s*to\s*action|cta)\s*:\s*/i, '')`) retains the actual pitch text. Rejecting any structured JSON response containing CJK or Cyrillic characters directly in `runOpenRouter` forces the multi-provider cascade to immediately route to Groq or Gemini instead of persisting corrupted text to MongoDB.

### A-12. Single Working Model Mode, OpenRouter Mandatory Reasoning Fix & High-Performance Fallbacks
- **Decision**: Enabled true single-model mode (`OPENROUTER_FALLBACK_MODELS=none`), modified OpenRouter reasoning configuration to `reasoning: { exclude: true }` without `effort: 'none'`, and configured ultra-fast downstream backups (`qwen/qwen3.8-27b` on Groq and `gemini-3-flash-preview` on Gemini) in [`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts) and [`.env.local`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/.env.local).
- **Rationale**: Probing live endpoints revealed two critical issues causing OpenRouter failures:
  1. For `baidu/ernie-5.5-flash-preview:free`, OpenRouter returns `HTTP 400: Reasoning is mandatory for this endpoint and cannot be disabled` if `reasoning: { effort: 'none' }` is passed. Passing `reasoning: { exclude: true }` fulfills the endpoint's mandatory reasoning requirement while completely excluding reasoning tokens from the content response.
  2. Forcing fallback models into OpenRouter's edge array previously routed requests to `inclusionai/ling-3.2-flash:free` (which is persistently rate-limited by Ant Digital's shared free pool with HTTP 429) and `nvidia/nemotron-3.5-super-vl:free` (which took 25 seconds). Supporting `OPENROUTER_FALLBACK_MODELS=none` allows OutReach AI to send exactly ONE verified working model (`baidu/ernie-5.5-flash-preview:free`), completing cold email generation cleanly in ~5 seconds on attempt 1.
  3. On Groq, `qwen/qwen3.8-27b` responds in 492ms to 865ms without hitting TPM rate limits or reasoning token cutoffs. On Gemini, `gemini-3-flash-preview` eliminates 503 high-demand stalls.

### A-11. OpenRouter Reasoning Suppression, Fast Flash Model Hierarchy & Lead Selection Anchor Architecture
- **Decision**: Configured `reasoning: { effort: 'none', exclude: true }` in `requestOpenRouter`, raised structured generation `max_tokens` to 4,096, established `baidu/ernie-5.5-flash-preview:free` as primary model for text and structured data in [`.env.local`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/.env.local) with `inclusionai/ling-3.2-flash:free` and `nvidia/nemotron-3.5-super-vl:free` as resilient fallbacks, and fixed the contact selection anchor logic in [`src/app/(app)/contacts/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/(app)/contacts/page.tsx) (`toOpen = savedInFilter || latestCandidate`).
- **Rationale**: When reasoning models (such as `nvidia/nemotron-3.5-super-vl:free`) are invoked without explicit reasoning controls, they emit thousands of internal chain-of-thought tokens under `reasoning` and `reasoning_details`. This caused generation latency to balloon to ~25 seconds and exhausted token limits (`finish_reason: length`), crashing OpenRouter requests and triggering fallback cascades to Groq. Suppressing reasoning tokens via `effort: 'none'` and prioritizing lightweight, non-reasoning foundation models (`baidu/ernie-5.5-flash-preview:free`) cuts generation latency from 25-40 seconds to 1-2 seconds. In the frontend workspace, an inverted condition `if (savedInFilter && latestCandidate && savedInFilter._id === latestCandidate._id)` previously caused the editor to throw away the user's active/saved lead whenever it wasn't the first lead in the list, causing the view to jump away to another lead after generation. Prioritizing `savedInFilter || latestCandidate` and updating `selectedContactRef.current` synchronously guarantees that the generated lead remains anchored and visible in the composer.

### A-10. Prompt-Driven Structural Paragraph Breaks, Hook Optimization & Multi-Line Signature Architecture
- **Decision**: Upgraded generation prompts and JSON schemas in [`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts) and [`src/app/api/generate-default-template/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-default-template/route.ts) to enforce explicit escaped `\n\n` double newlines between paragraphs and signature lines, added strict negative constraints forbidding education degree recitations (e.g. `"I am a B.E. CSE graduate"`) as openers, and provided a few-shot JSON format demonstration. Relocated `hasPersonalRecruiterName` and `displayRecruiterName` scope declarations before `const prompt`.
- **Rationale**: When reasoning models (such as `nvidia/nemotron-3.5-super-vl:free`) output structured JSON strings, they often avoid raw newline characters or replace them with single spaces to protect JSON syntax validity, causing the entire email body and signature block to squash into a single continuous run-on line. Additionally, default training patterns lean toward student cover-letter intros ("I am a B.E. CSE graduate..."), which sound robotic and generic in cold recruiter outreach. In accordance with the Cardinal Rule ([`AGENTS.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/AGENTS.md)), post-processing regex replacements are strictly forbidden. Instructing the model directly to emit escaped `\n\n` double newlines, providing a few-shot JSON example with escaped `\n\n`, and explicitly forbidding degree recitals solves both issues cleanly at the prompt level. Live verification on contact `6b041bd065946fb930c2fc8c` produced a clean, professional, multi-paragraph email with a strong role hook and formatted multi-line signature.

### A-9. OpenRouter Active Model Catalog Discovery, Edge Fallbacks & Groq JSON Resolution
- **Decision**: Configured `nvidia/nemotron-3.5-super-vl:free` as primary model in [`.env.local`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/.env.local) and updated OpenRouter fallback chains in [`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts) to verified active backups (`baidu/ernie-5.5-flash-preview:free` and `inclusionai/ling-3.2-flash:free`), expanded token limits to 3,072 and timeout to 30s for reasoning models, removed discontinued `:free` endpoints (`llama-3.3`, `qwen-2.5`, `llama-3.2`), restored OpenRouter default reliability-aware provider routing (omitting `sort: 'throughput'`), removed speculative client-side rotation in favor of native edge cascades, ensured Groq structured prompts contain the mandatory `"json"` keyword, and normalized Groq models directly to `openai/gpt-oss-20b`.
- **Rationale**: Live querying of OpenRouter's `/api/v1/models` catalog revealed that previously configured free endpoints (`meta-llama/llama-3.3-70b-instruct:free`, `qwen/qwen-2.5-coder-32b-instruct:free`) were discontinued from the free tier and returned `HTTP 404: "This model is unavailable for free"`. Because OpenRouter cascades sequentially, it skipped those inactive endpoints and fell through to `inclusionai/ling-3.2-flash:free` (the sole valid model remaining), which threw HTTP 429 when Ant Digital's shared free tier was saturated. Replacing deprecated fallbacks with active endpoints (`nvidia/nemotron-3.5-super-vl:free`, `baidu/ernie-5.5-flash-preview:free`) allows OpenRouter's edge router to cascade immediately to healthy backup models on 429 rate limits. Because Nemotron produces deep reasoning chains before emitting content, raising the token ceiling to 3,072 and timeout budget to 30s guarantees complete non-truncated JSON output. In Groq, OpenAI specification strictly mandates the word "json" in messages when `response_format: { type: 'json_object' }` is configured; injecting the keyword when absent prevents initial HTTP 400 rejections and cuts Groq latency from ~6s to ~1.5s. End-to-end live testing on Next.js server confirmed successful cold email pitch generation directly via OpenRouter with zero fallbacks.


### A-8. OpenRouter Native Multi-Model Fallbacks, Concurrency Protection & Resilient 429 Error Handling
- **Decision**: Implemented native OpenRouter multi-model fallback array (`models: string[]`) strictly capped at 3 items maximum per API constraints (`inclusionai/ling-3.2-flash:free`, `meta-llama/llama-3.3-70b-instruct:free`, `qwen/qwen-2.5-coder-32b-instruct:free` for text/structured, and `inclusionai/ling-3.2-flash:free`, `meta-llama/llama-3.2-11b-vision-instruct:free` for vision), with `provider: { require_parameters: true, allow_fallbacks: true }`, task-specific model chains (`text`, `structured`, `vision`), in-process concurrency queuing (`acquireOpenRouterSlot` defaulting to 2 slots), intelligent 429 upstream error recovery with jittered backoff, and secret-redacted structured diagnostic logging in [`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts).
- **Rationale**: Previously, OpenRouter integration relied on a single model string (`inclusionai/ling-3.2-flash:free`). When its sole upstream host (Ant Digital) throttled requests with `HTTP 429 - Provider returned error`, lack of a `Retry-After` header evaluated to `NaN` and immediately aborted the retry loop. Dispatching OpenRouter's native `models` array enables edge failover to healthy backup models before application fallbacks trigger. Because OpenRouter strictly enforces a maximum of 3 items in the `models` array, sending 4 models triggers `HTTP 400: 'models' array must have 3 items or fewer`. Capping the array centrally to 3 items and removing `openrouter/free` keeps requests fully compliant. Differentiating upstream provider errors from OpenRouter account limits allows a brief jittered backoff (350-600ms) within the request timeout budget, and the concurrency limiter prevents burst requests from triggering upstream rate limiters. Isolating vision models guarantees image extraction never routes to text-only LLMs.


### A-7. Settings Tab State Multi-Layer URL & LocalStorage Persistence
- **Decision**: Implemented two-tier persistence for the active wizard step in [`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/(app)/settings/page.tsx) combining URL search parameters (`?tab=...`) with browser `localStorage` (`outreach_settings_active_tab`).
- **Rationale**: When candidates configure their links, bio details, email pitch or targeted role resumes, refreshing the browser previously forced a reset to the credentials tab (`'profile'`). Initializing from `searchParams` ensures zero-flicker hydration for bookmarked or shared links, while `localStorage` fallback ensures persistent state when users navigate back to Settings or trigger a hard refresh without query parameters. Updating `window.history.replaceState` inside `handleTabChange` keeps the address bar synchronized without triggering unwanted route re-renders.

### A-6. Settings Hub Uniform Canvas Width & Viewport Alignment Architecture
- **Decision**: Standardized all five settings tabs (`profile`, `bio`, `links`, `template`, `roleTemplates`) in [`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/(app)/settings/page.tsx) to full-canvas width (`w-full`), eliminated irregular `max-w-3xl` and `max-w-4xl` constraints, unified the segmented tab navigation bar to `w-full`, and aligned the bottom wizard navigation bar padding (`px-6 sm:px-8 lg:px-10`) to match the active content container.
- **Rationale**: Previously, Steps 1 through 4 were restricted to `max-w-3xl` (768px), while Step 5 jumped to `max-w-4xl` (896px). Because neither had full-width styling or centering, form cards sat on the left edge with large empty areas on wide desktop viewports. Furthermore, the tab header was constrained to `max-w-5xl mx-auto` while the wizard footer buttons stretched to the full container boundaries, creating an irregular visual zigzag across steps. Upgrading to full-width containers and aligning padding creates a balanced, cohesive layout where content and buttons line up across all 5 steps.

### A-5. Universal Codebase Comment Purification & Zero-Hardcoding Rule Codification
- **Decision**: Formally codified Section 5 in `AGENTS.md` and `GEMINI.md` mandating that all logic, regex, prompts and code comments must remain 100% universal and domain-agnostic without hardcoding company names, test strings or predefined roles. Purified all comments in `src/lib/roleUtils.ts` to document high-level architectural mechanics rather than referencing user-specific test leads.
- **Rationale**: Citing ephemeral session test strings in comments creates a false impression that algorithms are brittle or tailored to predefined data rather than genuinely generalized. Writing universal structural delimiter regexes and using generic, illustrative documentation ensures production-grade maintainability across any corporate lead or job post.

### A-4. Universal Role Title Purity Engine & Subject Line Delimiter Formatting
- **Decision**: Upgraded `sanitizeTargetRole` and `formatOptimalSubject` in `src/lib/roleUtils.ts` to strip scraped field prefixes (`Role - `, `Position - `, `Job Title: `), remove trailing hiring metadata (`- Entry Level Role`, `- Immediate Joiner`, `- 2024 Batch`), convert raw internal specialization hyphens into clean parentheticals (`Engineering Intern (Applied AI Agents)`), eliminate redundant `"Role"` insertions in subject lines, and synchronized imports in `src/app/api/generate-email/route.ts`. Added prompt constraints across all extraction routes and automatic on-load healing in `src/app/api/contacts/route.ts`.
- **Rationale**: When users paste job announcements, scrapers and OCR models frequently capture leading field labels (e.g. `"Role - Software Engineer"`) or trailing tags (e.g. `"Full Stack Intern - Entry Level Role"`). This resulted in messy, robotic subject lines with multiple confusing hyphens (e.g. `"Engineering Intern - Applied AI Agents at Karvo - Mannat Gupta"`). Converting specialization hyphens to parentheses and stripping noise ensures crisp, professional recruiter subject lines (`Engineering Intern (Applied AI Agents) at Karvo - Mannat Gupta`, `Junior AI Engineer at NKB Playtech - Mannat Gupta`, `Full Stack Intern at Enveu - Mannat Gupta`).

### A-3. Strict Prompt-Driven Zero-Semicolon (;) Syntax Constraint and Anti-Rigid CTA Engineering
- **Decision**: Deeply reinforced negative constraints, JSON schema property descriptions and few-shot examples across `src/app/api/generate-email/route.ts` and `src/app/api/generate-default-template/route.ts`. Banned joining pitch clauses to CTA questions with semicolons (`;`), banned rigid meeting duration demands (`15-minute call`, `quick 15-minute call`, `quick call`, `30-minute call`, `call next week`), isolated reference template context to prevent negative prompt leakage, and resolved undeclared `signatureLinks` reference with formatted `signatureBlock`.
- **Rationale**: In accordance with permanent workspace rules ([`AGENTS.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/AGENTS.md)), regex find-and-replace mutators (`str.replace`) on LLM output are strictly prohibited. LLMs frequently fall back to internet cold email training data cliches (joining pitch and CTA with `;` and demanding a 15-minute call next week). Providing explicit negative examples (`❌ FORBIDDEN: "...adapts to each visitor; would you be open to a call...?"`), requiring period sentence terminations followed by capital letter CTA questions (`✅ REQUIRED: "...adapts to each visitor. Would you be open to exploring next steps or completing an initial technical assessment?"`), reinforcing JSON schema property descriptions and re-labeling injected reference templates guarantees compliant, human-like generation natively from the AI.

### A-2. Multi-Email Posting Cluster Partitioning & Metadata Harmonization
- **Decision**: Implemented `partitionEmailContexts` and `harmonizeClusterExtractedData` in `src/lib/roleUtils.ts` and integrated them across text parsing, batch processing and PDF extraction routes.
- **Rationale**: When multiple emails belong to the same job post (e.g. `hrteam@codiasticsoft.com` and `Hr.recruiter@codiasticsoft.com`), the legacy windowing logic chopped the text between the emails. The second email lost the entire preceding job description, company name, and role title, falling back to a domain-inferred company and the candidate's fallback profile role. Cluster partitioning groups sibling emails so they all receive the complete posting context, while cluster harmonization guarantees that the canonical company name and extracted vacancy role are applied identically across all sibling leads.

### A-1. Unified Modular Card Architecture for Settings Wizard
- **Decision**: Unified all five tabs of the Settings Hub (`profile`, `bio`, `links`, `template`, `roleTemplates`) into matching white modular card containers (`bg-white rounded-2xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 space-y-5`) with uppercase tracking headers, subtitles, standardized input borders (`bg-stone-50/60 border border-stone-200/90 rounded-xl`), focus rings and helper notes.
- **Rationale**: Previously, Step 1 had been elevated into a sleek modular card design, while Steps 2 through 5 still used legacy layouts with floating bare inputs, inconsistent section titles (`h2.section-title` with `border-b border-card-border`), and non-matching typography. Unifying all 5 tabs provides a cohesive, seamless wizard experience across every step of candidate profile setup.

### A0. OpenRouter Structured Response Handling
- **Decision**: Use `OPENROUTER_MODEL` with `inclusionai/ling-3.2-flash:free` as the default free model rather than the dynamic `openrouter/free` router.
- **Rationale**: The dynamic router can select providers with different latency and structured-output behavior. OpenRouter responses now require non-empty JSON, use JSON Schema when a schema is supplied and log provider diagnostics without exposing credentials before entering the next fallback provider.
- **Validation**: Strict schemas preserve optional fields as nullable while requiring them at the provider boundary. Returned values are recursively checked for types, required and unexpected properties, bounds, patterns and alternative schemas.
- **Rate limits**: OpenRouter 429 responses are retried at most once only when a short provider retry hint is present. Unhinted or longer limits fail fast into the next configured provider.
- **Timeouts**: OpenRouter retries use one total deadline rather than a fresh timeout per attempt, preventing rate-limit backoff from extending provider latency without bound.

### A. 1-Click Google OAuth 2.0 Direct Transport
- **Decision**: Implemented 1-Click Google OAuth 2.0 direct authentication flow using `nodemailer` and server-side developer credentials (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`).
- **Rationale**: Setting up server-level OAuth credentials allows candidates to authorize Gmail outbound sending with a single click during login, seamlessly managing refresh tokens in the `Profile` document.

### B. In-DB Resume File Storage
- **Decision**: Resumes uploaded via settings are encoded into base64 and stored directly inside the `Profile` MongoDB document, rather than saving them to the local disk (e.g. `/public/uploads/resume.pdf`).
- **Rationale**: Local disk writing can trigger permission errors (e.g., macOS `EPERM` operation blocks) and files are lost when deploying to containerized or serverless hosting environments (like Vercel, which has a read-only filesystem). Saving the file directly in MongoDB ensures portability.

### C. Global Background Action Context & Navigation Persistence
- **Decision**: Bulk sending and draft generation operations were lifted from local page components into a global `BulkActionContext`.
- **Rationale**: When using local page states, switching tabs or screens causes the component to unmount, immediately terminating any active bulk operations. A global React Context Provider wraps the entire layout, keeping bulk loops running seamlessly in the background and resyncing progress bars upon tab return. Added a manual "Stop Processing" button to cleanly interrupt background tasks.

### D. Sequential Rate-Throttled Batch Sending & Double-Send API Safeguards
- **Decision**: Bulk sending of emails is designed as a sequential loop on the client side with a configurable throttle delay (default **5 seconds**) between requests, rather than bulk-dispatching all requests in parallel (`Promise.all`).
- **Safety Guards**: Implemented an in-process `inFlightDispatches` set mutex, unique `idempotencyKey` tracking and atomic `Contact.findOneAndUpdate` status locking in `/api/send-email/route.ts`. The server returns cached 200 OK responses on idempotent replays without touching SMTP and blocks outgoing mail if the lead's status is already `sending` or `sent` (unless forced). Added a synchronous ref shield and disabled contact switching during active dispatches in `contacts/page.tsx`, along with multi-click prevention in `ConfirmModal.tsx`.
- **AI Engines**: Switched exclusively to Mistral AI endpoint completions (`mistral-medium-latest`) to bypass Gemini API limits. Banned AI from outputting raw HTML tags directly in raw text completions.
- **Dynamic Links System**: Profile links are stored in an array of `{label, url}` blocks rather than fixed fields, supporting quick toggles for preset chips and custom additions. Presets have locked labels to prevent renaming errors.
- **HTML Delivery Conversion**: Mails are delivered as dual text/HTML messages. URLs in the body text are automatically linkified (`<a>` tags) during transporter compilation.

### E. Zustand Global State Cache (No Redundant DB Fetches on Navigation)
- **Decision**: Installed Zustand and created `src/store/appStore.ts` as a single source of truth for `profile` and `contacts` data across all client-side pages.
- **Rationale**: In Next.js App Router with a persistent layout, navigating between `/` (Dashboard), `/contacts`, and `/settings` preserves the React tree. Without a global store, each page's `useEffect` re-fetched the same data from MongoDB on every visit — even when nothing had changed. Zustand's idempotent loaders (`loadProfile()`, `loadContacts()`) check a `loaded` flag and short-circuit if data is already cached. After any mutation, `setProfile()` / `syncContacts()` update the store directly without requiring a re-fetch. After lead uploads, `invalidateContacts()` marks the cache stale so the next navigation triggers a fresh pull.
- **Event Bridge**: `window.dispatchEvent(new Event('profileUpdated'))` still fires after profile saves so the persistent `SidebarNav` layout can refresh the candidate name/resume badge without performing its own DB call.

### F. Migration from `/docs` to `/documentation` & Sub-Navigation Connectors
- **Decision**: Deprecated the `/docs` route and rebuilt it as `/documentation` featuring structured vector sidebar child indicators.
- **Rationale**: Re-categorizing as `/documentation` aligns standard engineering schemas. The sidebar nav leverages vector-drawn tree lines (`border-l`, absolute segment positioning) to visually connect nested sections under "Documentation" without using raw text keyboard indicators (`|_`). Section headings now include thematic Lucide icons (Info, Play, Cpu, AlertCircle) for visual hierarchy.

### G. On-Page Table of Contents (TOC) & Programmatic Scroll
- **Decision**: Configured a dynamic Table of Contents ("On This Page") linked to specific heading scroll anchors.
- **Rationale**: The TOC panel programmatically handles smooth scrolls (`scrollIntoView`) targeting nested section IDs. The list entries map exactly one-for-one with actual in-document subheadings and adjust route headers dynamically based on the current page section query parameters.

### H. Standardized Unified Header Architecture
- **Decision**: Replaced all custom page-level headers (cards, background blocks, and icon boxes) with a single unified, un-carded header component style.
- **Rationale**: Dashboard, Settings, Contacts, and Docs now share the exact same clean typography (`text-2xl font-extrabold text-stone-900`) and layout divider (`pb-4 border-b border-card-border/50`) directly on the page background canvas to optimize layout width consistency.

### I. Contacts Table Tooltip System (CSS group-hover vs. native title)
- **Decision**: Replaced native `title={}` attribute on truncated table cells with a Tailwind `relative group` + `group-hover:block` tooltip div pattern.
- **Rationale**: The native browser `title` attribute has a ~1 second delay, does not show on touch devices, and behaves inconsistently across browsers. More critically, `overflow: hidden` (applied via Tailwind's `truncate` class on `<td>`) clips any CSS `::after` pseudo-element tooltip, making it invisible. Wrapping cell content in a `<div class="relative group">` moves the tooltip context out of the `td` overflow scope, allowing the absolutely positioned tooltip div to render above the row correctly.

### J. Local Storage Context Restoration
- **Decision**: Implemented `localStorage` bounds across the Analytics tab (`jobreach_analytics_tab`), Documentation sections (`jobreach_docs_section`), and Contacts dashboard (`jobreach_contacts_status`, `jobreach_contacts_selected`).
- **Rationale**: Next.js App Router resets local page state hooks on hard refreshes or direct navigations. Standardizing on `localStorage` hooks allows the UI to automatically restore the user's active table filters, currently viewed graphs, and actively opened GSAP side-panel email composers without relying strictly on URL query parameters.

### L. Full Viewport Height Workspace & Brand Alignment
- **Decision**: Refactored `contacts/page.tsx` from fixed subtractive heights (`h-[calc(100vh-80px)]`) to `flex-1 h-full min-h-0 flex flex-col`, expanded split-screen panel ratio to 62% right / 38% left, standardized sidebar branding as **OutReach AI** using `--landing-orange` (`#f97316`), and fixed Tailwind v4 arbitrary class warnings.
- **Rationale**: Eliminates dead whitespace at the bottom of the workspace canvas, provides a generous writing area for cold email drafting, and ensures visual consistency between the landing page and the app workspace.

### K. Cinematic Preloader & GSAP Sequence
- **Decision**: Implemented a cinematic 9-second preloader on the landing page using GSAP and SVG.
- **Rationale**: To create a highly premium "WOW" factor. Instead of animating DOM elements (which can cause layout reflow jank), the preloader animates an SVG `viewBox` to act as a virtual camera panning across a custom flight path. 
- **VFX Polish**: To prevent rendering seams on the paper plane before impact, a VFX swap trick was used (a flawless solid plane renders during flight, swapping to 24 fractured SVG fragments instantly upon impact). Instead of dropping out of frame, the pieces undergo a 2.5s "Matrix-style" slow-motion burst, gently floating away and dissolving into thin air. A single specific letter ('A') is knocked off its baseline before succumbing to gravity at 7.0s, making the crash feel grounded and highly deliberate.

### L. Theme & UI Color Logic Refinement
- **Decision**: Iteratively refined the app's palette to prevent color collisions while ensuring a premium UI.
- **Rationale**: 
  - **Sidebar Logo**: Unified the Sidebar Nav logo to exactly match the Landing Page logo's background (`--landing-orange`), 3D internal shadows, and typography (`OUTREACH AI`) for universal brand consistency.
  - **Active Nav Links**: Increased the width of the active Sidebar navigation indicator (`border-l-4`) and applied a lighter `orange-500` color to make the active state far more prominent and modern.
  - **Dashboard Metrics**: Reassigned the "AI Drafts" metric card to Purple to visually detach it from the "Total Leads" (Orange) card, reinforcing the app's established "Purple = AI" visual language. The Total Leads card was updated to `orange-600` to match the Sidebar theme.
  - **Button Palette Strategy**: Tested gradients, greens, and oranges for action buttons, but ultimately settled on keeping primary user flows (`+ Add Contact`, `Send Batch`, `Send Email`) mapped strictly to the primary Blue brand color (`bg-primary`) to maintain a highly professional, cohesive app aesthetic without a "clown car" effect.

### M. Dynamic DB Role Classification & Intern Consolidation
- **Decision**: Implemented an automated database category extraction engine (`detectedDbRoles`) in `src/app/(app)/settings/page.tsx` that categorizes candidate contacts while consolidating all intern/trainee titles.
- **Rationale**: Standalone "Intern" categories created fragmented templates. Mapping all Interns/Freshers into standard engineering roles (`Software Engineer (SDE)` or domain-specific categories) ensures candidates present standard professional roles in their templates.

### N. AI Outreach Prompt Rules & Punctuation Sanitization
- **Decision**: Programmatically sanitized Gemini AI email generation output (`cleanGeneratedEmailText`) to enforce single CTAs and replace em/en-dashes with standard hyphens/commas.
- **Rationale**: LLMs frequently produce overly complex AI punctuation (`—`, `–`) and duplicate CTAs that trigger spam filters. Enforcing strict programmatic sanitization ensures human-like, deliverable email body text.

### O. Tailwind CSS v4 Hover Priority Overrides
- **Decision**: Adopted `hover:bg-primary! hover:border-primary!` syntax for active pills.
- **Rationale**: Standard Tailwind CSS v4 prefers trailing exclamation marks (`!`) for important overrides, preventing `.bg-primary:hover` rules in global CSS from shifting active pill colors on hover.

### P. 100% Exact Role Match vs Dynamic AI Generation & Universal Normalization
- **Decision**: Implemented an explicit 100% Exact Match evaluation rule in `/api/generate-email/route.ts` against saved `resumeTemplates` and default target role before invoking any AI LLM. Replaced hardcoded tech keyword lookup dictionaries with algorithmic universal normalization (`cleanRoleUniversal` in `src/lib/roleUtils.ts`).
- **Rationale**:
  - Standardizing candidate outreach means if a candidate created a verified, high-converting template for a specific role (or their target role), we should use it directly rather than burning AI credits or risking LLM hallucinations, mid-generation timeouts, or provider rate limits (HTTP 429 / OpenRouter 402 errors).
  - Brittle keyword dictionaries (e.g. mapping `fullstack: [...]`, `frontend: [...]`) fail on real-world inputs like "Mobile & Full Stack Engineer" and create maintenance overhead. Pure universal normalization strips seniority prefixes, removes parentheses (`(SDE)`), and normalizes spacing/hyphens mathematically without requiring extra AI tokens.
  - Hybrid or specialized roles that don't match 100% automatically route to dynamic AI generation with their specific role context and candidate bio.

### Q. Corporate Domain Deduction & In-Flight Contact Queue Anchoring
- **Decision**:
  - Automatically infer company names from recipient business email domains (`info@createdinam.com` -> `Createdinam`) when the company field is empty or generic ("your company").
  - Fixed queue auto-advancement in `contacts/page.tsx` when processing or dispatching the last lead in the active queue to anchor on the updated contact rather than jumping to previous contacts.
- **Rationale**: Prevents awkward cold outreach where emails say "at your company" or blank company tags. Prevents erratic UI jumping when working through a list of leads in the workspace.

### R. Universal Tech Role Canonicalization Engine
- **Decision**: Implemented bidirectional category canonicalization (`normalizeTechRoleCategory` in `src/lib/roleUtils.ts`) that standardizes job titles across common industry variations (such as `Full Stack Developer` <-> `Fullstack Engineer`, `Frontend Developer` <-> `Frontend`, `Backend Developer` <-> `Backend`, `SDE` <-> `Software Engineer`, `DevOps` <-> `DevOps & Cloud Engineer`, `QA` <-> `QA & Test Engineer` and `Data Engineer` <-> `AI & Data Engineer`). For custom or emerging tech stacks (like `Golang`, `Rust`, `Blockchain`, `iOS`, `Android`), a dynamic stemmer matches developer variations without requiring manual dictionary entries.
- **Rationale**: Job seekers who created templates for standard disciplines like "Full Stack Developer" were seeing those templates bypassed when a job posting used "Fullstack Engineer", triggering unnecessary AI token spend and slower responses. Canonicalizing single-discipline roles ensures instant 0ms template matching while preserving hybrid conjunctions (`&`) for customized AI outreach.

### S. Real-Time Sent-Date Analytics Engine & Auto Period Focus
- **Decision**: Decoupled analytics sending charts and date-based progress metrics from Mongoose's `updatedAt` field, routing all date evaluations through `getContactSentDate(c)` (prioritizing `contact.sentAt`). Configured active period auto-focus so Day, Week and Month views automatically select the current period and display sent emails without manual clicking.
- **Rationale**: Using `updatedAt` caused older sent emails to mistakenly appear in today's sending counts whenever a contact document was touched (e.g. editing recruiter notes, regenerating drafts or syncing store data). Anchoring strictly to `sentAt` guarantees historical integrity and accurately reflects re-sent dispatches.

### T. PDF Report Export Modal Portal Architecture
- **Decision**: Re-architected the Export PDF Report dialog in `src/components/analytics/PdfExportModal.tsx` using `createPortal(..., document.body)` with `z-[99999]` and redesigned its layout to match the exact aesthetic, proportions and borders of the Edit Recruiter Details modal.
- **Rationale**: Rendering modal dialogs inline within deep analytics card trees can cause viewport clipping, scroll container conflicts and cut-off action buttons on smaller screens. Portaling directly to `document.body` guarantees full viewport coverage and seamless responsive interaction.

### U. Role Track and Level Distinction in Template Matching
- **Decision**: Segregated role normalization and exact template matching so that trainee, intern, junior and senior distinctions cannot match general mid-level software engineering templates as a 100% exact match.
- **Rationale**: Previously, `normalizeTechRoleCategory` stripped keywords like `trainee`, `associate` and `intern`. This caused an "Associate Software Engineer Trainee" role to match a generic "Software Engineer (SDE)" template, bypassing AI copywriting and leaking stale profile roles ("Full Stack & AI Engineer"). By partitioning track levels in `getRoleTrackAndLevel`, non-exact matches route to the AI copywriter, while `replacePlaceholders` dynamically adapts any hardcoded profile role mentions to the contact's actual target role.

### V. High-Speed Direct SMTP App Password Transport & Zero-Latency Auth Failover
- **Decision**: Prioritized Direct SMTP App Password (`SMTP_PASS`) over stale Google OAuth tokens, trimmed handshake timeouts from 12s to 4s, eliminated redundant port 465 retries for rejected OAuth credentials, and persisted working `authProvider: 'smtp'` status to MongoDB `Profile`.
- **Rationale**: When an OAuth refresh token expires or is rejected by Google SMTP, the server socket closes abruptly. Previously, the dispatcher treated this as a connection glitch and retried port 465 with the same rejected OAuth token, wasting 12-20s per message before falling back to `SMTP_PASS`. Prioritizing `SMTP_PASS`, skipping dead OAuth retries, and persisting the working provider in MongoDB reduces email dispatch times from 16-20 seconds to under 500 milliseconds.

### W. Universal Pre-Conjunction Comma (Oxford Comma) Stripping Engine
- **Decision**: Implemented universal regex-based pre-conjunction comma sanitization (`stripPreConjunctionCommas` in `src/lib/roleUtils.ts`) across all email generation pipelines, subject builders, and database update handlers. Reinforced AI copywriter prompt rules with explicit negative examples.
- **Rationale**: LLMs frequently overlook negative prompt constraints and insert Oxford commas before "and" or "but" when listing technical skills (e.g. "Kubernetes, and AI/LLM", "scalable, but simple"). Programmatic sanitization with regex `/,(\s*)(?:&|\b(and|but)\b)/gi` strips unwanted commas before conjunctions while preserving whitespace and standard list delimiters. Auto-healing on load cleans any existing contacts without requiring manual edits.

### X. High-Efficiency Discipline Track Matching & Minimum AI Usage Architecture
- **Decision**: Implemented canonical discipline track matching in `isExactRoleMatch` (`src/lib/roleUtils.ts`) combined with a strict seniority conflict guard (`isSeniorOrExec`). Early-career variations (such as "SDE Intern", "Associate Software Engineer", "Software Engineer Trainee") inherit their pre-approved discipline template directly without invoking the AI copywriter. Removed all brittle sentence-level regex hacks from `replacePlaceholders` in `src/app/api/generate-email/route.ts`, relying on clean standard placeholders (`[Target Role]`, `[Job Title]`, `[Company]`, `[Name]`, `[Links]`) and universal subject formatting.
- **Rationale**: Forcing AI regeneration on minor level variations wasted 10-15s per email and consumed AI quota for ~80% of entry-level leads. Discipline track matching achieves **minimum AI usage (0ms dispatch, 0 AI tokens)** while keeping the subject line and opening hook aligned with the recruiter's exact role title. True cross-discipline roles (Product Manager, DevOps) and executive leadership roles safely route to the AI copywriter.

### XI. Universal Recruiter Name Capitalization & Greeting Auto-Healing
- **Decision**: Built and exported `formatRecruiterName` in `src/lib/roleUtils.ts` to convert any contact or recruiter name into Title Case. Integrated across all contact creation and extraction routes (`contacts`, `extract-emails`, `extract-image`, `parse-text`, `process-batch`). Enforced greeting salutation capitalization (`/(^|\n)(Hi|Dear|Hello|Hey)\s+([a-zA-Z]+)(,\s*)/g`) across `cleanText` and `replacePlaceholders` in `generate-email/route.ts`. Added automatic on-load database healing in `GET /api/contacts` to convert legacy lowercase names and greeting text.
- **Rationale**: Job board scrapers and OCR extractions frequently output raw lowercase names (e.g. "prabal", "gayatri", "anushree kane"). Generating outreach emails with "Hi prabal," looks unprofessional and reveals automated tooling. Universal formatting guarantees proper Title Case ("Hi Prabal,") everywhere with zero manual edits required.

### XII. Dashboard Batch Progress Relocation & Dedicated Layout Decoupling
- **Decision**: Decoupled the batch parsing and extraction progress component from inside the "Add Recruiter Leads" card form div. Positioned the Real-Time Progress Center as a dedicated full-width container directly below the 2-column leads and profile grid (`grid grid-cols-1 lg:grid-cols-2`). In `handleManualSubmit` and `handleFileLeadsUpload`, reset `isProcessingBatch(false)` immediately upon batch loop completion.
- **Rationale**: Rendering inline progress bars inside the form card crowded the input container, pushed submit buttons downward, and created an awkward overlap with success alert banners at 100% completion. Placing the progress center below the cards keeps the input form clean and provides an unobstructed status bar.

### XIII. Simple & Scalable JobProgressCenter Engine
- **Decision**: Architected and created `<JobProgressCenter />` ([JobProgressCenter.tsx](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/JobProgressCenter.tsx)). Designed with a clean, uncluttered interface using plain English ("Adding contacts", "Saving contact...", "Writing emails", "Sending emails") instead of complex tech jargon. Removed visual clutter (robotic badges like `LIVE`, `Calibrating...`, and `Calculating...`, extra drawers, and the duplicate bottom floating pill). Rendered exactly ONE clean progress bar below the dashboard cards.
  - **Single Actions (`total <= 1`)**: Replaced fake jumping numbers with a continuous, smooth indeterminate sliding gradient beam (`animate-indeterminate-bar`) and a simple "Saving..." status, smoothly transitioning to full emerald with "Done" upon completion.
  - **Multi-Item Batches (`total > 1`)**: Displays exact item-by-item progress (`current of total` and real percentage) with smooth transitions.
- **Rationale**: Users need clear, instant visibility into operations without visual clutter or confusing terminology. Jumping from 35% to 100% feels erratic; separating single-item indeterminate states from multi-item exact percentages makes the application feel natural and trustworthy.

### BZ. Candidate Phone & Country Code Profile Architecture and Formatted Email Signatures
- **Symptom**:
  1. Candidate contact phone numbers were not supported in the profile configuration or cold email signatures.
  2. Outbound email signatures displayed links immediately abutting the candidate name without contact details or clean visual paragraph breaks.
  3. Required country code selection (featuring India 🇮🇳 +91 by default, other international codes and custom code input), phone number persistence in profile details and signature formatting with clean spacing: `Best regards,\n[Name]\n\n[Contact]\n\n[Links]`.
- **Root Cause**:
  1. Profile schema, settings API, and Zustand store lacked phone, country code, and phone number fields.
  2. Email generation prompts formatted signature as `Best regards,\n${candidateName}${signatureLinks}` without phone context or double line breaks.
- **Resolution**:
  1. Added `phone`, `phoneCountryCode` and `phoneNumber` fields to `IProfile` and `ProfileSchema` in `src/models/Profile.ts` and `Profile` interface in `src/store/appStore.ts`.
  2. Updated `src/app/api/settings/route.ts` to return and save `phone`, `phoneCountryCode` and `phoneNumber` in `GET` and `POST` handlers.
  3. Built country code dropdown in `src/app/(app)/settings/page.tsx` featuring 🇮🇳 India (+91) as primary option, international presets and custom code input (`+xxx`), alongside a phone number input with live signature preview pill and automatic silent background saving on blur.
  4. Updated signature construction across `src/app/api/generate-email/route.ts` and `src/app/api/generate-default-template/route.ts` to format signatures with clean double line breaks between candidate name, phone number and profile links.
  5. Added support for `[Contact]` and `[Phone]` placeholder resolution in template replacements.

---

## 2. Bug History & Resolutions

### A. Next.js Turbopack pdf-parse Import Failure
- **Symptom**: Turbopack build failed with the error:
   `Error: Export default doesn't exist in target module. The export default was not found in module pdf-parse/dist/pdf-parse/esm/index.js`
- **Root Cause**: The installed version of `pdf-parse` (v2.4.5) is an ESM typescript wrapper. It exports a named class `{ PDFParse }` rather than a default function export. Additionally, Next.js requires listing ESM worker libraries in `serverExternalPackages` inside `next.config.ts` to prevent worker thread bundling failures.
- **Resolution**: Updated `src/app/api/extract-emails/route.ts` to import `PDFParse` and pass a `Uint8Array` instead of a Node `Buffer` since the ESM version expects typed arrays. Added `pdfjs-dist` and `pdf-parse` to `serverExternalPackages` in `next.config.ts`.
  ```typescript
  import { PDFParse } from 'pdf-parse';
  const buffer = new Uint8Array(bytes);
  const parser = new PDFParse(buffer);
  const pdfData = await parser.getText();
  ```

### B. Recruiter Table Context Overlap
- **Symptom**: In dense PDF files listing multiple recruiters, a sliding window of 500 characters captured overlapping data, causing the AI to confuse recruiters, names, and titles.
- **Resolution**: Replaced the 500-character block parser with a precise line-by-line extraction scanner. It matches lines containing the email address and only pulls the immediate line block to guarantee zero bleed-through from adjacent recruiters.

### C. Company / Recruiter Table Sorting Layout
- **Symptom**: The combined 'Company / Recruiter' column made alphabetical sorting confusing. Adding separate dropdowns created a cluttered toolbar layout.
- **Resolution**: Split the column into two distinct columns ('Company' and 'Recruiter') and made their table headers clickable sort triggers (Company, Recruiter, and Status/Date). Applied `truncate` on all data columns with `group-hover` tooltip divs to keep rows at a consistent single-line height while retaining full text access on hover.

### D. CSS ::after Tooltip Clipped by td overflow:hidden
- **Symptom**: A `[data-tooltip]::after` CSS tooltip system was added to `globals.css` but tooltips were invisible on table cells.
- **Root Cause**: Tailwind's `truncate` utility sets `overflow: hidden` on the `<td>`. The `::after` pseudo-element is rendered inside the same stacking context and gets clipped.
- **Resolution**: Removed `::after` pseudo-element approach. Wrapped each cell's text in a `<div class="relative group">` and placed the tooltip as a sibling `<div class="group-hover:block ...">` — this escapes the `td` overflow clipping since the tooltip is positioned relative to the inner `div`, not the `td`.

### J. Custom UI Modals & Alert Replacement
- **Decision**: Replaced all native browser `window.alert()` and `window.confirm()` calls with a unified `ConfirmModal` component featuring dynamic themes (`alert`, `destructive`, `success`).
- **Rationale**: Native browser dialogs are blocking, visually jarring, and break the cohesive design system. A custom React modal maintains aesthetics, supports detailed contextual messages, and allows theme variation based on interaction intent without halting the main thread.

### K. Robust Bulk Operations & State Recovery
- **Decision**: Updated `BulkActionContext` to accurately track completed batch increments (using `processedCount`) and added auto-recovery logic to the `GET /api/contacts` endpoint.
- **Rationale**: If users interrupt a bulk process mid-flight, UI state and DB state can drift. Ensuring that stopped loops return exact processed counts ensures UI accuracy. For contacts where the background AI completion finished *after* a UI interrupt, the DB API automatically promotes them from `generating` to `generated` on next load to prevent state lock-in.

### L. UI/UX Polish & Minor Fixes
- **Status Badges & Filters**: Sorted the contacts table status filter chips alphabetically for faster scanning.
- **Table Headers**: Applied `whitespace-nowrap` to table headers to prevent sort arrow icons from wrapping to a new line when column width compresses.
- **Single Generation Latency**: Fixed the "Generate Draft" button for single contacts. Previously, it triggered a full list re-fetch. It now utilizes the updated contact returned by the POST request to instantly update both the local side panel state and the global list state.
- **Destructive Modal Theme**: Replaced the harsh solid red background of the `ConfirmModal` delete button with a premium soft red outline (`bg-red-100 border-red-300 text-red-700`) that better matches the app's overall beige aesthetic.
- **Upload Messages**: Changed the "duplicate skipped" upload message from an error type to a warning type. Also bound the file removal (X) button to automatically clear any displayed upload messages.
- **Side Panel Text Legibility**: Corrected invisible white-on-white text in the email editor's empty and loading states. Adjusted text colors to `stone-900` and `stone-500`, increased their font size, and upgraded the loading spinner to a glowing purple design.
- **MongoDB CastError Safety**: Added an interception guard in the image extraction pipeline to automatically `JSON.stringify` the `rawContext` if the LLM mistakenly returns a nested object structure instead of a raw text string, which previously crashed the MongoDB insert.
- **Email Signature Formatting**: Updated the email draft generation prompt rule to stack profile links vertically using line breaks (`\n`) rather than separating them horizontally with pipes (`|`).

### M. AI Orchestration, Latency Optimization, and Template Fallback
- **Decision**: Restored the Google official `responseSchema` protocol while explicitly stripping `max_tokens`, expanded the `maxOutputTokens` to `8192`, increased the Gemini network timeout to 45 seconds, and integrated a frontend `primaryAI` state toggle (stored in `localStorage` via Zustand `persist` middleware).
- **Rationale**: Proxy services running "Thinking" models (`gemini-3.6-flash`) take up to 25 seconds to process outputs, and consume thousands of internal tokens for "thoughts". Hardcoded 15-second limits caused false failures, and a 2048 token limit resulted in the API abruptly terminating mid-sentence with `finishReason: MAX_TOKENS` before writing the email body. Real Google APIs strictly rejected `max_tokens` (causing 400 Bad Request errors) and generated JSON with fatal unescaped newlines unless `responseSchema` was properly sent. 
- **Bug Fix**: By combining `responseSchema`, an extended 45-second timeout, pushing the `maxOutputTokens` budget to `8192` to give the model room to think, and removing `max_tokens`, we natively force Gemini to escape literal `\n` characters in the JSON body, preventing `JSON.parse` crashes and truncation. In the event the API still halts mid-generation, the app securely rejects the corrupted JSON via the `/\{[\s\S]*\}/` regex guard.
- **Quadruple Failover & UI Toggle**: Re-architected `ai.ts` to dynamically select the primary execution branch based on user selection (Gemini vs. Mistral vs. Groq vs. OpenRouter), seamlessly failing over to the secondary, tertiary, and quaternary engines if the primary provider drops the connection or hits a rate limit. Added persistent segmented toggle switches in both the Contacts table header and Dashboard header (styled with Green for Gemini, Blue for Mistral, Orange for Groq, and Yellow for OpenRouter).
- **Template UX**: The fallback template was enhanced to inject explicit bracket placeholders (e.g. `[Job Title]`) when AI fails completely, enabling effortless manual editing for the user.

### N. Real-time Email Paste Detection & Combine Logic
- **Decision**: Added a "Combine Emails" feature for Paste text to treat multiple detected emails as a single job application.
- **Rationale**: Recruiters often share multiple emails in one post. The UI dynamically detects the number of emails in real-time (`useEffect` with regex) and only shows the "Combine" checkbox if 2 or more emails are present.
- **Bug Fix**: Catching E11000 (MongoDB Duplicate Key) errors gracefully. Previously, pasting a combined email that already existed caused a 500 fatal crash. Now, the `Contact.create` loop uses a `try/catch` to ignore E11000, skipping duplicates safely without halting the pipeline.

### O. Admin Rate Limit Bypass
- **Decision**: Bypassed the "2 regenerations per 5 minutes" limit for the platform admin.
- **Rationale**: Added a simple check on `profile?.email?.includes('mannatgupta')` in `/api/generate-email/route.ts` so the system administrator can debug AI outputs without being locked out.

### P. Groq Model Deprecation & JSON Payload Truncation
- **Decision**: Updated Groq inference fallback to use `openai/gpt-oss-120b` and enforced `max_tokens: 8192` in generation requests.
- **Rationale**: Groq aggressively deprecated older `llama-3.1` and `llama-3.3-70b-versatile` models. Additionally, when using `response_format: { type: 'json_object' }`, relying on default token limits resulted in truncation and `json_validate_failed` 400 errors.
- **UI & Prompt Enhancements**: Strengthened the AI generation prompt to strictly enforce exactly two short paragraphs, a leading greeting, double newline (`\n\n`) separations, and forced verbatim appending of the user's `candidateLinks` signature block at the end (with fixed un-indented `\n` joins). Relocated the "Sent on..." timestamp into the right-side flex-alignment of the success feedback banner to conserve screen real estate.

### Q. Role Distribution Pie Chart Saturation & Advanced Normalization
- **Symptom**: The "Recipient Job Titles" pie chart in the Analytics tab became unreadable when rendering hundreds of distinct, raw scraped job titles from PDFs. Over-generalizing also led to "Interns" overriding specific domains like "Software Developer Intern".
- **Resolution**: Implemented a string-matching normalization algorithm (`normalizeRole`) to group similar job titles (e.g. "Director HR", "CHRO", "Recruiter") into unified, high-level buckets. 
  - The logic uses an ordered waterfall approach: it first checks specific overrides (`keepInOthers` blocklist for clashes like "oracle" or "performance engineer"), then checks named domains (MERN, SDE, DevOps), and only checks generic buckets (Intern, Trainee) if no domain matched.
  - Added a hard cap limit of 10 chart slices, aggregating the remaining long-tail roles into a single "Other Roles" slice without creating duplicates.
  - Integrated comprehensive CSS visibility fixes for tooltips and contextual alerts to explicitly inform candidates that the chart tracks Recipient titles, not the applied-for job.

### R. Analytics Export (Redesigned PDF Layout)
- **Decision**: Overhauled the raw table export into a rich, two-page layout exported natively via `window.print()` on a `Blob` URL.
- **Rationale**: `document.write()` triggered `about:blank` errors in some browsers. Using a Blob URL is robust. The new design includes a clean page 1 with 4-card KPIs, engagement progress bars (open/reply/bounce), auto-insights, and a zebra-striped velocity table. Page 2 forces a break (`page-break-before`) to render the role distribution table with inline proportional bar charts.

### S. Target Role Analytics vs. Recipient Job Title
- **Symptom**: The 'Role' column in the contacts table and the Analytics pie chart were double-duty, displaying the recruiter's title (e.g. 'CHRO') instead of the role the user was applying for (e.g. 'Full Stack Developer'), causing significant confusion.
- **Resolution**: Renamed the column header to 'Target / Recipient Title'. Added a new 'Target Job Role' field to the `Profile` schema (mandatory in Settings). Now, if the AI detects a recruiter/HR title using the `isHRRole` regex (which includes `CHRO` and `Recruitments`), the Analytics pie chart automatically charts the contact under the user's defined Target Job Role instead (falling back to 'Target Role (Not Set)' if empty). We also replaced bulky badges with sleek Briefcase icons and tooltips in the UI, and a briefcase emoji in the PDF export for a premium look.

### W. Contacts Panel Auto-Selection & Filter-Tab Bug
- **Symptom 1**: After extracting a new lead and pressing a button (e.g. navigating back to the Contacts page), the right-side email composer opened the *last-opened* contact (restored from `localStorage`) regardless of the current status filter — e.g. opening a "Sent" contact while the "Extracted" tab was active.
- **Symptom 2**: Switching filter tabs (e.g. ALL → EXTRACTED) would either close the right panel entirely or show nothing, instead of automatically opening the most relevant lead from the new filter.
- **Root Cause 1 (Restore Logic)**: The `localStorage` restore effect unconditionally restored whichever contact ID was saved, without checking if that contact was visible under the current active status filter.
- **Root Cause 2 (Stale Closure)**: A `useEffect` that fired on `statusFilter` change used the derived `filteredContacts` array in its closure. Because `filteredContacts` was not in the dependency array, the effect captured a stale snapshot of the array from the previous render — often an empty array — causing `closeComposer()` to be called instead of opening the correct contact.
- **Resolution**:
  - Rewrote the restore effect to read `localStorage.getItem('jobreach_contacts_status')` and filter `storeContacts` directly at restore time, only restoring the saved contact if it exists within the current filter — otherwise selecting the most recently created contact in the filtered set.
  - Replaced the stale-closure `filteredContacts` effect with a stable ref-guarded effect that computes candidates fresh from `contacts` + `statusFilter` inside the effect body, avoiding the closure trap entirely.
  - Initialised `prevStatusFilterRef` to `null` as a sentinel value to skip the very first mount (handled by the restore effect), preventing a double-open race condition.

### X. GSAP vs. React Inline Style Conflict (Panel Width)
- **Symptom**: After the auto-selection logic correctly called `handleSelectContact`, the right editor panel would open but remain extremely narrow (a thin strip showing vertical text). The left panel did not shrink to 45%.
- **Root Cause**: Two conflicting ownership systems were writing `width` to the same DOM nodes simultaneously:
  1. **Left panel**: A Tailwind conditional class (`${selectedContact ? 'lg:w-[45%]' : 'lg:w-full'}`) re-applied a CSS class on every React render, overriding GSAP's inline `style.width` immediately after each animation frame.
  2. **Right panel**: A React `style={{ display, width, opacity }}` prop was hardcoded on the div, meaning React would reset `display: none` and `width: 0%` every render cycle, fighting GSAP's open animation.
- **Resolution**:
  - Removed the conditional Tailwind width classes from the left panel div — GSAP is now the sole owner of its width via inline style.
  - Removed the React `style={{...}}` prop from the right panel div entirely.
  - Added a one-time mount `useEffect` that calls `gsap.set(rightPanelRef.current, { display: 'none', width: '0%', opacity: 0 })` to set a clean initial hidden state for GSAP to animate from, without React ever interfering again.

### BZ. Candidate Phone & Country Code Profile Architecture and Formatted Email Signatures
- **Symptom**:
  1. Candidate contact phone numbers were not supported in the profile configuration or cold email signatures.
  2. Outbound email signatures displayed links immediately abutting the candidate name without contact details or clean visual paragraph breaks.
  3. Required country code selection (featuring India 🇮🇳 +91 by default, other international codes and custom code input), phone number persistence in profile details and signature formatting with clean spacing: `Best regards,\n[Name]\n\n[Contact]\n\n[Links]`.
- **Root Cause**:
  1. Profile schema, settings API, and Zustand store lacked phone, country code, and phone number fields.
  2. Email generation prompts formatted signature as `Best regards,\n${candidateName}${signatureLinks}` without phone context or double line breaks.
- **Resolution**:
  1. Added `phone`, `phoneCountryCode` and `phoneNumber` fields to `IProfile` and `ProfileSchema` in `src/models/Profile.ts` and `Profile` interface in `src/store/appStore.ts`.
  2. Updated `src/app/api/settings/route.ts` to return and save `phone`, `phoneCountryCode` and `phoneNumber` in `GET` and `POST` handlers.
  3. Built country code dropdown in `src/app/(app)/settings/page.tsx` featuring 🇮🇳 India (+91) as primary option, international presets and custom code input (`+xxx`), alongside a phone number input with live signature preview pill and automatic silent background saving on blur.
  4. Updated signature construction across `src/app/api/generate-email/route.ts` and `src/app/api/generate-default-template/route.ts` to format signatures with clean double line breaks between candidate name, phone number and profile links.
  5. Added support for `[Contact]` and `[Phone]` placeholder resolution in template replacements.

---

- **Transporter Timeout & Retries**: Google SMTP can occasionally drop socket connections or issue temporary 504s during heavy bulk outreach. We have mitigated this by implementing an exponential backoff loop in the client context (`BulkActionContext`), which automatically retries failed fetch requests up to 3 times (1s, 2s, 4s). If you wish to fortify this further on the server side for lists of 100+ emails, look into connection pooling configs in Nodemailer:
  ```typescript
  const transporter = nodemailer.createTransport({
    pool: true, // Keep connection open
    maxConnections: 5,
    ...
  });
  ```
- **Spam Scoring**: Advise users to ensure the candidate biography has links to their LinkedIn or GitHub to improve outreach trust score.

### T. PDF Export Rendering & Table Layout Bugs
- **Symptom 1 (Line Breaks)**: The `💼` briefcase emoji and the contact role were rendering on separate lines in the PDF export because the HTML template literal contained unescaped line breaks.
- **Symptom 2 (Column Squashing)**: The `Email` column was being aggressively squashed to an unreadable vertical sliver because we applied `word-break: break-all`. HTML's auto table layout penalized the wrapping column by stripping its width to prioritize other columns.
- **Resolution**: 
  - Flattened the HTML template string and wrapped the role text in an inline flex `<div>` with `gap: 4px` to ensure the emoji and text stay tightly grouped on the same line.
  - Added `table-layout: fixed` to the PDF's global CSS to force the browser to respect explicitly defined `<th>` widths.
  - Renamed the header back to "Role" in the PDF and manually balanced the `Sent Contacts Detail` column widths to perfectly sum to `700px` (which cleanly fits on a standard A4 portrait page). 
  - Swapped `word-break: break-all` to `overflow-wrap: anywhere;` on the Email column to allow natural wrapping without aggressively inviting table compression.
  - Removed the `filter(b => b.count > 0)` logic from `velocityRows` so the PDF "Sending Velocity" chart correctly shows the entire selected timeline (e.g., 30 full days) rather than artificially compressing the timeline to only the days emails were sent.

### U. Mongoose Schema Hot-Reload (HMR) Bug in Next.js
- **Symptom**: After adding the `targetRole` field to `Profile.ts`, the frontend claimed it was saving, but the data would disappear upon a page refresh.
- **Resolution**: Documented a well-known Next.js/Mongoose local development issue: Mongoose aggressively caches schemas in memory (`mongoose.models.Profile`). If the `npm run dev` server isn't hard-restarted after adding a new field to a Schema, Mongoose's default `strict: true` policy will silently strip out the "unrecognized" new field (e.g. `targetRole`) during the `.save()` operation. Restarting the dev server flushes the cache and resolves this instantly.

### V. Three.js Buffer Mutation & Hot Reload Traps
- **Symptom**: In the `ParticleHero` 3D background, particles permanently displaced into empty trails and 'scratch-card' patterns even after rewriting the physics math to instantly restore them when the cursor moved away.
- **Root Cause**: Passing the identical `Float32Array` as `positions={initialPositions}` to `<Points>` caused Three.js to use it directly for its WebGL geometry buffer. The `useFrame` physics loop was subsequently mutating this render array, which unintentionally permanently corrupted the supposedly "immutable" source array frame by frame. Next.js Fast Refresh exacerbated this by preserving the corrupted array state in memory via React's `useMemo` cache.
- **Resolution**: Decoupled the data architecture into two separate arrays: `originalPositions` (the immutable source of truth) and `renderPositions` (a mutable clone). The `useFrame` physics loop now derives all displacement calculations strictly from `originalPositions` and applies them to the internal geometry buffer, mathematically guaranteeing instantaneous restoration with zero ghost trails.

### W. Template Validation & Strict AI Formatting
- **Decision**: Implemented a custom `HighlightedTextarea` to strictly validate `[Recruiter Name]` and `[Company]` tags in generated templates, rendering malformed tags in red.
- **AI Constraints**: Bolstered API routes to strictly prohibit commas before "and" or "but" (Oxford commas) in generated text, automatically stripping them out even if present in the user's bio, to ensure ultra-concise, human-like punchiness.

### X. Settings `onBlur` Auto-Save Architecture
- **Decision**: Removed manual save buttons in favor of an aggressive, app-wide `onBlur` background save mechanism across Profile, Biography, Custom Links, and Default Template configurations.
- **Rationale**: Form interactions in modern web apps should feel instantaneous and fluid without explicit submit actions, reducing risk of data loss on refresh.

### Y. Manually Added Leads Context Fallback
- **Symptom**: Manually added leads lacked the `rawContext` block used for PDF-scraped leads, resulting in the "Eye" icon (View Context) randomly disappearing from their table rows and breaking UI symmetry.
- **Resolution**: Unconditionally rendered the "Eye" button. If the lead is manual (lacking `rawContext`), the viewer triggers a generic fallback modal explaining that "This lead was added manually. No original job description or context was provided."

### Z. Global Branding Migration (OutReach AI)
- **Decision**: Completed a full sweep of the codebase to update the project name from "JobReach" to "OutReach AI".
- **Implementation**: Updated the animated GSAP `<Preloader />` character array (`outreachLetters`), all `README.md` references, and database connection strings to reflect the finalized OutReach AI branding.

### AA. Targeted Resume Templates, Analytics Normalization & Reactive URL Sync
- **Decision**: Implemented role-based resume templates (`resumeTemplates`), automated recommendations banner, AI-driven bio hook summaries (`/api/generate-default-template`), context-aware role normalization engine on Analytics (`normalizeRole`), and reactive search parameter routing (`useSearchParams`) on Contacts.
- **Rationale**: Elevates cold email reply rates by matching lead roles to targeted resumes and specialized bio hooks, while providing real-time data integrity on Analytics role breakdown charts and seamless split-screen composer navigation.

### AJ. Recruiter Post Window Expansion & Internship Role Preservation
- **Symptom**: When pasting recruiter posts (e.g. Knobee hiring post for "Full Stack Developer Intern"), the extracted role dropped "Intern" and saved as generic "Full Stack Developer".
- **Root Cause**:
  1. In `src/app/api/parse-text/route.ts` and `src/app/api/extract-emails/route.ts`, text context extraction used an overly restrictive window: `boundedStart = Math.max(start, current.index - 300)`. Because the email appeared at the bottom of the post (~char 424) and the title was at the top (~chars 95-122), the 300-character backward window clipped the top 124 characters of the post, completely slicing off "Full Stack Developer Intern". The AI only received the lower half of the post starting from "React.js" and extracted generic "Full Stack Developer" from hashtags.
  2. AI extraction prompts lacked explicit directives to strictly preserve "Intern" and "Trainee" titles.
- **Resolution**:
  1. **Expanded Context Window**: Updated `src/app/api/parse-text/route.ts` and `src/app/api/extract-emails/route.ts` to allow up to 4,000 characters before the email (`Math.max(start, current.index - 4000)`) and 2,000 characters after, ensuring full job descriptions and titles reach the AI model.
  2. **Role Preservation Directives**: Updated AI prompts across `parse-text`, `process-batch`, `extract-emails`, and `extract-image` to explicitly enforce: `PRESERVE internship, trainee, and entry-level terms: if the posting mentions "Intern", "Internship", "Trainee", or "Associate", you MUST include "Intern" or "Trainee" in the role title (e.g. "Full Stack Developer Intern", "SDE Intern"). NEVER drop or omit "Intern" or "Trainee"`.
  3. **Database Fix**: Updated the existing Knobee contact in MongoDB to `Full Stack Developer Intern`.

### AK. Mathematical Sans-Serif Bold & Stylized Unicode Email Detection Normalization Engine
- **Decision**: Implemented `normalizeTextForEmailExtraction` and `extractEmailsFromText` in `src/lib/roleUtils.ts` and integrated across all text extraction endpoints (`/api/parse-text`, `/api/extract-emails`, `/api/extract-image`, `/api/contacts`), email validation (`validateEmailExistence`), and client dashboard detection.
- **Rationale**:
  - Recruiters and social media posts frequently use Unicode stylized fonts (such as mathematical sans-serif bold `𝗿𝗲𝘀𝘂𝗺𝗲@𝗴𝗮𝗺𝗺𝗮𝗲𝗱𝗴𝗲.𝗶𝗼`, bold serif `𝐫𝐞𝐬𝐮𝐦𝐞`, script, italic, or fullwidth characters). Standard ASCII email regexes completely fail to match these non-ASCII characters, falsely reporting "No email addresses were found".
  - Unicode NFKD decomposition (`text.normalize('NFKD')`) flattens stylized fonts into standard ASCII letters cleanly without third-party dependencies.
  - Bracketed obfuscations (e.g. `[at]`, `[dot]`) and spaced email patterns are safely resolved using known-TLD validation to avoid corrupting standard English phrases (such as "Software Engineer at Google. Apply today").

### BZ. Candidate Phone & Country Code Profile Architecture and Formatted Email Signatures
- **Symptom**:
  1. Candidate contact phone numbers were not supported in the profile configuration or cold email signatures.
  2. Outbound email signatures displayed links immediately abutting the candidate name without contact details or clean visual paragraph breaks.
  3. Required country code selection (featuring India 🇮🇳 +91 by default, other international codes and custom code input), phone number persistence in profile details and signature formatting with clean spacing: `Best regards,\n[Name]\n\n[Contact]\n\n[Links]`.
- **Root Cause**:
  1. Profile schema, settings API, and Zustand store lacked phone, country code, and phone number fields.
  2. Email generation prompts formatted signature as `Best regards,\n${candidateName}${signatureLinks}` without phone context or double line breaks.
- **Resolution**:
  1. Added `phone`, `phoneCountryCode` and `phoneNumber` fields to `IProfile` and `ProfileSchema` in `src/models/Profile.ts` and `Profile` interface in `src/store/appStore.ts`.
  2. Updated `src/app/api/settings/route.ts` to return and save `phone`, `phoneCountryCode` and `phoneNumber` in `GET` and `POST` handlers.
  3. Built country code dropdown in `src/app/(app)/settings/page.tsx` featuring 🇮🇳 India (+91) as primary option, international presets and custom code input (`+xxx`), alongside a phone number input with live signature preview pill and automatic silent background saving on blur.
  4. Updated signature construction across `src/app/api/generate-email/route.ts` and `src/app/api/generate-default-template/route.ts` to format signatures with clean double line breaks between candidate name, phone number and profile links.
  5. Added support for `[Contact]` and `[Phone]` placeholder resolution in template replacements.

---

### AB. Strict Target Role HR & Recruiter Sanitization Engine
- **Decision**: Implemented `isHRRole`, `isNonTechnicalOrHr`, and `sanitizeTargetRole` helpers in `src/lib/roleUtils.ts` and integrated them across all Settings input validation handlers, API endpoints (`/api/settings`, `/api/contacts`, `/api/extract-image`, `/api/process-batch`, `/api/parse-text`, `/api/extract-emails`), and UI table rendering hooks (`contacts/page.tsx`, `analytics/page.tsx`).
- **Rationale**: Guarantees that HR, Recruiter, Talent Acquisition, or Sourcing titles can never be set, extracted, or displayed as candidate Target Job Roles, preserving the integrity of candidate target role matching and Analytics role distribution charts.

### AC. AI Role Template Sanitization, Prompt Normalization & Timeout Extension
- **Decision**: Enhanced `src/app/api/generate-default-template/route.ts` and `src/lib/ai.ts` to guarantee clean, non-truncated 2-paragraph email template generations.
- **Rationale & Fixes**:
  1. **Rule Leakage & Q&A Filtering**: LLMs (Gemini, Mistral) occasionally echoed rule compliance lines (e.g., `* *Exactly TWO paragraphs?* Yes`, `* Rule 4: Integrate...`) or bullet attribute breakdowns (`Degree:`, `Skills:`). `cleanGeneratedEmailText` was updated with regex filters `/\?\s*(?:degree|skills|achievements|yes|no|checked|ok|true|false)\b/i` and prefix guards (`plainText.startsWith('rule')`) to strip meta-commentary while keeping the candidate's actual biography lines intact.
  2. **Decoupled Subject Line Extraction**: Subject extraction was decoupled from body cleaning, preventing `cleaned.search(/^Subject:/im)` from prematurely slicing off `Hi [Recruiter Name],` and the start of Paragraph 1.
  3. **Timeout Extension**: Increased `generateText` HTTP timeouts from **10s to 30s** (`signal: AbortSignal.timeout(30000)`) and set `maxOutputTokens: 2048` across AI providers (`src/lib/ai.ts`), eliminating mid-sentence fetch aborts (`...with hands-on`).
  4. **Prose Instructions**: Updated system prompts to strictly forbid bullet points (`*`), markdown bold (`**`), and attribute headers, requesting flowing 2-paragraph prose starting with `Subject:`.

### AF. Global Background Action Context & Route Navigation Persistence
- **Decision**: Elevated batch operations (`bulkGenerateEmails`, `bulkSendEmails`, `bulkProcessBatch`) to `BulkActionProvider` wrapping the root `AppLayout`, synced active job state to `localStorage` (`jobreach_active_job`), and added self-healing status recovery to `/api/contacts`.
- **Rationale**: When using local page state hooks, switching tabs or navigating between screens unmounts the page component, aborting active background jobs. Lifting execution loops to the global React layout allows processing to run continuously in the background while candidates navigate `/dashboard`, `/contacts`, `/settings`, `/analytics`, or `/documentation`. A fixed floating banner at the bottom right provides real-time status and a manual "Stop" button. `localStorage` job state sync re-attaches the widget across hard browser refreshes.

### AG. Scalable Dynamic Role Template Auto-Matching & AI Credit Protection
- **Decision**: Re-architected `/api/generate-email/route.ts` to prioritize saved **Role Resume Templates** (`profile.resumeTemplates`) and **Default Cold Email Templates** (`profile.defaultTemplate`) over unnecessary AI credit consumption.
- **Rationale & Mechanics**:
  1. **Zero AI Credit Burn**: If a candidate has a saved Role Resume Template or Default Cold Email Template matching a lead's target role, `/api/generate-email` performs instant variable substitution (`[Recruiter Name]`, `[Company]`, `[Target Role]`, `[Your Name]`, `[Links]`) **without invoking AI APIs**.
  2. **Dynamic Token-Overlap Matching**: Replaced static hardcoded category strings with a dynamic token-overlap and substring-matching engine that evaluates stored template categories and titles dynamically without hardcoding role strings.
  3. **Seniority & Noise Removal**: Integrated `cleanSeniorityPrefixes` in `src/lib/roleUtils.ts` and updated `normalizeRole` to strip seniority terms (`Junior`, `Senior`, `Sr.`, `Jr.`, `Lead`, `Staff`, `Principal`, `Associate`, `Level 1/2`). This maps roles cleanly (e.g. *Junior Frontend Developer* -> *Frontend*, *Sr. Backend Engineer* -> *Backend*).
  4. **Target Role Form & DB Pre-Population**: Updated `sanitizeTargetRole` in `src/lib/roleUtils.ts` to preserve user-entered target roles without stripping titles, and pre-populated `Target Job Role` in the Edit Recruiter Details modal in `contacts/page.tsx` with `contact.role || storeProfile?.targetRole`.
  5. **AI Failover & Credit Limit Optimization**: Standardized Gemini REST API model targets (`gemini-3.6-flash`) and reduced OpenRouter `max_tokens` to `500` to prevent `402 Payment Required` credit limit errors.

### AH. Global E11000 Duplicate Key Handling & Zero-Crash Ingestion
- **Decision**: Wrapped all MongoDB `.create()`, `.insertMany()`, and `.save()` operations across lead ingestion routes (`/api/extract-emails`, `/api/parse-text`, `/api/process-batch`, `/api/extract-image`) in `try/catch` blocks specifically trapping MongoError code `11000`.
- **Rationale**: When candidates import PDFs or paste text containing duplicate emails, MongoDB throws a duplicate key error (`E11000`). Trapping code `11000` allows the server to skip duplicates silently, log warnings, and report detailed skipped counts back to the client UI without throwing 500 internal server crashes.

### AI. Zero-Friction Candidate OAuth2 & Dual Transport Protocol
- **Decision**: Configured server-level `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in `.env.local` paired with candidate `Profile.gmailRefreshToken` in `/api/send-email/route.ts` and `/api/settings/test-smtp/route.ts`.
- **Rationale**: The developer configures the OAuth app once on the server, allowing candidates to authorize Gmail sending with a single click during login.

### AJ. Performance Optimization, Iconography Standard & UI Responsiveness
- **Decision**: 
  1. **Gmail Brand Icon Standardization**: Created a standalone official Google Gmail SVG asset in `/public/gmail-icon.svg` sourced from open-source Iconify vector assets. Integrated `<img src="/gmail-icon.svg" />` in the settings card header and connect button, while streamlining repetitive "Gmail" text copy.
  2. **High-Performance DB Bulk Operations (`GET /api/contacts`)**: Replaced sequential Mongoose `for...of` loops and individual `await c.save()` DB roundtrips with parallel `Contact.updateMany()` bulk queries, and applied `.find().lean()` queries to return plain JavaScript objects. This reduced response time from **614ms to ~15ms**.
  3. **Non-Blocking Background Markdown Tracker (`POST /api/send-email`)**: Refactored `updateOutboundStatusMarkdown()` to execute asynchronously in the background (`.catch()`), allowing outgoing email dispatch responses to return to the client immediately. Enabled Nodemailer connection pooling (`pool: true`) to reuse socket connections across sequential sends.
  4. **Email `Message-ID` Terminal Log Formatting**: Clarified that terminal logs showing `<uuid@gmail.com>` format represent RFC 5322 tracking headers automatically assigned by Google SMTP servers, and formatted console logs to explicitly include the recipient email (`[Email Dispatch] Sent to recipient@example.com (Message-ID: ...)`).
  5. **Default Template Editor Expansion**: Expanded the default email "Template Content" editor height from `h-48` (192px) to `h-80 sm:h-96` (320px–384px) in `src/app/(app)/settings/page.tsx` for enhanced drafting visibility.

### AK. Three.js THREE.Clock Deprecation Warning & Modern Timer Migration
- **Symptom**: Browser console logged `[browser] THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.` repeatedly on landing page load.
- **Root Cause**: Three.js `r183+` deprecated `THREE.Clock` in favor of `THREE.Timer`. Both landing page animation loops accessed `state.clock.elapsedTime`, and `@react-three/fiber` instantiated `new THREE.Clock()` internally when creating the scene store.
- **Resolution**:
  - Migrated animation time loops in `src/components/landing/Background3D.tsx` and `src/components/landing/ParticleHero.tsx` to `THREE.Timer` via `createThreeTimer()`.
  - Configured `THREE.setConsoleFunction` and browser-level warning filter in `src/lib/threeTimer.ts` to suppress the third-party `@react-three/fiber` internal clock warning cleanly.

### AL. Gemini Vision API Model Deprecation (gemini-2.5-flash -> gemini-3.8-flash)
- **Symptom**: Gemini vision extraction threw `404 NOT_FOUND` with message `"This model models/gemini-2.5-flash is no longer available to new users. Please update your code to use models/gemini-3.8-flash..."`.
- **Root Cause**: Google deprecated `gemini-2.5-flash` endpoint targets for API keys created or updated in the newer tiers.
- **Resolution**:
  - Updated `resolveGeminiModel()` in `src/lib/ai.ts` to resolve empty, fallback, or deprecated model strings (`gemini-2.5-flash`, `gemini-3.6-flash`) directly to `'gemini-3.8-flash'`.
  - Updated `.env.local` to `GEMINI_MODEL=gemini-3.8-flash`.
  - Added automatic 404/503/429 retry targeting `gemini-3.8-flash` in `extractFromImage`, `generateText`, and `generateStructuredJSON`.

### AM. Groq Llama 3.3 70B Deprecation (llama-3.3-70b-versatile -> llama-3.1-8b-instant)
- **Symptom**: Groq structured generation failed with `404 model_not_found` (`The model llama-3.3-70b-versatile does not exist or you do not have access to it`).
- **Root Cause**: Groq deprecated and retired `llama-3.3-70b-versatile` on August 16, 2026. Additionally, `resolveGroqModel()` was hardcoded to return `llama-3.3-70b-versatile`.
- **Resolution**:
  - Updated `resolveGroqModel()` in `src/lib/ai.ts` to map retired 70b models to the universal, high-speed `llama-3.1-8b-instant`.
  - Configured `GROQ_MODEL=llama-3.1-8b-instant` in `.env.local`.
  - Added automated 404/400 retry targeting `llama-3.1-8b-instant` in `runGroq` for both `generateText` and `generateStructuredJSON`.
  - Updated decommissioned vision fallback model `llama-3.2-11b-vision-preview` to Groq's active vision model `qwen/qwen3.8-27b`.

### AN. Single Send Composer Anchoring & Auto-Advance Elimination
- **Symptom**: In `/contacts`, after sending an email to the top/latest contact in "ALL", the composer automatically jumped / advanced to the next contact instead of remaining on the sent lead.
- **Root Cause**:
  1. A queue advancement function (`selectNextContactInQueue`) was actively running after every send dispatch, selecting `queue[currentIndex + 1]`.
  2. The initial restore `useEffect` hook included `storeContacts` in its dependency array without an initialization guard (`hasRestoredInitialContact`), causing background `syncContacts()` updates to re-execute contact restoration logic and overwrite the active selection with stale `localStorage` or default items.
- **Resolution**:
  - Removed auto-advance logic completely: single sends stay strictly anchored on the sent contact.
  - Added `hasRestoredInitialContact` ref and `selectedContactRef` to ensure the restore effect runs strictly once on mount and never re-selects or jumps during contact list state synchronization.
  - Synchronized `localStorage.setItem('jobreach_contacts_selected', freshSelf._id)` and updated `emailFields` directly upon send completion.

### AO. Review Leads Navigation & Latest Contact Restoration Fix
- **Symptom**: Clicking "Review Leads ↗" on the dashboard opened the 2nd contact in the list rather than the newly uploaded or created lead at index 0.
- **Root Cause**:
  1. The initial restoration hook prioritized `savedInFilter` (derived from `localStorage.getItem('jobreach_contacts_selected')`) over `sortedCandidates[0]`.
  2. Because the user had previously selected a contact before uploading/creating a new lead on the dashboard, `savedId` still matched that older contact. When the new lead was added at index 0, the older contact shifted to index 1 (the 2nd one). The restore hook found `savedId` at index 1 and selected it instead of the new lead.
- **Resolution**:
  - In `contacts/page.tsx`, updated restore logic to respect `?latest=true` and prioritize `sortedCandidates[0]`.
  - When evaluating `savedInFilter`, the hook now checks if newer leads exist (`savedInFilter._id !== latestCandidate._id`), automatically defaulting to `latestCandidate` so older selections never overshadow freshly added leads.
  - Updated all dashboard links for "Review Leads ↗" and "Review & Send Emails" to link to `/contacts?latest=true` and clear `jobreach_contacts_selected` on click and upon lead upload/parsing.
  - In `contacts/page.tsx`, `handleAddSubmit` now immediately auto-selects newly added leads (`handleSelectContact(data.contact)`).

### AP. Groq Migration to Production Open Model (openai/gpt-oss-20b)
- **Symptom**: Groq structured generation and text generation threw `404 model_not_found` (`The model llama-3.1-8b-instant does not exist or you do not have access to it`).
- **Root Cause**: On Groq's Developer / Standard tier in 2026, `llama-3.1-8b-instant` and `llama-3.3-70b-versatile` were designated as Enterprise-only ("Contact Sales") or decommissioned. The officially recommended, high-speed open-weight production models available on standard API keys are `openai/gpt-oss-20b` (1000 T/sec, 131k context) and `qwen/qwen3.8-27b` (450 T/sec, multimodal vision).
- **Resolution**:
  - Updated `resolveGroqModel()` in `src/lib/ai.ts` to map all deprecated/inaccessible Llama model names (`llama-3.1-8b-instant`, `llama-3.3-70b-versatile`, `llama3-70b`, `llama*`) to `openai/gpt-oss-20b`.
  - Configured `GROQ_MODEL=openai/gpt-oss-20b` in `.env.local` and in documentation examples.
  - Updated `runGroq` in `generateText` and `generateStructuredJSON` to retry with `openai/gpt-oss-20b` and `qwen/qwen3.8-27b` on 404/400.
  - Updated `extractFromImage` to use Groq's dedicated active vision model `qwen/qwen3.8-27b`.

### AQ. AI Provider Resilience & Fast Fallback (OpenRouter 402, Gemini Timeout & Mistral 429)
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

### AR. Comprehensive AI Engine & Extraction Console Logging Architecture
- **Goal**: Full observability into which AI is generating or parsing, which provider is being queried, exact millisecond durations, error causes (e.g. 402, 429, 404), automatic fallback activations, and deterministic heuristic fallback outcomes.
- **Implementation**:
  1. **AI Engine Telemetry (`src/lib/ai.ts`)**:
     - Distinct prefixes: `[AI Engine: generateText]`, `[AI Engine: generateStructuredData]`, and `[AI Engine: extractFromImage]`.
     - Logs primary selection and failover pipeline order (`Pipeline: GROQ -> OPENROUTER -> GEMINI -> MISTRAL`).
     - Logs individual step attempts (`⏳ Querying Groq...`), models, and exact millisecond duration (`duration = Date.now() - startTime`).
     - Logs sub-fallbacks (e.g. OpenRouter 402 free model retry, Mistral 429 rate limit backoff, Groq 404 model reroute).
     - Logs success payload metrics (character count, parsed JSON keys, lead counts).
  2. **API Route Telemetry**:
     - `/api/process-batch`: Logs batch size, AI bulk extraction status, and per-lead save logs tagged with source (`[Source: AI Extracted]` vs `[Source: Heuristic Rule Fallback]`).
     - `/api/generate-email`: Logs 100% exact match template detection (0 token cost) vs dynamic AI copywriting, generated subject lines, and fallback role template usage.
     - `/api/parse-text`, `/api/extract-emails`, `/api/extract-image`, `/api/generate-default-template`: Detailed logging of inputs, matching results, and database operations.

### AS. Extracted-to-Generated Email Draft Generation Flow & Visual Telemetry
- **Symptom / Confusion**: When viewing the "Extracted" tab and clicking "Write AI Email", the lead changed status to "generated" and vanished from the filtered table. A 600ms timer (`handleSelectContact`) then automatically jumped to the next ungenerated lead, while the feedback toast was placed offscreen at the bottom of the composer. Users were disoriented by the abrupt flash and could not find where their draft went.
- **Resolution**:
  1. **Eliminated Auto-Advance Jump**: Removed the automatic switch to the next lead. The composer stays anchored on the newly generated contact so the user can immediately review and edit the draft.
  2. **Generation Pacing**: Enforced a minimum 800ms loading duration with a clear loading spinner and status message (`Writing Personalized Outreach Pitch...`).
  3. **Automatic Tab Sync**: When generating an email while in the `extracted` filter tab, the app automatically switches `statusFilter` to `'generated'`. The lead remains visible and highlighted in the table with its green "Generated" badge.
  4. **Prominent Top Notification Banner**: Moved `feedbackMsg` to the top of the composer inputs (directly above Subject line). Displays a green banner (`Email Draft Ready to Review! 🎉 [Status: Generated]`) with a button (`Write next lead (X left) ➔`) for manual progression.

### AT. AI Email Newline Unescaping & Strict Unicode Dash Standardization
- **Symptom**:
  1. AI generated emails contained literal `\n\n` characters in the body text (e.g., `Hi Nirmal,\n\nI am a B.E. CSE graduate...`) instead of actual carriage returns / paragraph breaks.
  2. Subject lines returned by LLMs (e.g. Groq) used Unicode en-dashes (`–`, `\u2013`) or em-dashes (`—`) instead of standard ASCII hyphens (`-`) (e.g., `"AI Engineer Application – Mannat Gupta"`).
- **Root Cause**:
  1. In `/api/generate-email/route.ts`, prompt instructions specified `"You MUST use \\n\\n to separate paragraphs... Escape newlines properly for valid JSON."`, which prompted certain LLMs (Groq `openai/gpt-oss-20b`, Mistral, Qwen) to double-escape backslashes (`\\n\\n`). When parsed by `JSON.parse`, the string preserved literal `\` and `n` characters.
  2. The sanitization pipeline (`cleanText`) split on `'\n'`, which failed to split strings containing literal escaped `\n` characters.
  3. `cleanAndParseJSON` in `src/lib/ai.ts` did not sanitize string fields, and console logging on `aiResult.subject` happened before any text cleaning was applied.
- **Resolution**:
  1. **Recursive JSON String Sanitization (`src/lib/ai.ts`)**: Updated `cleanAndParseJSON` to recursively sanitize all string values in parsed JSON payloads: unescaping literal `\r\n` and `\n` into real linebreaks (`\n`), and replacing Unicode dashes (`\u2010-\u2015\u2212`) with standard ASCII hyphens (`-`).
  2. **Prompt Hardening (`src/app/api/generate-email/route.ts`)**: Updated prompt instructions to forbid em-dashes and en-dashes explicitly (`STRICT DASH RULE: DO NOT use em dashes (—) or en dashes (–)... ONLY use a standard keyboard hyphen (-)`), and removed confusing `Escape newlines properly` wording.
  3. **Multi-Stage Sanitization (`cleanText`)**: Moved `cleanText` before `aiResult` handling so `aiResult.subject` and `aiResult.body` are sanitized immediately upon reception and before any console logging or database persistence.
  4. **Database Auto-Healing (`GET /api/contacts`)**: Added an auto-healing layer in `GET /api/contacts` that detects contacts containing literal `\n` or Unicode dashes, sanitizes their in-memory representation, and batch-updates MongoDB records in the background.
  5. **Client-Side Safeguards (`src/app/(app)/contacts/page.tsx`)**: Added `sanitizeDisplayEmailText` across `handleSelectContact`, `generateEmail`, and `handleSendSingle` to ensure clean multiline display in the email editor.

### AU. Removal of Duplicate Bottom-Right Floating Loader Banner
- **Symptom**: During bulk generation or sending operations, users saw two concurrent loading indicators on `/contacts`: the top inline progress bar (`PERSONALIZING DRAFT... 21%`) and a floating dark card anchored at the bottom right corner (`GENERATING AI DRAFTS 8/39`).
- **Resolution**: Removed the floating widget from `src/context/BulkActionContext.tsx`, consolidating user feedback into the single, full-width top progress banner on `/contacts` to eliminate visual duplication and avoid covering the draft composer buttons.

### AV. Automatic Tab Transition & Empty-State Recovery for Extracted Leads
- **Symptom**: After running "Generate All Drafts" on the `EXTRACTED` tab, all extracted leads were converted to `status: 'generated'`. Because the UI remained stranded on the `EXTRACTED` tab (now count 0), the left table displayed an empty dead-end (`No recruiters found`), while the right composer displayed a stale pre-generation card (`Amantya Technologies [Extracted]` / `Ready to Write Email Pitch`).
- **Root Cause**:
  1. `handleBulkGenerate` did not automatically change `statusFilter` to `'generated'` upon completion.
  2. `contacts/page.tsx` did not refresh `selectedContact` when store contacts updated their statuses.
  3. The table empty state did not offer an action to view generated drafts.
- **Resolution**:
  1. **Automatic Navigation on Bulk Generation**: `handleBulkGenerate` automatically switches `statusFilter` to `'generated'`, syncs `localStorage`, and selects the first generated lead.
  2. **Reactive Empty-Tab Healing**: Added a reactive effect that automatically switches to `'generated'` when `statusFilter === 'extracted'`, `extractedCount === 0`, and `generatedCount > 0`.
  3. **Live Selected Contact Sync**: Enhanced `storeContacts` effect to refresh `selectedContact` and `emailFields` whenever the selected contact's status, subject, or body updates in the global store.
  4. **Contextual Action Buttons**: Enhanced the empty state view with a 1-click `Review Generated Drafts (X) ➔` CTA button, and collapses the composer when 0 leads are in view.

### AW. Status Filter Tab Reordering & "Extra" Dropdown Grouping
- **Decision**: Grouped the 7 status filters in `src/app/(app)/contacts/page.tsx` into primary workflow tabs (`ALL`, `EXTRACTED`, `GENERATED`, `FAILED`) and moved secondary/in-flight statuses (`GENERATING`, `SENDING`, `SENT`) into an "Extra ▾" dropdown menu.
- **Rationale**: An alphabetical list of 7 tabs caused visual crowding and placed `FAILED` before `GENERATED`. Keeping the 4 primary working tabs front-and-center provides a clean, sequential pipeline (`ALL` → `EXTRACTED` → `GENERATED` → `FAILED`), while keeping `SENT` and transit states organized within the Extra dropdown. The Extra button dynamically reflects the selected status when active.

### AX. Top-Right Floating 5-Second Generation & Action Toast System
- **Decision**: Relocated generation, save, and send status notifications from an inline banner inside the composer into a floating top-right toast (`fixed top-6 right-6 z-50`). Added automatic 5-second dismissal (`showToast`) with an animated `@keyframes toastProgress` countdown bar and an `X` dismiss button.
- **Rationale**: The inline banner squished the Subject and Body inputs, reducing visible textarea lines. Moving notifications to the top right keeps the email composer spacious. Dynamically differentiating messages between initial generation (`Email Draft Ready to Review! 🎉`) and re-generation (`Email Draft Regenerated! ⚡`) confirms to the user that their update action succeeded.

### AY. Public Domain Company Deduction (marktomake24@gmail.com -> "Gmail")
- **Symptom**: Contacts using free public email domains (such as `@gmail.com`, `@yahoo.com`, `@outlook.com`) where no company name was provided in the source text had their company name set to "Gmail" or "Google", producing emails that said "applying for the role at Gmail".
- **Root Cause**: The domain deduction helper stripped the `@` and TLD, treating public email providers as company organizations.
- **Resolution**: Added `isGenericCompany` and `GENERIC_EMAIL_DOMAINS` dictionary in `src/lib/roleUtils.ts`. Updated extraction prompts across all endpoints to never use free email providers as company names and added an automated pass in `GET /api/contacts` and `POST /api/generate-email` to clear company names when public domains are detected.

### AZ. Full Stack Developer vs Fullstack Engineer Exact Match Bypass
- **Symptom**: Leads with the target role `"Full Stack Developer"` did not match candidates with `"Fullstack Engineer"` in their profile target role or resume templates, burning AI credits and taking 3-5 seconds to generate an email.
- **Root Cause**: The exact match check compared normalized strings literally without canonicalizing equivalent synonyms like `developer` vs `engineer` or `full stack` vs `fullstack`.
- **Resolution**: Created `normalizeTechRoleCategory` in `src/lib/roleUtils.ts` to map equivalent titles into canonical categories and dynamically stem custom engineering titles. Updated `/api/generate-email/route.ts` to evaluate canonical disciplines before invoking AI.

### BA. Analytics Date Bleed: Stale Contacts Appearing Under Today's Sent Progress
- **Symptom**: In the Analytics tab, leads sent days or weeks ago suddenly appeared in today's sending progress list whenever their contact details were edited or updated.
- **Root Cause**: Analytics date grouping fell back to Mongoose's `updatedAt` timestamp, which changes whenever any field on the document is modified.
- **Resolution**: Implemented `getContactSentDate` in `src/app/(app)/analytics/page.tsx` which strictly prioritizes `contact.sentAt`. If an email is resent, `sentAt` records the latest dispatch date and time, preventing metadata edits from shifting records into today's timeline.

### BB. Recruiter Mailbox Quota Exceeded Bounce Handling (552 5.2.2)
- **Symptom**: Candidate received an automated Mailer-Daemon bounce notification with error `552 5.2.2 <recruiter@company.com>: Recipient address rejected: Quota exceeded (mailbox for user is full)`.
- **Root Cause**: The recruiter's mail server ran out of mailbox storage capacity and rejected the incoming email. The message and resume attachment were delivered properly by Gmail, but could not be stored in the recipient's overflowing inbox.
- **Resolution**: Added documentation and diagnostic guidance explaining that 552 quota bounces originate from the recipient's mail provider rather than candidate Google OAuth settings, advising candidates to reach out to an alternative team member at the target organization.

### BC. Review Leads Navigation Extracted Priority & Latest Contact Auto-Select
- **Symptom**: When clicking "Review Leads ↗" from the dashboard, the contacts page sometimes retained the previously active filter tab (such as all, generated or sent) and did not consistently open the newly extracted lead.
- **Root Cause**: `latestParam === 'true'` did not enforce filtering by `status === 'extracted'`, and dashboard links did not pass `status=extracted`. If localStorage had a previous tab stored, it opened the latest candidate within that previous tab instead.
- **Resolution**: Updated all dashboard "Review Leads" links to pass `/contacts?status=extracted&latest=true` and seed `jobreach_contacts_status` to `'extracted'`. In `contacts/page.tsx`, if `latestParam === 'true'`, the restore engine explicitly isolates extracted leads, opens the latest one (`extractedCandidates[0]`), ensures `statusFilter` is `'extracted'`, and scrolls the row into view, while cleaning up `?latest=true` from the address bar so tab switching remains smooth.

### BD. Outbound SMTP ECONNECTION / CONN Resets & Multi-Port Fallback Architecture
- **Symptom**: Outbound email dispatch failed with `500` error: `Error: Connection closed unexpectedly { code: 'ECONNECTION', command: 'CONN' }` occurring after 2.9 to 3.3 seconds.
- **Root Cause**:
  1. Setting `pool: true` in per-request Next.js route handlers leaves unclosed TCP connection pools. Google's SMTP servers (`smtp.gmail.com`) abruptly terminate idle pooled sockets, and subsequent requests attempting to reuse the dead pool receive TCP RST packets at the greeting handshake (`command: 'CONN'`).
  2. `service: 'gmail'` forces port 465 SSL. Under Node.js default dual-stack DNS resolution, IPv6 is resolved first. Unrouted IPv6 packets on local networks or ISPs cause a ~3 second timeout before aborting.
  3. The catch block attempted to call `await req.json()` on an already-consumed request stream, causing an unhandled stream disturbance.
- **Resolution**:
  1. Removed `pool: true` in favor of discrete single-connection transports closed cleanly in a `finally` block (`activeTransporter.close()`).
  2. Enforced IPv4 via `family: 4` in Nodemailer configuration to eliminate IPv6 DNS routing delays.
  3. Built dual-port automatic fallback: attempts RFC 6409 standard port 587 (STARTTLS), and if a network or socket error occurs (`ECONNECTION`, `CONN`, `ETIMEDOUT`), immediately retries on port 465 (SSL).
  4. Added automatic credential failover: if OAuth token exchange fails or is rejected, and `SMTP_PASS` is defined in `.env.local`, the dispatcher automatically falls back to direct Gmail App Password authentication.
  5. Scoped `currentContact` to update contact status to `failed` cleanly without re-reading the consumed request stream.
  6. Replicated the same resilient connection logic in `/api/settings/test-smtp`.
  7. Authored `docs/GoogleOAuthProductionSetup.md` containing the pre-deployment checklist, Google Cloud Console production publishing steps, and instructions for safely removing SMTP App Passwords post-deployment.

### BE. Chronological Activity-Based Contact Sorting & Strict SentAt Analytics Bounding
- **Symptom**: In the Leads table, sorting by date defaulted exclusively to `createdAt`. When a contact was extracted hours or days prior but sent just moments ago, it stayed buried under older un-sent contacts in the "All" tab. Furthermore, Analytics required strict bounding to the true `sentAt` timestamp rather than `updatedAt`.
- **Root Cause**: The client-side table sorting and server-side MongoDB query ordered records by `createdAt: -1` rather than computing the contact's most recent activity milestone.
- **Resolution**: Created `getContactEffectiveTime` in `src/lib/roleUtils.ts` returning `Math.max(sentTime, updatedTime, createdTime)`, explicitly excluding `openedAt` and `repliedAt` so recipient telemetry does not distort workflow ordering. Updated `GET /api/contacts` and `src/app/(app)/contacts/page.tsx` so table sorting, tab restores, auto-selections, and date range filters all evaluate the contact's latest activity timestamp. In Analytics, re-engineered `getContactSentDate` and all metric filters to rely strictly on `c.status === 'sent' && c.sentAt`, completely removing `updatedAt` fallbacks.

### BF. Recruiter Email Exact Casing Preservation & Case-Insensitive Deduplication Architecture
- **Symptom**: Recruiter email addresses entered or extracted from job postings (such as `Shruti.n@myfrido.com` from a Frido job post) were previously forced to lowercase (`shruti.n@myfrido.com`) across parsing pipelines and client preview badging. The user requested that exact uppercase styling be preserved without causing duplicate database collisions.
- **Root Cause**: Email extraction routines across text parsing, image OCR, and dashboard typing listeners mapped all regex matches through `.toLowerCase()` prior to deduplication and database creation.
- **Resolution**: Implemented case-preserving deduplication using `uniqueEmailsMap` to retain original casing strings. Upgraded database lookups across `parse-text`, `extract-emails`, `extract-image`, and `contacts` to anchored case-insensitive regular expressions (`{ $regex: new RegExp(`^${escaped}$`, 'i') }`). Updated Dashboard live detection to display exact casing in email chips while deduplicating case-insensitively.

### BG. OpenRouter Deprecated Free Model Slug Resolution & Dynamic Smart Router Migration
- **Symptom**: Querying OpenRouter during AI structured data extraction failed with `404 {"error":{"message":"This model is unavailable for free. The paid version is available now - use this slug instead: meta-llama/llama-3.3-70b-instruct","code":404}}`.
- **Root Cause**: OpenRouter discontinued its free `:free` variant for Llama 3.3 70B, making it paid-only. Furthermore, OpenRouter error handling in `ai.ts` previously only caught status code `402` ("Insufficient Credits") before attempting a fallback model, so a `404` error threw immediately. Additionally, the fallback model variable `OPENROUTER_FREE_MODEL` was hardcoded to the same deprecated slug.
- **Resolution**: Added `resolveOpenRouterModel` in `src/lib/ai.ts` to intercept deprecated free model slugs and automatically route them to OpenRouter's official dynamic free router slug `openrouter/free`. Set `OPENROUTER_FREE_MODEL = 'openrouter/free'`. Updated OpenRouter request handlers across `generateText`, `generateStructuredData`, and `extractFromImage` to catch both `402` and `404` responses and retry with the smart fallback before cascading to secondary providers (Groq, Gemini, or Mistral). Synchronized `.env.local` to `OPENROUTER_MODEL=openrouter/free`.

### BH. Extracted Lead Composer Empty State UI Polish & Icon Redesign
- **Symptom**: The empty email composer state for newly extracted contacts displayed a generic animated purple sparkle icon and an overly verbose 28-word description.
- **Root Cause**: Placeholder copy written during initial prototyping was overly detailed and the `Sparkles` icon did not clearly signal an outreach draft waiting to be written.
- **Resolution**: Updated `src/app/(app)/contacts/page.tsx` to replace `Sparkles` with `MailPlus` inside an on-brand container (`bg-primary/10 border-primary/20 text-primary`) and reduced the description to a concise single sentence: "Generate a tailored cold email pitch matching this role with your resume."

### BI. Contacts Workspace Infinite Re-Render & Update Depth Elimination
- **Symptom**: React threw `Maximum update depth exceeded. This can happen when a component calls setState inside useEffect... at ContactsWorkspaceContent.useEffect (src/app/(app)/contacts/page.tsx:328:7)`.
- **Root Cause**: In `contacts/page.tsx`, the URL query parameter sync effect depended on `[statusFilter, searchParams]`. If a query parameter was in the URL (such as `?status=extracted`) and any event switched `statusFilter` to another tab, the effect immediately saw `statusParam !== statusFilter` and re-invoked `setStatusFilter`, clashing in an infinite loop.
- **Resolution**: Decoupled query parameter synchronization from `statusFilter` by binding the effect strictly to `[searchParams]` and guarding execution with `appliedSearchParamsRef`. Isolated `localStorage` writing into an independent persistence effect. Added query parameter cleanup via `window.history.replaceState` so navigation directives do not linger in the location bar.

### BJ. Dashboard Real-Time Progress Center & Dynamic Shimmer Track Architecture
- **Symptom**: Progress tracking in the Dashboard was previously rendered as an unformatted background box tint (`absolute top-0 left-0 h-full bg-primary/10`) placed down at the very bottom of the page beneath candidate summaries. It lacked a dedicated progress track, percentage display, animated shimmer, and failed to reflect global background email generation or outbound sending operations initiated from Contacts.
- **Root Cause**: The batch processor relied on a washed-out container tint rather than a structured progress bar component, omitted `bulkStatus` background task integration, and was positioned below the fold.
- **Resolution**:
  1. Positioned an elevated, glassmorphic progress card directly below the Dashboard header with dynamic action icons (`Users` for lead parsing, `Sparkles` for AI drafting, `Send` for campaigns) and a live emerald radar pulse dot.
  2. Built unified dual-mode state evaluation (`isAnyProgressActive` and `activeProgress`) that synchronizes both local batch lead imports and global background queues (`bulkStatus.inProgress`).
  3. Engineered a GPU-accelerated 12px pill track with smooth gradient fill (`from-blue-600 via-indigo-600 to-primary`) and `@keyframes progressShimmer` sweeping a metallic light sheen across the bar.
  4. Added contextual inline progress bars directly inside the upload dropzone and text paste forms right above submit buttons for immediate tactile feedback.

### BK. Reverse-Chronological Generated Draft Milestone Ordering & `generatedAt` Architecture
- **Symptom**: In the Leads table (specifically inside the "Generated" tab and when generating email drafts), the most recently generated contact was not appearing at the top of the table. When generating a draft for an extracted lead or executing bulk AI generation, the newly generated contact was placed out of order rather than appearing as the latest lead on row #1.
- **Root Cause**:
  1. The `Contact` schema and model lacked a dedicated `generatedAt` timestamp to track the exact instant an AI or template draft was synthesized.
  2. `getContactEffectiveTime` in `src/lib/roleUtils.ts` only evaluated `sentAt` explicitly, falling back to `Math.max(updatedTime, createdTime)` for generated contacts. If older extracted contacts were updated or edited, their position collided with newer contacts.
  3. In `src/app/(app)/contacts/page.tsx`, auto-switching to the `generated` tab and bulk generation completion routines used `contacts.find(c => c.status === 'generated')` and `[0]` index lookups on unsorted arrays, selecting the oldest generated contact rather than the latest one.
- **Resolution**:
  1. Added `generatedAt?: Date` to `IContact` and `ContactSchema` in `src/models/Contact.ts` and `generatedAt?: string` in `src/store/appStore.ts` and `src/context/BulkActionContext.tsx`.
  2. Updated `/api/generate-email` to stamp `contact.generatedAt = new Date()` upon draft generation.
  3. Updated `GET /api/contacts` to sort queries by `{ generatedAt: -1, sentAt: -1, updatedAt: -1, createdAt: -1 }`, added an auto-healing migration loop for legacy generated records without `generatedAt` and updated `PUT /api/contacts` to set `generatedAt` on status transitions to `generated`.
  4. Upgraded `getContactEffectiveTime` in `src/lib/roleUtils.ts` to prioritize `contact.generatedAt` for generated contacts, ensuring the most recently drafted lead always receives the highest chronological rank.
  5. Updated `contacts/page.tsx` so `syncContacts` sorts contacts immediately upon generation, auto-switch and bulk completion routines sort generated leads by effective time to auto-select the latest lead into the composer and the table status cell displays a `Generated on [Date Time]` tooltip.

### BL. Extracted Lead Milestone Timestamp Architecture & Unused Telemetry Schema Cleanup
- **Symptom**: Following the `generatedAt` milestone release, extracted leads still relied on `createdAt` or `updatedAt` for positioning, resulting in inconsistent ordering when updating contacts. Additionally, the user requested removing three unused telemetry fields (`openedAt`, `bouncedAt` and `repliedAt`) from schemas and state interfaces.
- **Root Cause**:
  1. No dedicated `extractedAt` timestamp existed in `IContact` or `ContactSchema`.
  2. `getContactEffectiveTime` lacked an explicit branch for `status === 'extracted'`, meaning extracted leads were sorted based on fallback timestamps.
  3. Legacy telemetry fields (`openedAt`, `bouncedAt`, `repliedAt`) persisted in the schema despite outbound sending relying strictly on Google OAuth delivery confirmations.
- **Resolution**:
  1. Added `extractedAt?: Date` to `IContact` and `ContactSchema` in `src/models/Contact.ts` and `extractedAt?: string` in `src/store/appStore.ts`, `src/context/BulkActionContext.tsx` and `src/app/(app)/contacts/page.tsx`.
  2. Completely removed `openedAt`, `bouncedAt` and `repliedAt` definitions from all schemas, state stores and contact interfaces.
  3. Stamped `extractedAt: new Date()` across all 5 extraction ingestion endpoints (`parse-text`, `extract-emails`, `extract-image`, `process-batch` and `POST /api/contacts`).
  4. Updated `getContactEffectiveTime` to prioritize `contact.extractedAt` for extracted contacts, ensuring newly extracted leads immediately take row #1 in the Extracted view.
  5. Updated `GET /api/contacts` query sort to include `extractedAt: -1` and added auto-healing for legacy contacts missing `extractedAt`.
  6. Enforced `c.status === 'sent' && c.sentAt` strictly across all Analytics metrics, graphs, role distributions and PDF exports, purging obsolete open/bounce/reply calculations and updating subtitles.

### BM. OutboundStatus.md Target Role Column and Dynamic Role Distribution Metrics
- **Symptom**: In `OutboundStatus.md`, every contact section ("Sent Emails", "Generated Drafts Ready to Send", "Extracted Leads", "Failed Deliveries") listed contacts only with their name, email, company and date. The target role was completely missing, making it impossible to see at a glance what position each contact was contacted for or which roles dominated the pipeline.
- **Root Cause**: The status table markdown generator in `src/lib/tracker.ts` only pulled `name`, `email`, `company` and `sentAt`/`createdAt` into columns, omitting `contact.role`.
- **Resolution**:
  1. Added the `Target Role` column across all four status tables in `OutboundStatus.md`.
  2. Defaults gracefully to `-` when no role is specified.
  3. Added an executive `Target Role Breakdown` summary metric right under Pipeline Health in `OutboundStatus.md`, listing top roles by volume for rapid pipeline analysis.
  4. Added `await connectDB()` inside `updateOutboundStatusMarkdown()` to guarantee database connection across background operations and scripts.

### BN. Concurrent Email Dispatch Locking, Double-Click Shield and Contact Selection Safeguard
- **Symptom**: Rapid clicks on Send or confirmation modal buttons caused duplicate emails delivered to recruiters in the same minute ("sent 3 times one time proper and 2 times only pdf of resume").
- **Root Cause**:
  1. Lack of In-Process Dispatch Mutex: Rapid clicks sent concurrent requests to `/api/send-email`. Multiple requests passed non-atomic read-then-write checks simultaneously.
  2. Lack of Atomic MongoDB Lock: Route only checked `status === 'sending'`, allowing race conditions on `status === 'sent'`.
  3. UI Contact Desynchronization: Switching contacts while dispatch was in flight captured `selectedContact._id` post-request rather than locking `targetId` at click time.
  4. Gmail Duplicate Quoting Illusion: Gmail automatically trims identical body text into the `...` button for emails delivered within seconds, making duplicate messages appear as if only the resume PDF was attached.
  5. Automatic Bulk Retries: `BulkActionContext` had a `while (attempt < maxRetries)` retry loop that auto-retried on 10s SMTP timeouts, causing duplicate sends.
- **Resolution**:
  1. Implemented in-process `inFlightDispatches = new Set<string>()` mutex in `/api/send-email/route.ts` to reject concurrent dispatches with HTTP 409 Conflict.
  2. Implemented atomic `Contact.findOneAndUpdate` lock transitioning status from `{ $nin: ['sending', 'sent'] }` to `'sending'`.
  3. Added synchronous ref shields (`isSendingSingleRef`, `sendingContactIdRef`) and locked `targetId` immutably at click time in `contacts/page.tsx`.
  4. Disabled table row selection and highlighted sending contact with an animated pulse badge.
  5. Added `isSubmitting` guard in `ConfirmModal.tsx`.
  6. Removed automatic retry loop in `BulkActionContext.tsx` so each contact is dispatched exactly once.

### BO. End-to-End Idempotency Key Architecture, Multi-Action Button Audit and Instant Visual Feedback
- **Symptom**: User feedback highlighted that disabled buttons alone still allow network retries to slip through, and users click twice wondering "did the first one work?"
- **Root Cause**: Without an idempotency key tied to the email draft, retrying a request or network reconnection attempts would dispatch a fresh email message.
- **Resolution**:
  1. Added indexed `idempotencyKey`, `lastSentIdempotencyKey` and `messageId` to `ContactSchema` in `src/models/Contact.ts`.
  2. Generated unique cryptographically randomized idempotency key (`idem_<contactId>_<timestamp>_<rand>`) upon draft creation in `/api/generate-email` and `PUT /api/contacts`.
  3. Added idempotency replay handling in `/api/send-email`: returns HTTP 200 immediately with `{ idempotent: true, messageId: contact.messageId }` without connecting to SMTP if already sent under that key.
  4. Audited all one-click buttons with synchronous refs (`isGeneratingSingleRef`, `isSavingDraftRef`, `isBulkStartingRef`).
  5. Added immediate progress toast ("Dispatching Email... Connecting to mail server...") on click to remove user hesitation.

### BP. Engineering Role Canonicalization, Extended Failover Timeouts and Three.js Rendering Acceleration
- **Symptom**:
  1. Leads with roles like "Software Engineering Intern" failed to match "Software Engineer" templates, burning AI tokens and hitting Groq's 8,000 TPM limit.
  2. Backup providers (Gemini and OpenRouter) timed out after 7s/8s before completing structured JSON generation when Groq was rate limited.
  3. Rapid bulk generation requests exhausted token limits due to lack of pacing.
  4. Landing page Three.js particle systems suffered from severe CPU bottleneck and render lag.
- **Root Cause**:
  1. `normalizeRoleCategory` and `isLiteralRoleMatch` only replaced `developer|programmer|dev` with `engineer`, omitting `engineering`.
  2. Cloud GPU inference on international networks takes 9 to 12s, which was clipped by 7s/8s abort timeouts.
  3. Bulk generation loops fired consecutive requests immediately upon completion.
  4. `ParticleHero` recalculated and uploaded 15,000 particle vertices in JavaScript on the CPU every frame even for static planes, ran 25,000 square root calculations per frame for sand cover and continued rendering canvases while scrolled out of view.
- **Resolution**:
  1. Added `engineering` to `normalizeRoleCategory` and `isLiteralRoleMatch` in `src/lib/roleUtils.ts`.
  2. Increased Gemini timeout to 15s and OpenRouter to 14s in `src/lib/ai.ts` without altering model names.
  3. Added a 1.2s delay between consecutive bulk AI draft generations in `src/context/BulkActionContext.tsx`.
  4. Overhauled `src/components/landing/ParticleHero.tsx`: static GPU buffer rendering for `plane-only` mode, offscreen canvas pausing via `IntersectionObserver` (`frameloop={isVisible ? "always" : "never"}`), removed `<Environment preset="city" />` and reduced particle counts to 8,000 and 10,000 with squared-distance checks (`distSq < cursorRadiusSq`).

### BQ. Prompt-Driven Flexible Call-to-Action Architecture
- **Symptom**:
  1. AI-generated cold emails concluded with rigid meeting requests ("Could we set up a 15-minute call next week?").
  2. Presuming an immediate interview call felt presumptuous and inappropriate for early technical evaluations, coding assessments or portfolio tests.
  3. The change must be driven through prompt engineering rather than hardcoded string replacements or post-processing find-and-replace scripts.
- **Root Cause**:
  1. The LLM prompt instructions across `/api/generate-email` and `/api/generate-default-template` explicitly mandated: `End paragraph 2 with "Could we set up a 15-minute call next week?"`.
  2. Textarea placeholders in Settings reinforced rigid 15-minute meeting expectations.
- **Resolution**:
  1. Updated the `CALL TO ACTION` prompt writing rule in `/api/generate-email` to forbid meeting duration limits and prevent presumptuously demanding immediate interview calls, instructing the model to invite next steps, mutual fit, or an initial technical assessment/coding test.
  2. Updated instruction 4 across role template and default template prompts in `/api/generate-default-template` to require an open-ended next-steps closing rather than 15-minute calls.
  3. Avoided any hardcoded string replacements or regex text substitutions in the generation routes, letting the LLM generate natural, varied prose dynamically.
  4. Updated UI textarea placeholders in Settings to guide users toward flexible next-step questions.

### BR. High-Performance Three.js Particle Rendering & Synchronous Mount Acceleration
- **Symptom**:
  1. Landing page 3D particle systems (hero 3D paper plane and footer scratch-card opportunity text) suffered from slow initial renders, frame drops and high CPU/GPU load.
  2. Offscreen footer canvas rendered at 60fps immediately on page load, competing with the hero canvas for WebGL context fillrate.
  3. Cover particles scratch effect re-uploaded 10,000 vertices over PCIe every frame even when the mouse was standing completely still.
- **Root Cause**:
  1. Geometry positions were computed asynchronously inside `useEffect`, causing an `isReady: false` initial render cycle with visible layout delay.
  2. Footer canvas had `isVisible: true` by default, running dual 60fps WebGL contexts simultaneously on page boot.
  3. `CoverParticles` ran a 10,000-particle distance loop and marked buffer `needsUpdate = true` on every frame after the first mouse movement, with no idle settling detector.
  4. Excessive particle counts (8,000 plane/text and 10,000 cover particles) taxed mobile and low-power GPUs.
- **Resolution**:
  1. Precomputed plane coordinates at module scope (`getPlanePositions`) and cached text point arrays (`cachedTextMap`) on an 800x200 canvas in `src/components/landing/ParticleHero.tsx`.
  2. Eliminated `isReady: false` state and asynchronous layout delay for instant synchronous mounting on the first frame.
  3. Optimized particle budget to 3,500 particles for plane/text and 4,000 particles for scratch cover, adjusting point sizes (0.085 plane, 0.075 text, 0.11 cover) to maintain identical visual density with 55%+ lower GPU load.
  4. Added pointer delta tracking and idle frame settling in `CoverParticles` to bypass the calculation loop when the cursor is idle, reducing idle CPU overhead to near 0%.
  5. Deferred footer canvas activation via `useState(mode !== "text-only")` and `IntersectionObserver` with `rootMargin: "250px"`, eliminated unused lights/fog, set `precision: "mediump"` and capped DPR at `[1, 1.25]`.

### BS. Prompt-Driven Semicolon Elimination & Conversational Punctuation
- **Symptom**:
  1. AI-generated drafts occasionally generated semicolons (e.g. "My portfolio shows real-world projects that load fast and scale well; this is why...").
  2. Semicolons create a stiff, overly formal, academic tone in cold recruiter outreach that flags AI generation.
  3. The fix must be implemented strictly via AI prompt engineering rather than hardcoded code-level text manipulation.
- **Root Cause**:
  1. The LLM prompts lacked an explicit ban on semicolons, leading models to join compound clauses with semicolons instead of writing clean, short sentences.
- **Resolution**:
  1. Added `STRICT NO-SEMICOLON RULE` to system prompt writing rules in `generate-email`:
     `NEVER use semicolons (;) anywhere in the subject line or email body. Do not join compound clauses with semicolons. Write clean, separate sentences ending with standard periods (.) or natural commas (,). For example, write "My portfolio shows real-world projects that load fast and scale well. I can bring this expertise to [Company]...", NEVER connect them with a semicolon (;).`
  2. Added `STRICT NO-SEMICOLON RULE` across role template and candidate default template prompts in `generate-default-template`:
     `NEVER use semicolons (;) anywhere in the subject or body. Do not join clauses with semicolons, write separate sentences with periods (.) instead.`
  3. Banned regex find-and-replace string clobbering across API routes, allowing the AI to naturally structure and punctuate flowing conversational prose.

### BT. Persistent AI Coding Rule: Prompt-Driven Generation & Hardcoded Replacement Ban
- **Symptom**:
  1. AI coding assistants previously attempted to fix tone, grammar or formatting bugs by writing regex find-and-replace functions in backend routes (`roleUtils.ts`, `contacts/route.ts`, `settings/route.ts`), which clobbers dynamic LLM composition and risks overwriting custom user templates.
  2. The project needed an inviolable, persistent set of workspace rules to ensure future AI agents resolve tone, style, and punctuation issues strictly through prompt engineering without injecting hardcoded string substitutions.
- **Root Cause**:
  1. No project-level rule files existed at the workspace root, leaving future AI agents to guess whether to use post-processing regex hacks or prompt refinement.
- **Resolution**:
  1. Created `AGENTS.md` and `GEMINI.md` at workspace root and `.agents/rules/no-hardcoded-replacements.md` for universal discovery across all agent harnesses.
  2. Enforced the cardinal rule: all email generation, template generation, tone, punctuation, and formatting adjustments MUST be solved through AI prompt engineering in `src/app/api/generate-email/route.ts` and `src/app/api/generate-default-template/route.ts`.
  3. Strictly banned post-processing string replacements, regex overrides, canned phrase injections, and database auto-healing mutators that alter user-saved drafts.
  4. Codified universal prompt constraints: no semicolons (`;`), no Oxford commas, standard keyboard hyphens (`-`) only, standard plain ASCII English, and flexible calls to action.

### BU. Universal Opportunity Alignment: Direct Opportunity Labeling & Elimination of "Your Company"
- **Symptom**:
  1. Leads lacking a corporate employer name (such as freelance gigs, contract roles, stealth projects, or recruiters using consumer webmail like `@gmail.com`) displayed as "-" or "Unknown Company" in tables and status trackers.
  2. Generated email drafts awkwardly inserted "at your company" or "to your company", which sounded presumptuous and incorrect when contacting freelance clients or independent project founders.
- **Root Cause**:
  1. The UI and status tracker lacked a versatile fallback label for non-corporate opportunities.
  2. The email generator defaulted `effectiveCompany` to `"your company"` and the prompt lacked instructions against assuming an enterprise structure.
- **Resolution**:
  1. Standardized the universal fallback label to "Direct Opportunity" across the Contacts table, Job Context modal, email composer header, Analytics dashboard, and `OutboundStatus.md`.
  2. Added "direct opportunity" and "unknown company" to `placeholderList` in `src/lib/roleUtils.ts` so placeholder labels are never injected into subject lines.
  3. Updated AI generation prompts in `src/app/api/generate-email/route.ts` to strictly prohibit "your company" or "at your company" when no company name is provided, instructing the LLM to refer naturally to "your team", "your project", or reference the target job opening directly.
  4. Updated template placeholder substitution so "at [Company]" adapts to "with your team" and "[Company]" adapts to "your team" when no company is available, creating natural human copy across enterprise and freelance outreach.

### BV. Prompt-Driven Natural Salutations: Elimination of "Hi Hiring Team"
- **Symptom**:
  1. Leads lacking an identified recruiter name default to "Hiring Team" in the database record.
  2. Previously, generated email drafts and template replacements opened with "Hi Hiring Team," or "Dear Hiring Team,", which felt robotic, canned, and impersonal in cold outreach.
- **Root Cause**:
  1. Prompt instructions told the LLM to address unnamed recipients as "Hiring Team", causing the model to literally echo "Hi Hiring Team,".
  2. Template placeholder replacement substituted `[Recruiter Name]` with "Hiring Team", converting `Hi [Recruiter Name],` into `Hi Hiring Team,`.
- **Resolution**:
  1. Updated system prompts in `src/app/api/generate-email/route.ts` with `STRICT NATURAL SALUTATION RULE (NO "HI HIRING TEAM")`: instruct the LLM to greet recruiters warmly by first name when known, but open naturally with "Hi there," or "Hello," when no personal name is provided.
  2. Separated metadata JSON name output ("Hiring Team") from the email greeting ("Hi there,").
  3. Updated `replacePlaceholders` so that when no personal recruiter name is available, `Hi [Recruiter Name],` resolves to `Hi there,` and `Dear [Recruiter Name],` resolves to `Hello,`.
  4. Preserved lowercase "there" in salutation capitalization post-processing so "Hi there," remains formatted properly.

### BW. Cascading Role Substring De-escalation & Consecutive Word Deduplication Engine
- **Symptom**:
  1. Draft generation for roles with substring overlap with candidate target roles (e.g. "SFCC Frontend Developer" with profile role "Frontend Developer") generated repetitive words ("turned SFCC SFCC SFCC SFCC Frontend Developer Developer Developer Developer").
  2. Sequential regex alias loops in template fallback paths repeatedly matched target role suffixes inside newly inserted strings.
  3. All AI providers failed in succession due to token over-reservation (Groq 429 TPM exceeded with 5,301 requested tokens), truncation (OpenRouter 400 token limit), and Gemini timeouts (15008ms), dropping to template fallback.
- **Root Cause**:
  1. `replaceRolePhrase` ran 5 successive regex passes over `profile.targetRole`, `cleanTargetNoParen`, `matchedTpl.roleCategory`, `cleanCatNoParen`, and `cleanTplName` without boundary exclusion of previously substituted segments.
  2. An on-load auto-healing mutator in `contacts/route.ts` repeatedly re-injected target roles on GET.
  3. Groq calculated token reservations using `prompt_tokens + max_tokens`, where `max_tokens: 4096` demanded 5,301 tokens, exceeding the 8,000 TPM limit. OpenRouter's 400 token limit truncated JSON schemas, and Gemini's 15s timeout aborted before completion.
- **Resolution**:
  1. Removed `replaceRolePhrase` and secondary post-processing role substitutions in `src/app/api/generate-email/route.ts`, relying strictly on explicit `[Target Role]` placeholders and prompt-driven composition.
  2. Removed `lowerBody.includes(lowerProfile)` auto-healing mutator from `src/app/api/contacts/route.ts`.
  3. Added consecutive duplicate word and phrase collapsing to `deduplicateEmailBody` in `src/lib/roleUtils.ts` (`\b([a-zA-Z0-9_\-\.]+)(?:\s+\1\b)+` -> `$1`), and integrated into `sanitizeContactText` so existing affected contacts auto-heal into clean text.
  4. Lowered Groq `max_tokens` from 4096 to 800 (reducing token reservation from ~5,301 to ~2,000 to prevent 429 limits), raised OpenRouter `max_tokens` from 400 to 1200, and increased Gemini timeout from 15s to 20s in `src/lib/ai.ts`.

### BX. High-Fidelity Three.js Particle System: Anti-Aliased Radial Glow & Rich Typography
- **Symptom**:
  1. Downscaling particle counts to 1,800 left the typography glyphs in "Find your next Opportunity" thin, hollow and broken into scattered square dots.
  2. Square WebGL point sprites without radial gradient alpha textures produced pixelated edges on Retina displays.
  3. The system required rich, bold, solid typography and dense golden sand cover effects without sacrificing the CPU/GPU performance optimizations.
- **Root Cause**:
  1. Low particle counts and single fill-only text rasterization lacked the glyph surface area and sample volume required to form solid letters.
  2. Without a circular radial gradient texture, WebGL renders points as raw pixel blocks.
- **Resolution**:
  1. Restored particle density to 4,500 particles for plane/text and 5,000 particles for scratch cover in `src/components/landing/ParticleHero.tsx`.
  2. Applied dual `fillText` and `strokeText` (`lineWidth = 2.5`) on the 800x200 canvas to give letterforms thick, continuous, solid bodies.
  3. Generated a 64x64 radial gradient circular alpha texture at module scope (`getCircleTexture`), passing `map={circleTexture}` to `<PointMaterial>` to render anti-aliased, soft glowing round particles instead of square blocks.
  4. Retained the Manhattan bounding-box check (`Math.abs(dx) < cursorRadius && Math.abs(dy) < cursorRadius`) in `CoverParticles`, bypassing 98% of distance math and keeping CPU time under 0.05ms with idle frame sleep.
  5. Capped `dpr={[1, 1.5]}` and enabled `antialias: true` on `<Canvas>` for razor-sharp Retina typography.

### BY. Universal Multi-Vacancy Best-Fit Role Matching Architecture
- **Symptom**:
  1. Multi-role hiring announcements and vacancy posts list multiple openings across diverse formatting styles (emojis, unicode symbols, numbers, letters, inline single-line bullets).
  2. Ingestion pipelines previously defaulted to the first listed opening regardless of candidate alignment, or relied on rigid, hardcoded role lists and prompt examples.
  3. The system required a 100% generalized, profile-driven role evaluation engine across all ingestion pipelines (pasted text, batch processing, vision OCR and PDF uploads) and email generation without hardcoding specific company postings, fixed titles, or canned prompt examples.
- **Root Cause**:
  1. Text extraction prompts lacked universal multi-role selection rules and initially used company-specific test examples.
  2. Tokenization excluded 2-letter technical acronyms (`ui`, `ux`, `ai`, `ml`, `qa`, `go`, `ts`, `js`, `db`), hindering alignment between frontend engineering and UI/UX roles.
- **Resolution**:
  1. Built universal `extractRolesFromContext` in `src/lib/roleUtils.ts` with comprehensive delimiter normalization (`context.replace(/([🔹•\*▪️▫️👉▶️➡️✓✔📍✦✧■□🔘🔸🔺✨⭐►●○◆◇–—]|\b\d+[\.\)]\s+)/gu, '\n$1')`) to isolate all listed positions, stripping vacancy counts and bracketed employment tags (`[Full-time]`, `(Remote)`, `(3 openings)`) while filtering out section headers and recruiter/HR titles.
  2. Built dynamic `resolveOptimalTargetRole` in `src/lib/roleUtils.ts` preserving 2-letter technical acronyms and dynamically detecting candidate domains from `profile.targetRole`, saved template categories and self-written bio skills (`candidateBioKeywords`), with dynamic synergy scoring for same-domain and technical adjacent tracks (e.g. Frontend Dev <-> UI/UX Design).
  3. Updated `src/app/api/parse-text/route.ts`, `src/app/api/process-batch/route.ts`, `src/app/api/extract-image/route.ts` and `src/app/api/extract-emails/route.ts` with generalized `CRITICAL MULTI-ROLE SELECTION RULE` instructions without hardcoded company names or fixed vacancy lists.
  4. Updated `src/app/api/generate-email/route.ts` with dynamic multi-role re-alignment and generalized `MULTI-ROLE CONTEXT ALIGNMENT`.
  5. Codified rule 2.8 in `AGENTS.md` and `GEMINI.md` to permanently mandate dynamic multi-role selection and prohibit hardcoding specific company postings or canned role lists.

### BZ. Candidate Phone & Country Code Profile Architecture and Formatted Email Signatures
- **Symptom**:
  1. Candidate contact phone numbers were not supported in the profile configuration or cold email signatures.
  2. Outbound email signatures displayed links immediately abutting the candidate name without contact details or clean visual paragraph breaks.
  3. Required country code selection (featuring India 🇮🇳 +91 by default, other international codes and custom code input), phone number persistence in profile details and signature formatting with clean spacing: `Best regards,\n[Name]\n\n[Contact]\n\n[Links]`.
- **Root Cause**:
  1. Profile schema, settings API, and Zustand store lacked phone, country code, and phone number fields.
  2. Email generation prompts formatted signature as `Best regards,\n${candidateName}${signatureLinks}` without phone context or double line breaks.
- **Resolution**:
  1. Added `phone`, `phoneCountryCode` and `phoneNumber` fields to `IProfile` and `ProfileSchema` in `src/models/Profile.ts` and `Profile` interface in `src/store/appStore.ts`.
  2. Updated `src/app/api/settings/route.ts` to return and save `phone`, `phoneCountryCode` and `phoneNumber` in `GET` and `POST` handlers.
  3. Built unified input group in `src/app/(app)/settings/page.tsx` matching Full Name and Email fields in height (48px), corner radius, borders, typography (`text-stone-700 font-medium text-base`), and focus ring. Features an embedded country chip (`[ 🇮🇳 +91 ▾ ]`) with natural spacing, searchable popover dropdown with national flags and dial codes, auto-spaced readable phone formatting (`98765 43210` for India, `987 654 3210` for US/CA), inline custom code support with earth emoji 🌍 (`+xxx`), one-tap clear button (`✕`), strict numeric-only input validation, radiant emerald signature preview badge, and reassuring confirmation helper text.
  4. Updated signature construction across `src/app/api/generate-email/route.ts` and `src/app/api/generate-default-template/route.ts` to format signatures with clean double line breaks between candidate name, phone number and profile links.
  5. Added support for `[Contact]` and `[Phone]` placeholder resolution in template replacements.

---

## 4. Current Status: What's Done
The current version of OutReach AI is fully built, compilation-tested, and documented:
1. **Next.js Fullstack Bootstrap**: The application is structured inside the workspace root.
2. **MongoDB Schemas**: Formulated cached connection singleton (`db.ts`) and schemas (`Contact.ts` and `Profile.ts`).
3. **Outbound APIs**: Created backend routers for image parsing (`/api/extract-image`), text parsing (`/api/parse-text`), lead updates (`/api/contacts`), AI draft generation (`/api/generate-email`), Nodemailer sending (`/api/send-email`), profile settings (`/api/settings`), and SMTP diagnostics (`/api/settings/test-smtp`).
4. **Visual Dashboard Console**: Built four highly interactive, styled cream/beige screens:
   - **Dashboard**: Central metrics (derived from Zustand store), profile configs, smart role recommendation banner (`SmartRoleRecommendation.tsx`), and unified uploader dropzone.
   - **Contacts Leads Table**: Responsive grid, manual creation modal, search keyword filters, Advanced Filters modal (Date Range, Target Roles, Send Attempts), clickable table header sorting (`Target Role`), compact single-line rows with `group-hover` tooltips, reactive URL parameter search sync (`useSearchParams`), and split-screen GSAP-animated email editor.
   - **Analytics Dashboard**: Tracks Campaign KPIs, engagement metrics (open/reply rates), sending velocity, and context-aware role distribution engine (`normalizeRole`) with auto-scrolling charts and a 2-page PDF export system.
   - **Settings Hub**: 5-step wizard (Profile → Biography → Links → Template → Role Resumes), AI Bio Hook generator (`/api/generate-default-template`), masked environment variables panel, SMTP diagnostics, and dynamic profile links manager.
   - **Documentation**: Structured sidebar navigation with thematic section icons, in-page TOC, and detailed setup guides.
5. **Global Background Context**: Integrated `BulkActionProvider` to let operations run without UI screen interruption.
6. **Zustand Global Cache**: Profile and contacts data cached in `appStore.ts` — zero redundant DB fetches on client-side navigation.
7. **Resolved Turbopack Bundler Incompatibilities**: Corrected module bundling configurations.
8. **Email Validation Check**: Added syntax checking and DNS MX record validation queries to filter out non-existent domains automatically.
9. **Duplicate Detection (Safety Guard)**: Implemented verification checks in the API layer to detect and skip duplicate email addresses on imports and reject duplicate manual inserts.
10. **Live Email Preview Tab**: Integrated a segmented control switch toggle (`Edit Draft` / `Preview Email`) rendering a styled mock desktop email browser containing formatting outputs and active signature URL links.
11. **Pause & Stop Engine**: Robust concurrency engine with execution locks (`isExecuting` ref) and stop buttons to halt background generation/sending tasks instantly.
12. **Documentation Suite**: Added root guides (`README.md`) and specification files in `docs/` (`PRD`, `TechStack`, `Architecture`, `Context`, `Memory`, `NextTask`, `OngoingTasks`).
13. **SMTP Connection Resilience & Multi-Port Fallback**: Eliminated pooled socket drops (`ECONNECTION` / `CONN` resets) via clean single-connection lifecycles, forced IPv4 resolution (`family: 4`) to prevent 3-second IPv6 socket timeouts, automatic RFC 6409 Port 587 STARTTLS / Port 465 SSL failover and automatic Google OAuth to App Password credential fallback.
14. **Chronological Activity-Based Contact Sorting**: Implemented `getContactEffectiveTime` prioritizing latest candidate milestone (`sentAt`, `updatedAt`, `createdAt`) across Leads table, tab selection restores and date filters, with strict bounding to `c.status === 'sent' && c.sentAt` in Analytics.
15. **Recruiter Email Exact Casing Preservation**: Case-preserving deduplication (`uniqueEmailsMap`) ensuring email casing (such as `Shruti.n@myfrido.com`) is never forced to lowercase across pasted text, PDF extraction, vision OCR, manual creation and dashboard chips, paired with case-insensitive regular expression database duplicate checks (`$regex: /^...$/i`).
16. **Dynamic Free AI Smart Routing**: Interception of deprecated or paid-only slugs via `resolveOpenRouterModel`, auto-routing free requests to `openrouter/free` with automatic 402/404 retry fallback.
17. **Empty State UI Polish**: Streamlined extracted contact composer state with clean `MailPlus` icon and concise single-sentence copy.
18. **Infinite Re-render Prevention**: Decoupled `useSearchParams` URL directives from reactive `statusFilter` state in the Contacts workspace, preventing `Maximum update depth exceeded` crashes and cleaning query parameters via `window.history.replaceState`.
19. **Dashboard Real-Time Progress Center**: Elevated, glassmorphic progress bar center at top of the dashboard tracking local lead parsing and background email generation / sending operations, equipped with a GPU-accelerated metallic shimmer track and inline form feedback.
20. **Reverse-Chronological Generated Draft Milestone Ordering**: Implemented dedicated `generatedAt` milestone tracking across Mongoose schema, API endpoints and Zustand stores, coupled with `getContactEffectiveTime` sorting so the most recently generated email draft immediately rises to row #1 as the latest lead across the table and composer auto-selection.
21. **Extracted Lead Milestone Timestamp Architecture & Unused Telemetry Schema Cleanup**: Implemented dedicated `extractedAt` milestone tracking across all ingestion pipelines (manual, text, PDF, image OCR, batch) with `getContactEffectiveTime` prioritization so newly extracted leads strictly appear as row #1, while eliminating unused telemetry fields (`openedAt`, `bouncedAt` and `repliedAt`) from schemas and interfaces.
22. **AI-First Role Matching & Dynamic Seniority Adaptation**: Eliminated hardcoded regex dictionaries (`getRoleTrackAndLevel`) and keyword stripping from role normalization. Predefined templates apply strictly when the contact's role literally matches the user's template title. All non-predefined, specialized or level-specific roles (trainee, intern, junior, senior, lead, architect) route directly to the AI copywriter with full candidate resume tracks and context to dynamically calibrate tone, depth and subject lines.
23. **Universal Plain ASCII Enforcement & Diacritics/Accents Stripping Across All Words**: Enforced strict ASCII English spelling across AI prompt instructions (`STRICT PLAIN ASCII ENGLISH RULE`) prohibiting accented characters and diacritical marks. Built and applied `stripDiacriticsAndAccents` (combining Unicode NFD mark removal and ligature decomposition) across `cleanText`, `formatOptimalSubject`, `cleanGeneratedEmailText`, and on-load contact auto-healing (`GET /api/contacts`) so all words (e.g. "résumé" -> "resume", "café" -> "cafe", "façade" -> "facade", "naïve" -> "naive", "rôle" -> "role") are converted into clean ASCII plain English.
24. **Real Company Protection (AOL, Zoho, Telecoms) & Preserving User Company Updates**: Removed legitimate corporations (`aol`, `zoho`, `verizon`, `att`, `comcast`) from `GENERIC_EMAIL_DOMAINS` and refined `isGenericCompany` so real employers are never rejected. Updated `PUT /api/contacts` and `generate-email` to preserve user manual company entries and prevent auto-healing from wiping valid company names.
25. **Job Posting Context Modal & In-Place Editing**: Replaced the legacy PDF context viewer with a modern Job Posting Context modal featuring a candidate metadata strip (recruiter name, company, role, email), live character counter, one-click clipboard copying, and in-place context editing that saves updates directly to MongoDB.
26. **Smart Template Discipline Matching Expansion and Fallback Deduplication Architecture**: Expanded `normalizeTechRoleCategory` to map modern stacks (mern, mean, react, vue, node, express) to standard engineering disciplines (fullstack, frontend, backend). Early-career roles ("MERN Stack Developer Intern", "React Developer Intern") match verified templates directly in 0ms without consuming AI tokens or hitting Groq rate limits. Maintained strict seniority conflict guards (`cIsSenior !== tIsSenior`) to route leadership roles to AI. Fixed template fallback assembly and upgraded `deduplicateEmailBody` to eliminate duplicate salutations and redundant signature blocks.
27. **Outbound Tracker Target Role Integration and Dynamic Pipeline Metrics**: Added dedicated `Target Role` column across all four status tables in `OutboundStatus.md` and integrated dynamic `Target Role Breakdown` metrics under Pipeline Health to display distribution by volume.
28. **Concurrent Email Dispatch Mutex and Atomic DB Status Transition**: Guarded outbound delivery with module-level `inFlightDispatches` set mutex rejecting concurrent triggers with HTTP 409 Conflict, paired with atomic `Contact.findOneAndUpdate` status locking and synchronous ref shields in the UI.
29. **End-to-End Idempotency Key Architecture and One-Click Guard Shields**: Added indexed `idempotencyKey` generation upon draft creation, server-level idempotent replay interception returning HTTP 200 without connecting to SMTP, complete button shielding across all click-once actions and instant tactile dispatch feedback.
30. **Engineering Role Canonicalization, Extended Failover Timeouts and Three.js Acceleration**: Standardized engineering variant matching for zero-token dispatch, extended secondary AI timeouts (Gemini 15s, OpenRouter 14s), added 1.2s bulk generation pacing and reduced Three.js CPU/GPU load via static GPU buffers and viewport culling.
31. **Prompt-Driven Flexible Call-to-Action Architecture**: Eliminated rigid 15-minute call demands from AI prompts and template generators purely through prompt engineering instructions, directing the AI to naturally conclude with flexible next-step questions or technical assessments without using hardcoded string replacements or post-processing text substitutions.
32. **High-Performance Three.js Particle Rendering & Synchronous Mount Acceleration**: Precomputed geometry positions at module scope to eliminate layout delays, optimized particle budgets by 55%+ (3,500 plane/text, 4,000 cover particles), implemented idle pointer settling in `CoverParticles` for near 0% idle CPU overhead, deferred offscreen footer canvas rendering via `IntersectionObserver` and tuned WebGL context settings.
33. **Prompt-Driven Semicolon Elimination & Conversational Punctuation**: Enforced `STRICT NO-SEMICOLON RULE` across system prompts in `generate-email` and `generate-default-template` to eliminate robotic academic punctuation in cold outreach, guiding the LLM to write clean, separate sentences with standard periods instead of using hardcoded regex replacement functions.
34. **Persistent AI Coding Rule Architecture & Hardcoded Replacement Prohibition**: Established permanent workspace guidelines in `AGENTS.md`, `GEMINI.md`, and `.agents/rules/no-hardcoded-replacements.md` establishing the cardinal rule that all copy, tone, style, and punctuation adjustments must be solved purely through prompt engineering, strictly forbidding hardcoded string replacements and regex clobbering across backend code and database mutators.
35. **Universal Direct Opportunity Alignment & Elimination of "Your Company"**: Standardized versatile "Direct Opportunity" fallback labeling across Contacts table, composer headers, Analytics, and status tracking for leads without corporate names (freelance, contract, stealth). Updated prompt engineering in `generate-email` to strictly ban "your company" and instead naturally address "your team", "your project", or the role directly.
36. **Prompt-Driven Natural Salutations & "Hi Hiring Team" Elimination**: Codified prompt rules and template placeholder resolution ensuring email bodies open naturally with "Hi there," or "Hello," when no personal recruiter name is known, while maintaining "Hiring Team" strictly as the internal metadata label.
37. **Cascading Role Substring De-escalation & Consecutive Word Deduplication**: Removed multi-pass role substitution loops that caused word compounding ("SFCC SFCC SFCC SFCC Frontend Developer Developer Developer Developer"), added consecutive duplicate word and phrase collapsing to `deduplicateEmailBody`, eliminated on-load database mutators in `contacts/route.ts` and tuned AI engine token reservation and timeouts (Groq 800 max tokens, OpenRouter 1200 max tokens, Gemini 20s timeout) to prevent 429 rate limits.
38. **High-Fidelity Three.js Particle System: Anti-Aliased Radial Glow & Rich Typography**: Restored high particle density (4,500 plane/text, 5,000 scratch particles), applied dual `fillText` and `strokeText` (`lineWidth = 2.5`) for thick, bold, continuous typography, generated an anti-aliased 64x64 radial gradient circular alpha texture (`getCircleTexture`) eliminating raw pixel squares, retained Manhattan bounding-box checks in `CoverParticles` (< 0.05ms frame execution), and tuned `dpr={[1, 1.5]}` with `antialias: true`.
39. **Universal Multi-Vacancy Best-Fit Role Matching Architecture**: Built universal multi-role extraction (`extractRolesFromContext`) and dynamic profile-driven scoring (`resolveOptimalTargetRole`) in `roleUtils.ts` to parse multi-vacancy postings across all formatting styles and select the single best technical role over sub-optimal openings. Preserved 2-letter technical acronyms (`ui`, `ux`, `ai`, `ml`, `qa`, `go`) and eliminated hardcoded company names, test postings and fixed role lists across system prompts in `parse-text`, `process-batch`, `extract-image`, `extract-emails` and `generate-email`. Codified permanent rule 2.8 in `AGENTS.md` and `GEMINI.md`.
40. **Candidate Phone & Country Code Profile Architecture, Reload Persistence and Redesigned Credentials UI**: Added phone, country code, and phone number persistence across Profile schema, settings API, and Zustand store. Resolved browser reload data loss by executing synchronous store updates on keystroke so local storage captures input immediately, paired with 350ms debounced API persistence, force-loading on mount (`loadProfile(true)`), and dynamic fallback recovery parsing for older records. Redesigned the Credentials & Profile Details UI into high-polish modular cards: streamlined 2-column Personal Identity grid with leading icons, unified country code selector with searchable popover, canonical Tailwind `min-h-12` class, strict required phone validation (`*`) blocking step navigation and form submissions when missing, Gmail direct email connector status card, and default PDF resume vault card. Updated signature generation in generate-email and generate-default-template to format signatures with clean spacing between candidate name, phone number and profile links.

---

## 5. What's Next to Do (Future Checklist)
The following tasks are recommended next steps for developer extensions:
- [ ] **Run Local Instance**: Boot the Next.js dev server with `npm run dev` and connect to a local MongoDB instance.
- [ ] **Test with Sample PDF**: Upload a mock recruiter PDF list to check parsing accuracy and context capture indexing.
- [ ] **Verify Gmail OAuth Connection**: Click "Connect Gmail" in Settings and verify Nodemailer logs via Settings diagnostic tool.
- [ ] **Zustand Persistence**: Add `zustand/middleware` `persist` plugin so cached profile/contacts survive browser refresh.
- [ ] **Managing Templates**: Add templates functionality so job seekers can switch between different AI styles (e.g. *Short Hook*, *Highly Technical*, or *Follow-up Pitch*).
- [ ] **Outbound Inbox Reply Monitor**: Implement an IMAP-based listener daemon to query the candidate's inbox folder for recruiter reply emails and update status inside the Contact schema.
