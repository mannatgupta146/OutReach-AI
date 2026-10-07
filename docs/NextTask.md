# Future Roadmap Specifications - OutReach AI

This document details the implementation strategies, API requirements, and schema designs for the remaining features of the next phase of OutReach AI product development.

---

## 1. Feature Specifications & Architectures

### A. Context-Aware Adaptive AI Prompting (Natively Handled)
- **Status**: **Natively Handled by AI Engine (`gemini-3.6-flash`)**.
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


[browser] THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.
[browser] THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.