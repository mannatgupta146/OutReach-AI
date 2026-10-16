'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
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
  Image,
  X,
  Sparkles
} from 'lucide-react';
import AISelector from '@/components/AISelector';
import SmartRoleRecommendation from '@/components/SmartRoleRecommendation';
import Link from 'next/link';
import { useAppStore } from '@/store/appStore';
import { useBulkAction } from '@/context/BulkActionContext';


export default function Dashboard() {
  const { contacts, contactsLoaded, profile: storeProfile, loadProfile, loadContacts, setProfile: setStoreProfile, invalidateContacts, primaryAI, setPrimaryAI } = useAppStore();
  const { bulkProcessBatch, bulkStatus, stopBulkAction } = useBulkAction();

  // Derive stats from cached contacts
  const stats = {
    total: contacts.length,
    sent: contacts.filter(c => c.status === 'sent').length,
    failed: contacts.filter(c => c.status === 'failed').length,
    generated: contacts.filter(c => c.status === 'generated' || c.status === 'sent').length,
    extracted: contacts.filter(c => c.status === 'extracted').length,
  };

  // Profile Form state (local copy for editing)
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    bio: '',
    resumeName: '',
    hasResume: false
  });

  // Loading & uploading states
  const [loadingStats, setLoadingStats] = useState(!contactsLoaded);
  const [savingProfile, setSavingProfile] = useState(false);
  const [parsingLeads, setParsingLeads] = useState(false);
  const [uploadMessage, setUploadMessage] = useState({ text: '', type: '' });
  const [profileMessage, setProfileMessage] = useState({ text: '', type: '' });

  // Selected files
  const [leadsFile, setLeadsFile] = useState<File | null>(null);
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  // Lead entry modes: 'upload' | 'paste' | 'manual'
  const [entryMode, setEntryMode] = useState<'upload' | 'paste' | 'manual'>('upload');
  const [pasteText, setPasteText] = useState('');
  const [combineEmails, setCombineEmails] = useState(false);
  const [manualEmail, setManualEmail] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualRole, setManualRole] = useState('');
  const [manualCompany, setManualCompany] = useState('');
  const [manualJobDesc, setManualJobDesc] = useState('');
  const [manualLoading, setManualLoading] = useState(false);
  const [manualMessage, setManualMessage] = useState({ text: '', type: '' });
  const [detectedEmails, setDetectedEmails] = useState<string[]>([]);
  // Batch tracking for massive email pasting
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0 });
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
  const cancelBatchRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Load data via store (no-op if already cached)
  useEffect(() => {
    const init = async () => {
      setLoadingStats(true);
      await Promise.all([loadContacts(), loadProfile()]);
      setLoadingStats(false);
    };
    init();
  }, []);

  // Sync local profile form from store when store loads
  useEffect(() => {
    if (storeProfile) {
      setProfile({
        name: storeProfile.name,
        email: storeProfile.email,
        bio: storeProfile.bio,
        resumeName: storeProfile.resumeName,
        hasResume: storeProfile.hasResume,
      });
    }
  }, [storeProfile]);

  // Dynamically detect emails as the user types/pastes text
  useEffect(() => {
    if (entryMode === 'paste') {
      const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
      const matches = pasteText.match(emailRegex) || [];
      const seen = new Set<string>();
      const uniqueEmails: string[] = [];
      for (const m of matches) {
        const trimmed = m.trim();
        const lower = trimmed.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          uniqueEmails.push(trimmed);
        }
      }
      setDetectedEmails(uniqueEmails);

      if (pasteText.trim() === '') {
        setUploadMessage({ text: '', type: '' });
      }
    }
  }, [pasteText, entryMode]);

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
        window.dispatchEvent(new Event('profileUpdated'));
        const updated = {
          name: data.profile.name,
          email: data.profile.email,
          bio: data.profile.bio,
          resumeName: data.profile.resumeName,
          hasResume: data.profile.hasResume,
          links: storeProfile?.links,
        };
        setProfile(updated);
        setStoreProfile(updated); // Update global cache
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

  // Stop batch processing
  const handleStopBatch = () => {
    cancelBatchRef.current = true;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  // Handle Manual Text / Email Entry
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessingBatch) return;

    setManualLoading(true);
    setManualMessage({ text: '', type: '' });
    setDetectedEmails([]);
    cancelBatchRef.current = false;

    try {
      const payload =
        entryMode === 'paste'
          ? { text: pasteText, combineEmails, primaryAI, prepareBatch: true }
          : { manualEmail: manualEmail.trim(), jobDescription: manualJobDesc, name: manualName, role: manualRole, company: manualCompany };

      const res = await fetch('/api/parse-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setManualMessage({ text: data.error || 'Failed to parse text', type: 'error' });
        setManualLoading(false);
        return;
      }

      if (data.detectedEmails) setDetectedEmails(data.detectedEmails);

      // Single manual entry or no batch data returned
      if (entryMode !== 'paste' || !data.batchData) {
        setManualMessage({
          text: data.message,
          type: data.count > 0 || (data.message && data.message.toLowerCase().includes('skipped')) ? 'success' : 'error'
        });
        if (data.count > 0) {
          localStorage.removeItem('jobreach_contacts_selected');
          localStorage.setItem('jobreach_contacts_status', 'extracted');
          if (entryMode === 'paste') setPasteText('');
          else {
            setManualEmail('');
            setManualName('');
            setManualRole('');
            setManualCompany('');
            setManualJobDesc('');
          }
          invalidateContacts();
          await loadContacts();
        }
        setManualLoading(false);
        return;
      }

      // Phase 2: Batch Processing
      const batchData = data.batchData;
      if (!batchData || batchData.length === 0) {
        setManualMessage({ text: data.message || 'No new valid emails found.', type: 'warning' });
        setManualLoading(false);
        return;
      }

      setIsProcessingBatch(true);
      const CHUNK_SIZE = 25; // Process 25 emails per AI call
      let totalCreated = 0;

      setBatchProgress({ current: 0, total: batchData.length });

      for (let i = 0; i < batchData.length; i += CHUNK_SIZE) {
        if (cancelBatchRef.current) {
          setManualMessage({ text: `Processing stopped by user. Saved ${totalCreated} contacts.`, type: 'warning' });
          break;
        }

        const chunk = batchData.slice(i, i + CHUNK_SIZE);
        setBatchProgress({ current: Math.min(i + CHUNK_SIZE, batchData.length), total: batchData.length });

        try {
          abortControllerRef.current = new AbortController();
          const chunkRes = await fetch('/api/process-batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ batch: chunk, primaryAI }),
            signal: abortControllerRef.current.signal,
          });

          const chunkData = await chunkRes.json();
          if (chunkRes.ok) {
            totalCreated += (chunkData.count || 0);
          } else {
            setManualMessage({ text: `Batch error: ${chunkData.error}. Saved ${totalCreated} so far.`, type: 'error' });
            break;
          }
        } catch (err: any) {
          if (err.name === 'AbortError') {
            setManualMessage({ text: `Processing instantly stopped. Saved ${totalCreated} contacts.`, type: 'warning' });
          } else {
            setManualMessage({ text: `Batch failed: ${err.message}. Saved ${totalCreated} so far.`, type: 'error' });
          }
          break;
        }
      }

      if (!cancelBatchRef.current && totalCreated > 0) {
        localStorage.removeItem('jobreach_contacts_selected');
        localStorage.setItem('jobreach_contacts_status', 'extracted');
        setManualMessage({ text: `Successfully processed and saved ${totalCreated} contacts!`, type: 'success' });
        setPasteText('');
      } else if (!cancelBatchRef.current) {
        setManualMessage({ text: 'Processing complete, but no new contacts were saved (duplicates).', type: 'warning' });
      }

      invalidateContacts();
      await loadContacts();

    } catch (err: any) {
      setManualMessage({ text: err.message || 'Error occurred', type: 'error' });
    } finally {
      setIsProcessingBatch(false);
      setManualLoading(false);
      setBatchProgress({ current: 0, total: 0 });
    }
  };

  // Handle Recruiter File Leads Parse (PDF / Image OCR)
  const handleFileLeadsUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadsFile || isProcessingBatch) return;

    setParsingLeads(true);
    setUploadMessage({ text: '', type: '' });
    cancelBatchRef.current = false;

    const isPdf = leadsFile.type === 'application/pdf';
    const endpoint = isPdf ? '/api/extract-emails' : '/api/extract-image';

    try {
      const formData = new FormData();
      formData.append('file', leadsFile);
      formData.append('primaryAI', primaryAI);
      // Only request prepareBatch if it's a PDF (huge volume). Images are small enough to process normally.
      if (isPdf) {
        formData.append('prepareBatch', 'true');
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        body: formData
      });

      const data = await res.json();
      if (!res.ok) {
        setUploadMessage({ text: data.error || `Failed to extract emails from ${isPdf ? 'PDF' : 'image'}`, type: 'error' });
        setParsingLeads(false);
        return;
      }

      if (!isPdf || !data.batchData) {
        if (data.count > 0) {
          localStorage.removeItem('jobreach_contacts_selected');
          localStorage.setItem('jobreach_contacts_status', 'extracted');
        }
        setUploadMessage({
          text: data.message || `Success! Extracted and saved ${data.count} contacts from the ${isPdf ? 'PDF' : 'image'}.`,
          type: data.count > 0 ? 'success' : (data.message?.toLowerCase().includes('skipped') ? 'warning' : 'error')
        });
        setLeadsFile(null);
        invalidateContacts();
        await loadContacts();
        setParsingLeads(false);
        return;
      }

      // Phase 2: Batch Processing for PDFs
      const batchData = data.batchData;
      if (!batchData || batchData.length === 0) {
        setUploadMessage({ text: data.message || 'No new valid emails found.', type: 'warning' });
        setParsingLeads(false);
        return;
      }

      setIsProcessingBatch(true);
      const CHUNK_SIZE = 25;
      let totalCreated = 0;

      setBatchProgress({ current: 0, total: batchData.length });

      for (let i = 0; i < batchData.length; i += CHUNK_SIZE) {
        if (cancelBatchRef.current) {
          setUploadMessage({ text: `Processing stopped by user. Saved ${totalCreated} contacts.`, type: 'warning' });
          break;
        }

        const chunk = batchData.slice(i, i + CHUNK_SIZE);
        setBatchProgress({ current: Math.min(i + CHUNK_SIZE, batchData.length), total: batchData.length });

        try {
          abortControllerRef.current = new AbortController();
          const chunkRes = await fetch('/api/process-batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ batch: chunk, primaryAI }),
            signal: abortControllerRef.current.signal,
          });

          const chunkData = await chunkRes.json();
          if (chunkRes.ok) {
            totalCreated += (chunkData.count || 0);
          } else {
            setUploadMessage({ text: `Batch error: ${chunkData.error}. Saved ${totalCreated} so far.`, type: 'error' });
            break;
          }
        } catch (err: any) {
          if (err.name === 'AbortError') {
            setUploadMessage({ text: `Processing instantly stopped. Saved ${totalCreated} contacts.`, type: 'warning' });
          } else {
            setUploadMessage({ text: `Batch failed: ${err.message}. Saved ${totalCreated} so far.`, type: 'error' });
          }
          break;
        }
      }

      if (!cancelBatchRef.current && totalCreated > 0) {
        localStorage.removeItem('jobreach_contacts_selected');
        localStorage.setItem('jobreach_contacts_status', 'extracted');
        setUploadMessage({ text: `Successfully processed and saved ${totalCreated} contacts from the PDF!`, type: 'success' });
        setLeadsFile(null);
      } else if (!cancelBatchRef.current) {
        setUploadMessage({ text: 'Processing complete, but no new contacts were saved (duplicates).', type: 'warning' });
      }

      invalidateContacts();
      await loadContacts();

    } catch (err: any) {
      setUploadMessage({ text: err.message || `Error parsing ${isPdf ? 'PDF' : 'image'}`, type: 'error' });
    } finally {
      setIsProcessingBatch(false);
      setParsingLeads(false);
      setBatchProgress({ current: 0, total: 0 });
    }
  };

  // Active progress calculation: local batch processing in dashboard OR global bulk action
  const isGlobalBulkActive = Boolean(bulkStatus?.inProgress);
  const isAnyProgressActive = isProcessingBatch || isGlobalBulkActive;

  const activeProgress = isProcessingBatch
    ? {
        type: 'extract',
        title: entryMode === 'upload' ? 'Extracting Recruiter Leads' : 'Parsing Recruiter Contacts',
        description: entryMode === 'upload'
          ? 'Scanning document text and extracting candidate context with AI...'
          : 'Processing extracted emails and saving contacts to database...',
        current: batchProgress.current,
        total: batchProgress.total,
        percent: batchProgress.total > 0 ? Math.round((batchProgress.current / batchProgress.total) * 100) : 0,
        onStop: handleStopBatch,
        icon: Users,
      }
    : isGlobalBulkActive
      ? {
          type: bulkStatus.type,
          title: bulkStatus.type === 'send'
            ? 'Sending Cold Email Campaign'
            : bulkStatus.type === 'generate'
              ? 'Generating AI Email Drafts'
              : 'Processing Background Queue',
          description: bulkStatus.message || 'Processing background queue...',
          current: bulkStatus.currentIdx,
          total: bulkStatus.total,
          percent: bulkStatus.total > 0 ? Math.round((bulkStatus.currentIdx / bulkStatus.total) * 100) : 0,
          onStop: stopBulkAction,
          icon: bulkStatus.type === 'send' ? Send : Sparkles,
        }
      : null;

  return (
    <div className="space-y-5 animate-fade-in pb-10">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-card-border/50">
        <div className="flex-1 min-w-0 pr-4 space-y-1">
          <h1 className="page-title truncate">
            Dashboard
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Automate your job application process. Upload email lists, generate cold emails with AI, and track status.
          </p>
        </div>


      </div>

      {/* Prominent Real-Time Progress Center */}
      {isAnyProgressActive && activeProgress && (
        <div className="glass-panel border-2 border-primary/25 bg-gradient-to-br from-white via-white to-blue-50/40 rounded-2xl p-5 shadow-lg relative overflow-hidden animate-scale-in">
          {/* Top animated ambient accent bar */}
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-blue-600 via-indigo-500 to-primary" />

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Left: Action Icon + Operation Title & Status */}
            <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 text-primary relative shadow-2xs">
                <activeProgress.icon className="w-5 h-5 animate-pulse" />
                {/* Pulsing live radar dot */}
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-white"></span>
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-bold text-stone-900 tracking-tight">
                    {activeProgress.title}
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live
                  </span>
                </div>
                <p className="text-xs text-stone-600 mt-0.5 truncate font-medium">
                  {activeProgress.description}
                </p>
              </div>
            </div>

            {/* Right: Percentage Badge, Count Ratio & Cancel Button */}
            <div className="flex items-center gap-3 shrink-0 self-end md:self-center">
              <div className="text-right">
                <div className="text-xs font-bold text-primary flex items-center justify-end gap-1.5">
                  <span className="text-base font-extrabold text-stone-900">{activeProgress.percent}%</span>
                  <span className="text-stone-400">/</span>
                  <span className="text-stone-600 font-semibold">{activeProgress.current} of {activeProgress.total}</span>
                </div>
                <p className="text-[10px] text-stone-400 font-medium">
                  {activeProgress.total - activeProgress.current > 0 ? `${activeProgress.total - activeProgress.current} remaining` : 'Finalizing...'}
                </p>
              </div>

              <button
                type="button"
                onClick={activeProgress.onStop}
                className="px-3.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-700 font-bold text-xs rounded-xl border border-red-200 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <X className="w-3.5 h-3.5" />
                Stop
              </button>
            </div>
          </div>

          {/* High-Tech Progress Track with Smooth Shimmer Animation */}
          <div className="mt-4 pt-1">
            <div className="w-full h-3 bg-stone-100 border border-stone-200/90 rounded-full overflow-hidden p-0.5 shadow-inner relative">
              <div
                className="h-full bg-gradient-to-r from-blue-600 via-indigo-600 to-primary rounded-full transition-all duration-300 ease-out relative overflow-hidden shadow-sm"
                style={{ width: `${Math.max(3, Math.min(100, activeProgress.percent))}%` }}
              >
                {/* Fluid moving light reflection shimmer */}
                <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/40 to-transparent animate-progress-shimmer" />
              </div>
            </div>
          </div>

          {/* Micro-status footer */}
          <div className="flex items-center justify-between text-[11px] text-stone-500 font-medium mt-2.5">
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-3 h-3 text-amber-600" />
              Keep this browser tab open until the queue completes
            </span>
            <Link
              href="/contacts"
              className="text-primary hover:text-primary-dark font-semibold hover:underline flex items-center gap-1"
            >
              View in Contacts
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Metric 1 */}
        <div className="glass-panel rounded-2xl p-4.5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-muted font-bold uppercase tracking-wider">Total Leads</p>
            <div className="w-7.5 h-7.5 rounded-lg bg-orange-600/10 text-orange-600 flex items-center justify-center border border-orange-600/20">
              <Users className="w-3.5 h-3.5" />
            </div>
          </div>
          <h3 className="text-2xl font-black mt-1.5 text-stone-900">
            {loadingStats ? <Loader2 className="w-5 h-5 animate-spin text-orange-600" /> : stats.total}
          </h3>
          <p className="text-[11px] text-muted mt-1">Unique email addresses</p>
        </div>

        {/* Metric 2 */}
        <div className="glass-panel rounded-2xl p-4.5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-muted font-bold uppercase tracking-wider">AI Drafts</p>
            <div className="w-7.5 h-7.5 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center border border-purple-200">
              <FileText className="w-3.5 h-3.5" />
            </div>
          </div>
          <h3 className="text-2xl font-black mt-1.5 text-stone-900">
            {loadingStats ? <Loader2 className="w-5 h-5 animate-spin text-purple-600" /> : stats.generated}
          </h3>
          <p className="text-[11px] text-muted mt-1">Personalized emails ready</p>
        </div>

        {/* Metric 3 */}
        <div className="glass-panel rounded-2xl p-4.5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-muted font-bold uppercase tracking-wider">Sent Out</p>
            <div className="w-7.5 h-7.5 rounded-lg bg-green-50 text-green-700 flex items-center justify-center border border-green-100">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <h3 className="text-2xl font-black mt-1.5 text-green-700">
            {loadingStats ? <Loader2 className="w-5 h-5 animate-spin text-green-700" /> : stats.sent}
          </h3>
          <p className="text-[11px] text-muted mt-1">Delivered to recruiters</p>
        </div>

        {/* Metric 4 */}
        <div className="glass-panel rounded-2xl p-4.5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-muted font-bold uppercase tracking-wider">Failed Sends</p>
            <div className="w-7.5 h-7.5 rounded-lg bg-red-50 text-red-700 flex items-center justify-center border border-red-100">
              <AlertCircle className="w-3.5 h-3.5" />
            </div>
          </div>
          <h3 className="text-2xl font-black mt-1.5 text-red-700">
            {loadingStats ? <Loader2 className="w-5 h-5 animate-spin text-red-700" /> : stats.failed}
          </h3>
          <p className="text-[11px] text-muted mt-1">Email delivery errors</p>
        </div>
      </div>

      {/* Smart Role Recommendation Banner */}
      <SmartRoleRecommendation />

      {/* Top row: 2 columns — Recruiter Leads Input (PDF / Manual) + Active Profile Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Column Left: Add Recruiter Leads Card */}
        <div className="glass-panel rounded-2xl p-6 flex flex-col justify-between space-y-4 min-h-127.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-700 shrink-0">
                <Users className="w-4.5 h-4.5" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-stone-900 tracking-tight">Add Recruiter Leads</h2>
            </div>

            {/* Primary AI Toggle */}
            <div className="shrink-0 flex items-center">
              <AISelector />
            </div>
          </div>

          <p className="text-xs text-stone-500">
            Add recruiters to your outreach queue by uploading a leads list PDF or job description image, pasting text posts, or typing recruiter contacts directly.
          </p>

          {/* Mode Tab Switcher */}
          <div className="flex rounded-xl border border-card-border bg-[#f5f2e5] p-1 gap-1">
            <button
              type="button"
              onClick={() => { setEntryMode('upload'); setUploadMessage({ text: '', type: '' }); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${entryMode === 'upload'
                ? 'bg-white text-stone-900 shadow-sm border border-card-border'
                : 'text-stone-500 hover:text-stone-700'
                }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Leads
            </button>
            <button
              type="button"
              onClick={() => { setEntryMode('paste'); setManualMessage({ text: '', type: '' }); setDetectedEmails([]); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${entryMode === 'paste'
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
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${entryMode === 'manual'
                ? 'bg-white text-stone-900 shadow-sm border border-card-border'
                : 'text-stone-500 hover:text-stone-700'
                }`}
            >
              <AtSign className="w-3.5 h-3.5" />
              Manual
            </button>
          </div>

          {/* Render Mode A: File Leads Uploader (PDF or Image) */}
          {entryMode === 'upload' && (
            <form onSubmit={handleFileLeadsUpload} className="flex-1 flex flex-col justify-between space-y-4">
              <div className="border border-dashed border-card-border hover:border-primary/50 transition-colors rounded-xl p-6 text-center flex-1 flex flex-col items-center justify-center bg-black/20 relative group min-h-45">
                {!leadsFile && (
                  <input
                    type="file"
                    accept="application/pdf, image/*"
                    onChange={(e) => setLeadsFile(e.target.files?.[0] || null)}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    disabled={parsingLeads}
                  />
                )}
                <Upload className="w-9 h-9 text-muted group-hover:text-primary transition-colors mb-2" />
                {leadsFile ? (
                  <div className="relative z-10 flex flex-col items-center">
                    <p className="text-sm font-medium text-white">{leadsFile.name}</p>
                    <p className="text-xs text-muted mt-1">{(leadsFile.size / 1024).toFixed(1)} KB</p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setLeadsFile(null);
                        setUploadMessage({ text: '', type: '' });
                      }}
                      className="mt-3 px-3 py-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <X className="w-3 h-3" />
                      Remove File
                    </button>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-medium text-white">Drag &amp; drop PDF or Image here</p>
                    <p className="text-xs text-muted mt-1">Supports PDF format up to 10MB or standard images</p>
                  </div>
                )}
              </div>

              {uploadMessage.text && (
                <div className={`p-3 rounded-xl text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 
                  ${uploadMessage.type === 'success'
                    ? 'bg-success/10 text-success border border-success/20'
                    : uploadMessage.type === 'warning'
                      ? 'bg-amber-50 text-amber-600 border border-amber-200'
                      : 'bg-error/10 text-error border border-error/20'}`}>
                  <div className="flex items-start gap-2.5 flex-1">
                    {uploadMessage.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : uploadMessage.type === 'warning' ? (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span className="block leading-relaxed whitespace-normal">{uploadMessage.text}</span>
                  </div>
                  {uploadMessage.type === 'success' && (
                    <div className="shrink-0 pl-6 sm:pl-0 pt-1 sm:pt-0">
                      <Link
                        href="/contacts?status=extracted&latest=true"
                        onClick={() => {
                          localStorage.removeItem('jobreach_contacts_selected');
                          localStorage.setItem('jobreach_contacts_status', 'extracted');
                        }}
                        className="inline-flex items-center px-3 py-1.5 bg-success/15 hover:bg-success/25 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap"
                      >
                        Review Leads ↗
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {/* Inline Progress Bar for Upload */}
              {isProcessingBatch && (
                <div className="p-3.5 bg-primary/5 rounded-xl border border-primary/20 space-y-2 animate-fade-in shadow-2xs">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-primary flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                      Extracting and saving contacts...
                    </span>
                    <span className="font-bold text-stone-900 bg-white px-2 py-0.5 rounded-md border border-card-border shadow-2xs">
                      {batchProgress.total > 0 ? Math.round((batchProgress.current / batchProgress.total) * 100) : 0}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-stone-200/70 rounded-full overflow-hidden p-0.5 border border-stone-200/80 shadow-inner">
                    <div
                      className="h-full bg-gradient-to-r from-blue-600 via-indigo-600 to-primary rounded-full transition-all duration-300 relative overflow-hidden"
                      style={{ width: `${Math.max(3, batchProgress.total > 0 ? (batchProgress.current / batchProgress.total) * 100 : 0)}%` }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-progress-shimmer" />
                    </div>
                  </div>
                  <div className="flex justify-between text-[11px] text-stone-500 font-medium pt-0.5">
                    <span>Processed {batchProgress.current} of {batchProgress.total} leads</span>
                    <button
                      type="button"
                      onClick={handleStopBatch}
                      className="text-red-600 hover:text-red-700 font-bold hover:underline cursor-pointer"
                    >
                      Stop
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={parsingLeads || !leadsFile || isProcessingBatch}
                className={`w-full py-3 rounded-xl font-medium transition-all duration-200 text-sm flex items-center justify-center gap-2 border
                  ${parsingLeads || !leadsFile || isProcessingBatch
                    ? 'bg-[#f5f2e5] border-card-border text-stone-400 cursor-not-allowed'
                    : 'bg-primary border-primary text-white cursor-pointer hover:scale-[1.01]'
                  }`}
              >
                {parsingLeads ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Preparing Batch...
                  </>
                ) : isProcessingBatch ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing...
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

          {/* Render Mode B: Paste Job Text / Mode C: Manual Form */}
          {(entryMode === 'paste' || entryMode === 'manual') && (
            <form onSubmit={handleManualSubmit} className="flex-1 flex flex-col justify-between space-y-4">
              {entryMode === 'paste' ? (
                <div className="space-y-2 flex-1 flex flex-col min-h-0">
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wider">
                    Paste Job Opening / WhatsApp Recruiter Message
                  </label>
                  <textarea
                    value={pasteText}
                    onChange={(e) => {
                      const text = e.target.value;
                      setPasteText(text);
                      const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
                      const found = text.match(emailRegex) || [];
                      const seen = new Set<string>();
                      const unique: string[] = [];
                      for (const m of found) {
                        const trimmed = m.trim();
                        const lower = trimmed.toLowerCase();
                        if (!seen.has(lower)) {
                          seen.add(lower);
                          unique.push(trimmed);
                        }
                      }
                      setDetectedEmails(unique);
                    }}
                    placeholder="Paste job details, recruiter messages, or any text containing recruiter email addresses here..."
                    className="w-full flex-1 min-h-24 glass-input px-4 py-3 rounded-xl text-xs resize-none font-mono leading-relaxed"
                    required
                  />
                  {detectedEmails.length > 1 && (
                    <div className="flex items-center gap-2 pt-0.5 shrink-0">
                      <input
                        type="checkbox"
                        id="combineEmails"
                        checked={combineEmails}
                        onChange={(e) => setCombineEmails(e.target.checked)}
                        className="w-4 h-4 rounded border-stone-300 text-primary focus:ring-primary cursor-pointer"
                      />
                      <label htmlFor="combineEmails" className="text-xs text-stone-600 font-medium cursor-pointer">
                        Treat as a single job application (combines multiple emails into one contact)
                      </label>
                    </div>
                  )}
                  {detectedEmails.length > 0 && (
                    <div className="p-2 bg-stone-50 border border-stone-200 rounded-xl space-y-1 shrink-0">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-semibold text-stone-700">
                          📧 Detected emails ({detectedEmails.length}):
                        </p>
                        {detectedEmails.length > 6 && (
                          <span className="text-[10px] font-medium text-stone-500">
                            Scroll to view all
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto pr-1">
                        {detectedEmails.map(e => (
                          <span key={e} className="px-2 py-0.5 bg-white border border-stone-200 rounded-full text-[10px] font-mono text-stone-800 shadow-2xs">
                            {e}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 overflow-y-auto pr-1">
                  <div>
                    <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                      Recruiter Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={manualEmail}
                      onChange={(e) => setManualEmail(e.target.value.trim())}
                      placeholder="recruiter@company.com"
                      className="w-full glass-input px-3.5 py-2 rounded-xl text-xs"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">Name (Optional)</label>
                      <input
                        type="text"
                        value={manualName}
                        onChange={(e) => setManualName(e.target.value)}
                        placeholder="Recruiter Name"
                        className="w-full glass-input px-3.5 py-2 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">Company (Optional)</label>
                      <input
                        type="text"
                        value={manualCompany}
                        onChange={(e) => setManualCompany(e.target.value)}
                        placeholder="Company Name"
                        className="w-full glass-input px-3.5 py-2 rounded-xl text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                        Target Title (Optional)
                      </label>
                      <input
                        type="text"
                        value={manualRole}
                        onChange={(e) => setManualRole(e.target.value)}
                        placeholder="Hiring Manager, Tech Lead"
                        className="w-full glass-input px-3.5 py-2 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
                        Context / Notes (Optional)
                      </label>
                      <input
                        type="text"
                        value={manualJobDesc}
                        onChange={(e) => setManualJobDesc(e.target.value)}
                        placeholder="Role details, skills, location..."
                        className="w-full glass-input px-3.5 py-2 rounded-xl text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              {manualMessage.text && (
                <div className={`p-3 rounded-xl text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 
                  ${manualMessage.type === 'success'
                    ? 'bg-success/10 text-success border border-success/20'
                    : 'bg-error/10 text-error border border-error/20'}`}>
                  <div className="flex items-start gap-2.5 flex-1">
                    {manualMessage.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span className="block leading-relaxed whitespace-normal">{manualMessage.text}</span>
                  </div>
                  {manualMessage.type === 'success' && (
                    <div className="shrink-0 pl-6 sm:pl-0 pt-1 sm:pt-0">
                      <Link
                        href="/contacts?status=extracted&latest=true"
                        onClick={() => {
                          localStorage.removeItem('jobreach_contacts_selected');
                          localStorage.setItem('jobreach_contacts_status', 'extracted');
                        }}
                        className="inline-flex items-center px-3 py-1.5 bg-success/15 hover:bg-success/25 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap"
                      >
                        Review Leads ↗
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {/* Inline Progress Bar for Paste / Manual */}
              {isProcessingBatch && (
                <div className="p-3.5 bg-primary/5 rounded-xl border border-primary/20 space-y-2 animate-fade-in shadow-2xs">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-primary flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                      Parsing and saving contacts...
                    </span>
                    <span className="font-bold text-stone-900 bg-white px-2 py-0.5 rounded-md border border-card-border shadow-2xs">
                      {batchProgress.total > 0 ? Math.round((batchProgress.current / batchProgress.total) * 100) : 0}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-stone-200/70 rounded-full overflow-hidden p-0.5 border border-stone-200/80 shadow-inner">
                    <div
                      className="h-full bg-gradient-to-r from-blue-600 via-indigo-600 to-primary rounded-full transition-all duration-300 relative overflow-hidden"
                      style={{ width: `${Math.max(3, batchProgress.total > 0 ? (batchProgress.current / batchProgress.total) * 100 : 0)}%` }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-progress-shimmer" />
                    </div>
                  </div>
                  <div className="flex justify-between text-[11px] text-stone-500 font-medium pt-0.5">
                    <span>Processed {batchProgress.current} of {batchProgress.total} contacts</span>
                    <button
                      type="button"
                      onClick={handleStopBatch}
                      className="text-red-600 hover:text-red-700 font-bold hover:underline cursor-pointer"
                    >
                      Stop
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={manualLoading || (entryMode === 'paste' ? !pasteText.trim() : !manualEmail.trim()) || isProcessingBatch}
                className={`w-full py-3 rounded-xl font-medium transition-all duration-200 text-sm flex items-center justify-center gap-2 border ${manualLoading || (entryMode === 'paste' ? !pasteText.trim() : !manualEmail.trim()) || isProcessingBatch
                  ? 'bg-[#f5f2e5] border-card-border text-stone-400 cursor-not-allowed'
                  : 'bg-primary border-primary text-white cursor-pointer hover:scale-[1.01]'
                  }`}
              >
                {manualLoading ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Preparing Batch...</>
                ) : isProcessingBatch ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</>
                ) : (
                  <><Mail className="w-4 h-4" /> {entryMode === 'paste' ? 'Extract & Save Contacts' : 'Add Recruiter'}</>
                )}
              </button>
            </form>
          )}
        </div>

      {/* Column Right: Active Profile Summary */}
        <div className="glass-panel rounded-2xl p-6 flex flex-col justify-between space-y-4 min-h-127.5">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-700 shrink-0">
                <User className="w-4.5 h-4.5" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-stone-900 tracking-tight">Active Profile Summary</h2>
            </div>
            <p className="text-xs text-stone-500">
              These details serve as the default candidate identity and resume attachment for your automated cold email pitches.
            </p>
            <div className="space-y-3.5">
              <div className="flex justify-between items-center border-b border-card-border pb-2.5">
                <span className="text-xs text-muted font-bold uppercase tracking-wider">Candidate Name</span>
                <span className="text-sm font-semibold text-stone-900">{profile.name || 'Not Configured'}</span>
              </div>
              <div className="flex justify-between items-center border-b border-card-border pb-2.5">
                <span className="text-xs text-muted font-bold uppercase tracking-wider">Return Email</span>
                <span className="text-sm font-semibold text-stone-900">{profile.email || 'Not Configured'}</span>
              </div>
              <div className="flex justify-between items-center border-b border-card-border pb-2.5">
                <span className="text-xs text-muted font-bold uppercase tracking-wider">Resume Attachment</span>
                <span className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${profile.hasResume ? 'bg-success' : 'bg-error'}`} />
                  {profile.hasResume ? (profile.resumeName || 'resume.pdf') : 'Missing (Upload in settings)'}
                </span>
              </div>
              <div className="space-y-2">
                <span className="text-xs text-muted font-bold uppercase tracking-wider block">Biography Preview</span>
                <p className="text-sm text-stone-800 leading-relaxed bg-[#f5f2e5] p-3.5 rounded-xl border border-card-border italic min-h-36 max-h-80 overflow-y-auto whitespace-pre-wrap font-normal">
                  &ldquo;{profile.bio || 'Please configure your candidate hooks to personalize your cold outreach pitches.'}&rdquo;
                </p>
              </div>
            </div>
          </div>
          <div className="pt-2">
            <Link
              href="/settings"
              className="w-full py-2.5 bg-secondary hover:bg-[#f5f2e5] text-stone-800 font-bold rounded-xl text-xs transition-all border border-card-border flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
            >
              <Settings className="w-3.5 h-3.5" />
              Configure Profile &amp; Resume
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Action Navigation panel */}
      <div className="glass-panel rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h3 className="text-base font-semibold text-white">Next Steps</h3>
          <p className="text-xs text-muted mt-1">Proceed to review contacts, generate AI drafts, and configure Google Gmail settings.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center shrink-0">
          <Link
            href="/contacts"
            className="px-4 py-2.5 rounded-xl border border-card-border text-sm font-medium text-white hover:bg-white/5 transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            Manage Contacts ({stats.total})
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href={stats.extracted > 0 ? "/contacts?status=extracted&latest=true" : "/contacts?latest=true"}
            onClick={() => {
              localStorage.removeItem('jobreach_contacts_selected');
              if (stats.extracted > 0) {
                localStorage.setItem('jobreach_contacts_status', 'extracted');
              }
            }}
            className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/95 text-white text-sm font-medium transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            Review & Send Emails {stats.extracted > 0 && `(${stats.extracted} Extracted)`}
            <Mail className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
