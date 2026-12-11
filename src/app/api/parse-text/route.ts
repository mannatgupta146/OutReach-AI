import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import Profile from '@/models/Profile';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';
import { validateEmailExistence } from '@/lib/validateEmail';
import { generateStructuredData } from '@/lib/ai';
import { sanitizeTargetRole, inferCompanyFromEmail, isGenericCompany, normalizeTextForEmailExtraction, extractEmailsFromText, resolveOptimalTargetRole, partitionEmailContexts, harmonizeClusterExtractedData, resolveRecruiterName, isPersonalRecruiterName } from '@/lib/roleUtils';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();
    const { text, manualEmail, jobDescription, name, company, role, combineEmails, primaryAI } = body;

    // ── Route A: single manual email entry ──────────────────────────────────
    if (manualEmail) {
      const normalizedManual = normalizeTextForEmailExtraction(manualEmail);
      const emailsList = normalizedManual.split(/[,;\n]/).map((e: string) => e.trim()).filter(Boolean);
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      
      for (const email of emailsList) {
        if (!emailRegex.test(email)) {
          return NextResponse.json({ error: `Invalid email address format: "${email}"` }, { status: 400 });
        }
        // MX record check
        const isValid = await validateEmailExistence(email);
        if (!isValid) {
          return NextResponse.json({ error: `The email address domain for "${email}" does not exist or has no mail exchange (MX) servers configured.` }, { status: 400 });
        }
      }

      if (emailsList.length === 0) {
        return NextResponse.json({ error: 'Please enter at least one email address.' }, { status: 400 });
      }

      const rawContext = jobDescription?.trim() || '';
      const createdContacts = [];
      const skippedEmails = [];

      for (const e of emailsList) {
        const existing = await Contact.findOne({ email: { $regex: new RegExp(`^${e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } });
        if (existing) {
          skippedEmails.push(e);
          continue;
        }
        const rawComp = (company?.trim() || '');
        const validComp = !isGenericCompany(rawComp, e) ? rawComp : '';
        const inferredComp = inferCompanyFromEmail(e, validComp);
        const contact = await Contact.create({ 
          email: e, 
          rawContext,
          name: resolveRecruiterName(name, e),
          role: sanitizeTargetRole(role),
          company: inferredComp !== 'your company' ? inferredComp : validComp,
          status: 'extracted',
          extractedAt: new Date()
        });
        createdContacts.push(contact);
      }

      await updateOutboundStatusMarkdown();

      let msg = `Saved ${createdContacts.length} new contact${createdContacts.length === 1 ? '' : 's'}.`;
      if (skippedEmails.length > 0) {
        if (createdContacts.length === 0) {
          msg = `No new contacts found (${skippedEmails.length} duplicate${skippedEmails.length > 1 ? 's' : ''} skipped).`;
        } else {
          msg += ` (${skippedEmails.length} duplicate${skippedEmails.length > 1 ? 's' : ''} skipped).`;
        }
      }

      return NextResponse.json({
        message: msg,
        count: createdContacts.length,
        contacts: createdContacts,
        detectedEmails: emailsList
      });
    }

    // ── Route B: parse pasted job-opening text for all embedded emails ───────
    if (!text || !text.trim()) {
      return NextResponse.json(
        { error: 'Please provide text to parse or a manual email address.' },
        { status: 400 }
      );
    }

    const cleanInputText = normalizeTextForEmailExtraction(text);
    const uniqueEmails = extractEmailsFromText(cleanInputText);

    if (uniqueEmails.length === 0) {
      return NextResponse.json({
        message: 'No email addresses were found in the pasted text.',
        count: 0,
        contacts: [],
      });
    }

    // We are skipping the MX record check during upload because parallel DNS lookups
    // often cause timeouts and falsely drop valid emails.
    const validEmails = uniqueEmails;
    const invalidCount = 0;

    // Fast bulk check for duplicate emails already saved in the database (case-insensitive)
    const emailRegexList = validEmails.map(e => new RegExp(`^${e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));
    const existingContacts = await Contact.find({ email: { $in: emailRegexList } }, { email: 1, status: 1 }).lean();
    
    // Locked emails (already generated drafts, in-flight sending, or sent) are preserved
    const lockedEmails = new Set(
      existingContacts
        .filter((c: any) => c.status && c.status !== 'extracted' && c.status !== 'failed')
        .map((c: any) => c.email.toLowerCase())
    );
    
    const nonDuplicateEmails = validEmails.filter(e => !lockedEmails.has(e.toLowerCase()));
    const duplicateCount = validEmails.length - nonDuplicateEmails.length;

    if (nonDuplicateEmails.length === 0) {
      return NextResponse.json({
        message: validEmails.length === 1 
          ? 'This email address is already in an active draft or sent state.'
          : 'All extracted email addresses are already in active draft or sent state (skipped duplicates).',
        count: 0,
        contacts: [],
      });
    }

    let extractionDataArray = [];

    if (combineEmails && nonDuplicateEmails.length > 1) {
      extractionDataArray.push({
        email: nonDuplicateEmails.join(', '),
        rawContext: cleanInputText.trim(),
        clusterId: 0,
        name: '',
        company: '',
        role: ''
      });
    } else {
      extractionDataArray = partitionEmailContexts(cleanInputText, nonDuplicateEmails);
    }

    if (body.prepareBatch) {
      return NextResponse.json({
        message: `Prepared ${extractionDataArray.length} items for batch processing.`,
        batchData: extractionDataArray,
        detectedEmails: nonDuplicateEmails
      });
    }

    // BULK AI EXTRACTION OF NAMES AND COMPANIES
    const profile = await Profile.findOne({});
    const candidateBio = profile?.bio || 'Software Engineer with experience in web and software development.';
    const candidateTargetRole = profile?.targetRole || 'Software Engineer';
    const candidateTracks = (profile?.resumeTemplates || [])
      .map((t: any) => t.roleCategory || t.name)
      .filter(Boolean)
      .join(', ');
    let aiFailed = false;

    console.log(`[Parse-Text] 🤖 Invoking AI text extraction for ${extractionDataArray.length} candidate leads. Primary AI: ${(primaryAI || 'openrouter').toUpperCase()}...`);

    try {
      const prompt = `You are a data extraction assistant. Extract the recruiter's Name, the Company Name, and the primary Target Job Role the candidate is applying for from their text context.
IMPORTANT: Extract the EXACT primary job title posted (e.g. "Full Stack Developer Intern", "Associate Software Engineer Trainee", "Software Engineer", "Backend Developer"). PRESERVE internship, trainee, and entry-level terms: if the posting mentions "Intern", "Internship", "Trainee", or "Associate", you MUST include "Intern" or "Trainee" in the role title (e.g. "Full Stack Developer Intern", "SDE Intern"). NEVER drop or omit "Intern" or "Trainee". The Target Job Role MUST be an engineering or design candidate role. Do not confuse the recruiter's job title (e.g. "HR", "Recruiter", "Talent Acquisition") with the Target Job Role. NEVER extract HR, Recruiter, Talent Acquisition, or Sourcing titles as the Target Job Role. If the text only mentions the recruiter's title and no specific target role, leave the target role blank ("").
CRITICAL ROLE TITLE PURITY CONSTRAINTS:
- NEVER prepend field labels like "Role -", "Role:", "Position -", "Position:", "Job Title:", or "Designation:" to the role title. Output strictly the clean title (e.g. "Junior AI Engineer", NEVER "Role - Junior AI Engineer").
- NEVER extract academic qualifications, applicant eligibility descriptors (such as bare degree, student, graduate, or fresher labels lacking an occupational title noun), or standalone department/discipline names (abstract practice or field names without an actual job title noun like "Engineer", "Developer", "Intern", "Analyst", "Designer", or "Manager") as the Target Job Role. If no valid hiring job title exists, leave the role empty ("").
- Target Job Role MUST be a concise occupational job title noun phrase (typically 1 to 6 words) sourced from the opening headline or explicit role headers (such as "Position:", "Role:", or "Hiring:"). NEVER extract skill requirement bullets, proficiency clauses, or responsibility sentences (e.g. phrases mentioning "understanding", "knowledge", "familiarity", "experience", "skills", "concepts", or "ability") as the Target Job Role.
- Ensure proper word spacing between distinct title words (never fuse adjacent TitleCase words together without spaces when line breaks or formatting join words). Preserve genuine technical proper nouns (like JavaScript, TypeScript, DevOps, GraphQL).
- NEVER append hiring noise, employment terms, or joining tags to the role title (e.g. NEVER include "- Entry Level Role", "- Immediate Joiner", "- Remote", "- Full Time", "- 2024 Batch"). If the post states "Full Stack Intern - Entry Level Role", extract strictly "Full Stack Intern".
- If the posting lists a specialization track separated by a hyphen (e.g. "Engineering Intern - Applied AI Agents"), format the specialization in clean parentheses: "Engineering Intern (Applied AI Agents)" so subject lines remain clean and readable.
For "name", extract ONLY an individual recruiter or hiring manager's personal name explicitly written in the text (e.g. "Priya", "Alex Mercer"). NEVER use generic organizational, team, or department labels (such as "Talent Acquisition Team", "Recruitment Team", "HR Team", "Hiring Team", "People Operations", or "Staffing Desk") as a personal name. If no personal name is written in the text body, NEVER guess, slice, or infer a name from public free email handles (such as @gmail.com, @yahoo.com, @outlook.com, @hotmail.com, @icloud.com) or alphanumeric usernames—always return "Hiring Team" for those. You may infer "Jane Doe" / "Rahul K" from a separated firstname.lastname or firstname.initial prefix ONLY on corporate/company domains; otherwise use "Hiring Team". If a company is missing, infer it ONLY from corporate/business email domains (e.g., john@acme.com -> "Acme").
CRITICAL: NEVER infer or use generic public email providers (such as Gmail, Yahoo, Outlook, Hotmail, iCloud, Proton) as the company name. If a lead uses @gmail.com (e.g. marktomake24@gmail.com) and no company is explicitly mentioned in the text, you MUST leave the company as empty string (""). NEVER output "Gmail", "Google", "Yahoo", or "Outlook" as the company name.

CANDIDATE PROFILE FOR ROLE MATCHING:
- Target Job Role: ${candidateTargetRole}
${candidateTracks ? `- Relevant Resume Tracks: ${candidateTracks}\n` : ''}- Background & Skills: ${candidateBio}

CRITICAL MULTI-ROLE SELECTION RULE:
- ONLY extract roles actually advertised in DATA. When a posting advertises a single specific opening (even if its discipline differs from the candidate's profile target role), extract that advertised role verbatim - NEVER substitute or copy the CANDIDATE PROFILE Target Job Role when it does not appear in DATA.
When a job announcement, hiring list, or context mentions MULTIPLE open positions, job tracks, or vacancies:
1. NEVER blindly default to the first title in the list.
2. Dynamically analyze ALL candidate roles found in the context against the provided CANDIDATE PROFILE (Target Job Role, Relevant Resume Tracks, Background & Skills).
3. Select the SINGLE role that has the highest semantic, technical, and domain alignment with the candidate profile:
   - Identify the candidate's core domain from their target role and background.
   - Prioritize openings directly in the candidate's primary discipline. If no exact match exists, choose the closest technical-adjacent opening (e.g. for software/web developers, prioritize software/web/engineering roles first, followed by technical design or QA over unrelated non-technical vacancies; for designers, prioritize UI/UX or product design).
   - Avoid selecting vacancies from completely unrelated departments (such as sales, marketing, recruiting, or administration) unless that directly aligns with the candidate's stated target role.
4. PRESERVE the exact title formatting and seniority level (Intern, Trainee, Junior, Associate, Senior, Lead) as written in the posting for that matched role, stripping only vacancy count annotations like "- 2 Positions" or "(3 openings)".

Return ONLY valid JSON in this exact format:
{
  "results": [
    { "email": "...", "name": "...", "company": "...", "role": "Target Job Role (or empty if none)" }
  ]
}

DATA:
${JSON.stringify(extractionDataArray.map(d => ({ email: d.email, context: d.rawContext })), null, 2)}`;
      const parsed = await generateStructuredData(prompt, true, undefined, primaryAI || 'gemini');
      if (parsed.results && Array.isArray(parsed.results)) {
        console.log(`[Parse-Text] ✅ AI extraction completed! Successfully matched ${parsed.results.length} recruiter/role records.`);
        for (const aiResult of parsed.results) {
          const target = extractionDataArray.find(d => d.email.toLowerCase() === aiResult.email?.toLowerCase()?.trim());
          if (target) {
            if (aiResult.name) target.name = aiResult.name;
            if (aiResult.company && !isGenericCompany(aiResult.company, target.email)) {
              target.company = aiResult.company;
            } else {
              target.company = '';
            }
            if (aiResult.role) {
              target.role = resolveOptimalTargetRole({
                currentRole: sanitizeTargetRole(aiResult.role),
                rawContext: target.rawContext,
                profileTargetRole: candidateTargetRole,
                profileBio: candidateBio,
                resumeTemplates: profile?.resumeTemplates
              });
            }
          }
        }
      }
    } catch (e: any) {
      console.error(`[Parse-Text] ⚠️ AI bulk extraction failed (${e.message}). Falling back to heuristic rule extraction.`);
      aiFailed = true;
    }

    // Harmonize company names and target roles across sibling leads from the same posting cluster
    harmonizeClusterExtractedData(extractionDataArray, candidateTargetRole);

    const contactsCreatedOrUpdated = [];
    for (const data of extractionDataArray) {
      try {
        const rawComp = (data.company || '').trim();
        const validComp = !isGenericCompany(rawComp, data.email) ? rawComp : '';
        const inferredComp = inferCompanyFromEmail(data.email, validComp);
        const finalComp = inferredComp !== 'your company' ? inferredComp : validComp;
        const optimalRole = resolveOptimalTargetRole({
          currentRole: data.role,
          rawContext: data.rawContext,
          profileTargetRole: candidateTargetRole,
          profileBio: candidateBio,
          resumeTemplates: profile?.resumeTemplates
        });
        const escapedEmail = data.email.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        let contact = await Contact.findOne({ email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') } });

        const resolvedName = resolveRecruiterName(data.name, data.email, data.rawContext);

        if (contact) {
          if (contact.status === 'extracted' || contact.status === 'failed') {
            contact.rawContext = data.rawContext || contact.rawContext;
            if (finalComp) contact.company = finalComp;
            if (optimalRole) contact.role = optimalRole;
            if (isPersonalRecruiterName(resolvedName) || !contact.name || !isPersonalRecruiterName(contact.name)) {
              contact.name = resolvedName;
            }
            await contact.save();
            contactsCreatedOrUpdated.push(contact);
            console.log(`[Parse-Text] 🔄 Updated existing lead: ${data.email} | Name: "${contact.name}" | Company: "${finalComp}" | Role: "${optimalRole}"`);
          } else {
            console.warn(`[Parse-Text] ⏩ Preserving existing contact in '${contact.status}' status: ${data.email}`);
          }
        } else {
          contact = await Contact.create({
            email: data.email,
            name: resolvedName,
            company: finalComp,
            role: optimalRole,
            rawContext: data.rawContext,
            status: 'extracted',
            extractedAt: new Date()
          });
          contactsCreatedOrUpdated.push(contact);
          console.log(`[Parse-Text] 💾 Lead saved: ${data.email} | Name: "${resolvedName}" | Company: "${inferredComp}" | Role: "${optimalRole || 'Unspecified'}" [Source: ${aiFailed ? 'Heuristic Rule Fallback' : 'AI Extracted'}]`);
        }
      } catch (err: any) {
        if (err.code === 11000) {
          console.warn(`[Parse-Text] ⏩ Skipping duplicate email during creation: ${data.email}`);
        } else {
          console.error(`[Parse-Text] ❌ Error saving contact (${data.email}):`, err.message);
          throw err;
        }
      }
    }

    await updateOutboundStatusMarkdown();

    let message = `Saved ${nonDuplicateEmails.length} new contact${nonDuplicateEmails.length === 1 ? '' : 's'}.`;
    let skippedMsgs = [];
    if (invalidCount > 0) skippedMsgs.push(`${invalidCount} invalid`);
    if (duplicateCount > 0) skippedMsgs.push(`${duplicateCount} duplicate${duplicateCount > 1 ? 's' : ''}`);
    
    if (skippedMsgs.length > 0) {
      if (nonDuplicateEmails.length === 0) {
        message = `No new contacts found (${skippedMsgs.join(', ')} skipped).`;
      } else {
        message += ` (${skippedMsgs.join(', ')} skipped).`;
      }
    }

    return NextResponse.json({
      message: aiFailed 
        ? `Extracted ${extractionDataArray.length} email(s) (AI parsing skipped)` 
        : message,
      count: nonDuplicateEmails.length,
      contacts: contactsCreatedOrUpdated,
      detectedEmails: nonDuplicateEmails,
    });
  } catch (error: any) {
    console.error('Error in manual text parser:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to parse text' },
      { status: 500 }
    );
  }
}
