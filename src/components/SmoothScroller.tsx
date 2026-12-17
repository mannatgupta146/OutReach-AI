"use client";

import { useEffect, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ReactLenis, useLenis } from 'lenis/react';
import 'lenis/dist/lenis.css';

gsap.registerPlugin(ScrollTrigger);

function LenisScrollTriggerBridge() {
  const lenis = useLenis(() => {
    ScrollTrigger.update();
  });

  useEffect(() => {
    if (!lenis) return;
    const onResize = () => lenis.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
    };
  }, [lenis]);

  return null;
}

/**
 * Root Lenis smooth-scroll provider using Lenis's native RAF loop (`autoRaf: true`)
 * bridged to GSAP ScrollTrigger updates for silky wheel inertia across the page.
 */
export default function SmoothScroller({ children }: { children: ReactNode }) {
  return (
    <ReactLenis
      root
      autoRaf
      options={{
        autoRaf: true,
        lerp: 0.055,
        wheelMultiplier: 1.05,
        touchMultiplier: 1.4,
        smoothWheel: true,
        syncTouch: true,
        anchors: true,
        respectReducedMotion: false,
      }}
    >
      <LenisScrollTriggerBridge />
      {children}
    </ReactLenis>
  );
}
