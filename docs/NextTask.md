# Future Roadmap Specifications - OutReach AI

This document details the implementation strategies, API requirements, and schema designs for the remaining features of the next phase of OutReach AI product development.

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



### C. CSV & Excel Support
- **Goal**: Enable importing recruiter sheets downloaded from LinkedIn or database pools.
- **Implementation**:
  - Integrate a fast client-side library (`PapaParse`) or add `/api/import-csv` utilizing standard parsing.
  - Support column mapping (user maps column indices to `email`, `company`, `role`, `name`).





### H. Analytics Dashboards
- **Goal**: Visual track of campaign success metrics.
- **Metrics**:
  - Deliverability rates, open rates (tracked via transparent pixel tracking if enabled), bounce back reports, and IMAP reply detection.
