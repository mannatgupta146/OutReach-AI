'use client';

import { useState, useEffect, useRef } from 'react';
import { isHRRole, sanitizeTargetRole } from '@/lib/roleUtils';
import {
  BarChart3,
  Mail,
  XCircle,
  Activity,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  PieChart as PieChartIcon,
  Info,
  Download,
  Search,
  Filter,
  Briefcase
} from 'lucide-react';
import Link from 'next/link';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip as RechartsTooltip, Legend } from 'recharts';
import { useAppStore } from '@/store/appStore';
import { PdfExportModal } from '@/components/analytics/PdfExportModal';

export default function AnalyticsDashboard() {
  const { contacts, contactsLoaded, loadContacts, profile, profileLoaded, loadProfile } = useAppStore();
  const [activeTab, setActiveTab] = useState<'sending' | 'roles'>('sending');
  const [loading, setLoading] = useState(!contactsLoaded);
  const [timeView, setTimeView] = useState<'day' | 'week' | 'month'>('day');
  const [offset, setOffset] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [selectedRoleKey, setSelectedRoleKey] = useState<string | null>(null);
  const roleContactsRef = useRef<HTMLDivElement>(null);
  const sendingContactsRef = useRef<HTMLDivElement>(null);

  const [sendingSearch, setSendingSearch] = useState('');
  const [sendingSort, setSendingSort] = useState<'latest' | 'oldest'>('latest');
  const [roleSearch, setRoleSearch] = useState('');
  const [roleSort, setRoleSort] = useState<'latest' | 'oldest'>('latest');

  const [showPdfModal, setShowPdfModal] = useState(false);
  const [pdfStartDate, setPdfStartDate] = useState('');
  const [pdfEndDate, setPdfEndDate] = useState('');
  const [pdfDateMode, setPdfDateMode] = useState<'1day' | '1week' | '1month' | 'all' | 'custom'>('all');

  const handlePdfPreset = (mode: '1day' | '1week' | '1month' | 'all' | 'custom') => {
    setPdfDateMode(mode);
    if (mode === 'custom') return; // Don't alter existing dates when entering custom mode

    let days: number | null = null;
    if (mode === '1day') days = 0;
    else if (mode === '1week') days = 6;
    else if (mode === '1month') days = 29;

    const today = new Date();
    today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    const endStr = today.toISOString().split('T')[0];

    if (days === null) {
      const sentContactsList = contacts.filter(c => c.status === 'sent' && c.sentAt);
      const oldestDate = sentContactsList.length > 0
        ? new Date(Math.min(...sentContactsList.map(c => new Date(c.sentAt!).getTime())))
        : new Date();
      oldestDate.setMinutes(oldestDate.getMinutes() - oldestDate.getTimezoneOffset());
      setPdfStartDate(oldestDate.toISOString().split('T')[0]);
      setPdfEndDate(endStr);
      return;
    }

    if (days > 0) {
      today.setDate(today.getDate() - days);
    }
    const startStr = today.toISOString().split('T')[0];

    setPdfStartDate(startStr);
    setPdfEndDate(endStr);
  };

  const handleOpenPdfModal = () => {
    handlePdfPreset(pdfDateMode || 'all');
    setShowPdfModal(true);
  };

  useEffect(() => {
    if (selectedRoleKey && roleContactsRef.current) {
      setTimeout(() => {
        roleContactsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
  }, [selectedRoleKey]);

  useEffect(() => {
    if (selectedKey && sendingContactsRef.current) {
      setTimeout(() => {
        sendingContactsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [selectedKey]);

  // Restore tab from localStorage on mount
  useEffect(() => {
    const savedTab = localStorage.getItem('jobreach_analytics_tab');
    if (savedTab === 'sending' || savedTab === 'roles') {
      setActiveTab(savedTab);
    }
  }, []);

  const handleTabChange = (tab: 'sending' | 'roles') => {
    setActiveTab(tab);
    localStorage.setItem('jobreach_analytics_tab', tab);
  };

  useEffect(() => {
    setOffset(0);
  }, [timeView]);

  useEffect(() => {
    async function init() {
      if (!contactsLoaded) {
        await loadContacts();
      }
      if (!profileLoaded) {
        await loadProfile();
      }
      setLoading(false);
    }
    init();
  }, [contactsLoaded, loadContacts, profileLoaded, loadProfile]);

  // Derive stats from cached contacts strictly based on sent emails with sentAt
  const sentEmails = contacts.filter(c => c.status === 'sent' && c.sentAt).length;

  // Helper to get the canonical sent timestamp for a contact strictly on the basis of sent time
  const getContactSentDate = (c: any): Date | null => {
    if (c.sentAt) return new Date(c.sentAt);
    return null;
  };

  // Calculate Weekly Stats relative to today so the graph is always anchored to the current date
  const sentContactsList = contacts.filter(c => c.status === 'sent' && c.sentAt);
  const latestDate = new Date();
  const oldestDate = sentContactsList.length > 0
    ? new Date(Math.min(...sentContactsList.map(c => new Date(c.sentAt!).getTime())))
    : new Date();

  const startOfToday = new Date(latestDate);
  startOfToday.setHours(0, 0, 0, 0);

  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - 6);

  const startOfMonth = new Date(startOfToday);
  startOfMonth.setDate(startOfMonth.getDate() - 29);

  const sentToday = contacts.filter(c => {
    if (c.status !== 'sent') return false;
    const d = getContactSentDate(c);
    return d !== null && d >= startOfToday;
  }).length;

  const sentThisWeek = contacts.filter(c => {
    if (c.status !== 'sent') return false;
    const d = getContactSentDate(c);
    return d !== null && d >= startOfWeek;
  }).length;

  const sentThisMonth = contacts.filter(c => {
    if (c.status !== 'sent') return false;
    const d = getContactSentDate(c);
    return d !== null && d >= startOfMonth;
  }).length;

  // Compute Time-Series Data (Emails Sent per view)
  const maxItems = 12;
  const buckets: {
    key: string;
    date: string;
    startLabel?: string;
    endLabel?: string;
    count: number;
    contacts: any[];
  }[] = [];

  const graphEndDate = new Date(latestDate);
  if (timeView === 'day') {
    graphEndDate.setDate(graphEndDate.getDate() - (offset * maxItems));
  } else if (timeView === 'week') {
    graphEndDate.setDate(graphEndDate.getDate() - (offset * maxItems * 7));
  } else if (timeView === 'month') {
    graphEndDate.setMonth(graphEndDate.getMonth() - (offset * maxItems));
  }

  if (timeView === 'day') {
    for (let i = maxItems - 1; i >= 0; i--) {
      const d = new Date(graphEndDate);
      d.setDate(graphEndDate.getDate() - i);
      buckets.push({
        key: d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
        date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        count: 0,
        contacts: []
      });
    }
  } else if (timeView === 'week') {
    for (let i = maxItems - 1; i >= 0; i--) {
      const d = new Date(graphEndDate);
      d.setDate(graphEndDate.getDate() - (i * 7));
      const firstDayOfWeek = new Date(d);
      firstDayOfWeek.setDate(d.getDate() - d.getDay());
      firstDayOfWeek.setHours(0, 0, 0, 0);
      const lastDayOfWeek = new Date(firstDayOfWeek);
      lastDayOfWeek.setDate(firstDayOfWeek.getDate() + 6);

      const weekKey = `${firstDayOfWeek.getFullYear()}-${firstDayOfWeek.getMonth() + 1}-${firstDayOfWeek.getDate()}`;
      const startLabel = firstDayOfWeek.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const endLabel = lastDayOfWeek.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const weekLabel = `${startLabel} - ${endLabel}`;
      buckets.push({
        key: weekKey,
        date: weekLabel,
        startLabel,
        endLabel,
        count: 0,
        contacts: []
      });
    }
  } else if (timeView === 'month') {
    for (let i = maxItems - 1; i >= 0; i--) {
      const d = new Date(graphEndDate);
      d.setDate(1); // prevent 31st overflow
      d.setMonth(graphEndDate.getMonth() - i);
      const monthKey = `${d.getFullYear()}-${d.getMonth() + 1}`;
      buckets.push({
        key: monthKey,
        date: d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        count: 0,
        contacts: []
      });
    }
  }

  contacts
    .filter(c => c.status === 'sent' && c.sentAt)
    .forEach(contact => {
      const date = getContactSentDate(contact);
      if (!date) return;
      let keyStr = '';
      if (timeView === 'day') {
        keyStr = date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
      } else if (timeView === 'week') {
        const firstDayOfWeek = new Date(date);
        firstDayOfWeek.setDate(date.getDate() - date.getDay());
        firstDayOfWeek.setHours(0, 0, 0, 0);
        keyStr = `${firstDayOfWeek.getFullYear()}-${firstDayOfWeek.getMonth() + 1}-${firstDayOfWeek.getDate()}`;
      } else if (timeView === 'month') {
        keyStr = `${date.getFullYear()}-${date.getMonth() + 1}`;
      }

      const bucket = buckets.find(b => b.key === keyStr);
      if (bucket) {
        bucket.count += 1;
        bucket.contacts.push(contact);
      }
    });

  // Automatically select the active bucket (latest with sent emails, or most recent)
  // so sent contacts are always displayed automatically for Day, Week, and Month!
  useEffect(() => {
    if (buckets.length > 0) {
      const lastWithEmails = [...buckets].reverse().find(b => b.count > 0);
      const target = lastWithEmails || buckets[buckets.length - 1];
      if (target) {
        setSelectedKey(target.key);
      }
    }
  }, [timeView, offset, contacts.length]);

  let canGoOlder = false;
  if (buckets.length > 0) {
    const oldestVisibleDate = new Date(buckets[0].key);
    canGoOlder = oldestVisibleDate > oldestDate;
  }

  const chartData = buckets;

  const maxCount = Math.max(...chartData.map(d => d.count), 1);

  // Normalize roles helper
  const normalizeRole = (rawRole: string | undefined) => {
    const userTargetRole = profile?.targetRole || 'Full Stack & AI Engineer';
    if (!rawRole) return userTargetRole;
    const r = sanitizeTargetRole(rawRole);
    if (!r) return userTargetRole;
    const lower = r.toLowerCase();
    if (isHRRole(lower)) {
      return userTargetRole;
    }
    if (lower === userTargetRole.toLowerCase() || lower.includes('fullstack') || lower.includes('full-stack') || lower.includes('full stack')) {
      return userTargetRole;
    }
    if (lower.includes('ui/ux') || lower.includes('design') || lower.includes('graphic')) {
      return 'Design & UI/UX';
    }
    if (lower.includes('mern') || lower.includes('node.js') || lower.includes('react') || lower.includes('node ') || lower.includes('mongo') || lower.includes('express')) {
      return 'MERN Stack Engineering';
    }
    if (lower.includes('frontend') || lower.includes('front-end') || lower.includes('front end')) {
      return 'Frontend Engineering';
    }
    if (/\bai\b/.test(lower) || /\bml\b/.test(lower) || lower.includes('artificial intelligence') || lower.includes('machine learning') || lower.includes('data scien') || lower.includes('deep learning') || /\bnlp\b/.test(lower) || /\bllm\b/.test(lower) || lower.includes('genai') || lower.includes('generative ai')) {
      return 'AI & Machine Learning';
    }
    // ruby/rails interns → Other Roles (before backend catch catches them)
    if ((lower.includes('ruby') || lower.includes('rails')) && (lower.includes('intern') || lower.includes('trainee') || lower.includes('graduate'))) {
      return 'Other Roles';
    }
    if (lower.includes('backend') || lower.includes('back-end') || lower.includes('back end') || lower.includes('ruby') || lower.includes('rails')) {
      return 'Backend';
    }
    if (/\bqa\b/.test(lower) || lower.includes('test') || lower.includes('quality') || /\bsdet\b/.test(lower)) {
      return 'Quality Assurance & Testing';
    }
    if (lower.includes('devops') || lower.includes('dev ops') || lower.includes('cloud') || lower.includes('infrastructure') || lower.includes('devsecops') || lower.includes('site reliability') || lower.includes('microservice') || /\bsre\b/.test(lower)) {
      return 'DevOps & Cloud';
    }
    // keepInOthers — these never get their own named slice
    const keepInOthers = [
      'java', 'shopify', 'risk', 'senior member', 'wordpress', 'php',
      'angular', 'vue', 'flutter', 'kotlin', 'swift', 'android', 'ios',
      'embedded', 'firmware', 'erp', 'sap', 'salesforce',
      'founding', 'technical support', 'graduate engineer',
      'support engineer', 'performance engineer'
    ];
    if (keepInOthers.some(kw => lower.includes(kw))) {
      return 'Other Roles';
    }
    if (lower.includes('software engineer') || lower.includes('software developer') || lower.includes('software development') || /\bsde\b/.test(lower) || /\bswe\b/.test(lower) || lower.includes('sde1') || lower.includes('sde2') || lower.includes('swe1') || lower.includes('swe2') || lower.includes('engineer') || lower.includes('developer')) {
      return 'Software Engineering';
    }
    // Generic intern/trainee/graduate with no clear specialty → Other Roles
    if (lower.includes('intern') || lower.includes('trainee') || lower.includes('graduate')) {
      return 'Other Roles';
    }
    return 'Other Roles';
  };
  // Calculate Role Distribution strictly based on sent emails
  const roleDataMap = new Map<string, number>();
  contacts.filter(c => c.status === 'sent' && c.sentAt).forEach(c => {
    const role = normalizeRole(c.role);
    roleDataMap.set(role, (roleDataMap.get(role) || 0) + 1);
  });
  type RoleEntry = { name: string; value: number; subRoles?: string };
  let sortedRoles: RoleEntry[] = Array.from(roleDataMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  let topRoleNames: string[] = sortedRoles.map(r => r.name);
  if (sortedRoles.length > 10) {
    // Separate 'Other Roles' (already accumulated by normalizeRole) from named buckets
    const existingOther = sortedRoles.find(r => r.name === 'Other Roles');
    const namedRoles = sortedRoles.filter(r => r.name !== 'Other Roles');
    const topNamed = namedRoles.slice(0, 10);
    topRoleNames = topNamed.map(r => r.name);
    const overflowRoles = namedRoles.slice(10);
    const overflowCount = overflowRoles.reduce((sum, role) => sum + role.value, 0);
    const overflowNames = overflowRoles.map(r => `${r.name} (${r.value})`).join(', ');
    const totalOtherCount = (existingOther?.value ?? 0) + overflowCount;
    if (totalOtherCount > 0) {
      topNamed.push({ name: 'Other Roles', value: totalOtherCount, subRoles: overflowNames || undefined });
    }
    sortedRoles = topNamed;
  } else {
    // Even when <= 10 buckets, ensure 'Other Roles' is always last
    const otherIdx = sortedRoles.findIndex(r => r.name === 'Other Roles');
    if (otherIdx !== -1 && otherIdx !== sortedRoles.length - 1) {
      const [other] = sortedRoles.splice(otherIdx, 1);
      sortedRoles.push(other);
    }
  }

  const roleData = sortedRoles;

  let selectedRoleContacts: typeof contacts = [];
  if (selectedRoleKey) {
    if (selectedRoleKey === 'Other Roles') {
      selectedRoleContacts = contacts.filter(c => c.status === 'sent' && c.sentAt && (normalizeRole(c.role) === 'Other Roles' || !topRoleNames.includes(normalizeRole(c.role))));
    } else {
      selectedRoleContacts = contacts.filter(c => c.status === 'sent' && c.sentAt && normalizeRole(c.role) === selectedRoleKey);
    }
  }

  const COLORS = ['#e11d48', '#3b82f6', '#f97316', '#7c3aed', '#eab308', '#14b8a6', '#ec4899', '#22c55e', '#0ea5e9', '#84cc16', '#a16207'];

  const downloadPDF = () => {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    let pdfContacts = contacts;
    if (pdfStartDate) {
      const start = new Date(pdfStartDate);
      start.setHours(0, 0, 0, 0);
      pdfContacts = pdfContacts.filter(c => {
        const d = getContactSentDate(c);
        return d !== null && d >= start;
      });
    }
    if (pdfEndDate) {
      const end = new Date(pdfEndDate);
      end.setHours(23, 59, 59, 999);
      pdfContacts = pdfContacts.filter(c => {
        const d = getContactSentDate(c);
        return d !== null && d <= end;
      });
    }

    const pdfSentEmails = pdfContacts.filter(c => c.status === 'sent' && c.sentAt).length;
    const pdfFailedEmails = pdfContacts.filter(c => c.status === 'failed').length;
    const pdfTotalLeads = pdfContacts.length;

    const refDate = pdfEndDate ? new Date(pdfEndDate) : new Date();
    const startOfRef = new Date(refDate);
    startOfRef.setHours(0, 0, 0, 0);
    const startOfRefWeek = new Date(startOfRef);
    startOfRefWeek.setDate(startOfRefWeek.getDate() - 6);
    const startOfRefMonth = new Date(startOfRef);
    startOfRefMonth.setDate(startOfRefMonth.getDate() - 29);

    const pdfSentToday = pdfContacts.filter(c => {
      if (c.status !== 'sent') return false;
      const d = getContactSentDate(c);
      return d !== null && d >= startOfRef;
    }).length;
    const pdfSentThisWeek = pdfContacts.filter(c => {
      if (c.status !== 'sent') return false;
      const d = getContactSentDate(c);
      return d !== null && d >= startOfRefWeek;
    }).length;
    const pdfSentThisMonth = pdfContacts.filter(c => {
      if (c.status !== 'sent') return false;
      const d = getContactSentDate(c);
      return d !== null && d >= startOfRefMonth;
    }).length;

    // Build velocity rows using pdfContacts and the refDate
    const velocityRows = (() => {
      const tmp: { key: string; date: string; count: number; companies: string[] }[] = [];
      const end = new Date(refDate);

      let startD = new Date(end);
      startD.setDate(startD.getDate() - 29); // fallback to 30 days window if no start date
      if (pdfStartDate) {
        startD = new Date(pdfStartDate);
      }

      const diffTime = Math.abs(end.getTime() - startD.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      const daysToIterate = Math.max(0, Math.min(diffDays, 60)); // limit to 60 days

      for (let i = daysToIterate; i >= 0; i--) {
        const d = new Date(end);
        d.setDate(end.getDate() - i);
        tmp.push({
          key: d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
          date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          count: 0,
          companies: []
        });
      }
      pdfContacts.filter(c => c.status === 'sent' && c.sentAt).forEach(c => {
        const d = getContactSentDate(c);
        if (!d) return;
        const key = d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        const bucket = tmp.find(b => b.key === key);
        if (bucket) {
          bucket.count += 1;
          if (c.company && !bucket.companies.includes(c.company)) {
            bucket.companies.push(c.company);
          }
        }
      });
      // Show all days in the selected range to give an accurate timeline representation
      return tmp;
    })();

    const maxCount = Math.max(...velocityRows.map(b => b.count), 1);
    const velocityRowsHTML = velocityRows.length === 0
      ? '<tr><td colspan="2" style="padding:14px;text-align:center;color:#a8a29e;font-size:12px;">No emails sent in this period.</td></tr>'
      : velocityRows.map(b => {
        return `
          <tr class="tbl-row">
            <td style="width:100px;padding:14px;border-bottom:1px solid #EAE6DB;font-size:13px;color:#57534e;vertical-align:top;">${b.date}</td>
            <td style="padding:14px;border-bottom:1px solid #EAE6DB;vertical-align:top;">
              <div style="display:flex;align-items:center;gap:10px;">
                <div style="flex:1;background:#F4F0E6;border-radius:4px;height:8px;">
                  <div style="width:${b.count > 0 ? Math.round((b.count / maxCount) * 100) : 0}%;height:8px;background:${b.count > 0 ? '#1D4ED8' : '#EAE6DB'};border-radius:4px;"></div>
                </div>
                <span style="min-width:32px;text-align:right;font-weight:700;font-size:13px;color:${b.count > 0 ? '#1D4ED8' : '#a8a29e'}">${b.count}</span>
              </div>
            </td>
          </tr>`
      }).join('');

    const roleDataMap = new Map<string, number>();
    pdfContacts.filter(c => c.status === 'sent' && c.sentAt).forEach(c => {
      const role = normalizeRole(c.role);
      roleDataMap.set(role, (roleDataMap.get(role) || 0) + 1);
    });
    let sortedRoles = Array.from(roleDataMap.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    if (sortedRoles.length > 10) {
      const existingOther = sortedRoles.find(r => r.name === 'Other Roles');
      const namedRoles = sortedRoles.filter(r => r.name !== 'Other Roles');
      const topNamed = namedRoles.slice(0, 10);
      const overflowRoles = namedRoles.slice(10);
      const overflowCount = overflowRoles.reduce((sum, role) => sum + role.value, 0);
      const totalOtherCount = (existingOther?.value ?? 0) + overflowCount;
      if (totalOtherCount > 0) {
        topNamed.push({ name: 'Other Roles', value: totalOtherCount });
      }
      sortedRoles = topNamed;
    } else {
      const otherIdx = sortedRoles.findIndex(r => r.name === 'Other Roles');
      if (otherIdx !== -1 && otherIdx !== sortedRoles.length - 1) {
        const [other] = sortedRoles.splice(otherIdx, 1);
        sortedRoles.push(other);
      }
    }
    const pdfRoleData = sortedRoles;
    const maxRoleCount = Math.max(...pdfRoleData.map(r => r.value), 1);

    const roleRowsHTML = pdfRoleData.map((entry, i) => `
      <tr class="tbl-row">
        <td style="padding:14px;border-bottom:1px solid #EAE6DB;font-size:13px;color:#1c1917;">
          <span style="display:inline-block;width:10px;height:10px;background:${COLORS[i % COLORS.length]};border-radius:50%;margin-right:8px;vertical-align:middle;"></span>
          ${entry.name}
        </td>
        <td style="padding:14px;border-bottom:1px solid #EAE6DB;text-align:right;font-weight:700;color:#1D4ED8;font-size:14px;width:60px;">${entry.value}</td>
        <td style="padding:14px;border-bottom:1px solid #EAE6DB;text-align:right;color:#78716c;font-size:13px;width:60px;">${pdfSentEmails > 0 ? Math.round((entry.value / pdfSentEmails) * 100) : 0}%</td>
      </tr>`).join('');

    const seenEmails = new Set<string>();
    const contactRowsHTML = pdfContacts
      .filter(c => c.status === 'sent' && c.sentAt)
      .sort((a, b) => {
        const timeA = (getContactSentDate(a) || new Date(0)).getTime();
        const timeB = (getContactSentDate(b) || new Date(0)).getTime();
        return timeB - timeA;
      })
      .filter(c => {
        if (seenEmails.has(c.email)) return false;
        seenEmails.add(c.email);
        return true;
      })
      .map(c => {
        const sentD = getContactSentDate(c);
        const d = sentD ? sentD.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '-';
        const e = c.email.split(',').map(em => em.trim()).join('<br>');
        return `
          <tr class="tbl-row">
            <td style="padding:14px;border-bottom:1px solid #EAE6DB;font-size:12px;color:#78716c;vertical-align:top;">${d}</td>
            <td style="padding:14px;border-bottom:1px solid #EAE6DB;font-size:13px;font-weight:700;color:#1c1917;vertical-align:top;">${c.company || 'Direct Opportunity'}</td>
            <td style="padding:14px;border-bottom:1px solid #EAE6DB;font-size:13px;color:#1c1917;vertical-align:top;">${c.name || '-'}</td>
            <td style="padding:14px;border-bottom:1px solid #EAE6DB;font-size:13px;color:#44403c;vertical-align:top;">
              <div style="line-height:1.4; display:flex; align-items:center; gap:4px;">
                ${isHRRole(c.role) ? '<span style="font-size:12px;" title="Hiring Manager / Recruiter">💼</span>' : ''}
                <span>${c.role || '-'}</span>
              </div>
            </td>
            <td style="padding:14px;border-bottom:1px solid #EAE6DB;font-size:12px;color:#78716c;font-family:monospace;vertical-align:top;overflow-wrap:anywhere;">${e}</td>
          </tr>
        `;
      }).join('');

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Outreach - Analytics Report</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Inter', system-ui, sans-serif; background: #FCFBF8; color: #1c1917; padding: 40px; font-size: 13px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #EAE6DB; padding-bottom: 20px; margin-bottom: 32px; }
    .brand { font-size: 22px; font-weight: 900; color: #1c1917; letter-spacing: -0.5px; }
    .report-meta { text-align: right; color: #78716c; font-size: 12px; line-height: 1.6; }
    .report-meta strong { display: block; font-size: 13px; font-weight: 700; color: #1c1917; margin-bottom: 2px; }
    .section-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.5px; color: #78716c; margin-bottom: 14px; }
    .stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 28px; }
    .stat-card { background: #fff; border: 1px solid #EAE6DB; border-radius: 10px; padding: 18px 20px; }
    .stat-label { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.2px; color: #78716c; margin-bottom: 8px; }
    .stat-value { font-size: 30px; font-weight: 900; color: #1c1917; line-height: 1; }
    .stat-sub { font-size: 11px; color: #a8a29e; margin-top: 5px; }
    .stat-card.accent .stat-value { color: #1D4ED8; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    .tbl-header td, .tbl-header th { background: #F4F0E6; padding: 12px 14px; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.2px; color: #78716c; text-align: left; border-bottom: 2px solid #EAE6DB; }
    tr { page-break-inside: avoid; }
    .tbl-row:nth-child(even) { background-color: #FAF9F6; }
    .section-block { background: #fff; border: 1px solid #EAE6DB; border-radius: 12px; padding: 22px 24px; margin-bottom: 22px; overflow: hidden; }
    .footer { margin-top: 36px; padding-top: 14px; border-top: 1px solid #EAE6DB; font-size: 11px; color: #a8a29e; text-align: center; }
    @page { margin: 48px 40px; }
    @media print { body { padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Outreach</div>
      <div style="font-size:13px;color:#78716c;margin-top:4px;">Outreach Analytics Report</div>
    </div>
    <div class="report-meta">
      <strong>Generated on</strong>${dateStr}
    </div>
  </div>

  <div class="section-title">Campaign Overview</div>
  <div class="stats-grid">
    <div class="stat-card accent">
      <div class="stat-label">Total Leads</div>
      <div class="stat-value">${pdfTotalLeads}</div>
      <div class="stat-sub">Contacts in date range</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Emails Sent</div>
      <div class="stat-value" style="color:#16a34a">${pdfSentEmails}</div>
      <div class="stat-sub">Successfully dispatched</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Failed</div>
      <div class="stat-value" style="color:#b91c1c">${pdfFailedEmails}</div>
      <div class="stat-sub">Delivery failures</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Daily Sent</div>
      <div class="stat-value">${pdfSentToday}</div>
      <div class="stat-sub">On the final day</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Weekly Sent</div>
      <div class="stat-value">${pdfSentThisWeek}</div>
      <div class="stat-sub">In the last 7 days</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Monthly Sent</div>
      <div class="stat-value">${pdfSentThisMonth}</div>
      <div class="stat-sub">In the last 30 days</div>
    </div>
  </div>
  <div class="section-block">
    <div class="section-title">Sending Velocity &mdash; Last 12 Days</div>
    <table>
      <thead>
        <tr class="tbl-header">
          <th style="width:100px;">Date</th>
          <th>Emails Sent</th>
        </tr>
      </thead>
      <tbody>${velocityRowsHTML}</tbody>
    </table>
  </div>

  <div class="section-block">
    <div class="section-title">Recipient Job Title Distribution</div>
    <table>
      <thead>
        <tr class="tbl-header">
          <th>Role Bucket</th>
          <th style="width:60px;text-align:right;">Count</th>
          <th style="width:60px;text-align:right;">Share</th>
        </tr>
      </thead>
      <tbody>${roleRowsHTML}</tbody>
    </table>
    <p style="font-size:11px;color:#a8a29e;margin-top:10px;">Note: Role distribution charts your Target Job Role when a recruiter is detected, or the recipient's job title otherwise.</p>
  </div>

  <div class="section-block" style="page-break-before: always; padding-top: 32px;">
    <div class="section-title">Sent Contacts Detail</div>
    <table>
      <thead>
        <tr class="tbl-header">
          <th style="width:70px;">Date Sent</th>
          <th style="width:110px;">Company</th>
          <th style="width:120px;">Recruiter</th>
          <th style="width:140px;">Role</th>
          <th style="width:260px;">Email</th>
        </tr>
      </thead>
      <tbody>${contactRowsHTML}</tbody>
    </table>
  </div>

  <div class="footer">Outreach &bull; Generated automatically from your outreach data &bull; ${dateStr}</div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (win) {
      setTimeout(() => {
        win.print();
        URL.revokeObjectURL(url);
      }, 800);
    } else {
      // Fallback: direct navigate if popup blocked
      window.location.href = url;
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin"></div>
          <p className="text-sm font-semibold text-stone-500 animate-pulse uppercase tracking-widest">Loading Analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in pb-12 [&_.recharts-wrapper]:outline-none! [&_.recharts-surface]:outline-none! [&_svg]:outline-none! [&_path]:outline-none! [&_rect]:outline-none! [&_g]:outline-none!">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-card-border/50">
        <div className="flex-1 min-w-0 pr-4 space-y-1.5">
          <h1 className="page-title truncate">
            Analytics Dashboard
          </h1>
          <p className="text-sm text-stone-500 mt-1.5">
            Track your campaign sending progress, outbound velocity and role distribution in real-time based on sent emails.
          </p>
        </div>
        <button
          onClick={handleOpenPdfModal}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold uppercase tracking-wider hover:bg-primary/90 transition-all shadow-sm shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export Report
        </button>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-6 border-b border-stone-200/60 mt-2">
        <button
          onClick={() => handleTabChange('sending')}
          className={`pb-3 text-sm font-bold border-b-2 transition-colors ${activeTab === 'sending'
            ? 'border-primary text-stone-900'
            : 'border-transparent text-stone-400 hover:text-stone-700 hover:border-stone-300'
            }`}
        >
          Sending Progress
        </button>
        <button
          onClick={() => handleTabChange('roles')}
          className={`pb-3 text-sm font-bold border-b-2 transition-colors ${activeTab === 'roles'
            ? 'border-primary text-stone-900'
            : 'border-transparent text-stone-400 hover:text-stone-700 hover:border-stone-300'
            }`}
        >
          Role Distribution
        </button>
      </div>

      {activeTab === 'sending' ? (
        <div className="space-y-6 animate-fade-in">

          {/* KPI CARDS */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

            {/* Metric 1 */}
            <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted font-medium uppercase tracking-wider">Today Sent</p>
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                  <Mail className="w-4 h-4" />
                </div>
              </div>
              <h3 className="text-3xl font-bold mt-2 text-stone-900">
                {sentToday}
              </h3>
              <p className="text-xs text-muted mt-2">Emails dispatched since midnight today</p>
            </div>

            {/* Metric 2 */}
            <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted font-medium uppercase tracking-wider">Weekly Sent</p>
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
                  <Activity className="w-4 h-4" />
                </div>
              </div>
              <h3 className="text-3xl font-bold mt-2 text-stone-900">
                {sentThisWeek}
              </h3>
              <p className="text-xs text-muted mt-2">Emails dispatched in the last 7 days</p>
            </div>

            {/* Metric 3 */}
            <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted font-medium uppercase tracking-wider">Monthly Sent</p>
                <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center border border-orange-100">
                  <BarChart3 className="w-4 h-4" />
                </div>
              </div>
              <h3 className="text-3xl font-bold mt-2 text-stone-900">
                {sentThisMonth}
              </h3>
              <p className="text-xs text-muted mt-2">Emails dispatched in the last 30 days</p>
            </div>

          </div>

          {/* TIME-SERIES BAR CHART */}
          <div className="glass-panel p-6 rounded-2xl mt-6 relative overflow-hidden">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-primary" /> Sending Velocity
                </h2>
                <div className="flex items-center gap-2 flex-wrap mt-1">
                  <p className="text-xs text-muted">
                    Emails dispatched over the last 12 {timeView === 'day' ? 'days' : timeView === 'week' ? 'weeks' : 'months'}
                  </p>
                  {timeView === 'week' && selectedKey && (() => {
                    const activeBucket = chartData.find(b => b.key === selectedKey);
                    return activeBucket ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 text-[10px] font-bold">
                        Week: {activeBucket.date}
                      </span>
                    ) : null;
                  })()}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex bg-stone-100 p-1 rounded-xl shadow-inner border border-stone-200/60">
                  <button
                    onClick={() => setTimeView('day')}
                    className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${timeView === 'day' ? 'bg-white text-stone-900 shadow-sm border border-stone-200/60' : 'text-stone-500 hover:text-stone-700'}`}
                  >
                    Day
                  </button>
                  <button
                    onClick={() => setTimeView('week')}
                    className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${timeView === 'week' ? 'bg-white text-stone-900 shadow-sm border border-stone-200/60' : 'text-stone-500 hover:text-stone-700'}`}
                  >
                    Week
                  </button>
                  <button
                    onClick={() => setTimeView('month')}
                    className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${timeView === 'month' ? 'bg-white text-stone-900 shadow-sm border border-stone-200/60' : 'text-stone-500 hover:text-stone-700'}`}
                  >
                    Month
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 mt-4">
              {/* Left Button */}
              <button
                onClick={() => setOffset(o => o + 1)}
                disabled={!canGoOlder}
                className={`shrink-0 p-2 bg-white rounded-full shadow-sm border border-stone-200 transition-all ${!canGoOlder ? 'text-stone-300 opacity-40 cursor-not-allowed shadow-none' : 'text-stone-500 hover:text-stone-900 hover:bg-stone-50'}`}
                title="Older"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div className="flex-1 min-w-0 overflow-x-auto no-scrollbar">
                <div className="flex items-end justify-between min-w-165 w-full h-56 pt-4 pb-1 px-2">
                  {chartData.length === 0 ? (
                    <div className="w-full h-full flex items-center justify-center text-sm font-medium text-stone-400">
                      No email sending data available yet.
                    </div>
                  ) : (
                    chartData.map((data, idx) => {
                      const heightPercentage = (data.count / maxCount) * 100;
                      const isSelected = selectedKey === data.key;
                      const isDimmed = Boolean(selectedKey && !isSelected);
                      const axisLabel = timeView === 'week' ? (data.startLabel || data.date) : data.date;
                      return (
                        <div
                          key={idx}
                          onClick={() => data.count > 0 && setSelectedKey(data.key)}
                          title={timeView === 'week' ? `Week of ${data.date} (${data.count} sent)` : `${data.date} (${data.count} sent)`}
                          className={`flex flex-col items-center flex-1 min-w-0 h-full justify-end group ${data.count > 0 ? 'cursor-pointer' : 'cursor-default'}`}
                        >
                          {/* Bar + Count Badge Column */}
                          <div className="flex flex-col items-center justify-end w-full flex-1 min-h-0 px-1">
                            <div
                              className={`transition-all duration-200 text-[10px] font-extrabold shadow-xs border px-2 py-0.5 rounded-md mb-1.5 pointer-events-none z-10 whitespace-nowrap ${
                                data.count > 0
                                  ? 'opacity-100 translate-y-0'
                                  : 'opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0'
                              } ${
                                isSelected
                                  ? 'bg-primary text-white border-primary shadow-primary/25 scale-105'
                                  : 'bg-white text-stone-700 border-stone-200'
                              } ${isDimmed && data.count > 0 ? 'opacity-40' : ''}`}
                            >
                              {data.count} sent
                            </div>
                            <div
                              className={`w-full max-w-10 bg-primary/80 rounded-t-xl transition-all duration-300 ease-out shadow-sm shadow-primary/15 ${
                                data.count > 0 ? 'group-hover:bg-primary group-hover:-translate-y-0.5' : ''
                              } ${isSelected ? 'bg-primary shadow-md shadow-primary/35' : ''} ${
                                isDimmed ? 'opacity-30' : ''
                              }`}
                              style={{ height: `${Math.max(heightPercentage, 3)}%`, minHeight: '4px' }}
                            />
                          </div>

                          {/* Crisp Single-Line X-Axis Baseline */}
                          <div className="w-full border-t border-stone-200/70 pt-2 flex items-center justify-center shrink-0">
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold leading-tight whitespace-nowrap transition-colors ${
                                isSelected
                                  ? 'bg-primary/10 text-primary'
                                  : 'text-stone-500 group-hover:text-stone-800'
                              }`}
                            >
                              {axisLabel}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Button */}
              <button
                onClick={() => setOffset(o => Math.max(0, o - 1))}
                disabled={offset === 0}
                className={`shrink-0 p-2 bg-white rounded-full shadow-sm border border-stone-200 text-stone-500 transition-all ${offset === 0 ? 'opacity-40 cursor-not-allowed shadow-none' : 'hover:text-stone-900 hover:bg-stone-50'}`}
                title="Newer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {selectedKey && (
            <div ref={sendingContactsRef} className="glass-panel p-6 rounded-2xl mt-6 animate-scale-in">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                    <Mail className="w-5 h-5 text-primary" /> Emails Sent
                  </h3>
                  <p className="text-xs text-stone-500 mt-1">
                    A total of <span className="font-bold text-stone-700">{buckets.find(b => b.key === selectedKey)?.count || 0} emails</span> were dispatched {
                      timeView === 'day' 
                        ? <>on <span className="font-bold text-stone-700">{buckets.find(b => b.key === selectedKey)?.date}</span></>
                        : timeView === 'week'
                          ? <>during <span className="font-bold text-stone-700">Week of {buckets.find(b => b.key === selectedKey)?.date}</span></>
                          : <>in <span className="font-bold text-stone-700">{buckets.find(b => b.key === selectedKey)?.date}</span></>
                    }.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search contacts..."
                      value={sendingSearch}
                      onChange={(e) => setSendingSearch(e.target.value)}
                      className="pl-9 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20 w-48 sm:w-64 transition-all placeholder:text-stone-400"
                    />
                  </div>
                  <select
                    value={sendingSort}
                    onChange={(e) => setSendingSort(e.target.value as 'latest' | 'oldest')}
                    className="px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm font-medium text-stone-700 focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20 cursor-pointer appearance-none pr-8 relative"
                    style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 24 24\' stroke=\'%23a8a29e\'%3E%3Cpath stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'2\' d=\'M19 9l-7 7-7-7\'%3E%3C/path%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0.5rem center', backgroundSize: '1.2em' }}
                  >
                    <option value="latest">Latest First</option>
                    <option value="oldest">Oldest First</option>
                  </select>
                  <button
                    onClick={() => setSelectedKey(null)}
                    className="p-2 text-stone-400 hover:text-stone-900 hover:bg-stone-100 rounded-xl transition-all shrink-0"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="space-y-3 max-h-100 overflow-y-auto custom-scrollbar pr-2">
                {[...(buckets.find(b => b.key === selectedKey)?.contacts || [])]
                  .filter(c => {
                    const s = sendingSearch.toLowerCase();
                    return !s || c.company?.toLowerCase().includes(s) || c.email?.toLowerCase().includes(s) || c.role?.toLowerCase().includes(s) || c.name?.toLowerCase().includes(s);
                  })
                  .sort((a, b) => {
                    const timeA = (getContactSentDate(a) || new Date(0)).getTime();
                    const timeB = (getContactSentDate(b) || new Date(0)).getTime();
                    return sendingSort === 'latest' ? timeB - timeA : timeA - timeB;
                  })
                  .map((contact, idx) => (
                    <div key={idx} className="flex items-center justify-between p-4 rounded-xl border border-stone-200/60 bg-stone-50/50 hover:bg-white hover:shadow-sm transition-all group">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center flex-1 pr-6">

                        {/* 1. Company & Email */}
                        <div className="flex flex-col sm:col-span-4 min-w-0">
                          <span className="text-sm font-bold text-primary truncate">{contact.company || 'Direct Opportunity'}</span>
                          <div className="flex flex-col mt-0.5 gap-0.5">
                            {contact.email.split(',').map((email: string, i: number) => (
                              <span key={i} className="text-xs font-mono text-stone-500 truncate">
                                {email.trim()}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* 2. Target Role */}
                        <div className="flex flex-col sm:col-span-4">
                          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-0.5">Target Role</span>
                          <div className="relative flex items-center pt-1 gap-1.5">
                            {isHRRole(contact.role) && (
                              <div className="shrink-0 flex items-center justify-center relative group/icon" title="Hiring Manager / Recruiter">
                                <Briefcase className="w-3.5 h-3.5 text-amber-500" />
                              </div>
                            )}
                            <span className="text-sm font-medium text-stone-700 truncate max-w-full">{contact.role || 'No Role'}</span>
                          </div>
                        </div>

                        {/* 3. Recruiter */}
                        <div className="flex flex-col sm:col-span-2">
                          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-0.5">Recruiter</span>
                          <span className="text-sm font-medium text-stone-900 truncate">{contact.name || 'Unknown'}</span>
                        </div>

                        {/* 4. Time / Date */}
                        <div className="flex flex-col sm:col-span-2 sm:items-end">
                          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-0.5">
                            {timeView === 'day' ? 'Time Sent' : 'Date & Time'}
                          </span>
                          <span 
                            className="text-sm font-bold text-stone-500"
                            title={getContactSentDate(contact)?.toLocaleString('en-US')}
                          >
                            {getContactSentDate(contact)
                              ? (timeView === 'day'
                                  ? getContactSentDate(contact)!.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
                                  : getContactSentDate(contact)!.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))
                              : '-'}
                          </span>
                        </div>

                      </div>
                      <Link
                        href={`/contacts?search=${encodeURIComponent(contact.email)}`}
                        className="p-2 shrink-0 bg-white border border-stone-200 rounded-lg text-stone-500 hover:text-primary hover:border-primary/30 shadow-sm opacity-0 group-hover:opacity-100 transition-all"
                        title="View Contact"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  ))}
              </div>
            </div>
          )}

        </div>
      ) : (
        <div className="animate-fade-in">

          {/* ROLE DISTRIBUTION PIE CHART */}
          <div className="glass-panel p-6 rounded-2xl relative flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-bold text-stone-900 tracking-tight flex items-center gap-2">
                  <PieChartIcon className="w-6 h-6 text-indigo-500" />
                  Recipient Job Titles
                  <span className="text-sm font-bold bg-indigo-100 text-indigo-700 px-2.5 py-0.5 rounded-full ml-2">
                    Total: {contacts.filter(c => c.status === 'sent' && c.sentAt).length}
                  </span>
                </h2>
                <p className="text-sm text-stone-500 mt-1 max-w-xl leading-relaxed">
                  Breakdown of the job titles of the people receiving your emails. Click any slice to view corresponding contacts.
                </p>
              </div>
            </div>
            {roleData.length === 0 ? (
              <div className="w-full h-100 flex items-center justify-center text-sm font-medium text-stone-400">
                No role data available yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start mt-4">

                {/* PIE CHART (LEFT) */}
                <div className="relative w-full flex justify-center [&_.recharts-wrapper]:outline-none! focus:outline-none" style={{ height: '400px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart className="focus:outline-none" style={{ outline: 'none' }}>
                      <Pie
                        data={roleData}
                        cx="50%"
                        cy="50%"
                        innerRadius={100}
                        outerRadius={140}
                        paddingAngle={5}
                        dataKey="value"
                        stroke="none"
                        style={{ outline: 'none' }}
                      >
                        {roleData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={COLORS[index % COLORS.length]}
                            style={{ outline: 'none' }}
                            className="focus:outline-none cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => setSelectedRoleKey(entry.name === selectedRoleKey ? null : entry.name)}
                          />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)' }}
                        itemStyle={{ color: '#1c1917', fontWeight: 600 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                {/* CUSTOM LEGEND TABLE (RIGHT) */}
                <div className="w-full h-full pr-2">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-stone-200/60">
                        <th className="pb-3 text-xs sm:text-sm font-bold text-stone-400 uppercase tracking-wider">Role</th>
                        <th className="pb-3 text-xs sm:text-sm font-bold text-stone-400 uppercase tracking-wider text-right">Count</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200/60">
                      {roleData.map((entry, index) => (
                        <tr
                          key={index}
                          className={`hover:bg-stone-50/50 transition-colors cursor-pointer ${selectedRoleKey === entry.name ? 'bg-stone-50/80' : ''}`}
                          onClick={() => setSelectedRoleKey(entry.name === selectedRoleKey ? null : entry.name)}
                        >
                          <td className="py-2.5 px-2">
                            <div className="flex items-start gap-2.5">
                              <div
                                className="w-3 h-3 rounded-full shrink-0 mt-1"
                                style={{ backgroundColor: COLORS[index % COLORS.length] }}
                              />
                              <div className="flex flex-col min-w-0">
                                <div className="flex items-center gap-1.5 max-w-50 lg:max-w-70" title={entry.name}>
                                  <span className="text-sm font-semibold text-stone-800 truncate">
                                    {entry.name}
                                  </span>
                                  {entry.name === 'Hiring Managers & Recruiters' && (
                                    <div className="group/hr relative flex items-center shrink-0">
                                      <Info className="w-3.5 h-3.5 text-stone-400 hover:text-indigo-500 transition-colors cursor-help" />
                                      <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-48 p-2 bg-stone-900 text-white text-[10px] font-medium rounded-lg opacity-0 group-hover/hr:opacity-100 pointer-events-none transition-all duration-200 shadow-xl z-50 text-center leading-relaxed translate-y-1 group-hover/hr:translate-y-0 whitespace-normal">
                                        These are the recruiters you emailed, not the jobs you applied for.
                                        <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-stone-900 rotate-45"></div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                                {entry.subRoles && (
                                  <span className="text-xs text-stone-500 mt-0.5 line-clamp-2 max-w-50 lg:max-w-70" title={entry.subRoles}>
                                    Includes: {entry.subRoles}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            <span className="text-sm font-bold text-stone-900 bg-stone-100 px-2 py-0.5 rounded-md">
                              {entry.value}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

              </div>
            )}
          </div>

          {selectedRoleKey && (
            <div ref={roleContactsRef} className="glass-panel p-6 rounded-2xl mt-6 animate-scale-in">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                    <PieChartIcon className="w-5 h-5 text-indigo-500" /> Contacts in Role
                  </h3>
                  <p className="text-xs text-stone-500 mt-1">
                    Showing <span className="font-bold text-stone-700">{selectedRoleContacts.length} recipients</span> with a job title in <span className="font-bold text-stone-700">{selectedRoleKey}</span>.
                  </p>
                  {selectedRoleKey === 'Hiring Managers & Recruiters' && (
                    <div className="mt-2 inline-flex items-center gap-1.5 bg-amber-50 text-amber-800 text-xs font-medium px-2.5 py-1.5 rounded-md border border-amber-200">
                      <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>Note: These are the recruiters you emailed, not the jobs you applied for.</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search contacts..."
                      value={roleSearch}
                      onChange={(e) => setRoleSearch(e.target.value)}
                      className="pl-9 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20 w-48 sm:w-64 transition-all placeholder:text-stone-400"
                    />
                  </div>
                  <select
                    value={roleSort}
                    onChange={(e) => setRoleSort(e.target.value as 'latest' | 'oldest')}
                    className="px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm font-medium text-stone-700 focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20 cursor-pointer appearance-none pr-8 relative"
                    style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 24 24\' stroke=\'%23a8a29e\'%3E%3Cpath stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'2\' d=\'M19 9l-7 7-7-7\'%3E%3C/path%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0.5rem center', backgroundSize: '1.2em' }}
                  >
                    <option value="latest">Latest First</option>
                    <option value="oldest">Oldest First</option>
                  </select>
                  <button
                    onClick={() => setSelectedRoleKey(null)}
                    className="p-2 text-stone-400 hover:text-stone-900 hover:bg-stone-100 rounded-xl transition-all shrink-0"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="space-y-3 max-h-100 overflow-y-auto custom-scrollbar pr-2">
                {[...selectedRoleContacts]
                  .filter(c => {
                    const s = roleSearch.toLowerCase();
                    return !s || c.company?.toLowerCase().includes(s) || c.email?.toLowerCase().includes(s) || c.role?.toLowerCase().includes(s) || c.name?.toLowerCase().includes(s);
                  })
                  .sort((a, b) => {
                    const timeA = (getContactSentDate(a) || new Date(0)).getTime();
                    const timeB = (getContactSentDate(b) || new Date(0)).getTime();
                    return roleSort === 'latest' ? timeB - timeA : timeA - timeB;
                  })
                  .map((contact, idx) => (
                    <div key={idx} className="flex items-center justify-between p-4 rounded-xl border border-stone-200/60 bg-stone-50/50 hover:bg-white hover:shadow-sm transition-all group">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center flex-1 pr-6">

                        {/* 1. Company & Email */}
                        <div className="flex flex-col sm:col-span-4 min-w-0">
                          <span className="text-sm font-bold text-primary truncate">{contact.company || 'Direct Opportunity'}</span>
                          <div className="flex flex-col mt-0.5 gap-0.5">
                            {contact.email.split(',').map((email: string, i: number) => (
                              <span key={i} className="text-xs font-mono text-stone-500 truncate">
                                {email.trim()}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* 2. Target Role */}
                        <div className="flex flex-col sm:col-span-4">
                          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-0.5">Target Role</span>
                          <div className="relative flex items-center pt-1 gap-1.5">
                            {isHRRole(contact.role) && (
                              <div className="shrink-0 flex items-center justify-center relative group/icon" title="Hiring Manager / Recruiter">
                                <Briefcase className="w-3.5 h-3.5 text-amber-500" />
                              </div>
                            )}
                            <span className="text-sm font-medium text-stone-700 truncate max-w-full">{contact.role || 'No Role'}</span>
                          </div>
                        </div>

                        {/* 3. Recruiter */}
                        <div className="flex flex-col sm:col-span-2">
                          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-0.5">Recruiter</span>
                          <span className="text-sm font-medium text-stone-900 truncate">{contact.name || 'Unknown'}</span>
                        </div>

                        {/* 4. Date */}
                        <div className="flex flex-col sm:col-span-2 sm:items-end">
                          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-0.5">Date Sent</span>
                          <span 
                            className="text-sm font-bold text-stone-500"
                            title={getContactSentDate(contact)?.toLocaleString('en-US')}
                          >
                            {getContactSentDate(contact)
                              ? getContactSentDate(contact)!.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                              : '-'}
                          </span>
                        </div>

                      </div>
                      <Link
                        href={`/contacts?search=${encodeURIComponent(contact.email)}`}
                        className="p-2 shrink-0 bg-white border border-stone-200 rounded-lg text-stone-500 hover:text-primary hover:border-primary/30 shadow-sm opacity-0 group-hover:opacity-100 transition-all"
                        title="View Contact"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  ))}
              </div>
            </div>
          )}

        </div>
      )}

      {/* Date Range Modal for PDF Export */}
      <PdfExportModal
        isOpen={showPdfModal}
        onClose={() => setShowPdfModal(false)}
        pdfStartDate={pdfStartDate}
        pdfEndDate={pdfEndDate}
        pdfDateMode={pdfDateMode}
        setPdfStartDate={setPdfStartDate}
        setPdfEndDate={setPdfEndDate}
        setPdfDateMode={setPdfDateMode}
        handlePdfPreset={handlePdfPreset}
        onExport={downloadPDF}
      />

    </div>
  );
}
