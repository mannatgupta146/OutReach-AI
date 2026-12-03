# Business Domain & Project Context - OutReach AI

## 1. Background & Context
OutReach AI is developed as a showcase portfolio application to demonstrate:
1. **Full-stack Node.js/Next.js Proficiency**: Utilizing Serverless API routing alongside React state management.
2. **AI Agent Integration**: Formatting system prompts, parsing LLM JSON schema outputs, and using AI for hyper-personalized messaging.
3. **Outbound Operations**: Managing background database streams, network fault tolerance (exponential backoff), and connecting to standard mail transfer protocols (SMTP).

---

## 2. Business Value & Productivity
Searching for jobs requires targeted, persistent outreach. Recruiter inbox studies show that:
- Personalized emails receive **3x to 4x higher open and reply rates** than generic "one-size-fits-all" templates.
- Explicitly referencing the recruiter's company and target role demonstrates attention to detail.
- Speed is key: reaching out to a recruiter shortly after a job posting is published increases interview conversion rates.

OutReach AI enables job seekers to personalize their outreach at scale, reducing the time required to contact 50+ companies from days to under 30 minutes.

---

## 3. Cold Emailing Best Practices & Guidelines
To maintain high sender authority and avoid being flagged by spam filters, OutReach AI incorporates the following principles:

### A. Rate Throttling
Sending 50-60 emails at the exact same second will trigger email service provider (ESP) spam detection. OutReach AI sends emails **sequentially with a user-defined delay (default: 5-second delay)** between each send. For larger lists (e.g. 100+ leads), users are encouraged to send in small batches.

### B. Personalization Depth & Strict Grammar Rules
AI-generated pitches focus on brevity. Recruiter emails should be under **150 words** and direct:
1. **The Hook**: Mention the specific target job and company name exactly (using `[Company]` and `[Recruiter Name]` placeholders).
2. **The Pitch**: One sentence outlining key technical experience (extracted from the candidate bio) that matches the company's stack.
3. **The Call to Action (CTA)**: A flexible, professional closing that avoids rigid time limits (such as demanding a 15-minute or 30-minute call) and explicitly accommodates initial technical assessments, coding evaluations or mutual fit discussions rather than presumptuously demanding an immediate phone call ("I would welcome the opportunity to discuss how my background fits your team or complete an initial technical assessment. Would you be open to exploring next steps?").
4. **Grammar & Formatting Constraints**: Oxford commas before coordinating conjunctions ("and", "but") and semicolons (;) are strictly prohibited in generation prompts to ensure a punchy, natural conversational tone without robotic, academic punctuation. In accordance with permanent workspace rules ([AGENTS.md](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/AGENTS.md)), all tone, grammar, and punctuation constraints are solved purely through AI prompt engineering; hardcoded post-processing regex string substitutions and canned phrase injections are prohibited. Recruiter names are universally normalized to Title Case (e.g. "Hi Prabal,"), eliminating awkward lowercase scrapings from job boards. Missing or malformed company tags are instantly flagged via custom syntax highlighting to prevent accidental generic sends.
5. **Universal Opportunity Support & "Direct Opportunity" Alignment**: For outreach leads where no specific corporate employer is named (such as freelance work, contract gigs, stealth startups, or recruiters using consumer webmail like `@gmail.com`), the application labels the opportunity as "Direct Opportunity" across tables, modals, and trackers. Generation prompts strictly forbid writing "your company" or "at your company", directing the AI to refer naturally to "your team", "your project", or reference the target job opening directly.
6. **Natural Salutations & Prohibition of "Hi Hiring Team"**: When an outreach contact lacks an identified individual recruiter name, the lead record retains "Hiring Team" for tracking purposes, but the email body is instructed never to open with "Hi Hiring Team," or "Dear Hiring Team,". Instead, cold outreach emails naturally open with warm, conversational greetings such as "Hi there," or "Hello,".

### C. 1-Click Direct Google OAuth Security & Multi-Port Resilience
For users connecting via Gmail, OutReach AI uses **1-Click Google OAuth 2.0 Direct Transport**: Candidates authorize their Gmail account with a single click ("Connect Gmail"). The application securely exchanges and manages encrypted refresh tokens behind the scenes, eliminating technical setup. Outbound dispatches leverage dual-port socket resilience (Port 587 STARTTLS / Port 465 SSL) and automated App Password fallback to ensure maximum delivery uptime.

### D. Multi-Layer Idempotency & Double-Click Guards
Recruiter relationships can be damaged if accidental double-clicks or browser retries send duplicate pitches to the same person. OutReach AI prevents duplicates through synchronous UI ref locks, an in-process memory mutex, atomic database state transitions and cryptographic draft-specific idempotency keys. Re-submissions return a cached confirmation immediately without touching the mail server.

---

## 4. Privacy & Data Ownership
Unlike cloud-hosted SaaS tools, OutReach AI is designed to run locally:
- **Local Database**: Candidate profiles, resumes and contacts are stored in the user's own MongoDB database, ensuring total control over personal data.
- **Direct API Keys**: The user connects directly to Cohere, OpenRouter, Groq, Gemini and Mistral using their own API keys, preventing third parties from harvesting or training models on their resumes.
- **Client Cache**: Uses Zustand to keep loaded leads and profile parameters in memory, avoiding repetitive round-trips to the DB.

### E. Structured AI Provider Fallbacks
OutReach AI implements a modular, resilient multi-provider AI pipeline across 5 integrated LLM providers:
1. **Cohere**: Flagship reasoning (`command-a-plus-05-2026`) and vision (`command-a-vision-07-2025`).
2. **OpenRouter**: Free catalog routing (`particle-ai/particle-1:free`, `nvidia/nemotron-3.5-super-vl:free`).
3. **Groq**: Ultra-fast inference (`openai/gpt-oss-20b`, `qwen/qwen3.8-27b`).
4. **Gemini**: Flagship Google AI (`gemini-3.8-flash`).
5. **Mistral**: European AI backup (`mistral-medium-latest`, `pixtral-12b-2409`).

Each provider is encapsulated in its own isolated module under `src/lib/ai/`, orchestrated via a cascading fallback pipeline with an interactive AI Model Debugger and diagnostics suite.
The system employs structured schemas across primary and fallback AI providers with strict validation to prevent malformed responses.

### F. Candidate Contact Credentials & Formatted Email Signatures
Candidate contact details include international country code selection (featuring India 🇮🇳 +91 by default, top global hiring regions, and custom dial code overrides) and clean auto-spaced phone formatting. Per outbound deliverability standards, signatures display a bare contact number without redundant "Phone:" or "Contact:" labels:
```
Best regards,
Mannat Gupta

+91 95413 43049

GitHub: https://github.com/mannatgupta146
LinkedIn: https://www.linkedin.com/in/mannatgupta146/
Portfolio: https://man-os-dev.vercel.app/
```
Credentials auto-save to MongoDB with debouncing and synchronize synchronously with local storage so input is never lost across browser reloads or wizard step transitions.

### G. Unified Full-Width Settings Hub Architecture
All five wizard steps of Candidate Settings (Credentials, Biography, Links, Default Email and Role Resumes) use consistent full-canvas width (`w-full`) modular card layouts. Segmented step indicators and wizard navigation controls align with card boundaries across mobile, tablet and desktop displays, providing smooth step transitions without irregular width jumps. Active wizard steps persist across browser reloads via two-tier URL query parameter (`?tab=...`) and `localStorage` synchronization.
### H. Verified Single Working Model & Multi-Provider Cascade
The primary model is configured to `baidu/ernie-5.5-flash-preview:free`, which achieves 100% uptime, native structured JSON schema compliance, and fast 1.3 to 5.5s generation. When single-model mode is active (`OPENROUTER_FALLBACK_MODELS=none`), OpenRouter directly queries this single working endpoint, preventing edge routing to sluggish (100B+ reasoning) or upstream-throttled free pools. OpenRouter requests use `reasoning: { exclude: true }`, ensuring compatibility with endpoints where internal reasoning is mandatory while omitting chain-of-thought tokens from the output payload. Structured output pipelines enforce non-English / foreign script (CJK, Cyrillic) rejection, instantly triggering failover to Groq or Gemini if multilingual models leak training meta-chatter. All cleaners strip section label prefixes (`Paragraph 1:`, `Paragraph 2:`) to ensure complete multi-paragraph preservation.
Downstream fallbacks are anchored by ultra-fast alternatives: Groq routes to `qwen/qwen3.8-27b` (492ms to 865ms latency with zero reasoning token bloat), Gemini routes to `gemini-3-flash-preview` to prevent 503 high-demand stalls, and Mistral acts as a resilient final tier. In-process concurrency is bounded by an asynchronous FIFO queue (defaulting to 2 concurrent requests, configurable via `OPENROUTER_MAX_CONCURRENT`) to prevent request bursts. The engine accounts for OpenRouter's free-tier account rate limit (20 req/min, 50 req/day for unpaid accounts; 1,000 req/day with credits), failing fast (< 200ms) on `openrouter_free_tier_daily` so the application seamlessly falls back to Groq, Gemini and Mistral without blocking the user. All requests enforce strict JSON validation and log diagnostic metadata without leaking credentials.
