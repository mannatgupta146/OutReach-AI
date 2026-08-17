# Technology Stack Specifications - JobReach AI

JobReach AI uses a modern, light, and performance-oriented JavaScript/TypeScript stack. By using Next.js, the codebase stays unified (no separate frontend/backend processes) and highly portable.

---

## 1. Core Framework
- **Next.js (v16.3.1)**: Uses React 19 and the App Router.
  - **Why?**: Allows building serverless API routes (`/api/...`) and interactive UI pages inside a single workspace. This eliminates cross-origin resource sharing (CORS) issues and coordinates frontend and database logic easily.

---

## 2. Styling & Visual System
- **Tailwind CSS (v4.0)**: Modern CSS compiler with theme configurations embedded in CSS variables.
  - **Why?**: Rapid component building, fluid responsiveness, and native support for dark mode gradients (`bg-linear-to-*` syntax) and transition utilities.
- **Lucide React**: Vector icon suite.
- **Custom Theme**: Sleek dark-mode glassmorphic aesthetics. Card containers use `backdrop-filter: blur(12px)` and translucent borders (`border-white/8`) over deep blue and violet radial gradient meshes.

---

## 3. Database & Storage Layer
- **MongoDB**: Document-based storage.
  - **Why?**: Perfect for storing semi-structured JSON objects like contacts (which have varying fields like name, company, email, extracted context) and generated AI drafts.
- **Mongoose ODM (v8.x)**: Schema-based modelling tool.
  - **Why?**: Provides connection pooling caching in Next.js development server sessions (preventing connection limits from exceeding due to Hot Module Replacement reloads).
- **In-DB File Storage**: Candidate resumes are converted to base64 strings and stored directly in the `Profile` MongoDB collection.
  - **Why?**: Bypasses local filesystem write restrictions (e.g., EPERM errors, container limits in serverless deployments) and eliminates the need for expensive third-party S3 or Supabase Storage cloud setups.

---

## 4. Helper Engines & Libraries
- **pdf-parse (v2.4.5)**: Mehmet Kozan's ESM-compliant wrapper around `pdfjs-dist`.
  - **Why?**: A pure TypeScript/JavaScript library that parses PDF files directly to text streams in Node.js server environments. Compatible with Next.js's ESM bundling rules.
- **Nodemailer (v6.x)**: Standard SMTP client for Node.js.
  - **Why?**: Allows secure connections to mail exchange servers (such as Gmail's `smtp.gmail.com`) using custom port configurations, SSL/TLS, and attachments.
- **Gemini REST API**: Evaluated via standard `fetch` commands using `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`.
  - **Why?**: Acts as a lightweight, zero-dependency LLM solution, requiring no additional npm package overhead.
- **Mistral REST API**: Evaluated via standard `fetch` calls to `https://api.mistral.ai/v1/chat/completions`.
  - **Why?**: A robust alternative LLM with full JSON mode format compatibility, allowing zero-dependency API calls.

---

## 5. Security & Configuration
- **dotenv / Next.js Environment Handling**: Handles keys and SMTP passwords using a local `.env.local` file.
- **Credential Masking**: Sensitive variables (like API keys and passwords) are kept strictly on the server and are masked/hidden in the Settings client browser layout.
