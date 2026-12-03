# OutReach AI - Cold Email Recruiter Agent

OutReach AI is an intelligent, full-stack Next.js application designed to automate and scale recruiter outreach for job seekers. Upload a PDF or screenshot of recruiter leads, let the modular 5-provider AI engine (Cohere, OpenRouter, Groq, Gemini or Mistral) personalize cold emails using your career profile and send them sequentially with your resume attached.

---

## 🚀 Quick Start

### 1. Prerequisites
- **Node.js**: `v20+` (`v22+` / `v26+` supported)
- **MongoDB**: Ensure a local instance is running (`mongodb://localhost:27017/outreach`) or obtain a MongoDB Atlas URL.
- **Outbound Email**: A Gmail account connected via 1-Click Google OAuth directly in Settings.

### 2. Installation
Install the dependencies directly in the project directory:
```bash
npm install
```

### 3. Configuration
Copy the env template and customize your credentials:
```bash
cp .env.example .env.local
```
Open [`.env.local`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/.env.local) and configure your AI provider and Google OAuth credentials:
```env
MONGODB_URI=mongodb://127.0.0.1:27017/outreach
COHERE_API_KEY=your_cohere_key
OPENROUTER_API_KEY=your_openrouter_key
GROQ_API_KEY=your_groq_key
GEMINI_API_KEY=your_gemini_key
MISTRAL_API_KEY=your_mistral_key
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
```

### 4. Running Locally
Launch the Next.js development server:
```bash
npm run dev
```
Open **`http://localhost:3000`** in your browser. Run AI engine unit tests anytime with `npm run test:ai`.

---

## 📖 Project Documentation

OutReach AI includes an interactive, route-synced **Documentation Hub** (`/documentation`) directly in the application layout, plus a built-in **AI Models & Debugger** modal accessible from any AI provider selector. The documentation hub features dynamic page-level titles based on the active tab, a smooth-scrolling on-page Table of Contents and an integrated SMTP diagnostic tester.

Additionally, detailed engineering files are maintained inside the [`docs/`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/docs) folder:

1. **[`PRD.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/docs/PRD.md) (Product Requirements Document)**: Outlines the product vision, core problem solved, user personas and future development roadmaps.
2. **[`TechStack.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/docs/TechStack.md) (Technology Stack Specs)**: Detailed descriptions of the frontend styling (Tailwind CSS, Lucide Icons), backend (Next.js serverless routing), database models (Mongoose) and parsing engines used.
3. **[`Architecture.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/docs/Architecture.md) (System Architecture & Data Flows)**: Features a Mermaid flow diagram detailing the upload, extraction, AI draft generation and Nodemailer email dispatch sequences.
4. **[`Context.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/docs/Context.md) (Business & Outbound Best Practices)**: Contains guidelines on cold email lengths, personalization styles, data security/privacy configurations and Gmail anti-spam sending strategies.
5. **[`OngoingTasks.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/docs/OngoingTasks.md) (Task Logs & Implementations)**: Active task tracker for current implementations with previous completed tasks archived.
6. **[`Memory.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/docs/Memory.md) (Developer Logs & Decisions)**: Records permanent architectural decisions, tech constraints and bug resolution histories.
7. **[`GoogleOAuthProductionSetup.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/docs/GoogleOAuthProductionSetup.md) (Production Migration Guide)**: Step-by-step checklist for transitioning from local App Password fallback to permanent production Google OAuth 2.0.
8. **[`rules.md`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/rules.md) (Engineering & AI Modification Rules)**: Strict non-negotiable coding standards, typography constraints, scalability rules and bug-prevention guidelines.
