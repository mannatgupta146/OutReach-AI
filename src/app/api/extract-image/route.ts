import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import Profile from '@/models/Profile';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';
import { extractFromImage } from '@/lib/ai';
import { sanitizeTargetRole, isGenericCompany, normalizeTextForEmailExtraction, resolveOptimalTargetRole, resolveRecruiterName, isPersonalRecruiterName } from '@/lib/roleUtils';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const formData = await req.formData();
    const file = formData.get('file') as File;
    const primaryAI = (formData.get('primaryAI') as 'gemini' | 'mistral' | 'groq' | 'openrouter' | 'cohere') || 'gemini';

    if (!file) {
      return NextResponse.json({ error: 'No image file uploaded' }, { status: 400 });
    }

    // Convert file to base64
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const base64Image = buffer.toString('base64');
    const mimeType = file.type || 'image/png';

    const profile = await Profile.findOne({});
    const candidateBio = profile?.bio || 'Software Engineer with experience in web and software development.';
    const candidateTargetRole = profile?.targetRole || 'Software Engineer';
    const candidateTracks = (profile?.resumeTemplates || [])
      .map((t: any) => t.roleCategory || t.name)
      .filter(Boolean)
      .join(', ');

    console.log(`[Extract-Image] 📷 Image uploaded for OCR extraction (${(base64Image.length * 0.75 / 1024).toFixed(1)} KB, MIME: ${mimeType}). Primary AI: ${primaryAI.toUpperCase()}`);

    // Call AI vision model
    let parsed: any = {};
    try {
      const prompt = `Perform OCR on this image. Identify and extract all email addresses visible in the image. For each email address found, extract the corresponding context (company name, recruiter name, target job role the candidate is applying for, and any surrounding job description details). IMPORTANT: Extract the EXACT primary job title posted (e.g. "Full Stack Developer Intern", "Software Engineer"). PRESERVE internship, trainee, and entry-level terms: if the image mentions "Intern", "Internship", "Trainee", or "Associate", you MUST include "Intern" or "Trainee" in the role title (e.g. "Full Stack Developer Intern"). NEVER drop or omit "Intern" or "Trainee". If the image mentions MULTIPLE emails for the SAME job posting (e.g. "send to hr@company.com and cc person@company.com"), COMBINE them into a single comma-separated string in the email field instead of returning them as separate leads. Do not confuse the recruiter's job title (e.g. "HR", "Recruiter", "Talent Acquisition") with the Target Job Role. The Target Job Role MUST be an engineering or design candidate role. NEVER extract HR, Recruiter, Talent Acquisition, or Sourcing titles as the Target Job Role. If the image only mentions the recruiter's title and no specific target role, leave the target role blank ("").
CRITICAL ROLE TITLE PURITY CONSTRAINTS:
- NEVER prepend field labels like "Role -", "Role:", "Position -", "Position:", "Job Title:", or "Designation:" to the role title. Output strictly the clean title (e.g. "Junior AI Engineer", NEVER "Role - Junior AI Engineer").
- NEVER extract academic qualifications, applicant eligibility descriptors (such as bare degree, student, graduate, or fresher labels lacking an occupational title noun), or standalone department/discipline names (abstract practice or field names without an actual job title noun like "Engineer", "Developer", "Intern", "Analyst", "Designer", or "Manager") as the Target Job Role. If no valid hiring job title exists, leave the role empty ("").
- Target Job Role MUST be a concise occupational job title noun phrase (typically 1 to 6 words) sourced from the opening headline or explicit role headers (such as "Position:", "Role:", or "Hiring:"). NEVER extract skill requirement bullets, proficiency clauses, or responsibility sentences (e.g. phrases mentioning "understanding", "knowledge", "familiarity", "experience", "skills", "concepts", or "ability") as the Target Job Role.
- Ensure proper word spacing between distinct title words (never fuse adjacent TitleCase words together without spaces when line breaks or OCR join words). Preserve genuine technical proper nouns (like JavaScript, TypeScript, DevOps, GraphQL).
- NEVER append hiring noise, employment terms, or joining tags to the role title (e.g. NEVER include "- Entry Level Role", "- Immediate Joiner", "- Remote", "- Full Time", "- 2024 Batch"). If the post states "Full Stack Intern - Entry Level Role", extract strictly "Full Stack Intern".
- If the posting lists a specialization track separated by a hyphen (e.g. "Engineering Intern - Applied AI Agents"), format the specialization in clean parentheses: "Engineering Intern (Applied AI Agents)" so subject lines remain clean and readable.
For "name", extract ONLY an individual recruiter or hiring manager's personal name explicitly visible in the image text (e.g. "Priya", "Alex Mercer"). NEVER use generic organizational, team, or department labels (such as "Talent Acquisition Team", "Recruitment Team", "HR Team", "Hiring Team", "People Operations", or "Staffing Desk") as a personal name. If no personal name is visible in the text body, NEVER guess, slice, or infer a name from public free email handles (such as @gmail.com, @yahoo.com, @outlook.com, @hotmail.com, @icloud.com) or alphanumeric usernames—always return "Hiring Team" for those. You may infer "Jane Doe" / "Rahul K" from a separated firstname.lastname or firstname.initial prefix ONLY on corporate/company domains; otherwise use "Hiring Team".
CRITICAL: NEVER infer or output generic public email providers (such as Gmail, Yahoo, Outlook, Hotmail, iCloud, Proton) as the company name. If a lead uses @gmail.com and no company is mentioned in the image, leave the company field blank ("").

CANDIDATE PROFILE FOR ROLE MATCHING:
- Target Job Role: ${candidateTargetRole}
${candidateTracks ? `- Relevant Resume Tracks: ${candidateTracks}\n` : ''}- Background & Skills: ${candidateBio}

CRITICAL MULTI-ROLE SELECTION RULE:
- ONLY extract roles actually advertised in the image. When the posting advertises a single specific opening (even if its discipline differs from the candidate's profile target role), extract that advertised role verbatim - NEVER substitute or copy the CANDIDATE PROFILE Target Job Role when it does not appear in the image.
If the image lists MULTIPLE open positions or vacancies:
NEVER blindly pick the first role in the list. You MUST compare all listed roles against the CANDIDATE PROFILE above and dynamically select the single best matching role that aligns with the candidate's core technical discipline and target role. Preserve the exact role title and seniority (e.g. Intern, Trainee, Junior, Senior) as written in the image.

Return the extracted details in JSON format exactly matching this structure: { "leads": [ { "email": "string (comma-separated if multiple for same job)", "company": "string (optional)", "name": "string (optional)", "role": "string (Target Job Role, or empty string)", "rawContext": "string (all text/job context associated with this lead)" } ] }. Ensure the JSON is valid and well-formatted.`;
      parsed = await extractFromImage(base64Image, mimeType, prompt, true, primaryAI);
      console.log(`[Extract-Image] ✅ Vision extraction completed! Detected ${parsed?.leads?.length || 0} lead record(s) in image.`);
    } catch (e: any) {
      console.error(`[Extract-Image] ❌ Vision extraction failed: ${e.message}`);
      return NextResponse.json({ error: e.message || 'Vision extraction failed' }, { status: 500 });
    }

    const leads = parsed?.leads || [];

    if (leads.length === 0) {
      console.warn('[Extract-Image] ⚠️ No recruiter email addresses were found in image OCR output.');
      return NextResponse.json({
        message: 'No recruiter email addresses were detected in the image.',
        count: 0,
        contacts: []
      });
    }

    const contactsCreatedOrUpdated = [];
    let newCount = 0;
    let duplicateCount = 0;

    for (const lead of leads) {
      if (!lead.email || !lead.email.includes('@')) continue;

      // Clean up emails (remove trailing punctuation like periods from sentences, but keep valid commas if multiple)
      const email = lead.email
        .split(',')
        .map((e: string) => normalizeTextForEmailExtraction(e).trim().replace(/[.,;:]+$/, ''))
        .filter((e: string) => e.includes('@'))
        .join(', ');

      if (!email) continue;

      const rawContext = normalizeTextForEmailExtraction(typeof lead.rawContext === 'object' ? JSON.stringify(lead.rawContext) : String(lead.rawContext || ''));
      const resolvedName = resolveRecruiterName(lead.name, email, rawContext);
      const rawComp = lead.company || '';
      const company = !isGenericCompany(rawComp, email) ? rawComp.trim() : '';
      const optimalRole = resolveOptimalTargetRole({
        currentRole: lead.role,
        rawContext,
        profileTargetRole: candidateTargetRole,
        profileBio: candidateBio,
        resumeTemplates: profile?.resumeTemplates
      });
      const role = optimalRole || '';

      const escapedEmail = email.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      let contact = await Contact.findOne({ email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') } });

      if (contact) {
        duplicateCount++;
        // Update context & parsed fields
        contact.rawContext = rawContext || contact.rawContext;
        if (isPersonalRecruiterName(resolvedName) || !contact.name || !isPersonalRecruiterName(contact.name)) {
          contact.name = resolvedName;
        }
        if (company) contact.company = company;
        if (role) contact.role = role;
        if (contact.status === 'failed') {
          contact.status = 'extracted';
        }
        await contact.save();
      } else {
        newCount++;
        // Create new contact
        contact = await Contact.create({
          email,
          rawContext,
          name: resolvedName,
          company,
          role,
          status: 'extracted',
          extractedAt: new Date()
        });
      }
      console.log(`[Extract-Image] 💾 Lead ${contact.isNew ? 'created' : 'updated'}: ${email} | Name: "${resolvedName}" | Company: "${company}" | Role: "${role || 'Unspecified'}"`);
      contactsCreatedOrUpdated.push(contact);
    }

    // Update status tracking markdown
    await updateOutboundStatusMarkdown();
    console.log(`[Extract-Image] 🏁 Vision import complete: ${newCount} new leads, ${duplicateCount} updated/duplicate.`);

    let message = `Saved ${newCount} new contact${newCount === 1 ? '' : 's'}.`;
    if (duplicateCount > 0) {
      if (newCount === 0) {
        message = `No new contacts found (${duplicateCount} duplicate${duplicateCount > 1 ? 's' : ''} skipped).`;
      } else {
        message += ` (${duplicateCount} duplicate${duplicateCount > 1 ? 's' : ''} skipped).`;
      }
    }

    return NextResponse.json({
      message,
      count: newCount,
      contacts: contactsCreatedOrUpdated
    });

  } catch (error: any) {
    console.error('Error in Image parsing:', error);
    return NextResponse.json({ error: error.message || 'Failed to parse image' }, { status: 500 });
  }
}
