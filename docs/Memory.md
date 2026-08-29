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
### C. Global Background Action Context & Navigation Persistence
- **Decision**: Bulk sending and draft generation operations were lifted from local page components into a global `BulkActionContext`.
- **Rationale**: When using local page states, switching tabs or screens causes the component to unmount, immediately terminating any active bulk operations. A global React Context Provider wraps the entire layout, keeping bulk loops running seamlessly in the background and resyncing progress bars upon tab return. Added a manual "Stop Processing" button to cleanly interrupt background tasks.

### D. Sequential Rate-Throttled Batch Sending & Double-Send API Safeguards
- **Decision**: Bulk sending of emails is designed as a sequential loop on the client side with a **2-second throttle delay** between requests, rather than bulk-dispatching all requests in parallel (`Promise.all`).
- **Safety Guards**: Implemented a backend guard in `/api/send-email/route.ts` that immediately blocks outgoing mail if the lead's status is already `sending`. Added a manual browser confirmation dialog to prevent accidental double-clicks from resending already-sent emails.
- **AI Engines**: Switched exclusively to Mistral AI endpoint completions (`mistral-medium-latest`) to bypass Gemini API limits. Banned AI from outputting raw HTML tags directly in raw text completions.
- **Dynamic Links System**: Profile links are stored in an array of `{label, url}` blocks rather than fixed fields, supporting quick toggles for preset chips and custom additions. Presets have locked labels to prevent renaming errors.
- **HTML Delivery Conversion**: Mails are delivered as dual text/HTML messages. URLs in the body text are automatically linkified (`<a>` tags) during transporter compilation.

### E. Migration from `/help` to `/documentation` & Sub-Navigation Connectors
- **Decision**: Deprecated the `/help` route and rebuilt it as `/documentation` featuring structured vector sidebar child indicators.
- **Rationale**: Re-categorizing as `/documentation` aligns standard engineering schemas. The sidebar nav leverages vector-drawn tree lines (`border-l`, absolute segment positioning) to visually connect nested sections under "Documentation" without using raw text keyboard indicators (`|_`).

### F. On-Page Table of Contents (TOC) & Programmatic Scroll
- **Decision**: Configured a dynamic Table of Contents ("On This Page") linked to specific heading scroll anchors.
- **Rationale**: The TOC panel programmatically handles smooth scrolls (`scrollIntoView`) targeting nested section IDs. The list entries map exactly one-for-one with actual in-document subheadings and adjust route headers dynamically based on the current page section query parameters.

### G. Standardized Unified Header Architecture
- **Decision**: Replaced all custom page-level headers (cards, background blocks, and icon boxes) with a single unified, un-carded header component style.
- **Rationale**: Dashboard, Settings, Contacts, and Docs now share the exact same clean typography (`text-2xl font-extrabold text-stone-900`) and layout divider (`pb-4 border-b border-card-border/50`) directly on the page background canvas to optimize layout width consistency.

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
- **Resolution**: Split the column into two distinct columns ('Company' and 'Recruiter') and made their table headers clickable sort triggers (Company, Recruiter, and Status/Date). Added explicit CSS cell formatting (`wrap-break-word` and `whitespace-normal`) to handle long values without stretching the table or creating horizontal scrollbars.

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
- **Spam Scoring**: Advise users to ensure the candidate biography has links to their LinkedIn or GitHub to improve outreach trust score.

---

## 4. Current Status: What's Done
The initial version of JobReach AI is completely built, compilation-tested, and fully documented:
1. **Next.js Fullstack Bootstrap**: The application is structured inside the workspace root.
2. **MongoDB Schemas**: Formulated cached connection singleton (`db.ts`) and schemas (`Contact.ts` and `Profile.ts`).
3. **Outbound APIs**: Created backend routers for image parsing (`/api/extract-image`), lead updates (`/api/contacts`), AI draft generation (`/api/generate-email`), Nodemailer sending (`/api/send-email`), profile settings (`/api/settings`), and SMTP diagnostics (`/api/settings/test-smtp`).
4. **Visual Dashboard Console**: Built four highly interactive, styled cream/beige glassmorphic screens:
   - **Dashboard**: Central metrics, profile configs, and a unified uploader dropzone (accepts both PDF and Image files dynamically), alongside Paste and Manual tabs.
   - **Contacts Leads Table**: Responsive grid, manual creation modal, search keyword filters, clickable table header sorting, and raw context hover panel.
   - **Email Generator Workspace**: Sidebar recruiter list with search filter, status color coding (green/red/yellow/blue), optimized compact layout elements, and single-click or bulk dispatch mechanisms.
   - **Settings Hub**: Masked environment variables panel containing SMTP and `MISTRAL_API_KEY` status trackers, App Password tutorial guides, and profile links manager.
5. **Global Background context**: Integrated `BulkActionProvider` to let operations run without UI screen interruption.
6. **Resolved Turbopack Bundler Incompatibilities**: Corrected module bundling configurations.
7. **Documentation Suite**: Added root guides (`README.md`, `CLAUDE.md`) and specification files in `docs/` (`PRD`, `TechStack`, `Architecture`, `Context`, `Memory`).

---

## 5. What's Next to Do (Future Checklist)
The following tasks are recommended next steps for developer extensions:
- [ ] **Run Local Instance**: Boot the Next.js dev server with `npm run dev` and connect to a local MongoDB instance.
- [ ] **Test with Sample PDF**: Upload a mock recruiter PDF list to check parsing accuracy and context capture indexing.
- [ ] **Configure SMTP App Password**: Go through Gmail App Passwords generation steps and verify Nodemailer logs via Settings diagnostic tool.
- [ ] **Managing Templates**: Add templates functionality so job seekers can switch between different AI styles (e.g. *Short Hook*, *Highly Technical*, or *Follow-up Pitch*).
- [ ] **Email Analytics**: Track statistics such as opens, clicks, and bounce rates directly in the dashboard metrics panel.
- [ ] **Outbound Inbox Reply Monitor**: Implement an IMAP-based listener daemon to query the candidate's inbox folder for recruiter reply emails and update status inside the Contact schema.

