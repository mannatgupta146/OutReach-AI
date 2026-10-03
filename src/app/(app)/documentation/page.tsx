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
  Target
} from 'lucide-react';

type SectionType = 'getting-started' | 'smtp-setup' | 'ai-personalization' | 'troubleshooting';

const sectionHeaders = {
  'getting-started': {
    title: 'Getting Started',
    desc: 'An overview of the OutReach platform, prerequisite requirements, and environment settings.'
  },
  'smtp-setup': {
    title: 'SMTP Configuration',
    desc: 'Connect your Gmail address safely using Google App Passwords and verify server connectivity.'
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
      title: 'Google Account Portal',
      desc: (
        <span>
          Open the official{' '}
          <a
            href="https://myaccount.google.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 text-primary hover:underline font-bold"
          >
            Google Account portal
            <ArrowRight className="w-3 h-3" />
          </a>{' '}
          for your Gmail account.
        </span>
      )
    },
    {
      num: '02',
      title: 'Navigate to Security',
      desc: <span>Click the <strong className="text-stone-900 font-semibold">Security</strong> tab on the left-side navigation panel.</span>
    },
    {
      num: '03',
      title: 'Enable 2-Step Verification',
      desc: <span>Under &ldquo;How you sign in to Google&rdquo;, switch <strong className="text-stone-900 font-semibold">2-Step Verification</strong> to <span className="text-emerald-600 font-bold">ON</span>.</span>
    },
    {
      num: '04',
      title: 'Search App Passwords',
      desc: <span>Search for &ldquo;App passwords&rdquo; in the search box at the top of the portal.</span>
    },
    {
      num: '05',
      title: 'Generate secure Key',
      desc: <span>Name the app (e.g. <code className="bg-[#f5f2e5] border border-[#e6e2d3] px-1.5 py-0.5 rounded text-stone-900 font-mono text-xs font-semibold">OutReach AI</code>) and click <strong className="text-stone-900 font-semibold">Create</strong>.</span>
    },
    {
      num: '06',
      title: 'Copy the Passcode',
      desc: <span>Copy the 16-character passcode inside the yellow popup box (e.g. <code className="bg-[#f5f2e5] border border-[#e6e2d3] px-1.5 py-0.5 rounded text-stone-900 font-mono text-xs font-semibold">abcd efgh ijkl mnop</code>).</span>
    },
    {
      num: '07',
      title: 'Configure environment',
      desc: <span>Paste it as <code className="bg-[#f5f2e5] border border-[#e6e2d3] px-1.5 py-0.5 rounded text-stone-900 font-mono text-xs font-semibold">SMTP_PASS</code> inside <code className="bg-[#f5f2e5] border border-[#e6e2d3] px-1.5 py-0.5 rounded text-stone-900 font-mono text-xs font-semibold">.env.local</code>.</span>
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-16">

      {/* Dynamic Documentation Portal Header */}
      <div className="space-y-1.5 pb-4 border-b border-card-border/50">
        <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">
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
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2"><Info className="w-5 h-5 text-stone-600" /> Overview</h3>
                  <p className="text-base leading-relaxed font-normal text-stone-600">
                    OutReach AI is an automated, developer-focused outreach workspace designed to streamline cold email campaigns for job seekers. By integrating local environment variables with personalized AI profiles, OutReach connects your biographical highlights, target roles, and CV to recruiter leads dynamically.
                  </p>
                  <p className="text-base leading-relaxed font-normal text-stone-600">
                    Instead of copying and pasting static templates, OutReach utilizes Large Language Models (LLMs) to automatically scan job listings, draft tailored pitches, and dispatch messages directly from your personal Gmail box using secure SMTP connections.
                  </p>
                </div>

                <div id="env-setup" className="space-y-4 pt-4 border-t border-card-border scroll-mt-20">
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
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

# SMTP Server Credentials
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=yourname@gmail.com
SMTP_PASS=abcd efgh ijkl mnop

# AI API Keys
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.6-flash

# Optional Fallback (Mistral)
MISTRAL_API_KEY=your_mistral_api_key_here
MISTRAL_MODEL=mistral-large-latest

# Optional Fallback (Groq)
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-120b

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
                    <div className="bg-stone-900 text-stone-100 p-5 rounded-xl font-mono text-[13px] overflow-x-auto shadow-sm select-all space-y-1">
                      <div className="text-stone-500"># MongoDB Database Connection</div>
                      <div className="text-emerald-400">MONGODB_URI=<span className="text-stone-300">mongodb+srv://&lt;username&gt;:&lt;password&gt;@cluster0.mongodb.net/jobreach</span></div>
                      <br />
                      <div className="text-stone-500"># SMTP Server Credentials</div>
                      <div className="text-emerald-400">SMTP_HOST=<span className="text-stone-300">smtp.gmail.com</span></div>
                      <div className="text-emerald-400">SMTP_PORT=<span className="text-stone-300">587</span></div>
                      <div className="text-emerald-400">SMTP_SECURE=<span className="text-stone-300">false</span> <span className="text-stone-500"># true for port 465, false for 587</span></div>
                      <div className="text-emerald-400">SMTP_USER=<span className="text-stone-300">yourname@gmail.com</span></div>
                      <div className="text-emerald-400">SMTP_PASS=<span className="text-stone-300">abcd efgh ijkl mnop</span> <span className="text-stone-500"># 16-character App Password</span></div>
                      <br />
                      <div className="text-stone-500"># AI API Keys</div>
                      <div className="text-emerald-400">GEMINI_API_KEY=<span className="text-stone-300">your_gemini_api_key_here</span></div>
                      <div className="text-emerald-400">GEMINI_MODEL=<span className="text-stone-300">gemini-3.6-flash</span></div>
                      <div className="mt-2 text-stone-500"># Optional Fallback (Mistral)</div>
                      <div className="text-emerald-400">MISTRAL_API_KEY=<span className="text-stone-300">your_mistral_api_key_here</span></div>
                      <div className="text-emerald-400">MISTRAL_MODEL=<span className="text-stone-300">mistral-large-latest</span></div>
                      <div className="mt-2 text-stone-500"># Optional Fallback (Groq)</div>
                      <div className="text-emerald-400">GROQ_API_KEY=<span className="text-stone-300">your_groq_api_key_here</span></div>
                      <div className="text-emerald-400">GROQ_MODEL=<span className="text-stone-300">openai/gpt-oss-120b</span></div>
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
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2"><Play className="w-5 h-5 text-stone-600" /> Step-by-Step Setup</h3>
                  <p className="text-base leading-relaxed font-normal text-stone-600">
                    To send emails on your behalf, OutReach AI uses Nodemailer connected to a standard SMTP transfer layer. Because Google enforces strict authentication filters on Gmail, traditional account passwords will be rejected. You must set up a dedicated <strong className="text-stone-900 font-bold">App Password</strong>.
                  </p>

                  <div className="space-y-8 pt-2">
                    {/* Steps instructions */}
                    <div className="space-y-5 max-w-2xl">
                      <div className="p-4 bg-amber-50/60 border border-amber-200/60 rounded-xl text-sm text-amber-800 leading-relaxed">
                        <strong className="font-extrabold text-amber-900">Security Requirement:</strong> App Passwords require 2-Step Verification to be turned <span className="font-black">ON</span>. If this settings is disabled, App Passwords will not show up in searches.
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
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2"><Cpu className="w-5 h-5 text-stone-600" /> AI Biography</h3>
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
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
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

                <div id="ai-blueprint" className="pt-4 border-t border-card-border space-y-3 scroll-mt-20">
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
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
                          Make sure your email address is correct in the settings. You cannot use your normal Google password here. You must use a special 16-letter "App Password" without any spaces.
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
