# Ongoing & Recently Completed Tasks

This document is a fully independent tracker for active and recently completed implementations for the JobReach AI project. Each task entry is self-contained and details the specific tech stack used, what is happening, the core logic, and the developer thought process behind *how* it was achieved.

---

## 🟢 ACTIVE TASKS

(No active tasks at the moment)

---

## 🔵 RECENTLY COMPLETED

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

### 37. Recruiter Email Exact Casing Preservation & Case-Insensitive Deduplication Architecture
- **What was done**:
  - **Symptom / User Requirement**: Recruiter email addresses entered or extracted from job postings (such as `Shruti.n@myfrido.com` from a Frido job post) were previously forced to lowercase (`shruti.n@myfrido.com`) across parsing pipelines and client preview badging. The user requested that exact uppercase styling be preserved ("see mail have uppercase also maybe so domnt laowerdase that update") without causing duplicate database collisions.
  - **Resolution**:
    1. **Preserved Original Casing in Text & Manual Entry (`src/app/api/parse-text/route.ts`)**:
       - Replaced `.toLowerCase()` mapping with a case-preserving `uniqueEmailsMap` that preserves the original uppercase characters while deduplicating case-insensitively.
       - Upgraded MongoDB duplicate lookup to case-insensitive regular expressions (`$regex: /^...$/i`) so records like `Shruti.n@myfrido.com` match existing entries regardless of case.
       - Updated substring position locator to case-insensitive matching (`lowerText.indexOf(e.toLowerCase())`).
    2. **Preserved Casing in PDF & Image OCR Pipelines (`src/app/api/extract-emails/route.ts`, `src/app/api/extract-image/route.ts`)**:
       - Removed `.toLowerCase()` sanitization from extracted leads in both PDF and Vision OCR pipelines.
       - Anchored lead lookup to case-insensitive regex queries to maintain duplicate detection safety.
    3. **Case-Insensitive Manual Creation API (`src/app/api/contacts/route.ts`)**:
       - Updated `POST /api/contacts` to inspect existing entries via case-insensitive regex while saving the exact casing entered by the user.
    4. **Client-Side Live Chip & Badge Detection (`src/app/(app)/dashboard/page.tsx`)**:
       - Updated the live detection `useEffect` and textarea `onChange` handlers on the Dashboard to deduplicate case-insensitively and preserve original casing so badges display `Shruti.n@myfrido.com` exactly as pasted.
- **Tech Stack**: Next.js App Router, TypeScript, React Hooks, Mongoose Regex Queries.

---

### 36. Chronological Activity-Based Contact Sorting across "All" and Filter Views
- **What was done**:
  - **Symptom / User Requirement**: In the Leads table (especially in the "All" tab), contacts were strictly sorted by their initial extraction timestamp (`createdAt`). If a contact was extracted earlier (e.g. at 3:00 PM) but sent later (e.g. at 4:00 PM), it remained down in the list below older un-sent contacts rather than rising to the top. The user requested that the most recently active or sent contact always stay at the top ("keep latest one upper in all, like extracted at 3 but sent at last so it will be at first, time wise keep").
  - **Resolution**:
    1. **Unified Effective Time Utility (`getContactEffectiveTime` in `src/lib/roleUtils.ts`)**:
       - Implemented `getContactEffectiveTime(contact)` strictly evaluating `sentAt`, `updatedAt`, and `createdAt`.
       - Excluded `openedAt` and `repliedAt` from modifying contact positions, ensuring sorting reflects direct candidate workflow actions.
       - Prioritizes `sentAt` for sent leads and `Math.max(updatedAt, createdAt)` for in-flight or newly extracted leads.
    2. **Strict `sentAt` Basis in Analytics (`src/app/(app)/analytics/page.tsx`)**:
       - Re-engineered `getContactSentDate` to strictly return `c.sentAt` (no `updatedAt` or `createdAt` fallbacks).
       - Bounded all velocity graphs, period aggregations and PDF exports exclusively to `c.status === 'sent' && c.sentAt`.
    3. **API Sorting (`src/app/api/contacts/route.ts`)**:
       - Updated MongoDB query to sort by `{ updatedAt: -1, createdAt: -1 }`.
       - Applied `getContactEffectiveTime` sorting to the contacts array before returning JSON response so all client pages receive leads ordered by latest activity.
    4. **Leads Table & Date Filter Integration (`src/app/(app)/contacts/page.tsx`)**:
       - Updated table column sorting when `sortField === 'date'` to compare `getContactEffectiveTime(a)` and `getContactEffectiveTime(b)` in both descending and ascending modes.
       - Updated candidate selection on tab switches and restores to pick the latest active lead in that tab.
       - Updated advanced date range filter (`matchesDate`) to compare against `getContactEffectiveTime` so contacts sent today match "Today" even if extracted on an earlier date.
- **Tech Stack**: Next.js App Router, TypeScript, React Hooks, Mongoose.

---

### 35. Outbound SMTP Socket Connection Resilience: Eliminate ECONNECTION / CONN Resets & Implement Multi-Port Fallback
- **What was done**:
  - **Symptom / User Requirement**: During email sending, `/api/send-email` threw `500` server errors:
    ```
    Error sending email: Error: Connection closed unexpectedly
        at ignore-listed frames {
      code: 'ECONNECTION',
      command: 'CONN'
    }
     POST /api/send-email 500 in 2.9s (next.js: 5ms, application-code: 2.9s)
    ```
  - **Root Cause**:
    1. **Stale Pooled Sockets (`pool: true`)**: The transporter was instantiated inside the request handler with `pool: true`. In per-request serverless and Next.js handlers, connection pools are recreated on every invocation and left open without calling `.close()`. Google's SMTP servers (`smtp.gmail.com`) terminate idle TCP sockets after a short timeout. Subsequent requests trying to acquire or connect through stale socket pools were rejected with `Connection closed unexpectedly` at the initial handshake (`command: 'CONN'`).
    2. **Port 465 SSL vs Port 587 STARTTLS & IPv6 DNS Timeout**: `service: 'gmail'` forces port 465 SSL. Under Node.js default DNS resolution on macOS and various local networks, IPv6 addresses were attempted first. Unrouted IPv6 packets timed out after ~3 seconds (matching the 2.9s-3.3s in the log) and abruptly reset.
    3. **Double `req.json()` Stream Consumption in Catch Block**: In the error handler, `await req.json()` was called a second time on the already consumed request stream, which threw a stream disturbance error when trying to mark the contact as failed.
  - **Resolution**:
    1. **Removed Socket Pooling**: Removed `pool: true` so each dispatch creates a clean direct socket and terminates it cleanly in a `finally` block (`activeTransporter.close()`).
    2. **Enforced IPv4 (`family: 4`)**: Configured `family: 4` in Nodemailer options to eliminate 3-second IPv6 socket timeouts.
    3. **Automatic Dual-Port Fallback (Port 587 STARTTLS <-> Port 465 SSL)**: Defaulted to RFC 6409 standard port 587 with STARTTLS (or configured `SMTP_PORT`), and if a socket connection failure occurs (`ECONNECTION`, `CONN`, `ETIMEDOUT`), the engine automatically retries dispatch via the alternative port (465 SSL).
    4. **Automatic App Password Auth Failover**: If Google OAuth token authentication fails or is revoked (`invalid_grant`, `EAUTH`) and `SMTP_PASS` is set in `.env.local`, the dispatcher automatically fails over to the direct App Password transport.
    5. **Scoped Contact Reference**: Preserved `currentContact` reference so the catch block reliably updates the contact status to `failed` and records the error message without attempting to re-read the consumed request body stream.
    6. **Synchronized Diagnostics**: Applied identical IPv4 enforcement, port fallback and credential failover to `/api/settings/test-smtp` for accurate diagnostics.
    7. **Production Google OAuth Guide**: Authored `docs/GoogleOAuthProductionSetup.md` documenting the deployment steps to set Google Cloud Console to "In Production", eliminate 7-day token expirations, and safely remove SMTP App Passwords.
- **Tech Stack**: Next.js App Router, Nodemailer, Google OAuth2, SMTP STARTTLS, MongoDB Mongoose.
---

> [!NOTE]
> Older task entries (Tasks 1 through 34) have been archived to keep this active implementation tracker clean and focused. All historical architectural decisions, bug resolutions and system design records are permanently preserved in [docs/Memory.md](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/docs/Memory.md).

