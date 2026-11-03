import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import Profile from '@/models/Profile';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';
import { validateEmailExistence } from '@/lib/validateEmail';
import { sanitizeTargetRole, isGenericCompany, getContactEffectiveTime, formatOptimalSubject, stripDiacriticsAndAccents, stripPreConjunctionCommas, formatRecruiterName, normalizeTextForEmailExtraction } from '@/lib/roleUtils';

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
    const contacts = await Contact.find({}).sort({ generatedAt: -1, sentAt: -1, extractedAt: -1, updatedAt: -1, createdAt: -1 }).lean();

    // 3. Auto-heal any contacts containing literal escaped \n, non-standard dashes (–, —), non-ASCII accented words, or commas before and/but
    const sanitizeContactText = (str?: string): string => {
      if (!str) return '';
      return stripPreConjunctionCommas(
        stripDiacriticsAndAccents(
          str
            .replace(/\\r\\n/g, '\n')
            .replace(/\\n/g, '\n')
            .replace(/\\r/g, '')
            .replace(/\\t/g, ' ')
            .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, '-')
        )
      );
    };

    const profile = await Profile.findOne({}).lean();
    if (profile && process.env.SMTP_PASS && profile.authProvider !== 'smtp' && profile.authProvider !== 'disconnected') {
      await Profile.updateOne({ _id: profile._id }, { $set: { authProvider: 'smtp' } }).catch(() => {});
    }
    const candidateName = profile?.name || 'Mannat Gupta';
    const profileTargetRole = profile?.targetRole || '';

    const staleUpdates: Promise<any>[] = [];
    contacts.forEach((c: any) => {
      let changed = false;
      const updateFields: any = {};

      // Auto-heal legacy generated contacts missing explicit generatedAt
      if (c.status === 'generated' && !c.generatedAt) {
        c.generatedAt = c.updatedAt || c.createdAt;
        updateFields.generatedAt = c.generatedAt;
        changed = true;
      }

      // Auto-heal legacy contacts missing explicit extractedAt
      if (!c.extractedAt) {
        c.extractedAt = c.createdAt || c.updatedAt;
        updateFields.extractedAt = c.extractedAt;
        changed = true;
      }

      if (c.body && (c.body.includes('\\n') || c.body.includes('\\r') || /[^\x00-\x7F]/.test(c.body) || /,(\s*)(?:&|\b(and|but)\b)/i.test(c.body))) {
        c.body = sanitizeContactText(c.body);
        updateFields.body = c.body;
        changed = true;
      }
      if (c.subject && (c.subject.includes('\\n') || c.subject.includes('\\r') || /[^\x00-\x7F]/.test(c.subject) || /,(\s*)(?:&|\b(and|but)\b)/i.test(c.subject))) {
        c.subject = sanitizeContactText(c.subject);
        updateFields.subject = c.subject;
        changed = true;
      }

      // Auto-heal mismatched subject lines that leaked candidate profile targetRole instead of contact role
      if (c.role && c.subject && profileTargetRole && c.role.trim().toLowerCase() !== profileTargetRole.trim().toLowerCase()) {
        if (c.subject.toLowerCase().includes(profileTargetRole.toLowerCase()) && !c.subject.toLowerCase().includes(c.role.toLowerCase())) {
          c.subject = formatOptimalSubject({
            subject: c.subject,
            targetRole: c.role,
            company: c.company,
            candidateName,
            profileTargetRole
          });
          updateFields.subject = c.subject;
          changed = true;
        }
      }

      // Auto-heal body if interest statement leaked profileTargetRole instead of contact.role
      if (c.role && c.body && profileTargetRole && c.role.trim().toLowerCase() !== profileTargetRole.trim().toLowerCase()) {
        const lowerBody = c.body.toLowerCase();
        const lowerProfile = profileTargetRole.toLowerCase();
        if (lowerBody.includes(lowerProfile) && (lowerBody.includes(`interest in the ${lowerProfile}`) || lowerBody.includes(`interest in ${lowerProfile}`) || lowerBody.includes(`position as a ${lowerProfile}`) || lowerBody.includes(`for the ${lowerProfile}`))) {
          const escapedProfile = profileTargetRole.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          c.body = c.body.replace(new RegExp(`(^|[^a-zA-Z0-9])${escapedProfile}(?![a-zA-Z0-9])`, 'gi'), `$1${c.role}`);
          updateFields.body = c.body;
          changed = true;
        }
      }

      // Auto-heal falsely deduced generic public domains (e.g. Gmail for marktomake24@gmail.com)
      if (c.company && isGenericCompany(c.company, c.email)) {
        c.company = '';
        updateFields.company = '';
        changed = true;
      }

      // Auto-heal lowercase or all-caps recruiter names (e.g. "prabal" -> "Prabal", "gayatri" -> "Gayatri")
      if (c.name) {
        const formatted = formatRecruiterName(c.name);
        if (formatted && formatted !== c.name) {
          c.name = formatted;
          updateFields.name = c.name;
          changed = true;
        }
      }

      // Auto-heal greeting in body if name was lowercase (e.g. "Hi prabal," -> "Hi Prabal,")
      if (c.body && c.name) {
        const nameTrimmed = c.name.trim();
        if (nameTrimmed && nameTrimmed !== 'Hiring Team') {
          const lowerName = nameTrimmed.toLowerCase();
          const greetingRegex = new RegExp(`(^|\\n)(Hi|Dear|Hello|Hey)\\s+${lowerName}([,\\s])`, 'i');
          if (greetingRegex.test(c.body)) {
            c.body = c.body.replace(new RegExp(`(^|\\n)(Hi|Dear|Hello|Hey)\\s+${lowerName}([,\\s])`, 'gi'), `$1$2 ${nameTrimmed}$3`);
            updateFields.body = c.body;
            changed = true;
          }
        }
      }
      if (changed) {
        staleUpdates.push(Contact.updateOne({ _id: c._id }, { $set: updateFields }));
      }
    });

    if (staleUpdates.length > 0) {
      Promise.all(staleUpdates)
        .then(() => updateOutboundStatusMarkdown())
        .catch(err => console.error('[Contacts] Auto-heal background update failed:', err));
    }

    // Sort contacts by effective activity time (latest action / sentAt / generatedAt / extractedAt / updatedAt / createdAt first)
    contacts.sort((a: any, b: any) => getContactEffectiveTime(b) - getContactEffectiveTime(a));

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

    const cleanEmail = normalizeTextForEmailExtraction(email).trim();
    if (!cleanEmail) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    // 1. DNS MX and syntax check
    const isValid = await validateEmailExistence(cleanEmail);
    if (!isValid) {
      return NextResponse.json({ error: 'The email address domain does not exist or cannot receive emails (missing MX records).' }, { status: 400 });
    }

    // Check if email already exists (case-insensitive check)
    const escapedEmail = cleanEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const existing = await Contact.findOne({ email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') } });
    if (existing) {
      return NextResponse.json({ error: 'Contact with this email already exists' }, { status: 400 });
    }

    const contact = await Contact.create({
      email: cleanEmail,
      name: formatRecruiterName(name),
      company,
      role: sanitizeTargetRole(role),
      status: 'extracted',
      extractedAt: new Date(),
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

    if (name !== undefined) contact.name = formatRecruiterName(name);
    if (email !== undefined) contact.email = normalizeTextForEmailExtraction(email).trim();
    if (company !== undefined) {
      const cleanCompany = (company || '').trim();
      const lower = cleanCompany.toLowerCase();
      const isPlaceholder = ['your company', 'company', 'not provided', 'unknown', 'n/a', 'none', 'null', 'undefined', 'no company'].includes(lower);
      contact.company = isPlaceholder ? '' : cleanCompany;
    }
    if (role !== undefined) contact.role = sanitizeTargetRole(role);
    if (body.rawContext !== undefined) contact.rawContext = body.rawContext;
    if (status !== undefined) {
      contact.status = status;
      if (status === 'generated' && !contact.generatedAt) {
        contact.generatedAt = new Date();
      }
    }
    if (body.generatedAt !== undefined) {
      contact.generatedAt = new Date(body.generatedAt);
    }
    if (body.extractedAt !== undefined) {
      contact.extractedAt = new Date(body.extractedAt);
    }
    if (subject !== undefined) {
      contact.subject = stripPreConjunctionCommas(
        stripDiacriticsAndAccents(
          subject
            .replace(/\\r\\n/g, '\n')
            .replace(/\\n/g, '\n')
            .replace(/\\r/g, '')
            .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, '-')
        )
      );
    }
    if (emailBody !== undefined) {
      contact.body = stripPreConjunctionCommas(
        stripDiacriticsAndAccents(
          emailBody
            .replace(/\\r\\n/g, '\n')
            .replace(/\\n/g, '\n')
            .replace(/\\r/g, '')
            .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, '-')
        )
      );
    }

    if (!contact.idempotencyKey) {
      contact.idempotencyKey = `idem_${contact._id}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 9)}`;
    }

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
