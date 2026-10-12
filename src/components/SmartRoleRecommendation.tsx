'use client';

import { useMemo } from 'react';
import { useAppStore } from '@/store/appStore';
import { Sparkles, ArrowRight } from 'lucide-react';
import Link from 'next/link';

const ROLE_CATEGORIES = [
  { key: 'Fullstack', keywords: ['fullstack', 'full-stack', 'full stack', 'web engineer'] },
  { key: 'Backend', keywords: ['backend', 'back-end', 'node', 'python', 'java', 'golang', 'go ', 'django', 'spring', 'express', 'nest'] },
  { key: 'Frontend', keywords: ['frontend', 'front-end', 'react', 'vue', 'angular', 'next', 'ui/ux', 'web developer'] },
  { key: 'AI & Data', keywords: ['ai', 'machine learning', 'ml', 'data', 'nlp', 'deep learning', 'data scientist', 'data engineer', 'llm'] },
  { key: 'DevOps & Cloud', keywords: ['devops', 'sre', 'cloud', 'aws', 'kubernetes', 'docker', 'infrastructure'] },
  { key: 'Mobile', keywords: ['mobile', 'ios', 'android', 'react native', 'flutter', 'swift', 'kotlin'] },
];

export default function SmartRoleRecommendation() {
  const { contacts, profile } = useAppStore();

  const recommendation = useMemo(() => {
    if (!contacts || contacts.length === 0) return null;

    // Count contacts by category prioritizing actual candidate lead role
    const counts: Record<string, number> = {};
    for (const c of contacts) {
      const cleanRole = (c.role || '').trim();
      const hasValidRole = cleanRole && !['unknown', 'not provided', 'no role', 'recruiter', 'hr'].includes(cleanRole.toLowerCase());
      const roleText = (hasValidRole ? cleanRole : (c.rawContext || '')).toLowerCase();

      for (const cat of ROLE_CATEGORIES) {
        if (cat.keywords.some(kw => roleText.includes(kw))) {
          counts[cat.key] = (counts[cat.key] || 0) + 1;
          break;
        }
      }
    }

    // Check existing templates user already created to avoid recommending duplicates
    const existingTemplates = profile?.resumeTemplates || [];
    const hasExistingTemplate = (catKey: string, keywords: string[]) => {
      const catLower = catKey.toLowerCase();
      return existingTemplates.some(t => {
        const tCat = (t.roleCategory || '').toLowerCase();
        const tName = (t.name || '').toLowerCase();
        return (
          tCat === catLower ||
          tCat.includes(catLower) ||
          tName.includes(catLower) ||
          keywords.some(kw => tCat.includes(kw) || tName.includes(kw))
        );
      });
    };

    // Sort categories by highest lead count first
    const sortedCategories = [...ROLE_CATEGORIES].sort((a, b) => (counts[b.key] || 0) - (counts[a.key] || 0));

    // Recommend the top category with >= 5 leads that does not have a dedicated template yet
    for (const cat of sortedCategories) {
      const leadCount = counts[cat.key] || 0;
      if (leadCount >= 5 && !hasExistingTemplate(cat.key, cat.keywords)) {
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
    <div className="bg-linear-to-r from-orange-50/80 via-white to-amber-50/40 border border-orange-200/90 rounded-2xl p-5 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in shadow-xs">
      <div className="flex items-start md:items-center gap-3.5 flex-1">
        <div className="w-10 h-10 rounded-xl bg-orange-100 border border-orange-200/80 flex items-center justify-center shrink-0 text-orange-600 shadow-2xs">
          <Sparkles className="w-5 h-5 text-orange-600" />
        </div>
        <div>
          <h3 className="text-xs font-bold text-orange-900 uppercase tracking-widest flex items-center gap-2">
            Smart Resume Tip
            <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10px] font-extrabold border border-orange-200/80">
              FREE
            </span>
          </h3>
          <p className="text-xs text-stone-700 mt-1 leading-relaxed font-medium">
            You've got <strong className="text-orange-950 font-bold">{recommendation.count} {recommendation.category} leads</strong> waiting! Adding a tailored <strong className="text-orange-950 font-bold">{recommendation.category} resume</strong> helps recruiters see you're the right fit and hear back faster.
          </p>
        </div>
      </div>

      <div className="shrink-0 flex items-center gap-2">
        <Link
          href={`/settings?tab=roleTemplates&category=${encodeURIComponent(recommendation.category)}`}
          className="px-4.5 py-2.5 bg-orange-500 hover:bg-orange-400 hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0 text-white! font-bold text-xs uppercase tracking-wider rounded-xl transition-all duration-200 shadow-md shadow-orange-500/20 hover:shadow-lg hover:shadow-orange-500/30 flex items-center gap-2 cursor-pointer whitespace-nowrap active:scale-[0.98]"
        >
          <span>Add {recommendation.category} Resume</span>
          <ArrowRight className="w-3.5 h-3.5 text-white! stroke-[2.5]" />
        </Link>
      </div>
    </div>
  );
}
