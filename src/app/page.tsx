"use client";

import Link from 'next/link';
import { ArrowRight, Send, Sparkles, Target, Zap } from 'lucide-react';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
import SmoothScroller from '@/components/SmoothScroller';
import Background3D from '@/components/landing/Background3D';
import Preloader from '@/components/landing/Preloader';

export default function LandingPage() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Delay the hero animations slightly to wait for the extended preloader to finish
    const ctx = gsap.context(() => {
      // The preloader fade out starts at 8.6s, so we sync the landing page entrance!
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 8.6 });

      tl.fromTo(
        '.hero-logo',
        { y: 80, opacity: 0, scale: 0.8, rotationX: 45 },
        { y: 0, opacity: 1, scale: 1, rotationX: 0, duration: 1.2, ease: "expo.out" }
      )
      .fromTo(
        '.hero-title',
        { y: 50, opacity: 0, filter: "blur(10px)" },
        { y: 0, opacity: 1, filter: "blur(0px)", duration: 1, ease: "power3.out" },
        '-=0.8'
      )
      .fromTo(
        '.hero-desc',
        { y: 30, opacity: 0, filter: "blur(5px)" },
        { y: 0, opacity: 1, filter: "blur(0px)", duration: 1 },
        '-=0.8'
      )
      .fromTo(
        '.hero-button',
        { y: 30, opacity: 0, scale: 0.9 },
        { y: 0, opacity: 1, scale: 1, duration: 1, ease: "back.out(1.5)" },
        '-=0.8'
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
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <>
      <Preloader />
      <SmoothScroller>
        <Background3D />
      
      <main ref={containerRef} className="relative z-10 w-full">
        {/* HERO SECTION */}
        <section className="min-h-screen w-full flex flex-col items-center justify-center p-6 relative">
          <div className="max-w-3xl w-full text-center space-y-8">
            <div className="hero-logo w-24 h-24 rounded-4xl bg-zinc-900 flex items-center justify-center mx-auto mb-12 shadow-2xl relative overflow-hidden group">
              <div className="absolute inset-0 bg-linear-to-tr from-primary/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <Send className="w-12 h-12 text-white relative z-10 -ml-1 group-hover:scale-110 transition-transform duration-500" />
            </div>
            
            <h1 className="hero-title text-6xl md:text-8xl font-black tracking-tighter text-foreground drop-shadow-sm">
              Automate Your <span className="text-primary">Cold Emails</span>
            </h1>
            
            <p className="hero-desc text-xl md:text-2xl text-stone-600 max-w-2xl mx-auto leading-relaxed font-medium">
              The premium AI-powered bulk email outreach platform designed exclusively for modern recruiters.
            </p>
            
            <div className="hero-button pt-12">
              <Link 
                href="/dashboard" 
                className="inline-flex items-center gap-3 px-10 py-5 bg-primary text-white rounded-2xl font-bold text-lg hover:bg-blue-800 transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1 hover:ring-4 ring-primary/20"
              >
                Enter Application
                <ArrowRight className="w-6 h-6" />
              </Link>
            </div>
          </div>

          {/* Scroll Indicator */}
          <div className="absolute bottom-12 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 opacity-60">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-stone-500">Scroll</span>
            <div className="w-px h-12 bg-linear-to-b from-stone-500 to-transparent" />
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
        <section className="animate-on-scroll min-h-[80vh] w-full bg-background/50 backdrop-blur-lg border-t border-card-border flex flex-col items-center justify-center p-6 lg:p-20 relative z-10">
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
        <section className="animate-on-scroll py-32 w-full bg-background/60 backdrop-blur-xl border-t border-card-border flex flex-col items-center justify-center p-6 relative z-10">
          <div className="max-w-4xl mx-auto w-full text-center space-y-8">
            <h2 className="text-5xl md:text-6xl font-black tracking-tight text-foreground">
              Ready to scale your outreach?
            </h2>
            <p className="text-xl text-stone-500 max-w-2xl mx-auto">
              Stop wasting hours writing manual emails. Let AI do the heavy lifting while you focus on closing.
            </p>
            <div className="pt-8">
              <Link 
                href="/dashboard" 
                className="inline-flex items-center gap-3 px-12 py-6 bg-primary text-white rounded-2xl font-bold text-xl hover:bg-blue-800 transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1 hover:ring-4 ring-primary/20"
              >
                Start Generating Now
                <ArrowRight className="w-6 h-6" />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </SmoothScroller>
    </>
  );
}
