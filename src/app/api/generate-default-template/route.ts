import { NextRequest, NextResponse } from 'next/server';
import { generateText } from '@/lib/ai';

export async function POST(req: NextRequest) {
  try {
    const { type, bio, targetRole, roleCategory, primaryAI = 'gemini', name = '', links = [] } = await req.json();

    // Handle Targeted Role Bio Hook generation
    if (type === 'bioHook') {
      const category = roleCategory || targetRole || 'Software Engineer';
      const systemPrompt = `You are an expert tech resume writer and recruiter copywriter.
Candidate Name: ${name || 'Candidate'}
Candidate General Bio: ${bio || 'Experienced software engineer'}
Targeted Job Role Category: ${category}

Write a concise, high-impact 2-3 sentence bio hook summary tailored specifically for a recruiter hiring for a ${category} role.
Highlight key relevant skills, technical capabilities, and value proposition for a ${category} position based on the candidate's background.

Rules:
1. Keep it strictly 2 to 3 sentences maximum.
2. Do NOT use markdown code blocks, quotes, or conversational intros. Output ONLY the summary text.
3. Keep tone professional, confident, and direct.`;

      const bioHook = await generateText(systemPrompt, true, primaryAI);
      if (!bioHook) {
        return NextResponse.json({ error: 'Failed to generate bio hook' }, { status: 500 });
      }
      return NextResponse.json({ bioHook: bioHook.trim() });
    }

    if (!bio || !targetRole) {
      return NextResponse.json({ error: 'Biography and Target Role are required' }, { status: 400 });
    }

    const signatureLinks = (links as { label: string; url: string }[])
      .filter(l => l.label)
      .map(l => `${l.label}: ${l.url || `[${l.label} URL]`}`)
      .join('\n');
    const signatureName = name || '[Your Name]';

    const systemPrompt = `You are an expert tech recruiter and cold email copywriter.
The user is a candidate looking for a job.
Candidate's Target Role: ${targetRole}
Candidate's Bio: ${bio}
Candidate's Name: ${name || 'the candidate'}

Your task is to write a highly effective, concise, and professional default cold email template for this candidate.
This template will be used when the candidate is emailing a recruiter without a specific Job Description.

Rules:
1. You MUST use the exact placeholders [Recruiter Name] and [Company] for the recipient and company. DO NOT replace them with real names or leave them blank. DO NOT use markdown asterisks around them.
2. Keep the body text concise. DO NOT use commas before conjunctions like 'and' or 'but' (e.g. no Oxford commas, do not write ", and").
3. Structure it in exactly TWO paragraphs:
   - Paragraph 1: Greeting and a strong introduction based on the bio (e.g. "Hope you're well. I'm a...").
   - Paragraph 2: Value proposition and eagerness to join [Company], immediately followed by a closing line ("I'm eager to bring... Would love to discuss...").
4. The subject line should be compelling and include the candidate's name or [Company] (e.g., "${targetRole} – ${signatureName}").
5. DO NOT use commas before "and" or "but" in any sentence (no Oxford commas). If the candidate's bio uses them, remove them.
6. Output the FULL email structure EXACTLY as follows (do not include markdown blocks or pleasantries):

Subject: [Write a compelling subject line here]

Hi [Recruiter Name],

[Write paragraph 1 here]

[Write paragraph 2 here]

Best regards,
${signatureName}
${signatureLinks || '[Links]'}`;

    const template = await generateText(systemPrompt, true, primaryAI);

    if (!template) {
      return NextResponse.json({ error: 'Failed to generate template' }, { status: 500 });
    }

    let rawTemplate = template;
    let subject = '';

    const subjectMatch = rawTemplate.match(/^Subject:\s*(.*)/im);
    if (subjectMatch) {
      subject = subjectMatch[1].trim();
      rawTemplate = rawTemplate.replace(subjectMatch[0], '').trim();
    }

    return NextResponse.json({ subject, template: rawTemplate });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
