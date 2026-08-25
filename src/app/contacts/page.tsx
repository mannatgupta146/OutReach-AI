'use client';

import { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  Trash2,
  Edit2,
  Search,
  Eye,
  EyeOff,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Filter
} from 'lucide-react';

interface Contact {
  _id: string;
  name?: string;
  email: string;
  company?: string;
  role?: string;
  rawContext?: string;
  status: 'extracted' | 'generating' | 'generated' | 'sending' | 'sent' | 'failed';
  error?: string;
  sentAt?: string;
  createdAt: string;
}

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('pending');
  const [sortField, setSortField] = useState<'company' | 'recruiter' | 'date'>('company');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [viewingContext, setViewingContext] = useState<string | null>(null);

  // Active editing contact
  const [currentContact, setCurrentContact] = useState<Partial<Contact>>({});

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    role: '',
  });

  const [message, setMessage] = useState({ text: '', type: '' });
  const [modalLoading, setModalLoading] = useState(false);

  // Fetch contacts
  const fetchContacts = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/contacts');
      if (res.ok) {
        const data = await res.json();
        setContacts(data.contacts || []);
      }
    } catch (err) {
      console.error('Failed to load contacts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  // Handle manual lead creation
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalLoading(true);
    setMessage({ text: '', type: '' });

    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (res.ok) {
        setContacts([data.contact, ...contacts]);
        setShowAddModal(false);
        setFormData({ name: '', email: '', company: '', role: '' });
      } else {
        setMessage({ text: data.error || 'Failed to add contact', type: 'error' });
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Error occurred', type: 'error' });
    } finally {
      setModalLoading(false);
    }
  };

  // Open Edit Modal
  const openEdit = (contact: Contact) => {
    setCurrentContact(contact);
    setFormData({
      name: contact.name || '',
      email: contact.email,
      company: contact.company || '',
      role: contact.role || '',
    });
    setShowEditModal(true);
    setMessage({ text: '', type: '' });
  };

  // Handle contact update
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalLoading(true);
    setMessage({ text: '', type: '' });

    try {
      const res = await fetch('/api/contacts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: currentContact._id,
          ...formData
        })
      });
      const data = await res.json();
      if (res.ok) {
        setContacts(contacts.map(c => c._id === currentContact._id ? data.contact : c));
        setShowEditModal(false);
      } else {
        setMessage({ text: data.error || 'Failed to update contact', type: 'error' });
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Error occurred', type: 'error' });
    } finally {
      setModalLoading(false);
    }
  };

  // Delete contact
  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this contact?')) return;

    try {
      const res = await fetch(`/api/contacts?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        setContacts(contacts.filter(c => c._id !== id));
      }
    } catch (err) {
      console.error('Failed to delete contact:', err);
    }
  };

  // Clear all database contacts
  const handleClearAll = async () => {
    if (!confirm('WARNING: Are you absolutely sure you want to DELETE ALL contacts from the database? This cannot be undone.')) return;

    try {
      const res = await fetch('/api/contacts?all=true', { method: 'DELETE' });
      if (res.ok) {
        setContacts([]);
      }
    } catch (err) {
      console.error('Failed to clear contacts:', err);
    }
  };

  // Status badges mapping helper
  const getStatusBadge = (status: string) => {
    const classes = {
      extracted: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
      generating: 'bg-purple-500/10 text-purple-400 border-purple-500/20 animate-pulse',
      generated: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
      sending: 'bg-violet-500/10 text-violet-400 border-violet-500/20 animate-pulse',
      sent: 'bg-success/10 text-success border-success/20',
      failed: 'bg-error/10 text-error border-error/20'
    };

    return (
      <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${classes[status as keyof typeof classes] || 'bg-white/5 border-white/10 text-muted'}`}>
        {status}
      </span>
    );
  };

  // Filter and search logic
  const filteredContacts = contacts.filter(contact => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      contact.email.toLowerCase().includes(query) ||
      (contact.company || '').toLowerCase().includes(query) ||
      (contact.role || '').toLowerCase().includes(query) ||
      (contact.name || '').toLowerCase().includes(query);

    const matchesStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'pending'
          ? contact.status !== 'sent'
          : contact.status === statusFilter;

    return matchesSearch && matchesStatus;
  }).sort((a, b) => {
    if (sortField === 'company') {
      const compA = (a.company || '').toLowerCase();
      const compB = (b.company || '').toLowerCase();
      return sortDir === 'asc' ? compA.localeCompare(compB) : compB.localeCompare(compA);
    } else if (sortField === 'recruiter') {
      const recA = (a.name || '').toLowerCase();
      const recB = (b.name || '').toLowerCase();
      return sortDir === 'asc' ? recA.localeCompare(recB) : recB.localeCompare(recA);
    } else {
      const dateA = new Date(a.createdAt).getTime();
      const dateB = new Date(b.createdAt).getTime();
      return sortDir === 'asc' ? dateA - dateB : dateB - dateA;
    }
  });

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">
            Contacts & Leads
          </h1>
          <p className="text-sm text-muted mt-2">
            View, search, and manage recruiter email addresses extracted from your PDF leads.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {contacts.length > 0 && (
            <button
              onClick={handleClearAll}
              className="px-4 py-2.5 rounded-xl border border-error/30 text-error hover:bg-error/5 text-sm font-medium transition-colors cursor-pointer"
            >
              Clear All
            </button>
          )}
          <button
            onClick={() => {
              setFormData({ name: '', email: '', company: '', role: '' });
              setShowAddModal(true);
              setMessage({ text: '', type: '' });
            }}
            className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/95 text-white text-sm font-medium transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Contact
          </button>
        </div>
      </div>

      {/* Toolbar (Search & Filter) */}
      <div className="glass-panel rounded-2xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
        {/* Search bar */}
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search email, company, role or name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full glass-input pl-11 pr-4 py-2.5 rounded-xl text-sm"
          />
        </div>

        {/* Filter buttons */}
        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 no-scrollbar">
          <Filter className="w-4 h-4 text-muted shrink-0" />
          {['pending', 'all', 'generated', 'sending', 'sent', 'failed'].map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap
                ${statusFilter === status
                  ? 'bg-primary/20 text-primary border border-primary/30'
                  : 'text-muted border border-transparent hover:text-white hover:bg-white/5'
                }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Contacts Table Panel */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center p-20 space-y-4">
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
            <p className="text-sm text-muted">Retrieving contacts from database...</p>
          </div>
        ) : filteredContacts.length === 0 ? (
          <div className="text-center p-20">
            <Users className="w-12 h-12 text-muted mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium text-white">No contacts found</h3>
            <p className="text-sm text-muted mt-1 max-w-sm mx-auto">
              {searchQuery || statusFilter !== 'all'
                ? 'Try adjusting your search query or status filter criteria.'
                : 'Upload a leads list PDF in the Dashboard to automatically populate contacts.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-card-border bg-black/20 text-xs font-semibold text-muted uppercase tracking-wider">
                  <th
                    className="p-4 pl-6 cursor-pointer hover:text-white transition-colors select-none"
                    onClick={() => { if (sortField === 'company') setSortDir(d => d === 'asc' ? 'desc' : 'asc'); else { setSortField('company'); setSortDir('asc'); } }}
                  >
                    Company {sortField === 'company' ? (sortDir === 'asc' ? '↑' : '↓') : <span className="opacity-30">↕</span>}
                  </th>
                  <th
                    className="p-4 cursor-pointer hover:text-white transition-colors select-none"
                    onClick={() => { if (sortField === 'recruiter') setSortDir(d => d === 'asc' ? 'desc' : 'asc'); else { setSortField('recruiter'); setSortDir('asc'); } }}
                  >
                    Recruiter {sortField === 'recruiter' ? (sortDir === 'asc' ? '↑' : '↓') : <span className="opacity-30">↕</span>}
                  </th>
                  <th className="p-4">Role</th>
                  <th className="p-4">Email</th>
                  <th
                    className="p-4 cursor-pointer hover:text-white transition-colors select-none"
                    onClick={() => { if (sortField === 'date') setSortDir(d => d === 'asc' ? 'desc' : 'asc'); else { setSortField('date'); setSortDir('desc'); } }}
                  >
                    Status {sortField === 'date' ? (sortDir === 'asc' ? '↑' : '↓') : <span className="opacity-30">↕</span>}
                  </th>
                  <th className="p-4 text-right pr-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border/50 text-sm">
                {filteredContacts.map((contact) => (
                  <tr key={contact._id} className="hover:bg-white/5 transition-colors">
                    {/* Company */}
                    <td className="p-4 pl-6 font-semibold text-white wrap-break-word whitespace-normal max-w-50">
                      {contact.company || 'Not Extracted'}
                    </td>

                    {/* Recruiter */}
                    <td className="p-4 text-slate-300 wrap-break-word whitespace-normal max-w-37.5">
                      {contact.name || 'Hiring Manager'}
                    </td>

                    {/* Role */}
                    <td className="p-4">
                      <p className="text-white font-medium wrap-break-word whitespace-normal max-w-40">
                        {contact.role || 'Not Inferred'}
                      </p>
                    </td>

                    {/* Email */}
                    <td className="p-4 font-mono text-xs text-muted break-all">
                      {contact.email}
                    </td>

                    {/* Status Badge */}
                    <td className="p-4">
                      {getStatusBadge(contact.status)}
                      {contact.status === 'sent' && contact.sentAt && (
                        <p className="text-[10px] text-slate-400 mt-1 font-mono whitespace-nowrap select-none">
                          {new Date(contact.sentAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} • {new Date(contact.sentAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                        </p>
                      )}
                      {contact.status === 'failed' && contact.error && (
                        <p className="text-[10px] text-error mt-1 truncate max-w-37.5" title={contact.error}>
                          {contact.error}
                        </p>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="p-4 text-right pr-6 space-x-2 whitespace-nowrap">
                      {contact.rawContext && (
                        <button
                          onClick={() => setViewingContext(contact.rawContext || null)}
                          title="View Extracted Context"
                          className="p-1.5 rounded-lg border border-card-border hover:bg-white/5 text-muted hover:text-white transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => openEdit(contact)}
                        title="Edit Lead"
                        className="p-1.5 rounded-lg border border-card-border hover:bg-white/5 text-muted hover:text-primary transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(contact._id)}
                        title="Delete Lead"
                        className="p-1.5 rounded-lg border border-error/20 hover:bg-error/5 text-muted hover:text-error transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: VIEW PDF CONTEXT */}
      {viewingContext && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-xl rounded-2xl overflow-hidden animate-scale-in">
            <div className="p-6 border-b border-card-border flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Extracted PDF Context</h3>
              <button
                onClick={() => setViewingContext(null)}
                className="p-1 rounded-lg hover:bg-white/5 text-muted hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-muted">
                Here is the snippet of text extracted surrounding the email address. The AI uses this context to write personalized drafts.
              </p>
              <div className="bg-black/30 border border-card-border p-4 rounded-xl text-sm leading-relaxed text-slate-300 font-serif max-h-60 overflow-y-auto">
                {viewingContext}
              </div>
            </div>
            <div className="p-6 border-t border-card-border text-right">
              <button
                onClick={() => setViewingContext(null)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT LEAD */}
      {(showAddModal || showEditModal) && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md rounded-2xl overflow-hidden animate-scale-in">
            <div className="p-6 border-b border-card-border flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {showAddModal ? 'Add Recruiter Lead' : 'Edit Recruiter Details'}
              </h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setShowEditModal(false);
                }}
                className="p-1 rounded-lg hover:bg-white/5 text-muted hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={showAddModal ? handleAddSubmit : handleEditSubmit}>
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="recruiter@company.com"
                    className="w-full glass-input px-4 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">
                    Company Name
                  </label>
                  <input
                    type="text"
                    value={formData.company}
                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    placeholder="e.g. Acme Corp"
                    className="w-full glass-input px-4 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">
                    Recruiter Name
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Sarah Jenkins"
                    className="w-full glass-input px-4 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">
                    Recruiter's Job Title
                  </label>
                  <input
                    type="text"
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    placeholder="e.g. Software Engineer"
                    className="w-full glass-input px-4 py-2.5 rounded-xl text-sm"
                  />
                </div>

                {message.text && (
                  <div className={`p-3 rounded-lg text-sm flex items-start gap-2 
                    ${message.type === 'success'
                      ? 'bg-success/10 text-success border border-success/20'
                      : 'bg-error/10 text-error border border-error/20'}`}>
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{message.text}</span>
                  </div>
                )}
              </div>

              <div className="p-6 border-t border-card-border flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setShowEditModal(false);
                  }}
                  className="px-4 py-2 rounded-xl border border-card-border hover:bg-white/5 text-muted hover:text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/95 text-white text-sm font-medium transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {modalLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {showAddModal ? 'Create Lead' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
