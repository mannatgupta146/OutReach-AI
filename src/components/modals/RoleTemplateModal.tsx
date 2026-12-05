'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Layers,
  Target,
  Mail,
  Sparkles,
  Loader2,
  Check,
  RefreshCw,
  AlertCircle,
  Plus
} from 'lucide-react';
import AISelector from '@/components/AISelector';
import HighlightedTextarea from '@/components/HighlightedTextarea';
import { useAppStore } from '@/store/appStore';
import { isNonTechnicalOrHr } from '@/lib/roleUtils';

export interface RoleTemplateDraft {
  id?: string;
  name: string;
  roleCategory: string;
  subject: string;
  template: string;
}

interface RoleTemplateModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialTemplate: RoleTemplateDraft | null;
  quickSelectCategories: string[];
  savedTemplates: Array<{
    id: string;
    name: string;
    roleCategory: string;
    subject?: string;
    template?: string;
    bioHook?: string;
  }>;
  normalizeCategoryKey: (cat?: string) => string;
  isRefreshingRoles: boolean;
  onRefreshRoles: () => void;
  candidateName: string;
  candidateBio: string;
  candidateTargetRole: string;
  candidatePhone: string;
  links: { label: string; url: string }[];
  onClose: () => void;
  onSave: (draft: RoleTemplateDraft) => Promise<{ ok: boolean; error?: string }>;
}

export default function RoleTemplateModal({
  isOpen,
  mode,
  initialTemplate,
  quickSelectCategories,
  savedTemplates,
  normalizeCategoryKey,
  isRefreshingRoles,
  onRefreshRoles,
  candidateName,
  candidateBio,
  candidateTargetRole,
  candidatePhone,
  links,
  onClose,
  onSave
}: RoleTemplateModalProps) {
  const { primaryAI } = useAppStore();
  const [mounted, setMounted] = useState(false);
  const [draft, setDraft] = useState<RoleTemplateDraft>({
    name: '',
    roleCategory: 'Backend',
    subject: '',
    template: ''
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setModalError('');
      setIsSaving(false);
      setIsGenerating(false);
      if (initialTemplate) {
        setDraft({
          id: initialTemplate.id,
          name: initialTemplate.name || '',
          roleCategory: initialTemplate.roleCategory || '',
          subject: initialTemplate.subject || '',
          template: initialTemplate.template || ''
        });
      } else {
        setDraft({
          name: '',
          roleCategory: '',
          subject: '',
          template: ''
        });
      }
    }
  }, [isOpen, initialTemplate]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const isEditingExisting = mode === 'edit' && Boolean(draft.id);

  const isCategoryAlreadyAdded = (category: string) =>
    savedTemplates.some(
      (t) =>
        t.id !== draft.id &&
        normalizeCategoryKey(t.roleCategory) === normalizeCategoryKey(category)
    );

  const availableCategories = quickSelectCategories.filter((label) => !isCategoryAlreadyAdded(label));

  const alreadyAddedCategories = (() => {
    const seen = new Set<string>();
    const list: string[] = [];
    const candidates = [
      ...quickSelectCategories.filter((label) => isCategoryAlreadyAdded(label)),
      ...savedTemplates.map((t) => t.roleCategory).filter(Boolean)
    ];
    for (const label of candidates) {
      const key = normalizeCategoryKey(label);
      if (key && !seen.has(key)) {
        seen.add(key);
        list.push(label);
      }
    }
    return list;
  })();

  const handleSelectQuickCategory = (category: string) => {
    // Already-added categories are locked in Create mode; edit them from their saved template card.
    if (isCategoryAlreadyAdded(category)) {
      return;
    }
    setDraft((prev) => ({
      ...prev,
      id: mode === 'edit' ? prev.id : undefined,
      roleCategory: category,
      name: `${category} Resume Template`,
      subject: `${category} Role Opportunity - ${candidateName || 'Mannat Gupta'}`
    }));
    setModalError('');
  };

  const handleGenerate = async () => {
    const category = draft.roleCategory.trim();
    if (!category) {
      setModalError('Select an unadded Quick Select category or type a new Role Category first.');
      return;
    }
    setIsGenerating(true);
    setModalError('');
    try {
      const res = await fetch('/api/generate-default-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'roleTemplate',
          bio: candidateBio,
          targetRole: candidateTargetRole,
          roleCategory: category,
          name: candidateName,
          phone: candidatePhone || '',
          links,
          primaryAI
        })
      });
      const data = await res.json();
      if (res.ok && data.template) {
        setDraft((prev) => ({
          ...prev,
          subject: data.subject || prev.subject,
          template: data.template
        }));
      } else {
        setModalError(data.error || 'Failed to generate role template');
      }
    } catch (err: any) {
      setModalError(err.message || 'Error generating role template');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = async () => {
    const finalCategory = draft.roleCategory.trim();
    if (!finalCategory) {
      setModalError('Please select a new category or enter a Role Category.');
      return;
    }
    if (isNonTechnicalOrHr(finalCategory)) {
      setModalError(
        'Targeted resume templates are meant for candidate tech roles (e.g. Backend, Frontend, Fullstack, AI/ML, DevOps), not HR or Recruiter titles.'
      );
      return;
    }

    const duplicate = savedTemplates.find(
      (t) => t.id !== draft.id && normalizeCategoryKey(t.roleCategory) === normalizeCategoryKey(finalCategory)
    );
    if (duplicate) {
      setModalError(
        `"${duplicate.roleCategory}" is already added. Close this modal and click Edit on that saved template card to update it.`
      );
      return;
    }

    setIsSaving(true);
    setModalError('');
    const result = await onSave({
      id: draft.id,
      roleCategory: finalCategory,
      name: draft.name.trim() || `${finalCategory} Email & Resume Template`,
      subject: draft.subject.trim() || `${finalCategory} Role Opportunity - ${candidateName || 'Mannat Gupta'}`,
      template: draft.template.trim()
    });
    setIsSaving(false);

    if (result.ok) {
      onClose();
    } else if (result.error) {
      setModalError(result.error);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-9999 flex items-center justify-center p-4 sm:p-6">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-stone-900/20 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[90vh] z-10 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 bg-stone-50/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-stone-900 truncate">
                {isEditingExisting ? 'Edit Role Email & Resume Template' : 'Add Role Email & Resume Template'}
              </h2>
              <p className="text-xs text-stone-500 truncate">
                Customize tailored subject lines and email body templates by role category.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer shrink-0"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 custom-scrollbar">
          {modalError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{modalError}</span>
            </div>
          )}

          {/* Quick Select Category Pills (Create mode only: separates available picks from saved roles) */}
          {mode === 'create' && (
            <div className="space-y-3 pb-3 border-b border-stone-100">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                  Quick Select Category
                </label>
                <button
                  type="button"
                  onClick={onRefreshRoles}
                  disabled={isRefreshingRoles}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 hover:text-stone-900 border border-stone-200/80 text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <RefreshCw className={`w-3 h-3 ${isRefreshingRoles ? 'animate-spin text-primary' : ''}`} />
                  <span>{isRefreshingRoles ? 'Refreshing...' : 'Refresh'}</span>
                </button>
              </div>

              {availableCategories.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {availableCategories.map((label) => {
                    const isSelected = normalizeCategoryKey(draft.roleCategory) === normalizeCategoryKey(label);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => handleSelectQuickCategory(label)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                          isSelected
                            ? 'bg-primary/10 text-primary border-primary/35 shadow-2xs'
                            : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50 hover:border-stone-300'
                        }`}
                      >
                        {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />}
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-stone-500">
                  All detected role categories already have templates. Enter a custom Role Category below.
                </p>
              )}

              {alreadyAddedCategories.length > 0 && (
                <div className="pt-2.5 border-t border-stone-100/80 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      Already Added ({alreadyAddedCategories.length})
                    </span>
                    <span className="text-[11px] text-stone-400">
                      Edit existing roles from the Saved Templates list
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {alreadyAddedCategories.map((label) => (
                      <span
                        key={label}
                        title={`${label} already has a saved template`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-100/90 border border-stone-200/70 text-[11px] font-medium text-stone-500 select-none"
                      >
                        <Check className="w-3 h-3 text-emerald-600/80 shrink-0" />
                        <span>{label}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Category + Title */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                Role Category <span className="text-red-500">*</span>
              </label>
              <div className="relative flex items-center">
                <Target className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={draft.roleCategory}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => ({
                      ...prev,
                      roleCategory: val,
                      name: !prev.name || prev.name.includes('Resume Template')
                        ? (val.trim() ? `${val.trim()} Resume Template` : '')
                        : prev.name
                    }));
                  }}
                  placeholder="e.g. Backend, Frontend, AI"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-800 bg-stone-50/60 border border-stone-200/90 focus:bg-white focus:border-stone-400 outline-none transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                Template Title
              </label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                placeholder={`e.g. ${draft.roleCategory || 'Backend'} Resume Template`}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-800 bg-stone-50/60 border border-stone-200/90 focus:bg-white focus:border-stone-400 outline-none transition-all"
              />
            </div>
          </div>

          {/* Subject Line */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
              Role Email Subject Line
            </label>
            <div className="relative flex items-center">
              <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                value={draft.subject}
                onChange={(e) => setDraft((prev) => ({ ...prev, subject: e.target.value }))}
                placeholder={`e.g. ${draft.roleCategory || 'Backend'} Engineer Opportunity - ${candidateName || 'Mannat Gupta'}`}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-800 bg-stone-50/60 border border-stone-200/90 focus:bg-white focus:border-stone-400 outline-none transition-all"
              />
            </div>
          </div>

          {/* Body Content + AI Controls */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                Role Email Body Template
              </label>
              <div className="flex items-center gap-2 shrink-0">
                <AISelector />
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200/80 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  {isGenerating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  )}
                  <span>{isGenerating ? 'Generating...' : (isEditingExisting ? 'Regenerate via AI' : 'Generate via AI')}</span>
                </button>
              </div>
            </div>
            <HighlightedTextarea
              value={draft.template}
              onChange={(e) => setDraft((prev) => ({ ...prev, template: e.target.value }))}
              placeholder={`Hi [Recruiter Name],\n\nI am writing to express my interest in ${draft.roleCategory || 'Backend'} roles at [Company]...`}
              className="w-full h-64 sm:h-72 p-3.5 rounded-xl border border-stone-200/90 bg-stone-50/60 focus:bg-white focus:border-stone-400 text-sm font-sans leading-relaxed text-stone-800 resize-y font-normal custom-scrollbar outline-none transition-all"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-stone-100 bg-stone-50/70 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-stone-700 bg-white hover:bg-stone-100 border border-stone-200 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSubmit}
            className="inline-flex items-center gap-1.5 px-4.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-primary hover:bg-primary/95 text-white shadow-xs transition-all cursor-pointer disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isEditingExisting ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>{isSaving ? 'Saving...' : (isEditingExisting ? 'Save Changes' : 'Save & Add Template')}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
