'use client';

import { useState, useEffect } from 'react';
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
  Check
} from 'lucide-react';

export default function SettingsPage() {
  const { profile: storeProfile, loadProfile, setProfile: setStoreProfile } = useAppStore();

  // Wizard Steps State: 'profile' (Step 1), 'bio' (Step 2), 'links' (Step 3)
  const [activeTab, setActiveTab] = useState<'profile' | 'bio' | 'links'>('profile');

  // Form states
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    bio: '',
    targetRole: '',
    resumeName: '',
    hasResume: false
  });
  const [links, setLinks] = useState<{ label: string; url: string; preset?: boolean }[]>([]);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ text: '', type: '' });

  // Load from store (no DB call if already cached)
  useEffect(() => {
    loadProfile();
  }, []);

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
      });
      const presetsList = ['GitHub', 'LinkedIn', 'Portfolio', 'Website', 'Twitter', 'LeetCode'];
      setLinks(
        (storeProfile.links || []).map(l => ({
          ...l,
          preset: presetsList.includes(l.label),
        }))
      );
    }
  }, [storeProfile]);

  const handleTabChange = (nextTab: 'profile' | 'bio' | 'links') => {
    // Validate Name and Email when moving away from Step 1 (Profile)
    if (activeTab === 'profile' && nextTab !== 'profile') {
      if (!profile.name.trim() || !profile.email.trim()) {
        setProfileMessage({ text: 'Full Name and Primary Email are required fields.', type: 'error' });
        return;
      }
    }
    if (activeTab === 'bio' && nextTab === 'links') {
      if (!profile.bio.trim() || !profile.targetRole.trim()) {
        setProfileMessage({ text: 'Biography details and Target Job Role are required for personalizing outreach.', type: 'error' });
        return;
      }
    }
    setProfileMessage({ text: '', type: '' });
    setActiveTab(nextTab);
  };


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
      formData.append('targetRole', profile.targetRole);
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
          resumeName: data.profile.resumeName,
          hasResume: data.profile.hasResume,
          links: updatedLinks,
        };
        setProfile(updated);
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
                  right: activeTab === 'links' ? '16px' : activeTab === 'bio' ? '50%' : '100%',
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
                      : (activeTab === 'bio' || activeTab === 'links')
                        ? 'bg-primary border-primary text-white'
                        : 'border-card-border text-stone-500 hover:text-stone-900 hover:border-stone-400'
                    }`}
                >
                  {(activeTab === 'bio' || activeTab === 'links') ? (
                    <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                  ) : (
                    '1'
                  )}
                </button>
                <span className={`text-[10px] font-extrabold mt-2 uppercase tracking-widest transition-all
                  ${activeTab === 'profile' ? 'text-primary font-black' : (activeTab === 'bio' || activeTab === 'links') ? 'text-stone-800 font-bold' : 'text-stone-400'}`}>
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
                      : activeTab === 'links'
                        ? 'bg-primary border-primary text-white'
                        : 'border-card-border text-stone-500 hover:text-stone-900 hover:border-stone-400'
                    }`}
                >
                  {activeTab === 'links' ? (
                    <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                  ) : (
                    '2'
                  )}
                </button>
                <span className={`text-[10px] font-extrabold mt-2 uppercase tracking-widest transition-all
                  ${activeTab === 'bio' ? 'text-primary font-black' : activeTab === 'links' ? 'text-stone-800 font-bold' : 'text-stone-400'}`}>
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
                      : 'border-card-border text-stone-500 hover:text-stone-900 hover:border-stone-400'
                    }`}
                >
                  3
                </button>
                <span className={`text-[10px] font-extrabold mt-2 uppercase tracking-widest transition-all
                  ${activeTab === 'links' ? 'text-primary font-black' : 'text-stone-400'}`}>
                  Links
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
                  <h2 className="text-[15px] font-extrabold text-stone-900 uppercase tracking-wider">Profile Details</h2>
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
              <div className="space-y-6 animate-fade-in">
                <div className="border-b border-card-border pb-3">
                  <h2 className="text-[15px] font-extrabold text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Link2 className="w-4 h-4 text-stone-755" /> Signature Links
                  </h2>
                  <p className="text-[13px] text-stone-500 mt-1 font-normal">Select suggestions or add custom links for signatures.</p>
                </div>

                {/* Quick-add suggestions */}
                <div className="flex flex-wrap gap-1.5">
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

                {/* Link input elements list (Styled as a clean grid inside the tab panel) */}
                <div className="pt-2">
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
            )}

          </div>

          {/* Bottom Wizard Navigation Control Bar */}
          <div className="border-t border-card-border px-6 py-4.5 bg-stone-50/10 flex items-center justify-between gap-4 shrink-0">
            {activeTab !== 'profile' ? (
              <button
                type="button"
                onClick={() => handleTabChange(activeTab === 'links' ? 'bio' : 'profile')}
                className="px-4.5 py-2 border border-card-border bg-white text-stone-700 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-stone-50 cursor-pointer transition-all"
              >
                Back
              </button>
            ) : (
              <div />
            )}

            {activeTab !== 'links' ? (
              <button
                type="button"
                onClick={() => handleTabChange(activeTab === 'profile' ? 'bio' : 'links')}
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
