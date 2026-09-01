import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import Profile from '@/models/Profile';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const formData = await req.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'No image file uploaded' }, { status: 400 });
    }

    const mistralKey = process.env.MISTRAL_API_KEY;
    if (!mistralKey) {
      return NextResponse.json({ error: 'MISTRAL_API_KEY is not configured on the server.' }, { status: 500 });
    }

    // Convert file to base64
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const base64Image = buffer.toString('base64');
    const mimeType = file.type || 'image/png';

    const profile = await Profile.findOne({});
    const candidateBio = profile?.bio || 'Not available';

    // Call Mistral vision model (pixtral-12b-2409)
    const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${mistralKey}`
      },
      body: JSON.stringify({
        model: 'pixtral-12b-2409',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Perform OCR on this image. Identify and extract all email addresses visible in the image. For each email address found, extract the corresponding context (company name, recruiter name, target job role the candidate is applying for, and any surrounding job description details). IMPORTANT: Do not confuse the recruiter's job title (e.g. "HR", "Recruiter", "Talent Acquisition") with the Target Job Role. If the image mentions MULTIPLE Target Job Roles, review the candidate's bio provided below and select the single Target Job Role that BEST MATCHES the candidate's experience. If the image only mentions the recruiter's title and no specific target role, leave the target role blank. Return the extracted details in JSON format exactly matching this structure: { "leads": [ { "email": "string", "company": "string (optional)", "name": "string (optional)", "role": "string (Target Job Role, or empty string)", "rawContext": "string (all text/job context associated with this lead)" } ] }. Ensure the JSON is valid and well-formatted.\n\nCANDIDATE BIO FOR ROLE MATCHING:\n${candidateBio}`
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:${mimeType};base64,${base64Image}`
                }
              }
            ]
          }
        ],
        response_format: { type: 'json_object' }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Mistral Vision API error: ${response.status} - ${errText}`);
    }

    const data = await response.json();
    const textResponse = data.choices?.[0]?.message?.content;
    if (!textResponse) {
      throw new Error('Invalid response structure from Mistral Vision API');
    }

    const extracted = JSON.parse(textResponse);
    const leads = extracted.leads || [];

    if (leads.length === 0) {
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

      const email = lead.email.trim().toLowerCase();
      const rawContext = typeof lead.rawContext === 'object' ? JSON.stringify(lead.rawContext) : String(lead.rawContext || '');
      const name = lead.name || '';
      const company = lead.company || '';
      const role = lead.role || '';

      let contact = await Contact.findOne({ email });

      if (contact) {
        duplicateCount++;
        // Update context & parsed fields
        contact.rawContext = rawContext || contact.rawContext;
        if (name) contact.name = name;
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
          name,
          company,
          role,
          status: 'extracted'
        });
      }

      contactsCreatedOrUpdated.push(contact);
    }

    // Update status tracking markdown
    await updateOutboundStatusMarkdown();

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
