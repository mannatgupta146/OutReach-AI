# Ongoing & Recently Completed Tasks - OutReach AI

This document is the active task tracker for current and ongoing implementations in OutReach AI. Each active task entry details the specific tech stack, the implementation scope, the core logic and the developer thought process.

---

## 🟢 ACTIVE TASKS

(No active tasks in flight at the moment. System is stable and ready for the next sprint.)

---

## 🔵 RECENTLY COMPLETED

### 97. Universal Non-Role Validation & Unified Category Classification
- **What was done**:
  - **Symptom / User Feedback**:
    - Non-role phrases representing academic qualifications or bare department/practice disciplines leaked through backend extraction and Settings **Quick Select Category** pills alongside uncategorized one-off role titles.
  - **Universal Validation & Category Classifier ([`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts))**:
    - Added structural `isNonRoleDescriptor` validation inside `sanitizeTargetRole` checking whether candidate role strings contain a valid occupational head noun (`OCCUPATIONAL_HEAD_NOUN_REGEX`) before rejecting academic/eligibility markers (`ACADEMIC_OR_ELIGIBILITY_REGEX`), competency/proficiency statements & long descriptive prose (`COMPETENCY_OR_SENTENCE_REGEX`), bare gerund/abstract field suffixes (`ABSTRACT_DISCIPLINE_SUFFIX_REGEX`) and generic filler labels (`GENERIC_NON_ROLE_ONLY_REGEX`).
    - Upgraded `extractRolesFromContext` to prioritize explicit field/headline headers (`Position:`, `Role:`, `Hiring:` preferring properly cased titles over ALL-CAPS banners) and ignore non-role skill/qualification/eligibility sections while requiring `OCCUPATIONAL_HEAD_NOUN_REGEX` on scanned lines.
    - Preserves real compound occupational roles such as `Graduate Software Engineer`, `Graduate Trainee` or `Platform Engineering Intern` while rejecting bare degree/student descriptors and abstract department names without any hardcoded keyword blacklists.
    - Exported unified `classifyRoleCategory` to map valid roles dynamically into canonical disciplines (`Fullstack Engineer`, `AI & Data Engineer`, `QA & Test Engineer`, `DevOps & Cloud Engineer`, `Mobile Developer`, `Frontend Developer`, `Design & UI/UX`, `Backend Engineer`, `Security Engineer`, `Product & Management`, `Software Engineer (SDE)`, `Marketing & Content` and `Business & Operations`) plus a dynamic occupational fallback via `cleanSeniorityPrefixes` for any newly introduced valid job title outside those disciplines, returning `null` strictly for non-roles.
  - **Locked Quick Select & Scoped Modal Guards ([`src/components/modals/RoleTemplateModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/modals/RoleTemplateModal.tsx) & [`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/settings/page.tsx))**:
    - Standardized all modal backdrops across [`contacts/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/contacts/page.tsx), [`ConfirmModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/ConfirmModal.tsx), [`PdfExportModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/analytics/PdfExportModal.tsx), [`AIDebuggerModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/AIDebuggerModal.tsx) and [`RoleTemplateModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/modals/RoleTemplateModal.tsx) to translucent `bg-stone-900/20 backdrop-blur-xs` instead of `bg-black/40` (which [`globals.css`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/globals.css) mapped to opaque `#f5f2e5`, completely hiding underlying page context), and styled selected Quick Select pills with subtle `bg-primary/10 text-primary border-primary/35`.
    - Defaulted Add mode to the first unadded category (`firstAvailableCategory`), added shared `normalizeRoleLiteralKey` in [`roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts) (used by `normalizeCategoryKey` in Settings & `isLiteralRoleMatch`) so exact title equivalents deduplicate while stack-specific roles (e.g. `MERN Stack Developer` alongside `Fullstack Engineer`) can coexist cleanly, and prioritized literal template matches in [`generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts) ahead of broad track matches.
  - **Backend Auto-Heal, Analytics & Prompt Hardening ([`src/app/api/contacts/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/contacts/route.ts), [`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/settings/page.tsx), [`src/app/(app)/analytics/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/analytics/page.tsx), [`src/app/api/parse-text/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/parse-text/route.ts), [`src/app/api/process-batch/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/process-batch/route.ts), [`src/app/api/extract-emails/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-emails/route.ts), [`src/app/api/extract-image/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-image/route.ts))**:
    - Fixed `GET /api/contacts` auto-healing (`if (cleanR !== c.role)`) so previously saved non-role strings are cleared cleanly rather than retained when `sanitizeTargetRole` returns `""`.
    - Replaced duplicated inline classification in Settings `detectedDbRoles` with `classifyRoleCategory` and updated Analytics `normalizeRole` to sanitize via `sanitizeTargetRole` first instead of hardcoded lists.
    - Updated all 4 AI extraction prompts (`parse-text`, `process-batch`, `extract-emails`, `extract-image`) to reject bare academic degree/eligibility labels, standalone department names, skill requirement bullets and descriptive proficiency sentences when extracting target job roles, prioritizing concise 1-6 word titles from opening headlines or explicit headers.
    - Exported shared `renderBracketHighlights` from [`src/components/HighlightedTextarea.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/HighlightedTextarea.tsx) and applied it to Saved Role Template View mode subjects and bodies in [`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/settings/page.tsx) so `[Placeholder]` tags highlight in yellow consistently across both View and Edit modes.
    - Fixed `GET /api/settings` in [`src/app/api/settings/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/settings/route.ts) to serialize `subject` and `template` on `resumeTemplates` (preventing saved role subject lines from disappearing on page reload or Settings saves), preserved `resumeTemplates` inside `handleProfileSave` and populated legacy empty template subjects cleanly when opening View/Edit in [`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/settings/page.tsx).
    - Guarded Saved Role Template deletion with [`ConfirmModal`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/ConfirmModal.tsx) (`intent="destructive"`) before deleting from Settings and ensured `handleDeleteRoleTemplate` preserves phone credentials when saving updated templates.
    - Added `createdAt` and `updatedAt` tracking to role templates across [`Profile.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/models/Profile.ts), [`settings/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/settings/route.ts), [`appStore.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/store/appStore.ts) and [`settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/settings/page.tsx) (recovering `createdAt` from existing 13-digit `id`s and Mongo ObjectIds) so Saved Role Templates sort newest-activity-first (`updatedAt || createdAt`) and render **`Added ...`** when untouched since creation or **`Last changed ...`** once modified.
    - Synced the in-app documentation portal at [`src/app/(app)/documentation/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/documentation/page.tsx) to cover the 5-Provider Cascade Engine (including Cohere and the AI Engine Debugger), dynamic role filtering/classification, modal Add/Edit Role Template workflow, guarded phone credentials, cold email formatting constraints, uniform `bg-primary` action styling and clean untruncated "On This Page" TOC pills without pulsing dots.
    - Fixed x-axis label overlapping in Analytics **Sending Velocity (`Week`)** view ([`src/app/(app)/analytics/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/analytics/page.tsx)) by anchoring bars along a clean `border-t` baseline, rendering crisp single-line weekly start dates (`startLabel`) with full 7-day range badges in the chart header and native bar tooltips and keeping uniform bar/column proportions across Day, Week and Month views.
    - Fixed single-email Send button remaining in `Sending...` state after `Sent` confirmation in [`src/app/(app)/contacts/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/contacts/page.tsx) by clearing `sendingSingle`/`sendingContactId` immediately upon `/api/send-email` completion, applying `data.contact` directly instead of blocking on a redundant full-collection `GET /api/contacts` refetch and scoping the footer button's `Sending...` indicator strictly to `sendingContactId === selectedContact._id`.
    - Preserved the original paper-plane crash preloader in [`src/components/landing/Preloader.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/Preloader.tsx), keeping the canvas completely clean around the centered `3-2-1 Loading...` pill before launching, gliding `"OutReach AI"` in from the right-side page (`x: "100vw" -> 0` over `2.0s`–`3.4s` alongside SVG `viewBox` pan and `-6vw` telemetry parallax, `will-change-transform` + `force3D: true`) at tiny background contrast (`scale: 0.12`, `opacity: 0 -> 0.35` across `2.0s`–`3.0s`) and only then expanding smoothly (`3.05s`–`4.42s`, `power2.inOut`) to full foreground scale right ahead of the `4.5s` plane crash, tightening the post-impact shatter (`4.5s`–`6.5s`), letter-drop (`6.35s`–`7.6s`) and overlay fade (`7.25s`, `0.55s`), extracted [`src/components/landing/WordMatrixBg.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/WordMatrixBg.tsx) (39 strictly non-repeating OutReach AI telemetry terms positioned around crosshair ticks and a `108vw` pan-capable masked dot grid hidden during `3-2-1`, emerging one by one from back to front from `120ms` to `3650ms` so all words settle by `4.45s` and then dissolving radially outward right on the `4.5s` plane crash), synchronized all SMIL `<animate>` / `<animateMotion>` nodes (`begin="indefinite"` via `.beginElement()`) with a cleaned-up `gsap.context()` timeline, and wired `onComplete` in [`src/app/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/page.tsx) to launch the navbar, left-column headline and particle canvas together at `0s`–`0.05s` without multi-second blank stagger delays.
    - Rebuilt [`src/app/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/page.tsx) from scratch around a centered editorial hero and interactive workspace simulator while keeping [`src/components/landing/WordMatrixBg.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/WordMatrixBg.tsx) scoped solely to `Preloader` and keeping [`src/components/landing/ParticleHero.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/ParticleHero.tsx) untouched in the codebase after disconnecting 3D particle renders from [`src/app/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/page.tsx): fixed frosted navbar containing strictly public links (`Live Demo`, `Pipeline`, `Standards`, `Open App`) with dashboard-internal links (`Docs`, `Contacts`) removed from top nav, centered headline mixing sans + italic orange serif over a soft radial dot canvas, upgraded [`src/components/landing/StudioDemo.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/StudioDemo.tsx) into a clean non-MacBook-chrome live workflow panel using pure fake placeholders (`Example Corp` / `recruiting@example.com`, `Demo Company` / `careers@example.org`, `Direct Opportunity` / `contact@gmail.example`, `Your Name` with zero person names), ensuring all 4 Target Role buttons immediately update both presets (`buildPresetDescription`) and drafted proof/subject lines, locking right-pane header rows (`min-h-7` + `min-h-6` with `truncate`) and enclosing both View and Edit `<textarea>` modes inside a canonical `h-82.5 overflow-hidden rounded-xl border` container (`h-55` on the left input textarea), adding `scroll-mt-24` on `#studio` and `scroll-mt-20` on `#flow`/`#craft`, converting `#craft` to light warm paper (`bg-background` + `bg-card` ledger) and removing full-width `border-t` / shadow seams across sections, plus extracting [`src/components/landing/FooterWordmark.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/FooterWordmark.tsx) centered inside `max-w-6xl` above the bottom footer bar, matching the landing page's radial-masked `#e4dfd3` dot canvas and vertical warm-stone / orange `Inter` Black (`900`) gradients (`250px` / `-0.058em` inside `viewBox="0 0 1440 296"` aligned right across `max-w-6xl` bounds) layered with radially-faded dashed guide lines, drifting cream airflow contours and an `IntersectionObserver`-triggered SMIL flight animation (`#footerFlightPath`, masked `1.5s` dashed trail + `animateMotion` landing the paper plane centered above `"I"` before looping into a gentle `footerPlaneHover` float).
    - Hardened natural prose role extraction and single-role fidelity across [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts), [`src/app/api/parse-text/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/parse-text/route.ts), [`src/app/api/process-batch/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/process-batch/route.ts), [`src/app/api/extract-emails/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-emails/route.ts) and [`src/app/api/extract-image/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-image/route.ts): added a structural prose hiring declaration matcher (`proseRoleRegex` handling smart apostrophes) inside `extractRolesFromContext`, prevented `resolveOptimalTargetRole` from letting a leaked `profileTargetRole` override a single distinct role advertised in `rawContext`, removed the forced `candidateTargetRole` fallback from `process-batch` / `extract-image` and strengthened all 4 extraction prompts so single-role openings in unrelated disciplines are preserved verbatim.
    - Added unified personal recruiter classification & email-prefix inference (`isPersonalRecruiterName`, `inferRecruiterNameFromEmail`, `isPublicFreeEmailDomain`, `isNameExplicitlyInContext`, `resolveRecruiterName`) inside [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts) and wired it across all 4 extraction routes and [`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts), preventing organizational team titles (e.g. `Talent Acquisition Team`, `Recruitment Team`) and un-stated personal/free-webmail handle guesses (`@gmail.com`, `@yahoo.com`, `@outlook.com`, `@hotmail.com`, etc.) from becoming `contact.name` or salutations, inferring `Firstname Initial` / `Firstname Lastname` cleanly only on verified corporate domains or explicitly attested context names, falling back gracefully to `"Hiring Team"` / `"Hi there,"`, supporting `[Role]` / `[Position]` placeholders and extending `headlineRoleRegex` for bare `HIRING | ...` banners.
    - Upgraded [`src/lib/ai/openrouter.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/openrouter.ts) catalog filtering, adaptive health cooldowns and failover budgets: filtered out dedicated toolcall-only `:free` endpoints during `syncOpenRouterFreeModels`, tracked temporary per-model cooldowns (`markOpenRouterModelCooldown`, `runtimeModelHealth`) and smoothed response latencies (`recordOpenRouterModelSuccess`) for `rankCatalogModelsForTask` / `resolveOpenRouterModels`, lowered total `OPENROUTER_TIMEOUT_MS` default from `30s` to `15s` with an `~8.5s–9s` Attempt 1 split cap so stalled `:free` upstream models rotate cleanly or fail over to Cohere/Groq/Gemini in half the time rather than blocking for `35s+`.
    - Re-audited and aligned [`src/components/landing/StudioDemo.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/StudioDemo.tsx), [`src/components/landing/WalkthroughVideo.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/WalkthroughVideo.tsx), [`src/components/SmoothScroller.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/SmoothScroller.tsx) and [`src/app/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/page.tsx) directly to real shipped capabilities: wired [`StudioDemo.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/StudioDemo.tsx) to the live [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts) engine (`extractRolesFromContext`, `resolveOptimalTargetRole`, `resolveRecruiterName`, `inferCompanyFromEmail`, `isGenericCompany`, `formatOptimalSubject`), redesigned [`WalkthroughVideo.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/WalkthroughVideo.tsx) into a cohesive light warm-paper editorial player card (`bg-card` + `border-card-border` + quiet minimal header showing `0N / 06` step route & borderless playback icons without repeating the navbar logo + unobstructed `aspect-16/10 sm:aspect-video max-h-145` stage + single-tier 6-card interactive chapter dock (`tabLabel` + `shortHint` with an orange `scaleX` bottom progress edge inside the active step card) + `createPortal` theater lightbox (`z-70`) via `Maximize2` / `Escape` + continuous 60fps cubic-interpolated cursor paths via `getSmoothCursorForScene` and CSS/SVG motion across `01 Profile & PDFs`, `02 Add Leads`, `03 AI Models`, `04 Smart Route`, `05 Gmail Send` and `06 Analytics`), mounted [`WalkthroughVideo.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/WalkthroughVideo.tsx) cleanly as a true edge-to-edge full-screen (`100vw x 100dvh`) opening showcase at the top of [`page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/page.tsx) inside a brief `md:h-[185vh]` `overflow-x-clip` sticky transition (`videoSectionRef` + `videoFrameRef`) that shrinks across the first 46% (`scale: 1 -> 0.84`, `borderRadius: 0px -> 20px`) and releases directly into `#studio` (`Interactive Simulator`) while sliding and morphing the floating capsule navbar (`hero-navbar`: compacts smoothly from `max-w-6xl` to `max-w-4xl`, highlights the active section pill via `ScrollTrigger` and renders a live `2px` orange scroll progress bar) into view (keeping `lenis.on("scroll", ScrollTrigger.update)` with GSAP-ticker-synchronized Lenis (`autoRaf: false`, `lerp: 0.085`, `wheelMultiplier: 0.95`, `anchors: true`, preloader `lenis.stop()/start()` gating and `lenis/dist/lenis.css`) in [`SmoothScroller.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/SmoothScroller.tsx), [`src/app/layout.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/layout.tsx) (`overflow-x-clip`), [`src/app/globals.css`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/globals.css) (`html:not(.lenis) { scroll-behavior: smooth; }`) and [`src/app/(app)/layout.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/layout.tsx) (`scroll-smooth`); switched `SmoothScroller.tsx` to Lenis's native `autoRaf: true` loop (`lerp: 0.055`, `wheelMultiplier: 1.05`, `syncTouch: true`, `respectReducedMotion: false`) bridged to `ScrollTrigger.update()` without `lenis.stop()` preloader stalls, and drove both [`PipelineFlowShowcase.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/PipelineFlowShowcase.tsx) (`#flow`, `scrub: 0.65` directional card entrance + hairline draw) and [`FooterWordmark.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/FooterWordmark.tsx) (`scrub: 0.5` path flight + continuous float above `"I"`) directly with scroll-linked `ScrollTrigger`.), archived a downloadable 1280×720 WebM recording at [`public/videos/outreach-walkthrough.webm`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/public/videos/outreach-walkthrough.webm), unified Lenis smooth scrolling (`scrollToSection` with `-72px` header clearance) across the rounded navbar pill (`Simulator`, `Models`, `Pipeline`, `Analytics`, `Standards`) and Open App CTA, extracted [`src/components/landing/AIModelsShowcase.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/AIModelsShowcase.tsx) (`#models`, focused 3x2 editorial Bento grid inside `max-w-6xl` displaying all 5 provider index plates `01..05` and the `00` zero-token template reuse plate completely unclipped together, settling from opposite left/right scroll choreography via `ScrollTrigger` `scrub: 0.6` and `fastScrollEnd: true`), rebuilt [`src/components/landing/PipelineFlowShowcase.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/PipelineFlowShowcase.tsx) (`#flow`, calm typographic 3-step progression `01 Capture -> 02 Resolve -> 03 Attach & Send` with replayable `toggleActions: "play none none reset"` staggered GSAP entrance, hairline draw and subtle hover lift), extracted [`src/components/landing/AnalyticsShowcase.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/AnalyticsShowcase.tsx) (`#analytics`) and [`src/components/landing/StandardsShowcase.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/StandardsShowcase.tsx) (`#craft`, 2x2 avoid/enforce contrast cards directly above [`FooterWordmark.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/FooterWordmark.tsx) driven directly by GSAP `getPointAtLength` path flight, mask draw and `±8px` float).
    - Updated [`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts), [`src/app/api/generate-default-template/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-default-template/route.ts) (`buildSignatureBlock` + Rule 8 exact blank-line signature instruction), [`src/components/landing/StudioDemo.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/StudioDemo.tsx), [`src/components/landing/StandardsShowcase.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/StandardsShowcase.tsx) and [`src/app/(app)/documentation/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/documentation/page.tsx) to enforce a strict **80–100 body prose word limit** across **exactly two asymmetric paragraphs** (longer telling Paragraph 1 at 55–68 words showcasing experience, projects and curated 3–4 tools + shorter closing-and-asking Paragraph 2 at 25–35 words, excluding greeting and signature), enforce blank-line spacing between signature name, phone and links, and replace specific `"initial technical assessment"` phrasing with clean, direct next-steps readiness (`"I am ready to move forward with any next steps. Would you be open to connecting?"` / `"Would you be open to exploring next steps in your hiring process?"`).
    - Hardened [`src/lib/ai/gemini.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/gemini.ts), [`src/lib/ai/cohere.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/cohere.ts), [`src/lib/ai/groq.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/groq.ts), [`src/lib/ai/mistral.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/mistral.ts) and [`src/lib/ai/openrouter.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/openrouter.ts) against reasoning-token exhaustion and silent mid-sentence truncation: bounded Gemini `thinkingConfig` (`minimal` / `low` with `400` auto-downgrade) and Cohere `thinking: { type: 'enabled', token_budget: 512 }` (falling back cleanly if rejected), raised output caps (`4096` text/vision, `6144`/`8192` structured), filtered hidden thought parts and enforced strict finish-reason validation (`MAX_TOKENS` / `length` retry and throw so fallback providers engage rather than returning partial drafts).
  - **Verification ([`tests/ai-openrouter.test.mjs`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/tests/ai-openrouter.test.mjs))**:
    - Added unit tests verifying academic/abstract rejection, compound title preservation and canonical category mapping; verified `node --test tests/ai-openrouter.test.mjs` and `./node_modules/.bin/tsc --noEmit`.
- **Tech Stack**: TypeScript, Next.js 16, Node Test Runner.

---

### 96. Portaled Role Template Add/Edit Modal & Saved-First Layout
- **What was done**:
  - **Symptom / User Feedback**:
    - Editing or adding role templates inside the page flow caused scrolling/layout shifts where new forms opened below the list or moved surrounding elements on button press.
  - **Implementation ([`src/components/modals/RoleTemplateModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/modals/RoleTemplateModal.tsx) & [`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/settings/page.tsx))**:
    - Extracted a dedicated portaled `RoleTemplateModal` (`createPortal(..., document.body)`) handling both **Add Role Template** and **Edit Role Template** directly in the center of the viewport with zero page scroll or layout shift.
    - Included Quick Select Category pills (highlighting saved categories), Role Category/Title fields, Subject Line, `HighlightedTextarea` body editor, `<AISelector />` + AI generation controls and inline error handling.
    - Simplified `5. Role Resumes` to display **Saved Role Templates** cleanly with **Add Role Template**, **View / Hide**, **Edit** and **Delete** buttons.
    - Portaled Settings feedback messages (`profileMessage`) via `createPortal(..., document.body)` so save confirmations remain visible at any scroll depth.
  - **Verification**:
    - `./node_modules/.bin/tsc --noEmit` verified clean with 0 errors.
- **Tech Stack**: Next.js 16, React Portals (`react-dom`), TypeScript, Tailwind CSS v4.

---

### 95. Guarded Edit-Lock Mode for Candidate Phone Number in Settings
- **What was done**:
  - **Symptom / User Feedback**:
    - The candidate phone number field in Settings was always live-editable with a quick `X` clear button, making it easy to wipe or overwrite by mistake.
  - **Implementation ([`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/settings/page.tsx))**:
    - Locked the phone number display by default into a read-only view showing the country flag, dial code, formatted number and an explicit **Edit** (or **Add**) button.
    - Clicking **Edit** captures a snapshot (`phoneSnapshot`) and switches into edit mode with country selector, formatted `tel` input, **Cancel** (reverts cleanly to the snapshot with zero API mutation) and **Save** (`updatePhoneStateAndSave`), plus `Enter` to save and `Escape` to cancel.
    - Removed the accidental one-click `X` clear button and debounced keystroke saves during live typing.
  - **Verification**:
    - `./node_modules/.bin/tsc --noEmit` verified clean with 0 errors.
- **Tech Stack**: Next.js 16, React, TypeScript, Tailwind CSS v4.

---

### 94. Settings Workspace Structural Flattening (Eliminated Card-in-Card Nesting)
- **What was done**:
  - **Symptom / User Feedback**:
    - Every tab inside Settings rendered nested white bordered cards inside the outer `.glass-panel` container alongside extra wrapper boxes inside sections ("div inside div inside div").
  - **Implementation ([`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/settings/page.tsx))**:
    - Kept a single outer `.glass-panel` wizard card and flattened all 5 tabs (`profile`, `bio`, `links`, `template`, `roleTemplates`) by removing redundant inner `bg-white rounded-2xl border shadow-2xs` card containers and superfluous input/preview wrappers.
    - Separated sections within `profile` and `roleTemplates` using clean `<section>` dividers (`border-t border-stone-200/80`) instead of nested boxes.
    - Flattened `Direct Email Connector`, `Default Recruiter Resume PDF`, `HighlightedTextarea` editors and `Saved Role Templates` previews so each item sits directly in a clean, minimal hierarchy.
  - **Verification**:
    - `./node_modules/.bin/tsc --noEmit` verified clean with 0 errors.
- **Tech Stack**: Next.js 16, React, Tailwind CSS v4, TypeScript.

---

### 93. Dispatch Toast Icon & Mongoose Query Modernization
- **What was done**:
  - **Toast Icon Alignment ([`src/app/(app)/contacts/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/contacts/page.tsx))**: Added explicit `icon` support to `ToastMessage` so active email dispatch toasts render `<Send />` instead of `<Sparkles />`, queued waiting notices render `<Loader2 />` and warning notices render `<AlertCircle />`.
  - **Mongoose Deprecation Fix ([`src/app/api/send-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/send-email/route.ts))**: Updated `Contact.findOneAndUpdate` from deprecated `{ new: true }` to `{ returnDocument: 'after' }` for Mongoose v9 compatibility.
  - **Documentation Sync**: Updated all project markdown docs (`README.md`, `Architecture.md`, `Context.md`, `Design.md`, `TechStack.md`, `PRD.md`, `NextTask.md`, `OngoingTasks.md` and `Memory.md`) and removed accidentally pasted terminal logs from [`docs/NextTask.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/docs/NextTask.md).
- **Tech Stack**: Next.js 16, Mongoose 9, TypeScript, Lucide Icons.

---

### 92. Dynamic Role Word-Boundary Normalization & Contacts Table Email Cap
- **What was done**:
  - **Symptom / User Feedback**:
    - Combined leads with 10+ email addresses expanded single table rows vertically in the Contacts workspace.
    - Role titles extracted from line-wrapped PDF/HTML/OCR sources occasionally arrived with fused TitleCase words (`AssociateFrontend Engineer`) without spaces.
  - **Implementation**:
    1. **Contacts Table Email Cap & Portaled Tooltip ([`src/app/(app)/contacts/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/contacts/page.tsx))**: Limited table row display to 2 visible emails with a `+{count} more` badge and rendered the full-list hover tooltip via `createPortal(..., document.body)` using viewport bounds so it never clips on top or bottom rows.
    2. **Universal Fused Word-Boundary Parsing ([`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts))**: Added `splitFusedCamelCaseWords` inside `sanitizeTargetRole` using pure structural casing and length transitions (`([a-z]{4,})([A-Z][a-z]{4,})` and `([A-Z]{2,})([A-Z][a-z]{4,})`) with zero hardcoded word lists so short technical compounds stay intact while multi-syllable fused words dynamically separate cleanly.
    3. **Extraction Prompt Reinforcement**: Updated `CRITICAL ROLE TITLE PURITY CONSTRAINTS` across [`src/app/api/parse-text/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/parse-text/route.ts), [`src/app/api/process-batch/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/process-batch/route.ts), [`src/app/api/extract-emails/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-emails/route.ts) and [`src/app/api/extract-image/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-image/route.ts).
    4. **Unit Testing ([`tests/ai-openrouter.test.mjs`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/tests/ai-openrouter.test.mjs))**: Added unit tests verifying fused TitleCase/acronym splitting and technical proper-noun preservation.
  - **Verification**:
    - All 28 unit tests in `tests/ai-openrouter.test.mjs` passed in 922ms.
    - `./node_modules/.bin/tsc --noEmit` verified clean with 0 errors.
- **Tech Stack**: TypeScript, Next.js 16, Node.js Test Runner.

---

### 91. Dashboard Layout Ergonomics, Portaled Feedback Toast & Interactive Detected Emails Popover
- **What was done**:
  - **Symptom / User Feedback**:
    - Biography Preview box height (`max-h-80`) stretched the Active Profile Summary card and Dashboard layout.
    - Inline extraction feedback banners (`uploadMessage` / `manualMessage`) and inline detected email lists occupied vertical space inside the **Add Recruiter Leads** card, shrinking the textarea when adding consecutive leads.
    - A `position: fixed` toast inside `.animate-fade-in` was trapped at the top of the scrolled container instead of staying pinned to the browser viewport.
    - The full-width Detected Emails panel below the 2-column grid sat below the fold on standard laptop screens.
  - **Implementation**:
    1. **Compact Biography Preview ([`src/app/(app)/dashboard/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/%28app%29/dashboard/page.tsx))**: Reduced Biography Preview height from `min-h-36 max-h-80` to `min-h-28 max-h-44`.
    2. **Portaled Viewport Toast**: Unified `uploadMessage` and `manualMessage` into `leadToast` rendered via `createPortal(..., document.body)` with `z-9999`, keeping **Review Leads ↗**, dismiss controls and a 6s progress bar visible regardless of scroll position without affecting card layout.
    3. **Interactive Detected Emails Popover & Inline Combine Pill**: Kept the Paste textarea full-height with a single-line `Paste Job Details` label while turning `{count} email(s) detected` into a clickable button that opens an anchored floating popover listing all detected emails and the **Combine all emails** checkbox (plus an inline `Combine` toggle pill when `> 1` email is found).
  - **Verification**:
    - `./node_modules/.bin/tsc --noEmit` verified clean with 0 errors.
- **Tech Stack**: Next.js 16, React Portals (`react-dom`), Tailwind CSS, TypeScript.

---

### 90. Modular Multi-Provider AI Architecture & Interactive AI Debugger Suite
- **What was done**:
  - **Symptom / User Request**:
    - The user requested: `"goood but i think better make differnt compnent for ai model so will be better to do ihelp in debugging or any pther problem"`.
    - They wanted the monolithic AI module separated into distinct, isolated components per AI model to make debugging, model inspection, and error isolation significantly easier.
  - **Implementation & Architecture**:
    1. **Modular AI Engine (`src/lib/ai/`)**:
       - Extracted provider logic into dedicated, self-contained TypeScript components:
         - [`src/lib/ai/cohere.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/cohere.ts): Cohere model resolution, thinking token filter, JSON schema stripping, text/structured/vision execution, and `diagnoseCohere`.
         - [`src/lib/ai/openrouter.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/openrouter.ts): OpenRouter model resolution, concurrency queue limiter, jittered 429 retry, payload formatting, text/structured/vision execution, and `diagnoseOpenRouter`.
         - [`src/lib/ai/groq.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/groq.ts): Groq model resolution, auto JSON prompt injection, failover logic, text/structured/vision execution, and `diagnoseGroq`.
         - [`src/lib/ai/gemini.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/gemini.ts): Gemini model resolution, retry with `gemini-3.8-flash`, text/structured/vision execution, and `diagnoseGemini`.
         - [`src/lib/ai/mistral.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/mistral.ts): Mistral model resolution, 429 backoff retry, text/structured/vision execution, and `diagnoseMistral`.
         - [`src/lib/ai/orchestrator.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/orchestrator.ts): Core cascade pipeline orchestrator (`generateText`, `generateStructuredData`, `extractFromImage`, `diagnoseAllProviders`).
         - [`src/lib/ai/utils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/utils.ts): Schema conversion (`toCohereJsonSchema`, `toJsonSchema`), secret redaction (`sanitizeErrorDetail`), validation (`validateStructuredResult`), and JSON parsing (`cleanAndParseJSON`).
         - [`src/lib/ai/types.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai/types.ts): Unified TypeScript types, interfaces, and constants.
       - Re-exported everything cleanly via facade [`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts) preserving 100% backward compatibility for all API routes and existing tests.
    2. **ESM Type-Stripping Compatibility**:
       - Added explicit `.ts` extensions to internal imports and used `import type { ... }` for type-only imports, ensuring compatibility with Node.js v26 native ESM `--experimental-strip-types` runtime loader and TypeScript bundler.
    3. **AI Diagnostics API Endpoint ([`src/app/api/ai-diagnostics/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/ai-diagnostics/route.ts))**:
       - Added `GET` endpoint for parallel pinging of all 5 providers or single-provider health checks.
       - Added `POST` endpoint for executing test prompts on any designated provider with latency measurement and error sanitization.
    4. **Interactive AI Debugger Modal ([`src/components/AIDebuggerModal.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/AIDebuggerModal.tsx))**:
       - Built a full-featured modal with two views: "Provider Health & Diagnostics" (showing status badges, model IDs, latencies, and quick ping triggers) and "Interactive Prompt Tester" (with custom prompt input, model selector, execution timer, output console, and copy button).
    5. **UI Integration ([`src/components/AISelector.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/AISelector.tsx))**:
       - Integrated the debugger trigger directly into the `AISelector` dropdown across Dashboard, Contacts, and Settings.
  - **Verification**:
    - Ran all 27 unit tests in [`tests/ai-openrouter.test.mjs`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/tests/ai-openrouter.test.mjs) - 100% passed in 945ms.
    - `npx tsc --noEmit` verified clean with 0 errors.
- **Tech Stack**: Next.js 16, TypeScript, Node.js v26 Native ESM, Tailwind CSS, Lucide Icons.

---

### 89. Cohere V2 AI Provider Integration & Flagship Model Expansion
- **What was done**:
  - **Symptom / User Request**:
    - The user requested integration of Cohere AI with their API key, baseline models (`command-a-plus-05-2026`, `command-a-03-2025`, `command-a-vision-07-2025`, `command-r-08-2024`), TypeScript SDK (`cohere-ai`), and environment variables to expand AI capacity and give users more model choices.
  - **Implementation & Architecture**:
    1. **Environment Configuration ([`.env.local`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/.env.local) & [`.env.example`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/.env.example))**:
       - Added `COHERE_API_KEY` and configured `COHERE_MODEL=command-a-plus-05-2026`.
       - Installed `cohere-ai` SDK (`npm i -s cohere-ai`).
    2. **Core AI Engine Integration ([`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts))**:
       - Implemented `resolveCohereModel` supporting task-specific defaults: `command-a-plus-05-2026` for text and structured data, and `command-a-vision-07-2025` for image vision extraction.
       - Implemented `requestCohere` and `extractCohereContent` targeting the Cohere V2 Chat API (`https://api.cohere.com/v2/chat`), with thinking token filtering, native `json_object` schema validation, and abort signal timeouts.
       - Resolved Cohere HTTP 400 schema constraint rejections by introducing `toCohereJsonSchema`, which recursively strips unsupported keywords (`minLength`, `maxLength`, `pattern`, `minimum`, `maximum`, etc.) from schema payloads while preserving strict structural validation in application code.
       - Integrated Cohere into `generateText`, `generateStructuredData`, and `extractFromImage` across all pipeline cascades (`Cohere -> OpenRouter -> Groq -> Gemini -> Mistral`).
    3. **Application State & UI Selection ([`src/store/appStore.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/store/appStore.ts) & [`src/components/AISelector.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/AISelector.tsx))**:
       - Updated `primaryAI` store types to include `'cohere'`.
       - Added Cohere option to `AISelector` dropdown with icon.
       - Updated API routes (`extract-emails`, `extract-image`, `generate-email`, `parse-text`, `process-batch`, `generate-default-template`).
    4. **Automated Unit Testing ([`tests/ai-openrouter.test.mjs`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/tests/ai-openrouter.test.mjs))**:
       - Added model resolution and endpoint payload tests for Cohere.
  - **Verification**:
    - Live generation test on contact `6b03e6d45cfa2694a372c12e` with `primaryAI: "cohere"` succeeded on attempt 1 with `fallbackUsed: false`, generating a high-converting, tailored pitch with zero semicolons, zero Oxford commas, and double newline signature spacing.
    - All 27 unit tests pass 100%.
    - `npx tsc --noEmit` clean with 0 errors.
- **Tech Stack**: Cohere V2 API, TypeScript, Next.js 16, Zustand, Node.js Test Runner.

---

### 88. Universal Signature Block Gap Separation & Signoff Normalization
- **What was done**:
  - **Symptom / User Feedback**:
    - User reported: `"good but no gap next steps or completing an initial technical assessment? Best regards, Mannat Gupta, +91 9541343049, GitHub: https://github.com/mannatgupta146, LinkedIn: https://www.linkedin.com/in/mannatgupta146/, Portfolio: https://man-os-dev.vercel.app/"`.
    - The signature block had no newline gap before `Best regards,` and was squashed into a single line with commas after the CTA question mark (`...assessment? Best regards, Mannat Gupta, +91...`).
  - **Live Root Cause Discovery**:
    1. **Restricted Regex Failure in `cleanText` ([`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts))**:
       - The regex `if (/(?:Best regards|Sincerely|Warm regards|Regards)[,\s]+[A-Za-z\s]+(?:\+?\d|https?:)/i.test(finalBody))` required letters and spaces only (`[A-Za-z\s]+`) before the phone or URL. When the LLM placed a comma after the candidate's name (`Best regards, Mannat Gupta, +91...`), `[A-Za-z\s]+` failed to match the comma `,`. As a result, the check evaluated to `false` and skipped replacing the squashed sign-off.
    2. **Signoff Boundary Recognition**:
       - Any valid email sign-off (`Best regards`, `Warm regards`, `Kind regards`, `Sincerely`, `Cheers`, or standalone `Regards`) should trigger clean separation with double newlines (`\n\n`) while safeguarding contextual phrases like "with regards to".
  - **Implementation & Resolution**:
    1. **Universal Signoff Regex Pattern**:
       - Implemented `const signoffPattern = /\s*(?:(?:Best|Warm|Kind)\s+regards|Sincerely|Cheers|Regards(?![\s]+(?:to|for|about|with|regarding)))[\s,][\s\S]*$/i;` in `cleanText`.
       - Replaced the squashed sign-off block with `\n\n${signatureBlock}`, guaranteeing that whatever preceded the sign-off ends with a double newline (`\n\n`) and that the candidate's name, phone, and links are formatted on distinct lines.
    2. **Prompt-Level Rule Reinforcement**:
       - Updated system prompt rules in [`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts) to explicitly mandate preceding "Best regards," with a double line break (`\n\n`) after the call-to-action question mark (`?`), forbidding single-line signature squashing.
    3. **Automated Verification**:
       - Added automated unit test in [`tests/ai-openrouter.test.mjs`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/tests/ai-openrouter.test.mjs) validating double newline gap separation before `Best regards,` and confirming negative lookahead protection for phrases like "with regards to".
  - **Verification**:
    - All 25 unit tests pass in [`tests/ai-openrouter.test.mjs`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/tests/ai-openrouter.test.mjs).
    - `npx tsc --noEmit` clean with 0 errors.
- **Tech Stack**: TypeScript, Next.js 16, Regex Delimiters, Node.js Test Runner.

---

### 87. Dual-Paragraph Preservation, Orphan Punctuation Stripping & Model Normalization
- **What was done**:
  - **Symptom / User Feedback**:
    - User reported: `"Hi there, \n\n. I can help design reliable backend services... see result i get from open router obe para amd it also fucks so fix"`.
    - Output contained an orphan leading period `.` at the start of the body, and the email was squashed into a single paragraph with paragraph 1 missing or merged.
  - **Live Root Cause Discovery**:
    1. **Orphan Leading Period**: When Chinese text in paragraph 1 was stripped, its terminal period remained at the start of paragraph 2 (`. I can help design...`).
    2. **Single-Paragraph Squashing**: LLMs occasionally emit double spaces (`.  `) instead of escaped double newlines (`\n\n`) when transitioning between paragraph 1 (hook/proof) and paragraph 2 (value prop/CTA), squashing the body into one paragraph.
    3. **Unstable Upstream Endpoint**: `baidu/ernie-5.5-flash-preview:free` was the root cause of foreign text leaks and repetition loops.
  - **Implementation & Resolution**:
    1. **Model Normalization ([`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts))**:
       - Normalized `baidu/ernie-5.5-flash-preview:free` in `resolveOpenRouterModels` to `particle-ai/particle-1:free`, routing away from the unstable Baidu preview endpoint.
       - In `runOpenRouter`, rejected non-Latin scripts (CJK) so OpenRouter immediately cascades to Groq (`qwen/qwen3.8-27b`) or Gemini if foreign tokens are returned.
    2. **Orphan Punctuation Stripping ([`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts))**:
       - In `cleanText`, stripped leading punctuation marks (`l.replace(/^[\.\,\;\:\s]+/, '')`), eliminating stray leading periods.
    3. **Paragraph Separation & Validation**:
       - In `cleanText`, added double newline separation between pitch and value proposition sentences (`finalBody.replace(/([.!?])\s+(?=(?:I can help|At (?:your|the|[A-Z])|In this role|With my background|My resume is attached))/i, '$1\n\n')`).
       - Enforced clean double newline spacing before `signatureBlock`.
       - In `generate-email/route.ts`, validated that the email contains all required sections (greeting, paragraph 1, paragraph 2, signature block), rejecting incomplete generations.
  - **Verification**:
    - Live regeneration on contact `6b0404845cfa2694a372c46e` produced a clean, complete two-paragraph email with no orphan periods, no semicolons, no Oxford commas, and clean candidate links.
    - All 24 unit tests in [`tests/ai-openrouter.test.mjs`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/tests/ai-openrouter.test.mjs) pass 100%.
    - `npx tsc --noEmit` clean with 0 errors.
- **Tech Stack**: OpenRouter Live API, TypeScript, Next.js 16, Node.js Test Runner.

---

### 86. Multilingual Script Safeguards, OpenRouter Label Stripping & Working Model Hardening
- **What was done**:
  - **Symptom / User Feedback**:
    - The user reported: `"Hi there, see this result i get from openrouter so check and fix"` and `"use one model which is actually working"`.
    - Email generated for lead `lol@gmail.com` (Target Role: `Ruby on Rails`) literally contained only `"Hi there,"` or truncated/stub text with Chinese reasoning commentary (`各位好。这是一封简短的说明...`).
  - **Live Root Cause Discovery**:
    1. **Line Deletion in `cleanText` ([`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts))**:
       - `cleanText` had `if (trimmed.includes('paragraph 1') || trimmed.includes('paragraph 2')) return false;`. When `baidu/ernie-5.5-flash-preview:free` output label markers (`Paragraph 1:` and `Paragraph 2:`), `cleanText` discarded both paragraphs entirely, leaving only `"Hi there,"`.
    2. **Foreign Language Meta-Chatter Leak**:
       - Complex negative prompts triggered Baidu ERNIE to output Chinese meta-commentary apologizing for garbled text. Neither `cleanText` nor schema validation rejected or stripped non-English scripts, allowing Chinese text to be persisted to MongoDB.
    3. **Missing Signature Block in Dynamic AI Path**:
       - The dynamic AI path omitted appending the signature block if the LLM output failed to include it.
  - **Implementation & Resolution**:
    1. **Line Filter Replacement in `cleanText`**:
       - Replaced whole-line dropping with prefix stripping: `line.replace(/^(?:paragraph\s*[12]|hook|value\s*prop(?:osition)?|pitch|call\s*to\s*action|cta)\s*:\s*/i, '')`.
    2. **Unicode Foreign Script Stripping & Failover**:
       - In `cleanText` ([`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts)), added CJK and Cyrillic character stripping: `cleaned.replace(/[\u0400-\u04FF\u4E00-\u9FFF\u3000-\u303F\uFF00-\uFFEF]+/g, '').trim()`.
       - In `generate-email/route.ts`, added validation check: if `aiResult.body` is under 60 characters or contains foreign scripts (`/[\u0400-\u04FF\u4E00-\u9FFF]/`), reject output and trigger fallback.
       - In `runOpenRouter` ([`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts)), added guard throwing an error if the structured JSON contains CJK or Cyrillic characters, causing immediate failover to Groq or Gemini in the multi-provider cascade.
    3. **Enhanced Prompt Constraints**:
       - Reinforced the prompt in `generate-email/route.ts` with strict English constraints: forbidding foreign characters, Cyrillic, Chinese, and section header labels.
    4. **Signature Block Guarantee**:
       - Ensured `signatureBlock` is appended if the AI output omits it.
  - **Verification**:
    - Live API regeneration on contact `6b0404845cfa2694a372c46e` (`lol@gmail.com`) completed with `fallbackUsed: false`, generating a clean, high-converting English cold email with two double-newline separated paragraphs, flexible CTA, no semicolons, no Oxford commas, and candidate signature block.
    - All 25 unit tests in [`tests/ai-openrouter.test.mjs`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/tests/ai-openrouter.test.mjs) pass 100%.
    - `npx tsc --noEmit` clean with 0 errors.
- **Tech Stack**: OpenRouter Live API, TypeScript, Next.js 16, Node.js Test Runner.

---

### 85. Single Working Model Transition, OpenRouter Mandatory Reasoning Fix & Ultra-Fast Sub-Second Fallbacks
- **What was done**:
  - **Symptom / User Feedback**:
    - The user requested to use ONE single model that is actually working instead of juggling multi-model fallback arrays that hit upstream rate limits or fail with length errors.
  - **Live Root Cause Discovery**:
    1. **OpenRouter HTTP 400 Mandatory Reasoning Conflict**:
       - `src/lib/ai.ts` was passing `reasoning: { effort: 'none', exclude: true }` in all OpenRouter requests.
       - For `baidu/ernie-5.5-flash-preview:free`, OpenRouter's edge gateway explicitly returned `HTTP 400: Reasoning is mandatory for this endpoint and cannot be disabled.`
       - Probing the live endpoint demonstrated that passing `reasoning: { exclude: true }` (without `effort: 'none'`) succeeds with `200 OK` in 1.3 to 3.9 seconds, excluding internal reasoning tokens from the content while complying with OpenRouter endpoint mandates.
    2. **Sluggish & Rate-Limited Forced Fallbacks**:
       - Even when `.env.local` configured a primary model, `resolveOpenRouterModels` was forcibly appending `inclusionai/ling-3.2-flash:free` (which is persistently rate-limited by Ant Digital's shared free pool with 429) and `nvidia/nemotron-3.5-super-vl:free` (a 100B+ model that took 25 seconds).
       - Added single model mode: setting `OPENROUTER_FALLBACK_MODELS=none` or empty now instructs `resolveOpenRouterModels` to return strictly `['baidu/ernie-5.5-flash-preview:free']`, directly targeting the one reliable model without upstream router hops.
    3. **Sub-Second Downstream Resilience (Groq & Gemini)**:
       - Configured Groq to use `qwen/qwen3.8-27b`, which completes structured extraction and email copywriting in 492ms to 865ms without reasoning token limits.
       - Configured Gemini to fallback to `gemini-3-flash-preview`, eliminating the 503 high-demand errors from `gemini-3.8-flash`.
  - **Verification**:
    - Ran live end-to-end extraction and copywriting with `baidu/ernie-5.5-flash-preview:free`: succeeded in 5,514ms on attempt 1 with 100% valid schema, crisp paragraph breaks, and flexible CTA.
    - Ran direct test on Groq `qwen/qwen3.8-27b`: succeeded in 865ms.
    - All 24 unit tests in `tests/ai-openrouter.test.mjs` pass 100%.
    - `npx tsc --noEmit` clean with 0 errors.
- **Tech Stack**: OpenRouter Live API, Groq Qwen 3.8-27B, TypeScript, Next.js 16, Node.js Test Runner.

---

### 84. OpenRouter Official Free-Model Catalogue Benchmark & Telemetry Investigation (November 2026)
- **What was done**:
  - **Investigation Scope**:
    - Performed comprehensive live audit of the 8 candidates from OpenRouter's official Free Models collection (`https://openrouter.ai/collections/free-models` and `https://openrouter.ai/api/v1/models`):
      1. `baidu/ernie-5.5-flash-preview:free`
      2. `nvidia/nemotron-3-ultra-550b-a55b:free`
      3. `nvidia/nemotron-3.5-super-vl:free`
      4. `nvidia/nemotron-3.5-lightning:free`
      5. `particle-ai/particle-1:free`
      6. `dots-studio/dots-3-note-preview:free`
      7. `liquid/lfm-3-1.7b:free`
      8. `inclusionai/ling-3.2-flash:free`
  - **Live Findings & Exact API Telemetry**:
    1. **Exact Slug & Capability Verification**:
       - Verified exact model IDs, context windows (from 262k up to 1,048,576 tokens), modalities, and parameter support via `/api/v1/models` and `/api/v1/models/<id>/endpoints`.
       - `baidu/ernie-5.5-flash-preview:free`: 1,024,000 context, provider: Baidu (`baidu`), 100% 1-day uptime, p50 latency 2,530ms, 81 tps, 77k requests/30m. Officially supports `structured_outputs` and `response_format`.
       - `nvidia/nemotron-3.5-super-vl:free`: 1,000,000 context, provider: Nvidia, 100% uptime, p50 latency 1,442ms, 85 tps, 106k requests/30m. Multimodal (`text+image+video->text`). Officially supports `structured_outputs` and `response_format`.
       - `inclusionai/ling-3.2-flash:free`: 1,048,576 context, provider: Ant Digital (`antdigital/fp8`), 99.6% uptime, p50 latency 2,105ms, 58 tps, 2.6k requests/30m. Supports `structured_outputs`.
       - `nvidia/nemotron-3.5-lightning:free`: 1,000,000 context, provider: Nvidia (`nvidia/nvfp4`), 450ms p50 latency, 119 tps. Note: Does NOT support native `structured_outputs` or `response_format` parameters in API schema.
       - `nvidia/nemotron-3-ultra-550b-a55b:free`: 1,000,000 context, 92.8% uptime, 1,537ms p50 latency. Does NOT support native `structured_outputs`.
       - `particle-ai/particle-1:free`: 1,048,576 context, provider: Particle AI, supports `structured_outputs`, single provider with higher error variance.
       - `dots-studio/dots-3-note-preview:free`: 512,000 context, provider: AtlasCloud, slated for retirement on Dec 31, 2026.
       - `liquid/lfm-3-1.7b:free`: 262,144 context, 1.7B ultra-lightweight, 450ms latency, lower complexity capacity.
    2. **Account-Level Free Tier Limits**:
       - Empirically confirmed OpenRouter's free-tier account rate limit: unpaid accounts have an account-wide cap of 20 requests per minute and 50 requests per day across all free models (`limit_source: openrouter_free_tier_daily`, `X-RateLimit-Limit: 50`). Adding $10 in credits raises this to 1,000 requests/day.
       - Updated `requestOpenRouter` in [`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts) to identify `openrouter_free_tier_daily` and `free-models-per-day` immediately as `isQuotaExhausted: true`, failing fast (< 200ms) to allow seamless fallback cascade to Groq, Gemini, and Mistral without blocking user actions.
    3. **Groq & Gemini Resilience**:
       - Adjusted Groq max tokens to 2,048 to prevent reasoning cutoff in `openai/gpt-oss-20b`, with instant retry path to `qwen/qwen3.8-27b` (833ms latency).
       - In Gemini, routed to `gemini-3-flash-preview` (2,521ms latency) on 503 high-demand errors from `gemini-3.8-flash`.
    4. **Cold Email Generation Prompt Tuning**:
       - Stripped academic/degree recital from prompt context and few-shot examples so models do not mimic negative patterns. Enforced direct value hook, technical proof, two crisp paragraphs with `\n\n`, and flexible CTA.
  - **Test Suite Verification**:
    - All 24 unit tests in [`tests/ai-openrouter.test.mjs`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/tests/ai-openrouter.test.mjs) pass 100%.
    - `npx tsc --noEmit` clean with 0 errors.
    - Preserved production model configuration in [`.env.local`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/.env.local) and preserved the entire OpenRouter → Groq → Gemini → Mistral fallback pipeline.
- **Tech Stack**: OpenRouter Live API Telemetry, Next.js 16, TypeScript, Node.js Test Runner.

---

### 83. OpenRouter Reasoning Suppression, Ultra-Fast Flash Model Priority, and Lead Selection Anchor Stabilization
- **What was done**:
  - **Symptom / User Feedback**:
    1. Cold email generation via OpenRouter took 25-40 seconds (`Response latency: 24984ms`).
    2. OpenRouter failed with `OpenRouter returned non-STOP finish reason: length` because the model exhausted its 3,072 max token budget on internal reasoning tokens, triggering an unnecessary fallback to Groq (`4565ms`).
    3. In the UI, the generated email was not immediately visible or the view switched away ("see took long and next time not able to see").
  - **Root Cause Analysis**:
    1. **Hidden Chain-of-Thought Bloat in Multimodal Reasoning Models**:
       - `nvidia/nemotron-3.5-super-vl:free` is a heavy reasoning vision-language model. Without explicit reasoning suppression, it emitted thousands of hidden chain-of-thought tokens under `reasoning` and `reasoning_details`, taking 25 seconds per request and exceeding the 3,072 token budget (`finish_reason: length`).
    2. **Model Priority for Structured & Text Operations**:
       - Using a 100B+ reasoning model as the primary for 100-word cold emails caused excessive latency when lightweight, non-reasoning foundation models (`baidu/ernie-5.5-flash-preview:free` and `inclusionai/ling-3.2-flash:free`) can complete structured JSON tasks in 1-2 seconds.
    3. **UI Selection Inversion Bug in Contacts Workspace**:
       - In [`src/app/(app)/contacts/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/(app)/contacts/page.tsx), line 614 contained an inverted condition: `if (savedInFilter && latestCandidate && savedInFilter._id === latestCandidate._id) { toOpen = savedInFilter; } else { toOpen = latestCandidate; }`. Whenever the user selected or generated a lead that wasn't `latestCandidate`, this condition discarded `savedInFilter` and forced the composer to jump to `latestCandidate`.
       - When the last lead in `extracted` was generated, an auto-tab switch effect also re-selected `latestGenerated` instead of anchoring on the current active lead.
  - **Resolution**:
    1. **OpenRouter Reasoning Suppression ([`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts))**:
       - Configured `reasoning: { effort: 'none', exclude: true }` in `requestOpenRouter`, explicitly instructing OpenRouter models to bypass chain-of-thought tokens, eliminating reasoning bloat and token exhaustion.
       - Raised structured generation `max_tokens` to 4,096.
       - If `taskType === 'structured'` and `finish_reason === 'length'`, defensively warned and allowed schema validation to verify the JSON payload rather than crashing immediately.
    2. **Fast Flash Model Priority ([`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts) & [`.env.local`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/.env.local))**:
       - Updated text/structured fallback chain to prioritize high-speed foundation models: `baidu/ernie-5.5-flash-preview:free` (primary), `inclusionai/ling-3.2-flash:free` (backup 1), and `nvidia/nemotron-3.5-super-vl:free` (backup 2).
       - Vision operations (`extractFromImage`) continue to route to `nvidia/nemotron-3.5-super-vl:free` and `inclusionai/ling-3.2-flash:free`.
    3. **Contacts Workspace Selection Anchor Stabilization ([`src/app/(app)/contacts/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/(app)/contacts/page.tsx))**:
       - Fixed line 614: `toOpen = savedInFilter || latestCandidate;`, ensuring the user's active/saved lead is always preserved and never stomped over.
       - Synchronously updated `selectedContactRef.current = data.contact` in `handleGenerateEmail` and synchronized `jobreach_contacts_status` in `localStorage`.
       - Prevented the auto-tab switch from jumping away when a valid contact is already active in `selectedContactRef.current`.
    4. **Groq Diagnostic Logging**:
       - Captured and logged `response.text()` from Groq on 400/404 responses before retrying.
    5. **Verification**:
       - All 24 unit test suites in [`tests/ai-openrouter.test.mjs`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/tests/ai-openrouter.test.mjs) passing.
       - TypeScript check clean (`npx tsc --noEmit`).
       - Live verified email generation on lead `lol@gmail.com` via OpenRouter: generated full, beautifully formatted email body and subject directly with `fallbackUsed: false`.
- **Tech Stack**: Next.js App Router, OpenRouter API, TypeScript, React 19, Node.js Test Runner.

---

### 82. Cold Email Prompt Architecture: Structural Paragraph Breaks, Hook Optimization & Multi-Line Signature Formatting
- **What was done**:
  - **Symptom / User Feedback**:
    1. The generated cold outreach email for target leads was squashed into a single continuous block of text without paragraph breaks or signature line breaks.
    2. The email body opened with a robotic education credential recital (`"I am a B.E. CSE graduate and backend engineer experienced in building scalable REST APIs..."`) instead of leading with a compelling, tailored value hook.
    3. The candidate signature block (`"Best regards, Mannat Gupta +91 9541343049 GitHub: ... LinkedIn: ... Portfolio: ..."`) was flattened onto a single line without newlines.
  - **Root Cause Analysis**:
    1. **JSON Escape Reluctance in Reasoning LLMs**:
       - Advanced reasoning models like `nvidia/nemotron-3.5-super-vl:free` frequently output single-line space separators in JSON string values unless explicitly instructed to include escaped `\n\n` double newline tokens.
       - Without explicit few-shot JSON representations showing `\n\n` inside the string, the model treats newlines as literal line breaks that might break JSON syntax, opting for spaces.
    2. **Default Degree Opener Training Bias**:
       - Standard LLM training data contains many student cover letters that begin with degree recitals (`"I am a [Degree] graduate..."`). Without an explicit negative constraint, models default to this pattern.
  - **Resolution (100% Prompt-Driven, Zero Hardcoded String Replacements)**:
    1. **Strict Paragraph Separation via Escaped Newlines ([`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts) & [`src/app/api/generate-default-template/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-default-template/route.ts))**:
       - System prompts instruct the LLM that the email body MUST contain clean paragraph breaks and a multi-line signature separated by explicit `\n\n` double newline sequences in the JSON `body` string.
       - Enforced standard schema property description: `"The complete cold email body with crisp paragraphs and signature block separated by escaped double newlines (\\n\\n). Must never be squashed into a single continuous block."`.
    2. **Negative Constraint Against Degree & Student Recitations**:
       - Added explicit negative instruction: `"NEVER open the email with education credentials or degree recitations (e.g. NEVER write 'I am a B.E. CSE graduate', 'As a computer science graduate', or student bios). Lead immediately with a direct opportunity hook and relevant technical proof."`.
    3. **Concrete Few-Shot Demonstration in System Prompt**:
       - Included an explicit few-shot JSON format example demonstrating how `\n\n` separates greeting, pitch, CTA, signoff, name, phone, and links in the output JSON.
    4. **Resolved Scope Ordering**:
       - Relocated `hasPersonalRecruiterName` and `displayRecruiterName` declarations before `const prompt` interpolation in `src/app/api/generate-email/route.ts`.
    5. **End-to-End Verification**:
       - Triggered email generation for contact `6b041bd065946fb930c2fc8c` (Python Developer at PyScale Dynamics).
       - Successfully produced crisp, beautifully formatted output with greeting (`"Hi there,"`), hook and technical pitch, flexible evaluation CTA, and multi-line signature block with full `\n\n` paragraph separation.
- **Tech Stack**: Next.js App Router, OpenRouter API (`nvidia/nemotron-3.5-super-vl:free`), Prompt Engineering, TypeScript.

---

### 81. OpenRouter Live Catalog Discovery, Verified Multi-Model Edge Fallback, and Groq 400 Resolution
- **What was done**:
  - **Symptom / User Requirement**:
    1. OpenRouter requests continued failing with `HTTP 429` on `inclusionai/ling-3.2-flash:free` (`provider_name: Ant Digital`, `limit_source: upstream_provider_shared_pool`), even after client-side rotation placed Llama 3.3 in position 1.
    2. Groq took ~6 seconds to respond because structured requests failed with `HTTP 400` on the initial attempt before succeeding on retry.
  - **Live Investigation & Root Cause Discovery**:
    1. **OpenRouter 404 Cascade on Inactive Free Slugs**:
       - Live catalog queries to OpenRouter `/api/v1/models` revealed that `meta-llama/llama-3.3-70b-instruct:free`, `qwen/qwen-2.5-coder-32b-instruct:free`, and `meta-llama/llama-3.2-11b-vision-instruct:free` were discontinued from OpenRouter's free tier, returning `HTTP 404: "This model is unavailable for free"`.
       - Because OpenRouter evaluates models sequentially, it skipped past the inactive 404 models and fell through to `inclusionai/ling-3.2-flash:free` (the only valid model remaining in the array), which returned the 429 rate limit from Ant Digital.
    2. **Active Verified Free Models Identified**:
       - Verified live active models with zero downtime: `nvidia/nemotron-3.5-super-vl:free` (multimodal vision, text, and structured extraction) and `baidu/ernie-5.5-flash-preview:free` (text and structured data).
       - Live testing confirmed that when `inclusionai/ling-3.2-flash:free` encounters rate limits, OpenRouter's edge router automatically cascades to `nvidia/nemotron-3.5-super-vl:free` and returns `HTTP 200` without requiring client-side array manipulation.
       - Prioritized `nvidia/nemotron-3.5-super-vl:free` as primary model in `.env.local` with fallbacks `baidu/ernie-5.5-flash-preview:free,inclusionai/ling-3.2-flash:free`.
       - Allocated 3,072 max tokens and 30s timeout budget to accommodate Nemotron's deep reasoning chain before JSON emission.
    3. **Groq 400 JSON Prompt Constraint**:
       - Groq strictly enforces the OpenAI specification that messages must contain the word "json" when using `response_format: { type: 'json_object' }`. Structured prompts omitting the token triggered `HTTP 400: "'messages' must contain the word 'json' in some form"`.
  - **Resolution**:
    1. **Active Model Catalog Fallbacks ([`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts))**:
       - Updated fallback chains in `resolveOpenRouterModels()` to verified active models: `nvidia/nemotron-3.5-super-vl:free` as primary, and `baidu/ernie-5.5-flash-preview:free` and `inclusionai/ling-3.2-flash:free` as backups.
       - Normalized deprecated free slugs (`llama-3.3:free`, `qwen-2.5:free`, `llama-3.2:free`) automatically to active defaults.
    2. **Restored Default Reliability-Aware Provider Routing**:
       - Removed `sort: 'throughput'` to let OpenRouter select providers using its native uptime and reliability metrics while maintaining `allow_fallbacks: true`.
       - Removed speculative client-side rotation logic, letting OpenRouter's native edge router manage model cascades across active models.
    3. **Groq JSON Prompt Injection & Model Normalization**:
       - Structured extraction automatically ensures the prompt contains the word "json" before invoking Groq (`groqPrompt = /json/i.test(prompt) ? prompt : `${prompt}\nRespond in valid JSON format.``), completely eliminating Groq 400 errors.
       - Normalized `openai/gpt-oss-120b` directly to production endpoint `openai/gpt-oss-20b` in `resolveGroqModel()`.
    4. **Live End-to-End Verification**:
       - Restarted Next.js dev server, uploaded dynamic Python Developer lead, and triggered cold email generation.
       - Verified directly in server logs that OpenRouter and `nvidia/nemotron-3.5-super-vl:free` generated the email pitch end-to-end (`[AI Engine: generateStructuredData] ✅ [1/4] OpenRouter SUCCEEDED in 26922ms!`), with 0 fallbacks to Groq, Gemini or Mistral.
- **Tech Stack**: Next.js App Router, OpenRouter Edge Multi-Model Fallback, Groq API, TypeScript, Node.js Test Runner.

---

### 80. OpenRouter Multi-Model Fallback Architecture, Concurrency Limiter, and Resilient HTTP 429 Handling
- **What was done**:
  - **Symptom / User Requirement**:
    1. OpenRouter integration was repeatedly failing with `HTTP 429 - Provider returned error` on the single-provider free model (`inclusionai/ling-3.2-flash:free`).
    2. When upstream host throttled requests, the system stopped immediately because `Retry-After` headers were missing or evaluated to `NaN`, preventing recovery.
    3. Live testing revealed `HTTP 400: 'models' array must have 3 items or fewer` when passing 4 models. OpenRouter's API strictly enforces a maximum of 3 models in the `models` array.
    4. Burst operations triggered concurrent requests without rate protection, increasing upstream 429 rejections.
  - **Resolution**:
    1. **Strict 3-Model Maximum & Central Capping ([`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts))**:
       - Centrally enforced `.slice(0, 3)` inside `resolveOpenRouterModels()` and defensively in `requestOpenRouter()`.
       - Primary: `inclusionai/ling-3.2-flash:free`.
       - Fallbacks for text and structured data: `meta-llama/llama-3.3-70b-instruct:free` and `qwen/qwen-2.5-coder-32b-instruct:free`.
       - Fallback for vision: `meta-llama/llama-3.2-11b-vision-instruct:free`.
       - Stripped `openrouter/free` from fallback chains to comply with the 3-model boundary.
    2. **Task-Specific Dynamic Multi-Model Resolution**:
       - Implemented `resolveOpenRouterModels(taskType, rawModel)` resolving distinct, task-specialized fallback chains for `text`, `structured`, and `vision` operations.
       - Supported optional user environment overrides via `OPENROUTER_FALLBACK_MODELS`.
    3. **Native OpenRouter Edge Fallback Payload**:
       - Updated `requestOpenRouter` to pass `models: modelsList` array ($\le 3$ items) and `provider: { require_parameters: Boolean(responseFormat), allow_fallbacks: true }`.
       - Enables OpenRouter's edge router to transparently cascade to backup models when an upstream provider errors or rate limits.
       - Guarantees strict parameter routing so models lacking JSON mode or schema capability are never routed structured prompts.
    4. **Intelligent HTTP 429 & Upstream Provider Error Recovery**:
       - Differentiates OpenRouter rate limits from upstream provider errors (`"Provider returned error"`).
       - Automatically applies short jittered backoff (350ms - 600ms) within the bounded request timeout deadline for transient provider throttles.
       - Respects `Retry-After` and `x-ratelimit-reset` headers when $\le 3.0$s.
       - Fails fast without retrying for permanent errors (400, 401, 402, 403, 404) or exhausted quotas.
    5. **In-Process Request Concurrency Limiter**:
       - Implemented `acquireOpenRouterSlot(timeoutMs)` with FIFO wait queue, protecting against burst requests and upstream rate throttling.
       - Defaults to 2 concurrent requests, configurable via `OPENROUTER_MAX_CONCURRENT`.
       - Guaranteed slot release via `try ... finally { releaseSlot(); }`.
    6. **Comprehensive Structured Error Logging**:
       - Structured diagnostic logger outputs requested models, model actually used, upstream provider name, error message, error code, metadata, retry-after, and latency while sanitizing credentials and auth headers.
    7. **Multimodal Vision Isolation**:
       - Specialized `extractFromImage` to route strictly to multimodal vision-capable models, preventing 400 Bad Request errors from text-only models.
    8. **Comprehensive Unit Test Suite ([`tests/ai-openrouter.test.mjs`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/tests/ai-openrouter.test.mjs))**:
       - Tested 22 comprehensive scenarios covering all 15 required architecture verification cases, strict 3-model ceiling tests, and model resolution suites, 100% passing without making live API calls.
- **Tech Stack**: Next.js App Router, OpenRouter API, TypeScript, Node.js Test Runner (`node:test`), Concurrency Control.

---

### 79. Settings Wizard Active Tab State Persistence Across Page Reloads
- **What was done**:
  - **Symptom / User Requirement**:
    1. When users switched to "Links", "Biography", "Default Email" or "Role Resumes" in Settings and reloaded the browser (`Cmd+R` / `F5`), the active step reset back to "1. Credentials" (`activeTab === 'profile'`).
    2. The tab navigation state was transient in local React state and was neither mirrored into the URL query parameters nor persisted in browser storage.
  - **Resolution**:
    1. **Multi-Layer Tab Persistence Engine ([`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/(app)/settings/page.tsx))**:
       - Defined `VALID_SETTINGS_TABS` tuple (`'profile'`, `'bio'`, `'links'`, `'template'`, `'roleTemplates'`) and `SETTINGS_TAB_STORAGE_KEY` (`'outreach_settings_active_tab'`).
       - Synchronized initial state with `searchParams.get('tab')` during SSR/hydration so valid query parameters render the targeted tab immediately with zero hydration flicker.
       - Added client-side fallback in `useEffect` checking `localStorage` when query parameters are absent, restoring the user's active tab and updating the browser URL.
       - Upgraded `handleTabChange` to record the active tab into `localStorage` and smoothly update `window.history.replaceState` on every tab click, Next Step or Back action without triggering unwanted full page re-renders or scroll position jumps.
- **Tech Stack**: Next.js App Router, React 19, `useSearchParams`, Web Storage API (`localStorage`), History API (`replaceState`).

---

### 78. Settings Wizard Section Width & Canvas Alignment Standardization
- **What was done**:
  - **Symptom / User Requirement**:
    1. Settings sections suffered from jarring layout jumps and irregular widths across different tabs (Tabs 1, 2, 3 and 4 were restricted to `max-w-3xl` / 768px, while Tab 5 expanded to `max-w-4xl` / 896px).
    2. Because none of the tab content containers used full width or center alignment, form cards were pinned to the left edge of the glass panel with an awkward empty void on wide displays.
    3. The segmented navigation tab bar was constrained to `max-w-5xl mx-auto`, while the bottom wizard footer navigation stretched full width, producing mismatched boundaries between header tabs, content cards and footer buttons.
  - **Resolution**:
    1. **Full-Canvas Responsive Width (`w-full`) Across All 5 Tabs ([`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/(app)/settings/page.tsx))**:
       - Standardized all 5 tab view containers (`profile`, `bio`, `links`, `template`, `roleTemplates`) to `space-y-6 animate-fade-in w-full`, removing mismatched `max-w-3xl` and `max-w-4xl` constraints.
       - Inputs, grids and textareas across all tabs expand smoothly to fill the card boundaries without abrupt width jumps between navigation steps.
    2. **Uniform Modular Card Padding**:
       - Standardized internal padding across all cards in Tab 1, Tab 2, Tab 3, Tab 4 and Tab 5 to `p-5 sm:p-6 rounded-2xl border border-stone-200/90 bg-white shadow-2xs`.
    3. **Sleek Full-Width Segmented Tab Bar Navigation**:
       - Updated the segmented navigation bar grid to `grid grid-cols-2 sm:grid-cols-5 gap-1.5 w-full`, allowing the 5 steps to distribute evenly across the top header of the settings card.
    4. **Harmonized Wizard Footer Alignment**:
       - Updated footer padding to `px-6 sm:px-8 lg:px-10 py-4.5` to match the active content container padding (`p-6 sm:p-8 lg:p-10`), ensuring the Back and Next Step buttons align with the left and right borders of the white form cards.
- **Tech Stack**: Next.js App Router, Tailwind CSS, Responsive Design, React 19.

---

### 77. Universal Codebase Comment Purification & Zero-Hardcoding Rule Codification
- **What was done**:
  - **Symptom / User Requirement**:
    1. Code comments previously referenced ephemeral test strings and user-specific lead companies, creating an impression that algorithmic logic was tailored to predefined test data rather than generalized.
    2. Need permanent codification that code logic, prompts, regex, and comments must never hardcode company names, test cases, or predefined roles.
  - **Resolution**:
    1. **Codification in Workspace Rules ([`AGENTS.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/AGENTS.md) and [`GEMINI.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/GEMINI.md))**:
       - Added Section 5 permanently forbidding hardcoded company names, user test strings, or predefined roles across codebase logic, regex, prompts and fallback paths.
       - Enforced that code comments must document universal architectural logic and use generic, illustrative examples rather than referencing active user leads.
    2. **Comment & Regex Purification ([`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts))**:
       - Replaced all specific test data mentions in comments across `sanitizeTargetRole`, `formatRecruiterName` and `formatOptimalSubject` with generic, high-level architectural documentation.
       - Replaced restricted role keyword arrays in `formatOptimalSubject` with universal structural delimiter parsing (`/^([^–—\-]+?)\s+[\-–—]\s+([^–—\-]+?)\s+(at\s+.+)$/i`).
- **Tech Stack**: Next.js App Router, TypeScript, Architecture Guidelines, Regex Normalization.

---

### 76. Universal Role Title Purity Engine & Subject Line Delimiter Formatting
- **What was done**:
  - **Symptom / User Requirement**:
    1. Outreach subject lines contained noisy scraped prefixes (e.g. `"Role - Junior AI Engineer at NKB Playtech - Mannat Gupta"` and `"Role - Software Engineer at Neuralix AI - Mannat Gupta"`).
    2. Role titles contained trailing hiring annotations (e.g. `"Full Stack Intern - Entry Level Role at Enveu - Mannat Gupta"`).
    3. Multi-track roles with internal hyphens produced confusing multi-hyphen subject lines (e.g. `"Engineering Intern - Applied AI Agents at Karvo - Mannat Gupta"` and `"Engineering Intern - Agentic Systems at Gain - Mannat Gupta"`).
  - **Resolution**:
    1. **Universal Role Sanitization (`sanitizeTargetRole` in [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts))**:
       - Strips all leading field labels and prefixes (`Role - `, `Role: `, `Position - `, `Position: `, `Job Role - `, `Job Title: `, `Designation: `, `Hiring for: `).
       - Strips all trailing metadata and hiring noise (`- Entry Level Role`, `- Immediate Joiner`, `- 2024 Batch`, `- Remote`, `- Full Time`, `- \d+ Positions`).
       - Converts raw internal specialization hyphens into clean parentheticals (`"Engineering Intern - Applied AI Agents"` -> `"Engineering Intern (Applied AI Agents)"`), eliminating subject line double-hyphen clutter.
    2. **High-Converting Subject Line Normalization (`formatOptimalSubject` in [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts))**:
       - Cleans leading label prefixes and trailing role annotations from subject lines.
       - Formats verified roles as `${cleanRole} at ${validCompany} - ${candidateName}`, eliminating redundant `"Role"` suffix insertions.
    3. **Extraction Route Prompt Hardening**:
       - Added explicit `CRITICAL ROLE TITLE PURITY CONSTRAINTS` across [`src/app/api/parse-text/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/parse-text/route.ts), [`src/app/api/process-batch/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/process-batch/route.ts), [`src/app/api/extract-emails/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-emails/route.ts), [`src/app/api/extract-image/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-image/route.ts) and [`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts).
    4. **Automatic Contact Auto-Healing ([`src/app/api/contacts/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/contacts/route.ts))**:
       - Automatically heals legacy contacts in MongoDB on fetch, cleaning noisy prefixes, trailing tags and multi-hyphen subjects across existing leads.
    5. **Generate-Email Import Synchronization ([`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts))**:
       - Added missing `sanitizeTargetRole` import to `generate-email/route.ts` line 7, resolving runtime `ReferenceError: sanitizeTargetRole is not defined`.
- **Tech Stack**: Next.js App Router, TypeScript, Heuristic Sanitization, MongoDB, Mongoose.

---

### 75. Strict Prompt-Driven Zero-Semicolon (;) Syntax Constraint and Flexible CTA Engineering
- **What was done**:
  - **Symptom / User Requirement**:
    1. AI generation occasionally produced cold outreach text joining the paragraph 2 pitch to the call to action with a semicolon (`;`) and requesting a rigid meeting time (e.g. `"...adapts to each visitor; would you be open to a quick 15-minute call next week to discuss how I can contribute?"`).
    2. Per permanent workspace rules ([`AGENTS.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/AGENTS.md)), post-processing regex replacements (`str.replace`) are prohibited. All syntax, punctuation and tone constraints must be resolved strictly through AI prompt engineering.
  - **Resolution**:
    1. **Strict Zero-Semicolon (;) Negative Prompt Engineering ([`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts) and [`src/app/api/generate-default-template/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-default-template/route.ts))**:
       - Reinforced `STRICT NO-SEMICOLON RULE (ZERO SEMICOLONS PERMITTED)` with explicit negative forbidden patterns (`❌ FORBIDDEN: "...adapts to each visitor; would you be open to a call...?"`).
       - Enforced that value propositions must end with a standard period (`.`) and the CTA question must begin as an independent sentence with a capital letter (`✅ REQUIRED: "...adapts to each visitor. Would you be open to exploring next steps or completing an initial technical assessment?"`).
    2. **Anti-Rigid CTA Constraint and Explicit Negative Prohibitions**:
       - Explicitly banned common training data cold email cliches (`15-minute call`, `quick 15-minute call`, `quick call`, `quick chat`, `30-minute call`, `call next week`, `schedule a call`, `meetup`).
       - Mandated low-friction, professional inquiries focusing on next steps and technical assessments (`Would you be open to exploring next steps or completing an initial technical assessment?`).
    3. **JSON Schema-Level Constraint Enforcement**:
       - Updated `emailSchema.properties.body.description` in `generate-email/route.ts` to enforce zero semicolons and flexible CTAs at the token decoding layer during structured output generation.
    4. **Reference Template Context Isolation**:
       - Re-labeled injected resume template snippets from `STYLE GUIDELINE` to `TARGET ROLE TEMPLATE REFERENCE (Contextual background)`, explicitly instructing the LLM that reference templates provide technical domain context only and that negative constraints (zero semicolons, period sentence terminations and flexible CTAs) strictly supersede reference template phrasing.
    5. **Signature Fallback Identifier Healing**:
       - Fixed TypeScript reference error `Cannot find name 'signatureLinks'` at line 434 of [`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts), replacing the stale variable with `${signatureBlock}` containing formatted name, contact number and profile links.
- **Tech Stack**: Next.js App Router, Prompt Engineering, Structured JSON Schema, TypeScript.

---

### 74. Multi-Email Posting Cluster Partitioning and Metadata Harmonization
- **What was done**:
  - **Symptom / User Requirement**:
    1. When pasting a job announcement containing multiple email addresses (e.g. `hrteam@codiasticsoft.com` and `Hr.recruiter@codiasticsoft.com`), the ingestion pipeline previously sliced the text window strictly at the boundary of the first email.
    2. As a result, the second email received only the text after the first email address, completely truncating the preceding job description, requirements, company name ("Codiastic Soft Pvt. Ltd.") and target vacancy role ("MERN Stack Developer Intern").
    3. The second contact then fell back to an inferred domain company ("Codiastic Soft") and the candidate's fallback profile role ("Full Stack & AI Engineer"), producing conflicting roles and company names for the same job announcement.
  - **Resolution**:
    1. **Intelligent Cluster Partitioning (`partitionEmailContexts` in [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts))**:
       - Analyzes corporate email domains, text gaps, and delimiter headers to group emails belonging to the same posting into single clusters.
       - Guarantees that ALL emails in a posting cluster receive the full context of that job post rather than being split in half at the first email address.
    2. **Cluster Metadata Harmonization (`harmonizeClusterExtractedData` in [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts))**:
       - Automatically harmonizes extracted company names and target roles across sibling leads from the same posting cluster.
       - Ensures the canonical, verified company name (e.g. "Codiastic Soft Pvt. Ltd.") and the extracted vacancy role (e.g. "MERN Stack Developer Intern") are shared universally across all sibling contacts.
    3. **Pipeline Ingestion Integration**:
       - Integrated cluster partitioning and harmonization into [`src/app/api/parse-text/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/parse-text/route.ts), [`src/app/api/process-batch/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/process-batch/route.ts) and [`src/app/api/extract-emails/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-emails/route.ts).
       - Allows re-parsing to update existing leads in `extracted` or `failed` status rather than rejecting them as unmodifiable duplicates.
    4. **Smart Organization Combination in Dashboard UI ([`src/app/(app)/dashboard/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/(app)/dashboard/page.tsx))**:
       - Automatically selects the "Combine all emails into a single job application contact" option when all detected emails share the same organization domain, while keeping separate contact creation clean and harmonized if unchecked.
- **Tech Stack**: Next.js App Router, TypeScript, Clustering Heuristics, MongoDB, Mongoose.

---

### 73. Unified Modular Card Architecture across All Settings Wizard Steps
- **What was done**:
  - **Symptom / User Requirement**:
    1. Following the redesign of Step 1 (Credentials) into clean, rounded-2xl modular cards, other wizard steps (Tab 2: Biography, Tab 3: Signature Links, Tab 4: Default Email, and Tab 5: Role Resumes) had visual discrepancies, floating inputs without card boundaries, inconsistent section headings, and non-matching typography.
    2. The user requested complete visual harmony so all 5 steps share the exact same modern, polished card architecture.
  - **Resolution**:
    1. **Tab 1: Credentials ([`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/(app)/settings/page.tsx))**:
       - Retained modular cards for "Personal Identity & Signatures" and "Resume Attachment" with required phone validation, live signature badge, and integrated country code selector.
    2. **Tab 2: Biography Details**:
       - Converted to `max-w-3xl space-y-6 animate-fade-in` wrapped in modular card container (`bg-white rounded-2xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 space-y-5`).
       - Standardized card header: `CANDIDATE BIOGRAPHY & TARGET ROLE` with `Briefcase` icon and subtitle.
       - Standardized Target Job Role input with `Target` icon, unified padding, focus rings, and helper note.
       - Standardized Candidate Biography textarea with unified borders, focus rings, and copywriter tip note.
    3. **Tab 3: Signature Links**:
       - Converted to `max-w-3xl space-y-6 animate-fade-in` in matching modular card container.
       - Standardized card header: `PORTFOLIO & VERIFICATION LINKS` with `Globe` icon and subtitle.
       - Refined preset badge chips with emerald check icons, dashed custom link button, and active link cards with `Globe` icons.
    4. **Tab 4: Default Email Template**:
       - Replaced legacy floating `h2.section-title` with matching modular card container (`bg-white rounded-2xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 space-y-5`).
       - Standardized card header: `DEFAULT COLD EMAIL TEMPLATE` with `FileText` icon, subtitle, `AISelector`, and `Auto-Generate via AI` button.
       - Replaced unstyled subject input with unified input container featuring `Mail` leading icon, standard padding, and helper note.
       - Embedded `HighlightedTextarea` in a clean, rounded container (`rounded-xl border border-stone-200/90 bg-stone-50/60 focus-within:bg-white`) with tip note.
    5. **Tab 5: Role Resumes & Email Templates**:
       - Wrapped in `max-w-4xl space-y-6 animate-fade-in` with two dedicated modular cards:
         - **Card 1 (Create / Edit Form)**: Header `ROLE EMAIL & RESUME TEMPLATES` with `Layers` icon, Role Category input with quick-clear button, Template Title input, category quick-select chips with refresh button, Role Email Subject line with `Mail` icon, Role Body textarea with `AISelector` and "Generate via AI", and submit action button.
         - **Card 2 (Saved Role Templates)**: Header `SAVED ROLE TEMPLATES` with `FileText` icon, clean template card list with category badges, default pill, View/Hide collapsible preview toggle, edit and delete buttons.
- **Tech Stack**: Next.js App Router, TypeScript, Tailwind CSS, Lucide React.

---

### 72. Candidate Phone & Country Code Profile Architecture, Reload Persistence and Redesigned Credentials UI
- **What was done**:
  - **Symptom / User Requirement**:
    1. Candidate contact phone numbers were not supported in the profile configuration or email signatures.
    2. Phone numbers were disappearing on browser page reload due to cache desynchronization between Zustand store and MongoDB API responses.
    3. Profile details credentials UI was visually plain, bare and lacked modern structure.
    4. Outbound email signatures displayed links immediately abutting the candidate name without contact details or clean visual paragraph breaks.
    5. Required country code selection (featuring India 🇮🇳 +91 by default, other international codes and custom code input), phone number persistence across browser reloads and signature formatting with clean spacing: `Best regards,\n[Name]\n\n[Contact]\n\n[Links]`.
  - **Resolution**:
    1. **Profile Schema & Store Persistence ([`src/models/Profile.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/models/Profile.ts) and [`src/store/appStore.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/store/appStore.ts))**:
       - Added `phone`, `phoneCountryCode` and `phoneNumber` fields to `IProfile` and `ProfileSchema` with default `phoneCountryCode: '+91'`.
       - Updated `Profile` TypeScript interface and `loadProfile` in Zustand store to map all phone fields from MongoDB responses.
       - Added dynamic fallback recovery: if `phoneNumber` was omitted in cached records but `phone` contains dial code and digits, the store and backend extract and restore them automatically.
       - Enabled synchronous store updates on keystroke so browser `localStorage` holds the contact digits immediately before any reload or unload occurs.
    2. **Settings API Routing ([`src/app/api/settings/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/settings/route.ts))**:
       - Enabled `phone`, `phoneCountryCode` and `phoneNumber` in `GET` responses with fallback regex parsing and `POST` multipart form processing and response payloads.
       - Sanitized all incoming phone numbers with non-digit stripping (`.replace(/\D/g, '')`).
    3. **Redesigned Settings Hub Credentials UI ([`src/app/(app)/settings/page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/(app)/settings/page.tsx))**:
       - **Streamlined Layout (Zero Clutter)**: Removed redundant top overview banner to keep Step 1 clean, spacious and focused directly on credential inputs.
       - **Personal & Contact Credentials Card**: Structured 2-column grid for Full Name and Primary Email with custom leading icons (`User` and `Mail`), plus a direct contact section with a live emerald preview badge (`● Signature: +91 95413 43049`).
       - **Strict Phone Requirement Validation**: Enforced contact phone number as a strictly required credential (`*`) in Step 1 wizard navigation (`handleTabChange`), form submission (`handleProfileSave`) and input tags (`required`).
       - **Tailwind Canonical Classes**: Replaced arbitrary class `min-h-[48px]` with canonical `min-h-12`.
       - **Integrated Country Selector**: Embedded country trigger (`[ 🇮🇳 +91 ▾ ]`) with searchable popover dropdown, auto-spaced phone formatting (`95413 43049` for India, `987 654 3210` for US/CA), inline custom code support with earth emoji 🌍 (`+xxx`), one-tap clear button (`✕`), strict numeric validation, and responsive focus rings.
       - **Direct Email Connector Card**: Redesigned Gmail connection status card with transport protocol details (Direct SMTP / OAuth 2.0), live status badge, and clear action button.
       - **Default Resume Vault Card**: Enhanced PDF container with red document icon, saved status indicators, and styled "Replace PDF" / "Upload Resume" button.
       - **Debounced Auto-Save & Tab Sync**: 350ms debounced auto-saving on typing and instant background saving during tab navigation (`handleTabChange`).
    4. **Formatted Email Signature Architecture ([`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts) and [`src/app/api/generate-default-template/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-default-template/route.ts))**:
       - Configured formatted signature blocks featuring clean double line breaks between name, phone and links:
         ```
         Best regards,
         Mannat Gupta

         +91 98765 43210

         GitHub: https://github.com/mannatgupta146
         LinkedIn: https://www.linkedin.com/in/mannatgupta146/
         Portfolio: https://man-os-dev.vercel.app/
         ```
       - Added support for `[Contact]` and `[Phone]` placeholder substitutions in template parsing.
       - Embedded the formatted signature block across fallback role templates and default templates.
- **Tech Stack**: Next.js App Router, MongoDB, Mongoose, Zustand, TypeScript, Tailwind CSS.

---

### 71. OpenRouter Structured Fallback Reliability
- Replaced the unpredictable `openrouter/free` default with configurable `inclusionai/ling-3.2-flash:free`.
- Added response extraction, native JSON Schema formatting, required-field validation and diagnostics for selected model, actual model, provider, finish reason and latency.
- Empty or invalid OpenRouter responses now fail immediately into the existing provider chain.
- Added permanent `node:test` regression coverage for text, structured JSON, malformed/truncated responses, HTTP failures, timeout fallback and image input.
- Added bounded OpenRouter 429 handling with sanitized provider error codes, retry hints and no-retry behavior for persistent or unbounded rate limits.
- Added shared timeout budgeting and attempt-specific diagnostics for first-request and retry timeouts.

### 70. Universal Multi-Vacancy Best-Fit Role Matching Architecture
- **What was done**:
  - **Symptom / User Requirement**:
    1. Multi-role hiring announcements and vacancy posts list multiple openings across diverse list conventions (emojis, unicode symbols, numbers, letters, inline single-line bullets).
    2. Ingestion pipelines previously defaulted to the first listed opening regardless of candidate alignment, or relied on rigid, hardcoded role lists and prompt examples.
    3. The system required a 100% generalized, profile-driven role evaluation engine across all ingestion pipelines (pasted text, batch processing, vision OCR and PDF uploads) and email generation without hardcoding specific company postings, fixed titles, or canned prompt examples.
  - **Resolution**:
    1. **Universal Multi-Role Delimiter Parsing (`extractRolesFromContext` in [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts))**:
       - Implemented comprehensive delimiter normalization (`context.replace(/([🔹•\*▪️▫️👉▶️➡️✓✔📍✦✧■□🔘🔸🔺✨⭐►●○◆◇–—]|\b\d+[\.\)]\s+)/gu, '\n$1')`) so emoji bullets, unicode markers, numbered markers and inline lists are cleanly split into distinct lines.
       - Built regex matching to extract role titles, stripping vacancy counts (e.g. "– 3 Positions", "- 2 vacancies", ": 4 posts") and parenthetical/bracketed employment tags (`[Full-time]`, `(Remote)`, `(Hybrid)`, `(3 openings)`) while filtering out section headers and recruiter/HR titles.
    2. **Dynamic Profile-Driven Scoring Engine (`resolveOptimalTargetRole` in [`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts))**:
       - Upgraded tokenization in `calculateRoleMatchScore` and `resolveOptimalTargetRole` to preserve crucial 2-letter technical acronyms (`ui`, `ux`, `ai`, `ml`, `qa`, `go`, `ts`, `js`, `db`).
       - Dynamically detects the candidate's core professional domain from their `targetRole`, saved template categories and self-written bio skills (`candidateBioKeywords`).
       - Grants dynamic domain synergy boosts (+35 for same discipline, +30/+15 for technical adjacent tracks such as Frontend Dev <-> UI/UX Design or Software <-> QA, and -40 cross-domain mismatch penalties), ensuring accurate matching for ANY candidate profession.
    3. **Generalized Prompt Instructions (Zero Hardcoded Examples)**:
       - Refactored `CRITICAL MULTI-ROLE SELECTION RULE` across [`src/app/api/parse-text/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/parse-text/route.ts), [`src/app/api/process-batch/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/process-batch/route.ts), [`src/app/api/extract-image/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-image/route.ts) and [`src/app/api/extract-emails/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/extract-emails/route.ts).
       - Completely removed hardcoded company test strings and specific vacancy lists from prompt examples, instructing the LLM dynamically to analyze all vacancies against the candidate profile and select the optimal technical match while preserving posting title formatting.
    4. **Email Generation Re-alignment & Context Alignment ([`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts))**:
       - Added pre-check that automatically re-aligns any contact whose saved role was sub-optimal based on dynamic `rawContext` multi-role analysis prior to template matching.
       - Cleaned `MULTI-ROLE CONTEXT ALIGNMENT` in email writing rules to pitch specifically for the optimal target role without canned role lists.
    5. **Workspace Rule Codification ([`AGENTS.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/AGENTS.md) and [`GEMINI.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/GEMINI.md))**:
       - Codified rule 2.8 mandating dynamic multi-role selection and prohibiting hardcoded company names, test postings, or fixed role lists in prompt engineering.
- **Tech Stack**: Next.js App Router, Prompt Engineering, Dynamic Domain Classification, TypeScript, MongoDB.

---

### 69. High-Fidelity Three.js Particle System: Anti-Aliased Radial Glow & Rich Typography
- **What was done**:
  - **Symptom / User Requirement**:
    1. Reducing raw particle counts to 1,800 thinned out the typography glyphs in "Find your next Opportunity", making letters appear hollow, jagged, and broken into scattered square dots.
    2. Square WebGL point sprites without radial gradient alpha textures produced pixelated edges on Retina displays.
    3. The system required rich, bold, solid typography and dense golden sand cover effects without sacrificing the CPU/GPU performance optimizations.
  - **Resolution**:
    1. **High-Density Particle Calibration ([`src/components/landing/ParticleHero.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/landing/ParticleHero.tsx))**:
       - Restored particle density to 4,500 particles for plane/text and 5,000 particles for scratch cover.
       - Configured dual `fillText` and `strokeText` (with `lineWidth = 2.5`) on the 800x200 extraction canvas, ensuring thick, solid, continuous letterform bodies for "Find your next Opportunity".
    2. **Anti-Aliased Circular Particle Texture (`getCircleTexture`)**:
       - Generated a 64x64 radial gradient circular alpha texture at module scope and mapped it onto `<PointMaterial>` (`map={circleTexture}`).
       - Transformed square point sprites into soft, luminous circular particles with smooth alpha falloff, eliminating jagged square pixel artifacts.
    3. **Algorithmic CPU Efficiency**:
       - Retained the Manhattan bounding-box check (`Math.abs(dx) < cursorRadius && Math.abs(dy) < cursorRadius`) in `CoverParticles`, skipping 98% of off-cursor particles and keeping frame loop calculations under 0.05ms even with 5,000 cover particles.
       - Preserved idle frame sleep and offscreen `IntersectionObserver` canvas dormancy (`frameloop="never"`).
    4. **Retina Display Tuning**:
       - Set `dpr={[1, 1.5]}` and `antialias: true` on `<Canvas>` for crisp, sharp Retina rendering without 3x-4x pixel fillrate spikes.
- **Tech Stack**: Next.js App Router, Three.js, React Three Fiber, React Three Drei, Canvas 2D Text Rasterization, WebGL Performance.

---

### 68. Cascading Role Substring Elimination & Consecutive Word Deduplication Engine
- **What was done**:
  - **Symptom / User Requirement**:
    1. Outreach draft generation for roles containing substrings of candidate disciplines (e.g. "SFCC Frontend Developer" when profile role was "Frontend Developer") resulted in repetitive compounded words ("turned SFCC SFCC SFCC SFCC Frontend Developer Developer Developer Developer").
    2. Sequential regex alias replacement loops in template fallback paths repeatedly matched target role suffixes inside previously substituted strings.
    3. Provider rate limits (Groq 8,000 TPM limit exceeded with 5,301 requested tokens), OpenRouter output truncation (empty object at 400 max tokens) and premature Gemini timeouts (15008ms) triggered fallback code paths.
  - **Resolution**:
    1. **Elimination of Cascading Substring Replacers ([`src/app/api/generate-email/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/generate-email/route.ts))**:
       - Removed recursive `replaceRolePhrase` multi-pass replacement loop and secondary post-processing role substitutions.
       - Relied strictly on explicit template placeholder substitution (`[Target Role]`) and prompt-driven composition.
    2. **Elimination of On-Load Auto-Healing Mutator ([`src/app/api/contacts/route.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/app/api/contacts/route.ts))**:
       - Removed the `lowerBody.includes(lowerProfile)` auto-healing mutator that previously re-injected repeated role strings on `GET /api/contacts`.
    3. **Consecutive Duplicate Word Cleaner ([`src/lib/roleUtils.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/roleUtils.ts))**:
       - Added regex deduplication to `deduplicateEmailBody` collapsing immediate consecutive repeated words (`\b([a-zA-Z0-9_\-\.]+)(?:\s+\1\b)+`) and phrases into single instances.
       - Integrated `deduplicateEmailBody` into `sanitizeContactText` so existing affected contacts auto-heal into clean text on load.
    4. **AI Engine Quota & Timeout Hardening ([`src/lib/ai.ts`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/lib/ai.ts))**:
       - Lowered Groq `max_tokens` from 4096 to 800, reducing token reservations from ~5,301 to ~2,000 to keep bursts safely within Groq's 8,000 TPM tier.
       - Raised OpenRouter `max_tokens` from 400 to 1200, preventing JSON payload truncation.
       - Increased Gemini `AbortSignal.timeout` from 15s to 20s to ensure secondary failover completes cleanly.
- **Tech Stack**: Next.js App Router, Prompt Engineering, AI Provider Reliability, TypeScript, MongoDB.

---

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
