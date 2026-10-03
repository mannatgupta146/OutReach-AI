'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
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
  Link2,
  Briefcase,
  Globe,
  Check,
  Sparkles,
  Target,
  Layers,
  Sparkle
} from 'lucide-react';
import AISelector from '@/components/AISelector';
import HighlightedTextarea from '@/components/HighlightedTextarea';
import { isHRRole, isNonTechnicalOrHr } from '@/lib/roleUtils';

function SettingsContent() {
  const searchParams = useSearchParams();
  const tabParam = searchParams?.get('tab');
  const catParam = searchParams?.get('category');

  const { profile: storeProfile, loadProfile, loadContacts, setProfile: setStoreProfile, primaryAI, contacts } = useAppStore();

  // Wizard Steps State: 'profile' (Step 1), 'bio' (Step 2), 'links' (Step 3), 'template' (Step 4), 'roleTemplates' (Step 5)
  const [activeTab, setActiveTab] = useState<'profile' | 'bio' | 'links' | 'template' | 'roleTemplates'>('profile');

  // Form states
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    bio: '',
    targetRole: '',
    resumeName: '',
    hasResume: false,
    defaultSubject: '',
    defaultTemplate: ''
  });
  const [links, setLinks] = useState<{ label: string; url: string; preset?: boolean }[]>([]);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ text: '', type: '' });
  const [generatingTemplate, setGeneratingTemplate] = useState(false);
  const [generatingBioHook, setGeneratingBioHook] = useState(false);

  // Role Templates State
  const [resumeTemplates, setResumeTemplates] = useState<{
    id: string;
    name: string;
    roleCategory: string;
    resumeName: string;
    isDefault?: boolean;
    bioHook?: string;
  }[]>([]);
  const [newTplName, setNewTplName] = useState('');
  const [newTplCategory, setNewTplCategory] = useState('Backend');
  const [newTplBioHook, setNewTplBioHook] = useState('');

  // Dynamically extract detected job roles from saved contacts in the DB
  const detectedDbRoles = useMemo(() => {
    if (!contacts || contacts.length === 0) return [];
    const rolesMap: Record<string, number> = {};

    const CATEGORY_MAP = [
      { name: 'Data / AI / ML Engineer', keywords: ['data', 'machine learning', 'ai', 'ml', 'nlp', 'data scientist', 'data engineer', 'deep learning'] },
      { name: 'Fullstack Engineer', keywords: ['fullstack', 'full-stack', 'full stack'] },
      { name: 'Software Engineer (SDE)', keywords: ['sde', 'swe', 'software engineer', 'software developer', 'software development', 'software engineering', 'founding engineer', 'microservices'] },
      { name: 'Backend Engineer', keywords: ['backend', 'back-end', 'node', 'python', 'java', 'golang', 'express', 'nest', 'django', 'spring'] },
      { name: 'Frontend Developer', keywords: ['frontend', 'front-end', 'react', 'vue', 'angular', 'next', 'ui/ux', 'web designer', 'web developer'] },
      { name: 'DevOps / Cloud SRE', keywords: ['devops', 'sre', 'cloud', 'aws', 'kubernetes', 'docker', 'infrastructure'] },
      { name: 'Mobile Developer', keywords: ['mobile', 'ios', 'android', 'react native', 'flutter', 'swift', 'kotlin'] },
      { name: 'QA / Test Engineer', keywords: ['qa', 'testing', 'test engineer', 'quality assurance', 'sdet'] },
      { name: 'Software Engineering Intern', keywords: ['intern', 'internship', 'trainee', 'co-op'] },
    ];

    for (const c of contacts) {
      const fullText = `${c.role || ''} ${c.rawContext || ''}`.toLowerCase();
      if (!fullText.trim()) continue;

      let matchedCategory = false;
      for (const cat of CATEGORY_MAP) {
        if (cat.keywords.some(kw => fullText.includes(kw))) {
          rolesMap[cat.name] = (rolesMap[cat.name] || 0) + 1;
          matchedCategory = true;
          break;
        }
      }

      // If no tech category matched, only use raw c.role if it's NOT a non-technical/HR title
      if (!matchedCategory && c.role && c.role.trim().length > 1) {
        const clean = c.role.trim();
        if (!isNonTechnicalOrHr(clean) && clean.toLowerCase() !== 'not provided') {
          rolesMap[clean] = (rolesMap[clean] || 0) + 1;
        }
      }
    }

    return Object.entries(rolesMap)
      .sort((a, b) => b[1] - a[1])
      .map(([role, count]) => ({ role, count }));
  }, [contacts]);

  // Load from store (no DB call if already cached)
  useEffect(() => {
    loadProfile();
    loadContacts();
  }, []);

  // Check URL query parameters reactively for auto-navigating to targeted templates
  useEffect(() => {
    if (tabParam === 'roleTemplates') {
      setActiveTab('roleTemplates');
    }
    if (catParam) {
      setNewTplCategory(catParam);
      setNewTplName(`${catParam} Resume Template`);
    }
  }, [tabParam, catParam]);

  // Sync local form from store when store data is ready
  useEffect(() => {
    if (storeProfile) {
      setProfile({
        name: storeProfile.name,
        email: storeProfile.email,
        bio: storeProfile.bio,
        targetRole: storeProfile.targetRole || '',
        resumeName: storeProfile.resumeName,
        hasResume: storeProfile.hasResume,
        defaultSubject: storeProfile.defaultSubject || '',
        defaultTemplate: storeProfile.defaultTemplate || '',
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

  const handleTabChange = (nextTab: 'profile' | 'bio' | 'links' | 'template' | 'roleTemplates') => {
    // Determine the step indices for comparison
    const steps = ['profile', 'bio', 'links', 'template', 'roleTemplates'];
    const currentIdx = steps.indexOf(activeTab);
    const nextIdx = steps.indexOf(nextTab);

    // Only validate if moving forward
    if (nextIdx > currentIdx) {
      if (nextIdx >= 1) { // Moving to bio or further
        if (!profile.name.trim() || !profile.email.trim()) {
          setProfileMessage({ text: 'Full Name and Primary Email are required fields.', type: 'error' });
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
  };

  const handleAddRoleTemplate = async () => {
    const finalCategory = newTplCategory.trim() || 'Backend';
    const finalName = newTplName.trim() || `${finalCategory} Resume Template`;

    if (isNonTechnicalOrHr(finalCategory)) {
      setProfileMessage({ text: 'Targeted resume templates are meant for candidate tech roles (e.g. Backend, Frontend, Fullstack, AI/ML, DevOps), not HR or Recruiter titles.', type: 'error' });
      return;
    }

    const newTpl = {
      id: Date.now().toString(),
      name: finalName,
      roleCategory: finalCategory,
      resumeName: resumeFile ? resumeFile.name : (profile.resumeName || 'Default Resume'),
      bioHook: newTplBioHook.trim(),
    };

    const updatedTemplates = [...resumeTemplates, newTpl];
    setResumeTemplates(updatedTemplates);

    try {
      const formData = new FormData();
      formData.append('name', profile.name);
      formData.append('email', profile.email);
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
        setStoreProfile(data.profile);
        setProfileMessage({ text: `Targeted Resume Template "${newTpl.name}" created successfully!`, type: 'success' });
        setNewTplName('');
        setNewTplBioHook('');
      }
    } catch (err: any) {
      setProfileMessage({ text: 'Failed to add template: ' + err.message, type: 'error' });
    }
  };

  const handleDeleteRoleTemplate = async (id: string) => {
    const updated = resumeTemplates.filter(t => t.id !== id);
    setResumeTemplates(updated);

    try {
      const formData = new FormData();
      formData.append('name', profile.name);
      formData.append('email', profile.email);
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

  const handleGenerateBioHook = async () => {
    const category = newTplCategory.trim() || 'Backend';
    setGeneratingBioHook(true);
    setProfileMessage({ text: '', type: '' });
    try {
      const res = await fetch('/api/generate-default-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'bioHook',
          bio: profile.bio,
          targetRole: profile.targetRole,
          roleCategory: category,
          name: profile.name,
          primaryAI,
        })
      });
      const data = await res.json();
      if (res.ok && data.bioHook) {
        setNewTplBioHook(data.bioHook);
        setProfileMessage({ text: `Bio Hook generated for ${category}!`, type: 'success' });
      } else {
        setProfileMessage({ text: data.error || 'Failed to generate bio hook', type: 'error' });
      }
    } catch (err: any) {
      setProfileMessage({ text: err.message || 'Error generating bio hook', type: 'error' });
    } finally {
      setGeneratingBioHook(false);
    }
  };

  const handleSilentSave = async () => {
    try {
      const formData = new FormData();
      formData.append('name', profile.name || '');
      formData.append('email', profile.email || '');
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

    if (isHRRole(profile.targetRole)) {
      setProfileMessage({ text: 'Target Job Role must be a technical candidate role (e.g. Full Stack & AI Engineer, Backend Engineer, Frontend Developer), not an HR or Recruiter title.', type: 'error' });
      setSavingProfile(false);
      return;
    }

    try {
      const formData = new FormData();
      formData.append('name', profile.name);
      formData.append('email', profile.email);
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
          bio: data.profile.bio,
          targetRole: data.profile.targetRole || '',
          defaultSubject: data.profile.defaultSubject || '',
          defaultTemplate: data.profile.defaultTemplate || '',
          resumeName: data.profile.resumeName,
          hasResume: data.profile.hasResume,
          links: updatedLinks,
        };
        // @ts-ignore
        setProfile({ ...updated, links: undefined });
        setLinks(updatedLinks);
        setStoreProfile(updated); // Sync global cache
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

  return (
    <div className="animate-fade-in pb-16">
      <form onSubmit={handleProfileSave} className="space-y-6">

        {/* Page Header */}
        <div className="space-y-1.5 pb-4 border-b border-card-border/50">
          <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">Candidate Settings</h1>
          <p className="text-sm text-stone-500 mt-1.5">
            Manage your credentials, bio context details, and attach candidate resume PDF hooks.
          </p>
        </div>

        {/* Save feedback messages */}
        {profileMessage.text && (
          <div className={`p-3.5 rounded-xl text-sm flex items-start gap-2 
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

        {/* Stepped Layout Container Card */}
        <div className="glass-panel rounded-2xl overflow-hidden flex flex-col">

          {/* Step Progress Indicator Bar */}
          <div className="flex items-center justify-center border-b border-card-border bg-stone-50/20 px-6 py-6 shrink-0 select-none">
            <div className="relative w-full max-w-md flex items-center justify-between">

              {/* Progress Line Background */}
              <div className="absolute left-4 right-4 top-4 h-0.5 bg-card-border -translate-y-1/2 z-0" />

              {/* Active Progress Line */}
              <div
                className="absolute left-4 top-4 h-0.5 bg-primary -translate-y-1/2 transition-all duration-300 z-0"
                style={{
                  right: activeTab === 'template' ? '16px' : activeTab === 'links' ? '33%' : activeTab === 'bio' ? '66%' : '100%',
                  left: '16px'
                }}
              />

              {/* Step 1 Trigger */}
              <div className="flex flex-col items-center z-10 relative">
                <button
                  type="button"
                  onClick={() => handleTabChange('profile')}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black border transition-all cursor-pointer bg-white
                    ${activeTab === 'profile'
                      ? 'bg-primary border-primary text-white ring-4 ring-primary/10'
                      : (['bio', 'links', 'template'].includes(activeTab) || (profile.name && profile.email))
                        ? 'bg-primary border-primary text-white'
                        : 'border-card-border text-stone-500 hover:text-stone-900 hover:border-stone-400'
                    }`}
                >
                  {(profile.name && profile.email) ? (
                    <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                  ) : (
                    '1'
                  )}
                </button>
                <span className={`text-[10px] font-extrabold mt-2 uppercase tracking-widest transition-all
                  ${activeTab === 'profile' ? 'text-primary font-black' : (['bio', 'links', 'template'].includes(activeTab) || (profile.name && profile.email)) ? 'text-stone-800 font-bold' : 'text-stone-400'}`}>
                  Profile
                </span>
              </div>

              {/* Step 2 Trigger */}
              <div className="flex flex-col items-center z-10 relative">
                <button
                  type="button"
                  onClick={() => handleTabChange('bio')}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black border transition-all cursor-pointer bg-white
                    ${activeTab === 'bio'
                      ? 'bg-primary border-primary text-white ring-4 ring-primary/10'
                      : (['links', 'template'].includes(activeTab) || (profile.bio && profile.targetRole))
                        ? 'bg-primary border-primary text-white'
                        : 'border-card-border text-stone-500 hover:text-stone-900 hover:border-stone-400'
                    }`}
                >
                  {(profile.bio && profile.targetRole) ? (
                    <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                  ) : (
                    '2'
                  )}
                </button>
                <span className={`text-[10px] font-extrabold mt-2 uppercase tracking-widest transition-all
                  ${activeTab === 'bio' ? 'text-primary font-black' : (['links', 'template'].includes(activeTab) || (profile.bio && profile.targetRole)) ? 'text-stone-800 font-bold' : 'text-stone-400'}`}>
                  Biography
                </span>
              </div>

              {/* Step 3 Trigger */}
              <div className="flex flex-col items-center z-10 relative">
                <button
                  type="button"
                  onClick={() => handleTabChange('links')}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black border transition-all cursor-pointer bg-white
                    ${activeTab === 'links'
                      ? 'bg-primary border-primary text-white ring-4 ring-primary/10'
                      : (activeTab === 'template' || (links && links.some(l => l.url && l.url.trim().length > 0)))
                        ? 'bg-primary border-primary text-white'
                        : 'border-card-border text-stone-500 hover:text-stone-900 hover:border-stone-400'
                    }`}
                >
                  {(links && links.some(l => l.url && l.url.trim().length > 0)) ? (
                    <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                  ) : (
                    '3'
                  )}
                </button>
                <span className={`text-[10px] font-extrabold mt-2 uppercase tracking-widest transition-all
                  ${activeTab === 'links' ? 'text-primary font-black' : (activeTab === 'template' || (links && links.some(l => l.url && l.url.trim().length > 0))) ? 'text-stone-800 font-bold' : 'text-stone-400'}`}>
                  Links
                </span>
              </div>

              {/* Step 4 Trigger */}
              <div className="flex flex-col items-center z-10 relative">
                <button
                  type="button"
                  onClick={() => handleTabChange('template')}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black border transition-all cursor-pointer bg-white
                    ${activeTab === 'template'
                      ? 'bg-primary border-primary text-white ring-4 ring-primary/10'
                      : (profile.defaultSubject && profile.defaultTemplate)
                        ? 'bg-primary border-primary text-white'
                        : 'border-card-border text-stone-500 hover:text-stone-900 hover:border-stone-400'
                    }`}
                >
                  {(profile.defaultSubject && profile.defaultTemplate) ? (
                    <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                  ) : (
                    '4'
                  )}
                </button>
                <span className={`text-[10px] font-extrabold mt-2 uppercase tracking-widest transition-all
                  ${activeTab === 'template' ? 'text-primary font-black' : (profile.defaultSubject && profile.defaultTemplate) ? 'text-stone-800 font-bold' : 'text-stone-400'}`}>
                  Template
                </span>
              </div>

              {/* Step 5 Trigger */}
              <div className="flex flex-col items-center z-10 relative">
                <button
                  type="button"
                  onClick={() => handleTabChange('roleTemplates')}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black border transition-all cursor-pointer bg-white
                    ${activeTab === 'roleTemplates'
                      ? 'bg-primary border-primary text-white ring-4 ring-primary/10'
                      : resumeTemplates.length > 0
                        ? 'bg-primary border-primary text-white'
                        : 'border-card-border text-stone-500 hover:text-stone-900 hover:border-stone-400'
                    }`}
                >
                  {resumeTemplates.length > 0 ? (
                    <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                  ) : (
                    '5'
                  )}
                </button>
                <span className={`text-[10px] font-extrabold mt-2 uppercase tracking-widest transition-all
                  ${activeTab === 'roleTemplates' ? 'text-primary font-black' : resumeTemplates.length > 0 ? 'text-stone-800 font-bold' : 'text-stone-400'}`}>
                  Role Resumes
                </span>
              </div>

            </div>
          </div>

          {/* Active Panel View Contents */}
          <div className="flex-1 p-6 lg:p-8 bg-transparent">

            {/* Tab Panel 1: Profile & Resume */}
            {activeTab === 'profile' && (
              <div className="space-y-6 animate-fade-in">
                <div className="border-b border-card-border pb-3">
                  <h2 className="text-[15px] font-extrabold text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                    <User className="w-4 h-4 text-stone-755" /> Profile Details
                  </h2>
                  <p className="text-[13px] text-stone-500 mt-1 font-normal">Configure your credentials and upload your recruiter-facing resume.</p>
                </div>

                <div className="space-y-4 max-w-xl">
                  <div>
                    <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={profile.name}
                      onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                      onBlur={() => handleSilentSave()}
                      className="w-full glass-input px-4 py-3 rounded-xl text-base text-stone-700 font-medium"
                      placeholder="Name"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                      Primary Email (For signature references)
                    </label>
                    <input
                      type="email"
                      value={profile.email}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value.trim() })}
                      onBlur={() => handleSilentSave()}
                      className="w-full glass-input px-4 py-3 rounded-xl text-base text-stone-700 font-medium"
                      placeholder="recruiter@company.com"
                      required
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-card-border max-w-xl">
                  <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                    Resume Attachment
                  </label>
                  <p className="text-[13px] text-stone-500 mb-3 font-normal">Upload a PDF file. This is automatically attached to outgoing emails.</p>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="flex-1 border border-card-border rounded-xl px-4 py-3 text-sm bg-stone-50 text-stone-755 truncate flex items-center gap-2 shadow-2xs">
                      <FileText className="w-4 h-4 text-stone-600 shrink-0" />
                      <span className="font-semibold text-stone-850 text-xs truncate">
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
                        className="w-full sm:w-auto px-5 py-3 rounded-xl text-xs font-bold border border-card-border bg-[#f5f2e5] hover:bg-[#eae7d9] text-stone-900 transition-all cursor-pointer shadow-2xs"
                      >
                        Choose File
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab Panel 2: Biography Details */}
            {activeTab === 'bio' && (
              <div className="space-y-6 animate-fade-in h-full flex flex-col">
                <div className="border-b border-card-border pb-3 shrink-0">
                  <h2 className="text-[15px] font-extrabold text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Briefcase className="w-4 h-4 text-stone-755" /> Biography Details
                  </h2>
                  <p className="text-[13px] text-stone-500 mt-1 font-normal">Outline your skills, target job titles, and experiences. The copywriter uses this context to personalize outreach pitches.</p>
                </div>

                <div className="flex-1 min-h-0 pt-2">
                  <textarea
                    value={profile.bio}
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                    onBlur={() => handleSilentSave()}
                    className="w-full h-40 glass-input px-4 py-3.5 rounded-xl text-base font-sans leading-relaxed text-stone-700 resize-none font-normal"
                    placeholder="Tell the AI copywriter about yourself. Outline your engineering stack, years of experience, target roles, and highlights. This acts as the source context for email personalization."
                    required
                  />

                  <div className="mt-4">
                    <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-2">
                      Target Job Role <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={profile.targetRole}
                      onChange={(e) => setProfile({ ...profile, targetRole: e.target.value })}
                      onBlur={() => handleSilentSave()}
                      className="w-full glass-input px-4 py-3 rounded-xl text-sm font-medium text-stone-700"
                      placeholder="e.g. Full Stack & AI Developer"
                      required
                    />
                    <p className="text-[11px] text-stone-400 mt-1.5 ml-1">
                      This target role will be applied in Analytics only if a recruiter's title is detected.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Tab Panel 3: Signature Links */}
            {activeTab === 'links' && (
              <div className="space-y-6 animate-fade-in h-full flex flex-col">
                <div className="border-b border-card-border pb-3 shrink-0">
                  <h2 className="text-[15px] font-extrabold text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Link2 className="w-4 h-4 text-stone-755" /> Signature Links
                  </h2>
                  <p className="text-[13px] text-stone-500 mt-1 font-normal">Select suggestions or add custom links for signatures.</p>
                </div>

                <div className="flex-1 min-h-0 pt-2 overflow-y-auto pr-2 custom-scrollbar">
                  {/* Quick-add suggestions */}
                  <div className="flex flex-wrap gap-1.5 mb-5">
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
                          className={`px-3 py-1.5 rounded-full text-xs border font-bold transition-all flex items-center gap-0.5 cursor-pointer ${alreadyAdded
                            ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 shadow-2xs'
                            : 'border-card-border bg-[#f5f2e5] hover:bg-stone-100 text-stone-600'
                            }`}
                        >
                          {alreadyAdded ? '✓' : <Plus className="w-2.5 h-2.5" />}
                          {suggestion}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setLinks([...links, { label: '', url: '', preset: false }])}
                      className="px-3 py-1.5 rounded-full text-xs border border-dashed border-stone-300 bg-white hover:bg-stone-50 text-stone-500 font-bold transition-all cursor-pointer flex items-center gap-0.5"
                    >
                      <Plus className="w-2.5 h-2.5" /> Custom
                    </button>
                  </div>

                  {/* Link input elements list */}
                  <div>
                    {links.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                        {links.map((link, i) => (
                          <div key={i} className="flex flex-col gap-1.5 p-3.5 rounded-xl bg-stone-50 border border-card-border shadow-2xs">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-stone-700">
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
                                    className="bg-transparent border-b border-stone-300 focus:border-primary focus:outline-none text-xs font-bold w-24 px-1 text-stone-850"
                                  />
                                )}
                              </span>
                              {!link.preset && (
                                <button
                                  type="button"
                                  onClick={() => setLinks(links.filter((_, idx) => idx !== i))}
                                  className="text-red-400 hover:text-red-500 p-0.5 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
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
                              placeholder={`https://${link.label ? link.label.toLowerCase() + '.com' : 'example.com'}/username`}
                              className="w-full glass-input px-3 py-2 rounded-lg text-xs text-stone-800"
                            />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-stone-400 italic">Select badges above to add portfolio links to your emails.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Tab Panel 4: Default Template */}
            {activeTab === 'template' && (
              <div className="space-y-6 animate-fade-in h-full flex flex-col">
                <div className="border-b border-card-border pb-3 shrink-0">
                  <h2 className="text-[15px] font-extrabold text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-stone-755" /> Default Cold Email Template
                  </h2>
                  <p className="text-[13px] text-stone-500 mt-1 font-normal">If a recruiter has no specific job description, this template will be used to save AI credits.</p>
                </div>

                <div className="flex-1 min-h-0 pt-2">
                  <div className="flex items-center justify-between mb-3">
                    <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                      Email Subject
                    </label>
                    <div className="flex items-center gap-3">
                      <AISelector />
                      <button
                        type="button"
                        onClick={handleGenerateTemplate}
                        disabled={generatingTemplate}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 text-purple-600 hover:bg-purple-100 border border-purple-200 rounded-lg text-xs font-bold transition-all shadow-sm hover:shadow active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none"
                      >
                        {generatingTemplate ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                        {generatingTemplate ? 'Generating...' : 'Auto-Generate via AI'}
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={profile.defaultSubject || ''}
                    onChange={(e) => {
                      const newProfile = { ...profile, defaultSubject: e.target.value };
                      setProfile(newProfile);
                      setStoreProfile(newProfile);
                    }}
                    onBlur={() => handleSilentSave()}
                    className="w-full glass-input px-4 py-2.5 rounded-xl text-sm font-medium text-stone-700 mb-4"
                    placeholder="E.g., Application for [Target Role]"
                  />

                  <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-2">
                    Template Content
                  </label>
                  <div className="w-full h-48">
                    <HighlightedTextarea
                      value={profile.defaultTemplate}
                      onChange={(e) => {
                        const newProfile = { ...profile, defaultTemplate: e.target.value };
                        setProfile(newProfile);
                        setStoreProfile(newProfile);
                      }}
                      onBlur={() => handleSilentSave()}
                      className="w-full h-full glass-input px-4 py-3.5 rounded-xl text-sm font-sans leading-relaxed text-stone-700 resize-none font-normal custom-scrollbar"
                      placeholder="Use placeholders like [Recruiter Name] and [Company]."
                    />
                  </div>
                  <p className="text-[11px] text-stone-400 mt-2 ml-1">
                    This template is used as a fallback to instantly generate emails when no Job Description is provided, saving API credits.
                  </p>
                </div>
              </div>
            )}

            {/* Tab Panel 5: Targeted Role Resume Templates */}
            {activeTab === 'roleTemplates' && (
              <div className="space-y-6 animate-fade-in">
                <div className="border-b border-card-border pb-3.5 flex items-center justify-between">
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-stone-900 uppercase tracking-wider flex items-center gap-2">
                      <Target className="w-4.5 h-4.5 text-stone-750" />
                      Targeted Role Resume Templates
                      <span className="px-2.5 py-0.5 rounded-full bg-success/15 text-success text-xs font-extrabold uppercase border border-success/20">
                        FREE FEATURE
                      </span>
                    </h2>
                    <p className="text-sm text-stone-600 mt-1.5 font-normal">
                      Create specialized resume templates for specific job role categories (e.g. Backend, Frontend, DevOps). The AI automatically matches recruiter roles to your targeted templates!
                    </p>
                  </div>
                </div>

                {/* Form to create a targeted template */}
                <div className="p-5 bg-stone-50/70 border border-card-border rounded-2xl space-y-4 shadow-2xs">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-stone-850 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-stone-700" />
                    Create New Targeted Resume Template
                  </h3>

                  {/* 2-Column Inputs Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider">
                          Role Category <span className="text-red-500">*</span>
                        </label>
                        {newTplCategory && (
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 uppercase tracking-wider flex items-center gap-1 border border-amber-500/20">
                            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                            {newTplCategory}
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type="text"
                          value={newTplCategory}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewTplCategory(val);
                            if (!newTplName || newTplName.includes('Resume Template')) {
                              setNewTplName(val.trim() ? `${val.trim()} Resume Template` : '');
                            }
                          }}
                          placeholder="Type or click a category below..."
                          className="w-full glass-input px-4 py-2.5 rounded-xl text-sm font-medium text-stone-700 pr-8 border border-stone-300 focus:border-amber-500 transition-all"
                        />
                        {newTplCategory && (
                          <button
                            type="button"
                            onClick={() => setNewTplCategory('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 text-xs font-bold p-1 cursor-pointer"
                            title="Clear category"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                        Template Title <span className="text-stone-400 font-normal lowercase">(Optional - Auto-generated if empty)</span>
                      </label>
                      <input
                        type="text"
                        value={newTplName}
                        onChange={(e) => setNewTplName(e.target.value)}
                        placeholder={`e.g. ${newTplCategory || 'Backend'} Resume Template`}
                        className="w-full glass-input px-4 py-2.5 rounded-xl text-sm font-medium text-stone-700"
                      />
                    </div>
                  </div>

                  {/* Full-width Category Quick Selection Pills */}
                  <div className="space-y-2.5 pt-1 border-t border-stone-200/60">
                    {detectedDbRoles.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                          Auto-Detected from Your DB Leads:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {detectedDbRoles.map(({ role, count }) => {
                            const isSelected = newTplCategory.toLowerCase() === role.toLowerCase();
                            return (
                              <button
                                key={role}
                                type="button"
                                onClick={() => {
                                  setNewTplCategory(role);
                                  if (!newTplName || newTplName.includes('Resume Template')) {
                                    setNewTplName(`${role} Resume Template`);
                                  }
                                }}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                                  isSelected
                                    ? 'bg-amber-500 text-white border-amber-600 shadow-xs scale-[1.01]'
                                    : 'bg-amber-50/80 text-amber-900 border-amber-200/80 hover:bg-amber-100 hover:border-amber-300'
                                }`}
                              >
                                <span>{role}</span>
                                <span className={`px-1.5 py-0.2 rounded-full text-xs font-extrabold ${
                                  isSelected ? 'bg-white/20 text-white' : 'bg-amber-100/90 text-amber-950 border border-amber-300/60'
                                }`}>
                                  {count}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-stone-600">
                        Popular Categories:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {['Backend', 'Frontend', 'Fullstack', 'DevOps / Cloud', 'Data / AI / ML', 'Mobile', 'Security', 'Systems'].map((preset) => {
                          const isSelected = newTplCategory.toLowerCase() === preset.toLowerCase();
                          return (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => {
                                setNewTplCategory(preset);
                                if (!newTplName || newTplName.includes('Resume Template')) {
                                  setNewTplName(`${preset} Resume Template`);
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                                isSelected
                                  ? 'bg-amber-500 text-white border-amber-600 shadow-xs scale-[1.01]'
                                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100 hover:border-stone-300'
                              }`}
                            >
                              {preset}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2 gap-2 flex-wrap sm:flex-nowrap">
                      <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider">
                        Role Bio Hook <span className="text-stone-400 font-normal lowercase">(Optional summary override for this role category)</span>
                      </label>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <AISelector />
                        <button
                          type="button"
                          onClick={handleGenerateBioHook}
                          disabled={generatingBioHook}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 text-purple-600 hover:bg-purple-100 border border-purple-200 rounded-lg text-xs font-bold transition-all shadow-xs hover:shadow active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
                        >
                          {generatingBioHook ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                          {generatingBioHook ? 'Generating...' : 'Generate via AI'}
                        </button>
                      </div>
                    </div>
                    <textarea
                      value={newTplBioHook}
                      onChange={(e) => setNewTplBioHook(e.target.value)}
                      placeholder="e.g., Experienced Backend Engineer specializing in Node.js, Distributed Systems, and High-Throughput APIs..."
                      rows={5}
                      className="w-full glass-input px-4 py-3 rounded-xl text-sm font-sans text-stone-700 leading-relaxed resize-none custom-scrollbar font-normal min-h-31.25"
                    />
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={handleAddRoleTemplate}
                      className="px-4.5 py-2.5 bg-primary hover:bg-primary/95 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-xs hover:shadow flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
                    >
                      <Plus className="w-4 h-4" />
                      Save &amp; Add Targeted Template
                    </button>
                  </div>
                </div>

                {/* List of active targeted templates */}
                <div className="space-y-3 pt-2">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-stone-850 flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-stone-700" />
                    Saved Targeted Templates ({resumeTemplates.length})
                  </h3>

                  {resumeTemplates.length === 0 ? (
                    <div className="p-8 text-center border border-dashed border-card-border rounded-2xl bg-white/40">
                      <FileText className="w-8 h-8 text-stone-400 mx-auto mb-2 opacity-60" />
                      <p className="text-sm text-stone-600 font-medium">No targeted resume templates created yet.</p>
                      <p className="text-xs text-stone-400 mt-0.5">Use the form above to add customized resumes for specific job roles!</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4">
                      {resumeTemplates.map((tpl) => (
                        <div key={tpl.id} className="p-5 bg-white border border-card-border/80 rounded-2xl flex flex-col space-y-3.5 shadow-xs hover:shadow-md transition-all">
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-800 text-xs font-bold uppercase tracking-wider border border-amber-500/30">
                                  {tpl.roleCategory}
                                </span>
                                {tpl.isDefault && (
                                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 text-[11px] font-bold uppercase tracking-wider border border-emerald-500/20">
                                    Default
                                  </span>
                                )}
                              </div>
                              <h4 className="text-base font-extrabold text-stone-900 pt-1">{tpl.name}</h4>
                              <p className="text-xs text-stone-600 flex items-center gap-1.5 font-medium">
                                <FileText className="w-3.5 h-3.5 text-stone-500" />
                                {tpl.resumeName || 'Default Resume Attached'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteRoleTemplate(tpl.id)}
                              className="p-2 text-stone-400 hover:text-red-600 rounded-xl hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                              title="Delete template"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          {tpl.bioHook && (
                            <div className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-xl text-xs sm:text-sm font-medium text-stone-800 leading-relaxed max-h-56 overflow-y-auto custom-scrollbar">
                              <span className="text-amber-800/60 font-bold block text-[10px] uppercase tracking-wider mb-1">Targeted Pitch &amp; Bio Summary:</span>
                              &ldquo;{tpl.bioHook}&rdquo;
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>

          {/* Bottom Wizard Navigation Control Bar */}
          <div className="border-t border-card-border px-6 py-4.5 bg-stone-50/10 flex items-center justify-between gap-4 shrink-0">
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
