# Developer Memory & Decision Logs - JobReach AI

This log serves as a persistent record of engineering decisions, bugs encountered, and architectural rationales during the development of JobReach AI.

---

## 1. Technical Design Decisions

### A. SMTP vs. Gmail OAuth 2.0 API
- **Decision**: Implemented standard SMTP using `nodemailer` and Google **App Passwords** instead of OAuth 2.0 client authentication flow.
- **Rationale**: Set up for OAuth 2.0 requires registering a project on Google Cloud Console, setting up OAuth Consent Screens, declaring scopes, and managing token refreshes. This introduces high setup friction for local users. Standard SMTP works out of the box with any SMTP server (Gmail, Outlook, Yahoo) and is secure when combined with App Passwords.

### B. In-DB Resume File Storage
- **Decision**: Resumes uploaded via settings are encoded into base64 and stored directly inside the `Profile` MongoDB document, rather than saving them to the local disk (e.g. `/public/uploads/resume.pdf`).
- **Rationale**: Local disk writing can trigger permission errors (e.g., macOS `EPERM` operation blocks) and files are lost when deploying to containerized or serverless hosting environments (like Vercel, which has a read-only filesystem). Saving the file directly in MongoDB ensures portability.

### C. Sequential Rate-Throttled Batch Sending
- **Decision**: Bulk sending of emails is designed as a sequential loop on the client side with a **2-second throttle delay** between requests, rather than bulk-dispatching all requests in parallel (`Promise.all`).
- **Rationale**: Outbound bulk mails without a delay trigger email provider rate-limits, resulting in SMTP rejection errors, and risk flagging the sender's domain as a spam engine. The 2-second sequential throttle ensures safe, steady delivery.

---

## 2. Bug History & Resolutions

### A. Next.js Turbopack pdf-parse Import Failure
- **Symptom**: Turbopack build failed with the error:
  `Error: Export default doesn't exist in target module. The export default was not found in module pdf-parse/dist/pdf-parse/esm/index.js`
- **Root Cause**: The installed version of `pdf-parse` (v2.4.5) is a ESM typescript wrapper. It exports a named class `{ PDFParse }` rather than a default function export.
- **Resolution**: Updated `src/app/api/extract-emails/route.ts` to import `PDFParse` and instantiate it:
  ```typescript
  import { PDFParse } from 'pdf-parse';
  const parser = new PDFParse(buffer);
  const pdfData = await parser.getText();
  ```

### B. Next.js Build TypeScript Compilation Failures
- **Symptom**: Next.js production build check crashed with:
  `error TS2304: Cannot find name 'Mail'` in `src/app/page.tsx`.
- **Root Cause**: The `Mail` icon from `lucide-react` was used in the TSX code but was missing from the import list at the top of the file.
- **Resolution**: Updated the imports block in [`page.tsx`](file:///Users/mannatgupta146/Desktop/PROJECTS/JobReach%20AI/frontend/src/app/page.tsx) to import `Mail`.

---

## 3. Future Development Notes & Reminders
- **Transporter Timeout**: Google SMTP can occasionally drop socket connections. If implementing bulk lists of 100+ emails, look into reuse of SMTP connections using connection pooling configs in Nodemailer:
  ```typescript
  const transporter = nodemailer.createTransport({
    pool: true, // Keep connection open
    maxConnections: 5,
    ...
  });
  ```
- **AI API Fallback**: The AI route automatically evaluates `GEMINI_API_KEY` first. If missing, it queries the `MISTRAL_API_KEY` endpoint. Ensure prompts stay generic enough to prevent provider-specific formatting differences.
- **Spam Scoring**: Advise users to ensure the candidate biography has links to their LinkedIn or GitHub to improve outreach trust score.

---

## 4. Current Status: What's Done
The initial version of JobReach AI is completely built, compilation-tested, and fully documented:
1. **Next.js Fullstack Bootstrap**: The application is structured inside the `frontend/` directory.
2. **MongoDB Schemas**: Formulated cached connection singleton (`db.ts`) and schemas (`Contact.ts` and `Profile.ts`).
3. **Outbound APIs**: Created backend routers for email parsing (`/api/extract-emails`), lead updates (`/api/contacts`), AI draft generation (`/api/generate-email`), Nodemailer sending (`/api/send-email`), profile settings (`/api/settings`), and SMTP diagnostics (`/api/settings/test-smtp`).
4. **Visual Dashboard Console**: Built four highly interactive, styled dark-mode screens:
   - **Dashboard**: Central metrics, profile configs, and uploader dropzone.
   - **Contacts Leads Table**: Responsive grid, manual creation modal, search keyword filters, and raw context hover panel.
   - **Email Generator Workspace**: Sidebar recruiter list, markdown text editor, and single-click or bulk dispatch mechanisms (with sequential sending and rate throttles).
   - **Settings Hub**: masked environment variables panel, App Password tutorial guides, and SMTP connection verification portal.
5. **Resolved Turbopack Bundler Incompatibilities**: Addressed import errors for the ESM parser wrapper and corrected missing React icons.
6. **Documentation Suite**: Added root guides (`README.md`, `CLAUDE.md`) and specification files in `docs/` (`PRD`, `TechStack`, `Architecture`, `Context`, `Memory`).

---

## 5. What's Next to Do (Future Checklist)
The following tasks are recommended next steps for developer extensions:
- [ ] **Run Local Instance**: Boot the Next.js dev server with `npm run dev` and connect to a local MongoDB instance.
- [ ] **Test with Sample PDF**: Upload a mock recruiter PDF list to check parsing accuracy and context capture indexing.
- [ ] **Configure SMTP App Password**: Go through Gmail App Passwords generation steps and verify Nodemailer logs via Settings diagnostic tool.
- [ ] **Managing Templates**: Add templates functionality so job seekers can switch between different AI styles (e.g. *Short Hook*, *Highly Technical*, or *Follow-up Pitch*).
- [ ] **Email Analytics**: Track statistics such as opens, clicks, and bounce rates directly in the dashboard metrics panel.
- [ ] **Outbound Inbox Reply Monitor**: Implement an IMAP-based listener daemon to query the candidate's inbox folder for recruiter reply emails and update status inside the Contact schema.

