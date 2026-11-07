# Ongoing & Recently Completed Tasks - OutReach AI

This document is the active task tracker for current and ongoing implementations in OutReach AI. Each active task entry details the specific tech stack, the implementation scope, the core logic and the developer thought process.

---

## 🟢 ACTIVE TASKS

(No active tasks in flight at the moment. System is stable and ready for the next sprint.)

---

## 🔵 RECENTLY COMPLETED

### 61. Engineering Role Canonicalization, AI Failover Timeouts, Bulk Generation Pacing and Three.js Rendering Acceleration
- **What was done**:
  - **Symptom / User Requirement**:
    1. Leads with roles like "Software Engineering Intern" failed exact matching against "Software Engineer" templates, burning AI tokens and triggering Groq TPM rate limits.
    2. During Groq rate limits, secondary failover providers (Gemini and OpenRouter) timed out after 7s/8s before completing structured JSON generation.
    3. Rapid bulk AI generation fired consecutive requests without delays, exhausting provider token quotas.
    4. Two Three.js particle canvases on the landing page (3D plane and footer sand scratch card) caused severe rendering lag and high CPU/GPU load.
  - **Resolution**:
    1. **Engineering Canonicalization (`src/lib/roleUtils.ts`)**:
       - Added `engineering` to `normalizeRoleCategory` and `isLiteralRoleMatch`.
       - Roles like "Software Engineering Intern" now normalize to "software engineer" and match pre-approved templates in 0ms with 0 tokens.
    2. **Resilient AI Failover Timeouts (`src/lib/ai.ts`)**:
       - Increased Gemini structured data timeout from 8s to 15s and OpenRouter timeout from 7s to 14s (Mistral to 12s) without altering model names.
       - Ensures backup providers complete structured JSON formatting when primary engines cool down.
    3. **Bulk Generation Pacing Delay (`src/context/BulkActionContext.tsx`)**:
       - Injected a 1.2-second pause between consecutive AI generation requests to maintain token velocity safely below provider rate limits.
    4. **Three.js Performance & Offscreen Culling (`src/components/landing/ParticleHero.tsx`)**:
       - Bypassed per-frame CPU vertex re-upload loops for `plane-only` mode, rendering directly on the GPU.
       - Added `IntersectionObserver` viewport culling (`frameloop={isVisible ? "always" : "never"}`), reducing offscreen canvas resource usage to 0%.
       - Removed `<Environment preset="city" />` to eliminate heavy remote HDR downloads and WebGL cubemap overhead.
       - Scaled particle counts from 40,000 down to 8,000 (plane/text) and 10,000 (sand cover) and replaced `Math.sqrt` with squared distance checks (`distSq < cursorRadiusSq`).
- **Tech Stack**: Next.js App Router, Three.js, React Three Fiber, Regex Canonicalization, Concurrency Control, TypeScript.

---

> [!NOTE]
> All previous completed task entries (Tasks 1 through 60), root-cause analyses, architectural decisions and bug resolutions are permanently archived in [docs/Memory.md](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/docs/Memory.md). Keep this active tracker lightweight and focused on in-progress initiatives.
