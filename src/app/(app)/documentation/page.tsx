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
  ChevronRight,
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
    desc: 'An overview of the OutReach platform, prerequisite requirements and environment settings.'
  },
  'smtp-setup': {
    title: 'Gmail OAuth Setup',
    desc: 'Connect your Gmail address safely using 1-Click Google OAuth and verify server connectivity.'
  },
  'ai-personalization': {
    title: 'AI Outreach Personalization',
    desc: 'Configure candidate biography contexts, job posting requirements and LLM matching blueprints.'
  },
  'troubleshooting': {
    title: 'Troubleshooting',
    desc: 'Common error codes, connection timeout resolutions and database whitelist guidelines.'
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

  const [activeHeading, setActiveHeading] = useState<string>('');
  const [highlightedCard, setHighlightedCard] = useState<string>('');

  // Programmatic smooth scroll to heading ID with active highlight pulse
  const scrollToSection = (id: string) => {
    setActiveHeading(id);
    setHighlightedCard(id);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setTimeout(() => {
      setHighlightedCard((prev) => (prev === id ? '' : prev));
    }, 2800);
  };

  // Auto-detect active section in viewport during scroll
  useEffect(() => {
    const handleScroll = () => {
      const headings = document.querySelectorAll('.scroll-mt-20, .scroll-mt-24');
      let currentId = '';
      headings.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top <= 200) {
          currentId = el.id;
        }
      });
      if (currentId) {
        setActiveHeading(currentId);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [activeSection]);

  const renderSelectionBadge = (id: string) => {
    if (highlightedCard !== id) return null;
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100/90 border border-amber-300/80 px-2.5 py-0.5 rounded-full animate-pulse shadow-2xs shrink-0">
        <Check className="w-3 h-3 text-amber-700 stroke-[2.5]" /> Selected
      </span>
    );
  };

  const getCardClasses = (id: string, baseBorderBg: string) => {
    const isSelected = highlightedCard === id;
    const isCurrent = activeHeading === id;
    return `group p-4.5 rounded-xl border scroll-mt-24 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md cursor-default relative ${baseBorderBg} ${isSelected
        ? 'border-amber-400 ring-2 ring-amber-400/25 scale-[1.008] shadow-md bg-amber-50/20'
        : isCurrent
          ? 'border-stone-300/90 shadow-2xs'
          : 'hover:border-stone-300/90'
      }`;
  };

  const renderTocItem = (id: string, label: string) => {
    const isActive = activeHeading === id;
    const isHighlighted = highlightedCard === id;
    return (
      <li key={id}>
        <button
          onClick={() => scrollToSection(id)}
          className={`text-left transition-all duration-200 cursor-pointer flex items-center justify-between w-full py-1.5 px-2.5 rounded-lg text-xs group ${isActive || isHighlighted
              ? 'text-amber-950 bg-amber-100/75 font-bold translate-x-1 shadow-2xs'
              : 'text-stone-500 hover:text-stone-900 hover:translate-x-1 hover:bg-stone-100/80 font-medium'
            }`}
        >
          <span className="truncate">{label}</span>
          <div className="flex items-center shrink-0 ml-1.5">
            {isActive || isHighlighted ? (
              <div className="relative flex items-center justify-center">
                <span className="absolute w-2 h-2 rounded-full bg-amber-400/50 animate-ping" />
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              </div>
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-stone-400 opacity-0 group-hover:opacity-100 transition-all duration-200 -translate-x-1 group-hover:translate-x-0" />
            )}
          </div>
        </button>
      </li>
    );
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
                <div id="overview" className={getCardClasses('overview', 'bg-stone-50/40 border-stone-200/80')}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="section-title flex items-center gap-2 m-0"><Info className="w-5 h-5 text-stone-600" /> Overview</h3>
                    {renderSelectionBadge('overview')}
                  </div>
                  <div className="space-y-3">
                    <p className="text-base leading-relaxed font-normal text-stone-600">
                      OutReach AI is an automated, developer-focused outreach workspace designed to streamline cold email campaigns for job seekers. By integrating local environment variables with personalized AI profiles, OutReach connects your biographical highlights, target roles and CV to recruiter leads dynamically.
                    </p>
                    <p className="text-base leading-relaxed font-normal text-stone-600">
                      Instead of copying and pasting static templates, OutReach utilizes Large Language Models (LLMs) to automatically scan job listings, draft tailored pitches and dispatch messages directly from your personal Gmail box using 1-Click Google OAuth Direct Transport.
                    </p>
                  </div>
                </div>

                <div id="env-setup" className={getCardClasses('env-setup', 'bg-white border-stone-200/80')}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="section-title flex items-center gap-2 m-0">
                      <Code className="w-5 h-5 text-stone-600" /> Environment Variables Setup
                    </h3>
                    {renderSelectionBadge('env-setup')}
                  </div>
                  <p className="text-sm text-stone-500 leading-relaxed">
                    Before launching the application, copy the environment template and configure your secrets inside a local file named <code className="bg-stone-100 border border-card-border px-1.5 py-0.5 rounded font-mono text-xs">.env.local</code> in the root directory:
                  </p>

                  <div className="relative group mt-3">
                    <button
                      onClick={() => {
                        const envString = `# MongoDB Database Connection
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/jobreach

# Google OAuth Credentials
GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret

# Primary / Cascade AI API Keys
OPENROUTER_API_KEY=your_openrouter_api_key_here
OPENROUTER_MODEL=inclusionai/ling-3.2-flash:free

COHERE_API_KEY=your_cohere_api_key_here
COHERE_MODEL=command-a-plus-05-2026

GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-20b

GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.8-flash

MISTRAL_API_KEY=your_mistral_api_key_here
MISTRAL_MODEL=mistral-medium-latest`;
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
                      <div className="text-stone-500"># Primary / Cascade AI API Keys</div>
                      <div className="text-emerald-400">OPENROUTER_API_KEY=<span className="text-stone-300">your_openrouter_api_key_here</span></div>
                      <div className="text-emerald-400">OPENROUTER_MODEL=<span className="text-stone-300">inclusionai/ling-3.2-flash:free</span></div>
                      <div className="mt-2 text-stone-500"># Cohere V2 Chat &amp; Vision</div>
                      <div className="text-emerald-400">COHERE_API_KEY=<span className="text-stone-300">your_cohere_api_key_here</span></div>
                      <div className="text-emerald-400">COHERE_MODEL=<span className="text-stone-300">command-a-plus-05-2026</span></div>
                      <div className="mt-2 text-stone-500"># Groq</div>
                      <div className="text-emerald-400">GROQ_API_KEY=<span className="text-stone-300">your_groq_api_key_here</span></div>
                      <div className="text-emerald-400">GROQ_MODEL=<span className="text-stone-300">openai/gpt-oss-20b</span></div>
                      <div className="mt-2 text-stone-500"># Gemini</div>
                      <div className="text-emerald-400">GEMINI_API_KEY=<span className="text-stone-300">your_gemini_api_key_here</span></div>
                      <div className="text-emerald-400">GEMINI_MODEL=<span className="text-stone-300">gemini-3.8-flash</span></div>
                      <div className="mt-2 text-stone-500"># Mistral</div>
                      <div className="text-emerald-400">MISTRAL_API_KEY=<span className="text-stone-300">your_mistral_api_key_here</span></div>
                      <div className="text-emerald-400">MISTRAL_MODEL=<span className="text-stone-300">mistral-medium-latest</span></div>
                    </div>
                  </div>
                  <ul className="space-y-2 mt-4 text-stone-600">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>Get your <strong>OpenRouter API Key</strong> from <a href="https://openrouter.ai/keys" target="_blank" className="text-indigo-600 hover:underline">OpenRouter</a>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>Get your <strong>Cohere API Key</strong> from <a href="https://dashboard.cohere.com/api-keys" target="_blank" className="text-indigo-600 hover:underline">Cohere Dashboard</a>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>Get your <strong>Groq API Key</strong> from <a href="https://console.groq.com/" target="_blank" className="text-indigo-600 hover:underline">Groq Console</a>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>Get your <strong>Gemini API Key</strong> from <a href="https://aistudio.google.com/" target="_blank" className="text-indigo-600 hover:underline">Google AI Studio</a>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>Get your <strong>Mistral API Key</strong> from <a href="https://console.mistral.ai/" target="_blank" className="text-indigo-600 hover:underline">Mistral AI</a>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>You can configure any combination of keys. The modular <strong>5-Provider Cascade Engine</strong> tries your selected primary model first and fails over seamlessly across OpenRouter, Cohere, Groq, Gemini and Mistral. Open the <strong>AI Engine Debugger</strong> from any AI selector dropdown to test live latency and provider health anytime.</span>
                    </li>
                  </ul>
                </div>

                <div id="pipeline" className={getCardClasses('pipeline', 'bg-[#f5f2e5]/40 border-[#e6e2d3]')}>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 text-stone-900 font-bold">
                      <Info className="w-4.5 h-4.5 text-stone-600" />
                      Understanding the Pipeline
                    </div>
                    {renderSelectionBadge('pipeline')}
                  </div>
                  <p className="text-stone-600 leading-relaxed font-normal">
                    When you trigger email generation, OutReach compiles your biography, role templates and resume hooks, runs the 5-provider AI cascade (OpenRouter, Cohere, Groq, Gemini and Mistral) to craft concise cold outreach aligned to the job context and stores the draft in MongoDB. You can review, edit and send in one click.
                  </p>
                </div>
              </div>
            )}

            {/* Article 2: SMTP Configuration */}
            {activeSection === 'smtp-setup' && (
              <div className="space-y-6 animate-fade-in text-stone-700">
                <div id="step-by-step" className={getCardClasses('step-by-step', 'bg-white border-stone-200/80')}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="section-title flex items-center gap-2 m-0"><Play className="w-5 h-5 text-stone-600" /> 1-Click Google OAuth Direct Setup</h3>
                    {renderSelectionBadge('step-by-step')}
                  </div>
                  <p className="text-base leading-relaxed font-normal text-stone-600 mb-6">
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
                    <div id="live-diagnostics" className={getCardClasses('live-diagnostics', 'w-full max-w-2xl border-card-border bg-stone-50/30')}>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <h3 className="text-sm font-extrabold uppercase tracking-wider text-stone-800 flex items-center gap-1.5 m-0">
                          <Mail className="w-4 h-4 text-stone-600" /> Live Diagnostics
                        </h3>
                        {renderSelectionBadge('live-diagnostics')}
                      </div>
                      <div className="space-y-4">
                        <p className="text-sm text-stone-600 leading-relaxed">
                          Verify that your environment credentials stored in <code className="bg-stone-100 border border-card-border px-1 py-0.5 rounded text-xs font-mono">.env.local</code> are working correctly.
                        </p>

                        <button
                          onClick={testSmtpConnection}
                          disabled={smtpStatus.loading}
                          className="w-full max-w-xs py-2.5 bg-primary hover:bg-primary/95 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 hover:scale-[1.01] shadow-xs"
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
                <div id="ai-bio" className={getCardClasses('ai-bio', 'bg-white border-stone-200/80')}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="section-title flex items-center gap-2 m-0"><Cpu className="w-5 h-5 text-stone-600" /> AI Biography</h3>
                    {renderSelectionBadge('ai-bio')}
                  </div>
                  <div className="space-y-4">
                    <p className="text-base leading-relaxed font-normal text-stone-600">
                      The cold email generator uses modular multi-provider LLMs (OpenRouter, Cohere, Groq, Gemini and Mistral) to anchor outreach writing. The model pairs recruiter job details with your credentials, target tracks and resume context.
                    </p>
                  </div>

                  <div className="space-y-6 pt-4 mt-4 border-t border-card-border">
                    <div className="flex gap-4 items-start">
                      <div className="w-6 h-6 rounded-full bg-[#f5f2e5] flex items-center justify-center font-bold text-xs text-stone-700 shrink-0 mt-0.5">1</div>
                      <div className="space-y-1">
                        <h4 className="text-base font-bold text-stone-855">Drafting your AI Biography</h4>
                        <p className="text-sm text-stone-500 leading-relaxed mb-2">
                          Your biography acts as the source parameters for skill references. Avoid general summaries. Include core technical tools, years of experience, key projects and performance metrics:
                        </p>
                        <div className="bg-stone-50 border border-card-border p-3.5 rounded-xl text-sm font-mono text-stone-600 leading-relaxed italic">
                          &quot;Full-Stack Engineer with 4 years of Node.js & React experience. Led migrations from monoliths to serverless architecture on AWS, reducing operational hosting cost by 35%. Passionate about AI integrations.&quot;
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div id="ai-context" className={getCardClasses('ai-context', 'bg-stone-50/40 border-stone-200/80')}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2 font-bold text-stone-855 text-sm">
                      <Target className="w-4 h-4 text-stone-600" /> Pasting Job Posting Context
                    </div>
                    {renderSelectionBadge('ai-context')}
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm text-stone-500 leading-relaxed mb-2">
                      When adding contacts, copy the requirements or &quot;about the role&quot; section of the job description. The AI parses this text to align hooks:
                    </p>
                    <div className="bg-stone-50 border border-card-border p-3.5 rounded-xl text-sm font-mono text-stone-600 leading-relaxed italic">
                      &quot;Looking for an engineer to optimize GraphQL gateways and build cloud components. Prior experience with high-traffic APIs is a plus.&quot;
                    </div>
                  </div>
                </div>

                <div id="role-templates" className={getCardClasses('role-templates', 'bg-white border-stone-200/80')}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="section-title flex items-center gap-2 m-0">
                      <Sparkles className="w-5 h-5 text-stone-600" /> Smart Role Resumes &amp; DB Auto-Detection
                    </h3>
                    {renderSelectionBadge('role-templates')}
                  </div>
                  <p className="text-sm text-stone-600 leading-relaxed">
                    Under <strong className="text-stone-900 font-semibold">Settings &gt; 5. Role Resumes</strong>, you can configure targeted resume templates and AI bio hooks for distinct job categories (e.g. <em>Backend Engineer</em>, <em>Frontend Developer</em>, <em>Fullstack Engineer</em>, <em>AI &amp; Data Engineer</em>, <em>DevOps &amp; Cloud Engineer</em>, <em>QA &amp; Test Engineer</em>).
                  </p>

                  <div className="space-y-3 bg-[#f5f2e5]/40 border border-[#e6e2d3] rounded-xl p-4 text-xs font-medium text-stone-700 mt-4">
                    <div className="font-bold text-stone-900 flex items-center gap-1.5 text-sm">
                      <Target className="w-4 h-4 text-stone-600" />
                      Key Features &amp; Automations
                    </div>
                    <ul className="space-y-2 list-disc list-inside text-stone-600 leading-relaxed">
                      <li>
                        <strong className="text-stone-850">Dynamic Role Detection &amp; Validation:</strong> Quick Select Categories dynamically group your saved database job roles via <code className="bg-stone-100 px-1 py-0.5 rounded text-[11px] font-mono">classifyRoleCategory</code>, automatically filtering out non-role academic degrees, eligibility labels and bare department names while supporting new valid occupational roles.
                      </li>
                      <li>
                        <strong className="text-stone-850">Focused Add / Edit Popup Modal:</strong> Clicking <strong>Add Role Template</strong> or <strong>Edit</strong> opens a centered frosted modal without shifting page scroll. Create mode clearly separates selectable unadded roles from a quiet read-only <strong>Already Added</strong> strip and blocks duplicate categories.
                      </li>
                      <li>
                        <strong className="text-stone-850">Newest-First Cards &amp; Safe Controls:</strong> Templates sort newest-first with <code className="bg-stone-100 px-1 py-0.5 rounded text-[11px] font-mono">Added</code> timestamps, highlight <code className="bg-yellow-100 px-1 py-0.5 rounded text-[11px] font-mono">[Placeholder]</code> tags in both View and Edit modes, confirm before deleting and lock phone credentials behind an explicit Edit/Save flow.
                      </li>
                      <li>
                        <strong className="text-stone-850">On-Demand Sync:</strong> Click <code className="bg-stone-100 px-1 py-0.5 rounded text-[11px] font-mono">Refresh</code> inside Quick Select anytime new leads are imported to update detected categories.
                      </li>
                    </ul>
                  </div>
                </div>

                <div id="role-matching-rules" className={getCardClasses('role-matching-rules', 'bg-white border-stone-200/80')}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="section-title flex items-center gap-2 m-0">
                      <Zap className="w-5 h-5 text-amber-500 fill-amber-400" />
                      100% Exact Role Match vs. Dynamic AI Generation
                    </h3>
                    {renderSelectionBadge('role-matching-rules')}
                  </div>
                  <p className="text-sm text-stone-600 leading-relaxed mb-4">
                    OutReach AI combines pre-saved templates with smart AI writing so you always send the best cold email without wasting time or money:
                  </p>

                  {/* Feature Matrix Table */}
                  <div className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-2xs">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-stone-200 bg-stone-50/90">
                            <th className="py-3.5 px-4 font-bold text-stone-600 uppercase tracking-wider text-[11px] w-[24%]">
                              Feature Comparison
                            </th>
                            <th className="py-3.5 px-4 font-bold text-emerald-900 uppercase tracking-wider text-[11px] w-[38%] border-l border-stone-200 bg-emerald-50/50">
                              100% Exact Match (Saved Template)
                            </th>
                            <th className="py-3.5 px-4 font-bold text-purple-900 uppercase tracking-wider text-[11px] w-[38%] border-l border-stone-200 bg-purple-50/50">
                              Dynamic AI Pitch (Smart Writer)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-200/80 text-stone-600">
                          {/* Row 1: When is it used? */}
                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              When is it used?
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15 leading-relaxed">
                              When a job matches a role you already saved (e.g. you have a <strong className="text-stone-900 font-semibold">Full Stack</strong> template and the lead is looking for a <strong className="text-stone-900 font-semibold">Fullstack Engineer</strong> or <strong className="text-stone-900 font-semibold">Full Stack Developer</strong>).
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15 leading-relaxed">
                              When a job has unique, mixed or unusual titles (e.g. <em>&quot;Mobile &amp; Full Stack Engineer&quot;</em> or <em>&quot;Founding Architect&quot;</em>).
                            </td>
                          </tr>

                          {/* Row 2: How fast is it? */}
                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              How fast is it?
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15 font-bold text-emerald-700 leading-relaxed">
                              Instant (0 seconds). Loads immediately with zero waiting
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15 font-medium text-stone-700 leading-relaxed">
                              ~1 to 2 seconds. AI reads the job posting and writes a fresh draft
                            </td>
                          </tr>

                          {/* Row 3: Cost to use */}
                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              Cost to Use
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15 leading-relaxed font-bold text-emerald-700">
                              100% Free &bull; Zero AI credits used
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15 leading-relaxed text-stone-700">
                              Minimal AI credits (standard short message generation)
                            </td>
                          </tr>

                          {/* Row 4: Email Personalization */}
                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              Email Personalization
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15 leading-relaxed">
                              Automatically fills in the recruiter&apos;s real first name, company name and your proven pitch.
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15 leading-relaxed">
                              Reads the recruiter&apos;s job post and tailors every paragraph to highlight your exact matching experience.
                            </td>
                          </tr>

                          {/* Row 5: Which Resume is Attached? */}
                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              Which Resume is Attached?
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15 leading-relaxed">
                              Attaches the exact PDF resume you uploaded for this role in Settings.
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15 leading-relaxed">
                              Smart matching scans your uploaded resumes and attaches the one that fits best.
                            </td>
                          </tr>

                          {/* Row 6: Setup Required */}
                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              Setup Required
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15 leading-relaxed">
                              <strong className="text-stone-900 font-semibold">Quick 1-Time Setup:</strong> Save your favorite pitch template once in Settings under Role Templates.
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15 leading-relaxed">
                              <strong className="text-stone-900 font-semibold">Zero Setup:</strong> Ready out of the box. AI writes tailored pitches without any templates needed.
                            </td>
                          </tr>

                          {/* Row 7: Can I Review & Edit? */}
                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              Can I Review &amp; Edit?
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15 leading-relaxed font-medium text-stone-800">
                              Yes, 100% editable. Opens in your email box so you can review or change words before sending.
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15 leading-relaxed font-medium text-stone-800">
                              Yes, full control. Edit words freely, tweak sentences or re-generate in 1 click.
                            </td>
                          </tr>

                          {/* Row 8: Best Suited For */}
                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              Best Suited For
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15 leading-relaxed">
                              Fast, high-volume outreach for standard titles (e.g. <em>Frontend</em>, <em>Backend</em> or <em>Full Stack Engineer</em>).
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15 leading-relaxed">
                              Dream companies, startups or multi-disciplinary jobs where a customized angle gets you noticed faster.
                            </td>
                          </tr>

                          {/* Row 9: Reliability & Downtime */}
                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              Reliability &amp; Downtime
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15 leading-relaxed font-bold text-emerald-700">
                              100% Bulletproof. Always works instantly even if external AI servers are down
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15 leading-relaxed text-stone-700">
                              Multi-AI Backup. Automatically switches to backup AI models if one is slow
                            </td>
                          </tr>

                          {/* Row 10: Tone & Control */}
                          <tr className="hover:bg-stone-50/40 transition-colors">
                            <td className="py-3 px-4 font-bold text-stone-800">
                              Tone &amp; Control
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-emerald-50/15 leading-relaxed">
                              <strong className="text-stone-900 font-semibold">Total Control:</strong> You choose every exact word, sentence and link beforehand.
                            </td>
                            <td className="py-3 px-4 border-l border-stone-200/80 bg-purple-50/15 leading-relaxed">
                              <strong className="text-stone-900 font-semibold">Natural &amp; Conversational:</strong> Friendly tone designed to feel like a real human email and not a robot.
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Supporting Normalization Details with clean generous mt-8 gap and user-friendly cards */}
                  <div className="mt-8 space-y-4 bg-stone-50 border border-card-border rounded-xl p-5 text-stone-600">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-stone-900 flex items-center gap-2 text-sm">
                        <Sparkles className="w-4 h-4 text-amber-600" />
                        Built-in Smart Clean-Up (Zero Effort Required)
                      </div>
                      <span className="text-[11px] font-medium text-stone-500 bg-white border border-stone-200/80 px-2 py-0.5 rounded-full">
                        Automatic
                      </span>
                    </div>

                    <p className="text-xs text-stone-600 leading-relaxed">
                      You don&apos;t have to worry about messy data or missing information. OutReach AI quietly cleans everything up in the background so you always look polished and professional:
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      {/* Feature 1 */}
                      <div className="bg-white border border-stone-200/80 rounded-lg p-3.5 space-y-1.5 shadow-2xs">
                        <div className="font-bold text-stone-800 text-xs flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          Fixes Messy Job Titles
                        </div>
                        <p className="text-[12px] text-stone-600 leading-relaxed">
                          Recruiters write job titles differently (like <em>&quot;Frontend Dev&quot;</em>, <em>&quot;Sr. Frontend (SDE)&quot;</em>, <em>&quot;Full-Stack Engineer&quot;</em> or <em>&quot;Full Stack Developer&quot;</em>). OutReach AI uses universal role matching to automatically recognize equivalent roles so it matches your saved template without worrying about exact spelling or word order.
                        </p>
                      </div>

                      {/* Feature 2 */}
                      <div className="bg-white border border-stone-200/80 rounded-lg p-3.5 space-y-1.5 shadow-2xs">
                        <div className="font-bold text-stone-800 text-xs flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          Finds Missing Company Names
                        </div>
                        <p className="text-[12px] text-stone-600 leading-relaxed">
                          If a lead is missing the company name, OutReach AI looks at their business email address (for example, <code className="bg-stone-100 px-1 py-0.5 rounded text-[11px] font-mono">info@createdinam.com</code> &rarr; <strong className="text-stone-800 font-semibold">Createdinam</strong>). If they use a free personal provider like Gmail or Yahoo, it leaves the company name blank and addresses their team naturally without ever calling the company &quot;Gmail&quot;.
                        </p>
                      </div>
                      {/* Feature 3 */}
                      <div className="bg-white border border-stone-200/80 rounded-lg p-3.5 space-y-1.5 shadow-2xs">
                        <div className="font-bold text-stone-800 text-xs flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          Filters Academic &amp; Non-Role Noise
                        </div>
                        <p className="text-[12px] text-stone-600 leading-relaxed">
                          Automatically separates fused TitleCase words from PDF/OCR wraps while filtering out academic degree or bare department phrases lacking an occupational job noun before saving leads.
                        </p>
                      </div>

                      {/* Feature 4 */}
                      <div className="bg-white border border-stone-200/80 rounded-lg p-3.5 space-y-1.5 shadow-2xs">
                        <div className="font-bold text-stone-800 text-xs flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          Strict Cold Email Formatting
                        </div>
                        <p className="text-[12px] text-stone-600 leading-relaxed">
                          Enforces crisp outreach under 150 words using plain ASCII English, standard hyphens, zero semicolons, zero Oxford commas and natural greetings without generic &quot;Hi Hiring Team&quot; or &quot;your company&quot; boilerplate.
                        </p>
                      </div>
                    </div>

                    {/* Safety Banner */}
                    <div className="bg-amber-50/70 border border-amber-200/80 rounded-lg p-3 text-xs text-amber-900 flex items-center gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        <strong className="font-semibold text-amber-950">Accident Protection:</strong> Placeholders like <code className="bg-amber-100/80 px-1 py-0.5 rounded text-[11px] font-mono">[Company]</code> or <code className="bg-amber-100/80 px-1 py-0.5 rounded text-[11px] font-mono">[Recruiter Name]</code> are highlighted before sending so you never accidentally email unfinished drafts.
                      </span>
                    </div>
                  </div>
                </div>

                <div id="ai-blueprint" className={getCardClasses('ai-blueprint', 'bg-white border-stone-200/80')}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="section-title flex items-center gap-2 m-0">
                      <FileText className="w-5 h-5 text-stone-600" /> Output Email Structure
                    </h3>
                    {renderSelectionBadge('ai-blueprint')}
                  </div>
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
                      <strong className="text-stone-800">Subject:</strong> [Role Name] Opportunity - [Your Name]
                    </div>
                    <div className="h-px bg-card-border" />
                    <div className="space-y-2 text-stone-650 leading-relaxed font-sans">
                      <p>Hi [Recruiter Name],</p>
                      <p>I noticed your team is looking for a [Role Name] at [Company] and wanted to reach out. My background spans scalable full-stack web systems, cloud APIs and production TypeScript tooling.</p>
                      <p>Previously I reduced query latency by 30% across high-traffic services and shipped end-to-end product features. I would welcome the opportunity to discuss how my background fits your team or complete an initial technical assessment. Would you be open to exploring next steps?</p>
                      <p>Best regards,<br />[Your Name]<br /><br />[Phone Number]<br /><br />[Signature Links]</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Article 4: Troubleshooting */}
            {activeSection === 'troubleshooting' && (
              <div className="space-y-6 animate-fade-in text-stone-700">
                <div className="space-y-4">

                  <div id="err-535" className={getCardClasses('err-535', 'border-red-200 bg-red-50/40')}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                        <AlertCircle className="w-4 h-4 text-red-500" />
                        Auth Error (535)
                      </div>
                      {renderSelectionBadge('err-535')}
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          The app is trying to send emails but Google is blocking it because your password is wrong.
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

                  <div id="err-timeout" className={getCardClasses('err-timeout', 'border-orange-200 bg-orange-50/40')}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                        <AlertCircle className="w-4 h-4 text-orange-500" />
                        Network Timeout
                      </div>
                      {renderSelectionBadge('err-timeout')}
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

                  <div id="err-db" className={getCardClasses('err-db', 'border-yellow-200 bg-yellow-50/40')}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                        <AlertCircle className="w-4 h-4 text-yellow-500" />
                        Database Connection
                      </div>
                      {renderSelectionBadge('err-db')}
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

                  <div id="err-duplicate" className={getCardClasses('err-duplicate', 'border-red-200 bg-red-50/40')}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                        <AlertCircle className="w-4 h-4 text-red-500" />
                        Duplicate Key (E11000)
                      </div>
                      {renderSelectionBadge('err-duplicate')}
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

                  <div id="err-json" className={getCardClasses('err-json', 'border-orange-200 bg-orange-50/40')}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                        <AlertCircle className="w-4 h-4 text-orange-500" />
                        JSON Parsing Failed
                      </div>
                      {renderSelectionBadge('err-json')}
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          The AI was in the middle of writing the email but it ran out of allowed words before it could finish its thought.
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

                  <div id="err-rate" className={getCardClasses('err-rate', 'border-yellow-200 bg-yellow-50/40')}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                        <AlertCircle className="w-4 h-4 text-yellow-500" />
                        Rate Limit Exceeded (429)
                      </div>
                      {renderSelectionBadge('err-rate')}
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          You are asking the AI to write too many emails too fast and they temporarily blocked you to prevent spam.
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

                  <div id="err-openrouter-402" className={getCardClasses('err-openrouter-402', 'border-amber-200 bg-amber-50/40')}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                        <AlertCircle className="w-4 h-4 text-amber-500" />
                        OpenRouter Out of Credits (402)
                      </div>
                      {renderSelectionBadge('err-openrouter-402')}
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          You are using a paid OpenRouter model (such as GPT-4o) and your account has zero balance or token quota remaining.
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Solution</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          The system uses the configurable zero-cost OpenRouter model <code className="bg-stone-100 px-1 py-0.5 rounded text-[11px] font-mono">inclusionai/ling-3.2-flash:free</code> by default. You can override it with <code className="bg-stone-100 px-1 py-0.5 rounded text-[11px] font-mono">OPENROUTER_MODEL</code> or switch to Groq via the AI selector.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div id="err-gmail-limit" className={getCardClasses('err-gmail-limit', 'border-red-200 bg-red-50/40')}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                        <AlertCircle className="w-4 h-4 text-red-500" />
                        Gmail Daily Sending Limit (550 / 421)
                      </div>
                      {renderSelectionBadge('err-gmail-limit')}
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Google enforces a hard daily limit of 500 emails per 24 hours on standard @gmail.com accounts (or 2,000 emails/day for Google Workspace).
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Solution</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Set a 5-10 second delay between sends and split large lists across multiple days. This protects your email deliverability and prevents Google's spam filters from flagging your domain.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div id="err-oauth-token" className={getCardClasses('err-oauth-token', 'border-orange-200 bg-orange-50/40')}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                        <AlertCircle className="w-4 h-4 text-orange-500" />
                        Google Token Expired / Invalid Grant
                      </div>
                      {renderSelectionBadge('err-oauth-token')}
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Google revoked your authorization because you changed your Google account password, removed third-party app permissions or the refresh token expired.
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Solution</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Go to Settings and click "Connect Gmail" to re-authorize your account via Google OAuth 2.0 in a single click.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div id="err-pdf-extract" className={getCardClasses('err-pdf-extract', 'border-yellow-200 bg-yellow-50/40')}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                        <AlertCircle className="w-4 h-4 text-yellow-500" />
                        PDF or Image Not Extracting Leads
                      </div>
                      {renderSelectionBadge('err-pdf-extract')}
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          The document is a flat scanned image with unreadable text, is password-protected or does not contain recognizable email addresses.
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Solution</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Make sure the PDF contains selectable text. For screenshots or job photos, upload clear, high-resolution PNG/JPEG images or copy-paste the text directly into the Text Parser tab on the Dashboard.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div id="err-attachment-size" className={getCardClasses('err-attachment-size', 'border-red-200 bg-red-50/40')}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                        <AlertCircle className="w-4 h-4 text-red-500" />
                        Resume Attachment Too Large (552)
                      </div>
                      {renderSelectionBadge('err-attachment-size')}
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Gmail rejects any email with attachments exceeding 25MB.
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Solution</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Compress your resume PDF to under 2MB-5MB using any free PDF compressor, then re-upload it in Settings under Step 1 (Candidate Profile).
                        </p>
                      </div>
                    </div>
                  </div>

                  <div id="err-mailbox-full" className={getCardClasses('err-mailbox-full', 'border-red-200 bg-red-50/40')}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-stone-855 text-[13px] uppercase tracking-wider">
                        <AlertCircle className="w-4 h-4 text-red-500" />
                        Recipient Mailbox Full (552 5.2.2 Quota Exceeded)
                      </div>
                      {renderSelectionBadge('err-mailbox-full')}
                    </div>
                    <div className="mt-4 pt-4 border-t border-card-border/60 space-y-3">
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Cause</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          You received an automated Delivery Status Notification from Mailer-Daemon stating &quot;Quota exceeded (mailbox for user is full)&quot;. This means the recruiter&apos;s email inbox has run out of storage space on their server and cannot accept incoming emails.
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-black tracking-widest uppercase text-stone-400 mb-1.5 block">Solution</span>
                        <p className="text-sm text-stone-600 leading-relaxed font-normal">
                          Your email was sent properly and your Gmail settings are working fine. The issue is on the recipient&apos;s end because their company inbox is overloaded. Try reaching out to an alternative recruiter or hiring manager at that company instead.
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
              <ul className="space-y-1.5 text-xs">
                {renderTocItem('overview', 'Overview')}
                {renderTocItem('env-setup', 'Environment Setup')}
                {renderTocItem('pipeline', 'Execution Pipeline')}
              </ul>
            )}

            {activeSection === 'smtp-setup' && (
              <ul className="space-y-1.5 text-xs">
                {renderTocItem('step-by-step', 'Step-by-Step Setup')}
                {renderTocItem('live-diagnostics', 'Live Diagnostics')}
              </ul>
            )}

            {activeSection === 'ai-personalization' && (
              <ul className="space-y-1.5 text-xs">
                {renderTocItem('ai-bio', 'AI Biography')}
                {renderTocItem('ai-context', 'Job Posting Context')}
                {renderTocItem('role-templates', 'Role Resumes & DB Detection')}
                {renderTocItem('role-matching-rules', 'Exact Match vs. AI Generation')}
                {renderTocItem('ai-blueprint', 'Output Email Structure')}
              </ul>
            )}

            {activeSection === 'troubleshooting' && (
              <ul className="space-y-1.5 text-xs">
                {renderTocItem('err-535', 'Auth Error (535)')}
                {renderTocItem('err-timeout', 'Network Timeout')}
                {renderTocItem('err-db', 'Database Connection')}
                {renderTocItem('err-duplicate', 'Duplicate Key (E11000)')}
                {renderTocItem('err-json', 'JSON Parsing Failed')}
                {renderTocItem('err-rate', 'Rate Limit Exceeded (429)')}
                {renderTocItem('err-openrouter-402', 'OpenRouter Credits (402)')}
                {renderTocItem('err-gmail-limit', 'Gmail Sending Cap (550)')}
                {renderTocItem('err-oauth-token', 'Google Token Expired')}
                {renderTocItem('err-pdf-extract', 'PDF / OCR Lead Extraction')}
                {renderTocItem('err-attachment-size', 'Resume File Size (552)')}
                {renderTocItem('err-mailbox-full', 'Recipient Mailbox Full (552)')}
              </ul>
            )}
          </div>

        </div>

      </div>

    </div>
  );
}
