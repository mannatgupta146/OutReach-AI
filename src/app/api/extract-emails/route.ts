import { NextRequest, NextResponse } from 'next/server';
import { PDFParse } from 'pdf-parse';
import { generateStructuredData } from '@/lib/ai';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';
import { validateEmailExistence } from '@/lib/validateEmail';
import { sanitizeTargetRole, inferCompanyFromEmail, isGenericCompany, formatRecruiterName } from '@/lib/roleUtils';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const formData = await req.formData();
    const file = formData.get('file') as File;
    const primaryAI = (formData.get('primaryAI') as 'gemini' | 'mistral' | 'groq' | 'openrouter') || 'gemini';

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

    // Regex to match email addresses
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const foundEmails = text.match(emailRegex) || [];
    
    // Deduplicate emails case-insensitively while preserving original casing (e.g. Shruti.n@myfrido.com)
    const uniqueEmailsMap = new Map<string, string>();
    for (const e of foundEmails) {
      const trimmed = e.trim();
      const lower = trimmed.toLowerCase();
      if (!uniqueEmailsMap.has(lower)) {
        uniqueEmailsMap.set(lower, trimmed);
      }
    }
    const uniqueEmails = Array.from(uniqueEmailsMap.values());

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

    const lowerText = text.toLowerCase();
    // Map emails to their first index in the text to sort them by appearance
    const emailOccurrences = nonDuplicateEmails
      .map(e => ({ email: e, index: lowerText.indexOf(e.toLowerCase()) }))
      .filter(occ => occ.index !== -1)
      .sort((a, b) => a.index - b.index);

    const extractionDataArray = [];

    for (let i = 0; i < emailOccurrences.length; i++) {
      const current = emailOccurrences[i];
      const prev = i > 0 ? emailOccurrences[i - 1] : null;
      const next = i < emailOccurrences.length - 1 ? emailOccurrences[i + 1] : null;

      let start = prev ? prev.index + prev.email.length : 0;
      let end = next ? next.index : text.length;

      // Bounded window with generous bounds (up to 4000 characters before the email)
      // so full job descriptions, titles (including "Intern", "Trainee"), and requirements at the top of posts are never cut off.
      const boundedStart = Math.max(start, current.index - 4000);
      const boundedEnd = Math.min(end, current.index + current.email.length + 2000);

      let rawContext = text.substring(boundedStart, boundedEnd).trim();
      if (!rawContext) rawContext = text.trim();

      extractionDataArray.push({
        email: current.email,
        rawContext,
        name: '',
        company: '',
        role: ''
      });
    }

    const prepareBatch = formData.get('prepareBatch') === 'true';

    if (prepareBatch) {
      return NextResponse.json({
        message: `Found ${foundEmails.length} emails. Prepared ${extractionDataArray.length} unique items for batch processing.`,
        batchData: extractionDataArray,
        detectedEmails: nonDuplicateEmails
      });
    }

    // BULK AI EXTRACTION OF NAMES AND COMPANIES
    let aiFailed = false;
    try {
      const prompt = `You are a data extraction assistant. Extract the recruiter's Name, the Company Name, and the primary Target Job Role the candidate is applying for from their text context.
IMPORTANT: Extract the EXACT primary job title posted (e.g. "Full Stack Developer Intern", "Associate Software Engineer Trainee", "Software Engineer", "Backend Developer"). PRESERVE internship, trainee, and entry-level terms: if the posting mentions "Intern", "Internship", "Trainee", or "Associate", you MUST include "Intern" or "Trainee" in the role title (e.g. "Full Stack Developer Intern", "SDE Intern"). NEVER drop or omit "Intern" or "Trainee". The Target Job Role MUST be an engineering candidate role. Do not confuse the recruiter's job title (e.g. "HR", "Recruiter", "Talent Acquisition") with the Target Job Role. NEVER extract HR, Recruiter, Talent Acquisition, or Sourcing titles as the Target Job Role. If the text only mentions the recruiter's title and no specific target role, leave the target role blank ("").
If a name is missing, use "Hiring Team". If a company is missing, infer it ONLY from corporate/business email domains (e.g., john@acme.com -> "Acme").
CRITICAL: NEVER infer or use generic public email providers (such as Gmail, Yahoo, Outlook, Hotmail, iCloud, Proton) as the company name. If a lead uses @gmail.com (e.g. marktomake24@gmail.com) and no company is explicitly mentioned in the text, you MUST leave the company as empty string (""). NEVER output "Gmail", "Google", "Yahoo", or "Outlook" as the company name.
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
            if (aiResult.role) target.role = sanitizeTargetRole(aiResult.role);
          }
        }
      }
    } catch (e: any) {
      console.error(`[PDF-Extractor] ⚠️ AI bulk extraction failed during PDF upload (${e.message}). Falling back to heuristic email domain parsing.`);
      aiFailed = true;
    }

    const contactsCreatedOrUpdated = [];
    for (const data of extractionDataArray) {
      try {
        const rawComp = (data.company || '').trim();
        const validComp = !isGenericCompany(rawComp, data.email) ? rawComp : '';
        const inferredComp = inferCompanyFromEmail(data.email, validComp);
        const finalComp = inferredComp !== 'your company' ? inferredComp : validComp;
        const contact = await Contact.create({
          email: data.email,
          name: formatRecruiterName(data.name),
          company: finalComp,
          role: sanitizeTargetRole(data.role),
          rawContext: data.rawContext,
          status: 'extracted',
          extractedAt: new Date()
        });
        contactsCreatedOrUpdated.push(contact);
        console.log(`[PDF-Extractor] 💾 Lead saved: ${data.email} | Name: "${data.name || 'Hiring Team'}" | Company: "${inferredComp}" | Role: "${data.role || 'Unspecified'}" [Source: ${aiFailed ? 'Heuristic Rule Fallback' : 'AI Extracted'}]`);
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
