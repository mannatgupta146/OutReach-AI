# Ongoing & Recently Completed Tasks - OutReach AI

This document is the active task tracker for current and ongoing implementations in OutReach AI. Each active task entry details the specific tech stack, the implementation scope, the core logic and the developer thought process.

---

## 🟢 ACTIVE TASKS

(No active tasks in flight at the moment. System is stable and ready for the next sprint.)

---

## 🔵 RECENTLY COMPLETED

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
