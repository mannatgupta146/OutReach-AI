"use client";

import { useEffect, useState } from "react";
import gsap from "gsap";

export default function Preloader() {
  const [isLoading, setIsLoading] = useState(true);

  // Spans 2000 units across the virtual SVG world
  // Adds an aerial stunt (high swoop + hook) on screen 2 before hitting EXACTLY at (1570, 200) - targeting the 'A'
  const flightPath = "M -100 200 C 200 100, 300 300, 450 300 C 600 300, 600 100, 450 100 C 300 100, 400 300, 700 300 C 1000 300, 1100 -50, 1250 50 C 1400 150, 1300 250, 1570 200";

  useEffect(() => {
    document.body.style.overflow = "hidden";

    const tl = gsap.timeline({
      onComplete: () => {
        setIsLoading(false);
        document.body.style.overflow = "auto";
      }
    });

    // 1. SMOOTH CAMERA PAN (2.0s - 3.5s)
    // The camera stays on screen 1 initially, then gracefully glides to screen 2.
    // It takes a full 1.5 seconds to glide over, arriving at 3.5s, 
    // waiting a full second before the plane swoops in and crashes at 4.5s.
    tl.to("#preloader-svg", {
      attr: { viewBox: "1000 0 1000 400" },
      duration: 1.5,
      ease: "power2.inOut"
    }, 2.0);

    // We slide the HTML text overlay in perfectly synced with the SVG virtual camera pan
    tl.to(".text-overlay", {
      x: 0,
      duration: 1.5,
      ease: "power2.inOut"
    }, 2.0);

    // 2. IMPACT AT 4.5s
    // The plane flies into frame and hits the text exactly at 4.5s.
    tl.to(".text-overlay", {
      x: "+=20",
      y: "-=10",
      rotation: -5,
      transformOrigin: "center",
      duration: 0.1,
      yoyo: true,
      repeat: 1
    }, 4.5);

    // The overall container drops down
    tl.to(".plane-container", {
      y: 800,
      duration: 1.0,
      ease: "power3.in"
    }, 4.5);

    // Swap the solid plane for the shattered pieces at the exact moment of impact
    tl.set(".plane-solid", { opacity: 0 }, 4.5);
    tl.set(".plane-shatter", { opacity: 1 }, 4.5);

    // Instantly hide the dashed flight path at impact!
    tl.set(".dashed-path", { opacity: 0 }, 4.5);

    // The shattered pieces explode outwards!
    tl.to(".plane-piece", {
      x: () => gsap.utils.random(-150, 150),
      y: () => gsap.utils.random(-150, 150),
      rotation: () => gsap.utils.random(-360, 360),
      transformOrigin: "center",
      duration: 1.0,
      ease: "power3.out"
    }, 4.5);

    // 3. GRAVITY FALL LETTER BY LETTER (4.6s)
    // The text shatters and falls down, one letter at a time with random tumbling!
    tl.to(".crash-letter", {
      y: 1000,
      rotation: () => gsap.utils.random(-180, 180), // Each letter tumbles differently
      duration: 1.2,
      ease: "power3.in",
      stagger: {
        amount: 0.4, // Spread the fall over 0.4 seconds
        from: "random" // Randomly pick which letter falls first!
      }
    }, 4.6);

    // 4. FADE OUT (5.8s)
    tl.to(".preloader-overlay", {
      opacity: 0,
      duration: 0.8,
      ease: "power2.inOut"
    }, 5.8);

  }, []);

  if (!isLoading) return null;

  const outreachLetters = "OutReach".split("");
  const aiLetters = "AI".split("");

  return (
    <div className="preloader-overlay fixed inset-0 z-50 flex items-center justify-center bg-background overflow-hidden">

      {/* VIRTUAL CAMERA: Starts at X=0, pans to X=1000 */}
      <svg id="preloader-svg" className="absolute inset-0 w-full h-full pointer-events-none z-10" viewBox="0 0 1000 400" preserveAspectRatio="xMidYMid slice">
        <defs>
          <path id="flightPath" d={flightPath} />

          <mask id="path-mask">
            <path d={flightPath} pathLength="1" fill="none" stroke="white" strokeWidth="20" strokeDasharray="0.05 1" strokeDashoffset="0.05" opacity="1">
              <animate attributeName="stroke-dashoffset" from="0.05" to="-0.95" dur="4.5s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.42 0 0.58 1" />
            </path>
            <path d={flightPath} pathLength="1" fill="none" stroke="white" strokeWidth="20" strokeDasharray="0.05 1" strokeDashoffset="0.10" opacity="0.6">
              <animate attributeName="stroke-dashoffset" from="0.10" to="-0.90" dur="4.5s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.42 0 0.58 1" />
            </path>
            <path d={flightPath} pathLength="1" fill="none" stroke="white" strokeWidth="20" strokeDasharray="0.10 1" strokeDashoffset="0.20" opacity="0.2">
              <animate attributeName="stroke-dashoffset" from="0.20" to="-0.80" dur="4.5s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.42 0 0.58 1" />
            </path>
          </mask>
        </defs>

        {/* The dashed line itself (now Vibrant Orange) */}
        <use
          className="dashed-path"
          href="#flightPath"
          fill="none"
          stroke="#F97316"
          strokeWidth="4"
          strokeDasharray="10 15"
          mask="url(#path-mask)"
        />

        {/* The Paper Plane Container */}
        <g className="plane-container">
          <g>
            <g transform="scale(1.5) rotate(45) translate(-12, -12)">

              {/* Solid Plane - Visible during flight, hidden on impact */}
              <g className="plane-solid" fill="rgba(249, 115, 22, 0.2)" stroke="#F97316" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m22 2-7 20-4-9-9-4Z" />
                <path d="M22 2 11 13" />
              </g>

              {/* Shattered Pieces - Hidden during flight, swapped in on impact */}
              <g className="plane-shatter" opacity="0" fill="rgba(249, 115, 22, 0.2)" stroke="#F97316" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {/* Left Wing Top Half */}
                <path className="plane-piece" d="M 22 2 L 12 5.5 L 11 13 Z" />
                {/* Left Wing Bottom Half */}
                <path className="plane-piece" d="M 12 5.5 L 2 9 L 11 13 Z" />
                {/* Right Wing Top Half */}
                <path className="plane-piece" d="M 22 2 L 18.5 12 L 11 13 Z" />
                {/* Right Wing Bottom Half */}
                <path className="plane-piece" d="M 18.5 12 L 15 22 L 11 13 Z" />
              </g>

            </g>

            <animateMotion dur="4.5s" repeatCount="1" rotate="auto" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.42 0 0.58 1">
              <mpath href="#flightPath" />
            </animateMotion>
          </g>
        </g>
      </svg>

      {/* HTML Text Overlay - Starts positioned off-screen to the right (100vw), slides in perfectly synced with the camera pan */}
      <div
        className="text-overlay absolute inset-0 flex items-center justify-center pointer-events-none"
        style={{ transform: "translateX(100vw)" }}
      >
        <h1 className="flex gap-2 text-7xl md:text-9xl font-black tracking-tighter drop-shadow-sm">
          <div className="flex">
            {outreachLetters.map((l, i) => (
              <span key={i} className="crash-letter inline-block text-foreground">{l}</span>
            ))}
          </div>
          <div className="flex">
            {aiLetters.map((l, i) => (
              <span key={i} className="crash-letter inline-block text-foreground">{l}</span>
            ))}
          </div>
        </h1>
      </div>
    </div>
  );
}
