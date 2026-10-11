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

/**
 * Strips noise, parentheses tags, seniority levels, spaces, and non-alphanumeric symbols.
 * Universally aligns spacing and punctuation without hardcoding specific tech keywords.
 * Examples:
 *  "Full Stack Engineer" -> "fullstackengineer"
 *  "Full-Stack Engineer" -> "fullstackengineer"
 *  "Software Engineer (SDE)" -> "softwareengineer"
 */
export const cleanRoleUniversal = (r?: string): string => {
  if (!r) return '';
  return r
    .toLowerCase()
    .replace(/\s*\([^)]*\)/g, '') // remove anything in parentheses (e.g. "(SDE)", "(Contract)")
    .replace(/\b(junior|jr|jr\.|senior|sr|sr\.|lead|principal|staff|associate|intern|trainee|fresher|entry|level|\d+)\b/gi, '') // strip seniority prefixes
    .replace(/[^a-z0-9]/g, ''); // strip spaces, hyphens, slashes, punctuation
};

export const normalizeRoleString = (r?: string): string => {
  if (!r) return '';
  return r
    .toLowerCase()
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\b(junior|jr|jr\.|senior|sr|sr\.|lead|principal|staff|associate|intern|trainee|fresher|entry|level|\d+)\b/gi, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * Checks if contact role is an EXACT 100% match with a template role category or name.
 */
export const isExactRoleMatch = (contactRole?: string, targetRoleOrName?: string): boolean => {
  if (!contactRole || !targetRoleOrName) return false;
  const cClean = cleanRoleUniversal(contactRole);
  const tClean = cleanRoleUniversal(targetRoleOrName);
  if (!cClean || !tClean) return false;
  return cClean === tClean;
};

/**
 * Calculates a match score between a candidate's role (or target role) and a template role
 * using universal token and substring overlap, without hardcoding tech keyword dictionaries.
 */
export const calculateRoleMatchScore = (contactRole?: string, targetRoleOrName?: string): number => {
  if (!contactRole || !targetRoleOrName) return 0;

  const cClean = cleanRoleUniversal(contactRole);
  const tClean = cleanRoleUniversal(targetRoleOrName);
  if (!cClean || !tClean) return 0;

  // 100% Exact match
  if (cClean === tClean) return 100;

  let score = 0;

  // Universal substring match (e.g. "fullstack" in "mobilefullstackengineer")
  if (cClean.includes(tClean) || tClean.includes(cClean)) {
    score += 40;
  }

  // Universal token overlap
  const stopWords = new Set(['and', 'or', 'for', 'the', 'of', 'in', 'at', 'with', 'to', 'a', 'an', 'is', 'as']);
  const genericWords = new Set(['engineer', 'developer', 'manager', 'specialist', 'analyst', 'consultant', 'development']);

  const cTokens = contactRole
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !stopWords.has(w));

  const tTokens = targetRoleOrName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !stopWords.has(w));

  for (const ct of cTokens) {
    if (tTokens.includes(ct)) {
      if (!genericWords.has(ct)) {
        score += 25; // Specialized token matched
      } else {
        score += 5;  // Generic role word matched
      }
    } else {
      // Compound containment: e.g. "fullstack" containing "stack"
      for (const tt of tTokens) {
        if (ct.length > 3 && tt.length > 3 && (ct.includes(tt) || tt.includes(ct))) {
          score += 15;
          break;
        }
      }
    }
  }

  return score;
};

export const isRoleMatch = (contactRole?: string, targetRoleOrName?: string): boolean => {
  return calculateRoleMatchScore(contactRole, targetRoleOrName) >= 15;
};

/**
 * Infers company name from email domain if company name is missing or generic.
 */
export const inferCompanyFromEmail = (email?: string, currentCompany?: string): string => {
  if (currentCompany && currentCompany.trim()) {
    const trimmed = currentCompany.trim();
    const lower = trimmed.toLowerCase();
    if (!['your company', 'company', 'not provided', 'unknown', 'n/a', 'none'].includes(lower)) {
      return trimmed;
    }
  }

  if (email && email.includes('@')) {
    const domainPart = email.split('@')[1] || '';
    const domain = domainPart.toLowerCase().trim();
    const baseDomain = domain.split('.')[0] || '';
    const genericDomains = new Set([
      'gmail', 'yahoo', 'outlook', 'hotmail', 'icloud', 'proton', 'protonmail',
      'mail', 'aol', 'zoho', 'yandex', 'gmx', 'fastmail', 'live', 'me', 'msn',
      'comcast', 'sbcglobal', 'verizon', 'att'
    ]);

    if (baseDomain && !genericDomains.has(baseDomain)) {
      return baseDomain.charAt(0).toUpperCase() + baseDomain.slice(1);
    }
  }

  return 'your company';
};

/**
 * Removes duplicate body repetitions if the template or AI generated the email body twice.
 */
export const deduplicateEmailBody = (text?: string): string => {
  if (!text) return '';
  let trimmed = text.trim();

  // 1. Check for repeated greeting blocks (e.g. "Hi Hiring Team, ... \n\nHi Hiring Team, ...")
  const greetingRegex = /(?:^|\n\n)(Hi\s+[^\n,]+,?|Dear\s+[^\n,]+,?|Hello\s+[^\n,]+,?)/gi;
  const matches = [...trimmed.matchAll(greetingRegex)];
  if (matches.length >= 2) {
    const secondGreetingIndex = matches[1].index!;
    const firstBlock = trimmed.slice(0, secondGreetingIndex).trim();
    const secondBlock = trimmed.slice(secondGreetingIndex).trim();

    const norm1 = firstBlock.replace(/\s+/g, ' ').toLowerCase();
    const norm2 = secondBlock.replace(/\s+/g, ' ').toLowerCase();

    if (norm1 === norm2 || (norm1.length > 40 && norm2.startsWith(norm1.slice(0, 60)))) {
      return firstBlock;
    }
  }

  // 2. Check if string is duplicated exactly in halves
  const mid = Math.floor(trimmed.length / 2);
  const part1 = trimmed.slice(0, mid).trim();
  const part2 = trimmed.slice(mid).trim();
  if (part1 && part1 === part2) {
    return part1;
  }

  // 3. Check for duplicated signature block: "Best regards, \n Name \n ... Best regards, \n Name"
  const signoffMatches = [...trimmed.matchAll(/(?:^|\n\n)(Best regards,|Sincerely,|Thanks,|Regards,)/gi)];
  if (signoffMatches.length >= 2) {
    const firstSignoffIdx = signoffMatches[0].index!;
    const secondSignoffIdx = signoffMatches[1].index!;
    const signoff1 = trimmed.slice(firstSignoffIdx, secondSignoffIdx).trim();
    const signoff2 = trimmed.slice(secondSignoffIdx).trim();
    if (signoff1 === signoff2) {
      trimmed = trimmed.slice(0, secondSignoffIdx).trim();
    }
  }

  return trimmed;
};


