import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import Profile from '@/models/Profile';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';
import { generateStructuredData } from '@/lib/ai';

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const { contactId, primaryAI = 'gemini' } = body;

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

    // Template Matching Logic with Strict Role Differentiation
    let effectiveBio = candidateBio;
    let matchedTpl: any = null;

    const normalizeRole = (r?: string) => {
      if (!r) return '';
      return r
        .toLowerCase()
        .replace(/\b(junior|jr|jr\.|senior|sr|sr\.|lead|principal|staff|associate|intern|trainee|fresher|entry|level|\d+)\b/gi, '')
        .replace(/[^a-z0-9]/g, '');
    };

    const getRoleTokens = (r?: string): string[] => {
      if (!r) return [];
      const stopWords = new Set(['jr', 'sr', 'junior', 'senior', 'lead', 'principal', 'staff', 'associate', 'intern', 'trainee', 'fresher', 'entry', 'level', 'and', '&', 'for', 'the', 'of', 'in', 'at']);
      return r
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter(w => w.length > 1 && !stopWords.has(w));
    };

    const isRoleMatch = (contactRole?: string, targetRole?: string): boolean => {
      if (!contactRole || !targetRole) return false;
      const norm1 = normalizeRole(contactRole);
      const norm2 = normalizeRole(targetRole);
      if (norm1 && norm2 && (norm1 === norm2 || norm1.includes(norm2) || norm2.includes(norm1))) {
        return true;
      }
      const tokens1 = getRoleTokens(contactRole);
      const tokens2 = getRoleTokens(targetRole);
      const genericWords = new Set(['engineer', 'developer', 'manager', 'specialist', 'analyst', 'consultant']);
      
      let nonGenericMatches = 0;
      for (const t1 of tokens1) {
        if (tokens2.includes(t1) && !genericWords.has(t1)) {
          nonGenericMatches++;
        }
      }
      return nonGenericMatches >= 1;
    };

    let templateToUse: string | null = null;
    let subjectToUse: string | null = null;

    // STEP 1: Check if contact role matches candidate's Default Target Role
    const matchesDefaultRole = !contact.role || isRoleMatch(contact.role, profile?.targetRole);

    if (matchesDefaultRole && profile?.defaultTemplate) {
      templateToUse = profile.defaultTemplate;
      subjectToUse = profile.defaultSubject || null;
    } else if (profile?.resumeTemplates && profile.resumeTemplates.length > 0) {
      // STEP 2: If contact role differs from default role, search saved resumeTemplates
      const contactRoleText = (contact.role || '').toLowerCase();
      const contextText = (contact.rawContext || '').toLowerCase();
      const fullTextLower = `${contactRoleText} ${contextText}`.trim();

      let bestScore = 0;

      for (const tpl of profile.resumeTemplates) {
        if (!tpl.template && !tpl.bioHook) continue;

        const catLower = (tpl.roleCategory || tpl.name || '').toLowerCase().trim();
        const tplNameLower = (tpl.name || '').toLowerCase().trim();

        let score = 0;

        if (isRoleMatch(contact.role, tpl.roleCategory || tpl.name)) {
          score += 20;
        } else if (catLower && contactRoleText.includes(catLower)) {
          score += 15;
        } else if (catLower && fullTextLower.includes(catLower)) {
          score += 10;
        } else if (tplNameLower && fullTextLower.includes(tplNameLower)) {
          score += 8;
        }

        if (score > bestScore) {
          bestScore = score;
          matchedTpl = tpl;
        }
      }

      if (bestScore >= 10 && matchedTpl) {
        templateToUse = matchedTpl.template || matchedTpl.bioHook || null;
        subjectToUse = matchedTpl.subject || null;

        const rawContent = templateToUse || '';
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

    // Format links cleanly for prompt & signature
    const formattedLinks = candidateLinks.filter(l => l.url).map(l => `${l.label}: ${l.url}`).join('\n');
    const linksSection = formattedLinks ? `\nProfile Links:\n${formattedLinks}` : '';
    const signatureLinks = formattedLinks ? `\n${formattedLinks}` : '';

    const prompt = `You are an expert cold email copywriter helping job seekers send outreach emails to recruiters and hiring managers.

CANDIDATE PROFILE:
Name: ${candidateName}
Email: ${candidateEmail}
Bio / Experience:
${effectiveBio}${linksSection}

RECRUITER / JOB CONTEXT:
Target Email(s): ${contact.email}
Lead Name: ${contact.name || 'Not provided'}
Company: ${contact.company || 'Not provided'}
Target Job Role: ${contact.role || 'Not provided'}
Context Block:
${contact.rawContext || 'No specific context provided.'}

YOUR TASKS:
1. Review the Lead Name, Company, and Target Job Role. If any of these are missing ('Not provided'), attempt to extract them from the Context Block.
   - CRITICAL REQUIREMENT FOR MULTIPLE RECIPIENTS: If there are multiple distinct emails present in "Target Email(s)" (more than 1 email address), do NOT use specific recruiter names in the greeting. Instead, address them generically as "Hiring Team" or "Hiring Manager".
   - CRITICAL COMPANY RULE: If the Company is 'Not provided' and cannot be found in the Context Block, DO NOT guess the company name from generic email domains (e.g., do not say 'at Gmail', 'at Yahoo', or 'at Hotmail'). If the true company is unknown, you must use the exact phrase "your company" instead of a company name (e.g. say "I am eager to join your company...").
2. If names are missing for a single recipient, also use "Hiring Team" or "Hiring Manager".
3. Write a very short, punchy cold outreach email (50-80 words max) with these strict rules:

WRITING RULES (follow exactly):
- DYNAMIC ROLE ADAPTATION: Adapt the candidate description and key skills dynamically to fit the target job role context. For example, if the candidate's bio describes them as a "Full Stack Developer" but the recruiter's target role is something else like a "Forward Deployed Engineer", "Solution Architect", or "Integration Engineer", translate and frame the candidate's experience and description to directly address the requirements of that target role.
- SELECTIVE TECH STACK: Only mention specific programming languages, frameworks, or tech stack details if they are directly relevant to the target job/company context described. Do NOT automatically dump the candidate's entire tech stack if it's not requested or relevant to the context. Keep tech mentions focused and sparse.
- DO NOT use em dashes (—) anywhere in the email. Use a period or rewrite the sentence instead.
- DO NOT use commas before "and" or "but" in any sentence (no Oxford commas). If the candidate's bio uses them, strip them out.
- CALL TO ACTION: End the second body paragraph with the clean, direct call-to-action question: "Could we set up a 15-minute call next week?"
- Write in first-person, natural, human voice. Not robotic or formal.
- The "Target Job Role" represents the position the candidate is applying for. You MUST pitch the candidate specifically for this role (e.g. "I am writing to express my interest in the [Target Role] position at [Company]").
- Mention the company name naturally.
- Briefly connect the candidate's background to the company's potential needs.
- State that the resume is attached.
- Keep it extremely brief and skimmable. STRICT STRUCTURE: The email MUST follow this exact format: 1) A greeting (e.g., "Hi [Name],"), 2) Exactly two short body paragraphs, and 3) The sign-off block. Use proper double line breaks (\\n\\n) between all these sections. Do NOT write a long essay.
- Do NOT include placeholders like [Your Name] or [Position]. Write actual values.
- STRICT SIGNATURE RULE: You MUST append the following exact signature block at the very end of the email body with no modifications. Ensure it is plain text (no HTML tags like <div>, <br>, etc.):

  Best regards,
  ${candidateName}${signatureLinks}

Return ONLY valid JSON in this exact format:
{
  "name": "Recruiter Name (or Hiring Team)",
  "company": "Company Name",
  "role": "Target Job Role (e.g. SDE, Frontend Engineer)",
  "subject": "Subject line for the cold email",
  "body": "Full email body text only. (CRITICAL INSTRUCTION: You MUST use \\n\\n to separate paragraphs so the email is readable. Escape newlines properly for valid JSON.)"
}`;

    const emailSchema = {
      type: "OBJECT",
      properties: {
        name: { type: "STRING", description: "Recruiter Name (or Hiring Team)" },
        company: { type: "STRING", description: "Company Name" },
        role: { type: "STRING", description: "Target Job Role" },
        subject: { type: "STRING", description: "Subject line for the cold email" },
        body: { type: "STRING", description: "Full email body text only" }
      },
      required: ["name", "company", "role", "subject", "body"]
    };

    const forceAI = body.forceAI === true;

    const tplName = contact.name || 'Hiring Team';
    const tplRole = contact.role || profile?.targetRole || matchedTpl?.roleCategory || '';
    const tplCompany = contact.company || 'your company';

    const replacePlaceholders = (textStr: string) => {
      if (!textStr) return '';
      let res = textStr
        .replace(/\*\*\[Recruiter Name\]\*\*/gi, tplName)
        .replace(/\*\*\[Company\]\*\*/gi, tplCompany)
        .replace(/\*\*\[Company Name\]\*\*/gi, tplCompany)
        .replace(/\*\*\[Target Role\]\*\*/gi, tplRole)
        .replace(/\*\*\[Job Title\]\*\*/gi, tplRole)
        .replace(/\*\*\[Your Name\]\*\*/gi, candidateName)
        .replace(/\[Recruiter Name\]/gi, tplName)
        .replace(/\[Company\]/gi, tplCompany)
        .replace(/\[Company Name\]/gi, tplCompany)
        .replace(/\[Target Role\]/gi, tplRole)
        .replace(/\[Job Title\]/gi, tplRole)
        .replace(/\[Your Name\]/gi, candidateName)
        .replace(/\[Name\]/gi, candidateName);

      if (res.includes('[Links]')) {
        res = res.replace(/\[Links\]/gi, formattedLinks);
      }
      return res.replace(/\*\*(.*?)\*\*/g, '$1');
    };

    // Standard behavior: Use static template ONLY if matches default role or saved role template (and forceAI is false)
    if (templateToUse && !forceAI) {
      let bodyText = replacePlaceholders(templateToUse);

      if (!templateToUse.includes('[Links]') && !bodyText.includes(candidateName)) {
        bodyText += `\n\nBest regards,\n${candidateName}${signatureLinks}`;
      }

      let finalSub = subjectToUse
        ? replacePlaceholders(subjectToUse)
        : `Application for ${tplRole} position${tplCompany ? ` at ${tplCompany}` : ''} - ${candidateName}`;

      const subjectMatch = bodyText.match(/^Subject:\s*(.*)/im);
      if (subjectMatch) {
        finalSub = subjectMatch[1].trim();
        bodyText = bodyText.replace(subjectMatch[0], '').trim();
      }

      aiResult = {
        name: tplName,
        company: tplCompany,
        role: tplRole,
        subject: finalSub,
        body: bodyText
      };
    } else {
      try {
        aiResult = await generateStructuredData(prompt, true, emailSchema, primaryAI);
      } catch (aiError) {
        console.error('AI generation failed, falling back to template.', aiError);
        aiFailed = true;
      }
    }

    if (!aiResult) {
      // Template Fallback Strategy using matched Targeted Role Template
      const tplName = contact.name || 'Hiring Team';
      const tplRole = contact.role || profile?.targetRole || 'Software Engineer';
      const tplCompany = contact.company || 'your company';

      const replacePlaceholders = (textStr: string) => {
        return textStr
          .replace(/\[Recruiter Name\]/gi, tplName)
          .replace(/\[Company\]/gi, tplCompany)
          .replace(/\[Company Name\]/gi, tplCompany)
          .replace(/\[Target Role\]/gi, tplRole)
          .replace(/\[Job Title\]/gi, tplRole)
          .replace(/\[Your Name\]/gi, candidateName)
          .replace(/\[Name\]/gi, candidateName)
          .replace(/\[Links\]/gi, formattedLinks)
          .replace(/\*\*(.*?)\*\*/g, '$1');
      };

      let fallbackSubject = matchedTpl?.subject
        ? replacePlaceholders(matchedTpl.subject)
        : `Application for ${tplRole} Role at ${tplCompany}`;

      let fallbackBody = matchedTpl?.template
        ? replacePlaceholders(matchedTpl.template)
        : matchedTpl?.bioHook
          ? replacePlaceholders(`Hi [Recruiter Name],\n\n${matchedTpl.bioHook}\n\nPlease find my resume attached for your review. I look forward to hearing from you.\n\nBest regards,\n${candidateName}${signatureLinks}`)
          : `Hi ${tplName},\n\nI am writing to express my interest in the ${tplRole} position at ${tplCompany}. With proven technical experience and a strong background in software development, I am confident in my ability to contribute effectively to your team.\n\nPlease find my resume attached for your review. I look forward to hearing from you.\n\nBest regards,\n${candidateName}${signatureLinks}`;

      aiResult = {
        name: contact.name || '',
        company: contact.company || '',
        role: contact.role || '',
        subject: fallbackSubject,
        body: fallbackBody
      };
    }

    // Helper to sanitize em-dashes and strip any leaked prompt instruction lines
    const cleanText = (text?: string): string => {
      if (!text) return '';
      let cleaned = text.replace(/[\u2014\u2013\u2011]/g, '-');
      const lines = cleaned.split('\n');
      const filtered = lines.filter(line => {
        const trimmed = line.trim().toLowerCase();
        if (!trimmed) return true;
        if (
          trimmed.startsWith('/-') ||
          trimmed.startsWith('*-') ||
          trimmed.includes('em/en dashes') ||
          trimmed.includes('standard hyphen used') ||
          trimmed.includes('paragraph 1') ||
          trimmed.includes('paragraph 2') ||
          trimmed.includes('value prop') ||
          trimmed.includes('must tailor to') ||
          trimmed.includes('strict dash rule') ||
          trimmed.includes('rules:')
        ) {
          return false;
        }
        return true;
      });
      return filtered.join('\n').trim();
    };

    // Save generated details to contact with dash sanitization & leak cleaning
    if (aiResult.name) contact.name = aiResult.name;
    if (aiResult.company) contact.company = aiResult.company;
    if (aiResult.role) contact.role = aiResult.role;
    if (aiResult.subject) contact.subject = cleanText(aiResult.subject);
    if (aiResult.body) contact.body = cleanText(aiResult.body);

    contact.status = 'generated';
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
