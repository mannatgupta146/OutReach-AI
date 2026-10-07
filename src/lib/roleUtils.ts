export const isHRRole = (role: string | undefined | null): boolean => {
  if (!role) return false;
  const lower = role.trim().toLowerCase();
  if (!lower) return false;

  // Standalone abbreviations or specific patterns
  if (/\b(hr|chro|cpo|hrbp)\b/i.test(lower)) return true;
  if (/\bta\b/i.test(lower) && (lower.includes('partner') || lower.includes('specialist') || lower.includes('lead') || lower.includes('manager') || lower.includes('acquisition') || lower.includes('recruiter') || lower === 'ta')) return true;

  const hrKeywords = [
    'recruiter', 'recruiting', 'recruitment', 'headhunter', 'sourcer', 'sourcing', 'staffing',
    'talent acquisition', 'talent partner', 'talent specialist', 'talent lead', 'talent manager',
    'talent advocate', 'talent executive', 'talent advisor', 'talent consultant', 'head of talent',
    'human resource', 'human resources',
    'people operations', 'people ops', 'people partner', 'people officer', 'people & culture',
    'chief people officer', 'head hr', 'director hr', 'vp hr', 'hr manager', 'hr lead', 'hr generalist', 'hr support',
    'hiring manager', 'hiring process', 'hiring team', 'hiring coordinator', 'hiring specialist',
    'consulting services & hr', 'admin (hr support)', 'l&d', 'learning & development',
    'workforce management'
  ];

  if (hrKeywords.some(kw => lower.includes(kw))) {
    return true;
  }

  // Fallback check for talent without engineering/technical keywords
  if (lower.includes('talent') && !lower.includes('engineer') && !lower.includes('developer') && !lower.includes('tech') && !lower.includes('code') && !lower.includes('programmer')) {
    return true;
  }

  return false;
};

export const isNonTechnicalOrHr = isHRRole;

/**
 * Sanitizes a target role string. If it is empty, non-technical, or an HR/Recruiter title,
 * returns fallback (or empty string).
 */
export const cleanSeniorityPrefixes = (roleStr: string | undefined | null): string => {
  if (!roleStr) return '';
  return roleStr
    .replace(/\b(junior|jr|jr\.|senior|sr|sr\.|lead|principal|staff|associate|intern|trainee|fresher|entry|level|\d+)\b/gi, '')
    .replace(/^[\s•\-–—,]+/, '')
    .replace(/[\s•\-–—,]+$/, '')
    .trim();
};

export const sanitizeTargetRole = (role: string | undefined | null, fallback: string = ''): string => {
  if (!role) return fallback;
  const trimmed = role.trim();
  if (!trimmed || isHRRole(trimmed) || trimmed.toLowerCase() === 'not provided' || trimmed.toLowerCase() === 'unknown' || trimmed.toLowerCase() === 'no role') {
    return fallback;
  }
  return trimmed;
};

