'use client';

import { useState, useEffect } from 'react';
import {
  User,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
  Save,
  Plus,
  Trash2,
  Link2
} from 'lucide-react';

export default function SettingsPage() {
  // Form states
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    bio: '',
    resumeName: '',
    hasResume: false
  });
  const [links, setLinks] = useState<{ label: string; url: string; preset?: boolean }[]>([]);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ text: '', type: '' });

  // Fetch settings
  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const data = await res.json();
        setProfile({
          name: data.name || '',
          email: data.email || '',
          bio: data.bio || '',
          resumeName: data.resumeName || '',
          hasResume: data.hasResume || false
        });
        const presetsList = ['GitHub', 'LinkedIn', 'Portfolio', 'Website', 'Twitter', 'LeetCode'];
        const fetchedLinks = (data.links || []).map((l: any) => ({
          ...l,
          preset: presetsList.includes(l.label)
        }));
        setLinks(fetchedLinks);
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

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
        setProfile({
          name: data.profile.name,
          email: data.profile.email,
          bio: data.profile.bio,
          resumeName: data.profile.resumeName,
          hasResume: data.profile.hasResume
        });
        const presetsList = ['GitHub', 'LinkedIn', 'Portfolio', 'Website', 'Twitter', 'LeetCode'];
        const fetchedLinks = (data.profile.links || []).map((l: any) => ({
          ...l,
          preset: presetsList.includes(l.label)
        }));
        setLinks(fetchedLinks);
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
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header */}
      <div className="glass-panel rounded-2xl p-6 space-y-2">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#f5f2e5] border border-[#e6e2d3] flex items-center justify-center text-stone-900">
            <User className="w-4 h-4" />
          </div>
          <h1 className="text-xl font-bold text-stone-900">Candidate Profile settings</h1>
        </div>
        <p className="text-xs text-stone-500">
          Manage your job seeker credentials, bio context details, and attach candidate resume PDF hooks.
        </p>
      </div>

      {/* Card: Profile Details */}
      <div className="glass-panel rounded-2xl p-6 space-y-6">
        <form onSubmit={handleProfileSave} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                Full Name
              </label>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="w-full glass-input px-4 py-3 rounded-xl text-sm md:text-base text-stone-800 font-medium"
                placeholder="e.g. Jane Doe"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                Primary Email (For Resume signature)
              </label>
              <input
                type="email"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                className="w-full glass-input px-4 py-3 rounded-xl text-sm md:text-base text-stone-800 font-medium"
                placeholder="e.g. jane.doe@example.com"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
              Personal Biography / Career Summary
            </label>
            <textarea
              value={profile.bio}
              onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
              rows={6}
              className="w-full glass-input px-4 py-3 rounded-xl text-sm md:text-base font-sans leading-relaxed text-stone-800 resize-none"
              placeholder="Tell the AI who you are. Outline your tech stack, years of experience, core achievements, and types of roles you are targeting. This determines the personality and depth of the generated cold emails."
              required
            />
          </div>

          {/* Profile Links */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-stone-500 uppercase tracking-wider flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-stone-500" /> Profile Links
                <span className="text-[10px] normal-case text-stone-400 font-normal ml-1">(optional — added to email signature)</span>
              </label>
            </div>

            {/* Quick-add suggestion chips */}
            <div className="flex flex-wrap gap-2 mb-3">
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
                    className={`px-3 py-1.5 rounded-full text-xs border font-bold transition-all flex items-center gap-1 cursor-pointer ${alreadyAdded
                      ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 shadow-2xs'
                      : 'border-card-border bg-[#f5f2e5] hover:bg-stone-100 text-stone-600'
                      }`}
                  >
                    {alreadyAdded ? '✓' : <Plus className="w-3 h-3" />}
                    {suggestion}
                  </button>
                );
              })}
              {/* Add Custom link */}
              <button
                type="button"
                onClick={() => setLinks([...links, { label: '', url: '', preset: false }])}
                className="px-3 py-1 rounded-full text-xs border border-dashed border-stone-300 bg-white hover:bg-stone-50 text-stone-500 font-semibold transition-all cursor-pointer flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Custom
              </button>
            </div>

            {/* Dynamic link entries */}
            <div className="min-h-12 space-y-2">
              {links.length > 0 ? (
                <div className="space-y-2">
                  {links.map((link, i) => (
                    <div key={i} className="flex items-center gap-2">
                      {link.preset ? (
                        <>
                          <span className="w-28 px-3 py-2.5 rounded-xl text-xs font-bold bg-[#f5f2e5] border border-card-border text-stone-700 shrink-0 truncate select-none text-center">
                            {link.label}
                          </span>
                          <input
                            type="url"
                            value={link.url}
                            onChange={e => {
                              const updated = [...links];
                              updated[i] = { ...updated[i], url: e.target.value };
                              setLinks(updated);
                            }}
                            placeholder={`https://${link.label.toLowerCase()}.com/username`}
                            className="flex-1 glass-input px-3 py-2.5 rounded-xl text-xs"
                          />
                          <div className="w-8 h-8 shrink-0" />
                        </>
                      ) : (
                        <>
                          <input
                            type="text"
                            value={link.label}
                            onChange={e => {
                              const updated = [...links];
                              updated[i] = { ...updated[i], label: e.target.value };
                              setLinks(updated);
                            }}
                            placeholder="Label (e.g. Blog)"
                            className="w-28 glass-input px-3 py-2.5 rounded-xl text-xs shrink-0 text-center font-bold"
                          />
                          <input
                            type="url"
                            value={link.url}
                            onChange={e => {
                              const updated = [...links];
                              updated[i] = { ...updated[i], url: e.target.value };
                              setLinks(updated);
                            }}
                            placeholder={`https://${link.label ? link.label.toLowerCase() + '.com' : 'example.com'}/username`}
                            className="flex-1 glass-input px-3 py-2.5 rounded-xl text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => setLinks(links.filter((_, idx) => idx !== i))}
                            className="w-8 h-8 flex items-center justify-center rounded-xl text-red-400 hover:bg-red-50 hover:text-red-500 border border-transparent hover:border-red-200 transition-all shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-stone-400 italic pt-1">Click a suggestion badge to add a profile link, or &ldquo;Custom&rdquo; to add a custom key. These are added to email signatures.</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-500 uppercase tracking-wider mb-2">
              Resume Attachment PDF
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="flex-1 border border-card-border rounded-xl px-4 py-3 text-sm bg-stone-50 text-stone-700 truncate flex items-center gap-2 shadow-2xs">
                <FileText className="w-4 h-4 text-stone-600 shrink-0" />
                <span className="font-semibold text-stone-800">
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
                  className="w-full sm:w-auto px-5 py-3 rounded-xl text-xs font-semibold border border-card-border bg-[#f5f2e5] hover:bg-[#eae7d9] text-stone-900 transition-all cursor-pointer shadow-2xs hover:scale-[1.01]"
                >
                  Update Resume
                </button>
              </div>
            </div>
          </div>

          {profileMessage.text && (
            <div className={`p-3 rounded-xl text-sm flex items-start gap-2 
              ${profileMessage.type === 'success'
                ? 'bg-success/10 text-success border border-success/20'
                : 'bg-error/10 text-error border border-error/20'}`}>
              {profileMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{profileMessage.text}</span>
            </div>
          )}

          <div className="text-right">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-3 bg-secondary hover:bg-secondary/95 text-white text-sm font-semibold rounded-xl transition-all items-center gap-2 inline-flex cursor-pointer disabled:opacity-50 hover:scale-[1.01]"
            >
              {savingProfile ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Save Profile Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
