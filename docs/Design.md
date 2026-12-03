# JobReach AI - Design & UI/UX Guidelines

This document outlines the core aesthetic, colors, UI components, and design philosophy driving the JobReach AI interface.

## 1. Core Philosophy & Aesthetic
JobReach AI employs a **Premium "Warm Paper" Minimalist** aesthetic. 
Unlike standard SaaS applications that use stark white backgrounds (`#ffffff`) or generic slate grays, this application uses a meticulously curated palette of warm stone, beige, and royal blue to convey a sense of elegance, focus, and modern productivity.

- **Warmth & Cleanliness**: Emulated through a highly polished, clean off-white ivory background (`#FCFBF8`) and sharp stone text colors.
- **Vibrancy**: Emulated through deep, punchy royal blue (`#1D4ED8`) accents for primary actions.
- **Glassmorphism**: Subtle drop shadows and pure white translucent card panels create a sense of depth without clutter.

---

## 2. Global Color Palette

These CSS variables are defined in `src/app/globals.css` and mapped to Tailwind's `@theme` directive.

### Base Colors
- **Background (`--background`)**: `#FCFBF8` - A premium, ultra-clean light ivory/paper background.
- **Foreground (`--foreground`)**: `#1c1917` - Warm dark stone 900 for primary text readability.
- **Muted Text (`--muted`)**: `#78716c` - Stone 500 for secondary text and subtitles.

### Card & Surface Colors
- **Card (`--card`)**: `#ffffff` - Solid white card panels that pop against the cream background.
- **Card Border (`--card-border`)**: `#EAE6DB` - Lighter, softer stone-beige borders.
- **Pill / Secondary Surface**: `#F4F0E6` - Cleaner, lighter beige used for toolbars, dropdowns, and individual segment pills.

### Action Colors (Brand & Semantic)
- **Primary / Accent (`--primary`)**: `#1D4ED8` - Deeper, punchier royal blue accent. Used strictly for core functional actions (e.g., "Add Contact", "Send Batch", "Send Email", "Save").
- **Brand / Landing Orange (`--landing-orange`)**: `#f97316` - The primary brand accent used for logos, landing page highlights, and the active sidebar navigation indicator.
- **AI Generation / Drafts**: Purple (`bg-purple-50 text-purple-600`) - Used specifically for AI-related generation metrics and the "Generate All Drafts" action to distinguish it from manual actions.
- **AI Provider Selector**: The Cohere, OpenRouter, Groq, Gemini and Mistral options use the same neutral white/stone dropdown treatment. Provider identity is communicated by the provider icon rather than a provider-specific color theme, and includes an **AI Models & Debugger** entry opening [`AIDebuggerModal`](file:///Users/mannatgupta146/Desktop/PROJECTS/OutReach%20AI/src/components/AIDebuggerModal.tsx).
- **Success (`--success`)**: `#15803d` - Green text with `#f0fdf4` background for success badges.
- **Warning (`--warning`)**: `#b45309` - Amber/Orange for warnings and duplicates.
- **Error (`--error`)**: `#b91c1c` - Red text with `#fef2f2` background for failures or destructive actions.

---

## 3. Typography & Spacing

- **Font Family**: System UI stack (`system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto...`). This ensures maximum legibility and OS-native performance without loading external web fonts.
- **Scaled Text**: The document root uses a responsive base size for enhanced readability:
  - Default: `14.5px`
  - Viewports at least 1280px: `14.75px`
  - Viewports at least 1600px: `15px`
  - Theme utility variables: `text-xs` is `0.8125rem`, `text-sm` is `0.885rem`, and `text-base` is `0.96rem`.
- **Headers**: High contrast, extra-bold tracking tight (`font-extrabold tracking-tight text-stone-900`).
- **Subtitles**: Muted, slightly smaller (`text-sm text-stone-500 mt-1.5`).

---

## 4. UI Components

### Buttons
1. **Primary Button (`.bg-primary`)**:
   - Deep royal blue background (`#1D4ED8`), white text (`#ffffff`), flat design (no gradients).
   - Hover state darkens to `#1E40AF`.
   - Used for core manual actions: "Add Contact", "Send Batch", "Send Email", "Save".
2. **AI Action Button**:
   - Light purple background (`bg-purple-50`), deep purple text (`text-purple-600`).
   - Hover state darkens background slightly (`hover:bg-purple-100`).
   - Used exclusively for AI-driven actions (e.g., "Generate All Drafts") to distinguish from manual actions.
3. **Secondary Button (`.bg-secondary`)**:
   - White background (`#ffffff`), royal blue text (`#1D4ED8`), stone-beige border (`#EAE6DB`).
   - Hover state warms to `#F4F0E6`.
   - Used for non-primary actions like "Edit Draft" or "Preview".

### Cards & Panels (`.glass-panel`)
- Standardized container for metrics, editor panels, and table wrappers.
- White background with a subtle border (`#EAE6DB`) and a dual-layered drop shadow (`0 1px 2px rgba(28, 25, 23, 0.04)`).
- **Hover State**: Elevates slightly with a neutral gray border (`#D1D5DB`) and a larger, softer shadow to encourage interaction.

### Inputs (`.glass-input`)
- Clean white background with stone borders.
- On `:focus`, the outline is removed, and the border explicitly transitions to the royal blue `--primary` color.

### Custom Segmented Toggles & Toolbars
- Found in the Contacts top header (Delay, Batch, Engine).
- **AI Selector**: A compact neutral dropdown lists Gemini, Mistral, Groq, OpenRouter and Cohere plus an **AI Models & Debugger** button to inspect live provider health and run isolated prompt checks. The selected provider is marked with a check icon, and provider icons provide visual identity without changing the surface color.
- **Individual Setting Pills**: Delay and Batch settings are split into their own distinct, fully interactive `bg-stone-100` pills (providing darker contrast against the white header). When hovered, the *entire pill* (icon, label, and selector) reacts seamlessly, transitioning the background to `bg-stone-200`. Native dropdowns are locked to `color-scheme: dark` to ensure a clean, opaque contrast against the light UI.

### Dynamic Screen-Responsive Toolbars
- To preserve strict horizontal spacing when the split-screen GSAP email composer is active, the left-hand toolbar buttons (e.g., "Advanced Filters", "Clear All", "Add Contact") dynamically hide their text strings (`hidden sm:inline` collapses completely via `selectedContact ? 'hidden' : 'sm:inline'`) leaving only their raw icons.

### Custom Scrollbar
- Minimalist 6px wide scrollbar.
- Track matches the background (`#FCFBF8`).
- Thumb is a rounded soft stone (`#EAE6DB`), darkening slightly on hover (`#D9D5C9`).

### Tooltip, Toast & Popover System
- Integrated via CSS `[data-tooltip]` attributes for zero-JS overhead on static controls.
- For scrollable table cells (such as combined multi-email leads capped at 2 rows with a `+N more` pill in Contacts) and animated containers (Dashboard `.animate-fade-in`), tooltips and feedback toasts use `createPortal(..., document.body)` with viewport bounds calculation (`getBoundingClientRect()`) so notifications and full email lists never clip against scroll wrappers.
- Dispatching email progress toasts display a `<Send />` icon while in-flight conflict alerts display `<Loader2 />` and warning notices display `<AlertCircle />`.
- Dashboard Paste mode keeps the input compact with a single-line `Paste Job Details` header row and a clickable `{count} email(s) detected` popover + inline `Combine` toggle pill.

---

---

## 5. Animations & Transitions

Smooth micro-interactions are crucial for a premium feel.
- **Fade In**: Base views utilize an `.animate-fade-in` utility with a 250ms transition.
- **Scale / Slide In**: Side panels and modals slide in from the right with a 500ms smooth bezier curve (`.animate-scale-in`). When panels mount instantly from cached `localStorage` state on page reload, animation durations dynamically skip (`duration: 0`) to prevent jarring slide-ins upon refresh.
- **Subtle Pulse**: Used for loading states or AI generation indicators (`.animate-pulse-subtle` - 3s ease-in-out).
- **Universal Transitions**: Hover effects on buttons, cards, and borders use `transition-all 0.25s cubic-bezier(0.16, 1, 0.3, 1)`.
- **Dynamic Auto-Scroll**: Heavy data views (Pie Charts, Deep Table Restorations) execute 300ms delayed `scrollIntoView({ behavior: 'smooth', block: 'center' })` triggers. This algorithmically sweeps the user's viewport directly down to actively opened table rows or analytics panels upon click/reload, removing manual scrolling friction.

### Premium Landing Page Immersions
- **Cinematic Preloader Sequence (GSAP + SVG)**: 
  - **Virtual Camera Pan**: Instead of moving DOM elements which causes layout reflows, an SVG `viewBox` is animated over 1.5s to act as a cinematic virtual camera gliding from the starting frame to the text logo.
  - **Paper Plane Physics**: A signature vibrant orange (`#F97316`) paper plane glides in on a dashed flight path. 
  - **Shatter VFX Swap Trick**: To prevent rendering seams on the plane before impact, the sequence employs a swap trick. A perfect solid plane is rendered during flight. At the exact millisecond of impact, it swaps to 4 hidden geometry fragments that instantly explode forward and downward to simulate realistic momentum. The dashed flight path also instantly vanishes on impact.
  - **Misplaced Letter Effect**: Rather than shattering the entire logo, the crash realistically jolts a single specific letter (the 'A') off its baseline, leaving it to dangle before it finally succumbs to gravity and plummets off-screen, creating a highly polished, cinematic transition.
- **Lenis Smooth Scroll**: Overrides the browser's native rigid scroll with physics-based buttery easing.
- **GSAP Timelines**: Staggered, hardware-accelerated entrance animations for hero text and cards.
- **WebGL Particle Field (Three.js)**: A subtle, interactive 3D background behind the landing page. Uses `THREE.Fog` matching the `--background` (`#FCFBF8`) to seamlessly fade 3D geometry into the flat CSS ivory background.

---

## 6. Layout Principles

1. **Sidebar Navigation**: Fixed left side. Background matches the main application exactly (`bg-background`) to create a perfectly seamless, airy flow without looking like a disconnected color strip. The active tab mimics a physical white card.
2. **Top Workspace Headers**: Flexbox row layouts with `flex-1 min-w-0` applied to the title containers to prevent squishing when toolbars (Bulk Actions, AI provider selector) grow wide on smaller screens.
3. **Data Tables**: Striped rows, sticky headers with `whitespace-nowrap` to prevent icon breaking, and fixed columns for actions.
4. **Modals**: Native custom React modals with backdrop blur (`backdrop-filter: blur(4px)`) over generic browser `alert()` prompts. Destructive actions (like Delete) use soft-red outlines instead of harsh solid red fills to maintain the warm aesthetic.
