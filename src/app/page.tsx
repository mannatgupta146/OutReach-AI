"use client"

import Link from "next/link"
import { ArrowRight, ArrowUpRight, CheckCircle2, Send } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)
import SmoothScroller from "@/components/SmoothScroller"
import ParticleHero from "@/components/landing/ParticleHero"
import Preloader from "@/components/landing/Preloader"
import "@/lib/threeTimer"

export default function LandingPage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const footerRef = useRef<HTMLElement>(null)
  const heroTlRef = useRef<gsap.core.Timeline | null>(null)
  const [isPreloaderDone, setIsPreloaderDone] = useState(false)
  const [activeHover, setActiveHover] = useState<"none" | "logo" | "button">(
    "none",
  )

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Hold hero entrance paused until Preloader signals fade-out / completion
      const tl = gsap.timeline({ defaults: { ease: "power3.out" }, paused: true })
      heroTlRef.current = tl

      tl.fromTo(
        ".hero-particle-container",
        { opacity: 0, scale: 0.96 },
        { opacity: 1, scale: 1, duration: 0.95, ease: "power2.out" },
        0,
      )
        .fromTo(
          ".hero-navbar",
          { y: -16, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.65,
            onComplete: () => {
              const nav = document.querySelector('.hero-navbar');
              if (nav) nav.classList.remove('pointer-events-none');
            },
          },
          0.05,
        )
        .fromTo(
          ".hero-left-col > *",
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65, stagger: 0.07, ease: "power2.out" },
          0.05,
        )

      gsap.utils
        .toArray<HTMLElement>(".animate-on-scroll")
        .forEach((section) => {
          gsap.fromTo(
            section,
            { y: 80, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 1,
              ease: "power3.out",
              scrollTrigger: {
                trigger: section,
                start: "top 85%",
              },
            },
          )
        })

      // PREMIUM FOOTER OVERLAY ANIMATION
      // Scrubs a parallax Y-slide tied directly to the user's scroll.
      // (Removed scale/borderRadius as continuous scaling of a WebGL Canvas causes severe render glitches)
      if (footerRef.current) {
        gsap.fromTo(
          footerRef.current,
          { y: 48 },
          {
            y: 0,
            opacity: 1,
            ease: "power2.out",
            scrollTrigger: {
              trigger: footerRef.current,
              start: "top 95%",
              end: "top top", // Finishes exactly when it hits the top of the screen
              scrub: 1, // 1 second smoothing
            },
          },
        )
      }
    }, containerRef)

    return () => {
      heroTlRef.current = null
      ctx.revert()
    }
  }, [])

  useEffect(() => {
    if (isPreloaderDone) {
      heroTlRef.current?.play()
    }
  }, [isPreloaderDone])

  return (
    <>
      <Preloader onComplete={() => setIsPreloaderDone(true)} />
      <SmoothScroller>
        <main ref={containerRef} className="relative z-10 w-full">
          <nav className="absolute top-0 left-0 w-full px-6 py-6 flex items-center justify-between z-50 hero-navbar opacity-0 pointer-events-none">
            {/* LOGO */}
            <div className="flex items-center gap-3.5 pointer-events-auto">
              {/* The logo box itself is the hoverable group and triggers the 3D plane look */}
              <div
                className="group cursor-pointer w-11 h-11 rounded-xl bg-orange flex items-center justify-center overflow-hidden transition-all duration-300 hover:scale-110 hover:shadow-lg hover:shadow-orange/30 border border-white/20 relative"
                onMouseEnter={() => setActiveHover("logo")}
                onMouseLeave={() => setActiveHover("none")}
              >
                {/* 3D Inner shadow overlay for depth */}
                <div className="absolute inset-0 z-0 bg-linear-to-t from-black/10 to-transparent pointer-events-none"></div>

                <Send
                  className="relative z-10 w-5 h-5 text-white! transform transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:-rotate-12 drop-shadow-sm"
                  strokeWidth={2.5}
                />
              </div>
              <span className="font-black text-[22px] tracking-tight text-stone-800">
                OUTREACH AI
              </span>
            </div>

            {/* BUTTON */}
            <div
              className="pointer-events-auto transition-transform hover:-translate-y-1 hover:shadow-lg rounded-full"
              onMouseEnter={() => setActiveHover("button")}
              onMouseLeave={() => setActiveHover("none")}
            >
              <Link
                href="/dashboard"
                className="px-6 py-3 bg-stone-900 text-white rounded-full font-bold text-sm hover:bg-stone-800 transition-colors shadow-lg flex items-center gap-2"
              >
                Start now <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </nav>

          {/* HERO SECTION */}
          <section className="relative min-h-[min(900px,100svh)] w-full flex items-center justify-center pt-28 pb-24 overflow-hidden bg-[url('/grid-pattern.svg')] bg-size-[40px_40px]">
            {/* Subtle base texture opacity */}
            <div className="absolute inset-0 bg-background/80 backdrop-blur-[1px]" />

            <div className="relative z-10 max-w-7xl mx-auto w-full px-2 lg:px-0 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-12 items-center">
              {/* LEFT COLUMN: TYPOGRAPHY */}
              <div className="hero-left-col flex flex-col items-start text-left mt-10 lg:mt-0 lg:col-span-7 xl:col-span-7">
                {/* HEADLINE */}
                <h1 className="text-5xl md:text-6xl lg:text-[76px] font-extrabold tracking-tight text-stone-900 leading-[1.02] mb-7">
                  Reach more recruiters <br className="hidden lg:block" />
                  with less{" "}
                  <span className="text-orange">work.</span>
                </h1>

                {/* SUPPORTING COPY */}
                <p className="text-lg md:text-xl text-stone-600 font-medium max-w-xl leading-relaxed">
                  Add your leads, create personal emails with AI, and send them
                  from one simple workspace.
                </p>

                <div className="mt-9 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pointer-events-auto">
                  <Link
                    href="/dashboard"
                    className="group inline-flex items-center justify-center gap-2 rounded-full bg-orange px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-900/15 transition-all duration-300 hover:-translate-y-0.5 hover:bg-orange hover:brightness-105 hover:shadow-xl"
                  >
                    Start your first campaign
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                  <a
                    href="#features"
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-card-border bg-card/70 px-6 py-3.5 text-sm font-bold text-stone-700 transition-all duration-300 hover:-translate-y-0.5 hover:border-stone-300 hover:bg-card"
                  >
                    See how it works
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                </div>

                <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium text-stone-500">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-success" /> Personal
                    emails, made faster
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-success" /> Send from
                    your inbox
                  </span>
                </div>
              </div>

              {/* RIGHT COLUMN: 3D PARTICLE ARTWORK */}
              <div className="relative w-full h-[46vh] min-h-80 lg:h-[70vh] flex items-center justify-center lg:col-span-5 xl:col-span-5">
                {/* Atmospheric Glow */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] h-[80%] bg-orange/15 blur-[100px] rounded-full pointer-events-none" />

                {/* 3D Canvas Container */}
                <div className="absolute inset-0 hero-particle-container">
                  <ParticleHero activeHover={activeHover} mode="plane-only" />
                </div>

                <div className="absolute bottom-5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-card-border bg-card/80 px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-stone-500 shadow-sm backdrop-blur-md">
                  From first message to follow-up
                </div>
              </div>
            </div>
          </section>

          {/* FEATURES SECTION (Scroll Content) */}
          <section
            id="features"
            className="animate-on-scroll w-full bg-secondary border-t border-card-border flex flex-col items-center justify-center px-2 py-24 lg:px-4 lg:py-32 relative z-10"
          >
            <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
              <div className="lg:col-span-4 rounded-3xl bg-stone-900 p-8 lg:p-10 text-white flex min-h-90 flex-col justify-between shadow-lg">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-soft mb-5">
                    One simple workspace
                  </p>
                  <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-6">
                    Everything you need to reach out.
                  </h2>
                  <p className="text-lg text-stone-300 leading-relaxed max-w-md">
                    Add leads, write clear emails, and send them from one place.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-sm font-bold text-stone-300">
                  <span className="h-2 w-2 rounded-full bg-orange-soft" />
                  Three simple steps
                </div>
              </div>

              <div className="lg:col-span-8 space-y-3">
                <div className="grid grid-cols-[auto_1fr_auto] items-start gap-5 rounded-2xl border border-card-border bg-card p-6 shadow-sm lg:grid-cols-[64px_1fr_auto] lg:gap-7 lg:p-7">
                  <span className="text-3xl font-black text-primary">01</span>
                  <div>
                    <h3 className="text-2xl font-bold text-foreground mb-2">
                      Add your leads
                    </h3>
                    <p className="text-stone-600 leading-relaxed">
                      Upload a PDF, paste a job description, or add contacts by
                      hand. We sort the details for you.
                    </p>
                  </div>
                  <span className="pt-1 text-xs font-bold uppercase tracking-[0.14em] text-primary">
                    Add
                  </span>
                </div>

                <div className="grid grid-cols-[auto_1fr_auto] items-start gap-5 rounded-2xl border border-card-border bg-card p-6 shadow-sm lg:grid-cols-[64px_1fr_auto] lg:gap-7 lg:p-7">
                  <span className="text-3xl font-black text-orange">
                    02
                  </span>
                  <div>
                    <h3 className="text-2xl font-bold text-foreground mb-2">
                      Write better emails
                    </h3>
                    <p className="text-stone-600 leading-relaxed">
                      Add your profile and job details. AI writes a short email
                      that fits the role.
                    </p>
                  </div>
                  <span className="pt-1 text-xs font-bold uppercase tracking-[0.14em] text-orange">
                    Write
                  </span>
                </div>

                <div className="grid grid-cols-[auto_1fr_auto] items-start gap-5 rounded-2xl border border-card-border bg-card p-6 shadow-sm lg:grid-cols-[64px_1fr_auto] lg:gap-7 lg:p-7">
                  <span className="text-3xl font-black text-success">03</span>
                  <div>
                    <h3 className="text-2xl font-bold text-foreground mb-2">
                      Check and send
                    </h3>
                    <p className="text-stone-600 leading-relaxed">
                      Read each draft, make changes, and send emails at a pace
                      that works for you.
                    </p>
                  </div>
                  <span className="pt-1 text-xs font-bold uppercase tracking-[0.14em] text-success">
                    Send
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* OUTREACH DETAILS SECTION */}
          <section className="animate-on-scroll w-full bg-background/60 border-t border-card-border flex flex-col items-center justify-center px-2 py-24 lg:px-4 lg:py-32 relative z-10">
            <div className="max-w-7xl mx-auto w-full">
              <div className="max-w-2xl mb-14">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-5">
                  What goes into each email
                </p>
                <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-foreground mb-6">
                  The more useful the details, the better the message.
                </h2>
                <p className="text-lg text-stone-500 leading-relaxed">
                  OutReach AI brings the right details together before it writes
                  a draft.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 border-y border-card-border">
                <div className="px-0 py-7 md:px-7 md:border-r border-card-border">
                  <p className="text-sm font-bold text-primary mb-4">
                    Your profile
                  </p>
                  <h3 className="text-xl font-bold text-foreground mb-3">
                    What you can do
                  </h3>
                  <p className="text-stone-500 leading-relaxed">
                    Add your resume, background, links, and the kind of role you
                    want.
                  </p>
                </div>
                <div className="px-0 py-7 md:px-7 md:border-r border-card-border border-t md:border-t-0">
                  <p className="text-sm font-bold text-orange mb-4">
                    The lead
                  </p>
                  <h3 className="text-xl font-bold text-foreground mb-3">
                    Who you contact
                  </h3>
                  <p className="text-stone-500 leading-relaxed">
                    Add the recruiter, company, role, and job details so the
                    email has a clear reason to start.
                  </p>
                </div>
                <div className="px-0 py-7 md:px-7 border-t md:border-t-0">
                  <p className="text-sm font-bold text-success mb-4">
                    The result
                  </p>
                  <h3 className="text-xl font-bold text-foreground mb-3">
                    A message that fits
                  </h3>
                  <p className="text-stone-500 leading-relaxed">
                    AI combines both sides into a short draft that you can read,
                    change, and send.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* SENDING DETAILS SECTION */}
          <section className="animate-on-scroll w-full bg-secondary border-t border-card-border flex flex-col items-center justify-center px-2 py-24 lg:px-4 lg:py-32 relative z-10">
            <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-20 items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-dark mb-5">
                  Before anything is sent
                </p>
                <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-foreground mb-6">
                  You are always in control.
                </h2>
                <p className="text-lg text-stone-600 leading-relaxed">
                  AI helps with the busy work. You decide what is good enough to
                  send.
                </p>
              </div>

              <div className="lg:col-span-7 divide-y divide-stone-300/70 border-y border-stone-300/70">
                <div className="grid grid-cols-[auto_1fr] gap-5 py-6">
                  <span className="text-2xl font-black text-primary/50">
                    01
                  </span>
                  <div>
                    <h3 className="text-xl font-bold text-foreground mb-2">
                      Read every draft
                    </h3>
                    <p className="text-stone-600 leading-relaxed">
                      Change the subject or message before it leaves your inbox.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-[auto_1fr] gap-5 py-6">
                  <span className="text-2xl font-black text-orange/60">
                    02
                  </span>
                  <div>
                    <h3 className="text-xl font-bold text-foreground mb-2">
                      Send at your pace
                    </h3>
                    <p className="text-stone-600 leading-relaxed">
                      Choose a delay between emails instead of sending
                      everything at once.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-[auto_1fr] gap-5 py-6">
                  <span className="text-2xl font-black text-success/60">
                    03
                  </span>
                  <div>
                    <h3 className="text-xl font-bold text-foreground mb-2">
                      Keep track
                    </h3>
                    <p className="text-stone-600 leading-relaxed">
                      See what was sent, what failed, and what still needs your
                      attention.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* BENEFITS SECTION */}
          <section className="animate-on-scroll w-full bg-stone-900 flex flex-col items-center justify-center px-2 py-24 lg:px-4 lg:py-32 relative z-10">
            <div className="max-w-7xl mx-auto w-full">
              <div className="max-w-2xl mb-14">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-soft mb-5">
                  Made for job seekers
                </p>
                <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white mb-6">
                  Spend your time on the replies.
                </h2>
                <p className="text-lg text-stone-300 leading-relaxed">
                  OutReach AI takes care of the repeat work while you keep the
                  message personal and the final choice yours.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 border-y border-stone-700/80">
                <div className="py-7 md:pr-8 md:border-r border-stone-700/80">
                  <span className="text-3xl font-black text-orange-soft">
                    01
                  </span>
                  <h3 className="text-2xl font-bold text-white mt-8 mb-3">
                    Save time
                  </h3>
                  <p className="text-stone-300 leading-relaxed">
                    Handle a full list of recruiter emails in one focused
                    session.
                  </p>
                </div>
                <div className="py-7 md:px-8 border-t md:border-t-0 md:border-r border-stone-700/80">
                  <span className="text-3xl font-black text-orange-soft">
                    02
                  </span>
                  <h3 className="text-2xl font-bold text-white mt-8 mb-3">
                    Stay personal
                  </h3>
                  <p className="text-stone-300 leading-relaxed">
                    Start with an AI draft, then make each message sound like
                    you.
                  </p>
                </div>
                <div className="py-7 md:pl-8 border-t md:border-t-0 border-stone-700/80">
                  <span className="text-3xl font-black text-orange-soft">
                    03
                  </span>
                  <h3 className="text-2xl font-bold text-white mt-8 mb-3">
                    Stay in control
                  </h3>
                  <p className="text-stone-300 leading-relaxed">
                    Use your own account, review every email, and choose when to
                    send.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* PRIVACY SECTION */}
          <section className="animate-on-scroll w-full bg-secondary border-t border-card-border flex flex-col items-center justify-center px-2 py-24 lg:px-4 lg:py-32 relative z-10">
            <div className="max-w-7xl mx-auto w-full flex flex-col lg:flex-row lg:items-center lg:justify-between gap-10">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-dark mb-4">
                  Your data stays with you
                </p>
                <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-foreground mb-4">
                  A private place for your job search.
                </h2>
                <p className="text-lg text-stone-600 leading-relaxed">
                  Connect your database, AI keys, and email account. You stay in
                  control of your information.
                </p>
              </div>
            </div>
          </section>

          {/* FINAL CTA SECTION */}
          <section
            ref={footerRef}
            className="isolate h-svh min-h-140 w-full bg-background/90 backdrop-blur-3xl border-t border-card-border flex flex-col items-center justify-center px-2 py-24 lg:px-4 lg:py-32 relative overflow-hidden z-20 shadow-[0_-20px_40px_-15px_rgba(0,0,0,0.05)]"
          >
            {/* Particle Text as full screen background */}
            <div className="absolute inset-0 z-0 pointer-events-none opacity-100">
              <ParticleHero mode="text-only" />
            </div>
          </section>
        </main>
      </SmoothScroller>
    </>
  )
}
