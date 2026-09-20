# Ongoing & Recently Completed Tasks

This document is a fully independent tracker for active and recently completed implementations for the JobReach AI project. Each task entry is self-contained and details the specific tech stack used, what is happening, the core logic, and the developer thought process behind *how* it was achieved.

---

## 🟢 ACTIVE TASKS

### 1. Interactive 3D Background Polish
- **Status**: [ ] IN PROGRESS
- **Component**: `src/components/landing/Background3D.tsx`
- **Tech Stack**: Three.js, React Three Fiber (`@react-three/fiber`), React Three Drei (`@react-three/drei`), WebGL, React.
- **What is Happening**:
  - The application features a 3D particle/geometry background on the landing page, but it requires a high-end polish to meet the project's strict "Warm Paper Minimalist" premium aesthetic.
- **Main Logic & Thought Process (How to do it)**:
  - **Aesthetics & Blending**: The primary logic involves using `THREE.Fog` matched exactly to the CSS background color (`#FCFBF8`). This creates an infinite depth effect, allowing 3D objects to seamlessly fade into the flat 2D background rather than clipping harshly at the edges of the canvas.
  - **Performance Optimization**: Because this runs on the landing page, it must maintain a buttery 60FPS. The thought process is to leverage `InstancedMesh` for rendering thousands of particles in a single draw call, avoiding standard looping `<mesh>` overhead.
  - **Fluid Interactivity**: We want the background to feel alive. We will implement smooth cursor tracking logic inside the `useFrame` hook, applying subtle parallax math so the camera or particles react fluidly to the user's mouse movement without being distracting.
- **What Needs to be Done**:
  - Tweak camera FOV, lighting, and particle colors to match the warm stone palette.
  - Implement the `useFrame` mouse-interaction physics.
  - Validate mobile performance (disabling heavy effects on small viewports if necessary).

---

## 🔵 RECENTLY COMPLETED

### 1. Cinematic Preloader Sequence
- **Status**: [x] COMPLETED
- **Component**: `src/components/landing/Preloader.tsx`
- **Tech Stack**: GSAP (GreenSock Animation Platform), SVG Data Paths, React, Tailwind CSS.
- **What is Happening**:
  - A 5-second cinematic loading screen that transitions users into the app. A vibrant orange paper plane glides along a dashed flight path, violently crashes into the text logo, shatters into pieces, knocks the 'A' in 'AI' out of alignment, and then the entire logo plummets into the abyss due to gravity.
- **Main Logic & How We Did It**:
  - **Virtual Camera Pan (The "How")**: Animating heavy HTML `<div>` elements across a screen causes expensive browser layout reflows (jank). Our logic was to animate the `viewBox` attribute of the massive `<svg>` instead. By tweening the `viewBox` coordinates over 1.5 seconds, we created a flawless "virtual camera" that physically pans across a 2000-unit wide virtual canvas.
  - **The VFX Swap Trick (The "Thinking")**: We faced a challenge: if we drew a pre-shattered SVG plane, the seams would be visible while it was flying, looking ugly. Our solution was a visual swap trick. We rendered a flawless, solid SVG plane during flight. At exactly `4.5s` (impact time), GSAP instantly sets the solid plane to `opacity: 0` and reveals 4 hidden, fractured pieces at `opacity: 1`. 
  - **Physics & Momentum**: When the plane shatters, the pieces don't just pop up randomly. To make it realistic, we wrote math inside the GSAP tween (`gsap.utils.random`) that forces the X and Y coordinates to explode *forwards and downwards*. This preserves the actual kinetic momentum from the high-speed crash.
  - **The Misplaced Letter**: To fulfill the "actual life" aesthetic, the entire text doesn't shatter instantly on impact. Instead, we target the specific letter hit (the 'A', via the `.knocked-letter` class). At `4.5s`, it receives a localized jolt (rotation + X/Y offset) and dangles by a thread. A split second later at `4.6s`, a `stagger` animation triggers a gravity fall, sending all the letters tumbling down.
  - **Cleanup**: The dashed flight path is targeted via `.dashed-path` and instantly set to `opacity: 0` exactly on impact, cleaning up the screen before the final fade-out transition.
