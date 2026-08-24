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
  Mail,
  Settings,
  PenLine,
  ScanText,
  AtSign,
  Image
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
  const [parsingImage, setParsingImage] = useState(false);
  const [uploadMessage, setUploadMessage] = useState({ text: '', type: '' });
  const [imageMessage, setImageMessage] = useState({ text: '', type: '' });
  const [profileMessage, setProfileMessage] = useState({ text: '', type: '' });

  // Selected files
  const [leadsFile, setLeadsFile] = useState<File | null>(null);
  const [leadsImageFile, setLeadsImageFile] = useState<File | null>(null);
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  // Lead entry modes: 'pdf' | 'image' | 'paste' | 'manual'
  const [entryMode, setEntryMode] = useState<'pdf' | 'image' | 'paste' | 'manual'>('pdf');
  const [pasteText, setPasteText] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [manualJobDesc, setManualJobDesc] = useState('');
  const [manualLoading, setManualLoading] = useState(false);
  const [manualMessage, setManualMessage] = useState({ text: '', type: '' });
  const [detectedEmails, setDetectedEmails] = useState<string[]>([]);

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

  // Handle Manual Text / Email Entry
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualLoading(true);
    setManualMessage({ text: '', type: '' });
    setDetectedEmails([]);

    try {
      const payload =
        entryMode === 'paste'
          ? { text: pasteText }
          : { manualEmail: manualEmail.trim(), jobDescription: manualJobDesc };

      const res = await fetch('/api/parse-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok) {
        setManualMessage({ text: data.message, type: data.count > 0 ? 'success' : 'error' });
        if (data.detectedEmails) setDetectedEmails(data.detectedEmails);
        if (data.count > 0) {
          if (entryMode === 'paste') setPasteText('');
          else { setManualEmail(''); setManualJobDesc(''); }
          fetchData();
        }
      } else {
        setManualMessage({ text: data.error || 'Failed to save contact', type: 'error' });
      }
    } catch (err: any) {
      setManualMessage({ text: err.message || 'Error occurred', type: 'error' });
    } finally {
      setManualLoading(false);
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

  // Handle Recruiter Image Parse (OCR/Multimodal)
  const handleImageUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadsImageFile) return;

    setParsingImage(true);
    setImageMessage({ text: '', type: '' });

    try {
      const formData = new FormData();
      formData.append('file', leadsImageFile);

      const res = await fetch('/api/extract-image', {
        method: 'POST',
        body: formData
      });

      const data = await res.json();
      if (res.ok) {
        setImageMessage({
          text: `Success! Extracted and saved ${data.count} contacts from the image.`,
          type: 'success'
        });
        setLeadsImageFile(null);
        // Refresh metrics
        fetchData();
      } else {
        setImageMessage({ text: data.error || 'Failed to extract emails from image', type: 'error' });
      }
    } catch (err: any) {
      setImageMessage({ text: err.message || 'Error parsing Image', type: 'error' });
    } finally {
      setParsingImage(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header section */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">
          Dashboard
        </h1>
        <p className="text-sm text-muted mt-2">
          Automate your job application process. Upload email lists, generate cold emails with AI, and track status.
        </p>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted font-medium uppercase tracking-wider">Total Leads</p>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <h3 className="text-3xl font-bold mt-2 text-stone-900">
            {loadingStats ? <Loader2 className="w-6 h-6 animate-spin text-blue-600" /> : stats.total}
          </h3>
          <p className="text-xs text-muted mt-2">Unique email addresses</p>
        </div>

        {/* Metric 2 */}
        <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted font-medium uppercase tracking-wider">AI Drafts</p>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <h3 className="text-3xl font-bold mt-2 text-stone-900">
            {loadingStats ? <Loader2 className="w-6 h-6 animate-spin text-indigo-600" /> : stats.generated}
          </h3>
          <p className="text-xs text-muted mt-2">Personalized emails ready</p>
        </div>

        {/* Metric 3 */}
        <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted font-medium uppercase tracking-wider">Sent Out</p>
            <div className="w-8 h-8 rounded-lg bg-green-50 text-green-700 flex items-center justify-center border border-green-100">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <h3 className="text-3xl font-bold mt-2 text-green-700">
            {loadingStats ? <Loader2 className="w-6 h-6 animate-spin text-green-700" /> : stats.sent}
          </h3>
          <p className="text-xs text-muted mt-2">Delivered to recruiters</p>
        </div>

        {/* Metric 4 */}
        <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted font-medium uppercase tracking-wider">Failed Sends</p>
            <div className="w-8 h-8 rounded-lg bg-red-50 text-red-700 flex items-center justify-center border border-red-100">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <h3 className="text-3xl font-bold mt-2 text-red-700">
            {loadingStats ? <Loader2 className="w-6 h-6 animate-spin text-red-700" /> : stats.failed}
          </h3>
          <p className="text-xs text-muted mt-2">SMTP delivery errors</p>
        </div>
      </div>

      {/* Top row: 2 columns — Recruiter Leads Input (PDF / Manual) + Active Profile Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Column Left: Add Recruiter Leads Card */}
        <div className="glass-panel rounded-2xl p-6 flex flex-col space-y-5 min-h-145">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
              <Users className="w-4 h-4" />
            </div>
            <h2 className="text-lg font-semibold text-stone-900">Add Recruiter Leads</h2>
          </div>

          <p className="text-sm text-muted">
            Add recruiters to your outreach queue by uploading a leads list PDF, uploading a job description image, pasting text posts, or typing recruiter contacts directly.
          </p>

          {/* Mode Tab Switcher */}
          <div className="flex rounded-xl border border-card-border bg-[#f5f2e5] p-1 gap-1">
            <button
              type="button"
              onClick={() => { setEntryMode('pdf'); setUploadMessage({ text: '', type: '' }); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                entryMode === 'pdf'
                  ? 'bg-white text-stone-900 shadow-sm border border-card-border'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => { setEntryMode('image'); setImageMessage({ text: '', type: '' }); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                entryMode === 'image'
                  ? 'bg-white text-stone-900 shadow-sm border border-card-border'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              <Image className="w-3.5 h-3.5" />
              Image
            </button>
            <button
              type="button"
              onClick={() => { setEntryMode('paste'); setManualMessage({ text: '', type: '' }); setDetectedEmails([]); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                entryMode === 'paste'
                  ? 'bg-white text-stone-900 shadow-sm border border-card-border'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              <ScanText className="w-3.5 h-3.5" />
              Paste
            </button>
            <button
              type="button"
              onClick={() => { setEntryMode('manual'); setManualMessage({ text: '', type: '' }); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                entryMode === 'manual'
                  ? 'bg-white text-stone-900 shadow-sm border border-card-border'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              <AtSign className="w-3.5 h-3.5" />
              Manual
            </button>
          </div>

          {/* Render Mode B: Image Uploader */}
          {entryMode === 'image' && (
            <form onSubmit={handleImageUpload} className="space-y-4 flex-1 flex flex-col justify-between">
              <div className="border border-dashed border-card-border hover:border-primary/50 transition-colors rounded-xl p-8 text-center flex flex-col items-center justify-center cursor-pointer bg-black/20 relative group">
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={(e) => setLeadsImageFile(e.target.files?.[0] || null)}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  disabled={parsingImage}
                />
                <Image className="w-10 h-10 text-muted group-hover:text-primary transition-colors mb-3" />
                {leadsImageFile ? (
                  <div>
                    <p className="text-sm font-medium text-white">{leadsImageFile.name}</p>
                    <p className="text-xs text-muted mt-1">{(leadsImageFile.size / 1024).toFixed(1)} KB</p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-medium text-white">Drag &amp; drop image here</p>
                    <p className="text-xs text-muted mt-1">Supports PNG, JPG, JPEG, WEBP formats</p>
                  </div>
                )}
              </div>

              {imageMessage.text && (
                <div className={`p-3 rounded-lg text-sm flex items-start gap-2 
                  ${imageMessage.type === 'success' 
                    ? 'bg-success/10 text-success border border-success/20' 
                    : 'bg-error/10 text-error border border-error/20'}`}>
                  {imageMessage.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{imageMessage.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={parsingImage || !leadsImageFile}
                className="w-full btn-primary py-3 rounded-xl font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {parsingImage ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Extracting Contacts with AI...
                  </>
                ) : (
                  <>
                    <ScanText className="w-4 h-4" />
                    Extract Recruiter Contacts
                  </>
                )}
              </button>
            </form>
          )}

          {/* Render Mode A: PDF File Uploader */}
          {entryMode === 'pdf' && (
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
                    <p className="text-sm font-medium text-white">Drag &amp; drop recruiter PDF here</p>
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
                    : 'bg-primary border-primary hover:bg-primary/95 text-white cursor-pointer hover:scale-[1.01]'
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
          )}

          {/* Render Mode B: Paste Job Text / Mode C: Manual Form */}
          {(entryMode === 'paste' || entryMode === 'manual') && (
            <form onSubmit={handleManualSubmit} className="space-y-4 flex-1 flex flex-col justify-between">
              {entryMode === 'paste' ? (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wider">
                    Paste Job Opening / WhatsApp Recruiter Message
                  </label>
                  <textarea
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder={`e.g.\nLooking for skilled SDEs in Hyderabad.\n🎯 Java, AWS, System Design\n📧 recruiter@company.com`}
                    rows={8}
                    className="w-full glass-input px-4 py-3 rounded-xl text-sm resize-none font-mono leading-relaxed"
                    required
                  />
                  {detectedEmails.length > 0 && (
                    <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl">
                      <p className="text-xs font-semibold text-blue-700 mb-1.5">📧 Detected emails:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {detectedEmails.map(e => (
                          <span key={e} className="px-2 py-1 bg-white border border-blue-200 rounded-full text-xs font-mono text-blue-800">{e}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                      Recruiter Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={manualEmail}
                      onChange={(e) => setManualEmail(e.target.value)}
                      placeholder="e.g. recruiter@company.com"
                      className="w-full glass-input px-4 py-2.5 rounded-xl text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                      Job Description / Context for AI
                    </label>
                    <textarea
                      value={manualJobDesc}
                      onChange={(e) => setManualJobDesc(e.target.value)}
                      placeholder="Skills, role, location... AI uses this to personalize outreach."
                      rows={5}
                      className="w-full glass-input px-4 py-3 rounded-xl text-sm resize-none leading-relaxed"
                    />
                  </div>
                </div>
              )}

              {manualMessage.text && (
                <div className={`p-3 rounded-lg text-sm flex items-start gap-2 ${
                  manualMessage.type === 'success'
                    ? 'bg-success/10 text-success border border-success/20'
                    : 'bg-error/10 text-error border border-error/20'
                }`}>
                  {manualMessage.type === 'success'
                    ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
                  <span>{manualMessage.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={manualLoading || (entryMode === 'paste' ? !pasteText.trim() : !manualEmail.trim())}
                className={`w-full py-3 rounded-xl font-medium transition-all duration-200 text-sm flex items-center justify-center gap-2 border ${
                  manualLoading || (entryMode === 'paste' ? !pasteText.trim() : !manualEmail.trim())
                    ? 'bg-white/5 border-card-border text-muted cursor-not-allowed'
                    : 'bg-primary border-primary hover:bg-primary/95 text-white cursor-pointer hover:scale-[1.01]'
                }`}
              >
                {manualLoading ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</>
                ) : (
                  <><Mail className="w-4 h-4" /> {entryMode === 'paste' ? 'Extract & Save Contacts' : 'Add Recruiter'}</>
                )}
              </button>
            </form>
          )}
        </div>

        {/* Column Right: Active Profile Summary */}
        <div className="glass-panel rounded-2xl p-6 flex flex-col justify-between min-h-145">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                <User className="w-4 h-4" />
              </div>
              <h2 className="text-lg font-semibold text-stone-900">Active Profile Summary</h2>
            </div>
            <p className="text-sm text-muted">
              These details serve as the default candidate identity and resume attachment for your automated cold email pitches.
            </p>
            <div className="space-y-3.5">
              <div className="flex justify-between border-b border-card-border pb-2.5">
                <span className="text-xs text-muted font-medium uppercase tracking-wider">Candidate Name</span>
                <span className="text-sm font-semibold text-stone-900">{profile.name || 'Not Configured'}</span>
              </div>
              <div className="flex justify-between border-b border-card-border pb-2.5">
                <span className="text-xs text-muted font-medium uppercase tracking-wider">Return Email</span>
                <span className="text-sm font-semibold text-stone-900">{profile.email || 'Not Configured'}</span>
              </div>
              <div className="flex justify-between border-b border-card-border pb-2.5">
                <span className="text-xs text-muted font-medium uppercase tracking-wider">Resume Attachment</span>
                <span className="text-sm font-semibold text-stone-900 flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${profile.hasResume ? 'bg-success' : 'bg-error'}`} />
                  {profile.hasResume ? (profile.resumeName || 'resume.pdf') : 'Missing (Upload in settings)'}
                </span>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-muted font-medium uppercase tracking-wider block">Biography Preview</span>
                <p className="text-xs text-stone-600 leading-relaxed bg-[#f5f2e5] p-3 rounded-xl border border-card-border italic max-h-40 overflow-y-auto">
                  &ldquo;{profile.bio || 'Please configure your candidate hooks to personalize your cold outreach pitches.'}&rdquo;
                </p>
              </div>
            </div>
          </div>
          <div className="pt-6">
            <Link 
              href="/settings"
              className="w-full py-3 bg-secondary hover:bg-[#f5f2e5] text-blue-600 font-semibold rounded-xl text-sm transition-all border border-card-border flex items-center justify-center gap-2 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              Configure Profile &amp; Resume
            </Link>
          </div>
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
            className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/95 text-white text-sm font-medium transition-all flex items-center gap-2 cursor-pointer"
          >
            Review & Send Emails
            <Mail className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
