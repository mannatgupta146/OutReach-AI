# Developer Cheatsheet (CLAUDE.md) - OutReach AI

This document contains standard commands and coding guidelines for the OutReach AI workspace.

## 🛠️ CLI Commands

All commands must be executed within the project root directory:

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts the Next.js local development server |
| `npm run build` | Builds the optimized production server bundles |
| `npm start` | Starts the production Next.js server (after build) |
| `npm run lint` | Runs ESLint scans across the codebase |
| `npm run test:ai` | Runs AI engine and role normalization unit tests |
| `npx tsc --noEmit` | Runs TypeScript compilation verification |

---

## 🎨 Technology Conventions

- **Application Root**: All React components, pages and API handlers live inside the `src/` directory (`src/app/`, `src/components/`, `src/lib/`, `src/models/`). Modular AI provider integrations live in `src/lib/ai/` (`cohere.ts`, `openrouter.ts`, `groq.ts`, `gemini.ts`, `mistral.ts`, `orchestrator.ts`) and are re-exported via `src/lib/ai.ts`.
- **Imports Alias**: Use the `@/` import alias (mapped to `src/`) for clean workspace imports (e.g. `import connectDB from '@/lib/db'`).
- **Database Rules**: All database schemas must reside in `src/models/`. Mongoose models should prevent compilation re-definition errors using `mongoose.models.ModelName || mongoose.model(...)`.
- **PDF Extraction**: Use the named export `PDFParse` from the `pdf-parse` package:
  ```typescript
  import { PDFParse } from 'pdf-parse';
  const parser = new PDFParse(buffer);
  const data = await parser.getText();
  ```
- **SMTP Outbound**: SMTP configurations are server-side only. Do not expose credentials or password variables to client components.
- **Styling System**: Tailwind CSS (v4) is configured inside `src/app/globals.css`. 
  - Use linear gradients (`bg-linear-to-*`) rather than old v3 syntax (`bg-gradient-to-*`).
  - Use trailing exclamation mark syntax for important overrides (e.g. `hover:bg-primary!` and `hover:border-primary!`).
  - Card modules should use the custom `.glass-panel` class for unified glassmorphic backgrounds.
