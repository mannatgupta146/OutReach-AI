import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import Profile from '@/models/Profile';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';
import { generateStructuredData } from '@/lib/ai';
import { sanitizeTargetRole, inferCompanyFromEmail, isGenericCompany, resolveOptimalTargetRole, harmonizeClusterExtractedData, resolveRecruiterName, isPersonalRecruiterName } from '@/lib/roleUtils';

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const { batch, primaryAI } = body;

    if (!batch || !Array.isArray(batch) || batch.length === 0) {
      console.warn('[Process-Batch] ⚠️ Rejected request: Invalid or empty batch payload.');
      return NextResponse.json({ error: 'Invalid batch data' }, { status: 400 });
    }

    const selectedAI = (primaryAI || 'gemini').toUpperCase();
    console.log(`[Process-Batch] 🚀 Starting batch processing of ${batch.length} leads. Selected AI: ${selectedAI}`);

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
      console.log(`[Process-Batch] 🤖 Querying AI bulk extraction for ${batch.length} lead items...`);
      const prompt = `You are a data extraction assistant. Extract the recruiter's Name, the Company Name, and the Target Job Role the candidate is applying for from their text context.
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
${JSON.stringify(batch.map((d: any) => ({ email: d.email, context: d.rawContext })), null, 2)}`;
      
      const parsed = await generateStructuredData(prompt, true, undefined, primaryAI || 'gemini');
      if (parsed.results && Array.isArray(parsed.results)) {
        console.log(`[Process-Batch] ✅ AI extraction completed! Successfully matched ${parsed.results.length} lead records.`);
        for (const aiResult of parsed.results) {
          const target = batch.find((d: any) => d.email.toLowerCase() === aiResult.email?.toLowerCase()?.trim());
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
      } else {
        console.warn('[Process-Batch] ⚠️ AI returned empty results array. Proceeding with heuristic fallback.');
      }
    } catch (e: any) {
      console.error(`[Process-Batch] ⚠️ AI bulk extraction failed (${e.message}). Falling back to deterministic heuristic parsing (email domain inference & name regex).`);
      aiFailed = true;
    }

    // Harmonize company names and target roles across sibling leads from the same posting cluster
    harmonizeClusterExtractedData(batch, candidateTargetRole);

    const contactsCreatedOrUpdated = [];
    for (const data of batch) {
      try {
        let finalCompany = (data.company || '').trim();
        let companyInferred = false;
        if (!finalCompany || isGenericCompany(finalCompany, data.email)) {
          const inferred = inferCompanyFromEmail(data.email, finalCompany);
          finalCompany = inferred !== 'your company' ? inferred : '';
          companyInferred = Boolean(finalCompany);
        }

        const finalName = resolveRecruiterName(data.name, data.email, data.rawContext);
        const nameInferred = !isPersonalRecruiterName(data.name) && isPersonalRecruiterName(finalName);

        const optimalRole = resolveOptimalTargetRole({
          currentRole: data.role,
          rawContext: data.rawContext,
          profileTargetRole: candidateTargetRole,
          profileBio: candidateBio,
          resumeTemplates: profile?.resumeTemplates
        });
        const finalRole = optimalRole || '';

        const escapedEmail = data.email.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        let contact = await Contact.findOne({ email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') } });

        if (contact) {
          if (contact.status === 'extracted' || contact.status === 'failed') {
            contact.rawContext = data.rawContext || contact.rawContext;
            if (finalCompany) contact.company = finalCompany;
            if (finalRole) contact.role = finalRole;
            if (isPersonalRecruiterName(finalName) || !contact.name || !isPersonalRecruiterName(contact.name)) {
              contact.name = finalName;
            }
            await contact.save();
            contactsCreatedOrUpdated.push(contact);
            console.log(`[Process-Batch] 🔄 Updated existing lead: ${data.email} | Name: "${contact.name}" | Company: "${finalCompany}" | Role: "${finalRole}"`);
          } else {
            console.warn(`[Process-Batch] ⏩ Preserving existing contact in '${contact.status}' status: ${data.email}`);
          }
        } else {
          contact = await Contact.create({
            email: data.email,
            name: finalName,
            company: finalCompany,
            role: finalRole,
            rawContext: data.rawContext,
            status: 'extracted',
            extractedAt: new Date()
          });
          contactsCreatedOrUpdated.push(contact);
          const sourceTag = aiFailed ? 'Heuristic Rule Fallback' : (nameInferred || companyInferred ? 'AI + Heuristic' : 'AI Extracted');
          console.log(`[Process-Batch] 💾 Lead saved: ${data.email} | Name: "${finalName}" | Company: "${finalCompany}" | Role: "${finalRole}" [Source: ${sourceTag}]`);
        }
      } catch (err: any) {
        if (err.code === 11000) {
          console.warn(`[Process-Batch] ⏩ Skipping duplicate email already in database: ${data.email}`);
        } else {
          console.error(`[Process-Batch] ❌ Error saving contact (${data.email}):`, err.message);
          throw err;
        }
      }
    }

    await updateOutboundStatusMarkdown();
    console.log(`[Process-Batch] 🏁 Batch complete! Successfully saved ${contactsCreatedOrUpdated.length}/${batch.length} leads. (AI Status: ${aiFailed ? 'FAILED (Heuristic Fallback Used)' : 'SUCCESS'})`);

    return NextResponse.json({
      message: aiFailed ? 'Batch processed (AI skipped - heuristic fallback applied)' : 'Batch processed successfully with AI',
      count: contactsCreatedOrUpdated.length,
      contacts: contactsCreatedOrUpdated,
    });
  } catch (error: any) {
    console.error('[Process-Batch] ❌ Fatal error in process-batch handler:', error.message);
    return NextResponse.json(
      { error: error.message || 'Failed to process batch' },
      { status: 500 }
    );
  }
}
