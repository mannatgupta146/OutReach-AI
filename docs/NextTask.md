# Future Roadmap Specifications - OutReach AI

This document details the implementation strategies, API requirements, and schema designs for the remaining features of the next phase of OutReach AI product development.

---

## 1. Feature Specifications & Architectures

### A. Context-Aware Adaptive AI Prompting (Natively Handled)
- **Status**: **Natively Handled by AI Engine (`gemini-3.8-flash`)**.
- **Details**: Explicit manual tone-shifter controls are redundant. The AI generation engine dynamically evaluates candidate biography, recipient role (e.g. Intern, Senior, Director, Recruiter), company context, and raw job descriptions to automatically adapt tone, brevity, and technical depth without requiring manual UI configuration.

---

### B. CSV & Excel Support
- **Goal**: Enable importing recruiter sheets downloaded from LinkedIn or database pools.
- **Architecture & Implementation Strategy**:
  - **Client-Side Parsing**: Integrate `PapaParse` directly in the browser to parse CSV files. This avoids server-side memory limits and allows instant UI feedback.
  - **Column Mapping UI**: Build an interactive modal where users can drag/drop or map their CSV headers (e.g., "First Name", "Email Address") to the application's required schema (`name`, `email`, `company`, `role`).
  - **Batch API Transport**: Send the mapped, normalized JSON payload to a dedicated `/api/import-contacts` route in manageable chunks (e.g., 100 per request).
  - **Database Persistence**: Use the E11000-safe bulk insert logic to commit these contacts, ensuring duplicates are silently skipped.

---

## 2. Open-Source & Freemium Monetization Architecture

### B. Multi-Profile Identity & Organization Switching
- **Goal**: Support multiple candidate profiles (e.g. "Mannat - Fullstack", "Mannat - AI Researcher") to instantly switch outreach contexts without overwriting database settings.
- **Architecture & Implementation Strategy**:
  - **Database Level (`Profile.ts`)**: Add `isCurrentActive` boolean and `profileName` identifier.
  - **UI Level**: Profile selector dropdown in header navigation with 1-click active profile swapping.

### C. User Authentication & Freemium Credit Tier System
- **Goal**: Secure application access per user, scope recruiter contacts to authenticated accounts, and enforce freemium usage credits (3 free template creation credits & 5–10 email sends/month).
- **Architecture & Implementation Strategy**:
  - **Authentication Layer**: Integrate `NextAuth.js` or `Clerk` supporting Google OAuth and Email Magic Link login.
  - **User-Scoped Schema Isolation (`User.ts`, `Profile.ts`, `Contact.ts`)**:
    - Add `userId` index reference (`type: mongoose.Schema.Types.ObjectId, ref: 'User'`) to all `Contact` and `Profile` models.
    - Scope all GET/POST/PUT API queries (`/api/contacts`, `/api/settings`, `/api/generate-email`, `/api/send-email`) by active `session.user.id`.
  - **Freemium Credit & Usage Engine**:
    - **Template Generation Credits**: Grant 3 free credits per user account for AI role resume template and bio hook generations (`templateCreditsRemaining: 3`).
    - **Monthly Send Quota**: Allow 5–10 free email sends per calendar month (`monthlySendLimit: 10`, `monthlySendsCount: 0`, `lastResetDate: Date`). Reset send counters automatically at the start of each month.
  - **UI Credit Badges & Limit Enforcement**:
    - Display remaining template credits and monthly email quota badges in the dashboard header and side panel.
    - Block AI generation or SMTP dispatch when credits/quotas expire, triggering a upgrade/top-up modal.

### D. Direct Gmail OAuth 2.0 API Integration (1-Click Candidate Authorization)
- **Goal**: Provide a zero-friction 1-click "Connect Gmail" authorization button. Candidates never handle API keys or secrets — the app handles token exchange seamlessly during sign-in.
- **Architecture & Implementation Strategy**:
  - **App-Level Developer Credentials**: Developer sets `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` once on the server in `.env.local`.
  - **Candidate 1-Click Consent**: Candidate clicks "Connect Gmail Account". NextAuth / Google OAuth prompts for `https://www.googleapis.com/auth/gmail.send` permission.
  - **Automated Token Storage**: Server automatically receives and encrypts the candidate's `refresh_token` into `Profile.gmailRefreshToken`.
  - **Zero-Friction Dispatch Engine (`/api/send-email/route.ts`)**: Server pairs app developer credentials (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`) with the candidate's `profile.gmailRefreshToken` behind the scenes, delivering emails securely without prompting the candidate for technical inputs.








  [Generate-Email] ✅ AI pitch generated successfully for harshit.srivastava@appzime.com | Role: "QA Intern" | Subject: "QA Intern at Appzime Technologies - Mannat Gupta"
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 2.8s (next.js: 3ms, application-code: 2.8s)
[Generate-Email] 🤖 Dynamic/Hybrid role detected ("MERN Stack Development Internship"). Invoking AI copywriter with Primary AI: GROQ...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 3528ms! Parsed payload keys: [name, company, role, subject, body]
[Generate-Email] ✅ AI pitch generated successfully for leopardruns.technology@gmail.com | Role: "MERN Stack Development Internship" | Subject: "MERN Stack Development Internship at LeopardRuns Innovation & Technology - Mannat Gupta"
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 4.5s (next.js: 1.2ms, application-code: 4.5s)
[Generate-Email] ⚡ 100% EXACT ROLE MATCH for lead chris.dias@chargebee.com (Role: "SDE Intern"). Using pre-approved template "Software Engineer (SDE) Resume Template" directly (0 AI tokens consumed).
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 844ms (next.js: 3ms, application-code: 841ms)
[Email Dispatch] Sent to chris.dias@chargebee.com (Message-ID: <5c11d754-7256-09c9-5d37-cfc25c9fb3d0@gmail.com>)
 POST /api/send-email 200 in 5.2s (next.js: 3ms, application-code: 5.2s)
OutboundStatus.md updated successfully.
 GET /api/contacts 200 in 1740ms (next.js: 3ms, application-code: 1737ms)
OutboundStatus.md updated successfully.
[Email Dispatch] Sent to leopardruns.technology@gmail.com (Message-ID: <9c5fe7d4-031b-697b-9a0b-71f1cee0ba1e@gmail.com>)
 POST /api/send-email 200 in 7.9s (next.js: 2ms, application-code: 7.9s)
OutboundStatus.md updated successfully.
 GET /api/contacts 200 in 759ms (next.js: 2ms, application-code: 757ms)
OutboundStatus.md updated successfully.
[Email Dispatch] Sent to harshit.srivastava@appzime.com (Message-ID: <85e65378-a5f9-6b45-d46a-6d7bf5e4890a@gmail.com>)
 POST /api/send-email 200 in 5.6s (next.js: 5ms, application-code: 5.6s)
OutboundStatus.md updated successfully.
 GET /api/contacts 200 in 836ms (next.js: 3ms, application-code: 834ms)
OutboundStatus.md updated successfully.
 GET /dashboard 200 in 28ms (next.js: 5ms, application-code: 22ms)
 POST /api/parse-text 200 in 133ms (next.js: 3ms, application-code: 130ms)
[Process-Batch] 🚀 Starting batch processing of 1 leads. Selected AI: GROQ
[Process-Batch] 🤖 Querying AI bulk extraction for 1 lead items...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 1322ms! Parsed payload keys: [results]
[Process-Batch] ✅ AI extraction completed! Successfully matched 1 lead records.
[Process-Batch] 💾 Lead saved: support@evalai.dev | Name: "Hiring Team" | Company: "EvalAI" | Role: "Full Stack Developer" [Source: AI Extracted]
OutboundStatus.md updated successfully.
[Process-Batch] 🏁 Batch complete! Successfully saved 1/1 leads. (AI Status: SUCCESS)
 POST /api/process-batch 200 in 2.5s (next.js: 2ms, application-code: 2.5s)
 GET /api/contacts 200 in 675ms (next.js: 2ms, application-code: 672ms)
OutboundStatus.md updated successfully.
 POST /api/parse-text 200 in 157ms (next.js: 12ms, application-code: 145ms)
[Process-Batch] 🚀 Starting batch processing of 1 leads. Selected AI: GROQ
[Process-Batch] 🤖 Querying AI bulk extraction for 1 lead items...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 2095ms! Parsed payload keys: [results]
[Process-Batch] ✅ AI extraction completed! Successfully matched 1 lead records.
[Process-Batch] 💾 Lead saved: vivek@ayyo.co.in | Name: "Vivek Khalkho" | Company: "Ayyo" | Role: "SDE Intern" [Source: AI Extracted]
OutboundStatus.md updated successfully.
[Process-Batch] 🏁 Batch complete! Successfully saved 1/1 leads. (AI Status: SUCCESS)
 POST /api/process-batch 200 in 3.5s (next.js: 2ms, application-code: 3.5s)
 GET /api/contacts 200 in 1624ms (next.js: 3ms, application-code: 1621ms)
OutboundStatus.md updated successfully.
 GET /contacts?status=extracted&latest=true 200 in 59ms (next.js: 23ms, application-code: 36ms)
[Generate-Email] ⚡ 100% EXACT ROLE MATCH for lead vivek@ayyo.co.in (Role: "SDE Intern"). Using pre-approved template "Software Engineer (SDE) Resume Template" directly (0 AI tokens consumed).
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 1084ms (next.js: 8ms, application-code: 1076ms)
[Email Dispatch] Sent to vivek@ayyo.co.in (Message-ID: <775584af-cdc8-9667-9802-13b821c5c413@gmail.com>)
 POST /api/send-email 200 in 5.4s (next.js: 4ms, application-code: 5.4s)
OutboundStatus.md updated successfully.
 GET /api/contacts 200 in 1014ms (next.js: 3ms, application-code: 1011ms)
OutboundStatus.md updated successfully.
[Generate-Email] ⚡ 100% EXACT ROLE MATCH for lead support@evalai.dev (Role: "Full Stack Developer"). Using pre-approved template "Fullstack Engineer Resume Template" directly (0 AI tokens consumed).
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 1012ms (next.js: 3ms, application-code: 1010ms)
[Email Dispatch] Sent to support@evalai.dev (Message-ID: <92e72dfe-b9fc-3788-ca15-ce260361bef4@gmail.com>)
 POST /api/send-email 200 in 5.5s (next.js: 3ms, application-code: 5.5s)
OutboundStatus.md updated successfully.
 GET /api/contacts 200 in 972ms (next.js: 2ms, application-code: 970ms)
 GET /dashboard 200 in 26ms (next.js: 6ms, application-code: 20ms)
OutboundStatus.md updated successfully.

 *  History restored 

mannatgupta146@Mannats-MacBook-Air OutReach AI % 
 *  History restored 

mannatgupta146@Mannats-MacBook-Air OutReach AI % npm run dev

> jobreach-ai@0.1.0 dev
> next dev

▲ Next.js 16.3.1 (Turbopack)
- Local:         http://localhost:3000
- Network:       http://192.168.29.23:3000
- Environments: .env.local
✓ Ready in 262ms
✓ Running next.config.ts took 74ms

 GET / 200 in 243ms (next.js: 103ms, application-code: 140ms)
 GET /dashboard 200 in 47ms (next.js: 28ms, application-code: 19ms)
 GET /api/settings 200 in 2.6s (next.js: 3ms, application-code: 2.6s)
 GET /api/settings 200 in 2.9s (next.js: 60ms, application-code: 2.9s)
 GET /api/settings 200 in 55ms (next.js: 2ms, application-code: 53ms)
 GET /api/settings 200 in 2.7s (next.js: 6ms, application-code: 2.7s)
 GET /api/contacts 200 in 3.4s (next.js: 278ms, application-code: 3.1s)
 POST /api/parse-text 200 in 4.4s (next.js: 28ms, application-code: 4.3s)
[Process-Batch] 🚀 Starting batch processing of 1 leads. Selected AI: GROQ
[Process-Batch] 🤖 Querying AI bulk extraction for 1 lead items...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 1640ms! Parsed payload keys: [results]
[Process-Batch] ✅ AI extraction completed! Successfully matched 1 lead records.
[Process-Batch] 💾 Lead saved: tanujasharma746@gmail.com | Name: "Hiring Team" | Company: "" | Role: "Freelance Web Designer & Developer" [Source: AI Extracted]
OutboundStatus.md updated successfully.
[Process-Batch] 🏁 Batch complete! Successfully saved 1/1 leads. (AI Status: SUCCESS)
 POST /api/process-batch 200 in 2.7s (next.js: 33ms, application-code: 2.6s)
OutboundStatus.md updated successfully.
 GET /api/contacts 200 in 1255ms (next.js: 3ms, application-code: 1252ms)
 GET /api/contacts 200 in 19.4s (next.js: 5ms, application-code: 19.4s)
 POST /api/parse-text 200 in 3.9s (next.js: 2ms, application-code: 3.9s)
[Process-Batch] 🚀 Starting batch processing of 1 leads. Selected AI: GROQ
[Process-Batch] 🤖 Querying AI bulk extraction for 1 lead items...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
OutboundStatus.md updated successfully.
OutboundStatus.md updated successfully.
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 1124ms! Parsed payload keys: [results]
[Process-Batch] ✅ AI extraction completed! Successfully matched 1 lead records.
[Process-Batch] 💾 Lead saved: hr@involtics.com | Name: "Hiring Team" | Company: "Involtics India (WaatHut)" | Role: "IT Intern" [Source: AI Extracted]
OutboundStatus.md updated successfully.
[Process-Batch] 🏁 Batch complete! Successfully saved 1/1 leads. (AI Status: SUCCESS)
 POST /api/process-batch 200 in 1750ms (next.js: 4ms, application-code: 1746ms)
 GET /api/contacts 200 in 855ms (next.js: 3ms, application-code: 851ms)
OutboundStatus.md updated successfully.
 POST /api/parse-text 200 in 242ms (next.js: 4ms, application-code: 237ms)
[Process-Batch] 🚀 Starting batch processing of 1 leads. Selected AI: GROQ
[Process-Batch] 🤖 Querying AI bulk extraction for 1 lead items...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 1004ms! Parsed payload keys: [results]
[Process-Batch] ✅ AI extraction completed! Successfully matched 1 lead records.
[Process-Batch] 💾 Lead saved: hiring@cubiktech.com | Name: "Hiring Team" | Company: "Cubiktech" | Role: "AI Software Engineering Intern" [Source: AI Extracted]
OutboundStatus.md updated successfully.
[Process-Batch] 🏁 Batch complete! Successfully saved 1/1 leads. (AI Status: SUCCESS)
 POST /api/process-batch 200 in 1801ms (next.js: 1.7ms, application-code: 1799ms)
 GET /api/contacts 200 in 608ms (next.js: 3ms, application-code: 606ms)
OutboundStatus.md updated successfully.
 POST /api/parse-text 200 in 54ms (next.js: 3ms, application-code: 51ms)
[Process-Batch] 🚀 Starting batch processing of 1 leads. Selected AI: GROQ
[Process-Batch] 🤖 Querying AI bulk extraction for 1 lead items...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 1046ms! Parsed payload keys: [results]
[Process-Batch] ✅ AI extraction completed! Successfully matched 1 lead records.
[Process-Batch] 💾 Lead saved: hr@deliverable.services | Name: "Hiring Team" | Company: "Deliverables Agency" | Role: "Full Stack Developer" [Source: AI Extracted]
OutboundStatus.md updated successfully.
[Process-Batch] 🏁 Batch complete! Successfully saved 1/1 leads. (AI Status: SUCCESS)
 POST /api/process-batch 200 in 1974ms (next.js: 6ms, application-code: 1968ms)
 GET /api/contacts 200 in 920ms (next.js: 4ms, application-code: 916ms)
OutboundStatus.md updated successfully.
 POST /api/parse-text 200 in 66ms (next.js: 5ms, application-code: 62ms)
 POST /api/parse-text 200 in 51ms (next.js: 3ms, application-code: 48ms)
[Process-Batch] 🚀 Starting batch processing of 1 leads. Selected AI: GROQ
[Process-Batch] 🤖 Querying AI bulk extraction for 1 lead items...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 1238ms! Parsed payload keys: [results]
[Process-Batch] ✅ AI extraction completed! Successfully matched 1 lead records.
[Process-Batch] 💾 Lead saved: info@idesign.market | Name: "Hiring Team" | Company: "Idesign" | Role: "Full-Stack Web & Mobile App Developers" [Source: AI Extracted]
OutboundStatus.md updated successfully.
[Process-Batch] 🏁 Batch complete! Successfully saved 1/1 leads. (AI Status: SUCCESS)
 POST /api/process-batch 200 in 2.3s (next.js: 1.6ms, application-code: 2.3s)
 GET /api/contacts 200 in 12.2s (next.js: 4ms, application-code: 12.2s)
OutboundStatus.md updated successfully.
 POST /api/parse-text 200 in 55ms (next.js: 3ms, application-code: 52ms)
[Process-Batch] 🚀 Starting batch processing of 1 leads. Selected AI: GROQ
[Process-Batch] 🤖 Querying AI bulk extraction for 1 lead items...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 1032ms! Parsed payload keys: [results]
[Process-Batch] ✅ AI extraction completed! Successfully matched 1 lead records.
[Process-Batch] 💾 Lead saved: shalini@algorithus.com | Name: "Hiring Team" | Company: "Algorithus" | Role: "Android + iOS Developer Intern" [Source: AI Extracted]
OutboundStatus.md updated successfully.
[Process-Batch] 🏁 Batch complete! Successfully saved 1/1 leads. (AI Status: SUCCESS)
 POST /api/process-batch 200 in 2.1s (next.js: 1.8ms, application-code: 2.1s)
 GET /api/contacts 200 in 1227ms (next.js: 5ms, application-code: 1223ms)
OutboundStatus.md updated successfully.
 POST /api/parse-text 200 in 67ms (next.js: 7ms, application-code: 59ms)
[Process-Batch] 🚀 Starting batch processing of 1 leads. Selected AI: GROQ
[Process-Batch] 🤖 Querying AI bulk extraction for 1 lead items...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 750ms! Parsed payload keys: [results]
[Process-Batch] ✅ AI extraction completed! Successfully matched 1 lead records.
[Process-Batch] 💾 Lead saved: akshatchoudhury06@gmail.com | Name: "Hiring Team" | Company: "" | Role: "Freelance Web Developer" [Source: AI Extracted]
OutboundStatus.md updated successfully.
[Process-Batch] 🏁 Batch complete! Successfully saved 1/1 leads. (AI Status: SUCCESS)
 POST /api/process-batch 200 in 1948ms (next.js: 4ms, application-code: 1944ms)
 GET /api/contacts 200 in 750ms (next.js: 3ms, application-code: 747ms)
 POST /api/parse-text 200 in 58ms (next.js: 5ms, application-code: 53ms)
[Process-Batch] 🚀 Starting batch processing of 1 leads. Selected AI: GROQ
[Process-Batch] 🤖 Querying AI bulk extraction for 1 lead items...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 1083ms! Parsed payload keys: [results]
[Process-Batch] ✅ AI extraction completed! Successfully matched 1 lead records.
[Process-Batch] 💾 Lead saved: vaibhavkatkar.co@gmail.com | Name: "Hiring Team" | Company: "" | Role: "Freelance Full-Stack Web Developer / Vibe Coder" [Source: AI Extracted]
OutboundStatus.md updated successfully.
[Process-Batch] 🏁 Batch complete! Successfully saved 1/1 leads. (AI Status: SUCCESS)
 POST /api/process-batch 200 in 1743ms (next.js: 4ms, application-code: 1739ms)
 GET /api/contacts 200 in 2.5s (next.js: 5ms, application-code: 2.5s)
OutboundStatus.md updated successfully.
OutboundStatus.md updated successfully.
 POST /api/parse-text 200 in 58ms (next.js: 3ms, application-code: 55ms)
 POST /api/parse-text 200 in 328ms (next.js: 6ms, application-code: 322ms)
[Process-Batch] 🚀 Starting batch processing of 1 leads. Selected AI: GROQ
[Process-Batch] 🤖 Querying AI bulk extraction for 1 lead items...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 1213ms! Parsed payload keys: [results]
[Process-Batch] ✅ AI extraction completed! Successfully matched 1 lead records.
[Process-Batch] 💾 Lead saved: hr@greateway.com | Name: "Hiring Team" | Company: "Greateway" | Role: "Software Developer" [Source: AI Extracted]
OutboundStatus.md updated successfully.
[Process-Batch] 🏁 Batch complete! Successfully saved 1/1 leads. (AI Status: SUCCESS)
 POST /api/process-batch 200 in 13.6s (next.js: 5ms, application-code: 13.6s)
 GET /api/contacts 200 in 1081ms (next.js: 1.6ms, application-code: 1079ms)
OutboundStatus.md updated successfully.
 POST /api/parse-text 200 in 59ms (next.js: 6ms, application-code: 53ms)
[Process-Batch] 🚀 Starting batch processing of 1 leads. Selected AI: GROQ
[Process-Batch] 🤖 Querying AI bulk extraction for 1 lead items...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 2140ms! Parsed payload keys: [results]
[Process-Batch] ✅ AI extraction completed! Successfully matched 1 lead records.
[Process-Batch] 💾 Lead saved: careers@stitch.co | Name: "Hiring Team" | Company: "Stitch" | Role: "AI Engineer (Fresher)" [Source: AI Extracted]
OutboundStatus.md updated successfully.
[Process-Batch] 🏁 Batch complete! Successfully saved 1/1 leads. (AI Status: SUCCESS)
 POST /api/process-batch 200 in 11.0s (next.js: 1.6ms, application-code: 11.0s)
 GET /api/contacts 200 in 737ms (next.js: 1.5ms, application-code: 736ms)
OutboundStatus.md updated successfully.
 GET /contacts?status=extracted&latest=true 200 in 47ms (next.js: 27ms, application-code: 20ms)
[Generate-Email] 🤖 Dynamic/Hybrid role detected ("AI Engineer (Fresher)"). Invoking AI copywriter with Primary AI: GROQ...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 2939ms! Parsed payload keys: [name, company, role, subject, body]
[Generate-Email] ✅ AI pitch generated successfully for careers@stitch.co | Role: "AI Engineer (Fresher)" | Subject: "AI Engineer (Fresher) Role at Stitch - Mannat Gupta"
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 4.0s (next.js: 39ms, application-code: 4.0s)
[Generate-Email] ⚡ 100% EXACT ROLE MATCH for lead hr@greateway.com (Role: "Software Developer"). Using pre-approved template "Software Engineer (SDE) Resume Template" directly (0 AI tokens consumed).
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 638ms (next.js: 3ms, application-code: 635ms)
[Generate-Email] 🤖 Dynamic/Hybrid role detected ("Freelance Full-Stack Web Developer / Vibe Coder"). Invoking AI copywriter with Primary AI: GROQ...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 3714ms! Parsed payload keys: [name, company, role, subject, body]
[Generate-Email] ✅ AI pitch generated successfully for vaibhavkatkar.co@gmail.com | Role: "Freelance Full-Stack Web Developer / Vibe Coder" | Subject: "Freelance Full-Stack Web Developer / Vibe Coder - Mannat Gupta"
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 4.3s (next.js: 1.0ms, application-code: 4.3s)
[Generate-Email] 🤖 Dynamic/Hybrid role detected ("Freelance Web Developer"). Invoking AI copywriter with Primary AI: GROQ...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ❌ [1/4] Groq FAILED after 68ms: Groq API Error: 429 {"error":{"message":"Rate limit reached for model `openai/gpt-oss-20b` in organization `org_01m2t0bmz2e2xsaqhvqcyyhxj3` service tier `on_demand` on tokens per minute (TPM): Limit 8000, Used 7151, Requested 4004. Please try again in 23.662499999s. Need more tokens? Upgrade to Dev Tier today at https://console.groq.com/settings/billing","type":"tokens","code":"rate_limit_exceeded"}}

[AI Engine: generateStructuredData] ⏳ Querying OpenRouter (openrouter/free, Timeout: 7s)...
[AI Engine: generateStructuredData] ⚠️ [2/4] OpenRouter returned empty structured object after 4909ms. Progressing to next provider...
[AI Engine: generateStructuredData] ⏳ Querying Gemini (gemini-3.8-flash, Timeout: 8s)...
[AI Engine: generateStructuredData] ❌ [3/4] Gemini FAILED after 8007ms: The operation was aborted due to timeout
[AI Engine: generateStructuredData] ⏳ Querying Mistral (mistral-medium-latest, Timeout: 7s)...
[AI Engine: generateStructuredData] ⚠️ Mistral 429 rate limit exceeded. Backing off 800ms and retrying with mistral-small-latest...
[AI Engine: generateStructuredData] ❌ [4/4] Mistral FAILED after 1488ms: Mistral API Error: 429 {"object":"error","message":"Rate limit exceeded","type":"rate_limited","param":null,"code":"1300","raw_status_code":429}
[AI Engine: generateStructuredData] 🛑 ALL AI PROVIDERS EXHAUSTED for structured data! Last error: Mistral API Error: 429 {"object":"error","message":"Rate limit exceeded","type":"rate_limited","param":null,"code":"1300","raw_status_code":429}
[Generate-Email] ⚠️ AI generation failed (Mistral API Error: 429 {"object":"error","message":"Rate limit exceeded","type":"rate_limited","param":null,"code":"1300","raw_status_code":429}). Falling back to candidate role template.
[Generate-Email] 📋 Applying fallback role template for akshatchoudhury06@gmail.com (Role: "Freelance Web Developer", Company: "your company").
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 15.1s (next.js: 1.4ms, application-code: 15.1s)
[Generate-Email] 🤖 Dynamic/Hybrid role detected ("Android + iOS Developer Intern"). Invoking AI copywriter with Primary AI: GROQ...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ❌ [1/4] Groq FAILED after 120ms: Groq API Error: 429 {"error":{"message":"Rate limit reached for model `openai/gpt-oss-20b` in organization `org_01m2t0bmz2e2xsaqhvqcyyhxj3` service tier `on_demand` on tokens per minute (TPM): Limit 8000, Used 5127, Requested 4109. Please try again in 9.27s. Need more tokens? Upgrade to Dev Tier today at https://console.groq.com/settings/billing","type":"tokens","code":"rate_limit_exceeded"}}

[AI Engine: generateStructuredData] ⏳ Querying OpenRouter (openrouter/free, Timeout: 7s)...
[AI Engine: generateStructuredData] ❌ [2/4] OpenRouter FAILED after 7004ms: The operation was aborted due to timeout
[AI Engine: generateStructuredData] ⏳ Querying Gemini (gemini-3.8-flash, Timeout: 8s)...
[AI Engine: generateStructuredData] ❌ [3/4] Gemini FAILED after 8002ms: The operation was aborted due to timeout
[AI Engine: generateStructuredData] ⏳ Querying Mistral (mistral-medium-latest, Timeout: 7s)...
[AI Engine: generateStructuredData] ⚠️ Mistral 429 rate limit exceeded. Backing off 800ms and retrying with mistral-small-latest...
[AI Engine: generateStructuredData] ❌ [4/4] Mistral FAILED after 1586ms: Mistral API Error: 429 {"object":"error","message":"Rate limit exceeded","type":"rate_limited","param":null,"code":"1300","raw_status_code":429}
[AI Engine: generateStructuredData] 🛑 ALL AI PROVIDERS EXHAUSTED for structured data! Last error: Mistral API Error: 429 {"object":"error","message":"Rate limit exceeded","type":"rate_limited","param":null,"code":"1300","raw_status_code":429}
[Generate-Email] ⚠️ AI generation failed (Mistral API Error: 429 {"object":"error","message":"Rate limit exceeded","type":"rate_limited","param":null,"code":"1300","raw_status_code":429}). Falling back to candidate role template.
[Generate-Email] 📋 Applying fallback role template for shalini@algorithus.com (Role: "Android + iOS Developer Intern", Company: "Algorithus").
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 17.4s (next.js: 1.6ms, application-code: 17.4s)
[Generate-Email] 🤖 Dynamic/Hybrid role detected ("Full-Stack Web & Mobile App Developers"). Invoking AI copywriter with Primary AI: GROQ...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 2875ms! Parsed payload keys: [name, company, role, subject, body]
[Generate-Email] ✅ AI pitch generated successfully for info@idesign.market | Role: "Full-Stack Web & Mobile App Developers" | Subject: "Full-Stack Web & Mobile App Developers at Idesign - Mannat Gupta"
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 3.5s (next.js: 1.4ms, application-code: 3.5s)
[Generate-Email] ⚡ 100% EXACT ROLE MATCH for lead hr@deliverable.services (Role: "Full Stack Developer"). Using pre-approved template "Fullstack Engineer Resume Template" directly (0 AI tokens consumed).
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 935ms (next.js: 0.6ms, application-code: 934ms)
[Generate-Email] 🤖 Dynamic/Hybrid role detected ("AI Software Engineering Intern"). Invoking AI copywriter with Primary AI: GROQ...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ❌ [1/4] Groq FAILED after 66ms: Groq API Error: 429 {"error":{"message":"Rate limit reached for model `openai/gpt-oss-20b` in organization `org_01m2t0bmz2e2xsaqhvqcyyhxj3` service tier `on_demand` on tokens per minute (TPM): Limit 8000, Used 6321, Requested 4718. Please try again in 22.7925s. Need more tokens? Upgrade to Dev Tier today at https://console.groq.com/settings/billing","type":"tokens","code":"rate_limit_exceeded"}}

[AI Engine: generateStructuredData] ⏳ Querying OpenRouter (openrouter/free, Timeout: 7s)...
[AI Engine: generateStructuredData] ⚠️ [2/4] OpenRouter returned empty structured object after 3651ms. Progressing to next provider...
[AI Engine: generateStructuredData] ⏳ Querying Gemini (gemini-3.8-flash, Timeout: 8s)...
[AI Engine: generateStructuredData] ❌ [3/4] Gemini FAILED after 8001ms: The operation was aborted due to timeout
[AI Engine: generateStructuredData] ⏳ Querying Mistral (mistral-medium-latest, Timeout: 7s)...
[AI Engine: generateStructuredData] ⚠️ Mistral 429 rate limit exceeded. Backing off 800ms and retrying with mistral-small-latest...
[AI Engine: generateStructuredData] ❌ [4/4] Mistral FAILED after 1381ms: Mistral API Error: 429 {"object":"error","message":"Rate limit exceeded","type":"rate_limited","param":null,"code":"1300","raw_status_code":429}
[AI Engine: generateStructuredData] 🛑 ALL AI PROVIDERS EXHAUSTED for structured data! Last error: Mistral API Error: 429 {"object":"error","message":"Rate limit exceeded","type":"rate_limited","param":null,"code":"1300","raw_status_code":429}
[Generate-Email] ⚠️ AI generation failed (Mistral API Error: 429 {"object":"error","message":"Rate limit exceeded","type":"rate_limited","param":null,"code":"1300","raw_status_code":429}). Falling back to candidate role template.
[Generate-Email] 📋 Applying fallback role template for hiring@cubiktech.com (Role: "AI Software Engineering Intern", Company: "Cubiktech").
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 13.9s (next.js: 1.1ms, application-code: 13.9s)
[Generate-Email] 🤖 Dynamic/Hybrid role detected ("IT Intern"). Invoking AI copywriter with Primary AI: GROQ...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ❌ [1/4] Groq FAILED after 123ms: Groq API Error: 429 {"error":{"message":"Rate limit reached for model `openai/gpt-oss-20b` in organization `org_01m2t0bmz2e2xsaqhvqcyyhxj3` service tier `on_demand` on tokens per minute (TPM): Limit 8000, Used 4476, Requested 4341. Please try again in 6.127499999s. Need more tokens? Upgrade to Dev Tier today at https://console.groq.com/settings/billing","type":"tokens","code":"rate_limit_exceeded"}}

[AI Engine: generateStructuredData] ⏳ Querying OpenRouter (openrouter/free, Timeout: 7s)...
[AI Engine: generateStructuredData] ❌ [2/4] OpenRouter FAILED after 7002ms: The operation was aborted due to timeout
[AI Engine: generateStructuredData] ⏳ Querying Gemini (gemini-3.8-flash, Timeout: 8s)...
[AI Engine: generateStructuredData] ❌ [3/4] Gemini FAILED after 8003ms: The operation was aborted due to timeout
[AI Engine: generateStructuredData] ⏳ Querying Mistral (mistral-medium-latest, Timeout: 7s)...
[AI Engine: generateStructuredData] ⚠️ Mistral 429 rate limit exceeded. Backing off 800ms and retrying with mistral-small-latest...
[AI Engine: generateStructuredData] ❌ [4/4] Mistral FAILED after 1423ms: Mistral API Error: 429 {"object":"error","message":"Rate limit exceeded","type":"rate_limited","param":null,"code":"1300","raw_status_code":429}
[AI Engine: generateStructuredData] 🛑 ALL AI PROVIDERS EXHAUSTED for structured data! Last error: Mistral API Error: 429 {"object":"error","message":"Rate limit exceeded","type":"rate_limited","param":null,"code":"1300","raw_status_code":429}
[Generate-Email] ⚠️ AI generation failed (Mistral API Error: 429 {"object":"error","message":"Rate limit exceeded","type":"rate_limited","param":null,"code":"1300","raw_status_code":429}). Falling back to candidate role template.
[Generate-Email] 📋 Applying fallback role template for hr@involtics.com (Role: "IT Intern", Company: "Involtics India (WaatHut)").
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 17.2s (next.js: 1.5ms, application-code: 17.2s)
[Generate-Email] 🤖 Dynamic/Hybrid role detected ("Freelance Web Designer & Developer"). Invoking AI copywriter with Primary AI: GROQ...
[AI Engine: generateStructuredData] 🚀 Starting structured JSON extraction. Primary: GROQ. Pipeline: Groq -> OpenRouter -> Gemini -> Mistral
[AI Engine: generateStructuredData] ⏳ Querying Groq (openai/gpt-oss-20b, Timeout: 6s)...
[AI Engine: generateStructuredData] ✅ [1/4] Groq SUCCEEDED in 2891ms! Parsed payload keys: [name, company, role, subject, body]
[Generate-Email] ✅ AI pitch generated successfully for tanujasharma746@gmail.com | Role: "Freelance Web Designer & Developer" | Subject: "Freelance Web Designer & Developer - Mannat Gupta"
OutboundStatus.md updated successfully.
 POST /api/generate-email 200 in 3.5s (next.js: 2ms, application-code: 3.5s)
 GET /api/contacts 200 in 972ms (next.js: 2ms, application-code: 970ms)
OutboundStatus.md updated successfully.
[Email Dispatch] Sent to tanujasharma746@gmail.com (Message-ID: <14789f30-f6f4-5ddd-e330-9638dc07bacc@gmail.com>)
 POST /api/send-email 200 in 6.2s (next.js: 58ms, application-code: 6.2s)
 GET /api/contacts 200 in 1084ms (next.js: 2ms, application-code: 1082ms)
OutboundStatus.md updated successfully.
[Email Dispatch] Sent to hr@involtics.com (Message-ID: <335f4ead-eb57-319a-29ef-b041422bca74@gmail.com>)
 POST /api/send-email 200 in 10.7s (next.js: 1.7ms, application-code: 10.7s)
OutboundStatus.md updated successfully.
 GET /api/contacts 200 in 822ms (next.js: 3ms, application-code: 820ms)
OutboundStatus.md updated successfully.
OutboundStatus.md updated successfully.
[Email Dispatch] Sent to hiring@cubiktech.com (Message-ID: <8ed7ca0a-9665-4539-759c-e4c861f08921@gmail.com>)
 POST /api/send-email 200 in 7.5s (next.js: 3ms, application-code: 7.5s)
OutboundStatus.md updated successfully.
 GET /api/contacts 200 in 2.2s (next.js: 1.7ms, application-code: 2.2s)
[Email Dispatch] Sent to hr@deliverable.services (Message-ID: <10f1ebc9-884c-9848-d8d7-103f64320bd7@gmail.com>)
 POST /api/send-email 200 in 7.5s (next.js: 1.8ms, application-code: 7.5s)
OutboundStatus.md updated successfully.
 GET /api/contacts 200 in 2.4s (next.js: 3ms, application-code: 2.4s)
OutboundStatus.md updated successfully.
OutboundStatus.md updated successfully.
[Email Dispatch] Sent to info@idesign.market (Message-ID: <b6134c90-3a24-f242-3237-e90dc479a757@gmail.com>)
 POST /api/send-email 200 in 10.7s (next.js: 2ms, application-code: 10.7s)
 GET /api/contacts 200 in 1359ms (next.js: 2ms, application-code: 1357ms)
OutboundStatus.md updated successfully.
[Email Dispatch] Sent to shalini@algorithus.com (Message-ID: <0a40ae8f-7483-f8cc-1876-02ae11447b1b@gmail.com>)
 POST /api/send-email 200 in 7.5s (next.js: 2ms, application-code: 7.5s)
OutboundStatus.md updated successfully.
 GET /api/contacts 200 in 2.6s (next.js: 1.7ms, application-code: 2.6s)
OutboundStatus.md updated successfully.
OutboundStatus.md updated successfully.
[Email Dispatch] Sent to akshatchoudhury06@gmail.com (Message-ID: <8c62120b-f517-ac31-1d4b-87ed113a498e@gmail.com>)
 POST /api/send-email 200 in 10.4s (next.js: 2ms, application-code: 10.4s)
OutboundStatus.md updated successfully.
 GET /api/contacts 200 in 2.1s (next.js: 4ms, application-code: 2.1s)
[Email Dispatch] Sent to vaibhavkatkar.co@gmail.com (Message-ID: <ad80ee24-8fb4-e756-7282-b84e2589d786@gmail.com>)
 POST /api/send-email 200 in 7.9s (next.js: 4ms, application-code: 7.9s)
OutboundStatus.md updated successfully.
OutboundStatus.md updated successfully.
 GET /api/contacts 200 in 6.5s (next.js: 1.6ms, application-code: 6.5s)
[Email Dispatch] Sent to hr@greateway.com (Message-ID: <2bc4e46d-9819-39fc-99d2-85d8eb2cae29@gmail.com>)
 POST /api/send-email 200 in 6.6s (next.js: 2ms, application-code: 6.6s)
OutboundStatus.md updated successfully.
 GET /api/contacts 200 in 2.5s (next.js: 1.7ms, application-code: 2.5s)
OutboundStatus.md updated successfully.
OutboundStatus.md updated successfully.
[Email Dispatch] Sent to careers@stitch.co (Message-ID: <8910c246-0b38-aeb0-fc63-73360fa22262@gmail.com>)