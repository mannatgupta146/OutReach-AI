import { NextRequest, NextResponse } from 'next/server';
import { generateText } from '@/lib/ai';
import { deduplicateEmailBody } from '@/lib/roleUtils';

/**
 * Sanitizes generated template text:
 * 1. Converts all em-dashes (—), en-dashes (–), and non-breaking hyphens (‑) to standard '-'
 * 2. Removes any leaked prompt instructions, bullet headers, or meta-rule lines.
 */
function cleanGeneratedEmailText(text: string): string {
  if (!text) return '';

  // 1. Standardize all em-dashes (—), en-dashes (–), and non-breaking hyphens (‑) to standard '-'
  let cleaned = text.replace(/[\u2014\u2013\u2011]/g, '-');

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
    const { type, bio, targetRole, roleCategory, primaryAI = 'gemini', name = '', links = [] } = await req.json();

    // Handle Targeted Role Template (Subject + Email Body) generation
    if (type === 'roleTemplate' || type === 'bioHook') {
      const category = roleCategory || targetRole || 'Software Engineer';
      const signatureLinks = (links as { label: string; url: string }[])
        .filter(l => l.label)
        .map(l => `${l.label}: ${l.url || `[${l.label} URL]`}`)
        .join('\n');
      const signatureName = name || '[Your Name]';
      const candidateBioContext = bio && bio.trim() ? bio.trim() : 'Software Engineer with experience in modern software development.';

      const systemPrompt = `You are an expert tech recruiter and cold email copywriter.

Candidate Name: ${signatureName}
Candidate Biography: ${candidateBioContext}
Target Role Category: ${category}

Write a clean, high-converting cold email pitching a recruiter for a ${category} role at [Company].

INSTRUCTIONS:
1. Write flowing prose paragraphs ONLY. Do NOT use bullet points, asterisks (*), markdown bold (**), or attribute labels (such as "Degree:", "Skills:", "Key achievements:").
2. Use exact placeholders [Recruiter Name] and [Company].
3. Incorporate candidate's degree, skills, and background naturally into paragraph 1.
4. Write exactly TWO short paragraphs. End paragraph 2 with "Could we set up a 15-minute call next week?".
5. Use standard hyphens (-) only. Do not use Oxford commas.
6. Your response MUST start directly with "Subject: ${category} Role - ${signatureName}" followed by the email. Do not output any notes or commentary.

Example Output Format:

Subject: ${category} Role Opportunity - ${signatureName}

Hi [Recruiter Name],

I am a candidate specializing in ${category} with a strong background in software engineering, modern frameworks, and building scalable web applications.

At [Company], I can help optimize backend systems, scale infrastructure, and deliver high-impact features. Could we set up a 15-minute call next week?

Best regards,
${signatureName}
${signatureLinks || '[Links]'}`;

      let raw = '';
      try {
        raw = await generateText(systemPrompt, true, primaryAI);
      } catch (genErr) {
        console.warn('AI generation timed out or failed in generate-default-template, using fallback template.', genErr);
      }

      if (!raw || !raw.trim()) {
        const fallbackSubject = `${category} Role Opportunity - ${signatureName}`;
        const fallbackTemplate = `Hi [Recruiter Name],\n\nHope you're well. I'm reaching out to express my strong interest in ${category} engineering opportunities at [Company].\n\nWith solid technical experience and expertise tailored for ${category} roles, I am confident in bringing immediate value to your engineering team. Could we set up a 15-minute call next week?\n\nBest regards,\n${signatureName}\n${signatureLinks || '[Links]'}`;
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

    const systemPrompt = `You are an expert tech recruiter and cold email copywriter.

Candidate Name: ${signatureName}
Target Role: ${targetRoleName}
Candidate Biography: ${bio}

Write a clean, professional default cold email template for this candidate pitching a recruiter at [Company].

INSTRUCTIONS:
1. Write flowing prose paragraphs ONLY. Do NOT use bullet points, asterisks (*), markdown bold (**), or attribute labels (such as "Degree:", "Skills:", "Key achievements:").
2. Use exact placeholders [Recruiter Name] and [Company].
3. Incorporate candidate's degree, skills, and background naturally into paragraph 1.
4. Write exactly TWO short paragraphs. End paragraph 2 with "Could we set up a 15-minute call next week?".
5. Use standard hyphens (-) only. Do not use Oxford commas.
6. Your response MUST start directly with "Subject: ${targetRoleName} Opportunity - ${signatureName}" followed by the email. Do not output any notes or commentary.

Example Output Format:

Subject: ${targetRoleName} Opportunity - ${signatureName}

Hi [Recruiter Name],

I am a candidate specializing in ${targetRoleName} with experience building scalable applications and reliable software solutions.

At [Company], I can help deliver impactful features and drive engineering efficiency. Could we set up a 15-minute call next week?

Best regards,
${signatureName}
${signatureLinks || '[Links]'}`;

    const template = await generateText(systemPrompt, true, primaryAI);

    if (!template) {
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

    return NextResponse.json({ subject, template: rawTemplate });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
