# Future Roadmap Specifications - JobReach AI

This document details the implementation strategies, API requirements, and schema designs for the remaining features of the next phase of JobReach AI product development.

---

## 1. Feature Specifications & Architectures

### A. Send History & Delivery Log
- **Goal**: Maintain an audit trail of outreach campaigns (sent, failed, pending, and skipped).
- **Schema Updates**:
  - Create a `DeliveryLogs` collection or embed an audit log array in `Contact`:
    ```typescript
    logs: Array<{
      action: 'generate' | 'send' | 'retry' | 'skip';
      timestamp: Date;
      status: 'success' | 'failure';
      details?: string;
    }>
    ```

### B. Retry Engine (SMTP Failures)
- **Goal**: Easily retry sending to failed contacts (e.g. SMTP timeouts or credential mismatches) without resetting email templates.
- **Implementation**:
  - Add a **"Retry Failed"** button in the bulk action toolbar.
  - Implement exponential backoff in the client loop when handling temporary SMTP socket errors.

### C. CSV & Excel Support
- **Goal**: Enable importing recruiter sheets downloaded from LinkedIn or database pools.
- **Implementation**:
  - Integrate a fast client-side library (`PapaParse`) or add `/api/import-csv` utilizing standard parsing.
  - Support column mapping (user maps column indices to `email`, `company`, `role`, `name`).

### D. Extraction Review (Manual Verification Steps)
- **Goal**: Confirm and adjust the AI-extracted metadata before triggering prompt generations.
- **Implementation**:
  - After PDF/OCR processing, show a draft checklist. Let users edit the fields (Name, Role, Company) on a table row before saving the changes to MongoDB.

### E. Multi-Style Templates
- **Goal**: Shift between outreach tones (e.g. Internship, Full-Time, Referral Request, Informal).
- **Implementation**:
  - Save customizable template prompt wrappers in Settings.
  - Let users select templates from a drop-down in the composer workspace to regenerate the draft dynamically.

### F. Advanced Filters & Search
- **Goal**: Filter lists once leads exceed 500+ records.
- **Implementation**:
  - Filter by date range, company size, target roles, or number of send attempts.

### G. Rate-Limit & SMTP Throttling Controls
- **Goal**: Customize sending delays to avoid getting flagged by spam filters.
- **Implementation**:
  - Add a slider in Settings to adjust batch sizes and delay times (e.g., send in batches of 10 with a 30-second pause).

### H. Analytics Dashboards
- **Goal**: Visual track of campaign success metrics.
- **Metrics**:
  - Deliverability rates, open rates (tracked via transparent pixel tracking if enabled), bounce back reports, and IMAP reply detection.
