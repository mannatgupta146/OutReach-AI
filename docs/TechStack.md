# Technology Stack Specifications - JobReach AI

JobReach AI uses a modern, light, and performance-oriented JavaScript/TypeScript stack. By using Next.js, the codebase stays unified (no separate frontend/backend processes) and highly portable.

---

## 1. Core Framework
- **Next.js (v16.3.1)**: Uses React 19 and the App Router.
  - **Why?**: Allows building serverless API routes (`/api/...`) and interactive UI pages inside a single workspace. This eliminates cross-origin resource sharing (CORS) issues and coordinates frontend and database logic easily.

---

## 2. Styling & Visual System
- **Tailwind CSS (v4.0)**: Modern CSS compiler with theme configurations embedded in CSS variables.
  - **Why?**: Rapid component building, fluid responsiveness, and native support for custom spacing and transitions.
- **Lucide React**: Vector icon suite.
- **Custom Theme**: Premium beige and cream light-mode glassmorphic aesthetics. Card containers use semi-translucent backdrops, soft shadow elements, and distinct violet action accents.

---

## 3. Database & Storage Layer
- **MongoDB**: Document-based storage.
  - **Why?**: Perfect for storing semi-structured JSON objects like contacts (which have varying fields like name, company, email, extracted context, dynamic links) and generated AI drafts.
- **Mongoose ODM (v8.x)**: Schema-based modelling tool.
  - **Why?**: Provides connection pooling caching in Next.js development server sessions (preventing connection limits from exceeding due to Hot Module Replacement reloads).
- **In-DB File Storage**: Candidate resumes are converted to base64 strings and stored directly in the `Profile` MongoDB collection.
  - **Why?**: Bypasses local filesystem write restrictions (e.g., EPERM errors, container limits in serverless deployments) and eliminates the need for expensive third-party S3 or Supabase Storage cloud setups.

---

## 4. Helper Engines & Libraries
- **Mistral Vision API (Pixtral)**: Evaluated via standard `fetch` completions hitting the `pixtral-12b-2409` vision endpoint.
  - **Why?**: Handles base64 image strings directly, enabling high-performance visual OCR and context extraction from recruiter screenshots.
- **Nodemailer (v6.x)**: Standard SMTP client for Node.js.
  - **Why?**: Allows secure connections to mail exchange servers (such as Gmail's `smtp.gmail.com`) using custom port configurations, SSL/TLS, attachments, and simultaneous HTML + text rendering.
- **Mistral Chat API**: Serves as the LLM engine for personalized cold email generation (`mistral-medium-latest` / `mistral-large-latest`).
  - **Why?**: Zero external SDK package dependencies, keeping bundling and deployments fast.

---

## 5. Security & Configuration
- **dotenv / Next.js Environment Handling**: Handles keys and SMTP passwords using a local `.env.local` file.
- **Credential Masking**: Sensitive variables (like API keys and passwords) are kept strictly on the server and are masked/hidden in the Settings client browser layout.
