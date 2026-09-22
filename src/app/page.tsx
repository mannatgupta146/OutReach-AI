"use client";

import Link from 'next/link';
import { ArrowRight, Send, Sparkles, Target, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
import SmoothScroller from '@/components/SmoothScroller';
import ParticleHero from '@/components/landing/ParticleHero';
import Preloader from '@/components/landing/Preloader';

export default function LandingPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const [activeHover, setActiveHover] = useState<'none' | 'logo' | 'button'>('none');

  useEffect(() => {
    // Delay the hero animations slightly to wait for the extended preloader to finish
    const ctx = gsap.context(() => {
      // The preloader fade out starts at 8.6s, so we sync the landing page entrance!
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 8.6 });

      tl.fromTo(
        '.hero-particle-container',
        { opacity: 0, scale: 0.95 },
        { opacity: 1, scale: 1, duration: 1.5, ease: "power2.out" }
      )
        .fromTo(
          '.hero-navbar',
          { y: -20, opacity: 0 },
          { y: 0, opacity: 1, duration: 1 },
          "-=1.0"
        );

      gsap.utils.toArray<HTMLElement>('.animate-on-scroll').forEach((section) => {
        gsap.fromTo(
          section,
          { y: 80, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: section,
              start: 'top 85%',
            },
          }
        );
      });

      // PREMIUM FOOTER OVERLAY ANIMATION
      // Scrubs a parallax Y-slide tied directly to the user's scroll.
      // (Removed scale/borderRadius as continuous scaling of a WebGL Canvas causes severe render glitches)
      if (footerRef.current) {
        gsap.fromTo(
          footerRef.current,
          { y: 150, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: footerRef.current,
              start: 'top 95%',
              end: 'top top', // Finishes exactly when it hits the top of the screen
              scrub: 1, // 1 second smoothing
            },
          }
        );
      }
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <>
      <Preloader />
      <SmoothScroller>

        <main ref={containerRef} className="relative z-10 w-full">
          <nav className="absolute top-0 left-0 w-full px-6 py-6 flex items-center justify-between z-50 hero-navbar opacity-0 pointer-events-none">
            
            {/* LOGO */}
            <div className="flex items-center gap-3.5 pointer-events-auto">
              {/* The logo box itself is the hoverable group and triggers the 3D plane look */}
              <div 
                className="group cursor-pointer w-11 h-11 rounded-xl bg-linear-to-br from-[#FF7A30] to-[#E04D00] flex items-center justify-center overflow-hidden transition-all duration-300 hover:scale-110 hover:shadow-lg hover:shadow-[#EA580C]/30 border border-white/20 relative"
                onMouseEnter={() => setActiveHover('logo')}
                onMouseLeave={() => setActiveHover('none')}
              >
                {/* 3D Inner shadow overlay for depth */}
                <div className="absolute inset-0 bg-linear-to-t from-black/10 to-transparent"></div>
                
                <Send 
                  className="w-5 h-5 text-white transform transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:-rotate-12 drop-shadow-sm relative z-10" 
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
              onMouseEnter={() => setActiveHover('button')}
              onMouseLeave={() => setActiveHover('none')}
            >
              <Link href="/dashboard" className="px-6 py-3 bg-stone-900 text-white rounded-full font-bold text-sm hover:bg-stone-800 transition-colors shadow-lg flex items-center gap-2">
                Start Applying <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </nav>

          {/* HERO SECTION */}
          <section className="relative min-h-screen w-full flex items-center justify-center pt-24 pb-32 overflow-hidden bg-[url('/grid-pattern.svg')] bg-size-[40px_40px]">
            {/* Subtle base texture opacity */}
            <div className="absolute inset-0 bg-background/80 backdrop-blur-[1px]" />
            
            <div className="relative z-10 max-w-350 mx-auto w-full px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              
              {/* LEFT COLUMN: TYPOGRAPHY */}
              <div className="flex flex-col items-start text-left pointer-events-none mt-10 lg:mt-0 lg:col-span-7 xl:col-span-7">
                {/* HEADLINE */}
                <h1 className="animate-fade-in-up animation-delay-100 opacity-0 text-5xl md:text-6xl lg:text-[76px] font-extrabold tracking-tight text-stone-900 leading-[1.05] mb-8">
                  Turn Cold Outreach <br className="hidden lg:block" />
                  Into <span className="text-[#E04D00]">Real Opportunities.</span>
                </h1>

                {/* SUPPORTING COPY */}
                <p className="animate-fade-in-up animation-delay-200 opacity-0 text-lg md:text-xl text-stone-600 font-medium max-w-2xl leading-relaxed">
                  AI-powered outreach that helps you discover recruiters, personalize your messages, and reach the right people faster.
                </p>
              </div>

              {/* RIGHT COLUMN: 3D PARTICLE ARTWORK */}
              <div className="relative w-full h-[50vh] lg:h-[70vh] flex items-center justify-center lg:col-span-5 xl:col-span-5">
                {/* Atmospheric Glow */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] h-[80%] bg-[#E04D00]/15 blur-[100px] rounded-full pointer-events-none" />
                
                {/* 3D Canvas Container */}
                <div className="absolute inset-0 hero-particle-container">
                  <ParticleHero activeHover={activeHover} mode="plane-only" />
                </div>
              </div>

            </div>
          </section>

          {/* FEATURES SECTION (Scroll Content) */}
          <section className="animate-on-scroll min-h-screen w-full bg-background/60 backdrop-blur-xl border-t border-card-border flex flex-col items-center justify-center p-6 lg:p-20 relative z-10">
            <div className="max-w-6xl mx-auto w-full">
              <div className="text-center mb-24">
                <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-foreground mb-6">
                  Supercharge Your Workflow
                </h2>
                <p className="text-lg text-stone-500 max-w-2xl mx-auto">
                  Leverage cutting-edge LLMs to analyze job descriptions and recruiter profiles to craft perfect pitch emails in seconds.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Feature 1 */}
                <div className="bg-card border border-card-border p-10 rounded-3xl shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-1 group">
                  <div className="w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center mb-6 group-hover:bg-primary transition-colors duration-300">
                    <Zap className="w-7 h-7 text-primary group-hover:text-white transition-colors" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-3">Lightning Fast</h3>
                  <p className="text-stone-500 leading-relaxed">
                    Generate hundreds of personalized drafts simultaneously using our optimized LangChain pipelines and fallback architectures.
                  </p>
                </div>

                {/* Feature 2 */}
                <div className="bg-card border border-card-border p-10 rounded-3xl shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-1 group">
                  <div className="w-14 h-14 rounded-2xl bg-[#EA580C]/10 flex items-center justify-center mb-6 group-hover:bg-[#EA580C] transition-colors duration-300">
                    <Target className="w-7 h-7 text-[#EA580C] group-hover:text-white transition-colors" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-3">Hyper-Personalized</h3>
                  <p className="text-stone-500 leading-relaxed">
                    Extract deep context from LinkedIn posts, job descriptions, and PDF uploads to create highly targeted outreach.
                  </p>
                </div>

                {/* Feature 3 */}
                <div className="bg-card border border-card-border p-10 rounded-3xl shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-1 group">
                  <div className="w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center mb-6 group-hover:bg-primary transition-colors duration-300">
                    <Sparkles className="w-7 h-7 text-primary group-hover:text-white transition-colors" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-3">Multi-Model AI</h3>
                  <p className="text-stone-500 leading-relaxed">
                    Switch seamlessly between Gemini 1.5 Pro and Mistral 8x7B to find the perfect tone and reasoning for your specific industry.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* HOW IT WORKS SECTION */}
          <section className="animate-on-scroll min-h-screen w-full bg-background/50 backdrop-blur-lg flex flex-col items-center justify-center p-6 lg:p-20 relative z-10 border-t border-card-border">
            <div className="max-w-5xl mx-auto w-full">
              <div className="text-center mb-24">
                <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-foreground mb-6">
                  How It Works
                </h2>
                <p className="text-lg text-stone-500 max-w-2xl mx-auto">
                  Three simple steps to transform your raw leads into highly personalized, ready-to-send campaigns.
                </p>
              </div>

              <div className="space-y-6">
                {/* Step 1 */}
                <div className="flex flex-col md:flex-row items-center gap-8 bg-card border border-card-border p-8 rounded-3xl shadow-sm hover:shadow-md transition-all duration-300">
                  <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center text-xl font-black text-primary shrink-0 border border-card-border">1</div>
                  <div>
                    <h3 className="text-2xl font-bold text-foreground mb-2">Import Your Leads</h3>
                    <p className="text-stone-500 text-lg">Upload a PDF list, paste a LinkedIn job description, or manually enter contact details. Our system extracts and structures the data instantly.</p>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="flex flex-col md:flex-row items-center gap-8 bg-card border border-card-border p-8 rounded-3xl shadow-sm hover:shadow-md transition-all duration-300">
                  <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center text-xl font-black text-primary shrink-0 border border-card-border">2</div>
                  <div>
                    <h3 className="text-2xl font-bold text-foreground mb-2">AI Generation</h3>
                    <p className="text-stone-500 text-lg">Select Gemini or Mistral to automatically cross-reference the lead's profile with your uploaded resume, generating a hyper-personalized pitch.</p>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="flex flex-col md:flex-row items-center gap-8 bg-card border border-card-border p-8 rounded-3xl shadow-sm hover:shadow-md transition-all duration-300">
                  <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center text-xl font-black text-primary shrink-0 border border-card-border">3</div>
                  <div>
                    <h3 className="text-2xl font-bold text-foreground mb-2">Review & Send Batch</h3>
                    <p className="text-stone-500 text-lg">Review the generated drafts in the dashboard, tweak them if necessary, and dispatch the entire batch with native SMTP integration.</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* TESTIMONIALS SECTION */}
          <section className="animate-on-scroll min-h-screen w-full bg-background/60 backdrop-blur-xl border-t border-card-border flex flex-col items-center justify-center p-6 lg:p-20 relative z-10">
            <div className="max-w-6xl mx-auto w-full">
              <div className="text-center mb-24">
                <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-foreground mb-6">
                  Loved by Job Seekers
                </h2>
                <p className="text-lg text-stone-500 max-w-2xl mx-auto">
                  See how OutReach AI is helping candidates land their dream roles faster.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="bg-card border border-card-border p-8 rounded-3xl shadow-sm">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center font-bold text-primary">JD</div>
                    <div>
                      <h4 className="font-bold text-foreground">John Doe</h4>
                      <p className="text-sm text-stone-500">Software Engineer</p>
                    </div>
                  </div>
                  <p className="text-stone-600 leading-relaxed italic">
                    "I was sending generic emails for months with no response. Within 2 weeks of using OutReach AI's personalized drafting, I booked 5 interviews!"
                  </p>
                </div>

                <div className="bg-card border border-card-border p-8 rounded-3xl shadow-sm">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 bg-[#EA580C]/20 rounded-full flex items-center justify-center font-bold text-[#EA580C]">SA</div>
                    <div>
                      <h4 className="font-bold text-foreground">Sarah Adams</h4>
                      <p className="text-sm text-stone-500">Product Manager</p>
                    </div>
                  </div>
                  <p className="text-stone-600 leading-relaxed italic">
                    "The ability to just drop in a PDF of recruiter leads and have the AI instantly write 50 tailored emails is literal magic. It saved me weeks of effort."
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* PRICING SECTION */}
          <section className="animate-on-scroll min-h-[80vh] w-full bg-background/50 backdrop-blur-lg border-t border-card-border flex flex-col items-center justify-center p-6 lg:p-20 pb-40 lg:pb-48 relative z-10">
            <div className="max-w-4xl mx-auto w-full text-center">
              <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight text-foreground mb-6">
                Simple, Transparent Pricing
              </h2>
              <p className="text-lg text-stone-500 max-w-2xl mx-auto mb-16">
                Run locally. Connect your own API keys. No monthly subscriptions.
              </p>

              <div className="bg-card border border-primary ring-4 ring-primary/20 p-12 rounded-3xl shadow-xl max-w-lg mx-auto">
                <h3 className="text-2xl font-bold text-foreground mb-2">Lifetime License</h3>
                <div className="text-5xl font-black text-primary mb-6">$49</div>
                <ul className="text-left space-y-4 mb-10 text-stone-600 font-medium">
                  <li className="flex items-center gap-3"><Zap className="w-5 h-5 text-primary" /> Local Desktop Client (Mac/Windows)</li>
                  <li className="flex items-center gap-3"><Zap className="w-5 h-5 text-primary" /> Unlimited Lead Extractions</li>
                  <li className="flex items-center gap-3"><Zap className="w-5 h-5 text-primary" /> Bring Your Own API Key (BYOK)</li>
                  <li className="flex items-center gap-3"><Zap className="w-5 h-5 text-primary" /> Native SMTP Dispatcher</li>
                </ul>
                <button className="w-full py-4 bg-primary text-white rounded-xl font-bold text-lg hover:bg-blue-800 transition-all shadow-md">
                  Get Started
                </button>
              </div>
            </div>
          </section>

          {/* FINAL CTA SECTION */}
          <section ref={footerRef} className="h-screen w-full bg-background/60 backdrop-blur-3xl border-t border-card-border flex flex-col items-center justify-center relative overflow-hidden -mt-24 z-20 shadow-[0_-20px_40px_-15px_rgba(0,0,0,0.05)]">
            
            {/* Particle Text as full screen background */}
            <div className="absolute inset-0 z-0 pointer-events-none opacity-100">
              <ParticleHero mode="text-only" />
            </div>

            <div className="relative z-10">
              {/* Keep for SEO, hide visually */}
              <h2 className="sr-only">Find your next Opportunity</h2>
            </div>
          </section>
        </main>
      </SmoothScroller>
    </>
  );
}
