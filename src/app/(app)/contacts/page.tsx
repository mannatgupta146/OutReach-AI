'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { isHRRole, sanitizeTargetRole } from '@/lib/roleUtils';
import { useSearchParams } from 'next/navigation';
import HighlightedTextarea from '@/components/HighlightedTextarea';
import {
  Users,
  Plus,
  Trash2,
  Edit2,
  Search,
  Eye,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Filter,
  Mail,
  Send,
  Sparkles,
  Save,
  RotateCw,
  FileText,
  Clock,
  Play,
  Briefcase,
  CheckSquare,
  Square,
  Check,
  List,
  Layers,
  Download
} from 'lucide-react';
import { useBulkAction } from '@/context/BulkActionContext';
import { useAppStore } from '@/store/appStore';
import AISelector from '@/components/AISelector';
import CustomSelect from '@/components/CustomSelect';
import ConfirmModal, { ModalIntent } from '@/components/ConfirmModal';
import { gsap } from 'gsap';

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
  sendAttempts?: number;
  createdAt: string;
  updatedAt: string;
  openedAt?: string;
  bouncedAt?: string;
  repliedAt?: string;
}

function ContactsWorkspaceContent() {
  const { bulkStatus, bulkGenerateEmails, bulkSendEmails, stopBulkAction } = useBulkAction();
  const { contacts: storeContacts, contactsLoaded, profile: storeProfile, loadContacts, loadProfile, setContacts: setStoreContacts, primaryAI, setPrimaryAI } = useAppStore();

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Ref states for GSAP
  const leftPanelRef = useRef<HTMLDivElement>(null);
  const rightPanelRef = useRef<HTMLDivElement>(null);
  const composerContentRef = useRef<HTMLDivElement>(null);
  const isComposerOpenRef = useRef(false);

  // Shared Data States
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(!contactsLoaded);
  const [resumeName, setResumeName] = useState<string>('');

  // Custom Modal State
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    intent: ModalIntent;
    title: string;
    message: string;
    confirmText?: string;
    onConfirm: () => void;
  }>({ isOpen: false, intent: 'primary', title: '', message: '', onConfirm: () => { } });

  const showConfirm = (intent: ModalIntent, title: string, message: string, confirmText: string, onConfirm: () => void) => {
    setModalState({ isOpen: true, intent, title, message, confirmText, onConfirm });
  };

  const showAlert = (title: string, message: string, type: ModalIntent = 'alert') => {
    setModalState({ isOpen: true, intent: type, title, message, confirmText: 'Okay', onConfirm: () => { } });
  };

  const closeModal = () => setModalState(prev => ({ ...prev, isOpen: false }));

  // Table Search, Filter, Sort States
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortField, setSortField] = useState<'company' | 'recruiter' | 'date'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Advanced Filters State
  const [isAdvancedFiltersOpen, setIsAdvancedFiltersOpen] = useState(false);
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [filterRoles, setFilterRoles] = useState<string[]>([]);
  const [roleSearchQuery, setRoleSearchQuery] = useState('');
  const [filterSendAttempts, setFilterSendAttempts] = useState<string>('all'); // 'all', '0', '1-3', '4+'

  // Active Selected Contact for split-screen email editor
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);

  // GSAP split-screen animation: ultra-smooth 60fps 3D depth glide transition
  useEffect(() => {
    if (selectedContact) {
      if (leftPanelRef.current) {
        gsap.to(leftPanelRef.current, {
          width: window.innerWidth >= 1024 ? "42%" : "100%",
          duration: 0.65,
          ease: "power4.out",
        });
      }
      if (rightPanelRef.current) {
        gsap.killTweensOf(rightPanelRef.current);
        if (!isComposerOpenRef.current) {
          isComposerOpenRef.current = true;
          const isRestored = rightPanelRef.current.style.display === "none" || !rightPanelRef.current.style.display;
          gsap.fromTo(
            rightPanelRef.current,
            { display: "flex", width: isRestored ? (window.innerWidth >= 1024 ? "62%" : "100%") : "0%", opacity: isRestored ? 1 : 0, x: isRestored ? 0 : 50, scale: isRestored ? 1 : 0.94, filter: isRestored ? "blur(0px)" : "blur(10px)" },
            {
              width: window.innerWidth >= 1024 ? "62%" : "100%",
              opacity: 1,
              x: 0,
              scale: 1,
              filter: "blur(0px)",
              duration: isRestored ? 0 : 0.65,
              ease: "power4.out",
            }
          );
        } else {
          // Smooth depth pulse on outer right frame
          gsap.fromTo(
            rightPanelRef.current,
            { scale: 0.97, opacity: 0.85, filter: "blur(3px)" },
            { scale: 1, opacity: 1, filter: "blur(0px)", duration: 0.6, ease: "power4.out" }
          );
        }
      }
      // Inner composer 3D perspective depth glide for contact / state changes
      if (composerContentRef.current) {
        gsap.killTweensOf(composerContentRef.current);
        gsap.fromTo(
          composerContentRef.current,
          {
            opacity: 0,
            y: 22,
            scale: 0.95,
            rotateX: 4,
            filter: "blur(8px)",
            transformPerspective: 1000,
            transformOrigin: "50% 0%"
          },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            rotateX: 0,
            filter: "blur(0px)",
            duration: 0.65,
            ease: "power4.out"
          }
        );
      }
    }
  }, [selectedContact?._id, selectedContact?.status]);

  // Initialise the right panel as hidden on mount so GSAP can animate it open cleanly
  useEffect(() => {
    if (rightPanelRef.current) {
      gsap.set(rightPanelRef.current, { display: 'none', width: '0%', opacity: 0 });
    }
  }, []);

  const closeComposer = () => {
    if (rightPanelRef.current && leftPanelRef.current) {
      isComposerOpenRef.current = false;
      gsap.killTweensOf([rightPanelRef.current, leftPanelRef.current, composerContentRef.current].filter(Boolean));
      if (composerContentRef.current) {
        gsap.to(composerContentRef.current, {
          opacity: 0,
          y: -15,
          scale: 0.95,
          filter: "blur(6px)",
          duration: 0.35,
          ease: "power3.in"
        });
      }
      gsap.to(rightPanelRef.current, {
        width: "0%",
        opacity: 0,
        x: 50,
        duration: 0.55,
        ease: "power4.inOut",
        onComplete: () => {
          gsap.set(rightPanelRef.current, { display: "none" });
          setSelectedContact(null);
          localStorage.removeItem('jobreach_contacts_selected');
        }
      });
      gsap.to(leftPanelRef.current, {
        width: "100%",
        duration: 0.55,
        ease: "power4.inOut"
      });
    } else {
      setSelectedContact(null);
      localStorage.removeItem('jobreach_contacts_selected');
    }
  };

  // Single Contact Editor States
  const [generatingSingle, setGeneratingSingle] = useState(false);
  const [sendingSingle, setSendingSingle] = useState(false);
  const [savingSingle, setSavingSingle] = useState(false);
  const [emailFields, setEmailFields] = useState({ subject: '', body: '' });
  const [feedbackMsg, setFeedbackMsg] = useState({ text: '', type: '' });


  // Bulk operation limits
  const [batchSize, setBatchSize] = useState<number>(10);
  const [sendDelay, setSendDelay] = useState<number>(5);

  // Modals States
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [viewingContext, setViewingContext] = useState<string | null>(null);
  const [currentContact, setCurrentContact] = useState<Partial<Contact>>({});
  const [formData, setFormData] = useState({ name: '', email: '', company: '', role: '' });
  const [modalLoading, setModalLoading] = useState(false);
  const [modalMessage, setModalMessage] = useState({ text: '', type: '' });

  // Helper to sync both local + global store contacts state
  const syncContacts = (list: Contact[]) => {
    setContacts(list);
    setStoreContacts(list);
  };

  const searchParams = useSearchParams();

  // Load contacts + profile via store (no-op if already cached)
  const isStatusFilterRestored = useRef(false);

  // Sync statusFilter to/from localStorage cleanly without wiping on mount
  useEffect(() => {
    if (!isStatusFilterRestored.current) {
      isStatusFilterRestored.current = true;
      const statusParam = searchParams?.get('status');
      const savedStatus = localStorage.getItem('jobreach_contacts_status');
      if (statusParam) {
        setStatusFilter(statusParam);
        localStorage.setItem('jobreach_contacts_status', statusParam);
      } else if (savedStatus) {
        setStatusFilter(savedStatus);
      }
      return;
    }
    if (statusFilter) {
      localStorage.setItem('jobreach_contacts_status', statusFilter);
    }
  }, [statusFilter, searchParams]);

  // Load contacts + profile via store (no-op if already cached)
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([loadContacts(), loadProfile()]);
      setLoading(false);

      const searchParam = searchParams?.get('search');
      if (searchParam) {
        setSearchQuery(searchParam);
      }
    };
    init();
  }, [searchParams]);

  // Seed local contacts state from store
  useEffect(() => {
    if (contactsLoaded && storeContacts.length >= 0) {
      setContacts(storeContacts as Contact[]);
    }
  }, [contactsLoaded, storeContacts]);

  // Seed resume name from profile store
  useEffect(() => {
    if (storeProfile?.hasResume) {
      setResumeName(storeProfile.resumeName || 'resume.pdf');
    }
  }, [storeProfile]);

  // Handle contact selection for editor
  const handleSelectContact = (contact: Contact) => {
    if (bulkStatus.inProgress) return;
    setSelectedContact(contact);
    localStorage.setItem('jobreach_contacts_selected', contact._id);
    setEmailFields({
      subject: contact.subject || '',
      body: contact.body || ''
    });
    setFeedbackMsg({ text: '', type: '' });
  };



  // Restore/select contact once contacts are loaded
  // Priority: 1) URL search parameter match, 2) saved localStorage contact, 3) first contact in filter
  useEffect(() => {
    if (contactsLoaded && storeContacts.length > 0) {
      const searchParam = searchParams?.get('search')?.trim().toLowerCase();
      const idParam = searchParams?.get('id');

      if (searchParam || idParam) {
        const match = (storeContacts as Contact[]).find(c =>
          (idParam && c._id === idParam) ||
          (searchParam && (
            c.email.toLowerCase().includes(searchParam) ||
            (c.name && c.name.toLowerCase().includes(searchParam)) ||
            (c.company && c.company.toLowerCase().includes(searchParam))
          ))
        );
        if (match && selectedContact?._id !== match._id) {
          handleSelectContact(match);
          setTimeout(() => {
            const row = document.getElementById(`contact-row-${match._id}`);
            if (row) {
              row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }, 200);
          return;
        }
      }

      const activeTab = statusFilter;
      const savedId = localStorage.getItem('jobreach_contacts_selected');

      const filterCandidates = (storeContacts as Contact[]).filter(c => {
        if (activeTab === 'all') return true;
        return c.status === activeTab;
      });

      const sortedCandidates = [...filterCandidates].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      // Check if current selected contact belongs to activeTab
      const currentSelectedInTab = selectedContact
        ? (activeTab === 'all' || selectedContact.status === activeTab)
        : false;

      if (!currentSelectedInTab) {
        const savedInFilter = savedId ? sortedCandidates.find(c => c._id === savedId) : null;
        const toOpen: Contact | undefined = savedInFilter || sortedCandidates[0];

        if (toOpen) {
          handleSelectContact(toOpen);
          setTimeout(() => {
            const row = document.getElementById(`contact-row-${toOpen._id}`);
            if (row) {
              row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }, 200);
        } else {
          // If 0 contacts match activeTab, close composer panel cleanly!
          closeComposer();
        }
      }
    }
  }, [contactsLoaded, storeContacts, statusFilter, searchParams]);

  // Add contact manually
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalLoading(true);
    setModalMessage({ text: '', type: '' });

    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (res.ok) {
        syncContacts([data.contact, ...contacts]);
        setShowAddModal(false);
        setFormData({ name: '', email: '', company: '', role: '' });
      } else {
        setModalMessage({ text: data.error || 'Failed to add contact', type: 'error' });
      }
    } catch (err: any) {
      setModalMessage({ text: err.message || 'Error occurred', type: 'error' });
    } finally {
      setModalLoading(false);
    }
  };

  // Open edit modal
  const openEdit = (contact: Contact, e: React.MouseEvent) => {
    e.stopPropagation(); // Avoid triggering row selection
    setCurrentContact(contact);
    setFormData({
      name: contact.name || '',
      email: contact.email,
      company: contact.company || '',
      role: contact.role || storeProfile?.targetRole || '',
    });
    setShowEditModal(true);
    setModalMessage({ text: '', type: '' });
  };

  // Edit contact details
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalLoading(true);
    setModalMessage({ text: '', type: '' });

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
        const updatedList = contacts.map(c => c._id === currentContact._id ? data.contact : c);
        syncContacts(updatedList);

        // If editing selected contact, sync it
        if (selectedContact?._id === currentContact._id) {
          setSelectedContact(data.contact);
        }
        setShowEditModal(false);
      } else {
        setModalMessage({ text: data.error || 'Failed to update contact', type: 'error' });
      }
    } catch (err: any) {
      setModalMessage({ text: err.message || 'Error occurred', type: 'error' });
    } finally {
      setModalLoading(false);
    }
  };

  // Delete contact
  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Avoid triggering row selection

    showConfirm('destructive', 'Delete Contact', 'Are you sure you want to delete this contact?', 'Delete', async () => {
      try {
        const res = await fetch(`/api/contacts?id=${id}`, { method: 'DELETE' });
        if (res.ok) {
          const updatedContacts = contacts.filter(c => c._id !== id);
          syncContacts(updatedContacts);

          if (selectedContact?._id === id) {
            // Find next best contact in the same filter to open, otherwise close cleanly
            const nextInFilter = updatedContacts
              .filter(c => statusFilter === 'all' || c.status === statusFilter)
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

            if (nextInFilter) {
              handleSelectContact(nextInFilter);
            } else {
              closeComposer();
            }
          }
        }
      } catch (err) {
        console.error('Failed to delete contact:', err);
      }
    });
  };


  // Clear leads based on current status filter
  const handleClearAll = async () => {
    const targetStatus = statusFilter === 'all' ? 'all' : statusFilter;
    const confirmMsg = targetStatus === 'all'
      ? 'WARNING: Are you absolutely sure you want to DELETE ALL contacts from the database? This cannot be undone.'
      : `Are you sure you want to delete all ${targetStatus.toUpperCase()} contacts?`;

    showConfirm('destructive', 'Clear Contacts', confirmMsg, 'Delete All', async () => {
      try {
        const res = await fetch(`/api/contacts?all=true&status=${targetStatus}`, { method: 'DELETE' });
        if (res.ok) {
          // Fetch fresh list to correctly update UI
          const updatedRes = await fetch('/api/contacts');
          if (updatedRes.ok) {
            const data = await updatedRes.json();
            syncContacts(data.contacts || []);
          } else {
            syncContacts([]);
          }
          setSelectedContact(null);
        }
      } catch (err) {
        console.error('Failed to clear contacts:', err);
      }
    });
  };

  // Single AI Generation
  const generateEmailForSelected = async () => {
    if (!selectedContact) return;
    setGeneratingSingle(true);
    setFeedbackMsg({ text: '', type: '' });

    try {
      const res = await fetch('/api/generate-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactId: selectedContact._id, primaryAI })
      });

      const data = await res.json();
      if (res.ok && data.contact) {
        if (data.fallbackUsed) {
          setFeedbackMsg({ text: 'AI servers unavailable. Generated a basic template instead, please edit manually.', type: 'error' });
        } else {
          setFeedbackMsg({ text: 'AI email draft generated successfully!', type: 'success' });
        }

        // 1. Update side panel instantly
        setSelectedContact(data.contact);
        setEmailFields({
          subject: data.contact.subject || '',
          body: data.contact.body || ''
        });

        // 2. Update the left side table instantly
        const updatedList = contacts.map(c => c._id === data.contact._id ? data.contact : c);
        syncContacts(updatedList);

        // Auto-advance to next extracted lead if filtering by extracted status
        if (statusFilter === 'extracted') {
          const remainingExtracted = updatedList.filter(c => c.status === 'extracted' && c._id !== data.contact._id);
          if (remainingExtracted.length > 0) {
            setTimeout(() => {
              handleSelectContact(remainingExtracted[0]);
              const row = document.getElementById(`contact-row-${remainingExtracted[0]._id}`);
              if (row) row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 600);
          }
        }
      } else {
        setFeedbackMsg({ text: data.error || 'Failed to generate email', type: 'error' });
      }
    } catch (err: any) {
      setFeedbackMsg({ text: err.message || 'Error during generation', type: 'error' });
    } finally {
      setGeneratingSingle(false);
    }
  };

  // Save manual modifications to selected email draft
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
          status: ['extracted', 'generating', 'failed'].includes(selectedContact.status) ? 'generated' : selectedContact.status
        })
      });

      if (res.ok) {
        setFeedbackMsg({ text: 'Draft modifications saved successfully!', type: 'success' });
        const updatedRes = await fetch('/api/contacts');
        if (updatedRes.ok) {
          const updatedData = await updatedRes.json();
          const list = updatedData.contacts || [];
          syncContacts(list);
          const freshContact = list.find((c: Contact) => c._id === selectedContact._id);
          if (freshContact) setSelectedContact(freshContact);
        }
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

  // Helper to auto-advance to next contact in queue after send/generate
  const selectNextContactInQueue = (currentId: string, updatedList?: Contact[], currentQueueSnapshot?: Contact[]) => {
    const listToUse = updatedList || contacts;
    const queue = currentQueueSnapshot || listToUse.filter(c => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const match = c.email.toLowerCase().includes(q) ||
          (c.name && c.name.toLowerCase().includes(q)) ||
          (c.company && c.company.toLowerCase().includes(q)) ||
          (c.role && c.role.toLowerCase().includes(q));
        if (!match) return false;
      }
      if (statusFilter !== 'all') {
        return c.status === statusFilter;
      }
      return true;
    });

    const currentIndex = queue.findIndex(c => c._id === currentId);

    // ONLY advance forward if there is an actual next contact following this one in the queue
    if (currentIndex !== -1 && currentIndex + 1 < queue.length) {
      const nextContactId = queue[currentIndex + 1]._id;
      const nextContact = listToUse.find(c => c._id === nextContactId);
      if (nextContact) {
        handleSelectContact(nextContact);
        setTimeout(() => {
          const row = document.getElementById(`contact-row-${nextContact._id}`);
          if (row) row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
        return;
      }
    }

    // If it was the last one in the queue or no next contact: do NOT jump! Stay on the sent contact
    const freshSelf = listToUse.find(c => c._id === currentId);
    if (freshSelf) {
      setSelectedContact(freshSelf);
    }
  };

  // Send single selected email
  const sendSelectedEmail = async () => {
    if (!selectedContact) return;

    const executeSend = async () => {
      setSendingSingle(true);
      setFeedbackMsg({ text: '', type: '' });

      // Capture queue snapshot before sending so we know if there is an actual next contact
      const currentQueue = contacts.filter(c => {
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          const match = c.email.toLowerCase().includes(q) ||
            (c.name && c.name.toLowerCase().includes(q)) ||
            (c.company && c.company.toLowerCase().includes(q)) ||
            (c.role && c.role.toLowerCase().includes(q));
          if (!match) return false;
        }
        if (statusFilter !== 'all') {
          return c.status === statusFilter;
        }
        return true;
      });

      const currentIndexBefore = currentQueue.findIndex(c => c._id === selectedContact._id);
      const isLastInQueue = currentIndexBefore === -1 || currentIndexBefore + 1 >= currentQueue.length;

      try {
        const res = await fetch('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contactId: selectedContact._id })
        });

        const data = await res.json();
        if (res.ok) {
          const currentSentId = selectedContact._id;
          if (isLastInQueue) {
            setFeedbackMsg({ text: 'Email dispatched successfully!', type: 'success' });
          } else {
            setFeedbackMsg({ text: 'Email dispatched successfully! Advancing to next contact...', type: 'success' });
          }

          const updatedRes = await fetch('/api/contacts');
          if (updatedRes.ok) {
            const updatedData = await updatedRes.json();
            const list = updatedData.contacts || [];
            syncContacts(list);
            selectNextContactInQueue(currentSentId, list, currentQueue);
          }
        } else {
          setFeedbackMsg({ text: data.error || 'Failed to send email', type: 'error' });
        }
      } catch (err: any) {
        setFeedbackMsg({ text: err.message || 'Error sending email', type: 'error' });
      } finally {
        setSendingSingle(false);
      }
    };

    if (selectedContact.status === 'sent') {
      showConfirm(
        'destructive',
        'Email Already Sent',
        `${selectedContact.email} has already received this email.\n\nDo you want to send it again?`,
        'Send Again',
        executeSend
      );
    } else {
      executeSend();
    }
  };

  // Bulk operation generate drafts
  const handleBulkGenerate = async () => {
    const extractedList = contacts.filter(c => ['extracted', 'failed', 'generating'].includes(c.status));
    if (extractedList.length === 0) {
      showAlert('No Leads Ready', 'No extracted or failed leads found to generate drafts for.');
      return;
    }

    showConfirm(
      'primary',
      'Generate AI Drafts',
      `Are you sure you want to generate personalized AI drafts for all ${extractedList.length} leads?`,
      'Generate Drafts',
      async () => {
        await bulkGenerateEmails(extractedList, async (processedCount: number) => {
          useAppStore.getState().invalidateContacts();
          await useAppStore.getState().loadContacts();
          if (processedCount < extractedList.length) {
            showAlert('Generation Stopped', `Stopped. Generated AI drafts for ${processedCount} out of ${extractedList.length} leads.`, 'alert');
          } else {
            showAlert('Generation Complete', `Bulk AI email generation completed successfully for all ${processedCount} leads!`, 'success');
          }
        });
      }
    );
  };

  // Bulk operation send batch
  const handleBulkSend = async () => {
    const drafts = contacts.filter(c => c.status === 'generated');
    if (drafts.length === 0) {
      showAlert('No Drafts Ready', 'No generated drafts ready to send.');
      return;
    }

    if (!resumeName) {
      showAlert('Resume Missing', 'You have not uploaded a resume PDF in settings. Please upload one on the dashboard before sending cold emails.');
      return;
    }

    const draftsToSend = drafts.slice(0, batchSize);

    showConfirm(
      'primary',
      'Send Cold Emails',
      `Are you sure you want to SEND a batch of ${draftsToSend.length} personalized emails?\n\nThey will be sent with your resume attached, with a ${sendDelay}-second delay between each.`,
      'Send Emails',
      async () => {
        await bulkSendEmails(draftsToSend, sendDelay, async (processedCount: number) => {
          useAppStore.getState().invalidateContacts();
          await useAppStore.getState().loadContacts();
          if (processedCount < draftsToSend.length) {
            showAlert('Batch Stopped', `Stopped sending batch. ${processedCount} out of ${draftsToSend.length} emails dispatched.`, 'alert');
          } else {
            showAlert('Batch Sent', `Batch of ${processedCount} emails dispatched successfully!`, 'success');
          }
        });
      }
    );
  };

  // Bulk operation retry failed sends
  const handleBulkRetry = async () => {
    // Only retry sending for contacts that have a body/subject (meaning AI generation succeeded but SMTP failed)
    const draftsToRetry = contacts.filter(c => c.status === 'failed' && c.body && c.subject);
    if (draftsToRetry.length === 0) {
      showAlert('No Failed Sends', 'No failed emails ready to retry.');
      return;
    }

    if (!resumeName) {
      showAlert('Resume Missing', 'You have not uploaded a resume PDF in settings. Please upload one on the dashboard before sending cold emails.');
      return;
    }

    const draftsToSend = draftsToRetry.slice(0, batchSize);

    showConfirm(
      'primary',
      'Retry Failed Emails',
      `Are you sure you want to RETRY sending a batch of ${draftsToSend.length} failed emails?\n\nThey will be sent with your resume attached, with a ${sendDelay}-second delay between each.`,
      'Retry Emails',
      async () => {
        await bulkSendEmails(draftsToSend, sendDelay, async (processedCount: number) => {
          useAppStore.getState().invalidateContacts();
          await useAppStore.getState().loadContacts();
          if (processedCount < draftsToSend.length) {
            showAlert('Retry Stopped', `Stopped retrying batch. ${processedCount} out of ${draftsToSend.length} emails dispatched.`, 'alert');
          } else {
            showAlert('Retry Complete', `Batch of ${processedCount} failed emails dispatched successfully!`, 'success');
          }
        });
      }
    );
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

  // 12-hour AM/PM date-time formatter: "21 Aug 2026 at 07:16:29 PM"
  const formatSentAt = (sentAtString: string) => {
    const d = new Date(sentAtString);
    if (isNaN(d.getTime())) return '';

    const day = d.getDate();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[d.getMonth()];
    const year = d.getFullYear();

    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const seconds = String(d.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const formattedHours = String(hours).padStart(2, '0');

    return `${day} ${month} ${year} at ${formattedHours}:${minutes}:${seconds} ${ampm}`;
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
        : contact.status === statusFilter;

    let matchesDate = true;
    if (filterStartDate) {
      matchesDate = matchesDate && new Date(contact.createdAt) >= new Date(filterStartDate);
    }
    if (filterEndDate) {
      // Add 1 day to end date to include the entire end date day
      const end = new Date(filterEndDate);
      end.setDate(end.getDate() + 1);
      matchesDate = matchesDate && new Date(contact.createdAt) < end;
    }

    let matchesRole = true;
    if (filterRoles.length > 0) {
      matchesRole = filterRoles.includes(contact.role || 'Unknown');
    }

    let matchesAttempts = true;
    const attempts = contact.sendAttempts || 0;
    if (filterSendAttempts === '0') matchesAttempts = attempts === 0;
    else if (filterSendAttempts === '1-3') matchesAttempts = attempts >= 1 && attempts <= 3;
    else if (filterSendAttempts === '4+') matchesAttempts = attempts >= 4;

    return matchesSearch && matchesStatus && matchesDate && matchesRole && matchesAttempts;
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

  // Auto-select a valid contact when the user switches filter tabs
  // Use null as the initial sentinel so the first render (initial load) is skipped —
  // the restore-from-localStorage effect already handles that.
  const prevStatusFilterRef = useRef<string | null>(null);
  useEffect(() => {
    if (!contactsLoaded || contacts.length === 0) return;

    // Skip the very first time (initial mount) so we don't fight the restore effect
    if (prevStatusFilterRef.current === null) {
      prevStatusFilterRef.current = statusFilter;
      return;
    }

    // Only act when the status tab actually changed
    if (prevStatusFilterRef.current === statusFilter) return;
    prevStatusFilterRef.current = statusFilter;

    // Compute candidates fresh from raw contacts (avoids stale filteredContacts closure)
    const candidates = contacts
      .filter(c => statusFilter === 'all' || c.status === statusFilter)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    if (candidates.length > 0) {
      handleSelectContact(candidates[0]);
      setTimeout(() => {
        const row = document.getElementById(`contact-row-${candidates[0]._id}`);
        row?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 300);
    } else {
      closeComposer();
    }
  }, [statusFilter, contactsLoaded, contacts]);


  return (
    <div className="flex-1 h-full min-h-0 flex flex-col space-y-4 animate-fade-in">
      {/* Title Header with Bulk Operations */}
      <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3 shrink-0 pb-3.5 border-b border-card-border/50">
        <div className="flex-1 min-w-0 pr-4">
          <h1 className="page-title truncate">
            Outreach Workspace & Leads
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Review personalized email pitches, edit recruiter leads details, and run bulk outreach operations.
          </p>
        </div>

        {/* Bulk controls toolbar */}
        <div className="flex flex-row flex-wrap items-center gap-3 shrink-0 w-full xl:w-auto">

          {/* Delay Selector */}
          <CustomSelect
            label="Delay"
            icon={<Clock className="w-3.5 h-3.5" />}
            value={sendDelay}
            onChange={setSendDelay}
            disabled={bulkStatus.inProgress}
            options={[
              { value: 2, label: '2s' },
              { value: 5, label: '5s' },
              { value: 10, label: '10s' },
              { value: 15, label: '15s' },
              { value: 30, label: '30s' },
            ]}
          />

          {/* Batch Selector */}
          <CustomSelect
            label="Batch"
            icon={<Layers className="w-3.5 h-3.5" />}
            value={batchSize}
            onChange={setBatchSize}
            disabled={bulkStatus.inProgress}
            options={[
              { value: 5, label: '5 leads' },
              { value: 10, label: '10 leads' },
              { value: 20, label: '20 leads' },
              { value: 50, label: '50 leads' },
              { value: 999, label: 'All' },
            ]}
          />

          {bulkStatus.inProgress ? (
            <button
              onClick={() => showConfirm('destructive', 'Stop Process', 'Are you sure you want to stop the current batch process? Any currently processing item will finish, but no new items will start.', 'Stop Process', stopBulkAction)}
              className="px-4 py-2.5 rounded-xl bg-card hover:bg-red-50 border border-red-200 text-red-600 text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer hover:scale-[1.01]"
            >
              <Square className="w-3.5 h-3.5 fill-red-600 text-red-600" />
              Stop Processing
            </button>
          ) : (
            <>
              <button
                onClick={handleBulkGenerate}
                disabled={contacts.length === 0}
                className="px-4 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed hover:scale-[1.01]"
              >
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                Generate All Drafts
              </button>
              <button
                onClick={handleBulkSend}
                disabled={contacts.filter(c => c.status === 'generated').length === 0}
                className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/95 text-white text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:scale-[1.02]"
              >
                <Play className="w-3.5 h-3.5 text-white" />
                Send Batch
              </button>
              {contacts.some(c => c.status === 'failed' && c.body && c.subject) && (
                <button
                  onClick={handleBulkRetry}
                  className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer hover:scale-[1.01]"
                >
                  <RotateCw className="w-3.5 h-3.5 text-amber-600" />
                  Retry Failed
                </button>
              )}
            </>
          )}

          {/* Primary AI Toggle (Moved to the far right via ml-auto) */}
          <div className="shrink-0 flex items-center ml-auto">
            <AISelector className="h-10 [&>button]:h-10" />
          </div>
        </div>
      </div>

      {/* Progress banner */}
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

      {/* Main Split Screen Area */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-6">

        {/* LEFT: Leads Table (Takes 52% or 100% depending on if editor is open) */}
        <div ref={leftPanelRef} className="flex flex-col min-h-0 w-full">

          {/* Table Actions Toolbar */}
          <div className="glass-panel rounded-2xl px-4 py-3 flex flex-row items-center justify-between gap-2.5 shrink-0 mb-3.5">
            {/* Left: Search input and Filter */}
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search leads..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full glass-input pl-10 pr-3 py-2 rounded-xl text-xs"
                />
              </div>

              <button
                onClick={() => setIsAdvancedFiltersOpen(true)}
                title="Advanced Filters"
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0
                  ${(filterStartDate || filterEndDate || filterRoles.length > 0 || filterSendAttempts !== 'all')
                    ? 'bg-primary text-white hover:bg-primary/95 border border-primary'
                    : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'}`}
              >
                <Filter className="w-4 h-4" />
                <span className={selectedContact ? 'hidden 2xl:inline' : 'hidden md:inline'}>Filters</span>
                {(filterStartDate || filterEndDate || filterRoles.length > 0 || filterSendAttempts !== 'all') && (
                  <span className="w-2 h-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
                )}
              </button>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-1.5 shrink-0">

              {contacts.length > 0 && (
                <button
                  onClick={handleClearAll}
                  title="Clear All Contacts"
                  className="px-3 py-2 rounded-xl border border-error/30 text-error hover:bg-error/5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                  <span className={selectedContact ? 'hidden 2xl:inline' : 'hidden md:inline'}>Clear All</span>
                </button>
              )}
              <button
                onClick={() => {
                  setFormData({ name: '', email: '', company: '', role: '' });
                  setModalMessage({ text: '', type: '' });
                  setShowAddModal(true);
                }}
                title="Add Contact"
                className="px-3 py-2 rounded-xl bg-primary hover:bg-primary/95 text-white text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span className={selectedContact ? 'hidden 2xl:inline' : 'hidden md:inline'}>Add Contact</span>
              </button>
            </div>
          </div>

          {/* Table Container */}
          <div className="flex-1 glass-panel rounded-2xl flex flex-col min-h-0 overflow-hidden">
            {/* Status Filter Tabs in Table Header */}
            <div className="border-b border-card-border px-6 py-3 flex items-center gap-2 shrink-0 bg-transparent">
              <Filter className="w-3.5 h-3.5 text-stone-400 mr-2 shrink-0" />
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {['all', 'extracted', 'failed', 'generated', 'generating', 'sending', 'sent'].map((status) => {
                  const count = status === 'all'
                    ? contacts.length
                    : contacts.filter(c => c.status === status).length;

                  return (
                    <button
                      key={status}
                      onClick={() => setStatusFilter(status)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer whitespace-nowrap flex items-center gap-1.5 border
                        ${statusFilter === status
                          ? 'bg-secondary text-primary border-card-border'
                          : 'border-transparent text-stone-500 hover:text-stone-900 hover:bg-stone-100/50 hover:border-stone-200'
                        }`}
                    >
                      <span>{status}</span>
                      <span className={`px-1.5 py-0.5 rounded-md text-[10px] ${statusFilter === status ? 'bg-background text-primary border border-card-border/50' : 'bg-stone-200/50 text-stone-500'}`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable List Contents */}
            <div className="flex-1 overflow-y-auto min-h-0">
              {loading ? (
                <div className="flex flex-col items-center justify-center p-20 space-y-4">
                  <Loader2 className="w-8 h-8 text-primary animate-spin" />
                  <p className="text-xs text-muted">Retrieving contacts...</p>
                </div>
              ) : filteredContacts.length === 0 ? (
                <div className="text-center p-16">
                  <Users className="w-10 h-10 text-stone-500 mx-auto mb-3 opacity-50" />
                  <h3 className="text-sm font-semibold text-white">No recruiters found</h3>
                  <p className="text-xs text-muted mt-1 max-w-xs mx-auto">
                    {searchQuery || statusFilter !== 'all'
                      ? 'Adjust search keywords or status filter options.'
                      : 'Upload your leads PDF or job image from the Dashboard.'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto min-w-full">
                  <table className="w-full text-left border-collapse table-auto">
                    <thead>
                      <tr className="border-b border-card-border bg-transparent text-xs font-bold text-muted uppercase tracking-wider">
                        <th
                          className="p-3 pl-6 cursor-pointer hover:text-white transition-colors select-none whitespace-nowrap"
                          onClick={() => { if (sortField === 'company') setSortDir(d => d === 'asc' ? 'desc' : 'asc'); else { setSortField('company'); setSortDir('asc'); } }}
                        >
                          Company {sortField === 'company' ? (sortDir === 'asc' ? '↑' : '↓') : <span className="opacity-30">↕</span>}
                        </th>
                        <th
                          className="p-3 cursor-pointer hover:text-white transition-colors select-none whitespace-nowrap"
                          onClick={() => { if (sortField === 'recruiter') setSortDir(d => d === 'asc' ? 'desc' : 'asc'); else { setSortField('recruiter'); setSortDir('asc'); } }}
                        >
                          Recruiter {sortField === 'recruiter' ? (sortDir === 'asc' ? '↑' : '↓') : <span className="opacity-30">↕</span>}
                        </th>
                        <th className="p-3 whitespace-nowrap">Target Role</th>
                        <th className="p-3 whitespace-nowrap">Email</th>
                        <th
                          className="p-3 cursor-pointer hover:text-white transition-colors select-none whitespace-nowrap"
                          onClick={() => { if (sortField === 'date') setSortDir(d => d === 'asc' ? 'desc' : 'asc'); else { setSortField('date'); setSortDir('desc'); } }}
                        >
                          Status {sortField === 'date' ? (sortDir === 'asc' ? '↑' : '↓') : <span className="opacity-30">↕</span>}
                        </th>
                        <th className="p-3 text-right pr-4 whitespace-nowrap">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200 text-sm">
                      {filteredContacts.map((contact) => (
                        <tr
                          id={`contact-row-${contact._id}`}
                          key={contact._id}
                          onClick={() => handleSelectContact(contact)}
                          className={`transition-colors cursor-pointer hover:bg-white/5
                          ${selectedContact?._id === contact._id ? 'bg-primary/10 border-l-2 border-primary' : ''}`}
                        >
                          {/* Company */}
                          <td className="py-4 px-3 pl-6 font-semibold text-stone-900 max-w-36">
                            <div className="relative group cursor-default">
                              <span className="block truncate">{contact.company || '-'}</span>
                              {contact.company && (
                                <div className="absolute bottom-full left-0 mb-1.5 z-50 hidden group-hover:block pointer-events-none">
                                  <span className="whitespace-nowrap bg-stone-900 text-stone-100 text-[11px] font-medium px-2.5 py-1 rounded-md shadow-lg">{contact.company}</span>
                                </div>
                              )}
                            </div>
                          </td>

                          {/* Recruiter */}
                          <td className="py-4 px-3 text-stone-700 max-w-28">
                            <div className="relative group cursor-default">
                              <span className="block truncate">{contact.name || '-'}</span>
                              {contact.name && (
                                <div className="absolute bottom-full left-0 mb-1.5 z-50 hidden group-hover:block pointer-events-none">
                                  <span className="whitespace-nowrap bg-stone-900 text-stone-100 text-[11px] font-medium px-2.5 py-1 rounded-md shadow-lg">{contact.name}</span>
                                </div>
                              )}
                            </div>
                          </td>

                          {/* Role */}
                          <td className="py-4 px-3 text-stone-600 font-medium max-w-42">
                            <div className="relative group cursor-default flex items-center gap-1.5">
                              {isHRRole(contact.role) && (
                                <div className="shrink-0 flex items-center justify-center relative group/icon" title="Hiring Manager / Recruiter">
                                  <Briefcase className="w-3.5 h-3.5 text-amber-500" />
                                </div>
                              )}
                              <span className="block truncate max-w-full">{sanitizeTargetRole(contact.role) || storeProfile?.targetRole || 'Full Stack & AI Engineer'}</span>
                              {(sanitizeTargetRole(contact.role) || storeProfile?.targetRole) && (
                                <div className="absolute bottom-full left-0 mb-1.5 z-50 hidden group-hover:block pointer-events-none">
                                  <span className="whitespace-nowrap bg-stone-900 text-stone-100 text-[11px] font-medium px-2.5 py-1 rounded-md shadow-lg">{sanitizeTargetRole(contact.role) || storeProfile?.targetRole || 'Full Stack & AI Engineer'}</span>
                                </div>
                              )}
                            </div>
                          </td>

                          {/* Email */}
                          <td className="py-4 px-3 font-mono text-xs text-stone-500 max-w-64">
                            <div className="relative group cursor-default flex flex-col gap-0.5">
                              {contact.email.split(',').map((email: string, i: number) => (
                                <span key={i} className="block truncate">{email.trim()}</span>
                              ))}
                              <div className="absolute bottom-full left-0 mb-1.5 z-50 hidden group-hover:block pointer-events-none">
                                <div className="bg-stone-900 text-stone-100 text-[11px] font-medium px-2.5 py-1.5 rounded-md shadow-lg font-mono flex flex-col gap-0.5 whitespace-nowrap">
                                  {contact.email.split(',').map((email: string, i: number) => (
                                    <span key={i}>{email.trim()}</span>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Status Badge */}
                          <td className="py-4 px-3" title={contact.sentAt ? `Sent on ${formatSentAt(contact.sentAt)}` : undefined}>
                            <div className="flex flex-col items-start gap-1.5">
                              {contact.status === 'sent' ? (
                                <span className="flex w-fit items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-stone-700 bg-emerald-50/50 border border-emerald-500/30 rounded-full whitespace-nowrap shadow-sm">
                                  {contact.sentAt || contact.updatedAt ? formatSentAt((contact.sentAt || contact.updatedAt) as string).split(' at ')[0] : 'Sent'}
                                  <Check className="w-3 h-3 text-emerald-600 stroke-3" />
                                </span>
                              ) : (
                                getStatusBadge(contact.status)
                              )}
                            </div>
                          </td>

                          {/* Actions */}
                          <td className="py-4 px-3 text-right pr-4 space-x-1.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => setViewingContext(contact.rawContext || "This lead was added manually. No original job description or context was provided.")}
                              title="View PDF Context"
                              className={`p-1.5 rounded border border-card-border transition-colors cursor-pointer ${contact.rawContext ? 'hover:bg-white/5 text-muted hover:text-white' : 'text-stone-600 hover:bg-white/5'}`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => openEdit(contact, e)}
                              title="Edit Details"
                              className="p-1.5 rounded border border-card-border hover:bg-white/5 text-muted hover:text-primary transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => handleDelete(contact._id, e)}
                              title="Delete Lead"
                              className="p-1.5 rounded border border-error/25 hover:bg-error/5 text-muted hover:text-error transition-colors cursor-pointer"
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
          </div>
        </div>

        {/* RIGHT: Email Draft Editor Split Panel */}
        <div
          ref={rightPanelRef}
          className="flex flex-col h-full min-h-0 overflow-hidden bg-card/25 border border-card-border rounded-2xl"
        >
          {selectedContact && (
            <div ref={composerContentRef} className="flex-1 flex flex-col min-h-0 overflow-hidden">
              {/* Split Panel Header */}
              <div className="p-4 border-b border-card-border flex items-center justify-between shrink-0 bg-black/10">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-base font-extrabold text-stone-900 truncate">
                      {selectedContact.company || 'Email Draft'}
                    </h3>
                    <span className={`text-[11px] font-bold capitalize px-2 py-0.5 rounded border 
                    ${selectedContact.status === 'sent'
                        ? 'bg-success/20 text-success border-success/30'
                        : selectedContact.status === 'failed'
                          ? 'bg-error/20 text-error border-error/30'
                          : selectedContact.status === 'generated'
                            ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20'
                            : 'bg-white/5 border-card-border text-white'}`}>
                      {selectedContact.status}
                    </span>

                  </div>
                  <p className="text-xs text-stone-500 mt-1 font-mono wrap-break-word">
                    {selectedContact.email}
                  </p>
                  <div className="flex items-center flex-wrap gap-2 mt-2">
                    {resumeName && (
                      <div className="flex items-center gap-1.5 text-stone-855 text-[10px] font-bold w-fit select-none bg-[#f5f2e5] border border-[#e6e2d3] px-2 py-0.5 rounded">
                        <FileText className="w-3 h-3 text-stone-500" />
                        <span>Resume: {resumeName}</span>
                      </div>
                    )}

                  </div>
                </div>

                {/* Actions Header (Close editor, Edit Lead, View Context) */}
                <div className="flex items-center gap-1.5 shrink-0 ml-4">
                  <button
                    onClick={() => setViewingContext(selectedContact.rawContext || "This lead was added manually. No original job description or context was provided.")}
                    title="View Context Source"
                    className={`p-1.5 rounded-lg border border-card-border transition-colors cursor-pointer ${selectedContact.rawContext ? 'hover:bg-white/5 text-muted hover:text-white' : 'text-stone-600 hover:bg-white/5'}`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => openEdit(selectedContact, e)}
                    title="Edit Contact"
                    className="p-1.5 rounded-lg border border-card-border hover:bg-white/5 text-muted hover:text-primary transition-colors cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => handleDelete(selectedContact._id, e)}
                    title="Delete Contact"
                    className="p-1.5 rounded-lg border border-error/20 hover:bg-error/5 text-muted hover:text-error transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <div className="w-px h-4 bg-card-border mx-0.5" />
                  <button
                    onClick={closeComposer}
                    title="Close Composer"
                    className="p-1.5 rounded-lg hover:bg-white/5 text-muted hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Email Editor Main Area */}
              <div className="flex-1 min-h-0 overflow-hidden p-4 space-y-4 flex flex-col justify-between">
                {selectedContact.status === 'extracted' && !generatingSingle ? (
                  /* Empty email state */
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-4 animate-fade-in">
                    <Sparkles className="w-10 h-10 text-purple-400 animate-pulse" />
                    <h3 className="text-base font-semibold text-stone-900 mt-2">Generate personalized email draft</h3>
                    <p className="text-sm text-stone-500 max-w-xs mt-1">
                      No draft found. Let AI write a personalized email for this role.
                    </p>
                    <button
                      onClick={generateEmailForSelected}
                      className="px-5 py-2.5 bg-[#f5f2e5] hover:bg-[#eae7d9] text-stone-900 border border-card-border font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer hover:scale-[1.01]"
                    >
                      <Sparkles className="w-4 h-4 text-purple-600" />
                      Write AI Email
                    </button>
                  </div>
                ) : generatingSingle ? (
                  /* Generating Loader */
                  <div className="flex-1 flex flex-col items-center justify-center p-6 space-y-4 animate-fade-in">
                    <div className="relative">
                      <div className="absolute inset-0 bg-purple-200 rounded-full blur-xl animate-pulse opacity-50"></div>
                      <Loader2 className="w-10 h-10 animate-spin text-purple-600 relative z-10" />
                    </div>
                    <div className="text-center">
                      <h3 className="text-base font-semibold text-stone-900 mt-2">Constructing outreach pitch...</h3>
                      <p className="text-sm text-stone-500">Personalizing content details using resume hooks...</p>
                    </div>
                  </div>
                ) : (
                  /* Composer Inputs with Tab Controllers */
                  <div className="flex-1 flex flex-col min-h-0 space-y-3">
                    {/* Edit Tab view */}
                    <div className="space-y-3 flex-1 flex flex-col min-h-0 animate-fade-in">
                      <div>
                        <label className="block text-[10px] font-bold text-muted uppercase tracking-wider mb-1.5">
                          Subject Line
                        </label>
                        <input
                          type="text"
                          value={emailFields.subject}
                          onChange={(e) => setEmailFields({ ...emailFields, subject: e.target.value })}
                          className="w-full glass-input px-3.5 py-2.5 rounded-xl text-[14px]"
                          placeholder="Subject Line"
                        />
                      </div>

                      <div className="flex-1 flex flex-col min-h-0">
                        <div className="flex items-center justify-between mb-1.5 shrink-0">
                          <label className="block text-[10px] font-bold text-muted uppercase tracking-wider">
                            Email Body
                          </label>
                        </div>
                        <div className="flex-1 w-full relative min-h-32">
                          <HighlightedTextarea
                            value={emailFields.body}
                            onChange={(e) => setEmailFields({ ...emailFields, body: e.target.value })}
                            className="absolute inset-0 w-full h-full glass-input p-3.5 rounded-xl text-[14px] font-mono leading-relaxed resize-none overflow-y-auto"
                            placeholder="Edit AI cold email draft..."
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Warnings and messages */}
                {((selectedContact.status === 'failed' && selectedContact.error) || feedbackMsg.text || selectedContact.status === 'sent') && (
                  <div className="mt-4 shrink-0 space-y-2">
                    {selectedContact.status === 'failed' && selectedContact.error && (
                      <div className="p-2.5 bg-error/10 text-error border border-error/20 rounded-xl flex items-start gap-1.5 text-xs">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">Outbox delivery error</p>
                          <p className="mt-0.5 truncate text-[10px] font-mono">{selectedContact.error}</p>
                        </div>
                      </div>
                    )}

                    {feedbackMsg.text && (
                      <div className={`p-2.5 rounded-xl text-xs flex items-center justify-between gap-1.5
                      ${feedbackMsg.type === 'success' ? 'bg-success/10 text-success border border-success/20' : 'bg-error/10 text-error border border-error/20'}`}>
                        <div className="flex items-center gap-1.5">
                          {feedbackMsg.type === 'success' ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                          <span>{feedbackMsg.text}</span>
                        </div>
                        {feedbackMsg.type === 'success' && selectedContact.status === 'sent' && selectedContact.sentAt && (
                          <span className="opacity-80 font-medium whitespace-nowrap">{formatSentAt(selectedContact.sentAt)}</span>
                        )}
                      </div>
                    )}

                    {selectedContact.status === 'sent' && !feedbackMsg.text && (
                      <div className="p-2.5 bg-success/10 text-success border border-success/20 rounded-xl flex items-center justify-between gap-1.5 text-xs">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="font-semibold">Successfully Sent</span>
                        </div>
                        {(selectedContact.sentAt || selectedContact.updatedAt) && (
                          <span className="opacity-80 font-medium whitespace-nowrap">{formatSentAt((selectedContact.sentAt || selectedContact.updatedAt) as string)}</span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Split Panel Footer Buttons */}
              {selectedContact.status !== 'extracted' && !generatingSingle && (
                <div className="p-3 border-t border-card-border bg-black/20 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div className="flex gap-1.5">
                    <button
                      onClick={saveSelectedDraft}
                      disabled={savingSingle || bulkStatus.inProgress}
                      className="px-3 py-1.5 border border-card-border hover:bg-white/5 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {savingSingle ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                      Save
                    </button>
                    <button
                      onClick={generateEmailForSelected}
                      disabled={generatingSingle || bulkStatus.inProgress}
                      className="px-3 py-1.5 bg-[#f5f2e5] hover:bg-[#eae7d9] border border-card-border text-stone-900 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {generatingSingle ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCw className="w-3 h-3" />}
                      Regenerate
                    </button>
                  </div>

                  <button
                    onClick={sendSelectedEmail}
                    disabled={sendingSingle || bulkStatus.inProgress}
                    className="px-4 py-1.5 bg-primary hover:bg-primary/95 text-white rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50 hover:scale-[1.02]"
                  >
                    {sendingSingle ? <Loader2 className="w-3 h-3 animate-spin text-white" /> : <Send className="w-3 h-3 text-white" />}
                    Send Email
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

      </div>

      {/* ==================== GLOBAL OUTREACH MODALS ==================== */}

      {/* MODAL: VIEW TEXT SOURCE CONTEXT */}
      {mounted && viewingContext && createPortal(
        <div className="fixed inset-0 z-99999 bg-black/40 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white border border-stone-200/90 shadow-2xl rounded-3xl w-full max-w-xl overflow-hidden animate-scale-in">
            <div className="px-6 py-5 border-b border-stone-200 bg-stone-50/80 flex items-center justify-between">
              <h3 className="text-lg font-black text-stone-900 tracking-tight flex items-center gap-2">
                <Eye className="w-5 h-5 text-primary" /> Extracted PDF Context
              </h3>
              <button
                onClick={() => setViewingContext(null)}
                className="p-1.5 rounded-full hover:bg-stone-200/70 text-stone-500 hover:text-stone-900 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 bg-white">
              <p className="text-xs font-medium text-stone-600">
                Here is the snippet of text extracted surrounding the email address. The AI uses this context to write personalized pitches.
              </p>
              <div className="bg-stone-900 border border-stone-800 p-4.5 rounded-2xl text-xs leading-relaxed text-stone-200 font-mono max-h-64 overflow-y-auto shadow-inner select-text">
                {viewingContext}
              </div>
            </div>
            <div className="px-6 py-4 border-t border-stone-200 bg-stone-50/80 flex items-center justify-end">
              <button
                onClick={() => setViewingContext(null)}
                className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
              >
                Close Window
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Advanced Filters Modal */}
      {mounted && isAdvancedFiltersOpen && createPortal(
        <div className="fixed inset-0 z-99999 flex items-center justify-center bg-black/40 backdrop-blur-md p-4 animate-fade-in">
          <div className="bg-white border border-stone-200/90 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-in">
            <div className="px-6 py-5 border-b border-stone-200 flex items-center justify-between bg-stone-50/80">
              <h2 className="text-lg font-black text-stone-900 tracking-tight flex items-center gap-2">
                <Filter className="w-5 h-5 text-primary" /> Advanced Filters
              </h2>
              <button
                onClick={() => setIsAdvancedFiltersOpen(false)}
                className="p-1.5 rounded-full hover:bg-stone-200/70 text-stone-500 hover:text-stone-900 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 bg-white">
              {/* Target Roles (Multi-select simulation) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-800 uppercase tracking-wider">Target Roles</label>
                  {filterRoles.length > 0 && (
                    <button
                      onClick={() => setFilterRoles([])}
                      className="text-[10px] font-bold text-primary hover:text-primary/80 uppercase tracking-wider cursor-pointer"
                    >
                      Clear Selection
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search specific roles..."
                    value={roleSearchQuery}
                    onChange={(e) => setRoleSearchQuery(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-200 text-stone-900 placeholder:text-stone-400 pl-9 pr-3 py-2 rounded-xl text-xs font-medium focus:bg-white focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1 max-h-48 overflow-y-auto p-1 custom-scrollbar border border-stone-200 rounded-xl bg-stone-50/50 shadow-2xs">
                  {Array.from(new Set(contacts.map(c => c.role || 'Unknown')))
                    .filter(role => role.toLowerCase().includes(roleSearchQuery.toLowerCase()))
                    .sort()
                    .map(role => (
                      <label
                        key={role}
                        className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white border border-transparent hover:border-stone-200 cursor-pointer transition-colors group"
                      >
                        <div className={`w-4 h-4 rounded-sm border flex items-center justify-center transition-colors ${filterRoles.includes(role) ? 'bg-primary border-primary' : 'border-stone-300 bg-white group-hover:border-primary'}`}>
                          {filterRoles.includes(role) && <Check className="w-3 h-3 text-white" />}
                        </div>
                        <span className="text-xs font-semibold text-stone-700 select-none flex-1 truncate">{role}</span>
                        <input
                          type="checkbox"
                          className="hidden"
                          checked={filterRoles.includes(role)}
                          onChange={() => {
                            if (filterRoles.includes(role)) {
                              setFilterRoles(filterRoles.filter(r => r !== role));
                            } else {
                              setFilterRoles([...filterRoles, role]);
                            }
                          }}
                        />
                      </label>
                    ))}
                  {contacts.length === 0 && <span className="text-xs text-stone-400 italic p-2">No roles available (list empty)</span>}
                  {contacts.length > 0 && Array.from(new Set(contacts.map(c => c.role || 'Unknown'))).filter(role => role.toLowerCase().includes(roleSearchQuery.toLowerCase())).length === 0 && (
                    <span className="text-xs text-stone-400 italic p-2">No roles match your search.</span>
                  )}
                </div>
              </div>

              {/* Date Range */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-stone-800 uppercase tracking-wider">Extraction Date Range</label>
                <div className="flex items-center gap-3">
                  <div className="flex-1 space-y-1">
                    <span className="text-[10px] font-bold text-stone-500 uppercase">From</span>
                    <input
                      type="date"
                      value={filterStartDate}
                      onChange={e => setFilterStartDate(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 text-stone-900 px-3 py-2 rounded-xl text-xs font-medium focus:bg-white focus:border-primary transition-all outline-none"
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <span className="text-[10px] font-bold text-stone-500 uppercase">To</span>
                    <input
                      type="date"
                      value={filterEndDate}
                      onChange={e => setFilterEndDate(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 text-stone-900 px-3 py-2 rounded-xl text-xs font-medium focus:bg-white focus:border-primary transition-all outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Send Attempts */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-stone-800 uppercase tracking-wider">Send Attempts</label>
                <div className="grid grid-cols-4 gap-2">
                  {['all', '0', '1-3', '4+'].map(val => (
                    <button
                      key={val}
                      onClick={() => setFilterSendAttempts(val)}
                      className={`py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${filterSendAttempts === val ? 'bg-primary border-primary text-white shadow-xs' : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'}`}
                    >
                      {val === 'all' ? 'Any' : val}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-stone-200 bg-stone-50/80 flex items-center justify-between gap-3">
              <button
                onClick={() => {
                  setFilterStartDate('');
                  setFilterEndDate('');
                  setFilterRoles([]);
                  setFilterSendAttempts('all');
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-stone-500 hover:text-stone-800 transition-colors cursor-pointer"
              >
                Clear Filters
              </button>
              <button
                onClick={() => setIsAdvancedFiltersOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-md shadow-primary/20 transition-all flex-1 cursor-pointer"
              >
                Apply Filters ({filteredContacts.length} results)
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: ADD / EDIT LEAD */}
      {mounted && (showAddModal || showEditModal) && createPortal(
        <div className="fixed inset-0 z-99999 bg-black/40 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white border border-stone-200/90 shadow-2xl rounded-3xl w-full max-w-md overflow-hidden animate-scale-in">
            <div className="px-6 py-5 border-b border-stone-200 bg-stone-50/80 flex items-center justify-between">
              <h3 className="text-lg font-black text-stone-900 tracking-tight flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-primary" />
                {showAddModal ? 'Add Recruiter Lead' : 'Edit Recruiter Details'}
              </h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setShowEditModal(false);
                }}
                className="p-1.5 rounded-full hover:bg-stone-200/70 text-stone-500 hover:text-stone-900 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={showAddModal ? handleAddSubmit : handleEditSubmit}>
              <div className="p-6 space-y-4.5 bg-white">
                <div>
                  <label className="block text-[11px] font-extrabold text-stone-800 uppercase tracking-wider mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    multiple
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value.trim() })}
                    placeholder="recruiter@company.com"
                    className="w-full bg-stone-50 border border-stone-200 text-stone-900 placeholder:text-stone-400 font-medium px-4 py-2.5 rounded-xl text-sm focus:bg-white focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold text-stone-800 uppercase tracking-wider mb-1.5">
                    Company Name
                  </label>
                  <input
                    type="text"
                    value={formData.company}
                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    placeholder="Company name"
                    className="w-full bg-stone-50 border border-stone-200 text-stone-900 placeholder:text-stone-400 font-medium px-4 py-2.5 rounded-xl text-sm focus:bg-white focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold text-stone-800 uppercase tracking-wider mb-1.5">
                    Recruiter Name
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Recruiter name"
                    className="w-full bg-stone-50 border border-stone-200 text-stone-900 placeholder:text-stone-400 font-medium px-4 py-2.5 rounded-xl text-sm focus:bg-white focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold text-stone-800 uppercase tracking-wider mb-1.5">
                    Target Job Role
                  </label>
                  <input
                    type="text"
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    placeholder="e.g. Associate System Engineer, Full Stack Engineer"
                    className="w-full bg-stone-50 border border-stone-200 text-stone-900 placeholder:text-stone-400 font-medium px-4 py-2.5 rounded-xl text-sm focus:bg-white focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                  />
                  <p className="text-[11px] font-medium text-stone-500 mt-1.5">
                    Enter the candidate position (e.g. SDE, Fullstack). Do not enter HR or recruiter titles.
                  </p>
                </div>

                {modalMessage.text && (
                  <div className={`p-3.5 rounded-xl text-xs font-semibold flex items-start gap-2.5 shadow-2xs ${modalMessage.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{modalMessage.text}</span>
                  </div>
                )}
              </div>

              <div className="px-6 py-4 border-t border-stone-200 bg-stone-50/80 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setShowEditModal(false);
                  }}
                  className="px-4.5 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-md shadow-primary/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {modalLoading && <Loader2 className="w-4 h-4 animate-spin text-white" />}
                  {showAddModal ? 'Create Lead' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Custom Confirmation & Alert Modal */}
      <ConfirmModal {...modalState} onCancel={closeModal} />

    </div>
  );
}
export default function ContactsWorkspacePage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-100">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    }>
      <ContactsWorkspaceContent />
    </Suspense>
  );
}
