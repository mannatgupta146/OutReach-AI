'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  HelpCircle,
  AlertCircle,
  ArrowRight,
  Info,
  Mail,
  Play,
  CheckCircle2,
  Loader2,
  BookOpen,
  Cpu,
  Shield,
  FileText,
  Code,
  Copy,
  Check,
  ChevronDown,
  Sparkles,
  Target,
  Zap,
  Bot,
  Clock,
  Coins,
  ShieldCheck
} from 'lucide-react';

type SectionType = 'getting-started' | 'smtp-setup' | 'ai-personalization' | 'troubleshooting';

const sectionHeaders = {
  'getting-started': {
    title: 'Getting Started',
    desc: 'An overview of the OutReach platform, prerequisite requirements, and environment settings.'
  },
  'smtp-setup': {
    title: 'Gmail OAuth Setup',
    desc: 'Connect your Gmail address safely using 1-Click Google OAuth and verify server connectivity.'
  },
  'ai-personalization': {
    title: 'AI Outreach Personalization',
    desc: 'Configure candidate biography contexts, job posting requirements, and LLM matching blueprints.'
  },
  'troubleshooting': {
    title: 'Troubleshooting',
    desc: 'Common error codes, connection timeout resolutions, and database whitelist guidelines.'
  }
};

export default function DocsPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-100 w-full">
        <Loader2 className="w-8 h-8 animate-spin text-stone-400" />
      </div>
    }>
      <DocsContent />
    </Suspense>
  );
}

function DocsContent() {
  const searchParams = useSearchParams();
  const [activeSection, setActiveSection] = useState<SectionType>('getting-started');

  useEffect(() => {
    const sectionFromUrl = searchParams.get('section') as SectionType;
    const savedSection = localStorage.getItem('jobreach_docs_section') as SectionType;

    if (sectionFromUrl) {
      setActiveSection(sectionFromUrl);
      localStorage.setItem('jobreach_docs_section', sectionFromUrl);
    } else if (savedSection) {
      setActiveSection(savedSection);
    }
  }, [searchParams]);

  const [copiedEnv, setCopiedEnv] = useState(false);

  // SMTP settings status
  const [smtpStatus, setSmtpStatus] = useState<{
    tested: boolean;
    loading: boolean;
    success: boolean;
    message: string;
  }>({
    tested: false,
    loading: false,
    success: false,
    message: ''
  });

  // Programmatic smooth scroll to heading ID
  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Test SMTP connection
  const testSmtpConnection = async () => {
    setSmtpStatus({ tested: false, loading: true, success: false, message: '' });

    try {
      const res = await fetch('/api/settings/test-smtp', { method: 'POST' });
      const data = await res.json();

      if (res.ok) {
        setSmtpStatus({
          tested: true,
          loading: false,
          success: true,
          message: data.message
        });
      } else {
        setSmtpStatus({
          tested: true,
          loading: false,
          success: false,
          message: data.error || 'Connection verification failed'
        });
      }
    } catch (err: any) {
      setSmtpStatus({
        tested: true,
        loading: false,
        success: false,
        message: err.message || 'Network request failed'
      });
    }
  };

  const steps = [
    {
      num: '01',
      title: 'Navigate to Settings',
      desc: <span>Open the <strong className="text-stone-900 font-semibold">Settings Hub</strong> inside OutReach AI.</span>
    },
    {
      num: '02',
      title: 'Click Connect Gmail',
      desc: <span>Locate the Direct Email Connector card and click <strong className="text-stone-900 font-semibold">Connect Gmail</strong>.</span>
    },
    {
      num: '03',
      title: 'Authorize Account',
      desc: <span>Sign in to your Google Account and grant <strong className="text-stone-900 font-semibold">Gmail Outbound Send</strong> permissions.</span>
    },
    {
      num: '04',
      title: 'Automated Transport Active',
      desc: <span>Your Gmail connection is instantly activated with zero technical setup.</span>
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-16">

      {/* Dynamic Documentation Portal Header */}
      <div className="space-y-1.5 pb-4 border-b border-card-border/50">
        <h1 className="page-title truncate">
          {sectionHeaders[activeSection].title}
        </h1>
        <p className="text-sm text-stone-500 mt-1.5">
          {sectionHeaders[activeSection].desc}
        </p>
      </div>

      {/* Main Content Reading Area */}
      <div className="glass-panel rounded-2xl p-6 lg:p-8 bg-white shadow-2xs w-full">

        {/* Split Layout: Content on Left (Col-span 3), Table of Contents on Right (Col-span 1) */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-10 items-start">

          {/* Left Column: Active Article View */}
          <div className="lg:col-span-3 space-y-6">

            {/* Article 1: Getting Started */}
            {activeSection === 'getting-started' && (
              <div className="space-y-6 animate-fade-in text-stone-700">
                <div id="overview" className="scroll-mt-20 space-y-3">
                  <h3 className="section-title flex items-center gap-2"><Info className="w-5 h-5 text-stone-600" /> Overview</h3>
                  <p className="text-base leading-relaxed font-normal text-stone-600">
                    OutReach AI is an automated, developer-focused outreach workspace designed to streamline cold email campaigns for job seekers. By integrating local environment variables with personalized AI profiles, OutReach connects your biographical highlights, target roles, and CV to recruiter leads dynamically.
                  </p>
                  <p className="text-base leading-relaxed font-normal text-stone-600">
                    Instead of copying and pasting static templates, OutReach utilizes Large Language Models (LLMs) to automatically scan job listings, draft tailored pitches, and dispatch messages directly from your personal Gmail box using 1-Click Google OAuth Direct Transport.
                  </p>
                </div>

                <div id="env-setup" className="space-y-4 pt-4 border-t border-card-border scroll-mt-20">
                  <h3 className="section-title flex items-center gap-2">
                    <Code className="w-5 h-5 text-stone-600" /> Environment Variables Setup
                  </h3>
                  <p className="text-sm text-stone-500 leading-relaxed">
                    Before launching the application, copy the environment template and configure your secrets inside a local file named <code className="bg-stone-100 border border-card-border px-1.5 py-0.5 rounded font-mono text-xs">.env.local</code> in the root directory:
                  </p>

                  <div className="relative group">
                    <button
                      onClick={() => {
                        const envString = `# MongoDB Database Connection
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/jobreach

# Google OAuth Credentials
GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret

# AI API Keys
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.8-flash

# Optional Fallback (Mistral)
MISTRAL_API_KEY=your_mistral_api_key_here
MISTRAL_MODEL=mistral-large-latest

# Optional Fallback (Groq)
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.1-8b-instant

# Optional Fallback (OpenRouter)
OPENROUTER_API_KEY=your_openrouter_api_key_here
OPENROUTER_MODEL=openai/gpt-4o`;
                        navigator.clipboard.writeText(envString);
                        setCopiedEnv(true);
                        setTimeout(() => setCopiedEnv(false), 2000);
                      }}
                      className="absolute top-3 right-3 p-1.5 rounded-lg bg-stone-800 text-stone-400 hover:text-white hover:bg-stone-700 transition-all opacity-0 group-hover:opacity-100"
                      title="Copy to clipboard"
                    >
                      {copiedEnv ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                    <div className="bg-stone-900 text-stone-100 p-5 rounded-xl font-mono text-[13px] overflow-x-auto shadow-sm select-text space-y-1">
                      <div className="text-stone-500"># MongoDB Database Connection</div>
                      <div className="text-emerald-400">MONGODB_URI=<span className="text-stone-300">mongodb+srv://&lt;username&gt;:&lt;password&gt;@cluster0.mongodb.net/jobreach</span></div>
                      <br />
                      <div className="text-stone-500"># Google OAuth Credentials</div>
                      <div className="text-emerald-400">GOOGLE_CLIENT_ID=<span className="text-stone-300">your_google_client_id.apps.googleusercontent.com</span></div>
                      <div className="text-emerald-400">GOOGLE_CLIENT_SECRET=<span className="text-stone-300">your_google_client_secret</span></div>
                      <br />
                      <div className="text-stone-500"># AI API Keys</div>
                      <div className="text-emerald-400">GEMINI_API_KEY=<span className="text-stone-300">your_gemini_api_key_here</span></div>
                      <div className="text-emerald-400">GEMINI_MODEL=<span className="text-stone-300">gemini-3.8-flash</span></div>
                      <div className="mt-2 text-stone-500"># Optional Fallback (Mistral)</div>
                      <div className="text-emerald-400">MISTRAL_API_KEY=<span className="text-stone-300">your_mistral_api_key_here</span></div>
                      <div className="text-emerald-400">MISTRAL_MODEL=<span className="text-stone-300">mistral-large-latest</span></div>
                      <div className="mt-2 text-stone-500"># Optional Fallback (Groq)</div>
                      <div className="text-emerald-400">GROQ_API_KEY=<span className="text-stone-300">your_groq_api_key_here</span></div>
                      <div className="text-emerald-400">GROQ_MODEL=<span className="text-stone-300">llama-3.1-8b-instant</span></div>
                      <div className="mt-2 text-stone-500"># Optional Fallback (OpenRouter)</div>
                      <div className="text-emerald-400">OPENROUTER_API_KEY=<span className="text-stone-300">your_openrouter_api_key_here</span></div>
                      <div className="text-emerald-400">OPENROUTER_MODEL=<span className="text-stone-300">openai/gpt-4o</span></div>
                    </div>
                  </div>
                  <ul className="space-y-2 mt-4 text-stone-600">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>Get your <strong>Mistral API Key</strong> from <a href="https://console.mistral.ai/" target="_blank" className="text-indigo-600 hover:underline">Mistral AI</a>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>Get your <strong>Gemini API Key</strong> from <a href="https://aistudio.google.com/" target="_blank" className="text-indigo-600 hover:underline">Google AI Studio</a>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>Get your <strong>Groq API Key</strong> from <a href="https://console.groq.com/" target="_blank" className="text-indigo-600 hover:underline">Groq Console</a>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>Get your <strong>OpenRouter API Key</strong> from <a href="https://openrouter.ai/keys" target="_blank" className="text-indigo-600 hover:underline">OpenRouter</a>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>You can provide any keys you want! The system runs a <strong>Triple Failover Engine</strong>. It will automatically try your selected engine first, and if it fails (e.g. rate limits), it will seamlessly fallback through the remaining engines. All APIs are strictly limited to an extended 45-second timeout and 8192 output tokens to guarantee reliable delivery.</span>
                    </li>
                  </ul>
                </div>

                <div id="pipeline" className="bg-[#f5f2e5]/40 border border-[#e6e2d3] rounded-xl p-4.5 space-y-2 text-sm scroll-mt-20">
                  <div className="flex items-center gap-2 text-stone-900 font-bold">
                    <Info className="w-4.5 h-4.5 text-stone-600" />
                    Understanding the Pipeline
                  </div>
                  <p className="text-stone-600 leading-relaxed font-normal">
                    When you select a recruiter lead, OutReach calls the Next.js API route. The server compiles your biography data and resume hooks, calls the AI failover engine (Mistral, Gemini, Groq, OpenRouter) to generate a personalized email copy based on the job details, and caches the draft inside MongoDB. You can review, edit, and send it in a single click.
                  </p>
                </div>
              </div>
            )}

            {/* Article 2: SMTP Configuration */}
            {activeSection === 'smtp-setup' && (
              <div className="space-y-6 animate-fade-in text-stone-700">
                <div id="step-by-step" className="space-y-6 scroll-mt-20">
                  <h3 className="section-title flex items-center gap-2"><Play className="w-5 h-5 text-stone-600" /> 1-Click Google OAuth Direct Setup</h3>
                  <p className="text-base leading-relaxed font-normal text-stone-600">
                    To send emails on your behalf, OutReach AI uses <strong className="text-stone-900 font-bold">1-Click Google OAuth 2.0 Direct Transport</strong>. Simply click "Connect Gmail" in Settings to authorize outbound email dispatches.
                  </p>

                  <div className="space-y-8 pt-2">
                    {/* Steps instructions */}
                    <div className="space-y-5 max-w-2xl">
                      <div className="p-4 bg-emerald-50/60 border border-emerald-200/60 rounded-xl text-sm text-emerald-900 leading-relaxed">
                        <strong className="font-extrabold text-emerald-950">Zero-Friction Authentication:</strong> 1-Click Google OAuth manages tokens automatically. No technical configuration or passwords required.
                      </div>

                      <div className="relative border-l border-stone-200 ml-3 pl-6 space-y-5">
                        {steps.map((step) => (
                          <div key={step.num} className="relative">
                            <div className="absolute -left-8.5 top-0.5 w-5 h-5 rounded-full bg-[#f3eedd] border border-stone-300 flex items-center justify-center text-[9px] font-black text-stone-855 shadow-2xs">
                              {step.num}
                            </div>
                            <div className="space-y-1">
                              <h4 className="text-sm font-bold uppercase tracking-wider text-stone-850">{step.title}</h4>
                              <p className="text-sm text-stone-500 leading-relaxed">{step.desc}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Interactive SMTP Diagnostic Tool widget underneath */}
                    <div id="live-diagnostics" className="w-full max-w-2xl space-y-4 scroll-mt-20">
                      <div className="p-5 rounded-xl border border-card-border bg-stone-50/30 space-y-4 shadow-2xs">
                        <h3 className="text-sm font-extrabold uppercase tracking-wider text-stone-800 flex items-center gap-1.5">
                          <Mail className="w-4 h-4 text-stone-600" /> Live Diagnostics
                        </h3>
                        <p className="text-sm text-stone-600 leading-relaxed">
                          Verify that your environment credentials stored in <code className="bg-stone-100 border border-card-border px-1 py-0.5 rounded text-xs font-mono">.env.local</code> are working correctly.
                        </p>

                        <button
                          onClick={testSmtpConnection}
                          disabled={smtpStatus.loading}
                          className="w-full max-w-xs py-2.5 bg-primary hover:bg-primary/95 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 hover:scale-[1.01]"
                        >
                          {smtpStatus.loading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Testing...</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 fill-current" />
                              <span>Verify Server</span>
                            </>
                          )}
                        </button>

                        {smtpStatus.tested && (
                          <div className={`p-3.5 rounded-xl border flex flex-col gap-1.5 text-sm animate-fade-in
                            ${smtpStatus.success
                              ? 'bg-success/10 text-success border-success/20'
                              : 'bg-error/10 text-error border-error/20'}`}>
                            <div className="flex items-center gap-1.5 font-bold">
                              {smtpStatus.success ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                              {smtpStatus.success ? 'Success' : 'Connection Failed'}
                            </div>
                            <p className="text-xs leading-relaxed font-mono whitespace-pre-wrap opacity-90 wrap-break-word max-h-48 overflow-y-auto">
                              {smtpStatus.message}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                  </div>
                </div>
              </div>
            )}

            {/* Article 3: AI Personalization */}
            {activeSection === 'ai-personalization' && (
              <div className="space-y-6 animate-fade-in text-stone-700">
                <div id="ai-bio" className="space-y-6 scroll-mt-20">
                  <h3 className="section-title flex items-center gap-2"><Cpu className="w-5 h-5 text-stone-600" /> AI Biography</h3>
                  <div className="space-y-4">
                    <p className="text-base leading-relaxed font-normal text-stone-600">
                      The cold email generator uses advanced LLMs (Mistral, Gemini, Groq, OpenRouter) to anchor outreach writing. The model matches recruiter context (Job description inputs, company profile) with your credentials. To ensure high-response conversion, structure your biography details.
                    </p>
                  </div>

                  <div className="space-y-6 pt-2 border-t border-card-border">
                    <div className="flex gap-4 items-start">
                      <div className="w-6 h-6 rounded-full bg-[#f5f2e5] flex items-center justify-center font-bold text-xs text-stone-700 shrink-0 mt-0.5">1</div>
                      <div className="space-y-1">
                        <h4 className="text-base font-bold text-stone-855">Drafting your AI Biography</h4>
                        <p className="text-sm text-stone-500 leading-relaxed mb-2">
                          Your biography acts as the source parameters for skill references. Avoid general summaries. Include core technical tools, years of experience, key projects, and performance metrics:
                        </p>
                        <div className="bg-stone-50 border border-card-border p-3.5 rounded-xl text-sm font-mono text-stone-600 leading-relaxed italic">
                          &quot;Full-Stack Engineer with 4 years of Node.js & React experience. Led migrations from monoliths to serverless architecture on AWS, reducing operational hosting cost by 35%. Passionate about AI integrations.&quot;
                        </div>
                      </div>
                    </div>

                    <div id="ai-context" className="flex gap-4 items-start scroll-mt-20">
                      <div className="w-6 h-6 rounded-full bg-[#f5f2e5] flex items-center justify-center font-bold text-xs text-stone-700 shrink-0 mt-0.5">2</div>
                      <div className="space-y-1">
                        <h4 className="text-base font-bold text-stone-855">Pasting Job Posting Context</h4>
                        <p className="text-sm text-stone-500 leading-relaxed mb-2">
                          When adding contacts, copy the requirements or &quot;about the role&quot; section of the job description. The AI parses this text to align hooks:
                        </p>
                        <div className="bg-stone-50 border border-card-border p-3.5 rounded-xl text-sm font-mono text-stone-600 leading-relaxed italic">
                          &quot;Looking for an engineer to optimize GraphQL gateways and build cloud components. Prior experience with high-traffic APIs is a plus.&quot;
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div id="role-templates" className="pt-4 border-t border-card-border space-y-4 scroll-mt-20">
                  <h3 className="section-title flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-stone-600" /> Smart Role Resumes &amp; DB Auto-Detection
                  </h3>
                  <p className="text-sm text-stone-600 leading-relaxed">
                    Under <strong className="text-stone-900 font-semibold">Settings &gt; 5. Role Resumes</strong>, you can configure targeted resume templates and AI bio hooks for distinct job categories (e.g. <em>Backend Engineer</em>, <em>Frontend Developer</em>, <em>Fullstack Engineer</em>, <em>AI &amp; Data Engineer</em>, <em>DevOps &amp; Cloud Engineer</em>, <em>QA &amp; Test Engineer</em>).
                  </p>

                  <div className="space-y-3 bg-[#f5f2e5]/40 border border-[#e6e2d3] rounded-xl p-4 text-xs font-medium text-stone-700">
                    <div className="font-bold text-stone-900 flex items-center gap-1.5 text-sm">
                      <Target className="w-4 h-4 text-stone-600" />
                      Key Features &amp; Automations
                    </div>
                    <ul className="space-y-2 list-disc list-inside text-stone-600 leading-relaxed">
                      <li>
                        <strong className="text-stone-850">Automatic Database Detection:</strong> The Quick Select Category panel automatically scans target roles from your saved leads in MongoDB and displays your actual database job categories.
                      </li>
                      <li>
                        <strong className="text-stone-850">Intern &amp; Trainee Consolidation:</strong> Intern, Trainee, Fresher, and Co-op titles are automatically mapped into core engineering categories (<code className="bg-stone-100 px-1 py-0.5 rounded text-[11px] font-mono">Software Engineer (SDE)</code> or domain roles), eliminating fragmented standalone intern tags.
                      </li>
                      <li>
                        <strong className="text-stone-850">Clean Ampersand Naming &amp; Deduplication:</strong> All category tags use clean ampersand titles (e.g. <code className="bg-stone-100 px-1 py-0.5 rounded text-[11px] font-mono">AI &amp; Data Engineer</code>) and strict case-insensitive deduplication for clean UI pills.
                      </li>
                      <li>
                        <strong className="text-stone-850">On-Demand Refresh:</strong> Click the compact <code className="bg-stone-100 px-1 py-0.5 rounded text-[11px] font-mono">Refresh</code> button to re-sync detected categories from your leads database anytime new contacts are added.
                      </li>
                    </ul>
                  </div>
                </div>

                <div id="role-matching-rules" className="pt-4 border-t border-card-border space-y-5 scroll-mt-20">
                  <div className="space-y-1.5">
                    <h3 className="section-title flex items-center gap-2">
                      <Zap className="w-5 h-5 text-amber-500 fill-amber-400" />
                      100% Exact Role Match vs. Dynamic AI Generation
                    </h3>
                    <p className="text-sm text-stone-600 leading-relaxed">
                      OutReach AI pairs deterministic accuracy with adaptive LLM intelligence to craft the highest-converting cold emails while cutting unnecessary token burn:
                    </p>
                  </div>

                  {/* Dual Hero Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-linear-to-b from-emerald-50/70 to-emerald-50/20 border border-emerald-200/80 rounded-2xl p-4.5 space-y-3 relative overflow-hidden shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-emerald-100/90 text-emerald-800 flex items-center justify-center shrink-0 border border-emerald-200/80">
                            <Zap className="w-4.5 h-4.5 text-emerald-600 fill-emerald-500" />
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-stone-900 leading-tight">100% Exact Match</h4>
                            <span className="text-[11px] text-emerald-700 font-medium">Deterministic &bull; Zero Token Burn</span>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-emerald-100 text-emerald-800 border border-emerald-300/80">
                          0ms &bull; Free
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 leading-relaxed">
                        When a lead&apos;s title strictly matches one of your saved <strong className="text-stone-900">Role Resume Templates</strong> or candidate <strong className="text-stone-900">Target Role</strong> (after clean normalization), the system serves that pre-approved draft instantly.
                      </p>
                      <ul className="text-xs text-stone-600 space-y-1.5 pt-1">
                        <li className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span><strong>Instant draft rendering</strong> with 0ms AI latency</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span><strong>Zero API credits</strong> consumed &mdash; eliminates HTTP 429 &amp; 402 rate limits</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span><strong>Context injection:</strong> populates real recruiter name, company, and portfolio links</span>
                        </li>
                      </ul>
                    </div>

                    <div className="bg-linear-to-b from-purple-50/70 to-purple-50/20 border border-purple-200/80 rounded-2xl p-4.5 space-y-3 relative overflow-hidden shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-purple-100/90 text-purple-800 flex items-center justify-center shrink-0 border border-purple-200/80">
                            <Bot className="w-4.5 h-4.5 text-purple-600" />
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-stone-900 leading-tight">Dynamic AI Pitch</h4>
                            <span className="text-[11px] text-purple-700 font-medium">Adaptive Synthesis &bull; Hybrid Roles</span>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-purple-100 text-purple-800 border border-purple-300/80">
                          AI Engine
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 leading-relaxed">
                        When a lead specifies hybrid, non-standard, or unlisted requirements (e.g. <em>&quot;Mobile &amp; Full Stack Engineer&quot;</em>), OutReach AI triggers the LLM to write a bespoke pitch.
                      </p>
                      <ul className="text-xs text-stone-600 space-y-1.5 pt-1">
                        <li className="flex items-start gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-purple-600 shrink-0 mt-0.5" />
                          <span><strong>Synthesizes candidate bio</strong> with specific multi-stack job requirements</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-purple-600 shrink-0 mt-0.5" />
                          <span><strong>Enforces single call-to-action</strong> &amp; human-level conversational prose</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-purple-600 shrink-0 mt-0.5" />
                          <span><strong>Role resume selection:</strong> algorithmically attaches best-matching PDF resume</span>
                        </li>
                      </ul>
                    </div>
                  </div>

                  {/* Feature Matrix Table */}
                  <div className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-2xs">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-stone-200 bg-stone-50/90">
                            <th className="py-3 px-4 font-bold text-stone-600 uppercase tracking-wider text-[11px] w-[28%]">
                              Feature Dimension
                            </th>
                            <th className="py-3 px-4 font-bold text-emerald-900 uppercase tracking-wider text-[11px] w-[36%] border-l border-stone-200 bg-emerald-50/50">
                              <span className="inline-flex items-center gap-1.5">
                                <Zap className="w-3.5 h-3.5 text-emerald-600 fill-emerald-500" />
                                100% Exact Match
                              </span>
                            </th>
                            <th className="py-3 px-4 font-bold text-purple-900 uppercase tracking-wider text-[11px] w-[36%] border-l border-stone-200 bg-purple-50/50">
                              <span className="inline-flex items-center gap-1.5">
                                <Bot className="w-3.5 h-3.5 text-purple-600" />
                                Dynamic AI Pitch
                              </span>
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-200/80 text-stone-600">
                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              Trigger Condition
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15">
                              Normalized role matches saved <strong className="text-stone-900">Role Template</strong> or candidate <strong className="text-stone-900">Target Role</strong> (e.g. <em>Frontend Developer</em>)
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15">
                              Hybrid, cross-stack, or unlisted lead titles (e.g. <em>&quot;Mobile &amp; Full Stack Engineer&quot;</em>, <em>Founding Architect</em>)
                            </td>
                          </tr>

                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              Generation Latency
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15 font-bold text-emerald-700">
                              <span className="inline-flex items-center gap-1.5">
                                <Zap className="w-3.5 h-3.5 text-emerald-600 fill-emerald-500" />
                                Instant (0ms AI latency)
                              </span>
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15 font-medium text-stone-700">
                              <span className="inline-flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-purple-600" />
                                ~1.2s &ndash; 2.5s (Streaming LLM generation)
                              </span>
                            </td>
                          </tr>

                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              API Credit &amp; Cost
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15">
                              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                                0 Tokens (100% Free • No quota burn)
                              </span>
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15">
                              <span className="inline-flex items-center gap-1.5 text-stone-700">
                                <Coins className="w-3.5 h-3.5 text-purple-600" />
                                Standard output tokens (~300&ndash;450 tokens)
                              </span>
                            </td>
                          </tr>

                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              Draft Personalization
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15">
                              Interpolates real <code className="text-[11px] bg-stone-100 text-stone-800 px-1 py-0.5 rounded font-mono">[Recruiter Name]</code> and <code className="text-[11px] bg-stone-100 text-stone-800 px-1 py-0.5 rounded font-mono">[Company]</code> into your template
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15">
                              Synthesizes candidate bio, technical milestones, and lead job context into a personalized prose pitch
                            </td>
                          </tr>

                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              Resume Selection
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15">
                              Attaches exact role-specific PDF resume uploaded under Settings Step 5
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15">
                              Scored token-overlap selects closest matching categorized PDF resume
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Supporting Normalization Details */}
                  <div className="space-y-3 bg-stone-50 border border-card-border rounded-xl p-4 text-xs text-stone-600">
                    <div className="font-bold text-stone-900 flex items-center gap-1.5 text-sm">
                      <Cpu className="w-4 h-4 text-stone-600" />
                      Deterministic Normalization &amp; Corporate Domain Deduction
                    </div>
                    <div className="space-y-2 leading-relaxed">
                      <p>
                        <strong className="text-stone-800 font-semibold">Universal Spacing &amp; Punctuation Alignment:</strong> The role evaluator automatically strips parenthetical qualifications like <code className="bg-stone-200 px-1 py-0.5 rounded text-[11px] font-mono">(SDE)</code> or <code className="bg-stone-200 px-1 py-0.5 rounded text-[11px] font-mono">(Developer)</code>, removes seniority prefixes (<em>Senior</em>, <em>Junior</em>, <em>Lead</em>), and standardizes spaces/hyphens so that <em>&quot;Full Stack Engineer&quot;</em> matches <em>&quot;Fullstack Engineer&quot;</em> without rigid dictionaries.
                      </p>
                      <p>
                        <strong className="text-stone-800 font-semibold">Domain Company Name Deduction:</strong> If a lead&apos;s company name is empty or generically set to <em>&quot;your company&quot;</em>, OutReach AI automatically deduces and capitalizes the enterprise name from their business email domain (e.g. <code className="bg-stone-200 px-1 py-0.5 rounded text-[11px] font-mono">info@createdinam.com</code> &rarr; <strong className="text-stone-800">Createdinam</strong>), ensuring emails never send with placeholder company names.
                      </p>
                    </div>
                  </div>
                </div>

                <div id="ai-blueprint" className="pt-4 border-t border-card-border space-y-3 scroll-mt-20">
                  <h3 className="section-title flex items-center gap-2">
                    <FileText className="w-5 h-5 text-stone-600" /> Output Email Structure
                  </h3>
                  <p className="text-sm text-stone-500 leading-relaxed">
                    The model generates drafts following a professional, conversion-optimized structure designed to avoid spam folders. You can also configure a manual Fallback Template in the Settings (under the Template tab) which will be used if the AI ever fails or if you want absolute control over your messaging.
                  </p>
                  
                  <div className="bg-stone-50 border border-card-border rounded-xl p-4 mt-2 mb-4">
                    <h4 className="text-[13px] font-bold text-stone-900 mb-1.5 flex items-center gap-1.5">
                      Template Validation
                    </h4>
                    <p className="text-[13px] text-stone-600 leading-relaxed">
                      Whether generated by AI or edited manually, all templates are actively validated. You <strong className="font-bold text-stone-800">must</strong> include the exact <code className="bg-stone-200 px-1 py-0.5 rounded text-[11px] font-mono text-stone-900">{"[Recruiter Name]"}</code> and <code className="bg-stone-200 px-1 py-0.5 rounded text-[11px] font-mono text-stone-900">{"[Company]"}</code> tags in your fallback template. If these are missing or typed incorrectly, the settings editor will flag them in red, preventing you from sending broken, unpersonalized emails.
                    </p>
                  </div>

                  <div className="border border-card-border rounded-xl p-4.5 space-y-3 bg-stone-50/50 text-sm">
                    <div>
                      <strong className="text-stone-800">Subject:</strong> Pitching Full-Stack Capabilities - [Recruiter Name | Role Name]
                    </div>
                    <div className="h-px bg-card-border" />
                    <div className="space-y-2 text-stone-650 leading-relaxed font-sans">
                      <p>Hi [Recruiter Name],</p>
                      <p>I noticed you are hiring for the [Role Name] position at [Company]. I wanted to reach out because my background building high-traffic cloud systems aligns directly with your technical stack requirements...</p>
                      <p>At my previous role, I optimized database query operations reducing API latencies by 30%. I would love to bring these capabilities to [Company].</p>
                      <p>I have attached my resume to this email. Looking forward to discussing this role further.</p>
                      <p>Best regards,<br />[Your Name]<br />[Signature Links]</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Article 4: Troubleshooting */}
            {activeSection === 'troubleshooting' && (
              <div className="space-y-6 animate-fade-in text-stone-700">
                <div className="space-y-4">

                  <div id="err-535" className="p-4 rounded-xl border border-red-200 bg-red-50/40 scroll-mt-20">
                    <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                      <AlertCircle className="w-4 h-4 text-red-500" />
                      Auth Error (535)
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          The app is trying to send emails, but Google is blocking it because your password is wrong.
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Solution</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Click "Connect Gmail" in Settings to re-authorize your 1-Click Google OAuth session.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div id="err-timeout" className="p-4 rounded-xl border border-orange-200 bg-orange-50/40 scroll-mt-20">
                    <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                      <AlertCircle className="w-4 h-4 text-orange-500" />
                      Network Timeout
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Your internet connection or Wi-Fi network is blocking the app from sending emails. This often happens on school or public Wi-Fi.
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Solution</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Try connecting to a different Wi-Fi network or using a mobile hotspot. If you are using a work computer, their security rules might be blocking it.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div id="err-db" className="p-4 rounded-xl border border-yellow-200 bg-yellow-50/40 scroll-mt-20">
                    <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                      <AlertCircle className="w-4 h-4 text-yellow-500" />
                      Database Connection
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          The app cannot connect to your online database where your contacts are saved.
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Solution</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Make sure your database link (URI) is copied correctly in the settings. If you are using MongoDB, you must allow your current Wi-Fi's IP address in their "Network Access" settings.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div id="err-duplicate" className="p-4 rounded-xl border border-red-200 bg-red-50/40 scroll-mt-20">
                    <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                      <AlertCircle className="w-4 h-4 text-red-500" />
                      Duplicate Key (E11000)
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          You are trying to save an email address that is already in your contacts list! The database does not allow exact duplicates.
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Solution</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Check your contacts list to make sure this person isn't already there. If you want to change their details, click on their existing profile instead of adding a new one.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div id="err-json" className="p-4 rounded-xl border border-orange-200 bg-orange-50/40 scroll-mt-20">
                    <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                      <AlertCircle className="w-4 h-4 text-orange-500" />
                      JSON Parsing Failed
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          The AI was in the middle of writing the email, but it ran out of allowed words before it could finish its thought.
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Solution</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Increase the <code className="bg-stone-100 px-1 py-0.5 rounded text-[11px] font-mono">max_tokens</code> setting (we recommend 8192). This gives the AI a bigger word limit so it never gets cut off mid-sentence!
                        </p>
                      </div>
                    </div>
                  </div>

                  <div id="err-rate" className="p-4 rounded-xl border border-yellow-200 bg-yellow-50/40 scroll-mt-20">
                    <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                      <AlertCircle className="w-4 h-4 text-yellow-500" />
                      Rate Limit Exceeded (429)
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          You are asking the AI to write too many emails too fast, and they temporarily blocked you to prevent spam.
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Solution</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Don't worry! Our smart system will try to use a backup AI automatically. If that fails too, just take a short break and wait a few minutes before trying again.
                        </p>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            )}

          </div>

          {/* Right Column: Floating Table of Contents Section (TOC) */}
          <div className="lg:col-span-1 hidden lg:block border-l border-stone-200/80 pl-6 space-y-4 sticky top-6">
            <div className="text-[11px] font-black text-stone-400 uppercase tracking-widest">
              On This Page
            </div>

            {activeSection === 'getting-started' && (
              <ul className="space-y-3 text-xs font-bold text-stone-500">
                <li>
                  <button onClick={() => scrollToSection('overview')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    Overview
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('env-setup')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    Environment Setup
                  </button>
                </li>
              </ul>
            )}

            {activeSection === 'smtp-setup' && (
              <ul className="space-y-3 text-xs font-bold text-stone-500">
                <li>
                  <button onClick={() => scrollToSection('step-by-step')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    Step-by-Step Setup
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('live-diagnostics')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    Live Diagnostics
                  </button>
                </li>
              </ul>
            )}

            {activeSection === 'ai-personalization' && (
              <ul className="space-y-3 text-xs font-bold text-stone-500">
                <li>
                  <button onClick={() => scrollToSection('ai-bio')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    AI Biography
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('ai-context')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    Job Posting Context
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('role-templates')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    Role Resumes &amp; DB Auto-Detection
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('role-matching-rules')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    Exact Match vs. AI Generation
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('ai-blueprint')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    Output Email Structure
                  </button>
                </li>
              </ul>
            )}

            {activeSection === 'troubleshooting' && (
              <ul className="space-y-3 text-xs font-bold text-stone-500">
                <li>
                  <button onClick={() => scrollToSection('err-535')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    Auth Error (535)
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('err-timeout')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    Network Timeout
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('err-db')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    Database Connection
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('err-duplicate')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    Duplicate Key (E11000)
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('err-json')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    JSON Parsing Failed
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('err-rate')} className="text-left hover:text-stone-900 transition-all cursor-pointer block w-full">
                    Rate Limit Exceeded (429)
                  </button>
                </li>
              </ul>
            )}
          </div>

        </div>

      </div>

    </div>
  );
}
