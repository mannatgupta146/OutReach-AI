# Component Extraction & File Size Limits

## Core Philosophy
We strictly avoid "God files". Do not write full, monolithic code in a single file (like a massive `page.tsx` that handles rendering 5 different modals, multiple contexts, and complex local state).

## Rules
1. **Extract Modals and Overlays**: Any modal, dialog, popup, or overlay MUST be extracted into its own distinct component inside `src/components/` (e.g. `src/components/modals/PdfExportModal.tsx`).
2. **Component Granularity**: If a file exceeds ~300-400 lines of JSX, it is a clear sign that the UI should be decomposed into smaller sub-components.
3. **Colocation**: If a component is only used by one specific page, you may colocate it inside a `_components/` directory next to the page route, or put it in the global `src/components/` directory.
4. **Single Responsibility**: Components should do one thing well. If a `page.tsx` file is handling data fetching, sorting logic, and 5 distinct layout sections, break the layout sections into `*View` components (e.g., `AnalyticsSendingView`, `AnalyticsRolesView`).

**Failure to adhere to this rule will result in rejected code.**
