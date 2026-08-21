import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();
    const { text, manualEmail, jobDescription } = body;

    // ── Route A: single manual email entry ──────────────────────────────────
    if (manualEmail) {
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailRegex.test(manualEmail.trim())) {
        return NextResponse.json({ error: 'Invalid email address format.' }, { status: 400 });
      }

      const email = manualEmail.trim().toLowerCase();
      const rawContext = jobDescription?.trim() || '';

      let contact = await Contact.findOne({ email });
      if (contact) {
        contact.rawContext = rawContext || contact.rawContext;
        if (contact.status === 'failed') contact.status = 'extracted';
        await contact.save();
      } else {
        contact = await Contact.create({ email, rawContext, status: 'extracted' });
      }

      await updateOutboundStatusMarkdown();

      return NextResponse.json({
        message: `Recruiter email ${email} saved successfully.`,
        count: 1,
        contacts: [contact],
      });
    }

    // ── Route B: parse pasted job-opening text for all embedded emails ───────
    if (!text || !text.trim()) {
      return NextResponse.json(
        { error: 'Please provide text to parse or a manual email address.' },
        { status: 400 }
      );
    }

    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const foundEmails = text.match(emailRegex) || [];
    const uniqueEmails = Array.from(new Set(foundEmails.map((e: string) => e.toLowerCase())));

    if (uniqueEmails.length === 0) {
      return NextResponse.json({
        message: 'No email addresses were found in the pasted text.',
        count: 0,
        contacts: [],
      });
    }

    const contactsCreatedOrUpdated = [];

    for (const email of uniqueEmails) {
      // Use the full pasted text as raw context (AI will extract role/company from it)
      const rawContext = text.trim();

      let contact = await Contact.findOne({ email });
      if (contact) {
        contact.rawContext = rawContext;
        if (contact.status === 'failed') contact.status = 'extracted';
        await contact.save();
      } else {
        contact = await Contact.create({ email, rawContext, status: 'extracted' });
      }

      contactsCreatedOrUpdated.push(contact);
    }

    await updateOutboundStatusMarkdown();

    return NextResponse.json({
      message: `Found and saved ${uniqueEmails.length} email address${uniqueEmails.length > 1 ? 'es' : ''} from the pasted text.`,
      count: uniqueEmails.length,
      contacts: contactsCreatedOrUpdated,
      detectedEmails: uniqueEmails,
    });
  } catch (error: any) {
    console.error('Error in manual text parser:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to parse text' },
      { status: 500 }
    );
  }
}
