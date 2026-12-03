# Product Requirements Document (PRD) - OutReach AI

## 1. Executive Summary
OutReach AI is a desktop/SaaS tool designed for active job seekers to automate and scale their recruiter outreach. Instead of manually copy-pasting recruiter emails, custom-drafting 50+ cold emails and sending them one-by-one, OutReach AI does it in bulk. It extracts leads from a PDF document, screenshot or pasted text, uses a modular 5-provider AI engine (Cohere, OpenRouter, Groq, Gemini and Mistral) to craft tailored cold messages referencing recruiter context and dispatches them with the candidate's resume attached using 1-Click Google OAuth Direct Transport.

---

## 2. Problem Statement
Job searching is a numbers game, but sending generic, duplicate templates to recruiters yields very low response rates. To stand out, pitches must be personalized to the company, job role, and candidate experience. Doing this personalized outreach manually for 50-60 companies takes several days of exhausting work. OutReach AI solves this by automating the extraction, writing, and sending phases while keeping the candidate in control.

---

## 3. User Persona
- **Job Seeker (e.g. Software Engineers, Designers, Marketers)**: Active candidates seeking outreach efficiency. They want high-quality personalization but don't want to spend 10 minutes writing each individual email.
- **Tech Stack Preference**: Prefers a simple, locally runnable JavaScript application that connects directly to their own MongoDB database and API keys for data privacy.

---

## 4. Key Functional Features

### A. Dashboard & Onboarding
- **Quick Profile Config**: Forms to capture candidate Name, Email, and a detailed Biography (acting as core context for the AI writer).
- **Resume Upload**: File uploader for the candidate's Resume PDF, which is stored in the database and automatically attached to sent emails.
- **Leads Uploader**: Unified drag-and-drop file uploader supporting both PDFs and job description images directly from a single container, alongside pasted text (with a clickable Detected Emails popover and inline Combine toggle) and manual entries, backed by a portaled viewport feedback toast.

### B. Recruiter Lead Extractor
- **Regex & Multimodal Parsers**: Automatically processes recruiter PDFs, pasted text, manual inputs and images across Cohere Vision (`command-a-vision-07-2025`), OpenRouter, Groq, Gemini and Mistral (`pixtral-12b-2409`).
- **Context & Entity Capture**: Extracts company names, recruiter names, target job roles, and surrounding context.
- **DB Persistence**: Saves extracted email records to MongoDB.

### C. State Cache Layer
- **Client Cache (Zustand)**: Prevents redundant database queries on navigation. Profile updates and new leads automatically sync or invalidate cache cleanly across authenticated routes (`/dashboard`, `/contacts`, `/settings`). Note: The root route (`/`) serves as a public-facing 3D landing page for marketing.

### D. AI Cold Email Personalization
- **Modular 5-Provider Failover LLM Architecture (`src/lib/ai/`)**: Isolated provider modules orchestrating Cohere (`command-a-plus-05-2026`), OpenRouter, Groq, Gemini and Mistral with automatic failover, JSON schema sanitization and an interactive **AI Engine Debugger & Status** modal (`/api/ai-diagnostics`).
- **Universal Tech Role Canonicalization & Track Matching**: Automatically canonicalizes job disciplines (e.g. `Full Stack Developer` <-> `Fullstack Engineer`, `Frontend Developer` <-> `Frontend`, `Backend Developer` <-> `Backend`, `SDE` <-> `Software Engineer`) and supports discipline track matching (`isExactRoleMatch`). Early-career variations (SDE Intern, Software Engineer Trainee, Associate Software Engineer) directly inherit verified templates with zero AI credit consumption and 0ms latency.
- **Universal Title Case & Grammar Engine**: Automatically normalizes recruiter names to Title Case (`formatRecruiterName`) and sanitizes salutations (e.g. "Hi Prabal,"). Enforces strict prohibition against Oxford commas before coordinating conjunctions ("and", "but", "&") both in AI prompts and post-generation regex sanitizers.
- **Prompt Engineering**: Custom-tailored prompts that analyze surrounding PDF text blocks, extract recruiter name, company and target job role, writing a human-sounding cold outreach message referencing the candidate bio. It avoids em-dashes and Oxford commas, appending a clean signature footer containing profile links.
- **Bulk Action**: Support for bulk-draft generation to generate all emails in one click.

### E. Interactive Editing & Sender Workspace
- **Split-Screen Console**: Scrollable contact sidebar list displaying status dots next to a full-featured text editor.
- **Table Density & Portaled Tooltips**: Denser layouts capping multi-email cells at 2 visible addresses plus a `+N more` pill and portaled viewport hover tooltips (`createPortal`) so neither top nor bottom rows clip.
- **Dispatch Feedback**: Shows a `<Send />` icon on active dispatching email confirmation toasts.
- **Manual Adjustments**: Ability to edit the Subject line and Body content of the generated email and save it.
- **Advanced Filters**: A robust modal containing multi-select target roles (extracted automatically from the DB), extraction date ranges and send-attempt counters to efficiently segment and organize leads over 500+ records.
- **Sequential Outbound Sender**: Sends emails to recruiters with the resume attached.
- **Batch Sending Throttle**: Loops through drafts and sends them sequentially, inserting user-defined delay (default 5 seconds) between dispatches to respect email service provider limits.
- **Multi-Layer Idempotency & Concurrency Mutex**: Client-side synchronous ref shields prevent double-clicking or switching contacts mid-dispatch. The backend enforces an in-process Set mutex and atomic database state transitions, while verifying draft-specific idempotency keys to prevent duplicate sends across network retries.
- **Deliberate Candidate Recovery**: Bulk sending dispatches each contact exactly once without fragile automated retry loops. Failed sends are recorded with diagnostics for deliberate 1-click retry.

### F. Analytics & Reporting
- **Campaign KPIs**: Unified view of Total Leads, Emails Sent, Delivery Failures and sending velocity metrics over different timeframes (Today, Weekly, Monthly).
- **Accurate Sent-Date Anchoring**: Dates are tracked via `getContactSentDate` (prioritizing `contact.sentAt`) to prevent metadata updates from shifting older records into today's timeline.
- **Automatic Period Focus**: Day, Week and Month views automatically focus on the active period, displaying dispatched emails in the list view without requiring manual row clicks.
- **Engagement Metrics**: Visual progress bars tracking Open Rate, Reply Rate, Bounce Rate and Delivery Rate.
- **Recipient Role Distribution**: Aggregates extracted job titles into unified buckets, capping at the top 10 to avoid noise, presented via dynamic pie chart and detailed table.
- **Interactive Reports & PDF Export**: Both sending velocity and role distribution charts serve as interactive filters, allowing users to instantly view the corresponding contacts. Includes a redesigned modal matching the workspace aesthetic and a 2-page PDF export for offline review.

### G. Integrations Diagnostics & Profile Links
- **Google Connection Diagnostics**: Form showing loaded `.env` environment variables and a button to test connection in real-time, outputting connection results or debug error logs.
- **Dynamic Links Manager**: Manage optional profile links (such as GitHub, LinkedIn, Portfolio or custom names) with quick toggle presets or manual custom link fields in Settings. Links automatically parse and append dynamically as a footer to generated emails, and render as clickable HTML links when delivered.

---

## 5. Non-Functional Requirements
- **Performance**: PDF parse & extraction should execute in < 3 seconds for a 1-5 page document.
- **Caching & Efficiency**: Global state caching guarantees zero lag/fetches during page transitions.
- **Security**: Resume is saved as a base64 string directly in MongoDB to ensure data integrity and avoid temporary disk permission blocks. Credentials are stored securely in `.env.local` (masked in the UI).
- **Aesthetics**: Premium light-mode styling with smooth beige/cream glassmorphism panels, high-contrast primary blue accent actions and micro-interactions.

---

## 6. Future Expansion Roadmap
1. **AI Follow-up Agents**: Automatically draft and send polite follow-up messages if no response is detected after 3-5 days.
2. **IMAP Reply Monitor**: Scan the candidate's inbox for incoming recruiter replies and alert them.
4. **Browser Extension**: A Chrome extension to clip recruiter emails and job postings straight from LinkedIn or Indeed into OutReach AI.
