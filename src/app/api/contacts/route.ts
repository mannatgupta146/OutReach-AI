import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';
import { validateEmailExistence } from '@/lib/validateEmail';
import { sanitizeTargetRole } from '@/lib/roleUtils';

export const dynamic = 'force-dynamic';

// GET: Fetch all contacts
export async function GET() {
  try {
    await connectDB();

    // 1. Bulk cleanup any stale 'generating' or 'sending' statuses in a single DB query
    await Promise.all([
      Contact.updateMany(
        { status: 'generating', subject: { $exists: true, $ne: '' }, body: { $exists: true, $ne: '' } },
        { $set: { status: 'generated' } }
      ),
      Contact.updateMany(
        { status: 'generating', $or: [{ subject: { $exists: false } }, { subject: '' }] },
        { $set: { status: 'extracted' } }
      ),
      Contact.updateMany(
        { status: 'sending' },
        { $set: { status: 'generated' } }
      )
    ]);

    // 2. Fetch contacts as lean JS objects for maximum speed
    const contacts = await Contact.find({}).sort({ createdAt: -1 }).lean();

    return NextResponse.json({ contacts });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to fetch contacts' }, { status: 500 });
  }
}

// POST: Manually create a contact
export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const { email, name, company, role } = body;

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    // 1. DNS MX and syntax check
    const isValid = await validateEmailExistence(email);
    if (!isValid) {
      return NextResponse.json({ error: 'The email address domain does not exist or cannot receive emails (missing MX records).' }, { status: 400 });
    }

    // Check if email already exists
    const existing = await Contact.findOne({ email });
    if (existing) {
      return NextResponse.json({ error: 'Contact with this email already exists' }, { status: 400 });
    }

    const contact = await Contact.create({
      email,
      name,
      company,
      role: sanitizeTargetRole(role),
      status: 'extracted',
    });

    // Update markdown status tracker
    await updateOutboundStatusMarkdown();

    return NextResponse.json({ contact });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to create contact' }, { status: 500 });
  }
}

// PUT: Update contact details (subject, body, name, company, role, status)
export async function PUT(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const { id, name, email, company, role, status, subject, body: emailBody } = body;

    if (!id) {
      return NextResponse.json({ error: 'Contact ID is required' }, { status: 400 });
    }

    const contact = await Contact.findById(id);
    if (!contact) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    if (name !== undefined) contact.name = name;
    if (email !== undefined) contact.email = email;
    if (company !== undefined) contact.company = company;
    if (role !== undefined) contact.role = sanitizeTargetRole(role);
    if (status !== undefined) contact.status = status;
    if (subject !== undefined) contact.subject = subject;
    if (emailBody !== undefined) contact.body = emailBody;

    await contact.save();

    // Update markdown status tracker
    await updateOutboundStatusMarkdown();

    return NextResponse.json({ contact });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update contact' }, { status: 500 });
  }
}

// DELETE: Remove contact(s)
export async function DELETE(req: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const all = searchParams.get('all');
    const status = searchParams.get('status');

    if (all === 'true') {
      if (status && status !== 'all') {
        await Contact.deleteMany({ status });
      } else {
        await Contact.deleteMany({});
      }
      // Update markdown status tracker
      await updateOutboundStatusMarkdown();
      return NextResponse.json({ message: 'Contacts deleted successfully' });
    }

    if (!id) {
      return NextResponse.json({ error: 'Contact ID is required' }, { status: 400 });
    }

    const contact = await Contact.findByIdAndDelete(id);
    if (!contact) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    // Update markdown status tracker
    await updateOutboundStatusMarkdown();

    return NextResponse.json({ message: 'Contact deleted successfully', id });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to delete contact' }, { status: 500 });
  }
}
