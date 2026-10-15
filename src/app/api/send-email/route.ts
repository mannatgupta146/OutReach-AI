import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import Profile from '@/models/Profile';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';
import { calculateRoleMatchScore } from '@/lib/roleUtils';

// Module-level cooldown: if OAuth token fails (e.g. expired refresh token), bypass it to send instantly via App Password
let oauthFailedRecentlyAt = 0;
const OAUTH_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes

export async function POST(req: NextRequest) {
  let currentContact: any = null;

  try {
    await connectDB();
    const body = await req.json();
    const { contactId } = body;

    if (!contactId) {
      return NextResponse.json({ error: 'Contact ID is required' }, { status: 400 });
    }

    currentContact = await Contact.findById(contactId);
    if (!currentContact) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    if (!currentContact.subject || !currentContact.body) {
      return NextResponse.json({ error: 'Email content (subject/body) has not been generated or is empty' }, { status: 400 });
    }

    if (currentContact.status === 'sending') {
      return NextResponse.json({ error: 'This email is currently being sent.' }, { status: 400 });
    }

    // Set status to sending and increment attempts
    currentContact.status = 'sending';
    currentContact.sendAttempts = (currentContact.sendAttempts || 0) + 1;
    await currentContact.save();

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

    // Build auth options (if OAuth failed recently due to expired grant, bypass directly to working SMTP_PASS)
    const isOAuthCooldownActive = (Date.now() - oauthFailedRecentlyAt) < OAUTH_COOLDOWN_MS;
    const shouldUseOAuth = Boolean(
      googleClientId && 
      googleClientSecret && 
      hasValidOAuthToken && 
      (!isOAuthCooldownActive || !process.env.SMTP_PASS)
    );

    const primaryAuth = shouldUseOAuth
      ? {
          type: 'OAuth2' as const,
          user: senderEmail,
          clientId: googleClientId,
          clientSecret: googleClientSecret,
          refreshToken: profile.gmailRefreshToken,
        }
      : {
          user: process.env.SMTP_USER || senderEmail,
          pass: process.env.SMTP_PASS || '',
        };

    const fallbackDirectAuth = process.env.SMTP_PASS
      ? {
          user: process.env.SMTP_USER || senderEmail,
          pass: process.env.SMTP_PASS,
        }
      : null;

    const attachments = [];
    let resumeBase64 = profile?.resumeBase64;
    let resumeName = profile?.resumeName;
    let resumeMimeType = profile?.resumeMimeType || 'application/pdf';

    // Check if a saved role template matches currentContact.role and has a custom resume
    if (currentContact.role && profile?.resumeTemplates && profile.resumeTemplates.length > 0) {
      let bestScore = 0;
      let matchedResumeTpl: any = null;
      for (const tpl of profile.resumeTemplates) {
        if (!tpl.resumeBase64) continue;
        const score = calculateRoleMatchScore(currentContact.role, tpl.roleCategory || tpl.name);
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
    const bodyHtml = currentContact.body
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br />')
      // Simple regex replacement to find http/https URLs and wrap them in <a> tags
      .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color: #2563eb; text-decoration: none;">$1</a>');

    // Generate tracking pixel URL
    const appUrl = req.nextUrl.origin || 'http://localhost:3000';
    const trackingPixelUrl = `${appUrl}/api/track?id=${currentContact._id}`;
    const trackingHtml = `<img src="${trackingPixelUrl}" width="1" height="1" style="display:none;" />`;

    const mailOptions = {
      from: `"${senderName}" <${senderEmail}>`,
      to: currentContact.email,
      subject: currentContact.subject,
      text: currentContact.body, // Plain text fallback
      html: `<div style="font-family: sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b;">${bodyHtml}${trackingHtml}</div>`,
      attachments: attachments,
    };

    // Helper to create clean single-connection transporter (no socket pooling)
    const createTransport = (port: number, auth: any) => {
      const isPort465 = port === 465;
      return nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port,
        secure: isPort465,
        requireTLS: !isPort465,
        family: 4, // Force IPv4 to prevent IPv6 drops / 3s connection resets
        auth,
        connectionTimeout: 12000,
        greetingTimeout: 10000,
        socketTimeout: 20000,
        tls: {
          rejectUnauthorized: true,
          minVersion: 'TLSv1.2',
        },
      } as any);
    };

    const configuredPort = Number(process.env.SMTP_PORT) || 587;
    const primaryPort = configuredPort === 465 ? 465 : 587;
    const fallbackPort = primaryPort === 587 ? 465 : 587;

    let info: any = null;
    let activeTransporter: any = null;

    try {
      activeTransporter = createTransport(primaryPort, primaryAuth);
      info = await activeTransporter.sendMail(mailOptions);
    } catch (primaryErr: any) {
      console.warn(`[Email Dispatch] Primary attempt on port ${primaryPort} failed:`, primaryErr.message || primaryErr);
      if (activeTransporter && typeof activeTransporter.close === 'function') {
        try { activeTransporter.close(); } catch {}
      }

      const isConnError = primaryErr.code === 'ECONNECTION' || 
        primaryErr.command === 'CONN' || 
        primaryErr.code === 'ETIMEDOUT' || 
        primaryErr.code === 'ESOCKET' ||
        (primaryErr.message && primaryErr.message.toLowerCase().includes('connection closed'));

      const isAuthError = primaryErr.code === 'EAUTH' || 
        (primaryErr.message && (
          primaryErr.message.includes('invalid_grant') || 
          primaryErr.message.includes('Bad Request') || 
          primaryErr.message.includes('OAuth')
        ));

      // 1. Connection error fallback: Retry with alternate port (587 <-> 465)
      if (isConnError) {
        console.log(`[Email Dispatch] Retrying via fallback port ${fallbackPort}...`);
        activeTransporter = createTransport(fallbackPort, primaryAuth);
        try {
          info = await activeTransporter.sendMail(mailOptions);
        } catch (portFallbackErr: any) {
          console.warn(`[Email Dispatch] Fallback port ${fallbackPort} also failed:`, portFallbackErr.message || portFallbackErr);
          // If port fallback failed and auth might also be an issue, continue to auth fallback
        }
      }

      // 2. Auth error fallback: If OAuth was rejected, failover to Direct SMTP App Password
      if (!info && fallbackDirectAuth && (isAuthError || isConnError)) {
        console.log(`[Email Dispatch] Attempting failover to Direct SMTP App Password on port ${primaryPort}...`);
        activeTransporter = createTransport(primaryPort, fallbackDirectAuth);
        try {
          info = await activeTransporter.sendMail(mailOptions);
        } catch (directAuthErr: any) {
          console.warn(`[Email Dispatch] Direct SMTP App Password on port ${primaryPort} failed:`, directAuthErr.message || directAuthErr);
          activeTransporter = createTransport(fallbackPort, fallbackDirectAuth);
          info = await activeTransporter.sendMail(mailOptions);
        }
        if (info) {
          oauthFailedRecentlyAt = Date.now();
        }
      }

      if (!info) {
        throw primaryErr;
      }
    } finally {
      if (activeTransporter && typeof activeTransporter.close === 'function') {
        try { activeTransporter.close(); } catch {}
      }
    }

    console.log(`[Email Dispatch] Sent to ${currentContact.email} (Message-ID: ${info.messageId})`);

    // Update contact status
    currentContact.status = 'sent';
    currentContact.sentAt = new Date();
    currentContact.error = undefined;
    await currentContact.save();

    // Trigger markdown status tracker in the background (non-blocking)
    updateOutboundStatusMarkdown().catch((err) => console.error('Tracker background update error:', err));

    return NextResponse.json({
      message: 'Email sent successfully',
      messageId: info.messageId,
      contact: currentContact,
    });

  } catch (error: any) {
    console.error('Error sending email:', error);

    // Update contact status to failed if we had loaded it
    if (currentContact) {
      try {
        currentContact.status = 'failed';
        currentContact.error = error.message || 'Gmail delivery failed';
        await currentContact.save();
      } catch (dbErr) {
        console.error('Failed to update contact status to failed on email sending error:', dbErr);
      }
    }

    // Trigger markdown status tracker in the background (non-blocking)
    updateOutboundStatusMarkdown().catch((err) => console.error('Tracker error on failure:', err));

    return NextResponse.json({ error: error.message || 'Failed to send email' }, { status: 500 });
  }
}
