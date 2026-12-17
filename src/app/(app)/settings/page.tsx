'use client';

import { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'next/navigation';
import { useAppStore } from '@/store/appStore';
import {
  User,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
  Save,
  Plus,
  Trash2,
  Edit2,
  Link2,
  Briefcase,
  Globe,
  Check,
  Sparkles,
  Target,
  Layers,
  Sparkle,
  Eye,
  ChevronDown,
  ChevronUp,
  Database,
  RefreshCw,
  Mail,
  Phone,
  X,
  Search,
  Clock
} from 'lucide-react';
import AISelector from '@/components/AISelector';
import HighlightedTextarea, { renderBracketHighlights } from '@/components/HighlightedTextarea';
import RoleTemplateModal, { type RoleTemplateDraft } from '@/components/modals/RoleTemplateModal';
import ConfirmModal from '@/components/ConfirmModal';
import { isHRRole, isNonTechnicalOrHr, classifyRoleCategory, normalizeRoleLiteralKey } from '@/lib/roleUtils';

const PHONE_COUNTRIES = [
  { code: '+91', name: 'India', flag: '🇮🇳' },
  { code: '+1', name: 'USA / Canada', flag: '🇺🇸' },
  { code: '+44', name: 'United Kingdom', flag: '🇬🇧' },
  { code: '+971', name: 'UAE', flag: '🇦🇪' },
  { code: '+65', name: 'Singapore', flag: '🇸🇬' },
  { code: '+49', name: 'Germany', flag: '🇩🇪' },
  { code: '+61', name: 'Australia', flag: '🇦🇺' },
  { code: '+353', name: 'Ireland', flag: '🇮🇪' },
  { code: '+31', name: 'Netherlands', flag: '🇳🇱' },
  { code: '+33', name: 'France', flag: '🇫🇷' },
  { code: '+81', name: 'Japan', flag: '🇯🇵' },
];

const formatPhoneNumber = (digits: string, countryCode: string): string => {
  const clean = digits.replace(/\D/g, '');
  if (!clean) return '';
  if (countryCode === '+91') {
    // 5-5 split: 98765 43210
    if (clean.length <= 5) return clean;
    return `${clean.slice(0, 5)} ${clean.slice(5, 10)}`;
  }
  if (countryCode === '+1') {
    // 3-3-4 split: 987 654 3210
    if (clean.length <= 3) return clean;
    if (clean.length <= 6) return `${clean.slice(0, 3)} ${clean.slice(3, 6)}`;
    return `${clean.slice(0, 3)} ${clean.slice(3, 6)} ${clean.slice(6, 10)}`;
  }
  if (clean.length <= 4) return clean;
  if (clean.length <= 8) return `${clean.slice(0, 4)} ${clean.slice(4, 8)}`;
  return `${clean.slice(0, 4)} ${clean.slice(4, 8)} ${clean.slice(8, 12)}`;
};

const VALID_SETTINGS_TABS = ['profile', 'bio', 'links', 'template', 'roleTemplates'] as const;
type SettingsTab = typeof VALID_SETTINGS_TABS[number];
const SETTINGS_TAB_STORAGE_KEY = 'outreach_settings_active_tab';

function SettingsContent() {
  const searchParams = useSearchParams();
  const tabParam = searchParams?.get('tab') as SettingsTab | null;
  const catParam = searchParams?.get('category');

  const { profile: storeProfile, loadProfile, loadContacts, setProfile: setStoreProfile, primaryAI, contacts } = useAppStore();

  // Wizard Steps State: 'profile' (Step 1), 'bio' (Step 2), 'links' (Step 3), 'template' (Step 4), 'roleTemplates' (Step 5)
  const initialTab: SettingsTab = (tabParam && VALID_SETTINGS_TABS.includes(tabParam))
    ? tabParam
    : 'profile';
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);

  // Form states
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    phone: '',
    phoneCountryCode: '+91',
    phoneNumber: '',
    bio: '',
    targetRole: '',
    resumeName: '',
    hasResume: false,
    defaultSubject: '',
    defaultTemplate: '',
    hasGmailConnected: false,
    authProvider: 'google'
  });
  const [isCustomCode, setIsCustomCode] = useState(false);
  const [customCountryCode, setCustomCountryCode] = useState('+91');
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [phoneSnapshot, setPhoneSnapshot] = useState<{
    number: string;
    code: string;
    isCustom: boolean;
    customCode: string;
  } | null>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const [isConnectingGmail, setIsConnectingGmail] = useState(false);
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const countryDropdownRef = useRef<HTMLDivElement>(null);
  const phoneSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  const schedulePhoneSave = (cleanNum: string, activeCode: string) => {
    if (phoneSaveTimerRef.current) clearTimeout(phoneSaveTimerRef.current);
    phoneSaveTimerRef.current = setTimeout(async () => {
      try {
        const formData = new FormData();
        formData.append('name', profile.name || storeProfile?.name || '');
        formData.append('email', profile.email || storeProfile?.email || '');
        formData.append('phone', cleanNum ? `${activeCode} ${cleanNum}`.trim() : '');
        formData.append('phoneCountryCode', activeCode);
        formData.append('phoneNumber', cleanNum.replace(/\D/g, ''));
        formData.append('bio', profile.bio || storeProfile?.bio || '');
        formData.append('targetRole', profile.targetRole || storeProfile?.targetRole || '');
        formData.append('defaultSubject', profile.defaultSubject || storeProfile?.defaultSubject || '');
        formData.append('defaultTemplate', profile.defaultTemplate || storeProfile?.defaultTemplate || '');
        formData.append('links', JSON.stringify(links.map(({ label, url }) => ({ label, url }))));
        if (resumeFile) formData.append('file', resumeFile);

        const res = await fetch('/api/settings', { method: 'POST', body: formData });
        if (res.ok) {
          const data = await res.json();
          setStoreProfile(data.profile);
        }
      } catch (err) {
        console.error('Debounced phone auto-save error:', err);
      }
    }, 350);
  };

  const applyLocalPhoneDraft = (digits: string, activeCode: string) => {
    const rawDigits = digits.replace(/\D/g, '').slice(0, 15);
    const formatted = formatPhoneNumber(rawDigits, activeCode);
    const fullPhone = formatted ? `${activeCode} ${formatted}`.trim() : '';

    setProfile(prev => ({
      ...prev,
      phoneNumber: formatted,
      phoneCountryCode: activeCode,
      phone: fullPhone
    }));
  };

  const updatePhoneStateAndSave = (digits: string, activeCode: string) => {
    const rawDigits = digits.replace(/\D/g, '').slice(0, 15);
    const formatted = formatPhoneNumber(rawDigits, activeCode);
    const fullPhone = formatted ? `${activeCode} ${formatted}`.trim() : '';

    setProfile(prev => ({
      ...prev,
      phoneNumber: formatted,
      phoneCountryCode: activeCode,
      phone: fullPhone
    }));

    // Synchronously update Zustand store so it writes to localStorage immediately
    if (storeProfile) {
      setStoreProfile({
        ...storeProfile,
        phoneNumber: formatted,
        phoneCountryCode: activeCode,
        phone: fullPhone
      });
    }

    schedulePhoneSave(formatted, activeCode);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (countryDropdownRef.current && !countryDropdownRef.current.contains(event.target as Node)) {
        setIsCountryDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeCountry = useMemo(() => {
    if (isCustomCode) {
      return { code: customCountryCode || '+', name: 'Custom Code', flag: '🌍' };
    }
    return PHONE_COUNTRIES.find(c => c.code === profile.phoneCountryCode) || PHONE_COUNTRIES[0];
  }, [isCustomCode, customCountryCode, profile.phoneCountryCode]);

  const filteredCountries = useMemo(() => {
    if (!countrySearch.trim()) return PHONE_COUNTRIES;
    const q = countrySearch.toLowerCase().trim();
    return PHONE_COUNTRIES.filter(c => c.name.toLowerCase().includes(q) || c.code.includes(q));
  }, [countrySearch]);

  const handleStartEditPhone = () => {
    setPhoneSnapshot({
      number: profile.phoneNumber,
      code: profile.phoneCountryCode,
      isCustom: isCustomCode,
      customCode: customCountryCode
    });
    setIsEditingPhone(true);
    setTimeout(() => phoneInputRef.current?.focus(), 0);
  };

  const handleCancelEditPhone = () => {
    if (phoneSnapshot) {
      setIsCustomCode(phoneSnapshot.isCustom);
      setCustomCountryCode(phoneSnapshot.customCode);
      const activeCode = phoneSnapshot.isCustom ? phoneSnapshot.customCode : phoneSnapshot.code;
      const fullPhone = phoneSnapshot.number ? `${activeCode} ${phoneSnapshot.number}`.trim() : '';
      setProfile(prev => ({
        ...prev,
        phoneNumber: phoneSnapshot.number,
        phoneCountryCode: phoneSnapshot.code,
        phone: fullPhone
      }));
    }
    setIsCountryDropdownOpen(false);
    setIsEditingPhone(false);
  };

  const handleSaveEditPhone = () => {
    const activeCode = isCustomCode ? customCountryCode : profile.phoneCountryCode;
    updatePhoneStateAndSave(profile.phoneNumber, activeCode);
    setIsCountryDropdownOpen(false);
    setIsEditingPhone(false);
  };

  const handleSelectCountry = (country: typeof PHONE_COUNTRIES[0]) => {
    setIsCustomCode(false);
    setIsCountryDropdownOpen(false);
    setCountrySearch('');
    applyLocalPhoneDraft(profile.phoneNumber, country.code);
  };

  const handleSelectCustom = () => {
    setIsCustomCode(true);
    setIsCountryDropdownOpen(false);
    setCountrySearch('');
    applyLocalPhoneDraft(profile.phoneNumber, customCountryCode);
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const activeCode = isCustomCode ? customCountryCode : profile.phoneCountryCode;
    applyLocalPhoneDraft(e.target.value, activeCode);
  };

  const handlePhoneKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSaveEditPhone();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      handleCancelEditPhone();
      return;
    }
    if (
      !/^[0-9]$/.test(e.key) &&
      !['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key) &&
      !e.ctrlKey &&
      !e.metaKey
    ) {
      e.preventDefault();
    }
  };

  const handlePhonePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData('text');
    const activeCode = isCustomCode ? customCountryCode : profile.phoneCountryCode;
    applyLocalPhoneDraft(pasteData, activeCode);
  };

  const handleConnectGmail = async (action: 'connect' | 'disconnect') => {
    setIsConnectingGmail(true);
    setProfileMessage({ text: '', type: '' });
    if (action === 'connect') {
      window.location.href = '/api/auth/google/login';
      return;
    }
    try {
      const res = await fetch('/api/settings/gmail-connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      const data = await res.json();
      if (res.ok) {
        setProfile(prev => ({
          ...prev,
          hasGmailConnected: data.hasGmailConnected,
          authProvider: data.authProvider
        }));
        if (storeProfile) {
          setStoreProfile({
            ...storeProfile,
            hasGmailConnected: data.hasGmailConnected,
            authProvider: data.authProvider
          });
        }
        window.dispatchEvent(new Event('profileUpdated'));
        setProfileMessage({ text: data.message, type: 'success' });
      } else {
        setProfileMessage({ text: data.error || 'Failed to disconnect Gmail', type: 'error' });
      }
    } catch (err: any) {
      setProfileMessage({ text: err.message || 'Error disconnecting Gmail', type: 'error' });
    } finally {
      setIsConnectingGmail(false);
    }
  };

  const [links, setLinks] = useState<{ label: string; url: string; preset?: boolean }[]>([]);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ text: '', type: '' });
  const [mounted, setMounted] = useState(false);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [generatingTemplate, setGeneratingTemplate] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    if (profileMessage.text && profileMessage.type === 'success') {
      toastTimeoutRef.current = setTimeout(() => {
        setProfileMessage({ text: '', type: '' });
      }, 5000);
    }
  }, [profileMessage]);

  // Role Templates State
  const [resumeTemplates, setResumeTemplates] = useState<{
    id: string;
    name: string;
    roleCategory: string;
    subject?: string;
    template?: string;
    resumeName?: string;
    isDefault?: boolean;
    bioHook?: string;
    createdAt?: string;
    updatedAt?: string;
  }[]>([]);

  const getTemplateTimestampMs = (tpl: { createdAt?: string; updatedAt?: string; id?: string }): number => {
    const raw = tpl.updatedAt || tpl.createdAt;
    if (raw) {
      const ms = new Date(raw).getTime();
      if (!Number.isNaN(ms)) return ms;
    }
    const idStr = String(tpl.id || '').trim();
    if (/^\d{13}$/.test(idStr)) return Number(idStr);
    return 0;
  };

  /**
   * Formats card activity metadata: shows "Last changed ..." when edited after
   * creation, or "Added ..." when untouched since initial creation.
   */
  const formatTemplateTimestampLabel = (tpl: { createdAt?: string; updatedAt?: string; id?: string }): string => {
    const updatedMs = tpl.updatedAt ? new Date(tpl.updatedAt).getTime() : NaN;
    const hasUpdate = !Number.isNaN(updatedMs) && updatedMs > 0;
    const ms = hasUpdate ? updatedMs : getTemplateTimestampMs(tpl);
    if (!ms) return '';
    const d = new Date(ms);
    const now = new Date();
    const timeStr = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const prefix = hasUpdate ? 'Last changed' : 'Added';
    if (d.toDateString() === now.toDateString()) {
      return `${prefix} Today, ${timeStr}`;
    }
    const dateStr = d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {})
    });
    return `${prefix} ${dateStr}, ${timeStr}`;
  };

  const sortedResumeTemplates = useMemo(
    () => [...resumeTemplates].sort((a, b) => getTemplateTimestampMs(b) - getTemplateTimestampMs(a)),
    [resumeTemplates]
  );
  const [expandedTplId, setExpandedTplId] = useState<string | null>(null);
  const [pendingDeleteTemplate, setPendingDeleteTemplate] = useState<{
    id: string;
    name: string;
    roleCategory: string;
  } | null>(null);
  const [roleModalState, setRoleModalState] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    initialTemplate: RoleTemplateDraft | null;
  }>({ isOpen: false, mode: 'create', initialTemplate: null });

  const [isRefreshingDbRoles, setIsRefreshingDbRoles] = useState(false);

  const handleRefreshDbRoles = async () => {
    setIsRefreshingDbRoles(true);
    await Promise.all([
      loadContacts(),
      new Promise((resolve) => setTimeout(resolve, 600))
    ]);
    setIsRefreshingDbRoles(false);
  };

  // Dynamically derive canonical Quick Select role categories from valid contact roles in the DB
  const detectedDbRoles = useMemo(() => {
    if (!contacts || contacts.length === 0) return [];
    const rolesMap: Record<string, { role: string; count: number }> = {};

    for (const c of contacts) {
      const category = classifyRoleCategory(c.role);
      if (category) {
        const key = category.toLowerCase().trim();
        if (!rolesMap[key]) {
          rolesMap[key] = { role: category, count: 0 };
        }
        rolesMap[key].count += 1;
      }
    }

    return Object.values(rolesMap).sort((a, b) => b.count - a.count);
  }, [contacts]);

  // Load from store on mount - force fresh DB load so credentials & phone never disappear
  useEffect(() => {
    loadProfile(true);
    loadContacts();
  }, []);

  // Check URL query parameters and localStorage reactively for persistent tab navigation and OAuth callback messages
  useEffect(() => {
    if (tabParam && VALID_SETTINGS_TABS.includes(tabParam)) {
      setActiveTab(tabParam);
      try {
        localStorage.setItem(SETTINGS_TAB_STORAGE_KEY, tabParam);
      } catch { }
    } else if (typeof window !== 'undefined') {
      try {
        const savedTab = localStorage.getItem(SETTINGS_TAB_STORAGE_KEY) as SettingsTab | null;
        if (savedTab && VALID_SETTINGS_TABS.includes(savedTab)) {
          setActiveTab(savedTab);
          const url = new URL(window.location.href);
          url.searchParams.set('tab', savedTab);
          window.history.replaceState(null, '', url.pathname + url.search);
        }
      } catch { }
    }

    if (catParam) {
      setRoleModalState({
        isOpen: true,
        mode: 'create',
        initialTemplate: {
          roleCategory: catParam,
          name: `${catParam} Resume Template`,
          subject: `${catParam} Role Opportunity - ${profile.name || 'Mannat Gupta'}`,
          template: ''
        }
      });
    }
    const gmailConnectedParam = searchParams?.get('gmail_connected');
    const errorParam = searchParams?.get('error');
    if (gmailConnectedParam === 'true') {
      setProfileMessage({ text: 'Gmail account successfully authorized & connected via Google OAuth 2.0!', type: 'success' });
      loadProfile();
    } else if (errorParam) {
      setProfileMessage({ text: `Google OAuth Error: ${errorParam}`, type: 'error' });
    }
  }, [tabParam, catParam, searchParams]);

  // Sync local form from store when store data is ready
  useEffect(() => {
    if (storeProfile) {
      let rawCode = storeProfile.phoneCountryCode || '+91';
      let rawDigits = (storeProfile.phoneNumber || '').replace(/\D/g, '');

      // Robust fallback: If phoneNumber is empty but storeProfile.phone has value
      if (!rawDigits && storeProfile.phone) {
        const parts = storeProfile.phone.trim().split(/\s+/);
        if (parts.length > 1 && parts[0].startsWith('+')) {
          rawCode = parts[0];
          rawDigits = parts.slice(1).join('').replace(/\D/g, '');
        } else {
          rawDigits = storeProfile.phone.replace(/\D/g, '');
        }
      }

      const knownCodes = ['+91', '+1', '+44', '+971', '+65', '+49', '+61', '+353', '+31', '+33', '+81'];
      const isCustom = !knownCodes.includes(rawCode);
      setIsCustomCode(isCustom);
      if (isCustom) setCustomCountryCode(rawCode);

      const formattedNum = formatPhoneNumber(rawDigits, rawCode);

      setProfile({
        name: storeProfile.name || '',
        email: storeProfile.email || '',
        phone: formattedNum ? `${rawCode} ${formattedNum}`.trim() : (storeProfile.phone || ''),
        phoneCountryCode: rawCode,
        phoneNumber: formattedNum,
        bio: storeProfile.bio || '',
        targetRole: storeProfile.targetRole || '',
        resumeName: storeProfile.resumeName || '',
        hasResume: !!storeProfile.hasResume,
        defaultSubject: storeProfile.defaultSubject || '',
        defaultTemplate: storeProfile.defaultTemplate || '',
        hasGmailConnected: !!storeProfile.hasGmailConnected,
        authProvider: storeProfile.authProvider || 'google'
      });
      const presetsList = ['GitHub', 'LinkedIn', 'Portfolio', 'Website', 'Twitter', 'LeetCode'];
      setLinks(
        (storeProfile.links || []).map(l => ({
          ...l,
          preset: presetsList.includes(l.label),
        }))
      );
      if (storeProfile.resumeTemplates) {
        setResumeTemplates(storeProfile.resumeTemplates);
      }
    }
  }, [storeProfile]);

  const handleTabChange = (nextTab: SettingsTab) => {
    // Auto-save silently when switching steps so no entered credentials are lost
    if (activeTab === 'profile') {
      handleSilentSave();
    }

    // Determine the step indices for comparison
    const currentIdx = VALID_SETTINGS_TABS.indexOf(activeTab);
    const nextIdx = VALID_SETTINGS_TABS.indexOf(nextTab);

    // Only validate if moving forward
    if (nextIdx > currentIdx) {
      if (nextIdx >= 1) { // Moving to bio or further
        if (!profile.name.trim() || !profile.email.trim() || !profile.phoneNumber.trim()) {
          setProfileMessage({ text: 'Full Name, Primary Email and Contact Phone Number are required fields.', type: 'error' });
          return;
        }
      }
      if (nextIdx >= 2) { // Moving to links or further
        if (!profile.bio.trim() || !profile.targetRole.trim()) {
          setProfileMessage({ text: 'Biography details and Target Job Role are required.', type: 'error' });
          return;
        }
        if (isHRRole(profile.targetRole)) {
          setProfileMessage({ text: 'Target Job Role must be a technical candidate role (e.g. Full Stack & AI Engineer, Backend Engineer, Frontend Developer), not an HR or Recruiter title.', type: 'error' });
          return;
        }
      }
    }
    setProfileMessage({ text: '', type: '' });
    setActiveTab(nextTab);

    // Persist active tab across page reloads in URL and localStorage
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(SETTINGS_TAB_STORAGE_KEY, nextTab);
        const url = new URL(window.location.href);
        url.searchParams.set('tab', nextTab);
        window.history.replaceState(null, '', url.pathname + url.search);
      } catch { }
    }
  };

  /**
   * Deduplicate saved role templates strictly by literal role title rather than
   * broad analytics buckets so specialized tracks (e.g. "MERN Stack Developer")
   * can coexist alongside "Fullstack Engineer".
   */
  const normalizeCategoryKey = (cat?: string): string => normalizeRoleLiteralKey(cat);

  const quickSelectCategoryList = useMemo(() => {
    return detectedDbRoles.length > 0
      ? detectedDbRoles.map(({ role }) => role)
      : [
        'Backend Engineer',
        'Frontend Developer',
        'Fullstack Engineer',
        'DevOps & Cloud Engineer',
        'AI & Data Engineer',
        'Mobile Developer',
        'QA & Test Engineer'
      ];
  }, [detectedDbRoles]);

  const handleOpenCreateRoleModal = () => {
    const firstAvailableCategory =
      quickSelectCategoryList.find(
        (cat) => !resumeTemplates.some((t) => normalizeCategoryKey(t.roleCategory) === normalizeCategoryKey(cat))
      ) || '';
    setRoleModalState({
      isOpen: true,
      mode: 'create',
      initialTemplate: {
        roleCategory: firstAvailableCategory,
        name: firstAvailableCategory ? `${firstAvailableCategory} Resume Template` : '',
        subject: firstAvailableCategory
          ? `${firstAvailableCategory} Role Opportunity - ${profile.name || 'Mannat Gupta'}`
          : '',
        template: ''
      }
    });
  };

  const handleOpenEditRoleModal = (tpl: any) => {
    const defaultRoleSubject = tpl.roleCategory
      ? `${tpl.roleCategory} Role Opportunity - ${profile.name || 'Mannat Gupta'}`
      : '';
    setRoleModalState({
      isOpen: true,
      mode: 'edit',
      initialTemplate: {
        id: tpl.id,
        name: tpl.name || '',
        roleCategory: tpl.roleCategory || 'Backend',
        subject: tpl.subject?.trim() || defaultRoleSubject,
        template: tpl.template || tpl.bioHook || ''
      }
    });
  };

  const handleSaveRoleTemplateFromModal = async (
    draft: RoleTemplateDraft
  ): Promise<{ ok: boolean; error?: string }> => {
    const finalCategory = draft.roleCategory.trim();
    if (!finalCategory) {
      return {
        ok: false,
        error: 'Please enter or select a new Role Category.'
      };
    }
    const finalName = draft.name.trim() || `${finalCategory} Email & Resume Template`;
    const finalSubject =
      draft.subject.trim() || `${finalCategory} Role Opportunity - ${profile.name || 'Mannat Gupta'}`;
    const finalTemplate = draft.template.trim();

    if (isNonTechnicalOrHr(finalCategory)) {
      return {
        ok: false,
        error:
          'Targeted resume templates are meant for candidate tech roles (e.g. Backend, Frontend, Fullstack, AI/ML, DevOps), not HR or Recruiter titles.'
      };
    }

    const duplicate = resumeTemplates.find(
      (t) => t.id !== draft.id && normalizeCategoryKey(t.roleCategory) === normalizeCategoryKey(finalCategory)
    );
    if (duplicate) {
      return {
        ok: false,
        error: `"${duplicate.roleCategory}" is already added. Close this modal and click Edit on that saved template card to update it.`
      };
    }

    const targetId = draft.id;

    let updatedTemplates;
    if (targetId) {
      const changeIso = new Date().toISOString();
      updatedTemplates = resumeTemplates.map((t) => {
        if (t.id !== targetId) return t;
        const hasChanges =
          finalName !== (t.name || '').trim() ||
          finalCategory !== (t.roleCategory || '').trim() ||
          finalSubject !== (t.subject || '').trim() ||
          finalTemplate !== (t.template || t.bioHook || '').trim() ||
          Boolean(resumeFile);
        return {
          ...t,
          name: finalName,
          roleCategory: finalCategory,
          subject: finalSubject,
          template: finalTemplate,
          bioHook: finalTemplate,
          resumeName: resumeFile ? resumeFile.name : t.resumeName || 'Default Resume',
          createdAt: t.createdAt || (/^\d{13}$/.test(String(t.id)) ? new Date(Number(t.id)).toISOString() : undefined),
          updatedAt: hasChanges ? changeIso : t.updatedAt
        };
      });
    } else {
      const nowMs = Date.now();
      updatedTemplates = [
        {
          id: nowMs.toString(),
          name: finalName,
          roleCategory: finalCategory,
          subject: finalSubject,
          template: finalTemplate,
          resumeName: resumeFile ? resumeFile.name : profile.resumeName || 'Default Resume',
          bioHook: finalTemplate,
          createdAt: new Date(nowMs).toISOString(),
          updatedAt: ''
        },
        ...resumeTemplates
      ];
    }

    try {
      const formData = new FormData();
      formData.append('name', profile.name);
      formData.append('email', profile.email);
      formData.append('phone', profile.phone || '');
      formData.append('phoneCountryCode', profile.phoneCountryCode || '+91');
      formData.append('phoneNumber', profile.phoneNumber || '');
      formData.append('bio', profile.bio);
      formData.append('targetRole', profile.targetRole);
      formData.append('defaultSubject', profile.defaultSubject || '');
      formData.append('defaultTemplate', profile.defaultTemplate || '');
      formData.append('links', JSON.stringify(links.map(({ label, url }) => ({ label, url }))));
      formData.append('resumeTemplates', JSON.stringify(updatedTemplates));
      if (resumeFile) formData.append('file', resumeFile);

      const res = await fetch('/api/settings', { method: 'POST', body: formData });
      if (res.ok) {
        const data = await res.json();
        setResumeTemplates(updatedTemplates);
        setStoreProfile(data.profile);
        setProfileMessage({
          text: targetId
            ? `Updated "${finalName}" successfully!`
            : `Targeted Role Template "${finalName}" saved successfully!`,
          type: 'success'
        });
        return { ok: true };
      }
      const errData = await res.json().catch(() => ({}));
      return { ok: false, error: errData.error || 'Failed to save role template' };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Failed to save role template' };
    }
  };

  const handleDeleteRoleTemplate = async (id: string) => {
    const updated = resumeTemplates.filter(t => t.id !== id);
    setResumeTemplates(updated);
    if (expandedTplId === id) {
      setExpandedTplId(null);
    }

    try {
      const cleanNum = (profile.phoneNumber || '').replace(/\D/g, '');
      const activeCode = profile.phoneCountryCode || '+91';
      const cleanPhone = cleanNum ? `${activeCode} ${cleanNum}`.trim() : (profile.phone || '');

      const formData = new FormData();
      formData.append('name', profile.name);
      formData.append('email', profile.email);
      formData.append('phone', cleanPhone);
      formData.append('phoneCountryCode', activeCode);
      formData.append('phoneNumber', cleanNum);
      formData.append('bio', profile.bio);
      formData.append('targetRole', profile.targetRole);
      formData.append('defaultSubject', profile.defaultSubject || '');
      formData.append('defaultTemplate', profile.defaultTemplate || '');
      formData.append('links', JSON.stringify(links.map(({ label, url }) => ({ label, url }))));
      formData.append('resumeTemplates', JSON.stringify(updated));

      const res = await fetch('/api/settings', { method: 'POST', body: formData });
      if (res.ok) {
        const data = await res.json();
        setStoreProfile(data.profile);
        setProfileMessage({ text: 'Targeted template deleted.', type: 'success' });
      }
    } catch (err) {
      console.error('Delete template failed:', err);
    }
  };

  const handleGenerateTemplate = async () => {
    if (!profile.bio.trim() || !profile.targetRole.trim()) {
      setProfileMessage({ text: 'Please fill in Biography and Target Role first.', type: 'error' });
      return;
    }
    setGeneratingTemplate(true);
    setProfileMessage({ text: '', type: '' });
    try {
      const res = await fetch('/api/generate-default-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bio: profile.bio,
          targetRole: profile.targetRole,
          primaryAI,
          name: profile.name,
          phone: profile.phone || '',
          links: links
        })
      });
      const data = await res.json();
      if (res.ok && data.template) {
        const newSubject = data.subject || profile.defaultSubject;
        const newTemplate = data.template;

        setProfile(prev => ({
          ...prev,
          defaultSubject: newSubject,
          defaultTemplate: newTemplate
        }));

        // Auto-save
        try {
          const formData = new FormData();
          formData.append('name', profile.name);
          formData.append('email', profile.email);
          formData.append('bio', profile.bio);
          formData.append('targetRole', profile.targetRole);
          formData.append('defaultSubject', newSubject);
          formData.append('defaultTemplate', newTemplate);
          formData.append('links', JSON.stringify(links.map(({ label, url }) => ({ label, url }))));

          const saveRes = await fetch('/api/settings', { method: 'POST', body: formData });
          if (saveRes.ok) {
            const saveData = await saveRes.json();
            setProfileMessage({ text: 'Default template generated and auto-saved successfully!', type: 'success' });
            window.dispatchEvent(new Event('profileUpdated'));
            setStoreProfile(saveData.profile);
            console.log('[handleGenerateTemplate] Auto-save SUCCESS! Template length:', saveData.profile.defaultTemplate?.length);
          } else {
            console.error('[handleGenerateTemplate] Auto-save FAILED. Status:', saveRes.status);
            setProfileMessage({ text: 'Template generated, but auto-save failed. Please click Save manually.', type: 'error' });
          }
        } catch (e) {
          console.error('[handleGenerateTemplate] Auto-save exception:', e);
          setProfileMessage({ text: 'Template generated, but auto-save failed. Please click Save manually.', type: 'error' });
        }
      } else {
        setProfileMessage({ text: data.error || 'Failed to generate template', type: 'error' });
      }
    } catch (err: any) {
      setProfileMessage({ text: err.message || 'Error generating template', type: 'error' });
    } finally {
      setGeneratingTemplate(false);
    }
  };

  const handleSilentSave = async () => {
    try {
      const cleanNum = (profile.phoneNumber || '').replace(/\D/g, '');
      const activeCode = profile.phoneCountryCode || '+91';
      const cleanPhone = cleanNum ? `${activeCode} ${cleanNum}`.trim() : '';

      const formData = new FormData();
      formData.append('name', profile.name || '');
      formData.append('email', profile.email || '');
      formData.append('phone', cleanPhone);
      formData.append('phoneCountryCode', activeCode);
      formData.append('phoneNumber', cleanNum);
      formData.append('bio', profile.bio || '');
      formData.append('targetRole', profile.targetRole || '');
      formData.append('defaultSubject', profile.defaultSubject || '');
      formData.append('defaultTemplate', profile.defaultTemplate || '');
      formData.append('links', JSON.stringify(links.map(({ label, url }) => ({ label, url }))));
      if (resumeFile) formData.append('file', resumeFile);

      const res = await fetch('/api/settings', { method: 'POST', body: formData });
      if (res.ok) {
        const data = await res.json();
        setStoreProfile(data.profile);
        window.dispatchEvent(new Event('profileUpdated'));
        console.log('[handleSilentSave] Auto-save SUCCESS! Saved template length:', data.profile.defaultTemplate?.length);
      } else {
        console.error('[handleSilentSave] Auto-save FAILED. Status:', res.status);
      }
    } catch (e) {
      console.error('[handleSilentSave] Auto-save exception:', e);
    }
  };

  // Save profile changes
  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMessage({ text: '', type: '' });

    if (!profile.name.trim() || !profile.email.trim() || !profile.phoneNumber.trim()) {
      setProfileMessage({ text: 'Full Name, Primary Email and Contact Phone Number are required fields.', type: 'error' });
      setSavingProfile(false);
      return;
    }

    if (isHRRole(profile.targetRole)) {
      setProfileMessage({ text: 'Target Job Role must be a technical candidate role (e.g. Full Stack & AI Engineer, Backend Engineer, Frontend Developer), not an HR or Recruiter title.', type: 'error' });
      setSavingProfile(false);
      return;
    }

    try {
      const cleanNum = (profile.phoneNumber || '').replace(/\D/g, '');
      const activeCode = profile.phoneCountryCode || '+91';
      const cleanPhone = cleanNum ? `${activeCode} ${cleanNum}`.trim() : '';

      const formData = new FormData();
      formData.append('name', profile.name);
      formData.append('email', profile.email);
      formData.append('phone', cleanPhone);
      formData.append('phoneCountryCode', activeCode);
      formData.append('phoneNumber', cleanNum);
      formData.append('bio', profile.bio);
      formData.append('targetRole', profile.targetRole);
      formData.append('defaultSubject', profile.defaultSubject || '');
      formData.append('defaultTemplate', profile.defaultTemplate);
      formData.append('links', JSON.stringify(links.map(({ label, url }) => ({ label, url }))));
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
        window.dispatchEvent(new Event('profileUpdated'));
        const presetsList = ['GitHub', 'LinkedIn', 'Portfolio', 'Website', 'Twitter', 'LeetCode'];
        const updatedLinks = (data.profile.links || []).map((l: any) => ({
          ...l,
          preset: presetsList.includes(l.label)
        }));
        const updated = {
          name: data.profile.name,
          email: data.profile.email,
          phone: data.profile.phone || '',
          phoneCountryCode: data.profile.phoneCountryCode || '+91',
          phoneNumber: data.profile.phoneNumber || '',
          bio: data.profile.bio,
          targetRole: data.profile.targetRole || '',
          defaultSubject: data.profile.defaultSubject || '',
          defaultTemplate: data.profile.defaultTemplate || '',
          resumeName: data.profile.resumeName,
          hasResume: data.profile.hasResume,
          resumeTemplates: data.profile.resumeTemplates || resumeTemplates,
          links: updatedLinks,
          hasGmailConnected: data.profile.hasGmailConnected ?? profile.hasGmailConnected,
          authProvider: data.profile.authProvider || profile.authProvider || 'google'
        };
        // @ts-ignore
        setProfile(prev => ({ ...prev, ...updated, links: undefined }));
        setLinks(updatedLinks);
        setStoreProfile(updated); // Sync global cache
        setResumeFile(null);
        setIsEditingPhone(false);
        setIsCountryDropdownOpen(false);
      } else {
        setProfileMessage({ text: data.error || 'Failed to update settings', type: 'error' });
      }
    } catch (err: any) {
      setProfileMessage({ text: err.message || 'Error saving settings', type: 'error' });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="animate-fade-in pb-16">
      <form onSubmit={handleProfileSave} className="space-y-6">

        {/* Page Header */}
        <div className="space-y-1.5 pb-4 border-b border-card-border/50">
          <h1 className="page-title truncate">Candidate Settings</h1>
          <p className="text-sm text-stone-500 mt-1.5">
            Manage your credentials, bio context details, and attach candidate resume PDF hooks.
          </p>
        </div>

        {/* Stepped Layout Container Card */}
        <div className="glass-panel rounded-2xl overflow-hidden flex flex-col">

          {/* Sleek Segmented Navigation Tab Bar */}
          <div className="border-b border-card-border/70 bg-stone-50/50 p-2 sm:p-3 shrink-0 select-none">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 w-full">
              {[
                { id: 'profile', label: '1. Credentials', icon: User, complete: !!(profile.name && profile.email) },
                { id: 'bio', label: '2. Biography', icon: Briefcase, complete: !!(profile.bio && profile.targetRole) },
                { id: 'links', label: '3. Links', icon: Globe, complete: !!(links && links.some(l => l.url && l.url.trim().length > 0)) },
                { id: 'template', label: '4. Default Email', icon: FileText, complete: !!(profile.defaultSubject && profile.defaultTemplate) },
                { id: 'roleTemplates', label: '5. Role Resumes', icon: Layers, complete: resumeTemplates.length > 0 },
              ].map((step) => {
                const isActive = activeTab === step.id;
                const IconComponent = step.icon;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleTabChange(step.id as any)}
                    className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer outline-none ${isActive
                      ? 'bg-white text-stone-900 border border-stone-300/90 shadow-xs'
                      : 'text-stone-600 border border-transparent hover:text-stone-900 hover:bg-white/60'
                      }`}
                  >
                    <IconComponent className={`w-3.5 h-3.5 ${isActive ? 'text-primary' : 'text-stone-400'}`} />
                    <span className="truncate">{step.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Panel View Contents */}
          <div className="flex-1 p-5 sm:p-7 bg-transparent min-h-120 transition-all duration-300">

            {/* Tab Panel 1: Profile & Resume */}
            {activeTab === 'profile' && (
              <div className="space-y-7 animate-fade-in w-full">
                {/* Section 1: Candidate Contact & Signature Credentials */}
                <section className="space-y-4">
                  <div className="border-b border-stone-100 pb-3">
                    <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-stone-600" /> Personal Identity &amp; Signatures
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Your credentials automatically populate cold email intros, greetings and recruiter signature blocks.
                    </p>
                  </div>

                  {/* 2-Column Grid: Full Name & Primary Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Full Name */}
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <User className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
                        <input
                          type="text"
                          value={profile.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setProfile(prev => ({ ...prev, name: val }));
                            if (storeProfile) setStoreProfile({ ...storeProfile, name: val });
                          }}
                          onBlur={() => handleSilentSave()}
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-800 bg-stone-50/60 border border-stone-200/90 focus:bg-white focus:border-stone-400 focus:ring-2 focus:ring-stone-200/50 outline-none transition-all shadow-2xs placeholder:text-stone-400"
                          placeholder="e.g. Mannat Gupta"
                          required
                        />
                      </div>
                      <span className="text-[11px] text-stone-400 font-normal">Used in greeting intros and email sign-offs</span>
                    </div>

                    {/* Primary Email */}
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                        Primary Email <span className="text-red-500">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
                        <input
                          type="email"
                          value={profile.email}
                          onChange={(e) => {
                            const val = e.target.value.trim();
                            setProfile(prev => ({ ...prev, email: val }));
                            if (storeProfile) setStoreProfile({ ...storeProfile, email: val });
                          }}
                          onBlur={() => handleSilentSave()}
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-800 bg-stone-50/60 border border-stone-200/90 focus:bg-white focus:border-stone-400 focus:ring-2 focus:ring-stone-200/50 outline-none transition-all shadow-2xs placeholder:text-stone-400"
                          placeholder="e.g. mannatgupta146@gmail.com"
                          required
                        />
                      </div>
                      <span className="text-[11px] text-stone-400 font-normal">Sender address referenced in signature footers</span>
                    </div>
                  </div>

                  {/* Phone Number Section with Live Signature Preview Pill */}
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                        Contact / Phone Number <span className="text-red-500">*</span>
                      </label>
                      {profile.phoneNumber ? (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-medium text-emerald-800 shadow-2xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          <span className="text-emerald-700">Signature:</span>
                          <span className="font-bold text-emerald-950">{isCustomCode ? customCountryCode : profile.phoneCountryCode} {profile.phoneNumber}</span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-amber-600 font-medium flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" /> Required for email signature
                        </span>
                      )}
                    </div>

                    {/* Locked Read-Only Phone View OR Active Edit Input */}
                    {!isEditingPhone ? (
                      <div className="flex items-center justify-between gap-3 w-full min-h-12 px-3.5 py-2 rounded-xl border border-stone-200/90 bg-stone-50/70">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-stone-200/90 text-xs font-bold text-stone-800 shrink-0 select-none">
                            <span className="text-base leading-none">{activeCountry.flag}</span>
                            <span>{isCustomCode ? (customCountryCode || '+') : activeCountry.code}</span>
                          </span>
                          {profile.phoneNumber ? (
                            <span className="text-sm sm:text-base text-stone-800 font-semibold tracking-wide truncate">
                              {profile.phoneNumber}
                            </span>
                          ) : (
                            <span className="text-xs text-stone-400 italic">
                              No phone number set
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={handleStartEditPhone}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-stone-100 border border-stone-200 text-xs font-bold text-stone-700 cursor-pointer transition-all shadow-2xs shrink-0"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-stone-500" />
                          <span>{profile.phoneNumber ? 'Edit' : 'Add'}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="relative flex flex-wrap sm:flex-nowrap items-center gap-1.5 w-full min-h-12 p-1 rounded-xl border border-stone-400 bg-white ring-2 ring-stone-200/50 transition-all shadow-2xs">
                        {/* Country Code Trigger & Dropdown */}
                        <div className="relative shrink-0" ref={countryDropdownRef}>
                          <button
                            type="button"
                            onClick={() => {
                              setIsCountryDropdownOpen(!isCountryDropdownOpen);
                              setCountrySearch('');
                            }}
                            className="flex items-center gap-1.5 ml-0.5 px-2.5 py-1.5 rounded-lg bg-stone-50 hover:bg-stone-100 border border-stone-200 text-xs font-bold text-stone-800 cursor-pointer select-none transition-all focus:outline-none"
                          >
                            <span className="text-base leading-none">{activeCountry.flag}</span>
                            <span className="font-bold text-stone-800 tracking-tight">{isCustomCode ? (customCountryCode || '+') : activeCountry.code}</span>
                            <ChevronDown className={`w-3.5 h-3.5 text-stone-400 transition-transform duration-200 ${isCountryDropdownOpen ? 'rotate-180' : ''}`} />
                          </button>

                          {/* Dropdown Popover */}
                          {isCountryDropdownOpen && (
                            <div className="absolute top-full left-0 mt-1.5 w-68 max-h-72 overflow-hidden bg-white rounded-xl shadow-xl border border-stone-200/90 z-50 flex flex-col animate-fade-in">
                              <div className="p-2 border-b border-stone-100 bg-stone-50/70">
                                <div className="relative flex items-center">
                                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 pointer-events-none" />
                                  <input
                                    type="text"
                                    value={countrySearch}
                                    onChange={(e) => setCountrySearch(e.target.value)}
                                    placeholder="Search country or code..."
                                    className="w-full bg-white pl-8 pr-3 py-1.5 text-xs text-stone-800 rounded-lg border border-stone-200/80 outline-none focus:border-stone-400 placeholder:text-stone-400"
                                    autoFocus
                                  />
                                </div>
                              </div>

                              <div className="overflow-y-auto max-h-52 p-1.5 space-y-0.5">
                                {filteredCountries.map((c) => {
                                  const isSelected = !isCustomCode && profile.phoneCountryCode === c.code;
                                  return (
                                    <button
                                      key={c.code + c.name}
                                      type="button"
                                      onClick={() => handleSelectCountry(c)}
                                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer text-left ${isSelected ? 'bg-stone-100 text-stone-900 font-bold' : 'text-stone-700 hover:bg-stone-50'}`}
                                    >
                                      <div className="flex items-center gap-2 truncate">
                                        <span className="text-sm">{c.flag}</span>
                                        <span className="truncate">{c.name}</span>
                                      </div>
                                      <span className="text-[11px] font-semibold text-stone-500 shrink-0 ml-2">{c.code}</span>
                                    </button>
                                  );
                                })}

                                <div className="pt-1 mt-1 border-t border-stone-100">
                                  <button
                                    type="button"
                                    onClick={handleSelectCustom}
                                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer text-left ${isCustomCode ? 'bg-stone-100 text-stone-900 font-bold' : 'text-stone-700 hover:bg-stone-50'}`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm">🌍</span>
                                      <span>Custom Country Code</span>
                                    </div>
                                    <span className="text-[11px] font-semibold text-stone-400">+xxx</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Inline Custom Code Input */}
                        {isCustomCode && (
                          <input
                            type="text"
                            inputMode="tel"
                            value={customCountryCode}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const digits = raw.replace(/\D/g, '');
                              const codeVal = digits ? `+${digits}` : (raw.startsWith('+') ? '+' : '');
                              setCustomCountryCode(codeVal);
                              applyLocalPhoneDraft(profile.phoneNumber, codeVal);
                            }}
                            onKeyDown={(e) => {
                              if (!/^[0-9+]$/.test(e.key) && !['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key) && !e.ctrlKey && !e.metaKey) {
                                e.preventDefault();
                              }
                            }}
                            placeholder="+xxx"
                            className="w-14 px-2 py-1 text-xs font-bold text-stone-800 bg-stone-50 rounded-md border border-stone-200 outline-none focus:border-stone-400 text-center shrink-0"
                            maxLength={5}
                          />
                        )}

                        {/* Phone Number Input */}
                        <input
                          ref={phoneInputRef}
                          type="tel"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={profile.phoneNumber}
                          onChange={handlePhoneChange}
                          onKeyDown={handlePhoneKeyDown}
                          onPaste={handlePhonePaste}
                          className="flex-1 min-w-36 bg-transparent pl-2 pr-2 py-2 text-sm sm:text-base text-stone-800 font-medium tracking-wide outline-none placeholder:text-stone-400 placeholder:font-normal placeholder:tracking-normal"
                          placeholder={activeCountry.code === '+1' ? 'e.g. 987 654 3210' : 'e.g. 98765 43210'}
                          maxLength={16}
                          required
                        />

                        {/* Explicit Save / Cancel Actions */}
                        <div className="flex items-center gap-1.5 mr-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={handleCancelEditPhone}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-100 border border-stone-200 cursor-pointer transition-colors"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveEditPhone}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-primary hover:bg-primary/95 text-white shadow-xs cursor-pointer transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <p className="flex items-center gap-1.5 text-[11px] text-stone-500 font-normal">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                      <span>Cold outreach standard: Formatted as a bare contact number without redundant &quot;Phone:&quot; label.</span>
                    </p>
                  </div>
                </section>

                {/* Section 2: Direct Email Connector */}
                <section className="pt-6 border-t border-stone-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-stone-50 border border-stone-200/90 flex items-center justify-center shrink-0">
                      <img src="/gmail-icon.svg" alt="Gmail" className="w-5 h-5 shrink-0 object-contain" />
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider">Direct Email Connector</h4>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 ${profile.hasGmailConnected
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-stone-100 text-stone-600 border border-stone-200'
                          }`}>
                          {profile.hasGmailConnected && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                          {profile.hasGmailConnected ? 'Connected' : 'Disconnected'}
                        </span>
                      </div>
                      <p className="text-xs text-stone-500">
                        {profile.hasGmailConnected
                          ? (profile.authProvider === 'smtp'
                            ? 'Direct Gmail SMTP Transport active for high-speed outreach dispatch.'
                            : 'Google OAuth 2.0 account authorized to send cold emails from your inbox.')
                          : 'Authorize your Gmail account to send high-deliverability recruiter cold emails directly.'}
                      </p>
                    </div>
                  </div>

                  {profile.hasGmailConnected ? (
                    <button
                      type="button"
                      disabled={isConnectingGmail}
                      onClick={() => handleConnectGmail('disconnect')}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 transition-all cursor-pointer shrink-0 self-start sm:self-center"
                    >
                      Disconnect Account
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isConnectingGmail}
                      onClick={() => handleConnectGmail('connect')}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-stone-900 hover:bg-stone-800 text-white transition-all cursor-pointer shrink-0 self-start sm:self-center"
                    >
                      {isConnectingGmail ? (
                        <Loader2 className="w-4 h-4 animate-spin text-stone-300" />
                      ) : (
                        <img src="/gmail-icon.svg" alt="Gmail" className="w-4 h-4 shrink-0 object-contain" />
                      )}
                      <span>{isConnectingGmail ? 'Connecting...' : 'Connect Gmail'}</span>
                    </button>
                  )}
                </section>

                {/* Section 3: Default Recruiter Resume PDF */}
                <section className="pt-6 border-t border-stone-200/80 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5 text-stone-600" /> Default Recruiter Resume PDF
                      </h3>
                      <p className="text-xs text-stone-500 mt-0.5">
                        Automatically attached as a PDF to all recruiter pitches.
                      </p>
                    </div>
                    {profile.hasResume && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70 shrink-0">
                        <Check className="w-3 h-3" /> Attached
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="flex-1 border border-stone-200/90 rounded-xl px-4 py-2.5 bg-stone-50/70 flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-red-600 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-stone-800 truncate">
                          {resumeFile ? resumeFile.name : (profile.hasResume ? profile.resumeName || 'resume.pdf (Saved)' : 'No resume uploaded yet')}
                        </p>
                        <p className="text-[10px] text-stone-400">
                          {resumeFile ? 'Ready to upload on save' : (profile.hasResume ? 'Stored securely in database' : 'PDF format up to 5MB')}
                        </p>
                      </div>
                    </div>

                    <label className="relative cursor-pointer shrink-0 inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs font-bold border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-800 transition-all">
                      <input
                        type="file"
                        accept="application/pdf"
                        onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                        className="sr-only"
                      />
                      <span>{profile.hasResume ? 'Replace PDF' : 'Upload Resume'}</span>
                    </label>
                  </div>
                </section>
              </div>
            )}

            {/* Tab Panel 2: Biography Details */}
            {activeTab === 'bio' && (
              <div className="space-y-5 animate-fade-in w-full">
                <div className="border-b border-stone-100 pb-3">
                  <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-2">
                    <Briefcase className="w-3.5 h-3.5 text-stone-600" /> Candidate Biography &amp; Target Role
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Outline your skills, target job title and engineering experience used by the AI copywriter.
                  </p>
                </div>

                {/* Target Job Role */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                      Target Job Role <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[11px] text-stone-400 font-normal">Primary engineering discipline</span>
                  </div>
                  <div className="relative flex items-center">
                    <Target className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
                    <input
                      type="text"
                      value={profile.targetRole}
                      onChange={(e) => setProfile({ ...profile, targetRole: e.target.value })}
                      onBlur={() => handleSilentSave()}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-800 bg-stone-50/60 border border-stone-200/90 focus:bg-white focus:border-stone-400 focus:ring-2 focus:ring-stone-200/50 outline-none transition-all shadow-2xs placeholder:text-stone-400"
                      placeholder="e.g. Full Stack &amp; AI Engineer"
                      required
                    />
                  </div>
                  <span className="text-[11px] text-stone-400 font-normal">Applied across cold email positioning and Analytics tracking</span>
                </div>

                {/* Candidate Bio Textarea */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                      Candidate Biography &amp; Technical Stack <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[11px] text-stone-400 font-normal">Source context for AI</span>
                  </div>
                  <textarea
                    value={profile.bio}
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                    onBlur={() => handleSilentSave()}
                    rows={8}
                    className="w-full p-3.5 rounded-xl text-sm font-medium text-stone-800 bg-stone-50/60 border border-stone-200/90 focus:bg-white focus:border-stone-400 focus:ring-2 focus:ring-stone-200/50 outline-none transition-all shadow-2xs placeholder:text-stone-400 leading-relaxed resize-y"
                    placeholder="Tell the AI copywriter about yourself. Outline your engineering stack, years of experience, target roles and highlights. This acts as the source context for email personalization."
                    required
                  />
                  <p className="flex items-center gap-1.5 text-[11px] text-stone-500 font-normal">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span>Tip: Mention your primary frameworks, database systems and notable achievements for higher email conversion.</span>
                  </p>
                </div>
              </div>
            )}

            {/* Tab Panel 3: Signature Links */}
            {activeTab === 'links' && (
              <div className="space-y-5 animate-fade-in w-full">
                <div className="border-b border-stone-100 pb-3">
                  <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-stone-600" /> Portfolio &amp; Verification Links
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Select suggestions or add custom URLs automatically attached to your cold email signatures.
                  </p>
                </div>

                {/* Quick-add suggestions */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                    Available Presets
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {['GitHub', 'LinkedIn', 'Portfolio', 'Website', 'Twitter', 'LeetCode'].map(suggestion => {
                      const alreadyAdded = links.some(l => l.label === suggestion);
                      return (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => {
                            if (alreadyAdded) {
                              setLinks(links.filter(l => l.label !== suggestion));
                            } else {
                              setLinks([...links, { label: suggestion, url: '', preset: true }]);
                            }
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs ${alreadyAdded
                            ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'border border-stone-200 bg-stone-50/70 hover:bg-stone-100 text-stone-700'
                            }`}
                        >
                          {alreadyAdded ? <Check className="w-3 h-3 text-emerald-700" /> : <Plus className="w-3 h-3 text-stone-400" />}
                          <span>{suggestion}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setLinks([...links, { label: '', url: '', preset: false }])}
                      className="px-3 py-1.5 rounded-xl text-xs border border-dashed border-stone-300 bg-white hover:bg-stone-50 text-stone-600 font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
                    >
                      <Plus className="w-3 h-3 text-stone-400" />
                      <span>Custom Link</span>
                    </button>
                  </div>
                </div>

                {/* Active Links Grid */}
                <div className="pt-4 border-t border-stone-200/70">
                  {links.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {links.map((link, i) => (
                        <div key={i} className="flex flex-col gap-2 p-3.5 rounded-xl bg-stone-50/70 border border-stone-200/80">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                              <Globe className="w-3.5 h-3.5 text-stone-500" />
                              {link.preset ? link.label : (
                                <input
                                  type="text"
                                  value={link.label}
                                  onChange={e => {
                                    const updated = [...links];
                                    updated[i] = { ...updated[i], label: e.target.value };
                                    setLinks(updated);
                                  }}
                                  onBlur={() => handleSilentSave()}
                                  placeholder="Link Label"
                                  className="bg-transparent border-b border-stone-300 focus:border-stone-500 focus:outline-none text-xs font-bold w-24 px-1 text-stone-850"
                                />
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => setLinks(links.filter((_, idx) => idx !== i))}
                              className="text-stone-400 hover:text-red-500 p-1 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                              title="Remove link"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <input
                            type="url"
                            value={link.url}
                            onChange={e => {
                              const updated = [...links];
                              updated[i] = { ...updated[i], url: e.target.value };
                              setLinks(updated);
                            }}
                            onBlur={() => handleSilentSave()}
                            placeholder={`https://${link.label ? link.label.toLowerCase().replace(/\s+/g, '') + '.com' : 'example.com'}/username`}
                            className="w-full bg-white px-3 py-2 rounded-lg text-xs font-medium text-stone-800 border border-stone-200 outline-none focus:border-stone-400 placeholder:text-stone-400"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="py-8 text-center border border-dashed border-stone-200 rounded-xl bg-stone-50/40 text-xs text-stone-400">
                      Click badges above to add portfolio or verification links to your email signature.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Tab Panel 4: Default Template */}
            {activeTab === 'template' && (
              <div className="space-y-5 animate-fade-in w-full">
                <div className="border-b border-stone-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-stone-600" /> Default Cold Email Template
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Fallback pitch used when a recruiter has no specific job posting, saving AI generation credits.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-auto">
                    <AISelector />
                    <button
                      type="button"
                      onClick={handleGenerateTemplate}
                      disabled={generatingTemplate}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200/80 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
                    >
                      {generatingTemplate ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-purple-600" />}
                      <span>{generatingTemplate ? 'Generating...' : 'Auto-Generate via AI'}</span>
                    </button>
                  </div>
                </div>

                {/* Email Subject Line */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                      Default Email Subject <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[11px] text-stone-400 font-normal">Header line for outbound outreach</span>
                  </div>
                  <div className="relative flex items-center">
                    <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
                    <input
                      type="text"
                      value={profile.defaultSubject || ''}
                      onChange={(e) => {
                        const newProfile = { ...profile, defaultSubject: e.target.value };
                        setProfile(newProfile);
                        setStoreProfile(newProfile);
                      }}
                      onBlur={() => handleSilentSave()}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-800 bg-stone-50/60 border border-stone-200/90 focus:bg-white focus:border-stone-400 focus:ring-2 focus:ring-stone-200/50 outline-none transition-all shadow-2xs placeholder:text-stone-400"
                      placeholder="e.g. Application for [Target Role] - Mannat Gupta"
                      required
                    />
                  </div>
                  <span className="text-[11px] text-stone-400 font-normal">Supports dynamic tags: [Target Role], [Company], [Recruiter Name]</span>
                </div>

                {/* Template Content */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                      Template Body Content <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[11px] text-stone-400 font-normal">Fallback email body</span>
                  </div>
                  <HighlightedTextarea
                    value={profile.defaultTemplate}
                    onChange={(e) => {
                      const newProfile = { ...profile, defaultTemplate: e.target.value };
                      setProfile(newProfile);
                      setStoreProfile(newProfile);
                    }}
                    onBlur={() => handleSilentSave()}
                    className="w-full h-80 sm:h-96 p-3.5 rounded-xl border border-stone-200/90 bg-stone-50/60 focus:bg-white focus:border-stone-400 focus:ring-2 focus:ring-stone-200/50 text-sm font-sans leading-relaxed text-stone-800 resize-none font-normal custom-scrollbar outline-none transition-all shadow-2xs"
                    placeholder={`Hi [Recruiter Name],\n\nI am writing to express my strong interest in engineering opportunities at [Company]. With expertise in building scalable cloud systems and modern web applications, I am confident in bringing immediate value to your team.\n\nWould you be open to exploring next steps or discussing potential opportunities?\n\nBest regards,\n${profile.name || 'Mannat Gupta'}${profile.phoneNumber ? `\n\n${profile.phoneNumber}` : ''}\n\n[Links]`}
                  />
                  <p className="flex items-center gap-1.5 text-[11px] text-stone-500 font-normal">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span>Used as a fallback to generate emails when no Job Description is provided, saving API credits.</span>
                  </p>
                </div>
              </div>
            )}

            {/* Tab Panel 5: Targeted Role Resume & Email Templates */}
            {activeTab === 'roleTemplates' && (
              <div className="space-y-5 animate-fade-in w-full">
                <div className="border-b border-stone-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-2">
                      <Layers className="w-3.5 h-3.5 text-stone-600" />
                      Saved Role Templates ({resumeTemplates.length})
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Manage role-specific cold email subjects and templates. Add or edit any template in a focused popup dialog.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenCreateRoleModal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-primary hover:bg-primary/95 text-white transition-all shadow-xs cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Role Template</span>
                  </button>
                </div>

                {resumeTemplates.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-stone-200 rounded-xl bg-stone-50/40 space-y-3">
                    <FileText className="w-8 h-8 text-stone-400 mx-auto opacity-60" />
                    <div>
                      <p className="text-xs font-bold text-stone-700">No role-based email templates created yet.</p>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        Create tailored templates for Backend, Frontend, Fullstack or AI roles.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenCreateRoleModal}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-primary hover:bg-primary/95 text-white transition-all shadow-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create First Role Template</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {sortedResumeTemplates.map((tpl) => {
                      const isExpanded = expandedTplId === tpl.id;
                      const timestampLabel = formatTemplateTimestampLabel(tpl);
                      const bodyText = (tpl.template || tpl.bioHook || '').trim();
                      const subjectText =
                        tpl.subject?.trim() ||
                        (tpl.roleCategory ? `${tpl.roleCategory} Role Opportunity - ${profile.name || 'Mannat Gupta'}` : '');
                      const normalizedCat = (tpl.roleCategory || '').trim().toLowerCase();
                      const normalizedName = (tpl.name || '').trim().toLowerCase();
                      const hasDistinctCustomName =
                        Boolean(normalizedName) &&
                        normalizedName !== normalizedCat &&
                        normalizedName !== `${normalizedCat} resume template` &&
                        normalizedName !== `${normalizedCat} email & resume template`;
                      return (
                        <div
                          key={tpl.id}
                          className="group p-4 sm:p-4.5 bg-white border border-stone-200/85 hover:border-stone-300 rounded-2xl shadow-2xs hover:shadow-sm space-y-3 transition-all"
                        >
                          {/* Top Row: Single Role Badge + Actions */}
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 min-w-0 flex-wrap">
                              <span className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary border border-primary/20 text-xs font-bold tracking-tight shrink-0">
                                {tpl.roleCategory}
                              </span>
                              {tpl.isDefault && (
                                <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold uppercase tracking-wider border border-emerald-200/80 shrink-0">
                                  Default
                                </span>
                              )}
                              {hasDistinctCustomName && (
                                <span className="text-xs font-semibold text-stone-600 truncate">
                                  {tpl.name}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setExpandedTplId(isExpanded ? null : tpl.id)}
                                className={`h-8 flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${isExpanded
                                  ? 'bg-secondary text-primary border-card-border shadow-xs'
                                  : 'bg-stone-50/90 text-stone-700 border-stone-200 hover:bg-stone-100 hover:text-stone-900'
                                  }`}
                                title={isExpanded ? 'Hide email body' : 'View email body'}
                              >
                                <Eye className={`w-3.5 h-3.5 ${isExpanded ? 'text-primary' : 'text-stone-500'}`} />
                                <span>{isExpanded ? 'Hide' : 'View'}</span>
                                {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenEditRoleModal(tpl)}
                                className="h-8 inline-flex items-center gap-1.5 px-2.5 text-stone-700 hover:text-stone-900 bg-stone-50/90 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer border border-stone-200 text-xs font-bold"
                                title="Edit template"
                              >
                                <Edit2 className="w-3.5 h-3.5 text-stone-500" />
                                <span>Edit</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setPendingDeleteTemplate({
                                    id: tpl.id,
                                    name: tpl.name || `${tpl.roleCategory} Resume Template`,
                                    roleCategory: tpl.roleCategory
                                  })
                                }
                                className="h-8 w-8 inline-flex items-center justify-center text-stone-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer border border-transparent hover:border-red-200"
                                title="Delete template"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Middle Row: Framed Email Subject Strip */}
                          {subjectText && (
                            <div
                              onClick={() => bodyText && setExpandedTplId(isExpanded ? null : tpl.id)}
                              title={bodyText ? (isExpanded ? 'Click to collapse body' : 'Click to view email body') : undefined}
                              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl bg-stone-50/80 border border-stone-200/70 min-w-0 transition-colors ${
                                bodyText ? 'cursor-pointer hover:bg-stone-50 hover:border-stone-300/80' : ''
                              }`}
                            >
                              <Mail className="w-3.5 h-3.5 text-primary/70 shrink-0" />
                              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 shrink-0">
                                Subject
                              </span>
                              <span className="h-3 w-px bg-stone-200 shrink-0" />
                              <p className="text-xs sm:text-[13px] font-semibold text-stone-800 truncate flex-1">
                                {renderBracketHighlights(subjectText)}
                              </p>
                            </div>
                          )}

                          {/* Bottom Metadata Strip: Resume Pill (left) & Timestamp (right) */}
                          <div className="flex items-center justify-between gap-3 flex-wrap text-[11px] px-0.5">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-stone-100/80 border border-stone-200/60 text-stone-600 font-medium min-w-0">
                              <FileText className="w-3 h-3 text-stone-400 shrink-0" />
                              <span className="truncate">{tpl.resumeName || 'Default Resume Attached'}</span>
                            </span>
                            {timestampLabel && (
                              <span className="inline-flex items-center gap-1 text-stone-400 font-normal shrink-0 ml-auto">
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>{timestampLabel}</span>
                              </span>
                            )}
                          </div>

                          {/* Expanded View Only: Full Email Body Sheet */}
                          {isExpanded && bodyText && (
                            <div className="p-3.5 rounded-xl bg-stone-50/45 border border-stone-200/70 text-xs sm:text-sm font-normal text-stone-800 leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto custom-scrollbar font-sans animate-fade-in">
                              {renderBracketHighlights(bodyText)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

          </div>

          {/* Bottom Wizard Navigation Control Bar */}
          <div className="border-t border-card-border px-6 sm:px-8 lg:px-10 py-4.5 bg-stone-50/10 flex items-center justify-between gap-4 shrink-0">
            {activeTab !== 'profile' ? (
              <button
                type="button"
                onClick={() => handleTabChange(
                  activeTab === 'roleTemplates' ? 'template' :
                    activeTab === 'template' ? 'links' :
                      activeTab === 'links' ? 'bio' : 'profile'
                )}
                className="px-4.5 py-2 border border-card-border bg-white text-stone-700 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-stone-50 cursor-pointer transition-all"
              >
                Back
              </button>
            ) : (
              <div />
            )}

            {activeTab !== 'roleTemplates' ? (
              <button
                type="button"
                onClick={() => handleTabChange(
                  activeTab === 'profile' ? 'bio' :
                    activeTab === 'bio' ? 'links' :
                      activeTab === 'links' ? 'template' : 'roleTemplates'
                )}
                className="px-4.5 py-2 bg-primary hover:bg-primary/95 text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer transition-all hover:scale-[1.01] shadow-2xs"
              >
                Next Step
              </button>
            ) : (
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 bg-primary hover:bg-primary/95 text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 hover:scale-[1.01]"
              >
                {savingProfile ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Save Settings
              </button>
            )}
          </div>

        </div>

      </form>

      {/* Role Template Add / Edit Modal */}
      <RoleTemplateModal
        isOpen={roleModalState.isOpen}
        mode={roleModalState.mode}
        initialTemplate={roleModalState.initialTemplate}
        quickSelectCategories={quickSelectCategoryList}
        savedTemplates={resumeTemplates}
        normalizeCategoryKey={normalizeCategoryKey}
        isRefreshingRoles={isRefreshingDbRoles}
        onRefreshRoles={handleRefreshDbRoles}
        candidateName={profile.name}
        candidateBio={profile.bio}
        candidateTargetRole={profile.targetRole}
        candidatePhone={profile.phone || ''}
        links={links}
        onClose={() => setRoleModalState(prev => ({ ...prev, isOpen: false }))}
        onSave={handleSaveRoleTemplateFromModal}
      />

      {/* Delete Role Template Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(pendingDeleteTemplate)}
        intent="destructive"
        title="Delete Role Template"
        message={
          pendingDeleteTemplate
            ? `Are you sure you want to delete "${pendingDeleteTemplate.name}" (${pendingDeleteTemplate.roleCategory})? This action cannot be undone.`
            : ''
        }
        confirmText="Delete Template"
        cancelText="Cancel"
        onCancel={() => setPendingDeleteTemplate(null)}
        onConfirm={() => {
          if (pendingDeleteTemplate) {
            const targetId = pendingDeleteTemplate.id;
            setPendingDeleteTemplate(null);
            handleDeleteRoleTemplate(targetId);
          }
        }}
      />

      {/* Portaled Viewport Notification Toast (always visible regardless of scroll position) */}
      {mounted && profileMessage.text && createPortal(
        <div className="fixed top-6 right-6 z-9999 max-w-sm sm:max-w-md w-[calc(100%-3rem)] p-4 rounded-2xl bg-white/95 backdrop-blur-md shadow-xl shadow-stone-900/10 border border-card-border animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="flex items-start gap-3">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${profileMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                : 'bg-rose-50 text-rose-600 border border-rose-200'
              }`}>
              {profileMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-stone-900">
                {profileMessage.type === 'success' ? 'Settings Saved' : 'Action Required'}
              </p>
              <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">
                {profileMessage.text}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setProfileMessage({ text: '', type: '' })}
              className="text-stone-400 hover:text-stone-700 p-1 rounded-lg hover:bg-stone-100 transition-colors shrink-0 cursor-pointer"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-100 flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-stone-400" />
      </div>
    }>
      <SettingsContent />
    </Suspense>
  );
}
