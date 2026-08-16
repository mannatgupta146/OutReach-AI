'use client';

import { useState, useEffect } from 'react';
import { 
  Upload, 
  FileText, 
  Users, 
  Send, 
  AlertCircle, 
  CheckCircle2, 
  ArrowRight, 
  User, 
  Save, 
  Loader2,
  Mail
} from 'lucide-react';
import Link from 'next/link';

interface Contact {
  _id: string;
  status: string;
}

export default function Dashboard() {
  // Stats state
  const [stats, setStats] = useState({
    total: 0,
    generated: 0,
    sent: 0,
    failed: 0,
    extracted: 0
  });

  // Profile Form state
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    bio: '',
    resumeName: '',
    hasResume: false
  });

  // Loading & uploading states
  const [loadingStats, setLoadingStats] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [parsingPdf, setParsingPdf] = useState(false);
  const [uploadMessage, setUploadMessage] = useState({ text: '', type: '' });
  const [profileMessage, setProfileMessage] = useState({ text: '', type: '' });

  // Selected files
  const [leadsFile, setLeadsFile] = useState<File | null>(null);
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  // Fetch metrics and profile settings
  const fetchData = async () => {
    try {
      setLoadingStats(true);
      // Fetch contacts for stats
      const contactsRes = await fetch('/api/contacts');
      if (contactsRes.ok) {
        const contactsData = await contactsRes.json();
        const list: Contact[] = contactsData.contacts || [];
        
        const total = list.length;
        const sent = list.filter(c => c.status === 'sent').length;
        const failed = list.filter(c => c.status === 'failed').length;
        const generated = list.filter(c => c.status === 'generated').length;
        const extracted = list.filter(c => c.status === 'extracted').length;

        setStats({ total, generated: generated + sent, sent, failed, extracted });
      }

      // Fetch profile settings
      const profileRes = await fetch('/api/settings');
      if (profileRes.ok) {
        const profileData = await profileRes.json();
        setProfile({
          name: profileData.name || '',
          email: profileData.email || '',
          bio: profileData.bio || '',
          resumeName: profileData.resumeName || '',
          hasResume: profileData.hasResume || false
        });
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Handle Profile Update (Bio, Name, Email, Resume PDF)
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
        setProfileMessage({ text: 'Profile and resume saved successfully!', type: 'success' });
        setProfile({
          name: data.profile.name,
          email: data.profile.email,
          bio: data.profile.bio,
          resumeName: data.profile.resumeName,
          hasResume: data.profile.hasResume
        });
        setResumeFile(null);
      } else {
        setProfileMessage({ text: data.error || 'Failed to update profile', type: 'error' });
      }
    } catch (err: any) {
      setProfileMessage({ text: err.message || 'Error occurred while saving', type: 'error' });
    } finally {
      setSavingProfile(false);
    }
  };

  // Handle Recruiter PDF Parse
  const handlePdfUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadsFile) return;

    setParsingPdf(true);
    setUploadMessage({ text: '', type: '' });

    try {
      const formData = new FormData();
      formData.append('file', leadsFile);

      const res = await fetch('/api/extract-emails', {
        method: 'POST',
        body: formData
      });

      const data = await res.json();
      if (res.ok) {
        setUploadMessage({ 
          text: `Success! Extracted and saved ${data.count} contacts from the PDF.`, 
          type: 'success' 
        });
        setLeadsFile(null);
        // Refresh metrics
        fetchData();
      } else {
        setUploadMessage({ text: data.error || 'Failed to extract emails', type: 'error' });
      }
    } catch (err: any) {
      setUploadMessage({ text: err.message || 'Error parsing PDF', type: 'error' });
    } finally {
      setParsingPdf(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header section */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight bg-linear-to-r from-white to-muted bg-clip-text text-transparent">
          Dashboard
        </h1>
        <p className="text-sm text-muted mt-2">
          Automate your job application process. Upload email lists, generate cold emails with AI, and track status.
        </p>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <div className="glass-panel rounded-2xl p-6 relative overflow-hidden group">
          <div className="absolute right-4 top-4 text-primary opacity-20 group-hover:opacity-40 transition-opacity">
            <Users className="w-8 h-8" />
          </div>
          <p className="text-xs text-muted font-medium uppercase tracking-wider">Total Leads</p>
          <h3 className="text-3xl font-bold mt-2 text-white">
            {loadingStats ? <Loader2 className="w-6 h-6 animate-spin text-primary" /> : stats.total}
          </h3>
          <p className="text-xs text-muted mt-2">Unique email addresses</p>
        </div>

        {/* Metric 2 */}
        <div className="glass-panel rounded-2xl p-6 relative overflow-hidden group">
          <div className="absolute right-4 top-4 text-secondary opacity-20 group-hover:opacity-40 transition-opacity">
            <FileText className="w-8 h-8" />
          </div>
          <p className="text-xs text-muted font-medium uppercase tracking-wider">AI Drafts</p>
          <h3 className="text-3xl font-bold mt-2 text-white">
            {loadingStats ? <Loader2 className="w-6 h-6 animate-spin text-secondary" /> : stats.generated}
          </h3>
          <p className="text-xs text-muted mt-2">Personalized emails ready</p>
        </div>

        {/* Metric 3 */}
        <div className="glass-panel rounded-2xl p-6 relative overflow-hidden group">
          <div className="absolute right-4 top-4 text-success opacity-20 group-hover:opacity-40 transition-opacity">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <p className="text-xs text-muted font-medium uppercase tracking-wider">Sent Out</p>
          <h3 className="text-3xl font-bold mt-2 text-success">
            {loadingStats ? <Loader2 className="w-6 h-6 animate-spin text-success" /> : stats.sent}
          </h3>
          <p className="text-xs text-muted mt-2">Delivered to recruiters</p>
        </div>

        {/* Metric 4 */}
        <div className="glass-panel rounded-2xl p-6 relative overflow-hidden group">
          <div className="absolute right-4 top-4 text-error opacity-20 group-hover:opacity-40 transition-opacity">
            <AlertCircle className="w-8 h-8" />
          </div>
          <p className="text-xs text-muted font-medium uppercase tracking-wider">Failed Sends</p>
          <h3 className="text-3xl font-bold mt-2 text-error">
            {loadingStats ? <Loader2 className="w-6 h-6 animate-spin text-error" /> : stats.failed}
          </h3>
          <p className="text-xs text-muted mt-2">SMTP delivery errors</p>
        </div>
      </div>

      {/* Main interactive split columns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Column Left: PDF Email Extractor */}
        <div className="glass-panel rounded-2xl p-6 flex flex-col space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <Upload className="w-4 h-4" />
            </div>
            <h2 className="text-lg font-semibold text-white">Extract Recruiter Emails</h2>
          </div>

          <p className="text-sm text-muted">
            Upload a PDF containing job listings, recruiter email lists, or company contacts (e.g. 50-60 leads). 
            Our system will automatically scan, parse, and structure them.
          </p>

          <form onSubmit={handlePdfUpload} className="space-y-4 flex-1 flex flex-col justify-between">
            <div className="border border-dashed border-card-border hover:border-primary/50 transition-colors rounded-xl p-8 text-center flex flex-col items-center justify-center cursor-pointer bg-black/20 relative group">
              <input 
                type="file" 
                accept="application/pdf" 
                onChange={(e) => setLeadsFile(e.target.files?.[0] || null)}
                className="absolute inset-0 opacity-0 cursor-pointer"
                disabled={parsingPdf}
              />
              <FileText className="w-10 h-10 text-muted group-hover:text-primary transition-colors mb-3" />
              {leadsFile ? (
                <div>
                  <p className="text-sm font-medium text-white">{leadsFile.name}</p>
                  <p className="text-xs text-muted mt-1">{(leadsFile.size / 1024).toFixed(1)} KB</p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-medium text-white">Drag & drop recruiter PDF here</p>
                  <p className="text-xs text-muted mt-1">Supports PDF format up to 10MB</p>
                </div>
              )}
            </div>

            {uploadMessage.text && (
              <div className={`p-3 rounded-lg text-sm flex items-start gap-2 
                ${uploadMessage.type === 'success' 
                  ? 'bg-success/10 text-success border border-success/20' 
                  : 'bg-error/10 text-error border border-error/20'}`}>
                {uploadMessage.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{uploadMessage.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!leadsFile || parsingPdf}
              className={`w-full py-3 rounded-xl font-medium transition-all duration-200 text-sm flex items-center justify-center gap-2 border
                ${!leadsFile || parsingPdf
                  ? 'bg-white/5 border-card-border text-muted cursor-not-allowed'
                  : 'bg-primary border-primary hover:bg-primary/95 text-white cursor-pointer shadow-lg shadow-primary/20 hover:scale-[1.01]'
                }`}
            >
              {parsingPdf ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Extracting Emails...
                </>
              ) : (
                <>
                  Extract Contacts
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Column Right: Profile Bio & Resume Upload */}
        <div className="glass-panel rounded-2xl p-6 flex flex-col space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center text-secondary">
              <User className="w-4 h-4" />
            </div>
            <h2 className="text-lg font-semibold text-white">Candidate Profile & Resume</h2>
          </div>

          <p className="text-sm text-muted">
            Provide details about yourself. This bio serves as context for the AI when custom tailoring cold emails for each job role.
          </p>

          <form onSubmit={handleProfileSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Name</label>
                <input 
                  type="text" 
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  placeholder="e.g. Jane Doe"
                  className="w-full glass-input px-4 py-2.5 rounded-xl text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Email</label>
                <input 
                  type="email" 
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  placeholder="e.g. jane.doe@example.com"
                  className="w-full glass-input px-4 py-2.5 rounded-xl text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Bio / Experience Hook (AI Input)</label>
              <textarea 
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                placeholder="Briefly state your expertise, core tech stack, achievements, and what roles you are seeking. AI uses this text to personalize pitches."
                rows={3}
                className="w-full glass-input px-4 py-2.5 rounded-xl text-sm resize-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Upload Resume (Attached to all emails)</label>
              <div className="flex items-center gap-3">
                <div className="flex-1 border border-card-border rounded-xl px-4 py-2 text-sm bg-black/20 text-muted overflow-hidden truncate">
                  {resumeFile ? resumeFile.name : (profile.hasResume ? profile.resumeName || 'resume.pdf (Saved)' : 'No resume uploaded yet')}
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
                    className="px-4 py-2 rounded-xl text-xs font-medium border border-card-border hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    Select PDF
                  </button>
                </div>
              </div>
            </div>

            {profileMessage.text && (
              <div className={`p-3 rounded-lg text-sm flex items-start gap-2 
                ${profileMessage.type === 'success' 
                  ? 'bg-success/10 text-success border border-success/20' 
                  : 'bg-error/10 text-error border border-error/20'}`}>
                {profileMessage.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{profileMessage.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-3 bg-secondary hover:bg-secondary/95 text-white font-medium rounded-xl text-sm transition-all duration-200 cursor-pointer border border-secondary shadow-lg shadow-secondary/15 flex items-center justify-center gap-2 hover:scale-[1.01] disabled:opacity-50"
            >
              {savingProfile ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving Profile...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Candidate Profile
                </>
              )}
            </button>
          </form>
        </div>

      </div>

      {/* Quick Action Navigation panel */}
      <div className="glass-panel rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h3 className="text-base font-semibold text-white">Next Steps</h3>
          <p className="text-xs text-muted mt-1">Proceed to review contacts, generate AI drafts, and configure SMTP settings.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link 
            href="/contacts" 
            className="px-4 py-2.5 rounded-xl border border-card-border text-sm font-medium text-white hover:bg-white/5 transition-colors flex items-center gap-2 cursor-pointer"
          >
            Manage Contacts ({stats.total})
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link 
            href="/email-generator" 
            className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/95 text-white text-sm font-medium transition-all shadow-md shadow-primary/10 flex items-center gap-2 cursor-pointer"
          >
            Review & Send Emails
            <Mail className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
