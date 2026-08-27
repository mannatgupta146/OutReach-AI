'use client';

import { useState, useEffect, useRef } from 'react';
import { 
  Mail, 
  Send, 
  Sparkles, 
  Loader2, 
  AlertCircle, 
  CheckCircle2, 
  ChevronRight, 
  Save, 
  RotateCw,
  FileText,
  Clock,
  Play,
  Square,
  Search
} from 'lucide-react';
import { useBulkAction } from '@/context/BulkActionContext';

interface Contact {
  _id: string;
  name?: string;
  email: string;
  company?: string;
  role?: string;
  rawContext?: string;
  status: 'extracted' | 'generating' | 'generated' | 'sending' | 'sent' | 'failed';
  subject?: string;
  body?: string;
  sentAt?: string;
  error?: string;
  createdAt?: string;
}

export default function EmailGeneratorPage() {
  const { bulkStatus, bulkGenerateEmails, bulkSendEmails, stopBulkAction } = useBulkAction();

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [sortBy, setSortBy] = useState<'name' | 'date'>('name');
  
  // Single contact action loading states
  const [generatingSingle, setGeneratingSingle] = useState(false);
  const [sendingSingle, setSendingSingle] = useState(false);
  const [savingSingle, setSavingSingle] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('pending');

  // Edit fields state
  const [emailFields, setEmailFields] = useState({
    subject: '',
    body: ''
  });

  // Batch Sending Limits & Delay
  const [batchSize, setBatchSize] = useState<number>(10);
  const [sendDelay, setSendDelay] = useState<number>(5);

  const [feedbackMsg, setFeedbackMsg] = useState({ text: '', type: '' });
  const [resumeName, setResumeName] = useState<string>('');

  // Fetch data
  const fetchData = async (selectId?: string) => {
    try {
      if (!selectId) setLoadingList(true);
      const res = await fetch('/api/contacts');
      if (res.ok) {
        const data = await res.json();
        const list: Contact[] = data.contacts || [];
        setContacts(list);
        
        // Auto-select updated contact if selectId is passed
        if (list.length > 0 && selectId) {
          const updated = list.find(c => c._id === selectId);
          if (updated) {
            setSelectedContact(updated);
            setEmailFields({
              subject: updated.subject || '',
              body: updated.body || ''
            });
          }
        }
      }

      // Fetch resume info to display attachment banner
      const settingsRes = await fetch('/api/settings');
      if (settingsRes.ok) {
        const settingsData = await settingsRes.json();
        if (settingsData.hasResume) {
          setResumeName(settingsData.resumeName || 'resume.pdf');
        }
      }
    } catch (err) {
      console.error('Failed to load contacts:', err);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Handle contact selection change
  const selectContactItem = (contact: Contact) => {
    if (bulkStatus.inProgress) return;
    setSelectedContact(contact);
    setEmailFields({
      subject: contact.subject || '',
      body: contact.body || ''
    });
    setFeedbackMsg({ text: '', type: '' });
  };

  // Generate Email for Selected Contact
  const generateEmailForSelected = async () => {
    if (!selectedContact) return;
    setGeneratingSingle(true);
    setFeedbackMsg({ text: '', type: '' });

    try {
      const res = await fetch('/api/generate-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactId: selectedContact._id })
      });

      const data = await res.json();
      if (res.ok) {
        setFeedbackMsg({ text: 'AI email draft generated successfully!', type: 'success' });
        // Refresh local list and update active contact
        await fetchData(selectedContact._id);
      } else {
        setFeedbackMsg({ text: data.error || 'Failed to generate email', type: 'error' });
      }
    } catch (err: any) {
      setFeedbackMsg({ text: err.message || 'Error occurred during generation', type: 'error' });
    } finally {
      setGeneratingSingle(false);
    }
  };

  // Save Manual Changes to Selected Draft
  const saveSelectedDraft = async () => {
    if (!selectedContact) return;
    setSavingSingle(true);
    setFeedbackMsg({ text: '', type: '' });

    try {
      const res = await fetch('/api/contacts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedContact._id,
          subject: emailFields.subject,
          body: emailFields.body,
          status: selectedContact.status === 'extracted' ? 'generated' : selectedContact.status
        })
      });

      if (res.ok) {
        setFeedbackMsg({ text: 'Draft modifications saved successfully!', type: 'success' });
        // Refresh list
        await fetchData(selectedContact._id);
      } else {
        const data = await res.json();
        setFeedbackMsg({ text: data.error || 'Failed to save edits', type: 'error' });
      }
    } catch (err: any) {
      setFeedbackMsg({ text: err.message || 'Error saving changes', type: 'error' });
    } finally {
      setSavingSingle(false);
    }
  };

  // Send Email for Selected Contact
  const sendSelectedEmail = async () => {
    if (!selectedContact) return;

    if (selectedContact.status === 'sent') {
      const ok = confirm(
        `⚠️ Already Sent!\n\n${selectedContact.email} has already received this email.\n\nDo you want to send it again?`
      );
      if (!ok) return;
    }

    setSendingSingle(true);
    setFeedbackMsg({ text: '', type: '' });

    try {
      const res = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactId: selectedContact._id })
      });

      const data = await res.json();
      if (res.ok) {
        setFeedbackMsg({ text: 'Email dispatched successfully!', type: 'success' });
        await fetchData(selectedContact._id);
      } else {
        setFeedbackMsg({ text: data.error || 'Failed to send email', type: 'error' });
      }
    } catch (err: any) {
      setFeedbackMsg({ text: err.message || 'Error sending email', type: 'error' });
    } finally {
      setSendingSingle(false);
    }
  };

  // BULK OPERATION: Generate for All Extracted Contacts
  const handleBulkGenerate = async () => {
    const extractedList = contacts.filter(c => c.status === 'extracted' || c.status === 'failed');
    if (extractedList.length === 0) {
      alert('No extracted or failed leads found to generate drafts for.');
      return;
    }

    if (!confirm(`Are you sure you want to generate personalized AI drafts for all ${extractedList.length} leads?`)) return;

    await bulkGenerateEmails(extractedList, () => {
      fetchData(selectedContact?._id);
      alert('Bulk AI email generation completed!');
    });
  };

  // BULK OPERATION: Send Generated Drafts in Batches
  const handleBulkSend = async () => {
    const drafts = contacts.filter(c => c.status === 'generated');
    if (drafts.length === 0) {
      alert('No generated drafts ready to send.');
      return;
    }

    if (!resumeName) {
      alert('WARNING: You have not uploaded a resume PDF in settings. Please upload one on the dashboard before sending cold emails.');
      return;
    }

    const draftsToSend = drafts.slice(0, batchSize);

    if (!confirm(`Are you sure you want to SEND a batch of ${draftsToSend.length} personalized emails? They will be sent with your resume attached, with a ${sendDelay}-second delay between each.`)) return;

    await bulkSendEmails(draftsToSend, sendDelay, () => {
      fetchData(selectedContact?._id);
      alert(`Batch of ${draftsToSend.length} emails dispatched!`);
    });
  };

  // Status color helper
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'sent':       return 'bg-green-500';
      case 'failed':     return 'bg-red-500';
      case 'sending':    return 'bg-yellow-400 animate-pulse';
      case 'generating': return 'bg-yellow-400 animate-pulse';
      case 'generated':  return 'bg-blue-500';
      default:           return 'bg-stone-400';
    }
  };

  // Filter and sort contacts list
  const filteredContacts = contacts
    .filter(c => {
      const matchesSearch = 
        c.name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
        c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.company?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.status.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = 
        statusFilter === 'all' 
          ? true 
          : statusFilter === 'pending' 
            ? c.status !== 'sent' 
            : c.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'name') {
        const nameA = (a.company || a.name || a.email).toLowerCase();
        const nameB = (b.company || b.name || b.email).toLowerCase();
        return nameA.localeCompare(nameB);
      } else {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA; // Newest first
      }
    });

  // Sync selected contact with filtered list on search, filter, or contact list updates
  useEffect(() => {
    if (loadingList) return;
    
    const matchesSelected = filteredContacts.some(c => c._id === selectedContact?._id);
    if (!matchesSelected) {
      if (filteredContacts.length > 0) {
        setSelectedContact(filteredContacts[0]);
        setEmailFields({
          subject: filteredContacts[0].subject || '',
          body: filteredContacts[0].body || ''
        });
      } else {
        setSelectedContact(null);
        setEmailFields({ subject: '', body: '' });
      }
    }
  }, [statusFilter, searchQuery, contacts, loadingList, selectedContact?._id]);

  return (
    <div className="space-y-6 animate-fade-in h-[calc(100vh-80px)] flex flex-col">
      {/* Header and Bulk Control Panel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">
            AI Email Generator
          </h1>
          <p className="text-sm text-muted mt-2">
            Review personalized email pitches, refine drafts, and send them sequentially.
          </p>
        </div>

        <div className="flex flex-row flex-nowrap items-center gap-3 shrink-0">
          {/* Batch controls */}
          <div className="flex items-center gap-3 bg-white border border-card-border px-4 py-2 rounded-xl shadow-xs shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs text-stone-500 font-semibold uppercase tracking-wider">Batch:</span>
              <select
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value))}
                disabled={bulkStatus.inProgress}
                className="bg-[#f5f2e5] hover:bg-[#eae7d9] border border-card-border/80 rounded-lg text-xs font-semibold px-2.5 py-1 text-stone-900 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer transition-all"
              >
                <option value={5}>5 leads</option>
                <option value={10}>10 leads</option>
                <option value={20}>20 leads</option>
                <option value={999}>Send All</option>
              </select>
            </div>
            
            <div className="w-px h-4 bg-card-border" />
            
            <div className="flex items-center gap-2">
              <span className="text-xs text-stone-500 font-semibold uppercase tracking-wider">Delay:</span>
              <select
                value={sendDelay}
                onChange={(e) => setSendDelay(Number(e.target.value))}
                disabled={bulkStatus.inProgress}
                className="bg-[#f5f2e5] hover:bg-[#eae7d9] border border-card-border/80 rounded-lg text-xs font-semibold px-2.5 py-1 text-stone-900 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer transition-all"
              >
                <option value={2}>2s</option>
                <option value={5}>5s</option>
                <option value={10}>10s</option>
                <option value={15}>15s</option>
                <option value={30}>30s</option>
              </select>
            </div>
          </div>

          {bulkStatus.inProgress ? (
            <button
              onClick={stopBulkAction}
              className="px-5 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-all shadow-xs flex items-center gap-2 cursor-pointer hover:scale-[1.01]"
            >
              <Square className="w-4 h-4 fill-white" />
              Stop Processing
            </button>
          ) : (
            <>
              <button
                onClick={handleBulkGenerate}
                disabled={contacts.length === 0}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 border border-card-border text-stone-700 text-sm font-semibold transition-all shadow-xs cursor-pointer flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed hover:scale-[1.01]"
              >
                <Sparkles className="w-4 h-4 text-purple-600" />
                Generate All Drafts
              </button>
              <button
                onClick={handleBulkSend}
                disabled={contacts.filter(c => c.status === 'generated').length === 0}
                className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/95 text-white text-sm font-semibold transition-all shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:scale-[1.01]"
              >
                <Play className="w-4 h-4 text-white" />
                Send Batch
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bulk Progress Indicator Banner */}
      {bulkStatus.inProgress && (
        <div className="bg-primary/10 border border-primary/20 p-4 rounded-2xl flex flex-col gap-2 shrink-0 animate-pulse">
          <div className="flex justify-between text-xs text-primary font-semibold uppercase tracking-wider">
            <span>{bulkStatus.message}</span>
            <span>{Math.round((bulkStatus.currentIdx / bulkStatus.total) * 100)}%</span>
          </div>
          <div className="w-full h-1.5 bg-black/40 rounded-full overflow-hidden">
            <div 
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${(bulkStatus.currentIdx / bulkStatus.total) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Workspace Panel */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-6">
        
        {/* Left: Contacts List Sidebar */}
        <div className="w-full md:w-80 bg-card/25 border border-card-border rounded-2xl flex flex-col min-h-0">
          <div className="p-4 border-b border-card-border space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-muted uppercase tracking-wider">
                Recruiter List ({contacts.length})
              </h3>
              <button
                onClick={() => setSortBy(s => s === 'name' ? 'date' : 'name')}
                className="text-[10px] font-bold text-primary hover:text-primary/80 transition-colors cursor-pointer select-none bg-primary/10 px-2 py-0.5 border border-primary/20 rounded-md"
              >
                Sort: {sortBy === 'name' ? 'A-Z' : 'Newest'}
              </button>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
              <input
                type="text"
                placeholder="Search leads..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-[#f5f2e5] hover:bg-[#eae7d9] border border-card-border/80 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-primary transition-all placeholder:text-stone-500"
              />
            </div>
            
            {/* Status filter chips */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {['pending', 'all', 'generated', 'sending', 'sent', 'failed'].map((status) => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap border
                    ${statusFilter === status
                      ? 'bg-primary/20 text-primary border-primary/30'
                      : 'text-stone-500 border-transparent hover:text-white hover:bg-white/5'
                    }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {loadingList ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 space-y-3">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <span className="text-xs text-muted">Loading leads...</span>
            </div>
          ) : contacts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-muted">
              <Mail className="w-8 h-8 opacity-40 mb-2" />
              <span className="text-xs">No recruiters in database.</span>
            </div>
          ) : filteredContacts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-muted">
              <Mail className="w-8 h-8 opacity-40 mb-2" />
              <span className="text-xs">No matching leads found.</span>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {filteredContacts.map((c) => (
                <button
                  key={c._id}
                  onClick={() => selectContactItem(c)}
                  disabled={bulkStatus.inProgress}
                  className={`w-full text-left p-3 rounded-xl transition-all duration-150 flex items-start justify-between gap-3 border cursor-pointer
                    ${selectedContact?._id === c._id
                      ? 'bg-primary/10 border-primary/20 text-white'
                      : 'border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-xs truncate">
                      {c.name || c.company || c.role || (c.status === 'extracted' ? 'Pending AI Draft' : c.status === 'failed' ? 'Generation Failed' : 'New Lead')}
                    </p>
                    <p className="text-[11px] text-muted truncate mt-0.5 font-mono">
                      {c.email}
                    </p>
                  </div>
                  
                  {/* Status indicator dot */}
                  <span 
                    className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${getStatusColor(c.status)}`}
                    title={`Status: ${c.status}`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Selected Contact Draft Editor */}
        <div className="flex-1 bg-card/25 border border-card-border rounded-2xl flex flex-col min-h-0 overflow-hidden">
          {selectedContact ? (
            <div className="flex-1 flex flex-col min-h-0">
              
              {/* Editor Header Info */}
              <div className="p-4 border-b border-card-border flex flex-col sm:flex-row justify-between sm:items-center gap-4 shrink-0 bg-black/10">
                <div>
                  <h3 className="text-base font-bold text-white">
                    {selectedContact.company || 'Leads Context'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5 text-xs text-muted">
                    <span className="font-mono">{selectedContact.email}</span>
                    {selectedContact.name && (
                      <>
                        <span>•</span>
                        <span>Recruiter: {selectedContact.name}</span>
                      </>
                    )}
                    {selectedContact.role && (
                      <>
                        <span>•</span>
                        <span>Role: {selectedContact.role}</span>
                      </>
                    )}
                    {resumeName && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <FileText className="w-3 h-3" /> Resume Attached
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-400">Status:</span>
                  <span className="text-xs font-semibold capitalize text-white bg-white/5 px-2.5 py-1 rounded-lg border border-card-border">
                    {selectedContact.status}
                  </span>
                </div>
              </div>

              {/* Editor Main Form / Content */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 flex flex-col justify-between">
                
                {selectedContact.status === 'extracted' && !generatingSingle ? (
                  /* State A: Email not yet generated */
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-4">
                    <Sparkles className="w-12 h-12 text-purple-400 animate-pulse" />
                    <h3 className="text-base font-semibold text-white">Personalize this cold email</h3>
                    <p className="text-xs text-muted max-w-sm">
                      We have extracted the lead email. Click below to trigger OpenAI or Gemini to construct a tailored cold pitch based on your candidate bio.
                    </p>
                    <button
                      onClick={generateEmailForSelected}
                      className="px-6 py-2.5 bg-secondary hover:bg-secondary/95 text-white font-medium text-xs rounded-xl transition-all flex items-center gap-2 cursor-pointer hover:scale-[1.01]"
                    >
                      <Sparkles className="w-4.5 h-4.5" />
                      Generate AI Email
                    </button>
                  </div>
                ) : generatingSingle ? (
                  /* State B: Email is currently generating */
                  <div className="flex-1 flex flex-col items-center justify-center p-6 space-y-3">
                    <Loader2 className="w-10 h-10 animate-spin text-secondary" />
                    <h3 className="text-sm font-medium text-white">Drafting personalized pitch...</h3>
                    <p className="text-xs text-muted">Evaluating recruiter context and bio requirements...</p>
                  </div>
                ) : (
                  /* State C: Email is generated, sent or failed */
                  <div className="space-y-3 flex-1 flex flex-col min-h-0">
                    
                    {/* Subject line input */}
                    <div>
                      <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                        Email Subject
                      </label>
                      <input
                        type="text"
                        value={emailFields.subject}
                        onChange={(e) => setEmailFields({ ...emailFields, subject: e.target.value })}
                        className="w-full glass-input px-4 py-2 rounded-xl text-sm"
                        placeholder="Subject Line"
                      />
                    </div>

                    {/* Email body editor */}
                    <div className="flex-1 flex flex-col min-h-0">
                      <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5 shrink-0">
                        Email Body
                      </label>
                      <textarea
                        value={emailFields.body}
                        onChange={(e) => setEmailFields({ ...emailFields, body: e.target.value })}
                        className="flex-1 w-full glass-input p-4 rounded-xl text-sm font-mono leading-relaxed resize-none overflow-y-auto min-h-55"
                        placeholder="Write or edit the email content here..."
                      />
                    </div>
                  </div>
                )}

                {/* Status-specific warning banners (Failed details, Sent at timestamp) */}
                <div className="mt-4 shrink-0 space-y-2">
                  {selectedContact.status === 'sent' && selectedContact.sentAt && (
                    <div className="p-3 bg-success/10 text-success border border-success/20 rounded-xl flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Sent on {new Date(selectedContact.sentAt).toLocaleString('en-US', {
                          day: '2-digit', month: '2-digit', year: 'numeric',
                          hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true
                        })}</span>

                      </div>
                      {feedbackMsg.text && feedbackMsg.type === 'success' && (
                        <span className="font-semibold text-[11px] bg-success/20 px-2 py-0.5 rounded-md">
                          {feedbackMsg.text}
                        </span>
                      )}
                    </div>
                  )}

                  {selectedContact.status === 'failed' && selectedContact.error && (
                    <div className="p-3 bg-error/10 text-error border border-error/20 rounded-xl flex items-start gap-2 text-xs">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">Delivery failed</p>
                        <p className="mt-0.5 truncate text-[11px] font-mono leading-relaxed">{selectedContact.error}</p>
                      </div>
                    </div>
                  )}

                  {feedbackMsg.text && !(selectedContact.status === 'sent' && feedbackMsg.type === 'success') && (
                    <div className={`p-3 rounded-xl text-xs flex items-start gap-2
                      ${feedbackMsg.type === 'success' 
                        ? 'bg-success/10 text-success border border-success/20' 
                        : 'bg-error/10 text-error border border-error/20'}`}>
                      {feedbackMsg.type === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0" />
                      )}
                      <span>{feedbackMsg.text}</span>
                    </div>
                  )}
                </div>

              </div>

              {/* Editor Footer Action Buttons */}
              {selectedContact.status !== 'extracted' && !generatingSingle && (
                <div className="p-4 border-t border-card-border bg-black/20 flex flex-wrap items-center justify-between gap-4 shrink-0">
                  <div className="flex gap-2">
                    <button
                      onClick={saveSelectedDraft}
                      disabled={savingSingle || bulkStatus.inProgress}
                      className="px-4 py-2 border border-card-border hover:bg-white/5 text-white rounded-xl text-xs font-medium transition-colors cursor-pointer flex items-center gap-2 disabled:opacity-50"
                    >
                      {savingSingle ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      Save Changes
                    </button>
                    <button
                      onClick={generateEmailForSelected}
                      disabled={generatingSingle || bulkStatus.inProgress}
                      className="px-4 py-2 bg-violet-50 hover:bg-violet-100 border border-violet-300 text-violet-700 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50 hover:scale-[1.01]"
                    >
                      {generatingSingle ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-600" />
                      ) : (
                        <RotateCw className="w-3.5 h-3.5 text-violet-600" />
                      )}
                      {generatingSingle ? 'Generating...' : 'AI Regenerate'}
                    </button>
                  </div>

                  <div>
                    <button
                      onClick={sendSelectedEmail}
                      disabled={sendingSingle || bulkStatus.inProgress}
                      className="px-5 py-2 bg-primary hover:bg-primary/95 text-white rounded-xl text-xs font-medium transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 hover:scale-[1.01]"
                    >
                      {sendingSingle ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          Send Email Now
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted">
              <Mail className="w-12 h-12 opacity-35 mb-4" />
              <h3 className="text-base font-semibold text-white">Select a contact</h3>
              <p className="text-xs text-muted max-w-sm mt-1">
                Pick a recruiter contact from the sidebar list to inspect their generated cold email or trigger the AI email composer.
              </p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
