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

    // Set contact status to generating
    contact.status = 'generating';
    await contact.save();

    const prompt = `You are an expert AI recruiter assistant that helps job seekers write personalized cold emails to recruiters.
Here is the candidate's profile:
Name: ${candidateName}
Email: ${candidateEmail}
Professional Bio/Experience:
${candidateBio}

Here is the context about the recruiter or lead found in a PDF document:
${contact.rawContext || ''}

Please analyze the context and:
1. Extract the recruiter's name (if mentioned, e.g., "John", "Sarah", or keep it professional like "Hiring Team" or "Hiring Manager" if not clear).
2. Extract the company name (if mentioned or can be inferred, e.g. "Google", "Stripe", etc.).
3. Extract the job role if mentioned (e.g. "React Developer", "Software Engineer").
4. Write a personalized cold email that:
   - Mentions the specific role and company if known.
   - Shows connection to their work or the company.
   - Gives a brief, compelling hook about the candidate's background that matches the company/role.
   - Mentions that their resume is attached to the email.
   - Ends with a clear call to action (e.g. asking for a brief chat or if they are open to receiving the resume).
   - Keeps it short, professional, and readable (max 150-200 words). Do not sound like an AI; make it sound human, genuine, and punchy.
   
Return the output strictly in the following JSON format:
{
  "name": "Recruiter Name (or Hiring Team)",
  "company": "Company Name",
  "role": "Job Role",
  "subject": "Subject line for the cold email",
  "body": "Body of the email. Do not include placeholders like [Your Name] or [Resume Attached]. Write the actual text, using the candidate's name at the end."
}`;

    let aiResult: { name?: string; company?: string; role?: string; subject?: string; body?: string } = {};

    const geminiKey = process.env.GEMINI_API_KEY;
    const mistralKey = process.env.MISTRAL_API_KEY;
    const mistralModel = process.env.MISTRAL_MODEL || 'mistral-large-latest';

    if (geminiKey && geminiKey !== 'your_gemini_api_key_here') {
      // Use Gemini via API
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
          }
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini API error: ${response.status} - ${errText}`);
      }

      const data = await response.json();
      const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!textResponse) {
        throw new Error('Invalid response structure from Gemini API');
      }
      aiResult = JSON.parse(textResponse);
    } else if (mistralKey && mistralKey !== 'your_mistral_api_key_here') {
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
      throw new Error('No valid AI API keys (Gemini or Mistral) configured in environment variables');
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
