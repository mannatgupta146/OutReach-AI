'use client';

import { useState } from 'react';
import { HelpCircle, AlertCircle, ArrowRight, Settings, Info, Mail, Play, CheckCircle2, Loader2, Key } from 'lucide-react';
import Link from 'next/link';

export default function HelpPage() {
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
          for the Gmail address you want to use.
        </span>
      )
    },
    {
      num: '02',
      title: 'Navigate to Security',
      desc: (
        <span>
          Click on the <strong className="text-stone-900 font-semibold">Security</strong> tab located on the left-side navigation panel.
        </span>
      )
    },
    {
      num: '03',
      title: 'Enable 2-Step Verification',
      desc: (
        <span>
          Locate the &ldquo;How you sign in to Google&rdquo; section and make sure{' '}
          <strong className="text-stone-900 font-semibold">2-Step Verification</strong> is switched <span className="text-emerald-600 font-bold">ON</span>. This is a prerequisite to use App Passwords.
        </span>
      )
    },
    {
      num: '04',
      title: 'Search App Passwords',
      desc: (
        <span>
          Search for &ldquo;App passwords&rdquo; in the search box at the top of the portal, or click inside the 2-Step Verification card and scroll down to the bottom.
        </span>
      )
    },
    {
      num: '05',
      title: 'Generate secure Key',
      desc: (
        <span>
          Type an App Name of your choice (e.g. <code className="bg-[#f5f2e5] border border-[#e6e2d3] px-1.5 py-0.5 rounded text-stone-900 font-mono text-xs font-semibold">JobReach AI</code>) and click <strong className="text-stone-900 font-semibold">Create</strong>.
        </span>
      )
    },
    {
      num: '06',
      title: 'Copy the 16-Character Passcode',
      desc: (
        <span>
          Copy the generated passcode displayed inside the yellow popup box (e.g. <code className="bg-[#f5f2e5] border border-[#e6e2d3] px-1.5 py-0.5 rounded text-stone-900 font-mono text-xs font-semibold">abcd efgh ijkl mnop</code>).
        </span>
      )
    },
    {
      num: '07',
      title: 'Store key in Environment',
      desc: (
        <span>
          Paste it in the <code className="bg-[#f5f2e5] border border-[#e6e2d3] px-1.5 py-0.5 rounded text-stone-900 font-mono text-xs font-semibold">SMTP_PASS</code> field inside your local <code className="bg-[#f5f2e5] border border-[#e6e2d3] px-1.5 py-0.5 rounded text-stone-900 font-mono text-xs font-semibold">.env.local</code> file (you can omit spaces).
        </span>
      )
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto py-4">
      {/* Page Header */}
      <div className="glass-panel rounded-2xl p-6 space-y-2">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#f5f2e5] border border-[#e6e2d3] flex items-center justify-center text-stone-900">
            <HelpCircle className="w-4 h-4" />
          </div>
          <h1 className="text-xl font-bold text-stone-900">Help &amp; Setup Guide</h1>
        </div>
        <p className="text-xs text-stone-500">
          Find configuration guides, SMTP instructions, and run mail diagnostics for JobReach AI.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Columns: Gmail Guide */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel rounded-2xl p-6 space-y-6">
            <div className="flex items-center gap-3 border-b border-card-border pb-4">
              <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shadow-2xs">
                <Key className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-stone-900">Gmail App Passwords Setup</h2>
            </div>

            <div className="space-y-6">
              {/* Alert Block */}
              <div className="flex items-start gap-3.5 p-4 bg-amber-50/50 border border-amber-200/50 rounded-2xl text-xs text-amber-800 leading-relaxed">
                <AlertCircle className="w-4.5 h-4.5 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <strong className="font-bold">Google Security Policy:</strong> Standard account passwords will be blocked by Google security for automated scripts. You must generate a 16-character secure <strong className="font-bold">App Password</strong> to authorize SMTP access.
                </div>
              </div>

              {/* Steps timeline */}
              <div className="relative border-l border-stone-250/70 ml-3 pl-6 space-y-6">
                {steps.map((step) => (
                  <div key={step.num} className="relative group">
                    {/* Circle Node */}
                    <div className="absolute -left-8.75 top-0.5 w-4.5 h-4.5 rounded-full bg-[#f3eedd] border border-stone-400/80 flex items-center justify-center text-[9px] font-extrabold text-stone-700 select-none shadow-2xs">
                      {step.num}
                    </div>
                    {/* Content */}
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                        {step.title}
                      </h4>
                      <p className="text-xs text-stone-500 leading-relaxed">
                        {step.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right 1 Column: SMTP Tester and Env Variables */}
        <div className="space-y-6">
          {/* Card: SMTP Tester */}
          <div className="glass-panel rounded-2xl p-6 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-2xs">
                <Mail className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-stone-900">SMTP Diagnostics</h2>
            </div>

            <p className="text-xs text-stone-500 leading-relaxed">
              Cold emails are sent via SMTP from the credentials configured in your environment variables (`.env.local`).
              Clicking &ldquo;Test Connection&rdquo; verifies the server can successfully log in to the SMTP host.
            </p>

            <button
              onClick={testSmtpConnection}
              disabled={smtpStatus.loading}
              className="w-full h-10 border border-primary/20 bg-primary/10 hover:bg-primary/20 text-primary rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {smtpStatus.loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>Testing Connection...</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current shrink-0" />
                  <span>Test Connection</span>
                </>
              )}
            </button>

            {smtpStatus.tested && (
              <div className={`p-4 rounded-xl text-sm flex items-start gap-3 border animate-fade-in
                ${smtpStatus.success
                  ? 'bg-success/10 text-success border-success/20'
                  : 'bg-error/10 text-error border-error/20'}`}>
                {smtpStatus.success ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-semibold text-xs">{smtpStatus.success ? 'SMTP Success!' : 'SMTP Failed'}</p>
                  <p className="mt-1 text-[10px] opacity-85 leading-relaxed font-mono whitespace-pre-wrap">{smtpStatus.message}</p>
                </div>
              </div>
            )}
          </div>

          {/* Card: Env variables guide */}
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-card-border pb-3">
              <Info className="w-4 h-4 text-stone-500" />
              <h3 className="text-sm font-bold text-stone-900 uppercase tracking-wider text-[11px]">System Environment</h3>
            </div>

            <p className="text-xs text-stone-500 leading-relaxed">
              Verify that the following environment keys are loaded in your local server session configuration (`.env.local`):
            </p>

            <div className="space-y-3.5">
              <div>
                <div className="text-[10px] text-stone-500 font-bold uppercase tracking-wider mb-1 px-1">
                  Database Connection
                </div>
                <div className="font-mono text-xs text-stone-900 bg-stone-50 border border-card-border px-3 py-2 rounded-xl font-semibold select-all flex items-center justify-between shadow-2xs">
                  <span>MONGODB_URI</span>
                  <span className="text-[9px] bg-stone-200/60 text-stone-600 px-1.5 py-0.5 rounded uppercase font-bold tracking-wider">Required</span>
                </div>
              </div>

              <div>
                <div className="text-[10px] text-stone-500 font-bold uppercase tracking-wider mb-1 px-1">
                  SMTP Mail Host
                </div>
                <div className="font-mono text-xs text-stone-900 bg-stone-50 border border-card-border px-3 py-2 rounded-xl font-semibold select-all flex items-center justify-between shadow-2xs">
                  <span>SMTP_HOST</span>
                  <span className="text-[9px] bg-stone-200/60 text-stone-600 px-1.5 py-0.5 rounded uppercase font-bold tracking-wider">Required</span>
                </div>
              </div>

              <div>
                <div className="text-[10px] text-stone-500 font-bold uppercase tracking-wider mb-1 px-1">
                  SMTP Username
                </div>
                <div className="font-mono text-xs text-stone-900 bg-stone-50 border border-card-border px-3 py-2 rounded-xl font-semibold select-all flex items-center justify-between shadow-2xs">
                  <span>SMTP_USER</span>
                  <span className="text-[9px] bg-stone-200/60 text-stone-600 px-1.5 py-0.5 rounded uppercase font-bold tracking-wider">Required</span>
                </div>
              </div>

              <div>
                <div className="text-[10px] text-stone-500 font-bold uppercase tracking-wider mb-1 px-1">
                  AI Generator Key
                </div>
                <div className="font-mono text-xs text-stone-900 bg-stone-50 border border-card-border px-3 py-2 rounded-xl font-semibold select-all flex items-center justify-between shadow-2xs">
                  <span>MISTRAL_API_KEY</span>
                  <span className="text-[9px] bg-stone-200/60 text-stone-600 px-1.5 py-0.5 rounded uppercase font-bold tracking-wider">Required</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
