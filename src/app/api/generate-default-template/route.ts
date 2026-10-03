import { NextRequest, NextResponse } from 'next/server';
import { generateText } from '@/lib/ai';

/**
 * Sanitizes generated template text:
 * 1. Converts all em-dashes (—), en-dashes (–), and non-breaking hyphens (‑) to standard '-'
 * 2. Removes any leaked prompt instructions, bullet headers, or meta-rule lines.
 */
function cleanGeneratedEmailText(text: string): string {
  if (!text) return '';

  // Standardize hyphens
  let cleaned = text.replace(/[\u2014\u2013\u2011]/g, '-');

  // Strip rule leakage or instruction headers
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
      trimmed.includes('output format must be') ||
      trimmed.includes('candidate biography / context') ||
      trimmed.includes('rules:') ||
      trimmed.includes('[paragraph')
    ) {
      return false;
    }
    return true;
  });

  return filtered.join('\n').trim();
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
Candidate Biography Context: ${candidateBioContext}
Targeted Role Category: ${category}

Write a clean, highly targeted cold email template pitching a recruiter for a ${category} role.

CRITICAL CONSTRAINTS:
1. Output ONLY the raw email text. DO NOT write meta-comments, bullet points, rule summaries, prompt notes, or header titles.
2. Use the exact placeholders [Recruiter Name] and [Company].
3. Use ONLY standard hyphens (-). DO NOT use em dashes or en dashes anywhere.
4. Integrate the candidate's actual biography details (degree, skills, achievements) into the background pitch for ${category}.
5. Write exactly TWO short paragraphs. End Paragraph 2 with a single call to action question: "Could we set up a 15-minute call next week?". DO NOT repeat the call to action anywhere else.
6. NO Oxford commas.

Required Output Format:

Subject: ${category} Role Opportunity - ${signatureName}

Hi [Recruiter Name],

[First paragraph intro using candidate bio context tailored to ${category}]

[Second paragraph value prop tailored to [Company], ending with single call to action question]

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
      let templateText = cleanGeneratedEmailText(raw);

      const subjectMatch = templateText.match(/^Subject:\s*(.*)/im);
      if (subjectMatch) {
        subject = cleanGeneratedEmailText(subjectMatch[1].trim());
        templateText = cleanGeneratedEmailText(templateText.replace(subjectMatch[0], '').trim());
      }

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

Write a clean, professional default cold email template for this candidate.

CRITICAL CONSTRAINTS:
1. Output ONLY the raw email text. DO NOT include meta-comments, rule notes, or bullet points.
2. Use exact placeholders [Recruiter Name] and [Company].
3. Use ONLY standard hyphens (-). DO NOT use em/en dashes.
4. Incorporate real details from the candidate's biography.
5. Exactly TWO paragraphs ending Paragraph 2 with: "Could we set up a 15-minute call next week?". DO NOT repeat the question.
6. NO Oxford commas.

Required Output Format:

Subject: ${targetRoleName} Opportunity - ${signatureName}

Hi [Recruiter Name],

[Paragraph 1 based on bio context]

[Paragraph 2 tailored to [Company], ending with single call to action question]

Best regards,
${signatureName}
${signatureLinks || '[Links]'}`;

    const template = await generateText(systemPrompt, true, primaryAI);

    if (!template) {
      return NextResponse.json({ error: 'Failed to generate template' }, { status: 500 });
    }

    let rawTemplate = cleanGeneratedEmailText(template);
    let subject = '';

    const subjectMatch = rawTemplate.match(/^Subject:\s*(.*)/im);
    if (subjectMatch) {
      subject = cleanGeneratedEmailText(subjectMatch[1].trim());
      rawTemplate = cleanGeneratedEmailText(rawTemplate.replace(subjectMatch[0], '').trim());
    }

    return NextResponse.json({ subject, template: rawTemplate });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
