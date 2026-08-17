# Product Requirements Document (PRD) - JobReach AI

## 1. Executive Summary
JobReach AI is a desktop/SaaS tool designed for active job seekers to automate and scale their recruiter outreach. Instead of manually copy-pasting recruiter emails, custom-drafting 50+ cold emails, and sending them one-by-one, JobReach AI does it in bulk. It extracts leads from a PDF document, uses AI (Gemini or Mistral) to craft custom-tailored cover messages referencing recruiter context, and dispatches them with the candidate's resume attached using standard SMTP.

---

## 2. Problem Statement
Job searching is a numbers game, but sending generic, duplicate templates to recruiters yields very low response rates. To stand out, pitches must be personalized to the company, job role, and candidate experience. Doing this personalized outreach manually for 50-60 companies takes several days of exhausting work. JobReach AI solves this by automating the extraction, writing, and sending phases while keeping the candidate in control.

---

## 3. User Persona
- **Job Seeker (e.g. Software Engineers, Designers, Marketers)**: Active candidates seeking outreach efficiency. They want high-quality personalization but don't want to spend 10 minutes writing each individual email.
- **Tech Stack Preference**: Prefers a simple, locally runnable JavaScript application that connects directly to their own MongoDB database and API keys for data privacy.

---

## 4. Key Functional Features

### A. Dashboard & Onboarding
- **Quick Profile Config**: Forms to capture candidate Name, Email, and a detailed Biography (acting as core context for the AI writer).
- **Resume Upload**: File uploader for the candidate's Resume PDF, which is stored in the database and automatically attached to sent emails.
- **Leads Uploader**: Drag-and-drop file uploader for the recruiter PDF containing job descriptions and recruiter contact lists.

### B. Recruiter Lead Extractor
- **Regex & Class-Based Parser**: Automatically reads recruiter PDFs and parses all unique email addresses.
- **Surrounding Context Capture**: Captures 250 characters of text surrounding the email to capture company names, job titles, and recruiter names.
- **DB Persistence**: Saves extracted email records to MongoDB.

### C. AI Cold Email Personalization
- **LLM Config**: Supports Google Gemini (`gemini-2.5-flash`) and Mistral (`mistral-large-latest`) APIs.
- **Prompt Engineering**: Custom-tailored prompts that analyze surrounding PDF text block, extract recruiter name, company, target job role, and write a human-sounding cold outreach message referencing the candidate's bio.
- **Bulk Action**: Support for bulk-draft generation to generate all emails in one click.

### D. Interactive Editing & Sender Workspace
- **Split-Screen Console**: Scrollable contact sidebar list displaying status dots next to a full-featured markdown text editor.
- **Manual Adjustments**: Ability to edit the Subject line and Body content of the generated email and save it.
- **Sequential SMTP Sender**: Sends emails to recruiters with the resume attached.
- **Batch Sending Throttle**: Loops through drafts and sends them sequentially, inserting a 2-second delay between dispatches to respect SMTP server spam rate limits.

### E. Integrations Diagnostics
- **SMTP Tester**: Form showing loaded `.env` environment variables and a button to test transporter credentials in real-time, outputting connection results or debug error logs.

---

## 5. Non-Functional Requirements
- **Performance**: PDF parse & extraction should execute in < 3 seconds for a 1-5 page document.
- **Security**: Resume is saved as a base64 string directly in MongoDB to ensure data integrity and avoid temporary disk permission blocks. Credentials are stored securely in `.env.local` (masked in the UI).
- **Aesthetics**: Sleek glassmorphism dark-mode UI with custom gradients, blur backdrops, and interactive animations.

---

## 6. Future Expansion Roadmap
1. **Analytics Dashboard**: Track email opens, clicks, and response rates.
2. **AI Follow-up Agents**: Automatically draft and send polite follow-up messages if no response is detected after 3-5 days.
3. **IMAP Reply Monitor**: Scan the candidate's inbox for incoming recruiter replies and alert them.
4. **Browser Extension**: A Chrome extension to clip recruiter emails and job postings straight from LinkedIn or Indeed into JobReach AI.
