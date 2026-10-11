import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import Profile from '@/models/Profile';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';
import { calculateRoleMatchScore } from '@/lib/roleUtils';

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

    if (!contact.subject || !contact.body) {
      return NextResponse.json({ error: 'Email content (subject/body) has not been generated or is empty' }, { status: 400 });
    }

    if (contact.status === 'sending') {
      return NextResponse.json({ error: 'This email is currently being sent.' }, { status: 400 });
    }

    // Set status to sending and increment attempts
    contact.status = 'sending';
    contact.sendAttempts = (contact.sendAttempts || 0) + 1;
    await contact.save();

    // Fetch candidate profile to attach resume
    const profile = await Profile.findOne({}).lean();
    
    const senderName = profile?.name || 'Job Seeker';
    const senderEmail = profile?.email || '';
    const googleClientId = process.env.GOOGLE_CLIENT_ID;
    const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const hasValidOAuthToken = profile?.gmailRefreshToken && 
      profile.gmailRefreshToken.length > 20 && 
      !['connected_oauth_token', 'active_google_oauth_token'].includes(profile.gmailRefreshToken);

    if (!senderEmail) {
      throw new Error('Please save your candidate name and email address in Settings (Step 1: Credentials).');
    }

    let transporter;

    if (googleClientId && googleClientSecret && hasValidOAuthToken) {
      // Real Google OAuth2 Transport
      transporter = nodemailer.createTransport({
        service: 'gmail',
        pool: true,
        auth: {
          type: 'OAuth2',
          user: senderEmail,
          clientId: googleClientId,
          clientSecret: googleClientSecret,
          refreshToken: profile.gmailRefreshToken,
        },
      });
    } else {
      // Standard Direct Transport fallback
      transporter = nodemailer.createTransport({
        service: 'gmail',
        pool: true,
        auth: {
          user: process.env.SMTP_USER || senderEmail,
          pass: process.env.SMTP_PASS || '',
        },
      });
    }

    const attachments = [];
    let resumeBase64 = profile?.resumeBase64;
    let resumeName = profile?.resumeName;
    let resumeMimeType = profile?.resumeMimeType || 'application/pdf';

    // Check if a saved role template matches contact.role and has a custom resume
    if (contact.role && profile?.resumeTemplates && profile.resumeTemplates.length > 0) {
      let bestScore = 0;
      let matchedResumeTpl: any = null;
      for (const tpl of profile.resumeTemplates) {
        if (!tpl.resumeBase64) continue;
        const score = calculateRoleMatchScore(contact.role, tpl.roleCategory || tpl.name);
        if (score > bestScore) {
          bestScore = score;
          matchedResumeTpl = tpl;
        }
      }
      if (bestScore >= 15 && matchedResumeTpl) {
        resumeBase64 = matchedResumeTpl.resumeBase64;
        resumeName = matchedResumeTpl.resumeName || resumeName;
        resumeMimeType = matchedResumeTpl.resumeMimeType || resumeMimeType;
      }
    }

    if (resumeBase64 && resumeName) {
      attachments.push({
        filename: resumeName,
        content: Buffer.from(resumeBase64, 'base64'),
        contentType: resumeMimeType,
      });
    }

    // Convert body newlines to HTML elements and auto-link URLs for the HTML variant
    const bodyHtml = contact.body
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br />')
      // Simple regex replacement to find http/https URLs and wrap them in <a> tags
      .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color: #2563eb; text-decoration: none;">$1</a>');

    // Generate tracking pixel URL
    const appUrl = req.nextUrl.origin || 'http://localhost:3000';
    const trackingPixelUrl = `${appUrl}/api/track?id=${contact._id}`;
    const trackingHtml = `<img src="${trackingPixelUrl}" width="1" height="1" style="display:none;" />`;

    const mailOptions = {
      from: `"${senderName}" <${senderEmail}>`,
      to: contact.email,
      subject: contact.subject,
      text: contact.body, // Plain text fallback
      html: `<div style="font-family: sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b;">${bodyHtml}${trackingHtml}</div>`,
      attachments: attachments,
    };

    // Send email
    const info = await transporter.sendMail(mailOptions);
    console.log(`[Email Dispatch] Sent to ${contact.email} (Message-ID: ${info.messageId})`);

    // Update contact status
    contact.status = 'sent';
    contact.sentAt = new Date();
    contact.error = undefined;
    await contact.save();

    // Trigger markdown status tracker in the background (non-blocking)
    updateOutboundStatusMarkdown().catch((err) => console.error('Tracker background update error:', err));

    return NextResponse.json({
      message: 'Email sent successfully',
      messageId: info.messageId,
      contact,
    });

  } catch (error: any) {
    console.error('Error sending email:', error);

    // Update contact status to failed
    try {
      const body = await req.json().catch(() => ({}));
      if (body.contactId) {
        const contact = await Contact.findById(body.contactId);
        if (contact) {
          contact.status = 'failed';
          contact.error = error.message || 'Gmail delivery failed';
          await contact.save();
        }
      }
    } catch (dbErr) {
      console.error('Failed to update contact status to failed on email sending error:', dbErr);
    }

    // Trigger markdown status tracker in the background (non-blocking)
    updateOutboundStatusMarkdown().catch((err) => console.error('Tracker error on failure:', err));

    return NextResponse.json({ error: error.message || 'Failed to send email' }, { status: 500 });
  }
}
