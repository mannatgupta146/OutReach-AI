# Future Roadmap Specifications - OutReach AI

This document details the implementation strategies, API requirements, and schema designs for the remaining features of the next phase of OutReach AI product development.

---

## 1. Feature Specifications & Architectures

### A. Multi-Style Templates & Context Architecture (Tone Shifter)
- **Goal**: Allow users to toggle between different email tones (e.g. Standard, Internship, Networking, Highly Technical) to adapt to different outreach scenarios.
- **Architecture & Implementation Strategy**:
  - **Database Level (`Profile.ts`)**: Add a new `outreachStyle` string field to the Profile schema (default: `'standard'`).
  - **State Level (`appStore.ts`)**: Update the Zustand store to hold `outreachStyle` in the profile state slice.
  - **UI Level (`settings/page.tsx`)**: Introduce a 4th tab ("Preferences" or "Style") featuring a stylized radio-group grid for users to visually select their desired outreach tone.
  - **API Level (`api/generate-email/route.ts`)**:
    - Build a context dictionary mapping styles to specific prompt injection blocks.
    - Inject the selected style's block into the final system prompt under a `STYLE OVERRIDES` section.
    - Fallback logic gracefully defaults to `standard` if no style is provided.

### B. System Robustness: Global E11000 Handling
- **Goal**: Ensure zero fatal crashes when dealing with MongoDB duplicate key (E11000) errors during bulk operations.
- **Architecture & Implementation Strategy**:
  - **Database & API Layer**: Wrap all bulk `.insertMany()` or parallel `.save()` operations (especially in CSV imports or PDF scrapers) in `try/catch` blocks. Specifically trap the MongoError code `11000`.
  - **Error Normalization**: Instead of throwing 500 status codes, the API should return a 207 Multi-Status or a 200 OK with a detailed `results` object (e.g., `{ successCount: 5, duplicatesSkipped: 2 }`).
  - **UI Layer**: Utilize the existing Zustand toast notification system (`addToast`) to gracefully inform the user (e.g., "5 contacts imported, 2 skipped as duplicates") using a yellow warning toast.

### C. CSV & Excel Support
- **Goal**: Enable importing recruiter sheets downloaded from LinkedIn or database pools.
- **Architecture & Implementation Strategy**:
  - **Client-Side Parsing**: Integrate `PapaParse` directly in the browser to parse CSV files. This avoids server-side memory limits and allows instant UI feedback.
  - **Column Mapping UI**: Build an interactive modal where users can drag/drop or map their CSV headers (e.g., "First Name", "Email Address") to the application's required schema (`name`, `email`, `company`, `role`).
  - **Batch API Transport**: Send the mapped, normalized JSON payload to a dedicated `/api/import-contacts` route in manageable chunks (e.g., 100 per request).
  - **Database Persistence**: Use the E11000-safe bulk insert logic (defined in Feature B) to commit these contacts, ensuring duplicates are silently skipped.
