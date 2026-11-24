import { NextRequest, NextResponse } from 'next/server';
import { generateText } from '@/lib/ai';
import { deduplicateEmailBody, stripDiacriticsAndAccents, stripPreConjunctionCommas } from '@/lib/roleUtils';

/**
 * Sanitizes generated template text:
 * 1. Converts all em-dashes (—), en-dashes (–), and non-breaking hyphens (‑) to standard '-'
 * 2. Removes any leaked prompt instructions, bullet headers, or meta-rule lines.
 * 3. Strips any pre-conjunction commas (e.g. "Kubernetes, and AI/LLM" -> "Kubernetes and AI/LLM").
 */
function cleanGeneratedEmailText(text: string): string {
  if (!text) return '';

  // 1. Unescape any literal \r\n or \n characters, standardize all dashes (—, –, ‑) to standard '-', strip all diacritics, strip commas before and/but, and strip foreign CJK/Cyrillic scripts
  let cleaned = stripPreConjunctionCommas(
    stripDiacriticsAndAccents(
      text
        .replace(/\\r\\n/g, '\n')
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '')
        .replace(/\\t/g, ' ')
        .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, '-')
        .replace(/[\u0400-\u04FF\u4E00-\u9FFF\u3000-\u303F\uFF00-\uFFEF]+/g, '')
    )
  );

  // 2. Strip rule leakage, instruction headers, checklist validation lines, or meta-comments
  const lines = cleaned.split('\n');
  const filtered = lines.map(line => {
    let currentLine = line;
    // Strip standalone or leading paragraph header tags if LLM echoes them e.g. "[Paragraph 1]" or "Paragraph 1:"
    currentLine = currentLine.replace(/^\[(?:Paragraph|First paragraph|Second paragraph|Paragraph 1|Paragraph 2)[^\]]*\]\s*/i, '');
    currentLine = currentLine.replace(/^(?:Paragraph 1|Paragraph 2|First Paragraph|Second Paragraph):\s*/i, '');
    return currentLine;
  }).filter(line => {
    const trimmed = line.trim().toLowerCase();
    if (!trimmed) return true;

    // Strip markdown formatting characters to inspect line content intent
    const plainText = trimmed.replace(/[\*\_\`]/g, '').trim();
    const strippedPrefix = plainText.replace(/^[\-\#•\d\.\s]+/, '').trim();

    // Filter out rule compliance or bullet breakdown lines e.g. "* Rule 1:", "* Degree:", "* Key achievements", "Checklist:"
    if (
      plainText.startsWith('checklist') ||
      plainText.startsWith('validation') ||
      plainText.startsWith('verification') ||
      plainText.startsWith('rule') ||
      plainText.startsWith('constraint') ||
      plainText.startsWith('strict constraint') ||
      plainText.startsWith('required output format') ||
      strippedPrefix.startsWith('rule') ||
      strippedPrefix.startsWith('output only') ||
      strippedPrefix.startsWith('exact placeholders') ||
      strippedPrefix.startsWith('standard hyphens') ||
      strippedPrefix.startsWith('degree:') ||
      strippedPrefix.startsWith('skills:') ||
      strippedPrefix.startsWith('key achievements') ||
      strippedPrefix.startsWith('achievements:') ||
      strippedPrefix.includes('em/en dashes') ||
      strippedPrefix.includes('oxford commas') ||
      strippedPrefix.includes('strict dash rule')
    ) {
      return false;
    }

    // Filter out Q&A / rule verification echoes (e.g. "* Rule 4: Integrate...? Degree: B.E. CSE...", "* Exactly TWO paragraphs? Yes", "? Checked")
    if (/\?\s*(?:degree|skills|achievements|yes|no|checked|ok|true|false)\b/i.test(plainText)) {
      return false;
    }

    return true;
  });

  return deduplicateEmailBody(filtered.join('\n').trim());
}

export async function POST(req: NextRequest) {
  try {
    const { type, bio, targetRole, roleCategory, primaryAI = 'gemini', name = '', links = [], phone = '' } = await req.json();

    // Handle Targeted Role Template (Subject + Email Body) generation
    if (type === 'roleTemplate' || type === 'bioHook') {
      const category = roleCategory || targetRole || 'Software Engineer';
      const signatureLinks = (links as { label: string; url: string }[])
        .filter(l => l.label)
        .map(l => `${l.label}: ${l.url || `[${l.label} URL]`}`)
        .join('\n');
      const signatureName = name || '[Your Name]';
      const candidateBioContext = bio && bio.trim() ? bio.trim() : 'Software Engineer with experience in modern software development.';

      // Construct formatted signature with line breaks between name, contact, and links
      let signatureBlock = `Best regards,\n${signatureName}`;
      if (phone && phone.trim()) {
        signatureBlock += `\n\n${phone.trim()}`;
      }
      if (signatureLinks) {
        signatureBlock += `\n\n${signatureLinks}`;
      } else {
        signatureBlock += `\n\n[Links]`;
      }

      const systemPrompt = `You are an expert tech recruiter and cold email copywriter.

Candidate Name: ${signatureName}
Candidate Biography: ${candidateBioContext}
Target Role Category: ${category}

Write a clean, high-converting cold email pitching a recruiter for a ${category} role at [Company].

INSTRUCTIONS:
1. Write flowing prose paragraphs ONLY. Do NOT use bullet points, asterisks (*), markdown bold (**), or attribute labels (such as "Degree:", "Skills:", "Key achievements:").
2. Use exact placeholders [Recruiter Name] and [Company].
3. Open paragraph 1 with direct interest in the target role at [Company]. Do NOT open with degree recitals or generic student bios (NEVER write "I am a B.E. CSE graduate..."). Frame candidate technical strengths directly around what they build.
4. Write exactly TWO short paragraphs with clear double line breaks (\n\n) between greeting, paragraph 1, paragraph 2, and signature block. End paragraph 2 with a polite, flexible call to action asking to explore next steps or an initial technical assessment.
   CRITICAL CTA CONSTRAINT: Recruiter outreach must NEVER request a phone call, video chat, or meeting with a fixed duration or schedule.
   ❌ FORBIDDEN: "15-minute call", "quick 15-minute call", "quick call", "quick chat", "30-minute call", "call next week", "schedule a call", "meetup".
   ✅ REQUIRED: "Would you be open to exploring next steps or completing an initial technical assessment?"
5. Use standard hyphens (-) only.
   STRICT NO-SEMICOLON RULE (ZERO SEMICOLONS PERMITTED): NEVER use semicolons (;) anywhere in the subject or body. Do not join clauses or sentences with semicolons.
   CRITICAL: You must NEVER join the second paragraph value proposition to the call to action with a semicolon (;).
   ❌ FORBIDDEN: "...adapts to each visitor; would you be open to a call...?"
   ❌ FORBIDDEN: "...deliver high-impact features; could we connect...?"
   ✅ REQUIRED: The value proposition statement MUST end with a standard period (.). The call to action question MUST begin as a separate sentence with a capital letter:
   "...adapts to each visitor. Would you be open to exploring next steps or completing an initial technical assessment?"
   STRICT NO-COMMA BEFORE "AND" / "BUT" RULE: Do not use commas before "and" or "but" (no Oxford commas). For example, write "Kubernetes and AI/LLM" never "Kubernetes, and AI/LLM".
6. STRICT PLAIN ASCII ENGLISH: Write in standard plain ASCII English without any accented characters or diacritics (e.g. write "resume" instead of "résumé").
7. Your response MUST start directly with "Subject: ${category} Role - ${signatureName}" followed by the email. Do not output any notes or commentary.

Example Output Format:

Subject: ${category} Role Opportunity - ${signatureName}

Hi [Recruiter Name],

I am a candidate specializing in ${category} with a strong background in software engineering, modern frameworks and building scalable web applications.

At [Company], I can help optimize backend systems, scale infrastructure and deliver high-impact features. Would you be open to exploring next steps or completing an initial technical assessment?

${signatureBlock}`;

      let raw = '';
      try {
        raw = await generateText(systemPrompt, true, primaryAI);
      } catch (genErr) {
        console.warn('AI generation timed out or failed in generate-default-template, using fallback template.', genErr);
      }

      if (!raw || !raw.trim()) {
        const fallbackSubject = `${category} Role Opportunity - ${signatureName}`;
        const fallbackTemplate = `Hi [Recruiter Name],\n\nHope you're well. I'm reaching out to express my strong interest in ${category} engineering opportunities at [Company].\n\nWith solid technical experience and expertise tailored for ${category} roles, I am confident in bringing immediate value to your engineering team. Would you be open to exploring next steps or completing an initial technical assessment?\n\n${signatureBlock}`;
        return NextResponse.json({ subject: cleanGeneratedEmailText(fallbackSubject), template: cleanGeneratedEmailText(fallbackTemplate), bioHook: cleanGeneratedEmailText(fallbackTemplate) });
      }

      let subject = `${category} Role - ${signatureName}`;
      let templateText = raw.trim();

      // Standardize dashes first
      templateText = templateText.replace(/[\u2014\u2013\u2011]/g, '-');

      // Extract subject line if present
      const subjectMatch = templateText.match(/^Subject:\s*(.*)/im);
      if (subjectMatch) {
        subject = subjectMatch[1].replace(/[\*\_\`]/g, '').trim();
        templateText = templateText.replace(subjectMatch[0], '').trim();
      }

      // Clean the email body text
      templateText = cleanGeneratedEmailText(templateText);

      return NextResponse.json({ subject, template: templateText, bioHook: templateText });
    }

    if (!bio || !bio.trim()) {
      return NextResponse.json({ error: 'Biography and Target Role are required' }, { status: 400 });
    }

    const signatureLinks = (links as { label: string; url: string }[])
      .filter(l => l.label)
      .map(l => `${l.label}: ${l.url || `[${l.label} URL]`}`)
      .join('\n');
    const signatureName = name || '[Your Name]';
    const targetRoleName = targetRole || 'Software Engineer';

    let defaultSignatureBlock = `Best regards,\n${signatureName}`;
    if (phone && phone.trim()) {
      defaultSignatureBlock += `\n\n${phone.trim()}`;
    }
    if (signatureLinks) {
      defaultSignatureBlock += `\n\n${signatureLinks}`;
    } else {
      defaultSignatureBlock += `\n\n[Links]`;
    }

    const systemPrompt = `You are an expert tech recruiter and cold email copywriter.

Candidate Name: ${signatureName}
Target Role: ${targetRoleName}
Candidate Biography: ${bio}

Write a clean, professional default cold email template for this candidate pitching a recruiter at [Company].

INSTRUCTIONS:
1. Write flowing prose paragraphs ONLY. Do NOT use bullet points, asterisks (*), markdown bold (**), or attribute labels (such as "Degree:", "Skills:", "Key achievements:").
2. Use exact placeholders [Recruiter Name] and [Company].
3. Open paragraph 1 with direct interest in the target role at [Company]. Do NOT open with degree recitals or generic student bios (NEVER write "I am a B.E. CSE graduate..."). Frame candidate technical strengths directly around what they build.
4. Write exactly TWO short paragraphs with clear double line breaks (\n\n) between greeting, paragraph 1, paragraph 2, and signature block. End paragraph 2 with a polite, flexible call to action asking to explore next steps or an initial technical assessment.
   CRITICAL CTA CONSTRAINT: Recruiter outreach must NEVER request a phone call, video chat, or meeting with a fixed duration or schedule.
   ❌ FORBIDDEN: "15-minute call", "quick 15-minute call", "quick call", "quick chat", "30-minute call", "call next week", "schedule a call", "meetup".
   ✅ REQUIRED: "Would you be open to exploring next steps or completing an initial technical assessment?"
5. Use standard hyphens (-) only.
   STRICT NO-SEMICOLON RULE (ZERO SEMICOLONS PERMITTED): NEVER use semicolons (;) anywhere in the subject or body. Do not join clauses or sentences with semicolons.
   CRITICAL: You must NEVER join the second paragraph value proposition to the call to action with a semicolon (;).
   ❌ FORBIDDEN: "...adapts to each visitor; would you be open to a call...?"
   ❌ FORBIDDEN: "...deliver high-impact features; could we connect...?"
   ✅ REQUIRED: The value proposition statement MUST end with a standard period (.). The call to action question MUST begin as a separate sentence with a capital letter:
   "...adapts to each visitor. Would you be open to exploring next steps or completing an initial technical assessment?"
   STRICT NO-COMMA BEFORE "AND" / "BUT" RULE: Do not use commas before "and" or "but" (no Oxford commas). For example, write "Kubernetes and AI/LLM" never "Kubernetes, and AI/LLM".
6. STRICT PLAIN ASCII ENGLISH: Write in standard plain ASCII English without any accented characters or diacritics (e.g. write "resume" instead of "résumé").
7. Your response MUST start directly with "Subject: ${targetRoleName} Opportunity - ${signatureName}" followed by the email. Do not output any notes or commentary.

Example Output Format:

Subject: ${targetRoleName} Opportunity - ${signatureName}

Hi [Recruiter Name],

I am a candidate specializing in ${targetRoleName} with experience building scalable applications and reliable software solutions.

At [Company], I can help deliver impactful features and drive engineering efficiency. Would you be open to exploring next steps or completing an initial technical assessment?

${defaultSignatureBlock}`;

    console.log(`[Template Generator] ✍️ Generating default role template for candidate "${signatureName}", target role: "${targetRoleName}". Primary AI: ${primaryAI.toUpperCase()}...`);
    const template = await generateText(systemPrompt, true, primaryAI);

    if (!template) {
      console.warn('[Template Generator] ⚠️ AI returned empty template text.');
      return NextResponse.json({ error: 'Failed to generate template' }, { status: 500 });
    }

    let subject = `${targetRoleName} Opportunity - ${signatureName}`;
    let rawTemplate = template.trim();

    // Standardize dashes first
    rawTemplate = rawTemplate.replace(/[\u2014\u2013\u2011]/g, '-');

    // Extract subject line if present
    const subjectMatch = rawTemplate.match(/^Subject:\s*(.*)/im);
    if (subjectMatch) {
      subject = subjectMatch[1].replace(/[\*\_\`]/g, '').trim();
      rawTemplate = rawTemplate.replace(subjectMatch[0], '').trim();
    }

    rawTemplate = cleanGeneratedEmailText(rawTemplate);
    console.log(`[Template Generator] ✅ Template generated successfully (${rawTemplate.length} chars). Subject: "${subject}"`);

    return NextResponse.json({ subject, template: rawTemplate });
  } catch (error: any) {
    console.error(`[Template Generator] ❌ Template generation failed: ${error.message}`);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
