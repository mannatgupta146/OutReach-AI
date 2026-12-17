import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import Profile from '@/models/Profile';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';
import { generateStructuredData } from '@/lib/ai';
import { calculateRoleMatchScore, isRoleMatch, isLiteralRoleMatch, isExactRoleMatch, inferCompanyFromEmail, deduplicateEmailBody, isGenericCompany, GENERIC_EMAIL_DOMAINS, formatOptimalSubject, stripDiacriticsAndAccents, stripPreConjunctionCommas, formatRecruiterName, resolveOptimalTargetRole, sanitizeTargetRole, resolveRecruiterName, isPersonalRecruiterName, isPublicFreeEmailDomain, isNameExplicitlyInContext } from '@/lib/roleUtils';

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const { contactId, primaryAI = 'openrouter' } = body;

    if (!contactId) {
      return NextResponse.json({ error: 'Contact ID is required' }, { status: 400 });
    }

    const contact = await Contact.findById(contactId);
    if (!contact) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    const profile = await Profile.findOne({});
    const candidateName = profile?.name || 'Job Seeker';
    const candidateEmail = profile?.email || '';
    const candidateBio = profile?.bio || 'A professional looking for new career opportunities.';
    const candidateLinks: { label: string; url: string }[] = profile?.links || [];

    // Auto-heal duplicate defaultTemplate in DB if present
    if (profile?.defaultTemplate) {
      const dedupedDefault = deduplicateEmailBody(profile.defaultTemplate);
      if (dedupedDefault !== profile.defaultTemplate) {
        profile.defaultTemplate = dedupedDefault;
        await profile.save();
      }
    }

    // Auto-heal contact company if falsely stored as generic public provider (e.g. Gmail)
    if (contact.company && isGenericCompany(contact.company, contact.email)) {
      contact.company = '';
      await contact.save();
    }

    // Infer company name from domain if contact company is missing or placeholder
    const inferredCompany = inferCompanyFromEmail(contact.email, contact.company);
    if (inferredCompany && inferredCompany !== 'your company') {
      if (!contact.company || isGenericCompany(contact.company, contact.email)) {
        contact.company = inferredCompany;
        await contact.save();
      }
    }

    // Multi-role posting re-alignment: if rawContext contains multiple listed vacancies, select the best matching role for the candidate
    const optimalRole = resolveOptimalTargetRole({
      currentRole: contact.role,
      rawContext: contact.rawContext,
      profileTargetRole: profile?.targetRole,
      profileBio: profile?.bio,
      resumeTemplates: profile?.resumeTemplates
    });
    if (optimalRole && optimalRole !== contact.role) {
      console.log(`[Generate-Email] 🎯 Re-aligned contact role from "${contact.role}" to optimal match "${optimalRole}" based on rawContext multi-role analysis.`);
      contact.role = optimalRole;
      await contact.save();
    }

    // Template Matching Logic: Check for a 100% exact match against saved resume templates or default role
    let effectiveBio = candidateBio;
    let matchedTpl: any = null;
    let templateToUse: string | null = null;
    let subjectToUse: string | null = null;
    let is100PercentMatch = false;

    // STEP 1: Search saved resumeTemplates FIRST for a literal role match, then discipline-level exact match
    if (contact.role && profile?.resumeTemplates && profile.resumeTemplates.length > 0) {
      const contactRoleText = (contact.role || '').toLowerCase();
      const contextText = (contact.rawContext || '').toLowerCase();
      const fullTextLower = `${contactRoleText} ${contextText}`.trim();
      let bestScore = 0;

      const literalMatch = profile.resumeTemplates.find(
        (tpl: any) =>
          isLiteralRoleMatch(contact.role, tpl.roleCategory) ||
          isLiteralRoleMatch(contact.role, tpl.name)
      );
      if (literalMatch) {
        matchedTpl = literalMatch;
        templateToUse = literalMatch.template || literalMatch.bioHook || profile?.defaultTemplate || null;
        subjectToUse = literalMatch.subject || (literalMatch.roleCategory ? `${literalMatch.roleCategory} Role - ${candidateName}` : null);
        is100PercentMatch = true;
      }

      for (const tpl of profile.resumeTemplates) {
        if (is100PercentMatch) break;

        // Check if discipline/exact match against saved role category or template name
        if (isExactRoleMatch(contact.role, tpl.roleCategory) || isExactRoleMatch(contact.role, tpl.name)) {
          matchedTpl = tpl;
          templateToUse = tpl.template || tpl.bioHook || profile?.defaultTemplate || null;
          subjectToUse = tpl.subject || (tpl.roleCategory ? `${tpl.roleCategory} Role - ${candidateName}` : null);
          is100PercentMatch = true;
          break;
        }

        if (!tpl.template && !tpl.bioHook) continue;

        // Otherwise compute score for partial context matching
        const cat = tpl.roleCategory || tpl.name || '';
        const catLower = cat.toLowerCase().trim();
        const tplNameLower = (tpl.name || '').toLowerCase().trim();
        let score = calculateRoleMatchScore(contact.role, cat);

        if (catLower && contactRoleText.includes(catLower)) {
          score += 20;
        } else if (catLower && fullTextLower.includes(catLower)) {
          score += 15;
        } else if (tplNameLower && fullTextLower.includes(tplNameLower)) {
          score += 10;
        }

        if (score > bestScore) {
          bestScore = score;
          matchedTpl = tpl;
        }
      }

      // If matched a template, use its tailored context for AI guidance
      if (matchedTpl) {
        const rawContent = matchedTpl.template || matchedTpl.bioHook || '';
        const cleanedBioContext = rawContent
          .replace(/^Hi\s+\[Recruiter Name\],?\s*/i, '')
          .replace(/Best regards,[\s\S]*$/i, '')
          .replace(/\[Your Name\][\s\S]*$/i, '')
          .trim();
        if (cleanedBioContext) {
          effectiveBio = `[Targeted ${matchedTpl.roleCategory || matchedTpl.name} Candidate Context]: ${cleanedBioContext}\n\n[General Background]: ${candidateBio}`;
        }
      }
    }

    // STEP 2: If no saved template was a 100% match, check default targetRole for a 100% match
    if (!is100PercentMatch && contact.role && profile?.defaultTemplate && profile?.targetRole) {
      if (isExactRoleMatch(contact.role, profile.targetRole)) {
        templateToUse = profile.defaultTemplate;
        subjectToUse = profile.defaultSubject || null;
        is100PercentMatch = true;
      }
    }

    // Set contact status to generating
    const isRegeneration = contact.status === 'generated';
    contact.status = 'generating';
    await contact.save();

    let aiResult: { name?: string; company?: string; role?: string; subject?: string; body?: string } | null = null;
    let aiFailed = false;

    if (isRegeneration) {
      // RATE LIMIT CHECK
      const isAdmin = profile?.email?.includes('mannatgupta');
      if (!isAdmin && profile && profile.aiRegenerateCount >= 2 && profile.lastAiRegenerateAt) {
        const timeSinceLast = Date.now() - new Date(profile.lastAiRegenerateAt).getTime();
        if (timeSinceLast < 5 * 60 * 1000) {
          contact.status = 'generated'; // Revert status
          await contact.save();
          return NextResponse.json(
            { error: 'Rate limit exceeded: You can only regenerate with AI 2 times every 5 minutes. Please wait.' },
            { status: 429 }
          );
        } else {
          // Reset rate limit after cooldown
          profile.aiRegenerateCount = 0;
        }
      }

      // Track AI generation
      if (profile) {
        profile.aiRegenerateCount = (profile.aiRegenerateCount || 0) + 1;
        profile.lastAiRegenerateAt = new Date();
        await profile.save();
      }
    }

    // Format candidate contact & links cleanly for prompt & signature
    const candidatePhone = (profile?.phone || (profile?.phoneCountryCode && profile?.phoneNumber ? `${profile.phoneCountryCode} ${profile.phoneNumber}`.trim() : '')).trim();
    const formattedLinks = candidateLinks.filter(l => l.url).map(l => `${l.label}: ${l.url}`).join('\n');
    const contactSection = candidatePhone ? `\nPhone / Contact: ${candidatePhone}` : '';
    const linksSection = formattedLinks ? `\nProfile Links:\n${formattedLinks}` : '';

    // Construct signature block with clean line breaks between name, contact, and links:
    // Best regards,
    // [Name]
    //
    // [Phone] (if provided)
    //
    // [Links] (if provided)
    let signatureBlock = `Best regards,\n${candidateName}`;
    if (candidatePhone) {
      signatureBlock += `\n\n${candidatePhone}`;
    }
    if (formattedLinks) {
      signatureBlock += `\n\n${formattedLinks}`;
    }

    const rawEmailLocal = (contact.email?.split(',')[0]?.split('@')[0] || '').toLowerCase();
    const firstStoredNameToken = (contact.name || '').trim().split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, '') || '';
    const isUnverifiedFreeMailHandleGuess = Boolean(
      isPersonalRecruiterName(contact.name) &&
      isPublicFreeEmailDomain(contact.email) &&
      contact.rawContext?.trim() &&
      !isNameExplicitlyInContext(contact.name, contact.rawContext) &&
      firstStoredNameToken.length >= 2 &&
      rawEmailLocal.includes(firstStoredNameToken)
    );
    const tplName = isUnverifiedFreeMailHandleGuess
      ? 'Hiring Team'
      : resolveRecruiterName(contact.name, contact.email, contact.rawContext);
    const hasPersonalRecruiterName = isPersonalRecruiterName(tplName);
    const displayRecruiterName = hasPersonalRecruiterName ? tplName : '';
    const cleanContactRole = sanitizeTargetRole(contact.role);
    if (cleanContactRole && cleanContactRole !== contact.role) {
      contact.role = cleanContactRole;
    }
    const tplRole = cleanContactRole || matchedTpl?.roleCategory || profile?.targetRole || 'Software Engineer';
    const tplCompany = inferCompanyFromEmail(contact.email, contact.company);
    const isSpecificCompany = tplCompany && tplCompany !== 'your company' && tplCompany !== 'Direct Opportunity' && !isGenericCompany(tplCompany, contact.email);
    const effectiveCompany = isSpecificCompany ? tplCompany : '';

    const availableTracks = (profile?.resumeTemplates || [])
      .map((t: any) => {
        const raw = (t.template || t.bioHook || '')
          .replace(/^Hi\s+[^\n,]+,?\s*/i, '')
          .replace(/Best regards,[\s\S]*$/i, '')
          .replace(/\s+/g, ' ')
          .trim();
        const snippet = raw.length > 160 ? `${raw.slice(0, 160)}...` : raw;
        return `- Track: ${t.roleCategory || t.name}${snippet ? ` (Focus: ${snippet})` : ''}`;
      })
      .join('\n');

    const prompt = `You are an expert cold email copywriter helping job seekers send outreach emails to recruiters and hiring managers.

CANDIDATE PROFILE:
Name: ${candidateName}
Email: ${candidateEmail}
Bio / Experience:
${effectiveBio}${contactSection}${linksSection}
${availableTracks ? `\nCANDIDATE'S PREDEFINED RESUME TRACKS (Reference for relevant background):\n${availableTracks}\n` : ''}
${matchedTpl ? `\nTARGET ROLE TEMPLATE REFERENCE (Contextual background for ${matchedTpl.roleCategory || matchedTpl.name}):\n${matchedTpl.template || matchedTpl.bioHook}\n(Note: The reference text above provides domain background only. You must strictly follow all negative writing constraints below: ZERO semicolons (;), end statements with a period (.), and flexible CTAs without call or time demands regardless of reference template phrasing.)\n` : ''}

RECRUITER / JOB CONTEXT:
Target Email(s): ${contact.email}
Lead Name: ${hasPersonalRecruiterName ? displayRecruiterName : 'Hiring Team'}
Company: ${contact.company && contact.company !== 'Direct Opportunity' && !isGenericCompany(contact.company, contact.email) ? contact.company : effectiveCompany ? effectiveCompany : 'Not provided'}
Target Job Role: ${contact.role || tplRole || 'Not provided'}
Context Block:
${contact.rawContext || 'No specific context provided.'}

YOUR TASKS:
1. Review the Lead Name, Company, and Target Job Role:
   - If Company is 'Not provided', dynamically infer it ONLY from corporate/business email domains (e.g. for "info@createdinam.com", the company is "Createdinam").
   - CRITICAL: NEVER infer or use generic public email providers (such as Gmail, Yahoo, Outlook, Hotmail, iCloud, Proton) as the company name. NEVER write "at Gmail", "at Google", or "at Yahoo".
   - IF NO COMPANY IS PROVIDED (e.g. freelance work, contract gigs, stealth projects, or leads using public @gmail.com addresses): NEVER use the phrase "your company" or "at your company". Instead, write naturally referring to "your team", "your project", or refer directly to the role/opportunity (e.g. "I noticed you are looking for a [Role]", "I would welcome the opportunity to contribute to your team as a [Role]", "I am reaching out regarding the [Role] opening").
   - Lead Name vs Email Greeting:
     - In the JSON output "name" field, extract ONLY an individual human name explicitly named in the context (inferring from separated email prefixes like "jane.doe@" ONLY on corporate/company domains—NEVER guess from @gmail.com / @yahoo.com / free email handles when unstated in text), or use "Hiring Team" when no personal name exists. Never put team/department designations like "Talent Acquisition Team" or "Recruitment Team" as a personal name.
     - CRITICAL SALUTATION CONSTRAINT: NEVER start the email body with "Hi Hiring Team,", "Dear Hiring Team,", "Hi Talent Acquisition Team,", "Hi Recruitment Team,", "Hi HR Team,", or any organizational/team greeting. If a recruiter's personal name is available (e.g. "Prabal", "Aqsa"), greet them by first name ("Hi [Name],"). If NO personal recruiter name is known (or if Lead Name is a team/department designation such as "Hiring Team", "Talent Acquisition Team", or "Not provided"), open the email body naturally with "Hi there," or "Hello,".
2. Write a sharp, well-paced cold outreach email (strictly 80-100 words across the TWO body paragraphs combined, excluding greeting and signature) pitching the candidate specifically for the Target Job Role with these strict rules:

WRITING RULES (follow exactly):
- MANDATORY PARAGRAPH BREAKS WITH DOUBLE NEWLINES (\\n\\n):
  The "body" JSON string value MUST contain escaped double newlines ("\\n\\n") separating each section cleanly:
  1) Greeting line (e.g. "${hasPersonalRecruiterName ? `Hi ${displayRecruiterName},` : 'Hi there,'}")
  \\n\\n
  2) Paragraph 1 (LONGER — 55-65 words, 2-3 sentences): For telling your story — direct hook for the role plus concrete experience, projects and top 3-4 role-relevant tools/skills (never dump the entire bio stack).
  \\n\\n
  3) Paragraph 2 (SHORTER — 25-35 words, 1-2 sentences): Crisp closing and asking — brief closing value tie-in, resume attachment note and flexible call-to-action question. Keep Paragraph 2 clearly shorter than Paragraph 1.
  \\n\\n
  4) Exact candidate signature block with clean line breaks.
  NEVER write a 3rd body paragraph or merge Paragraph 1 and Paragraph 2 into one long paragraph.
  ❌ STRICTLY FORBIDDEN: Outputting labels or section headers like "Paragraph 1:", "Paragraph 2:", "Hook:", "Value Prop:", "Body:", or "Subject:" inside the email body. Output pure, natural email text only.
  ❌ STRICTLY FORBIDDEN: Writing in any language other than English. Strictly no Chinese (CJK), Cyrillic, or non-English characters or apologies.
  ❌ STRICTLY FORBIDDEN: Writing the entire email as a single continuous block of text or merging paragraphs without "\\n\\n".
  ❌ STRICTLY FORBIDDEN: Squashing the signature lines together into one line (NEVER write "Best regards, Name +91... GitHub: ..."). You MUST always precede "Best regards," with a double line break ("\n\n") after the call-to-action question mark (?).
- STRONG HOOK & NO DEGREE/STUDENT RECITAL OPENINGS:
  ❌ STRICTLY FORBIDDEN: NEVER start the email by reciting candidate degrees, academic credentials, or generic student bios (e.g. NEVER write "I am a B.E. CSE graduate and...", "I am a student at...", or "My name is...").
  ✅ REQUIRED: Open immediately with enthusiasm for the specific opportunity and target role (e.g. "I noticed ${effectiveCompany || 'your team'} is looking for a ${tplRole}, and I am writing to express my interest in the opening." or "I came across ${effectiveCompany || 'your team'}'s focus on scalable systems and wanted to reach out regarding the ${tplRole} opening."). Connect candidate technical strengths directly to the role requirements.
- STRICT NATURAL SALUTATION RULE (NO GENERIC TEAM GREETINGS): When an individual recruiter's personal name is known, address them warmly (e.g. "Hi Prabal," or "Hi Jean-Luc,"). When NO personal recruiter name is provided or if the recipient label is a generic team/department placeholder (such as "Hiring Team", "Talent Acquisition Team", "Recruitment Team", or "HR"), you MUST greet them naturally with "Hi there," or "Hello,". NEVER write "Hi Hiring Team,", "Dear Hiring Team,", "Hi Talent Acquisition Team,", "Hi Recruitment Team,", "Hi [Company] Team,", or "Hi Hiring Manager," anywhere in the email body.
- STRICT TARGET ROLE SPELLING & SUBJECT LINE: Refer to the role in both the subject line and body using its exact verified title "${tplRole}" (preserve exact spacing/wording of "${tplRole}" without altering it to alternate spellings). Subject format: "${tplRole}${effectiveCompany ? ` at ${effectiveCompany}` : ''} - ${candidateName}" or "Application for ${tplRole}${effectiveCompany ? ` at ${effectiveCompany}` : ''} - ${candidateName}". If no company is provided, format as "${tplRole} - ${candidateName}".
  CRITICAL SUBJECT LINE CONSTRAINTS:
  - NEVER prepend field labels like "Role - ", "Role: ", "Position - ", "Job Title: " (NEVER write "Role - Software Engineer", write "Software Engineer").
  - NEVER include trailing hiring noise, joining tags, or employment metadata (NEVER write "- Entry Level Role", "- Immediate Joiner").
  - If the role contains a specialization track, format it cleanly in parentheses (e.g. "Engineering Intern (Applied AI Agents) at Acme Corp - ${candidateName}"), NEVER with multiple confusing hyphens.
  - CRITICAL: NEVER use a different role title or the candidate's personal bio role in the subject line. You MUST use "${tplRole}".
- MULTI-ROLE CONTEXT ALIGNMENT: If the Recruiter / Job Context lists multiple open positions or vacancies, pitch specifically for "${tplRole}", which is the optimal matched role for this candidate. Do NOT pitch for unrelated or secondary roles mentioned in the context.
- INTELLIGENT SENIORITY & LEVEL ADAPTATION: Dynamically detect the seniority level and role track (e.g. Trainee, Intern, Junior, Associate, Mid-level, Senior, Lead, Architect, Director) directly from the Target Job Role ("${tplRole}") and Context. Tailor the tone and positioning accordingly: for Trainee or Intern roles, emphasize rapid learning speed, foundational technical rigor, and eagerness to contribute; for Junior/Associate roles, highlight hands-on development capability and agility; for Senior/Lead roles, emphasize technical ownership, scalable architecture, and leadership.
- DYNAMIC ROLE ADAPTATION: Adapt the candidate description and key skills dynamically to fit the target job role context. For example, if the candidate's bio describes them as a "Full Stack Developer" but the recruiter's target role is something else like a "Forward Deployed Engineer", "Solution Architect", or "Integration Engineer", translate and frame the candidate's experience and description to directly address the requirements of that target role.
- SELECTIVE TECH STACK (MAX 3-4 TOOLS): Highlight ONLY 3-4 specific programming languages, frameworks or tools directly relevant to the target job/company context. NEVER dump the candidate's full resume tech stack or list 6+ tools in one sentence.
- STRICT DASH RULE: DO NOT use em dashes (—) or en dashes (–) anywhere in the email or subject line. ONLY use a standard keyboard hyphen (-) or commas. Example subject: "Application - Mannat Gupta", NEVER "Application – Mannat Gupta".
- STRICT NO-SEMICOLON RULE (ZERO SEMICOLONS PERMITTED): NEVER use semicolons (;) anywhere in the subject line or email body. Do not join compound clauses or sentences with semicolons. CRITICAL: You must NEVER join the second paragraph value proposition to the call to action with a semicolon (;).
  ❌ FORBIDDEN: "...adapts to each visitor; would you be open to a call...?"
  ❌ FORBIDDEN: "...deliver high-impact features; could we connect...?"
  ✅ REQUIRED: The value proposition statement MUST end with a standard period (.). The call to action question MUST begin as a separate sentence with a capital letter:
  "...adapts to each visitor. Would you be open to exploring next steps in your hiring process?"
- STRICT PLAIN ASCII ENGLISH RULE: Write exclusively in standard plain ASCII English. Strictly no foreign characters, Cyrillic, Chinese, CJK or non-English text anywhere in the subject or body. NEVER use accented letters, acute marks, or diacritics anywhere in the subject or body (e.g. write "resume" NEVER "résumé", "role" NEVER "rôle", "facade" NEVER "façade", "naive" NEVER "naïve", "cafe" NEVER "café"). All text must be pure standard ASCII English.
- STRICT NO-COMMA BEFORE "AND" / "BUT" RULE (ZERO OXFORD COMMAS): NEVER put a comma before "and" or "but" anywhere in the email body or subject line. For example, write "Kubernetes and AI/LLM" (NEVER "Kubernetes, and AI/LLM"), write "Python, Go and AWS" (NEVER "Python, Go, and AWS"), write "challenging but exciting" (NEVER "challenging, but exciting"). Strip out any comma before "and" or "but" from candidate bio or context.
- CALL TO ACTION (NO TIME LIMITS, NO RIGID CALLS, NO ASSUMED STAGE): Conclude the second body paragraph with a polite, confident close letting the recruiter know the candidate is ready for any next steps in their process without demanding a timed meeting or assuming a specific interview/test stage. Avoid deferential phrasing like "whatever works best for you" or "for your team".
  CRITICAL: Recruiter outreach must NEVER request a phone call, video chat, or meeting with a fixed duration or schedule, and should avoid assuming every role starts with a technical assessment.
  ❌ FORBIDDEN PHRASES (STRICTLY PROHIBITED):
  - "15-minute call"
  - "quick 15-minute call"
  - "quick call"
  - "quick chat"
  - "30-minute call"
  - "call next week"
  - "quick 15-minute call next week"
  - "hop on a call"
  - "schedule a call"
  - "meetup"
  Hiring teams move differently across roles, so keep the closing open and flexible so any reply path feels natural.
  ✅ REQUIRED EXAMPLES:
  - "Would you be open to exploring next steps in your hiring process?"
  - "I am ready to move forward with any next steps. Would you be open to connecting?"
- PARAGRAPH 2 STRUCTURE & FORMAT (MANDATORY):
  Paragraph 2 must consist of:
  1) A concrete value statement tailored to the role/company ending with a period (.).
  2) Followed by an open, flexible next-steps call-to-action question ending with a question mark (?).
  Example:
  "At [Company], I can help build responsive interfaces, cut load times and implement scalable features. Would you be open to exploring next steps in your hiring process?"
- Write in first-person, natural, human voice. Not robotic or formal.
- Pitch the candidate specifically for the Target Job Role (e.g. "I am writing to express my interest in the [Target Role] opening"). When a specific verified company name is present, mention it naturally. If no company name is provided (such as freelance work, contract gigs, or stealth initiatives), reference "your team", "your project", or simply "the [Target Role] role" without awkwardly forcing the phrase "your company".
- Briefly connect the candidate's background to the opportunity's potential needs.
- State that the resume is attached.
- Keep the two body paragraphs strictly 80-100 words total (Paragraph 1 longer at 55-65 words across 2-3 sentences for telling experience and skills; Paragraph 2 shorter at 25-35 words across 1-2 sentences for closing, resume note and asking next steps, excluding greeting and signature). STRICT STRUCTURE: 1) Greeting ("Hi [Name]," or "Hi there,"), 2) Exactly two body paragraphs (Paragraph 1 longer, Paragraph 2 concise closing + ask), and 3) The sign-off block. Use double line breaks (\\n\\n) between all sections.
- Do NOT include placeholders like [Your Name] or [Position]. Write actual values.
- STRICT SIGNATURE RULE: You MUST append the following exact signature block at the very end of the email body separated by a double line break (\\n\\n) after the question mark (?). Preserve exact blank lines (\\n\\n) between "Best regards, / ${candidateName}", phone number and profile links (NEVER collapse them onto consecutive single lines without blank gaps):

${signatureBlock}

EXAMPLE OF DESIRED JSON FORMATTING (Observe the escaped \\n\\n double newlines in "body"):
{
  "name": "${tplName}",
  "company": "${effectiveCompany || ''}",
  "role": "${tplRole}",
  "subject": "${tplRole}${effectiveCompany ? ` at ${effectiveCompany}` : ''} - ${candidateName}",
  "body": "${hasPersonalRecruiterName ? `Hi ${displayRecruiterName},` : 'Hi there,'}\\n\\nI noticed ${effectiveCompany || 'your team'} is looking for a ${tplRole}, and I am writing to share how my engineering background aligns with the role. Across recent internships and shipped AI systems, I built resilient backend services, automated data pipelines and full-stack web features using Python, TypeScript and Docker to boost system reliability and delivery speed.\\n\\nAt ${effectiveCompany || 'your team'}, I can help ship core architecture cleanly. My resume is attached for your review. Would you be open to exploring next steps in your hiring process?\\n\\n${signatureBlock.replace(/\r?\n/g, '\\n')}"
}

Return ONLY valid JSON matching the schema below.`;

    const emailSchema = {
      type: "OBJECT",
      properties: {
        name: { type: "STRING", minLength: 1, description: "Recruiter Name (or Hiring Team)" },
        company: { type: "STRING", minLength: 0, description: "Company Name (or empty string if not provided)" },
        role: { type: "STRING", minLength: 1, description: `Target Job Role: ${tplRole}` },
        subject: { type: "STRING", minLength: 1, description: `Subject line explicitly including "${tplRole}" and "${candidateName}" (e.g. "${tplRole}${effectiveCompany ? ` at ${effectiveCompany}` : ''} - ${candidateName}")` },
        body: { type: "STRING", minLength: 80, description: "Full email body text. Strictly 80-100 words across EXACTLY two body paragraphs (excluding greeting and signature), separated by \\n\\n. Paragraph 1 longer (55-65 words, 2-3 sentences) telling role fit, experience and 3-4 curated skills; Paragraph 2 shorter (25-35 words, 1-2 sentences) closing, resume note and asking flexible next steps. Zero semicolons (;). No commas before 'and' or 'but'." }
      },
      required: ["name", "company", "role", "subject", "body"]
    };

    // Helper to sanitize em/en-dashes, unescape literal \n, and strip any leaked prompt instruction lines
    const cleanText = (text?: string): string => {
      if (!text) return '';
      // 1. Unescape any literal escaped newlines or carriage returns returned by LLMs
      let cleaned = text
        .replace(/\\r\\n/g, '\n')
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '')
        .replace(/\\t/g, ' ');
      // 2. Standardize all Unicode hyphens/dashes (en-dash, em-dash, non-breaking hyphen, minus) to standard ASCII '-'
      cleaned = cleaned.replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, '-');
      // 3. Strip all diacritics, accents, and accented character variants universally across all words (résumé -> resume, café -> cafe, etc.)
      cleaned = stripDiacriticsAndAccents(cleaned);
      // 4. Strip any comma preceding 'and', 'but', or '&' (e.g. "Kubernetes, and AI/LLM" -> "Kubernetes and AI/LLM")
      cleaned = stripPreConjunctionCommas(cleaned);
      // 5. Strip any foreign scripts (CJK, Cyrillic, etc.) that may be leaked by multilingual models as meta-chatter
      cleaned = cleaned.replace(/[\u0400-\u04FF\u4E00-\u9FFF\u3000-\u303F\uFF00-\uFFEF]+/g, '').trim();
      const lines = cleaned.split('\n');
      const filtered = lines
        .map(line => {
          let l = line.replace(/^(?:paragraph\s*[12]|hook|value\s*prop(?:osition)?|pitch|call\s*to\s*action|cta)\s*:\s*/i, '');
          // Strip any orphan leading punctuation at the start of a paragraph (e.g. ". I can help...")
          l = l.replace(/^[\.\,\;\:\s]+/, '');
          return l;
        })
        .filter(line => {
          const trimmed = line.trim().toLowerCase();
          if (!trimmed) return true;
          if (
            trimmed.startsWith('/-') ||
            trimmed.startsWith('*-') ||
            trimmed.includes('em/en dashes') ||
            trimmed.includes('standard hyphen used') ||
            trimmed === 'paragraph 1' ||
            trimmed === 'paragraph 2' ||
            trimmed === 'value prop' ||
            trimmed.includes('must tailor to') ||
            trimmed.includes('strict dash rule') ||
            trimmed.includes('rules:')
          ) {
            return false;
          }
          return true;
        });
      const filteredText = filtered.join('\n').trim();
      let finalBody = deduplicateEmailBody(filteredText);
      // Strip accidental meta conversational chatter
      finalBody = finalBody.replace(/(?:thanks for using this template[!.]?\s*)/gi, '');
      // Ensure salutation is cleanly separated from paragraph 1 by double newline
      finalBody = finalBody.replace(/^((?:Hi|Dear|Hello|Hey)\s+[^\n,]+,?)\s*(?!\n\n)/i, '$1\n\n');
      // Ensure signature block is cleanly separated by double newline and properly multiline
      const signoffPattern = /\s*(?:(?:Best|Warm|Kind)\s+regards|Sincerely|Cheers|Regards(?![\s]+(?:to|for|about|with|regarding)))[\s,][\s\S]*$/i;
      if (signoffPattern.test(finalBody)) {
        finalBody = finalBody.replace(signoffPattern, `\n\n${signatureBlock}`);
      }
      // If the two body paragraphs were squashed together without double newlines, split them cleanly
      finalBody = finalBody.replace(/([.!?])\s+(?=(?:I can help|At (?:your|the|[A-Z])|In this role|With my background|My resume is attached))/i, '$1\n\n');
      // Ensure salutations capitalize recipient name (e.g. "Hi prabal," -> "Hi Prabal,") while preserving "Hi there,"
      finalBody = finalBody.replace(
        /(^|\n)(Hi|Dear|Hello|Hey)\s+([a-zA-Z]+)(,\s*)/g,
        (match, prefix, salutation, rawWord, punctuation) => {
          if (rawWord.toLowerCase() === 'there') {
            return `${prefix}${salutation} there${punctuation}`;
          }
          const capitalized = formatRecruiterName(rawWord);
          return `${prefix}${salutation} ${capitalized}${punctuation}`;
        }
      );
      return finalBody;
    };

    const replacePlaceholders = (textStr: string) => {
      if (!textStr) return '';
      let res = textStr
        .replace(/\*\*\[Target Role\]\*\*/gi, tplRole)
        .replace(/\*\*\[Job Title\]\*\*/gi, tplRole)
        .replace(/\*\*\[Role\]\*\*/gi, tplRole)
        .replace(/\*\*\[Position\]\*\*/gi, tplRole)
        .replace(/\*\*\[Your Name\]\*\*/gi, candidateName)
        .replace(/\[Target Role\]/gi, tplRole)
        .replace(/\[Job Title\]/gi, tplRole)
        .replace(/\[Role\]/gi, tplRole)
        .replace(/\[Position\]/gi, tplRole)
        .replace(/\[Your Name\]/gi, candidateName)
        .replace(/\[Name\]/gi, candidateName);

      if (hasPersonalRecruiterName) {
        res = res
          .replace(/\*\*\[Recruiter Name\]\*\*/gi, displayRecruiterName)
          .replace(/\[Recruiter Name\]/gi, displayRecruiterName);
      } else {
        // When no personal recruiter name is available, avoid robotic "Hi Hiring Team,"
        res = res
          .replace(/(?:Hi|Hey)\s+\*\*\[Recruiter Name\]\*\*/gi, 'Hi there')
          .replace(/(?:Hi|Hey)\s+\[Recruiter Name\]/gi, 'Hi there')
          .replace(/(?:Hello|Dear)\s+\*\*\[Recruiter Name\]\*\*/gi, 'Hello')
          .replace(/(?:Hello|Dear)\s+\[Recruiter Name\]/gi, 'Hello')
          .replace(/\*\*\[Recruiter Name\]\*\*/gi, 'there')
          .replace(/\[Recruiter Name\]/gi, 'there');
      }

      if (effectiveCompany) {
        res = res
          .replace(/\*\*\[Company\]\*\*/gi, effectiveCompany)
          .replace(/\*\*\[Company Name\]\*\*/gi, effectiveCompany)
          .replace(/\[Company\]/gi, effectiveCompany)
          .replace(/\[Company Name\]/gi, effectiveCompany);
      } else {
        res = res
          .replace(/\bat\s+\*\*\[Company(?:\s+Name)?\]\*\*/gi, 'with your team')
          .replace(/\bat\s+\[Company(?:\s+Name)?\]/gi, 'with your team')
          .replace(/\*\*\[Company\]\*\*/gi, 'your team')
          .replace(/\*\*\[Company Name\]\*\*/gi, 'your team')
          .replace(/\[Company\]/gi, 'your team')
          .replace(/\[Company Name\]/gi, 'your team');
      }

      if (res.includes('[Links]')) {
        res = res.replace(/\[Links\]/gi, formattedLinks);
      }
      if (candidatePhone) {
        res = res.replace(/\[Contact\]/gi, candidatePhone).replace(/\[Phone\]/gi, candidatePhone);
      }

      // Ensure any salutation in template capitalizes recipient name (e.g. "Hi prabal," -> "Hi Prabal,")
      res = res.replace(
        /(^|\n)(Hi|Dear|Hello|Hey)\s+([a-zA-Z]+)(,\s*)/g,
        (match, prefix, salutation, rawWord, punctuation) => {
          const capitalized = formatRecruiterName(rawWord);
          return `${prefix}${salutation} ${capitalized}${punctuation}`;
        }
      );

      return res.replace(/\*\*(.*?)\*\*/g, '$1');
    };

    // USER SPECIFICATION: If role matched default or added resume roles 100% exactly -> keep that template!
    // Otherwise -> use AI to generate the email dynamically!
    if (is100PercentMatch && templateToUse) {
      console.log(`[Generate-Email] ⚡ 100% EXACT ROLE MATCH for lead ${contact.email} (Role: "${contact.role}"). Using pre-approved template "${matchedTpl?.name || matchedTpl?.roleCategory}" directly (0 AI tokens consumed).`);
      let bodyText = replacePlaceholders(templateToUse);

      const templateGreeting = hasPersonalRecruiterName ? `Hi ${displayRecruiterName},` : 'Hi there,';
      if (!/^(Hi|Dear|Hello|Hey)\b/i.test(bodyText.trim())) {
        bodyText = `${templateGreeting}\n\n${bodyText.trim()}`;
      }

      if (!/(?:(?:Best|Warm|Kind)\s+regards|Sincerely|Cheers|Regards(?![\s]+(?:to|for|about|with|regarding)))[\s,]/i.test(bodyText)) {
        bodyText += `\n\n${signatureBlock}`;
      }

      bodyText = deduplicateEmailBody(bodyText);

      let finalSub = subjectToUse
        ? replacePlaceholders(subjectToUse)
        : `Application for ${tplRole} position${effectiveCompany && effectiveCompany !== 'your company' ? ` at ${effectiveCompany}` : ''} - ${candidateName}`;

      const subjectMatch = bodyText.match(/^Subject:\s*(.*)/im);
      if (subjectMatch) {
        finalSub = replacePlaceholders(subjectMatch[1].trim());
        bodyText = bodyText.replace(subjectMatch[0], '').trim();
      }

      finalSub = formatOptimalSubject({
        subject: finalSub,
        targetRole: tplRole,
        company: effectiveCompany,
        candidateName,
        profileTargetRole: profile?.targetRole
      });

      aiResult = {
        name: tplName,
        company: effectiveCompany !== 'your company' ? effectiveCompany : '',
        role: tplRole,
        subject: cleanText(finalSub),
        body: cleanText(bodyText)
      };
    } else {
      // Role did not match 100% exactly (e.g. hybrid/custom role like "mobile and full stack") -> USE AI!
      console.log(`[Generate-Email] 🤖 Dynamic/Hybrid role detected ("${contact.role || 'Unspecified'}"). Invoking AI copywriter with Primary AI: ${(primaryAI || 'gemini').toUpperCase()}...`);
      console.log('[Generate-Email] PROMPT SENT TO AI:\n', prompt);
      try {
        aiResult = await generateStructuredData(prompt, true, emailSchema, primaryAI);
        console.log('[Generate-Email] RAW AI RESULT:', JSON.stringify(aiResult, null, 2));
        if (aiResult) {
          if (aiResult.subject) {
            aiResult.subject = formatOptimalSubject({
              subject: cleanText(aiResult.subject),
              targetRole: tplRole,
              company: aiResult.company || effectiveCompany,
              candidateName,
              profileTargetRole: profile?.targetRole
            });
          }
          if (aiResult.body) {
            aiResult.body = cleanText(aiResult.body);
            // Ensure candidate signature block is present
            if (!/(?:(?:Best|Warm|Kind)\s+regards|Sincerely|Cheers|Regards(?![\s]+(?:to|for|about|with|regarding)))[\s,]/i.test(aiResult.body)) {
              aiResult.body = `${aiResult.body.trim()}\n\n${signatureBlock}`;
            }
            // Guard against incomplete stub generation or missing paragraphs
            const cleanBodyWithoutWhitespace = aiResult.body.replace(/\s+/g, ' ');
            const sections = aiResult.body.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
            // Cold email must have at least greeting, hook paragraph, value/CTA paragraph, and signature (>= 3 sections)
            const hasMultipleParagraphs = sections.length >= 3;
            if (cleanBodyWithoutWhitespace.length < 80 || !hasMultipleParagraphs) {
              console.warn(`[Generate-Email] ⚠️ AI generated incomplete stub body with missing paragraphs (${sections.length} sections found). Triggering template fallback.`);
              aiResult = null;
            }
          }
          if (aiResult && contact.role) aiResult.role = contact.role;
          if (aiResult) {
            console.log(`[Generate-Email] ✅ AI pitch generated successfully for ${contact.email} | Role: "${aiResult.role || tplRole}" | Subject: "${aiResult.subject}"`);
          }
        }
      } catch (aiError: any) {
        console.error(`[Generate-Email] ⚠️ AI generation failed (${aiError.message}). Falling back to candidate role template.`);
        aiFailed = true;
      }
    }

    if (!aiResult) {
      console.warn(`[Generate-Email] 📋 Applying fallback role template for ${contact.email} (Role: "${tplRole}", Company: "${effectiveCompany}").`);
      // Template Fallback Strategy using matched Targeted Role Template
      const fallbackSubject = formatOptimalSubject({
        subject: matchedTpl?.subject ? replacePlaceholders(matchedTpl.subject) : null,
        targetRole: tplRole,
        company: effectiveCompany,
        candidateName,
        profileTargetRole: profile?.targetRole
      });

      const fallbackRaw = matchedTpl?.template || matchedTpl?.bioHook || profile?.defaultTemplate || '';
      let fallbackBody = '';
      const fallbackGreeting = hasPersonalRecruiterName ? `Hi ${displayRecruiterName},` : 'Hi there,';
      if (fallbackRaw) {
        let text = replacePlaceholders(fallbackRaw);
        if (!/^(Hi|Dear|Hello|Hey)\b/i.test(text.trim())) {
          text = `${fallbackGreeting}\n\n${text.trim()}`;
        }
        if (!/(?:(?:Best|Warm|Kind)\s+regards|Sincerely|Cheers|Regards(?![\s]+(?:to|for|about|with|regarding)))[\s,]/i.test(text)) {
          text = `${text.trim()}\n\nPlease find my resume attached for your review. I look forward to hearing from you.\n\n${signatureBlock}`;
        }
        fallbackBody = text;
      } else {
        fallbackBody = `${fallbackGreeting}\n\nI am writing to express my interest in the ${tplRole} position${effectiveCompany ? ` at ${effectiveCompany}` : ' with your team'}. With proven technical experience and a strong background in software development, I am confident in my ability to contribute effectively to your team.\n\nPlease find my resume attached for your review. I look forward to hearing from you.\n\n${signatureBlock}`;
      }
      fallbackBody = deduplicateEmailBody(fallbackBody);

      aiResult = {
        name: tplName,
        company: effectiveCompany,
        role: contact.role || tplRole,
        subject: cleanText(fallbackSubject),
        body: cleanText(fallbackBody)
      };
    }

    // Clean any accidental generic public email domain as company name
    const emailDomain = (contact.email?.split('@')[1] || '').toLowerCase().trim();
    const baseEmailDomain = emailDomain.split('.')[0] || '';
    if (GENERIC_EMAIL_DOMAINS.has(baseEmailDomain)) {
      const genericRegex = new RegExp(`\\b(at|to|with|for)\\s+(${baseEmailDomain}|${baseEmailDomain}\\.com)\\b`, 'gi');
      if (aiResult.subject) {
        aiResult.subject = aiResult.subject
          .replace(genericRegex, '')
          .replace(/\s*-\s*(Gmail|Yahoo|Outlook|Hotmail)(\.com)?\b/gi, '')
          .replace(/\s*\|\s*(Gmail|Yahoo|Outlook|Hotmail)(\.com)?\b/gi, '')
          .trim();
      }
      if (aiResult.body) {
        aiResult.body = aiResult.body.replace(genericRegex, '$1 your team');
        aiResult.body = aiResult.body.replace(new RegExp(`\\b${baseEmailDomain}'s\\b`, 'gi'), "your team's");
      }
    }

    // Save generated details to contact with resolved personal/team name & dash sanitization
    const candidateResolvedName = resolveRecruiterName(aiResult.name || tplName, contact.email, contact.rawContext);
    contact.name = isUnverifiedFreeMailHandleGuess && !isNameExplicitlyInContext(aiResult.name, contact.rawContext)
      ? 'Hiring Team'
      : candidateResolvedName;
    aiResult.name = contact.name;
    if (aiResult.company && aiResult.company !== 'your company' && aiResult.company !== 'Direct Opportunity' && !isGenericCompany(aiResult.company, contact.email)) {
      contact.company = aiResult.company;
    } else if (contact.company && contact.company !== 'your company' && contact.company !== 'Direct Opportunity' && !isGenericCompany(contact.company, contact.email)) {
      // Keep existing valid company set by user
    } else if (effectiveCompany && effectiveCompany !== 'your company' && effectiveCompany !== 'Direct Opportunity' && !isGenericCompany(effectiveCompany, contact.email)) {
      contact.company = effectiveCompany;
    } else {
      contact.company = '';
    }
    contact.role = contact.role || aiResult.role || tplRole;
    const finalEffectiveRole = contact.role || tplRole;
    if (aiResult.subject) {
      contact.subject = formatOptimalSubject({
        subject: cleanText(aiResult.subject),
        targetRole: finalEffectiveRole,
        company: contact.company || effectiveCompany,
        candidateName,
        profileTargetRole: profile?.targetRole
      });
    }
    if (aiResult.body) {
      const cleanedBody = cleanText(aiResult.body);
      contact.body = deduplicateEmailBody(cleanedBody);
    }

    contact.status = 'generated';
    contact.generatedAt = new Date();
    contact.idempotencyKey = `idem_${contact._id}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 9)}`;
    await contact.save();

    // Update markdown status tracker
    await updateOutboundStatusMarkdown();

    return NextResponse.json({ success: true, contact, fallbackUsed: aiFailed });

  } catch (error: any) {
    console.error('Error generating email:', error);

    // Update contact status to failed if error occurred
    try {
      const body = await req.json().catch(() => ({}));
      if (body.contactId) {
        const contact = await Contact.findById(body.contactId);
        if (contact) {
          contact.status = 'failed';
          contact.error = error.message || 'Generation failed';
          await contact.save();
        }
      }
    } catch (dbErr) {
      console.error('Failed to update contact status to failed:', dbErr);
    }

    // Update markdown status tracker
    await updateOutboundStatusMarkdown();

    return NextResponse.json({ error: error.message || 'Failed to generate email' }, { status: 500 });
  }
}
