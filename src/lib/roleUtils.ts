export const isHRRole = (role: string | undefined | null): boolean => {
  if (!role) return false;
  const lower = role.trim().toLowerCase();
  if (!lower) return false;

  // Standalone abbreviations or specific patterns
  if (/\b(hr|chro|cpo|hrbp)\b/i.test(lower)) return true;
  if (/\bta\b/i.test(lower) && (lower.includes('partner') || lower.includes('specialist') || lower.includes('lead') || lower.includes('manager') || lower.includes('acquisition') || lower.includes('recruiter') || lower === 'ta')) return true;

  const hrPattern = /\b(recruiter|recruiting|recruitment|headhunter|sourcer|sourcing|staffing|talent\s*(acquisition|partner|specialist|lead|manager|advocate|executive|advisor|consultant)|head\s*of\s*talent|human\s*resources?|people\s*(operations|ops|partner|officer|culture)|chief\s*people\s*officer|(head|director|vp|lead|manager|generalist|support)\s*hr|hiring\s*(manager|process|team|coordinator|specialist)|l&d|learning\s*&\s*development|workforce\s*management)\b/i;

  if (hrPattern.test(lower)) {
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
 * e.g. "john doe" -> "John Doe"
 * e.g. "ALEXANDER SMITH" -> "Alexander Smith"
 * e.g. "hiring team" -> "Hiring Team"
 * Preserves hyphenated names: "Jean-Luc" -> "Jean-Luc"
 * Preserves initials: "A. Smith" -> "A. Smith", "David K" -> "David K"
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

const NON_PERSONAL_EMAIL_LOCAL_TOKENS = new Set([
  'hr', 'job', 'jobs', 'career', 'careers', 'admin', 'administrator',
  'info', 'contact', 'contacts', 'recruiting', 'recruitment', 'recruit',
  'talent', 'talents', 'hiring', 'team', 'teams', 'staff', 'staffing',
  'people', 'office', 'help', 'support', 'hello', 'hey', 'hi', 'mail',
  'email', 'apply', 'application', 'applications', 'resume', 'resumes',
  'cv', 'enquiry', 'enquiries', 'inquiry', 'inquiries', 'sales',
  'marketing', 'growth', 'tech', 'dev', 'developer', 'engineering',
  'eng', 'product', 'design', 'media', 'press', 'legal', 'billing',
  'finance', 'accounts', 'founder', 'founders', 'ceo', 'cto', 'coo',
  'ops', 'operations', 'no', 'reply', 'noreply', 'donotreply', 'us',
  'all', 'in', 'india', 'global', 'work', 'biz', 'service', 'services',
  'test', 'demo', 'app', 'bot', 'system', 'auto', 'mailer'
]);

/**
 * Determines whether a contact name represents an actual individual person
 * rather than an organizational designation, department title, or generic placeholder.
 */
export const isPersonalRecruiterName = (rawName?: string | null): boolean => {
  if (!rawName || !rawName.trim()) return false;
  const trimmed = rawName.trim().replace(/\s+/g, ' ');

  if (/^(unknown|not\s*provided|n\/a|na|none|null|nil|unspecified|tbd|recruiter|recruiting|recruitment|hiring|team|there|sir|madam|dear)$/i.test(trimmed)) {
    return false;
  }

  // Organizational, HR, or talent acquisition titles are not individual personal names
  if (isHRRole(trimmed)) {
    return false;
  }

  // Collective department/mailbox/group descriptors are organizational designations
  if (/\b(team|department|dept|division|group|desk|office|unit|cell|committee|panel|board|staff|crew|careers?|jobs?|recruitment|recruiting|staffing|talent|onboarding|placement|admin|administration|support|helpdesk|info|contact|noreply|no-reply|enquir(?:y|ies)|inquir(?:y|ies))\b/i.test(trimmed)) {
    return false;
  }

  // Reject emails, URLs, or numeric IDs mistakenly placed in the name field
  if (/[@:/\\0-9]/.test(trimmed)) {
    return false;
  }

  return true;
};

/**
 * Checks whether an email belongs to a public consumer webmail provider
 * (e.g. gmail, yahoo, outlook, hotmail) rather than a corporate domain.
 */
export const isPublicFreeEmailDomain = (email?: string | null): boolean => {
  if (!email) return false;
  const firstEmail = email.split(',')[0]?.trim() || '';
  const domainPart = (firstEmail.split('@')[1] || '').toLowerCase().trim();
  const baseDomain = domainPart.split('.')[0] || '';
  if (!baseDomain) return false;
  return (
    GENERIC_EMAIL_DOMAINS.has(baseDomain) ||
    new Set(['yahoo', 'ymail', 'live', 'msn', 'aol', 'me']).has(baseDomain)
  );
};

/**
 * Checks whether an extracted candidate name appears as a whole word in the
 * non-email portions of raw job context text (ensuring it wasn't guessed from an email handle).
 */
export const isNameExplicitlyInContext = (
  candidateName?: string | null,
  rawContext?: string | null
): boolean => {
  if (!candidateName || !rawContext) return false;
  const nonEmailContext = rawContext
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, ' ')
    .replace(/https?:\/\/\S+/gi, ' ');
  if (!nonEmailContext.trim()) return false;

  const tokens = candidateName
    .trim()
    .split(/[\s.-]+/)
    .map(t => t.replace(/[^a-zA-Z]/g, ''))
    .filter(t => t.length >= 2);

  if (tokens.length === 0) return false;
  return tokens.some(token => {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(nonEmailContext);
  });
};

/**
 * Infers a formatted personal recruiter name from an email local-part ONLY when
 * on a corporate/business domain and delineated cleanly (e.g. "jane.doe@acme.com" -> "Jane Doe").
 * Returns empty string for public free webmail addresses (e.g. Gmail, Yahoo) and role mailboxes.
 */
export const inferRecruiterNameFromEmail = (email?: string | null): string => {
  if (!email || isPublicFreeEmailDomain(email)) return '';
  const firstEmail = email.split(',')[0]?.trim() || '';
  const localPart = (firstEmail.split('@')[0] || '').trim();
  if (!localPart || !/[._-]/.test(localPart)) return '';

  const parts = localPart.split(/[._-]+/).filter(Boolean);
  if (parts.length < 2 || parts.length > 4) return '';

  // Require purely alphabetic segments with at least one full word (>= 2 chars)
  if (!parts.every(part => /^[a-zA-Z]{1,25}$/.test(part))) return '';
  if (!parts.some(part => part.length >= 2)) return '';

  // Reject if any segment corresponds to a functional/team mailbox keyword
  if (parts.some(part => NON_PERSONAL_EMAIL_LOCAL_TOKENS.has(part.toLowerCase()))) {
    return '';
  }

  return formatRecruiterName(parts.join(' '));
};

/**
 * Resolves a lead's canonical display name safely:
 * 1) Rejects organizational labels/placeholders and attempts corporate prefix inference if available.
 * 2) When rawContext is supplied, verifies un-delimited personal names: for public free webmail
 *    (e.g. @gmail.com), rejects names guessed purely from email handles unless explicitly stated in text.
 * 3) Falls back to "Hiring Team" whenever identity is uncertain.
 */
export const resolveRecruiterName = (
  rawName?: string | null,
  email?: string | null,
  rawContext?: string | null
): string => {
  if (isPersonalRecruiterName(rawName)) {
    const formatted = formatRecruiterName(rawName);
    if (!rawContext || !rawContext.trim()) {
      return formatted;
    }

    // Stated directly in the posting body (outside email/URL strings) -> verified human name
    if (isNameExplicitlyInContext(formatted, rawContext)) {
      return formatted;
    }

    // Never trust unstated AI guesses derived from public free email addresses (e.g. Gmail handles)
    if (isPublicFreeEmailDomain(email)) {
      return 'Hiring Team';
    }

    // On corporate domains, trust either structured first.last inference or clean single-word alphabetic match
    const corporateInferred = inferRecruiterNameFromEmail(email);
    if (corporateInferred) {
      return corporateInferred;
    }

    const firstEmail = (email || '').split(',')[0]?.trim() || '';
    const localPart = (firstEmail.split('@')[0] || '').toLowerCase().trim();
    const firstNameToken = formatted.split(/\s+/)[0]?.toLowerCase() || '';
    if (
      /^[a-z]{2,25}$/.test(localPart) &&
      !NON_PERSONAL_EMAIL_LOCAL_TOKENS.has(localPart) &&
      localPart === firstNameToken
    ) {
      return formatted;
    }

    return 'Hiring Team';
  }

  const inferred = inferRecruiterNameFromEmail(email);
  return inferred || 'Hiring Team';
};

/**
 * Sanitizes a target role string. If it is empty, non-technical, or an HR/Recruiter title,
 * returns fallback (or empty string).
 */
export const cleanSeniorityPrefixes = (roleStr: string | undefined | null): string => {
  if (!roleStr) return '';
  return roleStr
    .replace(/\b(junior|jr|jr\.|senior|sr|sr\.|lead|principal|staff|associate|intern|internship|trainee|fresher|entry|level|\d+|apprentice|co-op|coop|graduate)\b/gi, '')
    .replace(/^[\s•\-–—,]+/, '')
    .replace(/[\s•\-–—,]+$/, '')
    .trim();
};

/**
 * Separates unintentionally fused TitleCase or acronym+TitleCase word boundaries
 * (e.g. from PDF line wraps, HTML scraping, or OCR) using structural casing
 * transitions and length thresholds, without any hardcoded word lists.
 */
const splitFusedCamelCaseWords = (input: string): string => {
  return input
    .split(/([^a-zA-Z]+)/)
    .map((segment) => {
      if (!segment || !/^[a-zA-Z]+$/.test(segment)) return segment;
      let prev = '';
      let curr = segment;
      while (curr !== prev) {
        prev = curr;
        curr = curr
          .replace(/([a-z]{4,})([A-Z][a-z]{4,})/g, '$1 $2')
          .replace(/([A-Z]{2,})([A-Z][a-z]{4,})/g, '$1 $2');
      }
      return curr;
    })
    .join('');
};

const OCCUPATIONAL_HEAD_NOUN_REGEX = /\b(engineer|engineers|developer|developers|dev|devs|architect|architects|designer|designers|analyst|analysts|scientist|scientists|specialist|specialists|consultant|consultants|manager|managers|lead|leads|leader|leaders|director|directors|head|vp|chief|intern|interns|internship|internships|trainee|trainees|apprentice|apprentices|associate|associates|fellow|fellows|fellowship|qa|sdet|tester|testers|programmer|programmers|coder|coders|administrator|administrators|admin|admins|coordinator|coordinators|strategist|strategists|officer|officers|executive|executives|operator|operators|technician|technicians|writer|writers|researcher|researchers|evangelist|advocate|editor|editors|producer|producers|marketer|marketers|moderator|moderators|trainer|trainers|instructor|instructors|mentor|auditor|accountant|planner|controller|buyer|agent|representative|rep|advisor|counsel|webmaster|freelancer|contractor|partner|staff|member|sde\d*|swe\d*|mts|pm|apm|tpm|em|sre|dba|devops|devsecops|mlops|sysops|netops|secops|cto|cio|ciso|ceo|coo|cfo|cmo|ui\/ux|scrum\s+master|product\s+owner|co-?op)\b/i;

const ACADEMIC_OR_ELIGIBILITY_REGEX = /\b(graduate|graduates|undergraduate|undergraduates|postgraduate|postgraduates|student|students|fresher|freshers|passout|passouts|pass-outs?|alumni|alumnus|alumna|candidate|candidates|applicant|applicants|degree|diploma|bachelor|bachelors|master|masters|doctorate|phd|b\.?tech|btech|b\.e\.?|m\.?tech|mtech|m\.e\.?|bca|mca|b\.?sc|bsc|m\.?sc|msc|bba|mba|batch|cohort|eligibility|qualification|qualifications)\b/i;

const ABSTRACT_DISCIPLINE_SUFFIX_REGEX = /\b([a-z]{3,}ing|science|sciences|studies|technology|technologies|development|management|operations|assurance|analytics|learning|intelligence|administration|architecture|infrastructure|security|compliance|governance|transformation|innovation)\s*$/i;

const GENERIC_NON_ROLE_ONLY_REGEX = /^(?:hiring|urgent|immediate|general|various|multiple|other|any|all|team|company|organization|department|careers?|opportunities|openings?|vacanc(?:y|ies)|positions?|roles?|jobs?|direct\s+opportunity|n\/a|na|tbd|none|unknown|not\s+provided)$/i;

/**
 * Matches competency/skill bullet phrases, proficiency statements, and descriptive sentence clauses
 * that describe candidate requirements or prose rather than an occupational job title.
 */
const COMPETENCY_OR_SENTENCE_REGEX = /^(?:(?:strong|good|solid|deep|basic|excellent|prior|proven|hands[\s-]on|practical|sound|working)\s+)?(?:understanding|knowledge|familiarity|proficiency|expertise|experience|ability|grasp|command|mastery|awareness)\s+(?:of|with|in|on|about)\b|\b(?:concepts?|skills?|abilities|fundamentals|principles|thinking|mindset|capabilities|methodologies|best\s+practices)\s*$|\b(?:to\s+(?:join|build|develop|help|work|apply|design|manage|learn|grow|handle|solve)|who\s+(?:can|are|will|want)|we\s+are|is\s+looking|if\s+you|eager\s+to|passionate\s+(?:about|and))\b/i;

/**
 * Detects strings that represent non-role metadata (academic qualifications, candidate eligibility,
 * skill/competency sentences, bare discipline/department phrases lacking an occupational noun, or filler labels).
 */
export const isNonRoleDescriptor = (role: string): boolean => {
  const trimmed = role.trim();
  if (!trimmed || trimmed.length < 2 || /^\d+$/.test(trimmed)) return true;
  if (GENERIC_NON_ROLE_ONLY_REGEX.test(trimmed)) return true;

  const baseWithoutParens = trimmed.replace(/\s*[\(\[][^()\[\]]*[\)\]]\s*/g, ' ').trim();
  const baseTarget = baseWithoutParens || trimmed;
  if (COMPETENCY_OR_SENTENCE_REGEX.test(trimmed) || COMPETENCY_OR_SENTENCE_REGEX.test(baseTarget)) {
    return true;
  }

  const substantiveWords = baseTarget.split(/\s+/).filter(w => w && !/^[&/+–—-]+$/.test(w));
  if (substantiveWords.length > 7) return true;

  // Preserve legitimate roles when paired with an occupational title noun (e.g. "Graduate Software Engineer")
  if (OCCUPATIONAL_HEAD_NOUN_REGEX.test(trimmed)) return false;

  if (ACADEMIC_OR_ELIGIBILITY_REGEX.test(trimmed)) return true;

  if (ABSTRACT_DISCIPLINE_SUFFIX_REGEX.test(baseTarget)) return true;

  return false;
};

export const sanitizeTargetRole = (role: string | undefined | null, fallback: string = ''): string => {
  if (!role) return fallback;
  let trimmed = splitFusedCamelCaseWords(role.trim()).replace(/\s+/g, ' ').trim();
  if (!trimmed || isHRRole(trimmed) || /^(not provided|unknown|no role|none|null|undefined)$/i.test(trimmed)) {
    return fallback;
  }

  // 1. Strip leading noise, bullet characters, numbers, and structural field prefixes (e.g. "Role: ", "Position - ")
  trimmed = trimmed
    .replace(/^[🔹•\*\-\d\.\s📌👉▪️▫️▶️➡️✓✔📍✦✧■□🔘🔸🔺✨⭐►●○◆◇–—\(\)\[\]]+/u, '')
    .trim();

  const leadingLabelRegex = /^(?:(?:the\s+)?(?:target\s+)?(?:job\s+)?(?:role|position|title|designation|profile|opening|vacancy|opportunity)(?:\s*(?:is|for))?|hiring\s+for|looking\s+for|opening\s+for|urgent\s+requirement\s+for|requirement\s+for)\s*[\-–—:|]\s*/i;
  while (leadingLabelRegex.test(trimmed)) {
    trimmed = trimmed.replace(leadingLabelRegex, '').trim();
  }

  trimmed = trimmed.replace(/^(?:Role|Position|Job Role|Job Title|Designation)[\s\-–—:|]+/i, '').trim();

  // 2. Strip trailing recruitment metadata annotations and hiring noise (e.g. entry-level tags, joining timelines, vacancy counts)
  const trailingNoiseRegex = /\s*[\-–—:|]\s*(?:entry\s*level(?:\s*role)?|entry-level(?:\s*role)?|immediate\s*joiner|immediate\s*joining|immediate|freshers?|experienced|0\s*-\s*\d+\s*(?:years?|yrs?)|remote|hybrid|onsite|on-site|in-office|full\s*time(?:\s*role)?|part\s*time(?:\s*role)?|internship|role|position|opening|job|\d+\s*(?:positions?|vacancies|openings?|posts?|seats?|vacant)?)\s*$/i;
  while (trailingNoiseRegex.test(trimmed)) {
    trimmed = trimmed.replace(trailingNoiseRegex, '').trim();
  }

  // Strip trailing bracketed or parenthetical metadata tags
  trimmed = trimmed.replace(/\s*[\(\[](?:remote|hybrid|onsite|on-site|full-time|part-time|immediate|internship|\d+\s*(?:positions?|vacancies|openings?))[\)\]]\s*$/i, '').trim();

  // 3. Normalize internal track specialization delimiters into clean parentheticals (e.g. "Base Title - Specialization" -> "Base Title (Specialization)")
  // Ensures outbound subject lines avoid ambiguous double hyphens
  if (/\s+[\-–—]\s+/.test(trimmed)) {
    const parts = trimmed.split(/\s+[\-–—]\s+/).map(p => p.trim()).filter(Boolean);
    if (parts.length === 2) {
      const [baseRole, track] = parts;
      if (baseRole && track) {
        trimmed = `${baseRole} (${track})`;
      }
    }
  }

  // Clean any remaining outer punctuation
  trimmed = trimmed.replace(/^[^\w\s(]+/, '').replace(/[^\w\s)]+$/, '').trim();

  if (!trimmed || isHRRole(trimmed) || isNonRoleDescriptor(trimmed)) {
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
 * Dynamically canonicalizes any job or template role into a normalized core category key:
 * 1. Strips template suffixes ("template", "pitch", etc.)
 * 2. Strips parentheticals like "(SDE)", "(Contract)", "(Remote)", "(L3)"
 * 3. Strips seniority, levels, numbers and trainee qualifiers ("junior", "intern", "associate", etc.)
 * 4. Normalizes universal interchangeable synonyms (developer/dev/programmer -> engineer, full-stack -> fullstack, sde/swe -> software engineer)
 * 5. Removes all punctuation and collapses whitespace
 * 
 * Fully dynamic: DOES NOT use hardcoded framework or technology-stack dictionaries.
 */
export const normalizeRoleCategory = (role?: string): string => {
  if (!role) return '';
  let str = role.toLowerCase().trim();

  // Strip template-specific suffixes
  str = str.replace(/\b(email\s*(&|and)?\s*resume\s*template|resume\s*template|email\s*template|template|pitch)\b/gi, '');

  // Strip parentheticals like "(SDE)", "(Contract)", "(Remote)", "(L3)"
  str = str.replace(/\s*\([^)]*\)/g, ' ');

  // Strip seniority, levels, numbers, employment noise
  str = str.replace(/\b(junior|jr|jr\.|senior|sr|sr\.|lead|principal|staff|associate|intern|internship|trainee|fresher|entry|level|\d+|i|ii|iii|iv|v|contract|remote|full-time|fulltime|part-time|parttime|apprentice|co-op|coop|graduate)\b/gi, ' ');

  // Standardize punctuation to spaces
  str = str.replace(/[^a-z0-9\s]/g, ' ');
  str = str.replace(/\s+/g, ' ').trim();

  if (!str) return '';

  // Universal synonym mapping without framework hardcoding
  str = str
    .replace(/\b(engineering|developer|programmer|dev|coder)\b/g, 'engineer')
    .replace(/\b(full\s*stack|full-stack)\b/g, 'fullstack')
    .replace(/\b(front\s*end|front-end)\b/g, 'frontend')
    .replace(/\b(back\s*end|back-end)\b/g, 'backend')
    .replace(/\b(software\s*development\s*engineer|sde|swe)\b/g, 'software engineer')
    .replace(/\s+/g, ' ')
    .trim();

  return str.replace(/\s+/g, '');
};

// Backward-compatibility alias
export const normalizeTechRoleCategory = normalizeRoleCategory;

/**
 * @deprecated Legacy regex classifier. Roles are dynamically analyzed and adapted directly by the AI copywriter.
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
    isInternOrTrainee: /\b(intern|internship|trainee|fresher|apprentice|co-op|coop|graduate)\b/i.test(lower),
    isJuniorOrAssociate: /\b(junior|jr|jr\.|associate|entry)\b/i.test(lower),
    isSeniorOrLead: /\b(senior|sr|sr\.|lead|principal|staff|architect|director|head|vp)\b/i.test(lower),
  };
};

/**
 * Normalizes a role title or template category into a canonical literal comparison key.
 * Collapses superficial spacing, ampersands, template labels and developer/engineer synonyms
 * without merging distinct specializations into broad buckets (e.g. "MERN Stack Developer"
 * remains distinct from "Fullstack Engineer").
 */
export const normalizeRoleLiteralKey = (rawRole?: string | null): string => {
  if (!rawRole) return '';
  return rawRole
    .toLowerCase()
    .replace(/\b(email\s*(&|and)?\s*resume\s*template|resume\s*template|email\s*template|template|pitch)\b/gi, '')
    .replace(/\s*\([^)]*\)/g, ' ') // Strip parenthetical annotations like "(SDE)", "(Contract)"
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(engineering|developer|programmer|dev)\b/g, 'engineer') // developer == engineer
    .replace(/\b(full\s*stack|full-stack)\b/g, 'fullstack')
    .replace(/\s+/g, ' ')
    .trim();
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

  const cNorm = normalizeRoleLiteralKey(contactRole);
  const tNorm = normalizeRoleLiteralKey(targetRoleOrName);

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
  const stopWords = new Set([
    'and', 'or', 'for', 'the', 'of', 'in', 'at', 'with', 'to', 'a', 'an', 'is', 'as',
    'on', 'by', 'if', 'so', 'no', 'we', 'my', 'he', 'it', 'do', 'up'
  ]);
  const genericWords = new Set(['engineer', 'developer', 'manager', 'specialist', 'analyst', 'consultant', 'development', 'intern', 'trainee', 'associate']);

  // Extract tokens preserving critical 2-letter technical acronyms (ui, ux, ai, ml, qa, go, ts, js, db)
  const cTokens = contactRole
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2 && !stopWords.has(w));

  const tTokens = targetRoleOrName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2 && !stopWords.has(w));

  for (const ct of cTokens) {
    if (tTokens.includes(ct)) {
      if (!genericWords.has(ct)) {
        score += 25; // Specialized token matched
      } else {
        score += 5;  // Generic role word matched
      }
    } else {
      // Compound containment: e.g. "fullstack" containing "stack", "frontend" containing "front"
      for (const tt of tTokens) {
        if (ct.length > 2 && tt.length > 2 && (ct.includes(tt) || tt.includes(ct))) {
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

/**
 * Detects and extracts candidate job titles or vacancies from multi-role job announcements.
 *
 * Job posts across different channels (LinkedIn posts, job board listings, emails, Slack/WhatsApp broadcasts)
 * employ diverse formatting styles to list openings:
 * - Varied bullet characters: emojis (🔹, •, *, ▪️, ▫️, 👉, ▶️, ➡️, 📍, ✦, ✧, ■, □, 🔘, 🔸, 🔺, ✨, ⭐, ►, ●, ○, ◆, ◇)
 * - Numbered or lettered lists: "1.", "2)", "[1]", "(a)", "a."
 * - Inline lists where multiple openings appear on a single line without standard line breaks
 * - Trailing vacancy metadata: counts ("– 3 Positions", "- 2 vacancies", ": 4 posts", "[3 seats]"),
 *   or employment terms ("(Full-time)", "(Remote)", "(Hybrid)", "[Contract]", "(Immediate)")
 *
 * This function standardizes delimiters into discrete line items, extracts candidate role titles,
 * strips trailing vacancy annotations, filters out section headers and recruiter/HR titles,
 * and returns a deduplicated list of candidate roles.
 */
export const extractRolesFromContext = (context?: string | null): string[] => {
  if (!context || !context.trim()) return [];

  const roles: string[] = [];
  const addUniqueRole = (rawCandidate?: string | null) => {
    if (!rawCandidate) return;
    const candidate = sanitizeTargetRole(rawCandidate);
    if (
      candidate.length < 2 ||
      candidate.length > 70 ||
      !OCCUPATIONAL_HEAD_NOUN_REGEX.test(candidate) ||
      isHRRole(candidate)
    ) {
      return;
    }
    const existingIdx = roles.findIndex(r => r.toLowerCase() === candidate.toLowerCase());
    if (existingIdx === -1) {
      roles.push(candidate);
    } else if (roles[existingIdx] === roles[existingIdx].toUpperCase() && candidate !== candidate.toUpperCase()) {
      // Prefer properly cased titles over ALL-CAPS headlines
      roles[existingIdx] = candidate;
    }
  };

  // Priority 1: Explicit labeled role fields (e.g. "🔹 Position: Software Engineer", "Role: Product Designer")
  const explicitFieldRegex = /(?:^|\n)\s*(?:[🔹•\*\d\.\s📌👉▪️▫️▶️➡️✓✔📍✦✧■□🔘🔸🔺✨⭐►●○◆◇–—\(\)\[\]]+\s*)?(?:target\s*)?(?:position|role|job\s*title|designation|opening|vacancy)\s*[:\-–—|]\s*([^\n]+)/gi;
  let fieldMatch: RegExpExecArray | null;
  while ((fieldMatch = explicitFieldRegex.exec(context)) !== null) {
    addUniqueRole(fieldMatch[1]);
  }

  // Priority 2: Headline hiring declarations (e.g. "WE'RE HIRING | SOFTWARE ENGINEER", "HIRING | BACKEND DEVELOPER")
  const headlineRoleRegex = /(?:^|\n)\s*[^\n]*?\b(?:we(?:'re|\s+are)\s+hiring|hiring(?:\s+for)?|looking\s+for)\s*[:\-–—|]\s*([^\n]+)/gi;
  let headlineMatch: RegExpExecArray | null;
  while ((headlineMatch = headlineRoleRegex.exec(context)) !== null) {
    addUniqueRole(headlineMatch[1]);
  }

  // Priority 3: Natural prose hiring declarations (e.g. "We're looking for a talented Product Designer to help...")
  const normalizedQuotes = context.replace(/[’‘]/g, "'");
  const proseRoleRegex = /(?:^|[\n.!?])\s*[^\n.!?]{0,60}?\b(?:we(?:'re|\s+are)\s+(?:looking\s+for|seeking|hiring)|looking\s+for|hiring|seeking|need)\s+(?:a|an)\s+(?:(?:talented|passionate|skilled|experienced|creative|dedicated|strong|driven|ambitious|motivated|versatile)\s+)?([A-Za-z0-9][A-Za-z0-9\s/&+\-]{1,55}?)(?=\s+(?:to\s+\w+|who\s+\w+|for\s+(?:our|a|the|an)|with\s+(?:a|an|\d+|quick|strong|good)|across\s+|in\s+|at\s+|based\s+)|[.,;\n—]|$)/gi;
  let proseMatch: RegExpExecArray | null;
  while ((proseMatch = proseRoleRegex.exec(normalizedQuotes)) !== null) {
    addUniqueRole(proseMatch[1]);
  }

  // Normalize delimiters (emojis, unicode bullet symbols, numbered markers)
  // so each potential opening starts on its own line even if pasted inline
  const normalized = context.replace(
    /([🔹•\*▪️▫️👉▶️➡️✓✔📍✦✧■□🔘🔸🔺✨⭐►●○◆◇–—]|\b\d+[\.\)]\s+)/gu,
    '\n$1'
  );

  const lines = normalized.split('\n');

  // Non-vacancy sections whose bullet items describe skills, requirements, or eligibility rather than open roles
  const nonRoleSectionHeader = /^(?:required\s+(?:technical\s+)?skills?|technical\s+skills?|skills?\s+required|requirements?|qualifications?|who\s+can\s+apply|eligibility|responsibilities|what\s+you(?:'ll|\s+will)\s+do|benefits?|perks?|how\s+to\s+apply|interested\s+candidates|share\s+your\s+resume|about\s+(?:us|the\s+company))\b/i;
  const roleSectionHeader = /^(?:open\s*positions?|vacancies|job\s*openings?|we\s*are\s*hiring|hiring\s*for|current\s*openings?|opportunities)\b/i;
  const sectionHeaderPattern = new RegExp(`(?:${nonRoleSectionHeader.source})|(?:${roleSectionHeader.source})|^(?:why\\s+join|locations?)\\b`, 'i');

  let insideNonRoleSection = false;
  for (const line of lines) {
    const trimmed = line.replace(/^[🔹•\*\-\d\.\s📌👉▪️▫️▶️➡️✓✔📍✦✧■□🔘🔸🔺✨⭐►●○◆◇–—]+/u, '').trim();
    if (!trimmed || trimmed.length > 120) continue;

    // Strip decorative leading icons/emojis to inspect section headers accurately
    const headerCandidate = trimmed.replace(/^[^\w]+/, '').trim();
    if (nonRoleSectionHeader.test(headerCandidate)) {
      insideNonRoleSection = true;
      continue;
    }
    if (roleSectionHeader.test(headerCandidate)) {
      insideNonRoleSection = false;
      continue;
    }
    if (insideNonRoleSection) continue;

    // Parse lines matching: [optional bullet/number/emoji prefix] [Role Title] [optional vacancy count / bracketed tags]
    const match = trimmed.match(
      /^([A-Za-z0-9\s/&+\-]+?)(?:\s*(?:[–—\-:|]\s*\d+\s*(?:positions?|vacancies|openings?|posts?|seats?|vacant)?|[\(\[][^()\[\]]{1,40}[\)\]]|[–—\-:|]\s*\d+|[–—\-:|]))*$/i
    );

    if (match && match[1]) {
      const candidate = match[1].trim();
      if (!sectionHeaderPattern.test(candidate)) {
        addUniqueRole(candidate);
      }
    }
  }

  return roles;
};

// Domain classification map for profile-driven candidate matching
const PROFESSIONAL_DOMAINS = {
  engineering: /\b(software|sde|swe|developer|engineer|fullstack|frontend|backend|web|mobile|devops|sre|cloud|react|node|python|java|golang|typescript|javascript|cpp|rust|architect|programmer)\b/i,
  design: /\b(design|designer|ui|ux|ui\/ux|product design|visual|interaction|figma|graphic)\b/i,
  qa: /\b(qa|quality assurance|sdet|test|tester|testing|automation testing)\b/i,
  data: /\b(data|analyst|analytics|science|scientist|machine learning|ai|ml|nlp|bi|database)\b/i,
  product: /\b(product manager|project manager|program manager|scrum|agile|coordinator)\b/i,
  marketing: /\b(marketing|seo|growth|content|social media|copywriter|brand|campaign)\b/i,
  business: /\b(business development|bde|sales|account executive|revenue|telecaller|commercial)\b/i
};

const detectRoleDomains = (text: string): string[] => {
  const matched: string[] = [];
  for (const [domain, regex] of Object.entries(PROFESSIONAL_DOMAINS)) {
    if (regex.test(text)) matched.push(domain);
  }
  return matched;
};

/**
 * Classifies a sanitized occupational job role into a canonical career track category
 * for analytics and Settings template quick selection. Returns null for non-role descriptors
 * or strings that fail occupational role validation.
 */
export const classifyRoleCategory = (rawRole?: string | null): string | null => {
  const clean = sanitizeTargetRole(rawRole);
  if (!clean) return null;

  const rLower = clean.toLowerCase();

  if (/\b(full[\s-]?stack|mern|mean|lamp)\b/i.test(rLower)) {
    return 'Fullstack Engineer';
  }
  if (/\b(ai|ml|genai|agentic|llm|nlp|computer\s+vision|machine\s+learning|deep\s+learning|data\s+scien\w*|data\s+engineer\w*|data\s+analy\w*)\b/i.test(rLower) || rLower.includes('ai-ml') || rLower.includes('ai/ml')) {
    return 'AI & Data Engineer';
  }
  if (/\b(qa|quality\s+assurance|sdet|test(?:er|ing)?|automation\s+test\w*)\b/i.test(rLower)) {
    return 'QA & Test Engineer';
  }
  if (/\b(devops|devsecops|mlops|sre|site\s+reliability|cloud|aws|gcp|azure|kubernetes|docker|infrastructure|platform)\b/i.test(rLower)) {
    return 'DevOps & Cloud Engineer';
  }
  if (/\b(mobile|ios|android|flutter|react\s+native|swift|kotlin)\b/i.test(rLower)) {
    return 'Mobile Developer';
  }
  if (/\b(front[\s-]?end|react(?:js)?|next\.?js|vue(?:js)?|angular|web\s+developer|typescript|javascript)\b/i.test(rLower)) {
    return 'Frontend Developer';
  }
  if (/\b(ui[\s\/-]?ux|ux|ui|web(?:site)?\s+designer|product\s+designer|graphic\s+designer|visual\s+designer|interaction\s+designer|figma|designer)\b/i.test(rLower)) {
    return 'Design & UI/UX';
  }
  if (/\b(back[\s-]?end|microservices?|node(?:\.?js)?|express|java|golang|go\s+developer|python\s+developer|django|flask|fastapi|rails|ruby|spring|php|laravel)\b/i.test(rLower) || /(?:^|\s)(?:\.net\b|c#(?=\s|$))/i.test(rLower)) {
    return 'Backend Engineer';
  }
  if (/\b(cyber\s*security|infosec|security|appsec|pentest\w*)\b/i.test(rLower)) {
    return 'Security Engineer';
  }
  if (/\b(product\s+(?:manager|owner|lead)|project\s+manager|program\s+manager|technical\s+program|scrum\s+master|business\s+analyst)\b/i.test(rLower)) {
    return 'Product & Management';
  }
  if (/\b(sde\d*|swe\d*|mts|software|engineer|developer|programmer|coder|technical\s+staff|intern|internship|trainee|apprentice|associate|fellow|co-?op)\b/i.test(rLower)) {
    return 'Software Engineer (SDE)';
  }
  if (PROFESSIONAL_DOMAINS.marketing.test(rLower)) {
    return 'Marketing & Content';
  }
  if (PROFESSIONAL_DOMAINS.business.test(rLower)) {
    return 'Business & Operations';
  }

  // Dynamically preserve any new valid occupational role outside core buckets (stripping seniority modifiers)
  if (OCCUPATIONAL_HEAD_NOUN_REGEX.test(clean)) {
    const cleanedCustom = cleanSeniorityPrefixes(clean);
    if (cleanedCustom && cleanedCustom.split(/\s+/).length <= 4) {
      return cleanedCustom;
    }
  }

  return null;
};

/**
 * Evaluates candidate roles detected from a multi-vacancy job posting against the candidate's
 * complete profile (targetRole, bio text, and saved resume templates) to determine the single
 * most appropriate role for outreach.
 *
 * Rather than relying on hardcoded keyword lists or assuming a fixed candidate discipline, this
 * function dynamically computes a multi-dimensional affinity score:
 *
 * 1. Semantic Title & Token Overlap:
 *    Calculates base similarity via calculateRoleMatchScore against the candidate's targetRole
 *    and saved resume template tracks.
 *
 * 2. Dynamic Bio Skill & Technology Alignment:
 *    Extracts meaningful skill tokens from the candidate's self-written bio (e.g. languages,
 *    frameworks, design tools, or methodologies) and rewards vacancies whose titles directly
 *    align with those competencies.
 *
 * 3. Profile-Driven Domain Synergy:
 *    Infers the candidate's primary discipline (Engineering, Design, Data/AI, Product, Marketing,
 *    or Business) directly from their profile target role, templates, and bio. It rewards openings
 *    in the same or technically adjacent disciplines while penalizing cross-domain mismatches.
 *
 * 4. Experience & Seniority Level Synergy:
 *    Rewards openings whose seniority track (intern, trainee, junior, mid, senior, lead) matches
 *    the candidate's target career level, avoiding pitching early-career candidates for executive
 *    roles or vice versa.
 */
export const resolveOptimalTargetRole = ({
  currentRole,
  rawContext,
  profileTargetRole,
  profileBio,
  resumeTemplates
}: {
  currentRole?: string | null;
  rawContext?: string | null;
  profileTargetRole?: string | null;
  profileBio?: string | null;
  resumeTemplates?: any[];
}): string => {
  const cleanCurrent = sanitizeTargetRole(currentRole);
  if (!rawContext || !rawContext.trim()) return cleanCurrent;

  const detectedRoles = extractRolesFromContext(rawContext);
  if (detectedRoles.length === 0) {
    return cleanCurrent;
  }
  if (detectedRoles.length === 1) {
    const onlyRole = sanitizeTargetRole(detectedRoles[0]);
    if (!cleanCurrent) return onlyRole;
    if (
      onlyRole &&
      profileTargetRole &&
      cleanRoleUniversal(cleanCurrent) === cleanRoleUniversal(profileTargetRole) &&
      cleanRoleUniversal(onlyRole) !== cleanRoleUniversal(profileTargetRole)
    ) {
      return onlyRole;
    }
    return cleanCurrent || onlyRole;
  }

  // Derive candidate profile context
  const targetRole = profileTargetRole || 'Software Engineer';
  const candidateBio = profileBio || '';
  const candidateTracks = (resumeTemplates || []).map((t: any) => t.roleCategory || t.name).filter(Boolean);

  // Inferred candidate domains
  const fullCandidateContext = `${targetRole} ${candidateTracks.join(' ')} ${candidateBio}`.toLowerCase();
  const candidateDomains = detectRoleDomains(fullCandidateContext);
  const isCandidateInternOrTrainee = /\b(intern|internship|trainee|fresher|apprentice|associate)\b/i.test(targetRole) || /\b(student|graduate|fresher|intern)\b/i.test(candidateBio);

  // Extract candidate bio keywords (including 2-letter tech tokens like ui, ux, ai, ml, qa, db, go, ts, js)
  const bioStopWords = new Set([
    'and', 'or', 'for', 'the', 'of', 'in', 'at', 'with', 'to', 'a', 'an', 'is', 'as',
    'on', 'by', 'if', 'so', 'no', 'we', 'my', 'he', 'it', 'do', 'up', 'have', 'from',
    'that', 'this', 'also', 'into', 'been', 'while', 'each', 'both', 'some', 'more', 'most'
  ]);
  const candidateBioKeywords = new Set(
    candidateBio.toLowerCase()
      .replace(/[^a-z0-9]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 2 && !bioStopWords.has(w))
  );

  let bestRole = cleanCurrent || detectedRoles[0];
  let highestScore = -999;

  for (const role of detectedRoles) {
    let score = calculateRoleMatchScore(role, targetRole);

    // Template categories match check
    for (const cat of candidateTracks) {
      const catScore = calculateRoleMatchScore(role, cat);
      if (catScore > score) {
        score = catScore;
      }
    }

    const lowerRole = role.toLowerCase();
    const roleTokens = lowerRole
      .replace(/[^a-z0-9]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 2 && !bioStopWords.has(w));

    // Dynamic bio keyword alignment bonus
    for (const token of roleTokens) {
      if (candidateBioKeywords.has(token)) {
        score += 15;
      }
    }

    // Dynamic domain synergy and distance calculation
    const roleDomains = detectRoleDomains(lowerRole);
    const hasSharedDomain = candidateDomains.some(cd => roleDomains.includes(cd));

    if (hasSharedDomain) {
      score += 35; // Direct domain alignment
    } else {
      // Evaluate recognized technical and adjacent domain synergies
      const isCandidateTech = candidateDomains.includes('engineering') || candidateDomains.includes('data');
      const isRoleDesign = roleDomains.includes('design');
      const isRoleQA = roleDomains.includes('qa');
      const isCandidateDesign = candidateDomains.includes('design');
      const isRoleTech = roleDomains.includes('engineering');

      if ((isCandidateTech && isRoleDesign) || (isCandidateDesign && isRoleTech)) {
        // Engineering candidate evaluating Design role (or vice versa): strong synergy for frontend/UI/visual skills
        if (candidateBioKeywords.has('frontend') || candidateBioKeywords.has('ui') || candidateBioKeywords.has('ux') || candidateBioKeywords.has('react') || candidateBioKeywords.has('css')) {
          score += 30;
        } else {
          score += 15;
        }
      } else if (isCandidateTech && isRoleQA) {
        score += 15; // Engineering adjacent to QA
      } else if (roleDomains.some(rd => ['marketing', 'business'].includes(rd)) && isCandidateTech) {
        score -= 40; // Cross-domain mismatch penalty
      } else if (roleDomains.some(rd => ['engineering', 'qa'].includes(rd)) && candidateDomains.some(cd => ['marketing', 'business'].includes(cd))) {
        score -= 40; // Cross-domain mismatch penalty
      }
    }

    // Seniority & trainee level synergy
    const isRoleIntern = /\b(intern|internship|trainee|apprentice|fresher)\b/i.test(lowerRole);
    if (isCandidateInternOrTrainee && isRoleIntern) {
      score += 10;
    }

    if (score > highestScore) {
      highestScore = score;
      bestRole = role;
    }
  }

  return sanitizeTargetRole(bestRole) || cleanCurrent;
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
    'your company', 'company', 'not provided', 'unknown', 'unknown company', 'n/a', 'none',
    'null', 'undefined', 'hiring team', 'recruiter', 'hr', 'talent acquisition',
    'no company', 'direct opportunity'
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

  return currentCompany?.trim() || '';
};

/**
 * Removes duplicate body repetitions if the template or AI generated the email body twice.
 */
export const deduplicateEmailBody = (text?: string): string => {
  if (!text) return '';
  let trimmed = text.trim();

  // 1. Remove duplicate or consecutive salutations at the start of the email (e.g. "Hi Hiring Team,\n\nHi Hiring Team,")
  trimmed = trimmed.replace(
    /^((?:Hi|Dear|Hello|Hey)\s+[^\n,]+,?\s*[\r\n]+)+(?=(Hi|Dear|Hello|Hey)\s+[^\n,]+,?)/i,
    ''
  );

  // 2. Check for repeated greeting blocks anywhere in the body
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

  // 3. Check if string is duplicated exactly in halves
  const mid = Math.floor(trimmed.length / 2);
  const part1 = trimmed.slice(0, mid).trim();
  const part2 = trimmed.slice(mid).trim();
  if (part1 && part1 === part2) {
    return part1;
  }

  // 4. Check for duplicated signature block: "Best regards, \n Name \n ... Best regards, \n Name"
  const signoffRegex = /(?:^|\n\n)(Best regards,|Sincerely,|Thanks,|Warm regards,|Regards,)/gi;
  const signoffMatches = [...trimmed.matchAll(signoffRegex)];
  if (signoffMatches.length >= 2) {
    const firstSignoffIdx = signoffMatches[0].index!;
    const secondSignoffIdx = signoffMatches[1].index!;
    const firstBlock = trimmed.slice(firstSignoffIdx, secondSignoffIdx).trim();
    const secondBlock = trimmed.slice(secondSignoffIdx).trim();

    const firstHasLinks = /https?:\/\//i.test(firstBlock);
    const secondHasLinks = /https?:\/\//i.test(secondBlock);

    if (firstHasLinks) {
      // First block already had candidate links. Strip any trailing resume line or extra text appended after the links
      const resumeLineMatch = firstBlock.match(/(\n\n)?(?:Please find my resume|Attached is my resume|My resume is attached)[^\n]*/i);
      let cleanFirstBlock = firstBlock;
      if (resumeLineMatch) {
        cleanFirstBlock = firstBlock.replace(resumeLineMatch[0], '').trim();
      }
      trimmed = trimmed.slice(0, firstSignoffIdx).trim() + '\n\n' + cleanFirstBlock;
    } else if (secondHasLinks) {
      // Second block has links while first did not, so preserve second block and remove first premature signoff
      trimmed = trimmed.slice(0, firstSignoffIdx).trim() + '\n\n' + secondBlock;
    } else {
      // Neither has links, keep only first block
      trimmed = trimmed.slice(0, secondSignoffIdx).trim();
    }
  }

  // 5. Clean immediate consecutive repeated words or phrases (e.g. "SFCC SFCC SFCC SFCC Frontend Developer Developer Developer Developer" -> "SFCC Frontend Developer")
  trimmed = trimmed.replace(/\b([a-zA-Z0-9_\-\.]+)(?:\s+\1\b)+/gi, '$1');
  trimmed = trimmed.replace(/\b([a-zA-Z0-9_\-\.]+\s+[a-zA-Z0-9_\-\.]+)(?:\s+\1\b)+/gi, '$1');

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
    .normalize('NFKD')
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
  const cleanRole = sanitizeTargetRole(targetRole) || sanitizeTargetRole(profileTargetRole) || '';
  const nameStr = candidateName ? candidateName.trim() : '';
  const validCompany = company && company !== 'your company' && company !== 'Direct Opportunity' && !isGenericCompany(company) ? company.trim() : '';

  const defaultSub = stripPreConjunctionCommas(
    cleanRole
      ? (validCompany
          ? (nameStr ? `${cleanRole} at ${validCompany} - ${nameStr}` : `${cleanRole} at ${validCompany}`)
          : (nameStr ? `${cleanRole} - ${nameStr}` : cleanRole))
      : (validCompany
          ? (nameStr ? `Opportunity at ${validCompany} - ${nameStr}` : `Opportunity at ${validCompany}`)
          : (nameStr ? `Application - ${nameStr}` : 'Application'))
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

  // 1. Strip leading field prefixes e.g. "Role - ", "Role: ", "Position - ", "Job Title: "
  sub = sub.replace(/^(?:(?:the\s+)?(?:target\s+)?(?:job\s+)?(?:role|position|title|designation|profile|opening|vacancy|opportunity)(?:\s*(?:is|for))?|hiring\s+for|looking\s+for|opening\s+for|urgent\s+requirement\s+for|requirement\s+for)\s*[\-–—:|]\s*/i, '').trim();
  sub = sub.replace(/^(?:Role|Position|Job Role|Job Title|Designation)[\s\-–—:|]+/i, '').trim();

  // 2. Strip trailing role noise before "at [Company]" or before " - [Name]" (e.g. "- Entry Level Role at [Company]")
  sub = sub.replace(/\s*[\-–—]\s*(?:entry\s*level(?:\s*role)?|entry-level(?:\s*role)?|immediate\s*joiner|immediate|freshers?|experienced|0\s*-\s*\d+\s*(?:years?|yrs?)|remote|hybrid|onsite|on-site|full\s*time|part\s*time|internship)\s*(?=\s+at\b|\s+-\s+|$)/i, '');

  // 3. If candidate's profileTargetRole (e.g. "Full Stack & AI Engineer") is in subject and differs from cleanRole, replace it
  if (profileTargetRole && profileTargetRole.trim() && profileTargetRole.trim().toLowerCase() !== cleanRole.toLowerCase()) {
    const escapedProfile = profileTargetRole.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    sub = sub.replace(new RegExp(`(^|[^a-zA-Z0-9])${escapedProfile}(?![a-zA-Z0-9])`, 'gi'), `$1${cleanRole}`);
  }

  // 4. Clean parenthetical job annotation tags like "(SDE)", "(Remote)"
  sub = sub.replace(/\s*\((?:sde|swe|remote|hybrid|onsite|contract|full-time|part-time|\d+\s*positions?)\)/gi, ' ').replace(/\s+/g, ' ').trim();

  // 5. Normalize compound role tracks formatted with raw hyphens before company suffix into clean parentheticals:
  // e.g. "Base Title - Specialization at Company" -> "Base Title (Specialization) at Company"
  // Ensures clean subject line hierarchy with a single hyphen delimiter before candidate name
  sub = sub.replace(
    /^([^–—\-]+?)\s+[\-–—]\s+([^–—\-]+?)\s+(at\s+.+)$/i,
    '$1 ($2) $3'
  );

  const subLower = sub.toLowerCase();
  const roleLower = cleanRole.toLowerCase();

  // 6. If the subject line still does not contain the clean target role title, use defaultSub
  if (!subLower.includes(roleLower) && !subLower.includes(roleLower.replace(/\s*\([^)]*\)/g, '').trim())) {
    return defaultSub;
  }

  // 7. Ensure candidate name is present at the end
  if (nameStr && !subLower.includes(nameStr.toLowerCase())) {
    sub = `${sub} - ${nameStr}`;
  }

  // 8. Clean up any accidental double hyphens or spacing
  sub = sub.replace(/\s*-\s*-\s*/g, ' - ').replace(/\s+/g, ' ').trim();

  return stripPreConjunctionCommas(sub);
};

/**
 * Standard email pattern matching user@domain.tld formats.
 */
export const EMAIL_EXTRACTION_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

/**
 * Normalizes text for reliable email and keyword extraction:
 * 1. Converts German and Latin ligatures (ae, oe, ss) to ASCII equivalents.
 * 2. Applies Unicode NFKD decomposition to convert stylized mathematical alphanumeric
 *    fonts (bold, sans-serif bold, italic, script, monospace, double-struck),
 *    circled letters, and fullwidth ASCII into standard ASCII letters (e.g. 𝗿𝗲𝘀𝘂𝗺𝗲@𝗴𝗮𝗺𝗺𝗮𝗲𝗱𝗴𝗲.𝗶𝗼 -> resume@gammaedge.io).
 * 3. Strips combining diacritic marks (accents).
 * 4. Normalizes fullwidth and stylistic symbols (e.g. ＠ -> @ and ． -> .).
 * 5. De-obfuscates bracketed patterns like [at], (at), [dot], (dot).
 * 6. Cleans up spaced email fragments like "info @ domain . com".
 */
export const normalizeTextForEmailExtraction = (raw?: string | null): string => {
  if (!raw) return '';
  let text = raw
    .replace(/[\u00E6\u00C6]/g, m => m === '\u00C6' ? 'Ae' : 'ae')
    .replace(/[\u0153\u0152]/g, m => m === '\u0152' ? 'Oe' : 'oe')
    .replace(/\u00DF/g, 'ss');

  // NFKD compatibility decomposition
  text = text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');

  // Fullwidth @ (U+FF20), small @ (U+FE6B), fullwidth . (U+FF0E), small . (U+FE52)
  text = text.replace(/[\uFF20\uFE6B]/g, '@').replace(/[\uFF0E\uFE52]/g, '.');

  // De-obfuscate bracketed [at], (at), <at> and [dot], (dot), <dot> patterns
  const knownTLDs = '(?:com|in|io|co|ai|org|net|dev|tech|app|edu|gov|biz|info|me|agency|cloud|global|site|online|xyz)';
  const regexBracketed = new RegExp('\\b([a-zA-Z0-9._%+-]+)\\s*(?:\\[at\\]|\\(at\\)|<at>)\\s*([a-zA-Z0-9-]+)\\s*(?:\\[dot\\]|\\(dot\\)|<dot>|\\.)\\s*(' + knownTLDs + ')\\b', 'gi');
  text = text.replace(regexBracketed, '$1@$2.$3');

  // Clean up spaced emails like "contact @ domain . com" without breaking natural English sentences
  const regexSpaced = new RegExp('\\b([a-zA-Z0-9._%+-]+)\\s+@\\s+([a-zA-Z0-9-]+)\\s*\\.\\s*(' + knownTLDs + ')\\b', 'gi');
  text = text.replace(regexSpaced, '$1@$2.$3');

  return text;
};

/**
 * Extracts and deduplicates all valid email addresses from any raw input text,
 * handling stylized Unicode fonts, obfuscations, and fullwidth characters.
 * Preserves original casing of the first occurrence while deduplicating case-insensitively.
 */
export const extractEmailsFromText = (raw?: string | null): string[] => {
  if (!raw || !raw.trim()) return [];
  const normalized = normalizeTextForEmailExtraction(raw);
  const matches = normalized.match(EMAIL_EXTRACTION_REGEX) || [];
  const uniqueMap = new Map<string, string>();
  for (const m of matches) {
    const trimmed = m.trim();
    const lower = trimmed.toLowerCase();
    if (!uniqueMap.has(lower)) {
      uniqueMap.set(lower, trimmed);
    }
  }
  return Array.from(uniqueMap.values());
};

export interface EmailContextItem {
  email: string;
  rawContext: string;
  clusterId: number;
  name?: string;
  company?: string;
  role?: string;
}

/**
 * Intelligently partitions raw text among extracted email occurrences.
 * When multiple emails belong to the same job posting (e.g. same corporate domain,
 * adjacent placement, or single-post text), they are clustered together so that
 * ALL emails in the posting receive the complete job description, role requirements,
 * and company information rather than being truncated or split at the first email address.
 */
export const partitionEmailContexts = (
  cleanInputText: string,
  emails: string[]
): EmailContextItem[] => {
  if (!cleanInputText || !cleanInputText.trim() || !emails || emails.length === 0) {
    return [];
  }

  const trimmedText = cleanInputText.trim();
  const lowerText = cleanInputText.toLowerCase();

  // Map unique emails to their first index in the text to sort them by appearance
  const emailOccurrences = emails
    .map(e => ({ email: e, index: lowerText.indexOf(e.toLowerCase()) }))
    .filter(occ => occ.index !== -1)
    .sort((a, b) => a.index - b.index);

  if (emailOccurrences.length <= 1) {
    return emailOccurrences.map(occ => ({
      email: occ.email,
      rawContext: trimmedText,
      clusterId: 0,
      name: '',
      company: '',
      role: ''
    }));
  }

  // Detect if the entire text is a single posting (under 5000 characters without multi-job headers)
  const multiJobHeaderRegex = /(?:^|\n)\s*(?:[-=_*~]{3,}|job\s*#?\s*\d+|opening\s*#?\s*\d+|post\s*#?\s*\d+|vacancy\s*#?\s*\d+)/i;
  const isOverallSinglePosting = trimmedText.length <= 5000 && !multiJobHeaderRegex.test(trimmedText);

  // Group emails into clusters
  const clusters: Array<{ clusterId: number; occurrences: typeof emailOccurrences; start: number; end: number }> = [];
  let currentClusterOccurrences: typeof emailOccurrences = [emailOccurrences[0]];
  let clusterIdCounter = 0;

  for (let i = 1; i < emailOccurrences.length; i++) {
    const prev = emailOccurrences[i - 1];
    const curr = emailOccurrences[i];

    const prevDomain = prev.email.split('@')[1]?.toLowerCase().trim() || '';
    const currDomain = curr.email.split('@')[1]?.toLowerCase().trim() || '';
    const basePrevDomain = prevDomain.split('.')[0] || '';
    const baseCurrDomain = currDomain.split('.')[0] || '';

    const isSameCorporateDomain = Boolean(
      prevDomain &&
      currDomain &&
      prevDomain === currDomain &&
      !GENERIC_EMAIL_DOMAINS.has(basePrevDomain)
    );

    const prevEnd = prev.index + prev.email.length;
    const gap = cleanInputText.substring(prevEnd, curr.index);
    const gapLength = curr.index - prevEnd;
    const hasSectionDivider = multiJobHeaderRegex.test(gap);

    // Two emails belong to the SAME posting if:
    // 1. Overall text is a single posting and no section divider exists between them, OR
    // 2. They share the same corporate domain, OR
    // 3. The gap between them is short (< 800 chars) and contains no section divider
    const isSamePosting = isOverallSinglePosting
      ? !hasSectionDivider
      : isSameCorporateDomain || (gapLength < 800 && !hasSectionDivider);

    if (isSamePosting) {
      currentClusterOccurrences.push(curr);
    } else {
      clusters.push({
        clusterId: clusterIdCounter++,
        occurrences: currentClusterOccurrences,
        start: 0,
        end: 0
      });
      currentClusterOccurrences = [curr];
    }
  }

  clusters.push({
    clusterId: clusterIdCounter++,
    occurrences: currentClusterOccurrences,
    start: 0,
    end: 0
  });

  // Calculate start and end offsets for each cluster
  for (let c = 0; c < clusters.length; c++) {
    const cluster = clusters[c];
    const firstOcc = cluster.occurrences[0];
    const lastOcc = cluster.occurrences[cluster.occurrences.length - 1];

    if (clusters.length === 1 || isOverallSinglePosting) {
      cluster.start = 0;
      cluster.end = cleanInputText.length;
    } else {
      // Bounded start: up to 4000 characters before the first email of the cluster,
      // bounded by the end of the previous cluster's last email.
      const prevCluster = c > 0 ? clusters[c - 1] : null;
      const prevBoundary = prevCluster
        ? prevCluster.occurrences[prevCluster.occurrences.length - 1].index + prevCluster.occurrences[prevCluster.occurrences.length - 1].email.length
        : 0;
      cluster.start = Math.max(prevBoundary, firstOcc.index - 4000);

      // Bounded end: up to 2000 characters after the last email of the cluster,
      // bounded by the start of the next cluster's first email.
      const nextCluster = c < clusters.length - 1 ? clusters[c + 1] : null;
      const nextBoundary = nextCluster ? nextCluster.occurrences[0].index : cleanInputText.length;
      cluster.end = Math.min(nextBoundary, lastOcc.index + lastOcc.email.length + 2000);
    }
  }

  // Build the final items array
  const result: EmailContextItem[] = [];
  for (const cluster of clusters) {
    let rawContext = cleanInputText.substring(cluster.start, cluster.end).trim();
    if (!rawContext) rawContext = trimmedText;

    for (const occ of cluster.occurrences) {
      result.push({
        email: occ.email,
        rawContext,
        clusterId: cluster.clusterId,
        name: '',
        company: '',
        role: ''
      });
    }
  }

  return result;
};

/**
 * Harmonizes company names, target roles, and context across leads that belong
 * to the exact same job posting cluster. Ensures that sibling leads in a post
 * receive the identical, canonical company name (e.g. "Codiastic Soft Pvt. Ltd.")
 * and the vacancy target role (e.g. "MERN Stack Developer Intern") rather than
 * having one lead fall back to the user's default candidate target role.
 */
export const harmonizeClusterExtractedData = <T extends {
  email: string;
  company?: string;
  role?: string;
  clusterId?: number;
  rawContext?: string;
}>(items: T[], candidateTargetRole?: string): T[] => {
  if (!items || items.length <= 1) return items;

  // Group by clusterId (or fallback to shared non-generic domain / rawContext)
  const clusterGroups = new Map<string, T[]>();

  for (const item of items) {
    let key = item.clusterId !== undefined ? `cluster-${item.clusterId}` : '';
    if (!key) {
      const domain = item.email.split('@')[1]?.toLowerCase().trim() || '';
      const baseDomain = domain.split('.')[0] || '';
      if (domain && !GENERIC_EMAIL_DOMAINS.has(baseDomain)) {
        key = `domain-${domain}`;
      } else {
        key = `context-${(item.rawContext || '').substring(0, 100)}`;
      }
    }

    const group = clusterGroups.get(key) || [];
    group.push(item);
    clusterGroups.set(key, group);
  }

  const profileRoleLower = (candidateTargetRole || '').trim().toLowerCase();

  for (const group of clusterGroups.values()) {
    if (group.length <= 1) continue;

    // 1. Harmonize Company: find the most descriptive, non-generic company name
    const validCompanies = group
      .map(it => it.company?.trim())
      .filter((c): c is string => Boolean(c && !isGenericCompany(c, group[0].email)));

    // Sort by enterprise suffixes (Pvt. Ltd., Inc., LLC, Corp, Soft, Technologies) and length
    validCompanies.sort((a, b) => {
      const aCorp = /\b(pvt|ltd|inc|llc|corp|technologies|solutions|soft|software)\b/i.test(a) ? 100 : 0;
      const bCorp = /\b(pvt|ltd|inc|llc|corp|technologies|solutions|soft|software)\b/i.test(b) ? 100 : 0;
      return (bCorp + b.length) - (aCorp + a.length);
    });

    const canonicalCompany = validCompanies[0] || '';

    // 2. Harmonize Target Role: find vacancy role extracted from post
    // Reject roles that merely equal the candidate's fallback profile role
    const vacancyRoles = group
      .map(it => it.role?.trim())
      .filter((r): r is string => Boolean(r && r.toLowerCase() !== profileRoleLower));

    const canonicalRole = vacancyRoles[0] || group.find(it => it.role?.trim())?.role || '';

    // 3. Harmonize Raw Context: ensure all items share the richest rawContext
    const richestContext = group.reduce((prev, curr) =>
      (curr.rawContext && curr.rawContext.length > (prev.rawContext?.length || 0)) ? curr : prev
    ).rawContext;

    // Apply harmonized values to all leads in the group
    for (const item of group) {
      if (canonicalCompany) {
        if (!item.company || isGenericCompany(item.company, item.email) || canonicalCompany.toLowerCase().includes(item.company.toLowerCase())) {
          item.company = canonicalCompany;
        }
      }
      if (canonicalRole) {
        item.role = canonicalRole;
      }
      if (richestContext && (!item.rawContext || item.rawContext.length < richestContext.length)) {
        item.rawContext = richestContext;
      }
    }
  }

  return items;
};
