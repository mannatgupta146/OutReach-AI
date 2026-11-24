# AI Coding Assistant Guidelines & Project Rules - OutReach AI

These rules are permanent workspace guidelines for all AI agents, LLM coding assistants, and automated code generation tools working in the OutReach AI repository.

---

## 1. Cardinal Rule: Strict Prompt-Driven Generation (Zero Hardcoded String Replacements)

When adding features, improving email quality, adjusting tone, fixing punctuation, or modifying outreach formatting:

- **NEVER use hardcoded string replacements or post-processing regex find-and-replace**:
  - Do NOT write post-processing functions (e.g. `str.replace(/.../, "...")`, `stripSemicolons`, `sanitizeCallToAction`, or regex overrides) to intercept generated LLM outputs and replace them with canned phrases in backend API routes (`src/app/api/generate-email/route.ts`, `src/app/api/generate-default-template/route.ts`, `src/app/api/contacts/route.ts`, `src/app/api/settings/route.ts`, or `src/lib/roleUtils.ts`).
  - Do NOT add on-load, on-save, or background auto-healing mutators that forcibly rewrite saved contact drafts or custom user templates with hardcoded sentences.

- **ALWAYS solve text generation, grammar, tone, and punctuation requirements through AI prompt engineering**:
  - Direct the LLM to output the desired text naturally by updating system prompts, developer rules, negative constraints, and few-shot examples in `src/app/api/generate-email/route.ts` and `src/app/api/generate-default-template/route.ts`.
  - Let the AI dynamically compose varied, natural, context-aware human prose rather than grafting robotic boilerplate onto its output.

---

## 2. Cold Email Generation Rules (Prompt Constraints)

All generation prompts must strictly enforce these constraints via system instructions:

1. **No Semicolons (`;`)**:
   - Cold emails must use crisp, conversational punctuation.
   - The LLM must be instructed to never use semicolons (`;`) in subjects or email bodies, using standard periods (`.`) and natural commas (`,`) instead.

2. **Flexible Call-to-Action (CTA)**:
   - Recruiter outreach must NEVER demand rigid time commitments (no "15-minute call", "30-minute chat", "quick call", or "meetup").
   - Outreach often leads to technical assessments, coding tests, or asynchronous reviews before any phone call. The CTA must invite next steps, mutual fit exploration, or an initial technical evaluation ("I would welcome the opportunity to discuss how my background fits your team or complete an initial technical assessment. Would you be open to exploring next steps?").

3. **Plain ASCII English & Standard Keyboard Hyphens**:
   - Use standard plain ASCII English characters only (e.g. "resume", not "résumé"; "cafe", not "café").
   - Use standard keyboard hyphens (`-`). Never use em dashes (`—`) or en dashes (`–`).

4. **No Oxford Comma**:
   - Do not place a comma before coordinating conjunctions ("and", "but") in lists or compound clauses.

5. **Concise Length & Natural Tone**:
   - Cold emails must remain under 150 words: Hook -> Pitch (technical proof) -> Flexible CTA -> Clean signature.
   - Tone must be authentic, confident, and direct without sounding arrogant or overly academic.

6. **No "Your Company" / Natural Opportunity Phrasing**:
   - If a lead does not specify a corporate company name (e.g. freelance work, contract gigs, direct founder hiring, or public @gmail.com addresses), NEVER write "your company" or "at your company".
   - System prompts must instruct the LLM to write naturally using "your team", "your project", or directly referring to the role (e.g. "I noticed you are looking for a [Role]" or "I would love to contribute to your team as a [Role]"). In tables and status trackers, use "Direct Opportunity".

7. **Natural Salutations & No "Hi Hiring Team"**:
   - When a recruiter's personal name is known, address them warmly (e.g. "Hi Prabal,").
   - When no personal recruiter name is known (or if the lead name is "Hiring Team" / "Not provided"), open the email body naturally with "Hi there," or "Hello,".
   - System prompts must instruct the LLM to NEVER generate "Hi Hiring Team," or "Dear Hiring Team," in the email body, as it sounds robotic and canned. In lead records and status tables, "Hiring Team" remains as the recipient designation.

8. **Dynamic Multi-Role Selection**:
   - When a job context or hiring post announces multiple open vacancies or roles, prompts must instruct the LLM to evaluate all listed vacancies against the candidate profile (target role, bio, and resume tracks) to select the single best matching role.
   - Prompts must remain generic and dynamic without hardcoding specific company names, hardcoded test postings, or fixed role examples.

---

## 3. Respect User Data & Custom Templates

- User-edited email drafts and custom templates stored in MongoDB are sacred. Never overwrite or mutate user text during GET/POST API requests.
- Role-specific templates defined by the user in Settings must be matched cleanly; dynamic roles route to AI with full resume and context.

---

## 4. Development & Workflow Conventions

- **Documentation**: Always update `docs/Context.md`, `docs/OngoingTasks.md`, and `docs/Memory.md` when completing architectural changes or solving bugs.
- **Git Commits**: Do NOT execute automated git commits; leave commit actions to the user.
- **File Links**: Always link to files using standard Markdown links with the `file:///` scheme.
- **Punctuation in Responses**: Adhere to the no-Oxford-comma guideline in explanations.

---

## 5. Universal & Dynamic Engineering Rule: Zero Hardcoding & Professional Architecture

- **Zero Hardcoded Company Names, Test Strings, or Predefined Roles**:
  - NEVER hardcode specific company names (e.g. Karvo, NKB Playtech, Gain, Neuralix, Enveu, Codiastic Soft), candidate leads, specific vacancies, or brittle keyword lists into codebase logic, regex, prompts, or fallback mechanisms.
  - All algorithms (extraction, clustering, sanitization, role matching, normalization, and subject generation) must be 100% universal, domain-agnostic, and data-driven, functioning cleanly for ANY corporate lead, role title, or job description.

- **Universal, High-Level Code Comments (Zero Predefined Test Data in Comments)**:
  - Code comments must explain the underlying architectural rationale, edge-case mechanics, and algorithmic intent.
  - NEVER cite specific user test leads, user companies, or ephemeral session test strings in code comments. Use clean, generic, illustrative domain examples (e.g. `"Software Engineer"`, `"Product Designer"`), never making the code look like it was tailored around predefined test data.

- **Dynamic Structural Parsing Over Keyword Blacklists**:
  - When parsing or sanitizing roles, companies, or subjects, use structural delimiters, grammatical patterns, and generic classification rather than maintaining fragile, incomplete keyword dictionaries.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
