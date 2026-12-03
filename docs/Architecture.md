# System Architecture & Data Flows - OutReach AI

OutReach AI is structured as a single-workspace, full-stack Next.js application that integrates with a MongoDB database and external AI/Google service providers.

---

## 1. System Components Diagram

```mermaid
flowchart TD
    %% User Inputs
    UI_Resume[Resume PDF] -->|Upload| API_Settings[API: /api/settings]
    UI_Leads[Recruiter Leads PDF] -->|Upload| API_Extract[API: /api/extract-emails]
    UI_Image[Job Image / Screenshot] -->|Upload| API_Image[API: /api/extract-image]
    UI_Text[Pasted Text / Manual Email] -->|Submit| API_Text[API: /api/parse-text]

    %% Global State Layer
    subgraph Zustand_Store [Zustand Global Store - appStore.ts]
        Store_Profile[(profile + profileLoaded)]
        Store_Contacts[(contacts + contactsLoaded)]
    end

    %% Backend APIs
    subgraph NextJS_Backend [Next.js API Server]
        API_Settings
        API_Extract
        API_Image
        API_Text
        API_Generate[API: /api/generate-email (Generates Idempotency Key)]
        API_Send[API: /api/send-email (Idempotency Replay Guard & Mutex)]
        API_TestSMTP[API: /api/settings/test-smtp]
        API_AIDiag[API: /api/ai-diagnostics]
        API_Contacts[API: /api/contacts]
    end

    %% Database Models
    subgraph Mongo_Database [MongoDB Database]
        Model_Profile[(Profile Collection)]
        Model_Contact[(Contact Collection)]
    end

    %% Store ↔ Pages (cache layer)
    Store_Profile -->|loadProfile - cache hit| Page_Settings[Settings Page]
    Store_Profile -->|loadProfile - cache hit| Page_Dashboard[Dashboard Page]
    Store_Contacts -->|loadContacts - cache hit| Page_Contacts[Contacts Page]
    Store_Contacts -->|loadContacts - cache hit| Page_Dashboard

    %% Data Flow to DB
    API_Settings -->|Store Bio & Resume Base64| Model_Profile
    API_Extract -->|Parse text via PDFParse & Regex| Model_Contact
    API_Image -->|Multi-Provider Vision OCR| Model_Contact
    API_Text -->|Regex email extraction| Model_Contact

    %% After mutations → update store
    API_Settings -->|setProfile| Store_Profile
    API_Contacts -->|setContacts / syncContacts| Store_Contacts

    %% AI Generation Flow
    Model_Profile -->|Read Candidate Bio| API_Generate
    Model_Contact -->|Read Raw Recruiter Context| API_Generate
    API_Generate -->|Query prompt| LLM_Service[Modular AI: Cohere / OpenRouter / Groq / Gemini / Mistral]
    LLM_Service -->|Return structured JSON| API_Generate
    API_Generate -->|Save Subject, Body, Company & Role| Model_Contact

    %% Email Delivery Flow
    Model_Contact -->|Read Email Subject & Body| API_Send
    Model_Profile -->|Read Resume Base64 Buffer| API_Send
    API_Send -->|Create SMTP/OAuth Connection| SMTP_Transporter[Nodemailer Resilient Transport (IPv4, Port 587 STARTTLS / Port 465 SSL, OAuth / App Pass)]
    SMTP_Transporter -->|Attach Resume & Send| Recruiter_Inbox([Recruiter Email Inbox])

    %% Diagnostics Flow
    API_TestSMTP -->|Verify Google Auth credentials| Google_Auth_Server([Google Auth Server])
    API_AIDiag -->|Ping & test provider modules| LLM_Service
```

---

## 2. Key Data Flow Sequences

### A. PDF Lead Parsing Sequence
1. Candidate uploads a recruiter listing PDF.
2. The server converts the file into an `ArrayBuffer` and passes it to the `PDFParse` parser.
3. The parser extracts the raw layout text streams.
4. A regular expression scans the text for email strings matching standard format rules.
5. Email extraction preserves exact recruiter casing (e.g. `Shruti.n@myfrido.com`) using case-preserving deduplication (`uniqueEmailsMap`) and anchored case-insensitive regular expressions (`^...$`) to prevent duplicate collisions.
6. For each unique email found:
   - The index of the string is located in the text block.
   - The server grabs a sliding window of **500 characters** surrounding the email (250 before and 250 after).
   - The email and this text slice are stored in the `Contact` collection in MongoDB with a default status of `extracted`.
7. The Dashboard calls `invalidateContacts()` on the Zustand store so the Contacts page re-fetches fresh data on next visit.

### B. AI Email Personalization & Saved Template Auto-Matching Sequence
1. The user clicks **Generate AI Email** for a contact or initiates a bulk generation batch.
2. **Template Match Check (0 Credit Burn & Minimum AI Usage)**: The server queries MongoDB for saved **Role Resume Templates** (`profile.resumeTemplates`) and candidate **Default Cold Email Templates** (`profile.defaultTemplate`).
   - The engine checks literal role equivalence first via `isLiteralRoleMatch`.
   - **Canonical Discipline Track Matching (`isExactRoleMatch`)**: Using `normalizeTechRoleCategory`, early-career variations (such as "Software Engineering Intern", "SDE Intern", "Associate Software Engineer", "Software Engineer Trainee", "Junior SDE") inherit their pre-approved discipline template directly without consuming AI tokens or incurring generation latency (**0ms dispatch, 0 tokens**).
   - **Seniority & Executive Conflict Guard (`isSeniorOrExec`)**: Senior, lead, principal, architect, director, manager and VP roles are strictly rejected from matching entry-level templates, safely routing to the AI copywriter.
   - If a matching template is found, the system performs clean variable substitution (`[Recruiter Name]`, `[Company]`, `[Target Role]`, `[Job Title]`, `[Your Name]`, `[Links]`), formats the subject via `formatOptimalSubject` and capitalizes the recruiter name in the greeting without making AI API calls or burning credits.
3. **AI Fallback Branch**: If no saved template matches or if seniority levels conflict, the server builds a structured prompt with the candidate's `Profile` bio, target role and contact `rawContext`.
4. The modular 5-provider LLM orchestrator (`src/lib/ai/orchestrator.ts` routing across `cohere.ts`, `openrouter.ts`, `groq.ts`, `gemini.ts` and `mistral.ts`) parses context and returns structured JSON (`subject`, `body`, `company`, `role`). Cohere uses `command-a-plus-05-2026` with schema constraint sanitization (`toCohereJsonSchema`), while OpenRouter uses verified active endpoints (`particle-ai/particle-1:free`, `nvidia/nemotron-3.5-super-vl:free`) with native JSON Schema, inspecting provider diagnostics and failing fast on empty or invalid content before cascading to the next provider.
5. **Universal Post-Sanitization & Auto-Healing Pipeline**:
   - **Recruiter Name Capitalization (`formatRecruiterName`)**: Recruiter and contact names are universally normalized to Title Case (e.g. "prabal" -> "Prabal", "anushree kane" -> "Anushree Kane") across all greetings and database fields.
   - **Zero Pre-Conjunction Commas (`stripPreConjunctionCommas`)**: Strips commas before "and", "but", and "&" programmatically (e.g. "Kubernetes, and AI/LLM" -> "Kubernetes and AI/LLM").
   - **Standard ASCII Hyphens & Plain English**: Normalizes em/en-dashes to standard ASCII hyphens (`-`) and strips accents/diacritics universally.
6. If AI APIs fail or timeout, the system falls back to a deterministic fallback template to guarantee a working draft.
7. The API route updates the contact in MongoDB, assigns an indexed unique idempotency key (`idem_<contactId>_<timestamp>_<random>`), flags status as `generated` and syncs state to the global store.
8. **Bulk Generation Pacing**: In bulk draft batches, a 1.2s delay is injected between consecutive items to maintain token velocity safely below provider TPM ceilings.

### C. 1-Click Gmail OAuth Direct Dispatching Sequence & Multi-Layer Idempotency
1. **Client Action Lock & Instant Feedback**:
   - The user triggers email dispatching for a `generated` contact.
   - Synchronous ref locks (`isSendingSingleRef`, `sendingContactIdRef`) lock the target contact ID immutably at click time.
   - The UI immediately fires an informational dispatch toast ("Dispatching Email... Connecting to mail server...") and updates the Send button to an animated loading spinner. Contact selection switching is disabled to prevent accidental cross-contact state contamination.
2. **In-Process Mutex Guard (`/api/send-email`)**:
   - The route checks module-level `inFlightDispatches = new Set<string>()`. If a dispatch is already in progress for this contact ID, concurrent requests are immediately rejected with HTTP 409 Conflict.
3. **Idempotency Replay Verification**:
   - The server verifies the incoming `idempotencyKey` against `contact.lastSentIdempotencyKey`. If an email was already delivered under this key, the request returns HTTP 200 immediately with `{ idempotent: true, messageId: contact.messageId }` without connecting to SMTP, preventing duplicate sends on network retries.
4. **Atomic Database Status Transition**:
   - An atomic `Contact.findOneAndUpdate(..., { returnDocument: 'after' })` lock checks that status is `{ $nin: ['sending', 'sent'] }` and transitions it to `'sending'`. Contacts already marked `sent` are rejected unless `force: true` is explicitly provided.
5. **Transport Protocol & Delivery**:
   - Nodemailer connects via discrete single-dispatch sockets (`pool: false`) with explicit lifecycle termination (`activeTransporter.close()`). The transport enforces IPv4 (`family: 4`) to eliminate 3-second IPv6 DNS socket timeouts, incorporates automatic dual-port fallback (RFC 6409 Port 587 STARTTLS / Port 465 SSL) and automatically fails over to SMTP App Passwords if Google OAuth token authentication fails or is revoked.
   - The server converts `resumeBase64` into a standard binary `Buffer` and attaches it to the email payload.
   - Nodemailer sends the email over the verified socket. On success, contact status is updated to `sent` with a timestamp (`sentAt`), `lastSentIdempotencyKey` and the upstream `messageId`. On failure, status reverts to `failed` with recorded error diagnostics.
6. **Lock Release & Non-Blocking Background Tracker**:
   - The contact lock is guaranteed to be deleted from `inFlightDispatches` in a `finally` block.
   - The server fires `updateOutboundStatusMarkdown()` asynchronously in the background (`.catch()`), allowing the HTTP response to return immediately without waiting for disk I/O.
7. **Single-Attempt Bulk Dispatch & Recovery**:
   - In `BulkActionContext`, bulk sending loops through contacts sequentially without automatic retry loops on HTTP timeouts. Each contact is attempted exactly once with its dedicated `idempotencyKey`.
   - If an email fails after server errors, users can seamlessly trigger recovery using the "Retry Failed" UI button that isolates `failed` contacts that already have a `body` and pushes them through the dispatch loop again.

### D. Global State Cache & Auto-Save Flow
1. First page load -> `loadProfile()` / `loadContacts()` fetch from DB and cache in Zustand.
2. Client-side navigation -> `loadProfile()` / `loadContacts()` detect `profileLoaded = true` -> **no DB call made**.
3. **Settings Auto-Save** -> Users interact with Profile/Links fields. The `onBlur` event fires, silently pushing data to `/api/settings` in the background without explicit submit buttons.
4. After any mutation (edit contact, auto-save settings, delete) -> `setProfile()` / `syncContacts()` update the store directly.
5. After bulk upload of new leads -> `invalidateContacts()` marks cache stale -> next visit to Contacts re-fetches fresh.

### E. Persistent UI & Navigation State
To improve UX across hard page reloads and external links, the front-end relies on dual persistence systems:
1. **Search Parameters (`useSearchParams`)**: Used natively for declarative linking (e.g. `?status=extracted` or `?section=smtp-setup`) allowing users to share direct sub-view links. In the Contacts workspace, search parameters are synchronized via single-pass consumption (`appliedSearchParamsRef`) and cleanly stripped from the URL bar via `window.history.replaceState` upon initial load. This eliminates circular `useEffect` dependency loops (`Maximum update depth exceeded`) and prevents lingering query parameters from resetting user tab selections.
2. **Local Storage (`localStorage`)**: Injected into downstream `useEffect` hooks across Analytics, Contacts and Documentation routes to create sticky states without state re-trigger loops:
   - Active data tabs (e.g., "Extracted" vs "Sending Progress").
   - Expanded GSAP split-screen side panels (saves `selectedContact._id` and restores it automatically, utilizing `scrollIntoView` to jump down the table on mount).
   - Documentation scroll anchors (saves the last viewed article section).

### F. Analytics Data Integrity & Sent-Date Tracking Sequence
1. Analytics sending charts and historical progress lists compute dates exclusively via `getContactSentDate(c)` (prioritizing `contact.sentAt`).
2. Mongoose's volatile `updatedAt` timestamp is bypassed so that metadata updates (like editing notes, changing contact names or regenerating drafts) never cause older leads to bleed into today's sending counts.
3. If an email is resent, `sentAt` records the latest dispatch timestamp so the event is mapped to the actual sending day.
4. When users switch views (Day, Week, Month), `selectedPeriodKey` automatically focuses on the active period (current day, current week or current month) and displays dispatched contacts without requiring manual table clicks.

### G. PDF Report Generation & Portal Modal Architecture
1. The Export PDF Report modal is rendered via React Portal (`createPortal(..., document.body)`) at top-level z-index (`z-[99999]`), bypassing any layout overflow clipping or scrollbar containment issues.
2. The modal adopts the warm beige and stone border aesthetic of the workspace, auto-populates `From Date` and `To Date` values immediately on open and compiles an interactive 2-page PDF report for offline download.

---

## 3. Application Routes (App Router)

The application utilizes Next.js Route Groups to separate the public-facing landing page from the authenticated/private dashboard layout.

| Route | Group | Page | Description |
|---|---|---|---|
| `/` | `(marketing)` | Landing Page | Public-facing premium landing page with 3D WebGL background and animations. |
| `/dashboard` | `(app)` | Dashboard | Main hub: Metrics stats, profile config and leads uploader with portaled toast and detected emails popover. Uses the `SidebarNav` layout. |
| `/contacts` | `(app)` | Email & Leads | Contacts table (2-email row cap + portaled tooltip), split-screen email editor, bulk generation/sending and Advanced Filters (Date/Role/Attempts). |
| `/analytics` | `(app)` | Analytics | Campaign KPIs, sent-date charts, role distribution breakdown and PDF export modal. |
| `/settings` | `(app)` | Settings | Profile wizard (Profile/Bio/Links/Template), default email template editor, SMTP diagnostics. |
| `/documentation` | `(app)` | Documentation | Setup guides, AI biography help, troubleshooting. |

---

## 4. Database Schema Layouts

### Contact Document
- `name` (String, Optional): Inferred recruiter name (automatically capitalized and stored in Title Case via `formatRecruiterName`).
- `email` (String, Required, Unique): Recruiter's email address (case-preserving with case-insensitive uniqueness check).
- `company` (String, Optional): Inferred hiring organization (guarded against public webmail false-positives like Gmail/Yahoo).
- `role` (String, Optional): Target job role (sanitized to remove HR and non-technical noise).
- `rawContext` (String, Optional): 500-character snippet of text from the source PDF or screenshot.
- `status` (Enum: `extracted`, `generating`, `generated`, `sending`, `sent`, `failed`): Outbound workflow state.
- `subject` (String, Optional): Generated email subject line (sanitized for standard ASCII hyphens and zero pre-conjunction commas).
- `body` (String, Optional): Personalized email body (sanitized to strip Oxford commas, diacritics, and capitalize greeting salutations).
- `sentAt` (Date, Optional): Outbound delivery timestamp.
- `error` (String, Optional): SMTP error details in case of failure.
- `extractedAt` (Date, Optional): Milestone timestamp when contact is ingested across parsing pipelines to maintain chronological lead ranking.
- `generatedAt` (Date, Optional): Milestone timestamp when AI or template email draft is generated to maintain chronological draft ranking.
- `idempotencyKey` (String, Optional, Indexed): Cryptographically randomized idempotency key assigned at draft creation to prevent duplicate dispatches.
- `lastSentIdempotencyKey` (String, Optional): Records the idempotency key of the successful email delivery.
- `messageId` (String, Optional, Indexed): Upstream SMTP message ID returned upon successful dispatch.

### Profile Document
- `name` (String): Candidate name.
- `email` (String): Candidate return email address.
- `bio` (String): Professional skills bio.
- `targetRole` (String, Optional): Candidate default target job role (e.g. "Full Stack & AI Engineer").
- `defaultTemplate` (String, Optional): Default cold email template string with variable placeholders (`[Recruiter Name]`, `[Company]`, `[Target Role]`, `[Your Name]`, `[Links]`).
- `resumeTemplates` (Array of `{ id, name, roleCategory, isDefault, resumeName, fileUrl, bioHook }`): Specialized role-based resume templates.
- `resumeName` (String, Optional): Filename of the default resume PDF.
- `resumeBase64` (String, Optional): Base64-encoded string representation of the default PDF file.
- `resumeMimeType` (String): Defaults to `application/pdf`.
- `hasResume` (Boolean): Convenience flag indicating whether a resume has been uploaded.
- `links` (Array of `{label, url}`): Optional profile links (GitHub, LinkedIn, Portfolio, custom).
- `aiRegenerateCount` (Number): Tracks AI generation rate limits.
- `lastAiRegenerateAt` (Date): Timestamp for the AI rate limit cooling period (5 minutes).

---

## 5. API Endpoints Reference

The backend provides serverless Next.js API route handlers to coordinate data ingestion, AI synthesis, outbound SMTP delivery and candidate configuration.

| Method | Endpoint | Primary Purpose | Key Input / Payload | Primary Output / Status |
|---|---|---|---|---|
| `GET` | `/api/contacts` | Fetches leads sorted chronologically by activity milestone | Optional query: `status`, `search` | JSON array of `Contact` objects (HTTP 200) |
| `POST` | `/api/contacts` | Creates a new contact record manually | `{ email, name, company, role, rawContext }` | Created `Contact` record (HTTP 201) |
| `PUT` | `/api/contacts` | Updates contact details, draft body or status | `{ id, subject, body, status, role, company, name }` | Updated `Contact` record (HTTP 200) |
| `DELETE` | `/api/contacts` | Deletes a contact or batch of contacts | `{ id: string }` or `{ ids: string[] }` | Confirmation message (HTTP 200) |
| `POST` | `/api/extract-emails` | Ingests PDF file and parses recruiter emails and text | `FormData` with `file: File` | Array of parsed contacts (HTTP 200) |
| `POST` | `/api/extract-image` | Visual OCR and entity extraction from screenshot | `FormData` with `file: File` | Extracted contact details (HTTP 200) |
| `POST` | `/api/parse-text` | Extracts recruiter contacts from pasted text blocks | `{ text: string, combine?: boolean }` | Array of created contacts (HTTP 200) |
| `POST` | `/api/process-batch` | Analyzes raw text blocks and extracts structured leads | `{ contacts: Array<{ email, rawContext }> }` | Enriched contact records (HTTP 200) |
| `POST` | `/api/generate-email` | Personalizes cold email draft and assigns idempotency key | `{ contactId: string, modelOverride?: string }` | Updated contact with generated draft (HTTP 200) |
| `POST` | `/api/send-email` | Dispatches outbound email with in-flight mutex and replay check | `{ contactId: string, idempotencyKey?: string, force?: boolean }` | Delivery status with `messageId` (HTTP 200) |
| `GET` | `/api/settings` | Retrieves candidate profile, templates and links | None | Candidate `Profile` document (HTTP 200) |
| `PUT` | `/api/settings` | Updates profile bio, resume base64, links and templates | Updated Profile attributes | Updated `Profile` document (HTTP 200) |
| `POST` | `/api/settings/test-smtp` | Tests and verifies Google OAuth or App Password connection | None | Diagnostics test results (HTTP 200 / 500) |
| `GET` / `POST` | `/api/ai-diagnostics` | Pings AI provider modules or runs isolated test prompts | Query `provider` (`GET`) or `{ provider, prompt }` (`POST`) | Provider health, active model and latency (HTTP 200 / 500) |
| `POST` | `/api/generate-default-template` | Synthesizes an initial cold email template from bio | `{ bio: string, targetRole: string }` | AI-generated template string (HTTP 200) |
