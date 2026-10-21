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
 * Capitalizes a recruiter or contact name properly into Title Case.
 * e.g. "prabal" -> "Prabal"
 * e.g. "anushree kane" -> "Anushree Kane"
 * e.g. "SHUBHAM KATIYAR" -> "Shubham Katiyar"
 * e.g. "gayatri" -> "Gayatri"
 * e.g. "hiring team" -> "Hiring Team"
 * Preserves hyphenated names: "Jean-Luc" -> "Jean-Luc"
 * Preserves initials: "A. Bagarwal" -> "A. Bagarwal", "Manoj K" -> "Manoj K"
 */
export const formatRecruiterName = (rawName?: string | null): string => {
  if (!rawName || !rawName.trim()) return '';
  const trimmed = rawName.trim();

  // If already "Hiring Team" or "Hiring Manager", return standardized Title Case
  if (/^hiring\s*team$/i.test(trimmed)) return 'Hiring Team';
  if (/^hiring\s*manager$/i.test(trimmed)) return 'Hiring Manager';
  if (/^(unknown|not provided|n\/a|none|null)$/i.test(trimmed)) return '';

  return trimmed
    .split(/\s+/)
    .map(word => {
      if (!word) return '';
      // If word contains a hyphen (e.g. "Jean-Luc"), capitalize each part
      if (word.includes('-')) {
        return word
          .split('-')
          .map(part => part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : '')
          .join('-');
      }
      // If it's an initial like "A." or single letter "K"
      if (word.length === 1) {
        return word.toUpperCase();
      }
      if (word.length === 2 && word.endsWith('.')) {
        return word.toUpperCase();
      }
      // If word is all uppercase (e.g. "PRABAL") or all lowercase (e.g. "prabal")
      const isAllUpper = word === word.toUpperCase() && /[A-Z]/.test(word);
      const isAllLower = word === word.toLowerCase() && /[a-z]/.test(word);
      if (isAllUpper || isAllLower) {
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      }
      // If word is mixed case with first letter lowercase
      if (/^[a-z]/.test(word)) {
        return word.charAt(0).toUpperCase() + word.slice(1);
      }
      return word;
    })
    .join(' ');
};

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
    .replace(/\b(email\s*(&|and)?\s*resume\s*template|resume\s*template|email\s*template|template|pitch)\b/gi, '')
    .replace(/\s*\([^)]*\)/g, '') // remove anything in parentheses (e.g. "(SDE)", "(Contract)")
    .replace(/[^a-z0-9]/g, ''); // strip spaces, hyphens, slashes, punctuation
};

export const normalizeRoleString = (r?: string): string => {
  if (!r) return '';
  return r
    .toLowerCase()
    .replace(/\b(email\s*(&|and)?\s*resume\s*template|resume\s*template|email\s*template|template|pitch)\b/gi, '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * Canonicalizes software engineering and tech disciplines into universal core category keys.
 * Handles interchangeable titles (Developer <-> Engineer <-> Programmer <-> Dev),
 * spacing variants (Full Stack <-> Fullstack <-> Full-Stack),
 * and common abbreviations (SDE <-> SWE <-> Software Engineer).
 * 
 * When multiple distinct disciplines are joined (e.g. "Mobile & Full Stack", "DevOps + Backend"),
 * it preserves them so the system recognizes it as a hybrid role and triggers the AI engine.
 */
export const normalizeTechRoleCategory = (role?: string): string => {
  if (!role) return '';
  let str = role.toLowerCase().trim();

  // Strip template-specific suffixes (e.g. "Resume Template", "Email & Resume Template", "Template", "Pitch")
  str = str.replace(/\b(email\s*(&|and)?\s*resume\s*template|resume\s*template|email\s*template|template|pitch)\b/gi, '');

  // Strip parentheticals like "(SDE)", "(Contract)", "(Remote)", "(L3)"
  str = str.replace(/\s*\([^)]*\)/g, ' ');

  // Strip seniority, levels, numbers, employment noise
  str = str.replace(/\b(junior|jr|jr\.|senior|sr|sr\.|lead|principal|staff|associate|intern|trainee|fresher|entry|level|\d+|i|ii|iii|iv|v|contract|remote|full-time|fulltime|part-time|parttime)\b/gi, ' ');

  // Standardize punctuation to spaces
  str = str.replace(/[^a-z0-9\s]/g, ' ');
  str = str.replace(/\s+/g, ' ').trim();

  if (!str) return '';

  // Check for hybrid / cross-discipline conjunctions: " & ", " and ", " / ", " + ", " with "
  // If the raw role explicitly combined multiple disciplines (e.g. "mobile & full stack", "devops and backend"),
  // preserve it as hybrid so isExactRoleMatch returns false and triggers the AI pitch synthesis.
  const isHybridConjunction = (
    (/\b(and|\+|with)\b/.test(str) || role.includes('&') || role.includes('+') || role.includes('/')) &&
    (
      (str.includes('full') && (str.includes('mobile') || str.includes('devops') || str.includes('cloud') || str.includes('ai') || str.includes('ml'))) ||
      (str.includes('front') && (str.includes('back') || str.includes('mobile') || str.includes('devops') || str.includes('cloud'))) ||
      (str.includes('back') && (str.includes('mobile') || str.includes('devops') || str.includes('cloud') || str.includes('ai'))) ||
      (str.includes('mobile') && (str.includes('web') || str.includes('backend') || str.includes('full')))
    )
  );

  if (isHybridConjunction) {
    return str.replace(/\s+/g, '');
  }

  // 1. Fullstack (Full Stack Developer == Fullstack Engineer == Full-Stack Dev == Full Stack)
  if (
    str.includes('fullstack') ||
    (str.includes('full') && str.includes('stack'))
  ) {
    return 'fullstack';
  }

  // 2. Frontend (Frontend Developer == Frontend Engineer == Front-End == UI Dev)
  if (
    str.includes('frontend') ||
    (str.includes('front') && str.includes('end')) ||
    str.includes('ui developer') ||
    str.includes('ui engineer') ||
    str.includes('ui dev')
  ) {
    return 'frontend';
  }

  // 3. Backend (Backend Developer == Backend Engineer == Back-End == Server Engineer)
  if (
    str.includes('backend') ||
    (str.includes('back') && str.includes('end')) ||
    str.includes('server engineer') ||
    str.includes('server developer') ||
    str.includes('server dev')
  ) {
    return 'backend';
  }

  // 4. Software Engineer / SDE / SWE
  if (
    str === 'sde' ||
    str === 'swe' ||
    str.includes('software engineer') ||
    str.includes('software developer') ||
    str.includes('software dev') ||
    str.includes('software development engineer') ||
    str.includes('software programmer') ||
    str === 'software' ||
    str.includes('member of technical staff') ||
    str === 'mts'
  ) {
    return 'software_engineer';
  }

  // 5. DevOps / Cloud / SRE / Platform
  if (
    str.includes('devops') ||
    (str.includes('dev') && str.includes('ops')) ||
    str.includes('site reliability') ||
    str === 'sre' ||
    str.includes('cloud engineer') ||
    str.includes('cloud developer') ||
    str.includes('platform engineer') ||
    str.includes('infrastructure engineer')
  ) {
    return 'devops';
  }

  // 6. AI & Data / Machine Learning
  if (
    str === 'ai' ||
    str === 'ml' ||
    str.includes('machine learning') ||
    str.includes('deep learning') ||
    str.includes('data science') ||
    str.includes('data scientist') ||
    str.includes('data engineer') ||
    str.includes('ai engineer') ||
    str.includes('ml engineer') ||
    str.includes('ai developer') ||
    str.includes('ml developer') ||
    str.includes('artificial intelligence')
  ) {
    return 'ai_data';
  }

  // 7. Mobile
  if (
    str.includes('mobile') ||
    str.includes('ios') ||
    str.includes('android') ||
    str.includes('react native') ||
    str.includes('flutter')
  ) {
    return 'mobile';
  }

  // 8. QA / SDET / Testing
  if (
    str.includes('qa') ||
    str.includes('sdet') ||
    str.includes('quality assurance') ||
    str.includes('test engineer') ||
    str.includes('automation engineer')
  ) {
    return 'qa';
  }

  // Custom tech roles: strip interchangeable suffixes ("developer", "engineer", "dev", "programmer", "software", etc.)
  // e.g. "Security Developer" -> "security", "Security Engineer" -> "security", "Golang Dev" -> "golang"
  const genericWords = new Set([
    'developer', 'developers', 'engineer', 'engineers', 'dev', 'devs',
    'programmer', 'programmers', 'software', 'architect', 'architects',
    'consultant', 'consultants', 'specialist', 'specialists', 'coder', 'coders',
    'analyst', 'analysts', 'designer', 'designers', 'expert', 'practitioner'
  ]);
  const tokens = str.split(' ').filter(w => !genericWords.has(w));
  if (tokens.length > 0) {
    return tokens.join('');
  }

  return str.replace(/\s+/g, '');
};

/**
 * @deprecated Legacy regex classifier. Roles are now dynamically analyzed and adapted directly by the AI copywriter.
 */
export const getRoleTrackAndLevel = (roleStr?: string | null): {
  isInternOrTrainee: boolean;
  isJuniorOrAssociate: boolean;
  isSeniorOrLead: boolean;
} => {
  if (!roleStr) {
    return { isInternOrTrainee: false, isJuniorOrAssociate: false, isSeniorOrLead: false };
  }
  const lower = roleStr.toLowerCase();
  return {
    isInternOrTrainee: /\b(intern|internship|trainee|fresher|apprentice|co-op|coop|get)\b/i.test(lower),
    isJuniorOrAssociate: /\b(junior|jr|jr\.|associate|entry)\b/i.test(lower),
    isSeniorOrLead: /\b(senior|sr|sr\.|lead|principal|staff|architect|director|head|vp)\b/i.test(lower),
  };
};

/**
 * Checks if contact role is an EXACT match for a predefined template category or name.
 * A predefined match applies ONLY when the contact's role literally matches the predefined template,
 * without stripping away seniority, level, or trainee qualifiers.
 *
 * This ensures that specialized or level-specific roles (e.g. "Associate Software Engineer Trainee",
 * "Senior Cloud Architect", "AI Research Intern") are never falsely matched to a generic template,
 * but instead naturally route to the AI engine for intelligent, tailored email drafting.
 */
export const isLiteralRoleMatch = (contactRole?: string, targetRoleOrName?: string): boolean => {
  if (!contactRole || !targetRoleOrName) return false;

  const normalizeClean = (str: string) => {
    return str
      .toLowerCase()
      .replace(/\b(email\s*(&|and)?\s*resume\s*template|resume\s*template|email\s*template|template|pitch)\b/gi, '')
      .replace(/\s*\([^)]*\)/g, ' ') // Strip parenthetical annotations like "(SDE)", "(Contract)"
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\b(developer|programmer|dev)\b/g, 'engineer') // developer == engineer
      .replace(/\b(full\s*stack|full-stack)\b/g, 'fullstack')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const cNorm = normalizeClean(contactRole);
  const tNorm = normalizeClean(targetRoleOrName);

  return !!cNorm && !!tNorm && cNorm === tNorm;
};

export const isExactRoleMatch = (contactRole?: string, targetRoleOrName?: string): boolean => {
  if (!contactRole || !targetRoleOrName) return false;

  // 1. Literal exact match takes immediate priority
  if (isLiteralRoleMatch(contactRole, targetRoleOrName)) return true;

  // Seniority conflict check: Senior, Lead, Principal, Staff, Architect, Director, Manager, VP, Head
  const isSeniorOrExec = (str: string) => /\b(senior|sr|sr\.|lead|principal|staff|architect|director|head|vp|manager|chief|cto)\b/i.test(str);
  const cIsSenior = isSeniorOrExec(contactRole);
  const tIsSenior = isSeniorOrExec(targetRoleOrName);

  // If seniority levels conflict (e.g. Senior/Lead vs Intern/Junior), route to AI copywriter
  if (cIsSenior !== tIsSenior) {
    return false;
  }

  // 2. Technical discipline track match: Early-career level variations (SDE Intern, Trainee, Associate)
  // inherit the pre-approved template for their discipline directly (0ms, 0 AI tokens)
  const cCat = normalizeTechRoleCategory(contactRole);
  const tCat = normalizeTechRoleCategory(targetRoleOrName);

  if (cCat && tCat && cCat === tCat) {
    return true;
  }

  return false;
};

/**
 * Calculates a match score between a candidate's role (or target role) and a template role
 * using universal token and substring overlap, without hardcoding tech keyword dictionaries.
 */
export const calculateRoleMatchScore = (contactRole?: string, targetRoleOrName?: string): number => {
  if (!contactRole || !targetRoleOrName) return 0;

  // 100% Exact predefined match
  if (isExactRoleMatch(contactRole, targetRoleOrName)) return 100;

  const cClean = cleanRoleUniversal(contactRole);
  const tClean = cleanRoleUniversal(targetRoleOrName);
  if (!cClean || !tClean) return 0;

  let score = 0;

  // Universal substring match (e.g. "softwareengineer" in "associatesoftwareengineertrainee")
  if (cClean.includes(tClean) || tClean.includes(cClean)) {
    score += 35;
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

  // Non-exact matches are capped at 85 so only true exact predefined matches get 100
  return Math.min(score, 85);
};

export const isRoleMatch = (contactRole?: string, targetRoleOrName?: string): boolean => {
  return calculateRoleMatchScore(contactRole, targetRoleOrName) >= 15;
};

export const GENERIC_EMAIL_DOMAINS = new Set([
  'gmail', 'googlemail', 'hotmail', 'outlook', 'icloud', 'proton', 'protonmail',
  'fastmail', 'gmx', 'yandex', 'rediffmail', 'mail'
]);

/**
 * Checks if a company name is empty, a placeholder, or a generic public email domain
 * (e.g. "Gmail", "your company", "None") instead of a legitimate enterprise name.
 * Real companies like AOL, Yahoo, Zoho, Verizon, Comcast, and AT&T are always permitted.
 */
export const isGenericCompany = (company?: string, email?: string): boolean => {
  if (!company || !company.trim()) return true;
  const raw = company.trim();
  const lower = raw
    .toLowerCase()
    .replace(/^(https?:\/\/)?(www\.)?/, '')
    .replace(/\.(com|org|net|io|co|in|ai|app|dev|tech)$/i, '')
    .trim();

  const placeholderList = [
    'your company', 'company', 'not provided', 'unknown', 'n/a', 'none',
    'null', 'undefined', 'hiring team', 'recruiter', 'hr', 'talent acquisition',
    'no company'
  ];
  if (placeholderList.includes(lower)) return true;

  // Personal consumer webmail product names that are not employer company names in recruitment context
  const personalWebmailServices = new Set([
    'gmail', 'googlemail', 'hotmail', 'outlook', 'icloud', 'protonmail'
  ]);
  if (personalWebmailServices.has(lower)) {
    return true;
  }

  if (email && email.includes('@')) {
    const domainPart = email.split('@')[1]?.toLowerCase().trim() || '';
    const baseDomain = domainPart.split('.')[0] || '';
    if (personalWebmailServices.has(baseDomain)) {
      if (lower === baseDomain || (baseDomain === 'gmail' && lower === 'google')) {
        return true;
      }
    }
  }

  return false;
};

/**
 * Infers company name from corporate email domain if company name is missing or generic.
 * Free public email providers (e.g. Gmail, Yahoo, Outlook) are NEVER treated as companies.
 */
export const inferCompanyFromEmail = (email?: string, currentCompany?: string): string => {
  if (currentCompany && currentCompany.trim() && !isGenericCompany(currentCompany, email)) {
    return currentCompany.trim();
  }

  if (email && email.includes('@')) {
    const domainPart = email.split('@')[1] || '';
    const domain = domainPart.toLowerCase().trim();
    const baseDomain = domain.split('.')[0] || '';

    if (baseDomain && !GENERIC_EMAIL_DOMAINS.has(baseDomain)) {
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

  return stripPreConjunctionCommas(trimmed);
};

/**
 * Computes the effective latest activity timestamp for a contact.
 * Prioritizes sentAt (if dispatched), followed by generatedAt (if draft generated),
 * followed by extractedAt (if extracted), followed by updatedAt and createdAt.
 * This ensures that the last generated or extracted lead is always sorted as the latest one at the top.
 */
export const getContactEffectiveTime = (contact: any): number => {
  if (!contact) return 0;
  if (contact.status === 'sent' && contact.sentAt) {
    return new Date(contact.sentAt).getTime();
  }
  if (contact.status === 'generated') {
    if (contact.generatedAt) {
      return new Date(contact.generatedAt).getTime();
    }
    const fallbackTime = contact.updatedAt ? new Date(contact.updatedAt).getTime() : 0;
    const createdTime = contact.createdAt ? new Date(contact.createdAt).getTime() : 0;
    return Math.max(fallbackTime, createdTime);
  }
  if (contact.status === 'extracted') {
    if (contact.extractedAt) {
      return new Date(contact.extractedAt).getTime();
    }
    const createdTime = contact.createdAt ? new Date(contact.createdAt).getTime() : 0;
    const fallbackTime = contact.updatedAt ? new Date(contact.updatedAt).getTime() : 0;
    return Math.max(createdTime, fallbackTime);
  }
  const sentTime = contact.sentAt ? new Date(contact.sentAt).getTime() : 0;
  const generatedTime = contact.generatedAt ? new Date(contact.generatedAt).getTime() : 0;
  const extractedTime = contact.extractedAt ? new Date(contact.extractedAt).getTime() : 0;
  const updatedTime = contact.updatedAt ? new Date(contact.updatedAt).getTime() : 0;
  const createdTime = contact.createdAt ? new Date(contact.createdAt).getTime() : 0;
  return Math.max(sentTime, generatedTime, extractedTime, updatedTime, createdTime);
};

/**
 * Strips all diacritics, accents, and non-ASCII character variants (e.g. résumé -> resume,
 * café -> cafe, façade -> facade, naïve -> naive, vitæ -> vitae), converting text to plain ASCII English.
 */
export const stripDiacriticsAndAccents = (str?: string | null): string => {
  if (!str) return '';
  return str
    .replace(/[\u00E6\u00C6]/g, m => m === '\u00C6' ? 'Ae' : 'ae')
    .replace(/[\u0153\u0152]/g, m => m === '\u0152' ? 'Oe' : 'oe')
    .replace(/\u00DF/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC');
};

/**
 * Strips any comma preceding 'and', 'but', or '&' (e.g. "Kubernetes, and AI/LLM" -> "Kubernetes and AI/LLM",
 * "scalable, but simple" -> "scalable but simple") to enforce zero Oxford/pre-conjunction commas.
 */
export const stripPreConjunctionCommas = (str?: string | null): string => {
  if (!str) return '';
  return str.replace(/,(\s*)(?:&|\b(and|but)\b)/gi, (_, spaces, word) => {
    return `${spaces || ' '}${word || '&'}`;
  });
};

/**
 * Constructs or sanitizes a high-converting, professional subject line strictly aligned with the target job role.
 * Ensures the subject line reflects the contact's target role and never leaks a conflicting profile role.
 */
export const formatOptimalSubject = ({
  subject,
  targetRole,
  company,
  candidateName,
  profileTargetRole
}: {
  subject?: string | null;
  targetRole?: string | null;
  company?: string | null;
  candidateName?: string | null;
  profileTargetRole?: string | null;
}): string => {
  const cleanRole = sanitizeTargetRole(targetRole) || sanitizeTargetRole(profileTargetRole) || 'Software Engineer';
  const nameStr = (candidateName || 'Mannat Gupta').trim();
  const validCompany = company && company !== 'your company' && !isGenericCompany(company) ? company.trim() : '';

  const defaultSub = stripPreConjunctionCommas(
    validCompany
      ? `${cleanRole} Role at ${validCompany} - ${nameStr}`
      : `${cleanRole} - ${nameStr}`
  );

  if (!subject || !subject.trim()) {
    return defaultSub;
  }

  let sub = stripPreConjunctionCommas(
    stripDiacriticsAndAccents(
      subject
        .replace(/^subject:\s*/i, '')
        .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, '-')
    )
  ).trim();

  // 1. If candidate's profileTargetRole (e.g. "Full Stack & AI Engineer") is in subject and differs from cleanRole, replace it
  if (profileTargetRole && profileTargetRole.trim() && profileTargetRole.trim().toLowerCase() !== cleanRole.toLowerCase()) {
    const escapedProfile = profileTargetRole.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    sub = sub.replace(new RegExp(`(^|[^a-zA-Z0-9])${escapedProfile}(?![a-zA-Z0-9])`, 'gi'), `$1${cleanRole}`);
  }

  // 2. Standardize parentheticals e.g. "(SDE)"
  sub = sub.replace(/\s*\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();

  const subLower = sub.toLowerCase();
  const roleLower = cleanRole.toLowerCase();

  // 3. If the subject line still does not contain the target role title, use defaultSub
  if (!subLower.includes(roleLower)) {
    return defaultSub;
  }

  // 4. Ensure candidate name is present at the end
  if (nameStr && !subLower.includes(nameStr.toLowerCase())) {
    sub = `${sub} - ${nameStr}`;
  }

  // 5. Clean up any accidental double hyphens or spacing
  sub = sub.replace(/\s*-\s*-\s*/g, ' - ').replace(/\s+/g, ' ').trim();

  return stripPreConjunctionCommas(sub);
};



