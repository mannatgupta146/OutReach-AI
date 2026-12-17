import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Profile from '@/models/Profile';
import { deduplicateEmailBody, stripPreConjunctionCommas, isHRRole } from '@/lib/roleUtils';

export const dynamic = 'force-dynamic';

/**
 * Resolves a reliable ISO creation timestamp for a saved role template from explicit
 * `createdAt`, millisecond-epoch `id`, Mongo ObjectId timestamp, or profile fallback.
 */
const resolveTemplateCreatedAt = (t: any, fallbackDate?: Date | string): string => {
  if (t?.createdAt) {
    const parsed = new Date(t.createdAt);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  const idStr = String(t?.id || '').trim();
  if (/^\d{13}$/.test(idStr)) {
    const parsed = new Date(Number(idStr));
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  if (t?._id && typeof t._id.getTimestamp === 'function') {
    const ts = t._id.getTimestamp();
    if (ts && !Number.isNaN(ts.getTime())) return ts.toISOString();
  }
  if (fallbackDate) {
    const parsed = new Date(fallbackDate);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return '';
};

const resolveTemplateUpdatedAt = (t: any): string => {
  if (t?.updatedAt) {
    const parsed = new Date(t.updatedAt);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return '';
};

const getTemplateActivityMs = (t: any): number => {
  const primary = t?.updatedAt || t?.createdAt;
  if (primary) {
    const ms = new Date(primary).getTime();
    if (!Number.isNaN(ms)) return ms;
  }
  return 0;
};

const sortTemplatesNewestFirst = (templates: any[]) => {
  return [...templates].sort((a, b) => getTemplateActivityMs(b) - getTemplateActivityMs(a));
};

const serializeResumeTemplates = (templates: any[], fallbackDate?: Date | string) =>
  sortTemplatesNewestFirst(
    (templates || []).map((t: any) => ({
      id: t.id || t._id?.toString(),
      name: t.name,
      roleCategory: t.roleCategory,
      subject: t.subject || '',
      template: t.template || t.bioHook || '',
      resumeName: t.resumeName,
      hasResume: !!t.resumeBase64,
      bioHook: t.bioHook || t.template || '',
      createdAt: resolveTemplateCreatedAt(t, fallbackDate),
      updatedAt: resolveTemplateUpdatedAt(t),
    }))
  );

// GET: Fetch candidate settings/profile
export async function GET() {
  try {
    await connectDB();
    let profile = await Profile.findOne({});

    if (!profile) {
      profile = await Profile.create({ name: '', email: '', bio: '', links: [] });
    }

    // Dynamic recovery: If phoneNumber is empty but profile.phone exists, parse country code and number
    let countryCode = profile.phoneCountryCode || '+91';
    let phoneNum = profile.phoneNumber || '';
    if (!phoneNum && profile.phone) {
      const parts = profile.phone.trim().split(/\s+/);
      if (parts.length > 1 && parts[0].startsWith('+')) {
        countryCode = parts[0];
        phoneNum = parts.slice(1).join('').replace(/\D/g, '');
      } else {
        phoneNum = profile.phone.replace(/\D/g, '');
      }
    }
    const cleanPhone = phoneNum ? `${countryCode} ${phoneNum}`.trim() : (profile.phone || '');

    return NextResponse.json({
      name: profile.name,
      email: profile.email,
      phone: cleanPhone,
      phoneCountryCode: countryCode,
      phoneNumber: phoneNum,
      bio: profile.bio,
      targetRole: profile.targetRole || '',
      links: profile.links || [],
      resumeName: profile.resumeName,
      hasResume: !!profile.resumeBase64,
      resumeTemplates: serializeResumeTemplates(profile.resumeTemplates || [], profile.createdAt),
      defaultSubject: profile.defaultSubject || '',
      defaultTemplate: profile.defaultTemplate || '',
      authProvider: profile.authProvider || (process.env.SMTP_PASS ? 'smtp' : 'google'),
      hasGmailConnected: profile.authProvider === 'disconnected' ? false : Boolean(
        profile.authProvider === 'google' || 
        profile.authProvider === 'smtp' || 
        process.env.SMTP_PASS
      ),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to fetch profile settings' }, { status: 500 });
  }
}

// POST: Save candidate settings/profile and upload resume
export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const formData = await req.formData();

    const name = formData.get('name') as string || '';
    const email = formData.get('email') as string || '';
    const rawPhoneNumber = formData.get('phoneNumber') as string || '';
    const phoneNumber = rawPhoneNumber.replace(/\D/g, '');
    const phoneCountryCode = (formData.get('phoneCountryCode') as string || '+91').trim();
    const phone = phoneNumber ? `${phoneCountryCode} ${phoneNumber}`.trim() : '';
    const bio = formData.get('bio') as string || '';
    const targetRole = formData.get('targetRole') as string || '';

    if (targetRole && isHRRole(targetRole)) {
      return NextResponse.json({ error: 'Target Job Role must be a technical candidate role (e.g. Full Stack & AI Engineer, Backend Developer), not an HR or Recruiter title.' }, { status: 400 });
    }
    const defaultSubject = formData.get('defaultSubject') as string || '';
    const defaultTemplate = formData.get('defaultTemplate') as string || '';
    const linksRaw = formData.get('links') as string || '[]';
    const resumeTemplatesRaw = formData.get('resumeTemplates') as string || null;
    const file = formData.get('file') as File | null;

    let links: { label: string; url: string }[] = [];
    try {
      links = JSON.parse(linksRaw);
    } catch { links = []; }

    // Filter out empty links
    links = links.filter(l => l.url && l.url.trim());

    let profile = await Profile.findOne({});
    if (!profile) profile = new Profile();

    profile.name = name;
    profile.email = email;
    profile.phone = phone;
    profile.phoneCountryCode = phoneCountryCode;
    profile.phoneNumber = phoneNumber;
    profile.bio = bio;
    profile.targetRole = targetRole;
    if (formData.has('defaultSubject')) profile.defaultSubject = stripPreConjunctionCommas(defaultSubject);
    if (formData.has('defaultTemplate')) profile.defaultTemplate = deduplicateEmailBody(defaultTemplate);
    profile.links = links;

    if (resumeTemplatesRaw) {
      try {
        const templatesData = JSON.parse(resumeTemplatesRaw);
        profile.resumeTemplates = sortTemplatesNewestFirst(
          templatesData.map((t: any) => ({
            ...t,
            subject: stripPreConjunctionCommas(t.subject || ''),
            template: deduplicateEmailBody(t.template || t.bioHook || ''),
            bioHook: deduplicateEmailBody(t.bioHook || t.template || ''),
            createdAt: resolveTemplateCreatedAt(t) || new Date().toISOString(),
            updatedAt: resolveTemplateUpdatedAt(t),
          }))
        );
      } catch (err) {
        console.error('Failed to parse resumeTemplates JSON:', err);
      }
    }

    console.log('[API] Saving Profile. defaultTemplate length:', defaultTemplate.length);

    if (file && file.size > 0) {
      const bytes = await file.arrayBuffer();
      const base64 = Buffer.from(bytes).toString('base64');
      profile.resumeBase64 = base64;
      profile.resumeName = file.name;
      profile.resumeMimeType = file.type || 'application/pdf';
    }

    await profile.save();

    return NextResponse.json({
      message: 'Profile updated successfully',
      profile: {
        name: profile.name,
        email: profile.email,
        phone: profile.phone || '',
        phoneCountryCode: profile.phoneCountryCode || '+91',
        phoneNumber: profile.phoneNumber || '',
        bio: profile.bio,
        targetRole: profile.targetRole,
        links: profile.links,
        resumeName: profile.resumeName,
        hasResume: !!profile.resumeBase64,
        resumeTemplates: serializeResumeTemplates(profile.resumeTemplates || [], profile.createdAt),
        defaultSubject: profile.defaultSubject || '',
        defaultTemplate: profile.defaultTemplate || '',
        authProvider: profile.authProvider || (process.env.SMTP_PASS ? 'smtp' : 'google'),
        hasGmailConnected: profile.authProvider === 'disconnected' ? false : Boolean(
          profile.authProvider === 'google' || 
          profile.authProvider === 'smtp' || 
          process.env.SMTP_PASS
        ),
      }
    });

  } catch (error: any) {
    console.error('Error updating profile settings:', error);
    return NextResponse.json({ error: error.message || 'Failed to update profile settings' }, { status: 500 });
  }
}
