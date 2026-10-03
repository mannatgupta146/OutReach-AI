'use client';

import { useMemo } from 'react';
import { useAppStore } from '@/store/appStore';
import { Sparkles, ArrowRight, X } from 'lucide-react';
import Link from 'next/link';

const ROLE_CATEGORIES = [
  { key: 'Backend', keywords: ['backend', 'back-end', 'node', 'python', 'java', 'golang', 'go ', 'django', 'spring', 'express', 'nest'] },
  { key: 'Frontend', keywords: ['frontend', 'front-end', 'react', 'vue', 'angular', 'next', 'ui/ux', 'web developer'] },
  { key: 'Fullstack', keywords: ['fullstack', 'full-stack', 'full stack', 'web engineer'] },
  { key: 'DevOps / Cloud', keywords: ['devops', 'sre', 'cloud', 'aws', 'kubernetes', 'docker', 'infrastructure'] },
  { key: 'Data / AI / ML', keywords: ['data', 'machine learning', 'ai', 'ml', 'nlp', 'data scientist', 'data engineer'] },
  { key: 'Mobile', keywords: ['mobile', 'ios', 'android', 'react native', 'flutter', 'swift', 'kotlin'] },
];

export default function SmartRoleRecommendation() {
  const { contacts, profile } = useAppStore();

  const recommendation = useMemo(() => {
    if (!contacts || contacts.length === 0) return null;

    // Count contacts by category
    const counts: Record<string, number> = {};
    for (const c of contacts) {
      const roleText = (c.role || c.rawContext || '').toLowerCase();
      for (const cat of ROLE_CATEGORIES) {
        if (cat.keywords.some(kw => roleText.includes(kw))) {
          counts[cat.key] = (counts[cat.key] || 0) + 1;
          break;
        }
      }
    }

    // Existing template categories user already created
    const existingCategories = (profile?.resumeTemplates || []).map(t => t.roleCategory.toLowerCase());

    // Find first category with >= 5 leads (or >= 10 leads) that has no targeted template yet
    for (const cat of ROLE_CATEGORIES) {
      const leadCount = counts[cat.key] || 0;
      if (leadCount >= 5 && !existingCategories.includes(cat.key.toLowerCase())) {
        return {
          category: cat.key,
          count: leadCount,
        };
      }
    }

    return null;
  }, [contacts, profile]);

  if (!recommendation) return null;

  return (
    <div className="glass-panel border border-amber-500/30 bg-amber-500/5 rounded-2xl p-5 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in shadow-xs">
      <div className="flex items-start md:items-center gap-3 flex-1">
        <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center shrink-0 border border-amber-500/25 text-amber-600">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-xs font-bold text-amber-700 uppercase tracking-widest flex items-center gap-2">
            Smart Resume Recommendation
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 text-[10px] font-extrabold border border-amber-500/20">
              FREE FEATURE
            </span>
          </h3>
          <p className="text-xs text-stone-700 mt-1 leading-relaxed font-medium">
            You have <strong className="text-amber-800 font-bold">{recommendation.count} {recommendation.category} leads</strong> in your queue! Creating a tailored <strong className="text-amber-800 font-bold">{recommendation.category} Resume Template</strong> can increase recruiter response rate by up to 35%.
          </p>
        </div>
      </div>

      <div className="shrink-0 flex items-center gap-2">
        <Link
          href={`/settings?tab=roleTemplates&category=${encodeURIComponent(recommendation.category)}`}
          className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          Create {recommendation.category} Template
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
