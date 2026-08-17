'use client';

import { useState, useEffect } from 'react';
import { 
  Settings, 
  User, 
  Mail, 
  Database, 
  HelpCircle, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  FileText, 
  Save, 
  Play 
} from 'lucide-react';

export default function SettingsPage() {
  // Form states
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    bio: '',
    resumeName: '',
    hasResume: false
  });

  const [resumeFile, setResumeFile] = useState<File | null>(null);
  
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

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ text: '', type: '' });

  // Fetch settings
  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const data = await res.json();
        setProfile({
          name: data.name || '',
          email: data.email || '',
          bio: data.bio || '',
          resumeName: data.resumeName || '',
          hasResume: data.hasResume || false
        });
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  // Save profile changes
  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMessage({ text: '', type: '' });

    try {
      const formData = new FormData();
      formData.append('name', profile.name);
      formData.append('email', profile.email);
      formData.append('bio', profile.bio);
      if (resumeFile) {
        formData.append('file', resumeFile);
      }

      const res = await fetch('/api/settings', {
        method: 'POST',
        body: formData
      });

      const data = await res.json();
      if (res.ok) {
        setProfileMessage({ text: 'Profile settings updated successfully!', type: 'success' });
        setProfile({
          name: data.profile.name,
          email: data.profile.email,
          bio: data.profile.bio,
          resumeName: data.profile.resumeName,
          hasResume: data.profile.hasResume
        });
        setResumeFile(null);
      } else {
        setProfileMessage({ text: data.error || 'Failed to update settings', type: 'error' });
      }
    } catch (err: any) {
      setProfileMessage({ text: err.message || 'Error saving settings', type: 'error' });
    } finally {
      setSavingProfile(false);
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

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">
          Settings & Configurations
        </h1>
        <p className="text-sm text-muted mt-2">
          Manage your candidate profile, resume attachment, and verify server-side integrations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Column 1 & 2: Forms */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Card: Profile Details */}
          <div className="glass-panel rounded-2xl p-6 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                <User className="w-4 h-4" />
              </div>
              <h2 className="text-lg font-semibold text-stone-900">Job Seeker Profile Context</h2>
            </div>

            <form onSubmit={handleProfileSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">
                    Full Name
                  </label>
                  <input 
                    type="text" 
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    className="w-full glass-input px-4 py-2.5 rounded-xl text-sm"
                    placeholder="e.g. Jane Doe"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">
                    Primary Email (For Resume signature)
                  </label>
                  <input 
                    type="email" 
                    value={profile.email}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    className="w-full glass-input px-4 py-2.5 rounded-xl text-sm"
                    placeholder="e.g. jane.doe@example.com"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">
                  Personal Biography / Career Summary
                </label>
                <textarea 
                  value={profile.bio}
                  onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                  rows={6}
                  className="w-full glass-input px-4 py-2.5 rounded-xl text-sm font-sans leading-relaxed resize-none"
                  placeholder="Tell the AI who you are. Outline your tech stack, years of experience, core achievements, and types of roles you are targeting. This determines the personality and depth of the generated cold emails."
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">
                  Resume Attachment PDF
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="flex-1 border border-card-border rounded-xl px-4 py-3 text-sm bg-black/20 text-muted truncate flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary shrink-0" />
                    <span>
                      {resumeFile ? resumeFile.name : (profile.hasResume ? profile.resumeName || 'resume.pdf (Saved)' : 'No resume uploaded yet')}
                    </span>
                  </div>
                  
                  <div className="relative cursor-pointer shrink-0">
                    <input 
                      type="file" 
                      accept="application/pdf" 
                      onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                    <button 
                      type="button"
                      className="w-full sm:w-auto px-5 py-3 rounded-xl text-xs font-semibold border border-card-border hover:bg-white/5 text-white transition-colors cursor-pointer"
                    >
                      Update Resume
                    </button>
                  </div>
                </div>
              </div>

              {profileMessage.text && (
                <div className={`p-3 rounded-xl text-sm flex items-start gap-2 
                  ${profileMessage.type === 'success' 
                    ? 'bg-success/10 text-success border border-success/20' 
                    : 'bg-error/10 text-error border border-error/20'}`}>
                  {profileMessage.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{profileMessage.text}</span>
                </div>
              )}

              <div className="text-right">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-6 py-3 bg-secondary hover:bg-secondary/95 text-white text-sm font-semibold rounded-xl transition-all items-center gap-2 inline-flex cursor-pointer disabled:opacity-50"
                >
                  {savingProfile ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  Save Profile Settings
                </button>
              </div>
            </form>
          </div>

          {/* Card: SMTP Tester */}
          <div className="glass-panel rounded-2xl p-6 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                  <Mail className="w-4 h-4" />
                </div>
                <h2 className="text-lg font-semibold text-stone-900">SMTP Email Config Diagnostics</h2>
              </div>
              
              <button
                onClick={testSmtpConnection}
                disabled={smtpStatus.loading}
                className="px-4 py-2 border border-primary/20 bg-primary/10 hover:bg-primary/20 text-primary rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {smtpStatus.loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Testing...
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    Test Connection
                  </>
                )}
              </button>
            </div>

            <p className="text-xs text-muted">
              Cold emails are sent via SMTP from the credentials configured in your environment variables (`.env.local`). 
              Clicking &ldquo;Test Connection&rdquo; verifies the server can successfully log in to the SMTP host.
            </p>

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
                  <p className="font-semibold">{smtpStatus.success ? 'SMTP Connection Succeeded!' : 'SMTP Connection Failed'}</p>
                  <p className="mt-1 text-xs opacity-85 leading-relaxed font-mono whitespace-pre-wrap">{smtpStatus.message}</p>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Column 3: Setup Assistance */}
        <div className="space-y-8">
          
          {/* Card: Env variables guide */}
          <div className="glass-panel rounded-2xl p-6 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <Database className="w-4 h-4" />
              </div>
              <h2 className="text-lg font-semibold text-stone-900">Environment Details</h2>
            </div>
            
            <p className="text-xs text-muted">
              Verify that the following variables are loaded in your local server session (`.env.local`):
            </p>

            <div className="space-y-3">
              <div className="p-3 bg-[#f5f2e5] border border-card-border rounded-xl">
                <p className="text-stone-500 mb-1 text-[11px] uppercase tracking-wider font-semibold">MongoDB URI</p>
                <p className="text-stone-900 font-mono text-xs truncate">MONGODB_URI</p>
              </div>
              <div className="p-3 bg-[#f5f2e5] border border-card-border rounded-xl">
                <p className="text-stone-500 mb-1 text-[11px] uppercase tracking-wider font-semibold">SMTP Host</p>
                <p className="text-stone-900 font-mono text-xs truncate">SMTP_HOST</p>
              </div>
              <div className="p-3 bg-[#f5f2e5] border border-card-border rounded-xl">
                <p className="text-stone-500 mb-1 text-[11px] uppercase tracking-wider font-semibold">SMTP Username</p>
                <p className="text-stone-900 font-mono text-xs truncate">SMTP_USER</p>
              </div>
              <div className="p-3 bg-[#f5f2e5] border border-card-border rounded-xl">
                <p className="text-stone-500 mb-1 text-[11px] uppercase tracking-wider font-semibold">AI Assistant API Key</p>
                <p className="text-stone-900 font-mono text-xs truncate">GEMINI_API_KEY / MISTRAL_API_KEY</p>
              </div>
            </div>
            
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 leading-relaxed">
              <strong>Note:</strong> Changes to `.env.local` require a local Next.js dev server restart to take effect on the node process.
            </div>
          </div>

          {/* Card: Gmail Help */}
          <div className="glass-panel rounded-2xl p-6 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
                <HelpCircle className="w-4 h-4" />
              </div>
              <h2 className="text-lg font-semibold text-stone-900">Gmail App Passwords Setup</h2>
            </div>

            <div className="space-y-4 text-sm text-stone-600 leading-relaxed">
              <p>
                If using Gmail, standard account passwords will be blocked by Google security. You must generate a secure <strong className="text-stone-900 font-semibold">App Password</strong>:
              </p>
              <ol className="list-decimal pl-4 space-y-2.5">
                <li>Go to your <a href="https://myaccount.google.com/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Google Account portal</a>.</li>
                <li>Make sure <strong className="text-stone-900 font-semibold">2-Step Verification</strong> is enabled under the <strong className="text-stone-900 font-semibold">Security</strong> tab.</li>
                <li>Search for or go to the <strong className="text-stone-900 font-semibold">App passwords</strong> menu.</li>
                <li>Select &ldquo;Mail&rdquo; and your device type, then click <strong className="text-stone-900 font-semibold">Generate</strong>.</li>
                <li>Copy the 16-character generated password (e.g., <code className="bg-[#f5f2e5] border border-card-border px-1.5 py-0.5 rounded text-stone-900 font-mono text-xs">abcd efgh ijkl mnop</code>).</li>
                <li>Paste it in your <code className="bg-[#f5f2e5] border border-card-border px-1.5 py-0.5 rounded text-stone-900 font-mono text-xs">SMTP_PASS</code> field inside your <code className="bg-[#f5f2e5] border border-card-border px-1.5 py-0.5 rounded text-stone-900 font-mono text-xs">.env.local</code> file (spaces can be omitted or kept).</li>
              </ol>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
