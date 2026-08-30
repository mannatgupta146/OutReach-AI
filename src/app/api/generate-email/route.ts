import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import Profile from '@/models/Profile';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const { contactId } = body;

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

    // Set contact status to generating
    contact.status = 'generating';
    await contact.save();

    const prompt = `You are an expert cold email copywriter helping job seekers send outreach emails to recruiters and hiring managers.

CANDIDATE PROFILE:
Name: ${candidateName}
Email: ${candidateEmail}
Bio / Experience:
${candidateBio}${candidateLinks.length > 0 ? `
Profile Links:
${candidateLinks.filter(l => l.url).map(l => `${l.label}: ${l.url}`).join('\n')}` : ''}

RECRUITER / JOB CONTEXT:
Target Email(s): ${contact.email}
Context Block:
${contact.rawContext || 'No specific context provided.'}

YOUR TASKS:
1. Extract the recruiter's name, company name, and their job title associated with the target email(s) ("${contact.email}") from the context block.
   - CRITICAL REQUIREMENT FOR MULTIPLE RECIPIENTS: If there are multiple distinct emails present in "Target Email(s)" (more than 1 email address), do NOT use specific recruiter names in the greeting. Instead, address them generically as "Hiring Team" or "Hiring Manager" (e.g. "Dear Hiring Team," or "Hi Hiring Team,").
2. If names are missing for a single recipient, also use "Hiring Team" or "Hiring Manager".
3. Write a compelling, concise cold outreach email (120-160 words max) with these strict rules:

WRITING RULES (follow exactly):
- DYNAMIC ROLE ADAPTATION: Adapt the candidate description and key skills dynamically to fit the target job role context. For example, if the candidate's bio describes them as a "Full Stack Developer" but the recruiter's target role is something else like a "Forward Deployed Engineer", "Solution Architect", or "Integration Engineer", translate and frame the candidate's experience and description to directly address the requirements of that target role (e.g. emphasizing customer-facing technical problem solving, integration work, or deployable solutions).
- SELECTIVE TECH STACK: Only mention specific programming languages, frameworks, or tech stack details if they are directly relevant to the target job/company context described. Do NOT automatically dump the candidate's entire tech stack if it's not requested or relevant to the context. Keep tech mentions focused and sparse.
- DO NOT use em dashes (—) anywhere in the email. Use a period or rewrite the sentence instead.
- DO NOT use a comma before "and" or "but" in any sentence.
- DO NOT end the email with a question. End with a confident, forward-looking statement instead (e.g. "I've attached my resume and look forward to connecting." or "I'd love to bring this to your team.").
- Write in first-person, natural, human voice. Not robotic or formal.
- The extracted job title belongs to the RECRUITER (e.g. HR Manager). DO NOT say you are applying for their job title. Instead, pitch yourself generally for a role that matches your bio.
- Mention the company name naturally.
- Briefly connect the candidate's background to the company's potential needs.
- State that the resume is attached.
- Keep it punchy and skimmable. No filler phrases.
- Do NOT include placeholders like [Your Name] or [Position]. Write actual values.
- Sign off with the candidate's real name: ${candidateName}
- Make sure to format the signature and link block at the bottom purely as plain text (no HTML tags like <div>, <br>, <span>, or <a>):
  
  Best regards,
  ${candidateName}
  ${candidateLinks.filter(l => l.url).length > 0 ? `${candidateLinks.filter(l => l.url).map(l => `${l.label}: ${l.url}`).join(' | ')}` : ''}

Return ONLY valid JSON in this exact format:
{
  "name": "Recruiter Name (or Hiring Team)",
  "company": "Company Name",
  "role": "Job Role",
  "subject": "Subject line for the cold email",
  "body": "Full email body text only. No subject line here. Start with greeting like 'Hi [Name],' and end with the candidate name."
}`;

    let aiResult: { name?: string; company?: string; role?: string; subject?: string; body?: string } = {};

    const mistralKey = process.env.MISTRAL_API_KEY;
    const mistralModel = process.env.MISTRAL_MODEL || 'mistral-medium-latest';

    if (mistralKey && mistralKey !== 'your_mistral_api_key_here') {
      // Use Mistral API
      const url = 'https://api.mistral.ai/v1/chat/completions';
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${mistralKey}`
        },
        body: JSON.stringify({
          model: mistralModel,
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' }
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Mistral API error: ${response.status} - ${errText}`);
      }

      const data = await response.json();
      const textResponse = data.choices?.[0]?.message?.content;
      if (!textResponse) {
        throw new Error('Invalid response structure from Mistral API');
      }
      aiResult = JSON.parse(textResponse);
    } else {
      throw new Error('No valid Mistral API key configured in environment variables (MISTRAL_API_KEY)');
    }

    // Save generated details to contact
    if (aiResult.name) contact.name = aiResult.name;
    if (aiResult.company) contact.company = aiResult.company;
    if (aiResult.role) contact.role = aiResult.role;
    if (aiResult.subject) contact.subject = aiResult.subject;
    if (aiResult.body) contact.body = aiResult.body;
    
    contact.status = 'generated';
    await contact.save();

    // Update markdown status tracker
    await updateOutboundStatusMarkdown();

    return NextResponse.json({ contact });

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
