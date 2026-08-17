# System Architecture & Data Flows - JobReach AI

JobReach AI is structured as a single-workspace, full-stack Next.js application that integrates with a MongoDB database and external AI/SMTP service providers.

---

## 1. System Components Diagram

```mermaid
flowchart TD
    %% User Inputs
    UI_Resume[Resume PDF] -->|Upload| API_Settings[API: /api/settings]
    UI_Leads[Recruiter Leads PDF] -->|Upload| API_Extract[API: /api/extract-emails]
    
    %% Backend APIs
    subgraph NextJS_Backend [Next.js API Server]
        API_Settings
        API_Extract
        API_Generate[API: /api/generate-email]
        API_Send[API: /api/send-email]
        API_TestSMTP[API: /api/settings/test-smtp]
    end
    
    %% Database Models
    subgraph Mongo_Database [MongoDB Database]
        Model_Profile[(Profile Collection)]
        Model_Contact[(Contact Collection)]
    end
    
    %% Data Flow to DB
    API_Settings -->|Store Bio & Resume Base64| Model_Profile
    API_Extract -->|Parse text via PDFParse & Regex| Model_Contact
    
    %% AI Generation Flow
    Model_Profile -->|Read Candidate Bio| API_Generate
    Model_Contact -->|Read Raw Recruiter Context| API_Generate
    API_Generate -->|Query prompt| LLM_Service[AI: Gemini / Mistral]
    LLM_Service -->|Return structured JSON| API_Generate
    API_Generate -->|Save Subject, Body, Company & Role| Model_Contact
    
    %% Email Delivery Flow
    Model_Contact -->|Read Email Subject & Body| API_Send
    Model_Profile -->|Read Resume Base64 Buffer| API_Send
    API_Send -->|Create SMTP Connection| SMTP_Transporter[Nodemailer Transport]
    SMTP_Transporter -->|Attach Resume & Send| Recruiter_Inbox([Recruiter Email Inbox])
    
    %% Diagnostics Flow
    API_TestSMTP -->|Verify Auth credentials| SMTP_Server([Outbound SMTP Server])
end
```

---

## 2. Key Data Flow Sequences

### A. PDF Lead Parsing Sequence
1. Candidate uploads a recruiter listing PDF.
2. The server converts the file into an `ArrayBuffer` and passes it to the `PDFParse` parser.
3. The parser extracts the raw layout text streams.
4. A regular expression scans the text for email strings matching standard format rules.
5. For each email found:
   - The index of the string is located in the text block.
   - The server grabs a sliding window of **500 characters** surrounding the email (250 before, 250 after).
   - The email and this text slice are stored in the `Contact` collection in MongoDB with a default status of `extracted`.

### B. AI Email Personalization Sequence
1. The user clicks **Generate AI Email** for a contact.
2. The server queries MongoDB for:
   - The candidate's `Profile` details (name, email, and bio).
   - The `Contact` document (which contains the `rawContext` extracted from the PDF).
3. The server builds a structured system prompt that orders the LLM to extract company details and write a cold email referencing the candidate's achievements.
4. The LLM (Gemini `gemini-2.5-flash` or Mistral `mistral-large-latest`) parses the context, structures the output, and returns a JSON payload containing `name`, `company`, `role`, `subject`, and `body`.
5. The API route updates the contact in MongoDB and flags the status as `generated`.

### C. SMTP Dispatching Sequence
1. The user triggers email dispatching for a `generated` contact.
2. The server fetches the contact details (subject and body) and the candidate profile (which holds `resumeBase64` and `resumeName`).
3. The server converts `resumeBase64` into a standard binary `Buffer`.
4. It sets up a Nodemailer transporter using credentials from `.env.local` (e.g. `SMTP_PASS` App Password).
5. The transporter sends the email, automatically appending the resume buffer as an attachment.
6. On success, the contact's status in MongoDB is updated to `sent` with a timestamp. On failure, it is marked as `failed` with the SMTP error log recorded.

---

## 3. Database Schema Layouts

### Contact Document
- `name` (String, Optional): Inferred recruiter name.
- `email` (String, Required, Unique): Recruiter's email address.
- `company` (String, Optional): Inferred hiring organization.
- `role` (String, Optional): Target job role.
- `rawContext` (String, Optional): 500-character snippet of text from the source PDF.
- `status` (Enum: `extracted`, `generating`, `generated`, `sending`, `sent`, `failed`): Outbound workflow state.
- `subject` (String, Optional): Generated email subject line.
- `body` (String, Optional): Personalized email body.
- `sentAt` (Date, Optional): Outbound delivery timestamp.
- `error` (String, Optional): SMTP error details in case of failure.

### Profile Document
- `name` (String): Candidate name.
- `email` (String): Candidate return email address.
- `bio` (String): Professional skills bio.
- `resumeName` (String, Optional): Filename of the resume PDF.
- `resumeBase64` (String, Optional): Base64-encoded string representation of the PDF file.
- `resumeMimeType` (String): Defaults to `application/pdf`.
