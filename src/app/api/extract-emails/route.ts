import { NextRequest, NextResponse } from 'next/server';
import { PDFParse } from 'pdf-parse';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const formData = await req.formData();
    const file = formData.get('file') as File;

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
    
    // Deduplicate emails
    const uniqueEmails = Array.from(new Set(foundEmails));

    if (uniqueEmails.length === 0) {
      return NextResponse.json({
        message: 'No email addresses found in the PDF.',
        count: 0,
        contacts: []
      });
    }

    const contactsCreatedOrUpdated = [];

    for (const email of uniqueEmails) {
      // Find the line containing the email
      const lines = text.split(/\r?\n/);
      const lineIndex = lines.findIndex(line => line.includes(email));
      let rawContext = '';
      if (lineIndex !== -1) {
        // Grab the line with the email, and 1 line before/after for safety if broken across lines
        const start = Math.max(0, lineIndex - 1);
        const end = Math.min(lines.length - 1, lineIndex + 1);
        rawContext = lines.slice(start, end + 1).join('\n').trim();
      } else {
        // Fallback to substring if something weird happens with linebreaks
        const emailIndex = text.indexOf(email);
        const start = Math.max(0, emailIndex - 250);
        const end = Math.min(text.length, emailIndex + email.length + 250);
        rawContext = text.substring(start, end).trim();
      }

      // Find if email already exists
      let contact = await Contact.findOne({ email });

      if (contact) {
        // If it exists, update its context but retain other fields unless status was failed
        contact.rawContext = rawContext;
        if (contact.status === 'failed') {
          contact.status = 'extracted';
        }
        await contact.save();
      } else {
        // Create new contact
        contact = await Contact.create({
          email,
          rawContext,
          status: 'extracted'
        });
      }

      contactsCreatedOrUpdated.push(contact);
    }

    // Update markdown status tracker
    await updateOutboundStatusMarkdown();

    return NextResponse.json({
      message: `Successfully extracted ${uniqueEmails.length} email addresses.`,
      count: uniqueEmails.length,
      contacts: contactsCreatedOrUpdated
    });

  } catch (error: any) {
    console.error('Error in PDF parsing:', error);
    return NextResponse.json({ error: error.message || 'Failed to parse PDF' }, { status: 500 });
  }
}
