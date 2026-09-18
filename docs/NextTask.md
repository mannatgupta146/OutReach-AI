# Future Roadmap Specifications - OutReach AI

This document details the implementation strategies, API requirements, and schema designs for the remaining features of the next phase of OutReach AI product development.

---

## 1. Feature Specifications & Architectures

### A. Multi-Style Templates (Tone Shifter)
- **Goal**: Allow users to toggle between different email tones (e.g. Internship, Full-Time, Short Pitch, Highly Technical).
- **Implementation**:
  - Add a settings sub-panel or UI dropdown to configure the active tone.
  - Inject the chosen tone dynamically into the system prompt for the AI engines.
  - Fallback logic should gracefully inject standard fields (`[Job Title]`) depending on the selected template style if AI generation fails.

### B. System Robustness: Global E11000 Handling
- **Goal**: Ensure zero fatal crashes when dealing with MongoDB duplicate key (E11000) errors during bulk operations.
- **Implementation**:
  - `Contact.create` already handles this gracefully for paste combinations, but this should be audited globally (e.g., PDF import loops).
  - Provide clear UI warnings (using the yellow warning toast) instead of rejecting the entire bulk import payload.

### C. CSV & Excel Support
- **Goal**: Enable importing recruiter sheets downloaded from LinkedIn or database pools.
- **Implementation**:
  - Integrate a fast client-side library (`PapaParse`) or add `/api/import-csv` utilizing standard parsing.
  - Support column mapping (user maps column indices to `email`, `company`, `role`, `name`).
