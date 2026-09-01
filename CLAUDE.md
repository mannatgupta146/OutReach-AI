# Developer Cheatsheet (CLAUDE.md) - OutReach AI

This document contains standard commands and coding guidelines for the OutReach AI workspace.

## 🛠️ CLI Commands

All commands must be executed within the `frontend/` directory:

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts the Next.js local development server |
| `npm run build` | Builds the optimized production server bundles |
| `npm start` | Starts the production Next.js server (after build) |
| `npm run lint` | Runs ESLint scans across the codebase |

---

## 🎨 Technology Conventions

- **Application Root**: All React components, pages, and API handlers live inside the `frontend/` directory. Do not add code to the root project level or separate backend folders.
- **Imports Alias**: Use the `@/` import alias (mapped to `src/`) for clean workspace imports (e.g. `import connectDB from '@/lib/db'`).
- **Database Rules**: All database schemas must reside in `frontend/src/models/`. Mongoose models should prevent compilation re-definition errors using `mongoose.models.ModelName || mongoose.model(...)`.
- **PDF Extraction**: Use the named export `PDFParse` from the `pdf-parse` package:
  ```typescript
  import { PDFParse } from 'pdf-parse';
  const parser = new PDFParse(buffer);
  const data = await parser.getText();
  ```
- **SMTP Outbound**: SMTP configurations are server-side only. Do not expose credentials or password variables to client components.
- **Styling System**: Tailwind CSS (v4) is configured inside `frontend/src/app/globals.css`. 
  - Use linear gradients (`bg-linear-to-*`) rather than old v3 syntax (`bg-gradient-to-*`).
  - Use standard spacing numbers (e.g. `max-w-50` or `max-w-37.5`) instead of arbitrary pixel dimensions (e.g. `max-w-[200px]`).
  - Card modules should use the custom `.glass-panel` class for unified glassmorphic backgrounds.
