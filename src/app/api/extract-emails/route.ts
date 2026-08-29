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

    const email = uniqueEmails.join(', ');
    const lines = text.split(/\r?\n/);
    const contexts = [];
    for (const e of uniqueEmails) {
      const lineIndex = lines.findIndex((line: string) => line.includes(e));
      if (lineIndex !== -1) {
        const start = Math.max(0, lineIndex - 1);
        const end = Math.min(lines.length - 1, lineIndex + 1);
        contexts.push(lines.slice(start, end + 1).join('\n').trim());
      } else {
        const emailIndex = text.indexOf(e);
        if (emailIndex !== -1) {
          const start = Math.max(0, emailIndex - 250);
          const end = Math.min(text.length, emailIndex + e.length + 250);
          contexts.push(text.substring(start, end).trim());
        }
      }
    }
    let rawContext = Array.from(new Set(contexts)).join('\n\n---\n\n');
    if (!rawContext) {
      rawContext = text.trim();
    }

    let contact = await Contact.findOne({ email });

    if (contact) {
      contact.rawContext = rawContext;
      if (contact.status === 'failed') {
        contact.status = 'extracted';
      }
      await contact.save();
    } else {
      contact = await Contact.create({
        email,
        rawContext,
        status: 'extracted'
      });
    }

    const contactsCreatedOrUpdated = [contact];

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
