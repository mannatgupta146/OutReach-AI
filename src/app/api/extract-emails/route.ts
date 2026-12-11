import { NextRequest, NextResponse } from 'next/server';
import { PDFParse } from 'pdf-parse';
import { generateStructuredData } from '@/lib/ai';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import Profile from '@/models/Profile';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';
import { sanitizeTargetRole, inferCompanyFromEmail, isGenericCompany, normalizeTextForEmailExtraction, extractEmailsFromText, resolveOptimalTargetRole, partitionEmailContexts, harmonizeClusterExtractedData, resolveRecruiterName } from '@/lib/roleUtils';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const formData = await req.formData();
    const file = formData.get('file') as File;
    const primaryAI = (formData.get('primaryAI') as 'gemini' | 'mistral' | 'groq' | 'openrouter' | 'cohere') || 'gemini';

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = new Uint8Array(bytes);

    // Parse PDF text
    const parser = new PDFParse(buffer);
    const pdfData = await parser.getText();
    const text = pdfData.text;

    if (!text || text.trim().length === 0) {
      return NextResponse.json({ error: 'PDF content is empty or unreadable' }, { status: 400 });
    }

    const cleanInputText = normalizeTextForEmailExtraction(text);
    const uniqueEmails = extractEmailsFromText(cleanInputText);

    if (uniqueEmails.length === 0) {
      return NextResponse.json({
        message: 'No email addresses found in the PDF.',
        count: 0,
        contacts: []
      });
    }

    // We are skipping the MX record check during PDF upload because doing 50 parallel DNS lookups
    // often causes timeouts and falsely drops valid emails. Simple regex deduplication is safer.
    const validEmails = uniqueEmails;
    const invalidCount = 0;

    // Fast bulk check for duplicate emails already saved in the database (case-insensitive)
    const emailRegexList = validEmails.map(e => new RegExp(`^${e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));
    const existingContacts = await Contact.find({ email: { $in: emailRegexList } }, { email: 1 }).lean();
    const existingEmails = new Set(existingContacts.map((c: any) => c.email.toLowerCase()));
    
    const nonDuplicateEmails = validEmails.filter(e => !existingEmails.has(e.toLowerCase()));
    const duplicateCount = validEmails.length - nonDuplicateEmails.length;

    if (nonDuplicateEmails.length === 0) {
      return NextResponse.json({
        message: `Extracted ${validEmails.length} email(s), but all of them already exist in your workspace (skipped duplicates).`,
        count: 0,
        contacts: []
      });
    }

    const extractionDataArray = partitionEmailContexts(cleanInputText, nonDuplicateEmails);

    const prepareBatch = formData.get('prepareBatch') === 'true';

    if (prepareBatch) {
      return NextResponse.json({
        message: `Found ${uniqueEmails.length} emails. Prepared ${extractionDataArray.length} unique items for batch processing.`,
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
If the text lists MULTIPLE open positions or vacancies:
NEVER blindly pick the first role in the list. You MUST compare all listed roles against the CANDIDATE PROFILE above and dynamically select the single best matching role that aligns with the candidate's core technical discipline and target role. Preserve the exact role title and seniority (e.g. Intern, Trainee, Junior, Senior) as written in the text.

Return ONLY valid JSON in this exact format:
{
  "results": [
    { "email": "...", "name": "...", "company": "...", "role": "Target Job Role (or empty if none)" }
  ]
}

DATA:
${JSON.stringify(extractionDataArray.map(d => ({ email: d.email, context: d.rawContext })), null, 2)}`;

      console.log(`[PDF-Extractor] 🤖 Querying AI extraction for ${extractionDataArray.length} items from PDF text. Primary AI: ${primaryAI.toUpperCase()}...`);
      const parsed = await generateStructuredData(prompt, true, undefined, primaryAI);
      if (parsed.results && Array.isArray(parsed.results)) {
        console.log(`[PDF-Extractor] ✅ AI extraction completed! Matched ${parsed.results.length} lead records.`);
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
      console.error(`[PDF-Extractor] ⚠️ AI bulk extraction failed during PDF upload (${e.message}). Falling back to heuristic email domain parsing.`);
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
        const resolvedName = resolveRecruiterName(data.name, data.email, data.rawContext);
        const contact = await Contact.create({
          email: data.email,
          name: resolvedName,
          company: finalComp,
          role: optimalRole,
          rawContext: data.rawContext,
          status: 'extracted',
          extractedAt: new Date()
        });
        contactsCreatedOrUpdated.push(contact);
        console.log(`[PDF-Extractor] 💾 Lead saved: ${data.email} | Name: "${resolvedName}" | Company: "${inferredComp}" | Role: "${optimalRole || 'Unspecified'}" [Source: ${aiFailed ? 'Heuristic Rule Fallback' : 'AI Extracted'}]`);
      } catch (err: any) {
        if (err.code === 11000) {
          console.warn(`[PDF-Extractor] ⏩ Skipping duplicate email during creation: ${data.email}`);
        } else {
          console.error(`[PDF-Extractor] ❌ Error saving contact (${data.email}):`, err.message);
          throw err;
        }
      }
    }

    // Update markdown status tracker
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
        : `Extracted ${extractionDataArray.length} email(s) successfully.`,
      count: extractionDataArray.length,
      contacts: contactsCreatedOrUpdated
    });

  } catch (error: any) {
    console.error('Error in PDF parsing:', error);
    return NextResponse.json({ error: error.message || 'Failed to parse PDF' }, { status: 500 });
  }
}
