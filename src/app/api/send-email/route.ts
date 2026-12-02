import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';
import Profile from '@/models/Profile';
import { updateOutboundStatusMarkdown } from '@/lib/tracker';
import { calculateRoleMatchScore } from '@/lib/roleUtils';

// Module-level cooldown: if OAuth token fails or SMTP is preferred, bypass directly to high-speed App Password
let oauthFailedRecentlyAt = Date.now(); // Default to active cooldown if server restarts so valid SMTP_PASS is prioritized
const OAUTH_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours cooldown

// In-process lock to prevent duplicate concurrent dispatches for the same contact
const inFlightDispatches = new Set<string>();

export function resetOAuthCooldown() {
  oauthFailedRecentlyAt = 0;
}

export async function POST(req: NextRequest) {
  let currentContact: any = null;
  let lockedContactId: string | null = null;

  try {
    await connectDB();
    const body = await req.json();
    const { contactId, force, subject, body: customBody, idempotencyKey: providedKey } = body;

    if (!contactId) {
      return NextResponse.json({ error: 'Contact ID is required' }, { status: 400 });
    }

    const existingContact = await Contact.findById(contactId);
    if (!existingContact) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    const effectiveKey = providedKey || existingContact.idempotencyKey || `idem_${existingContact._id}_${Date.now().toString(36)}`;

    // True idempotency check: if already dispatched under this key, return cached success without resending
    if (existingContact.lastSentIdempotencyKey === effectiveKey && existingContact.status === 'sent') {
      console.log(`[Email Dispatch] Idempotent request for key "${effectiveKey}". Email already sent. Returning cached success.`);
      return NextResponse.json({
        message: 'Email already dispatched successfully under this idempotency key',
        idempotent: true,
        messageId: existingContact.messageId || 'cached-idempotent-dispatch',
        contact: existingContact,
      });
    }

    if (inFlightDispatches.has(contactId)) {
      return NextResponse.json({
        error: 'An email dispatch for this contact is already in progress. Please wait a moment.'
      }, { status: 409 });
    }

    inFlightDispatches.add(contactId);
    lockedContactId = contactId;

    const effectiveSubject = subject || existingContact.subject;
    const effectiveBody = customBody || existingContact.body;

    if (!effectiveSubject || !effectiveBody) {
      return NextResponse.json({ error: 'Email content (subject/body) has not been generated or is empty' }, { status: 400 });
    }

    if (existingContact.status === 'sending') {
      return NextResponse.json({ error: 'This email is currently being sent.' }, { status: 409 });
    }

    if (existingContact.status === 'sent' && !force) {
      return NextResponse.json({
        error: 'This email has already been sent.',
        alreadySent: true
      }, { status: 409 });
    }

    // Atomically transition document status to 'sending' and increment sendAttempts
    const updatedContact = await Contact.findOneAndUpdate(
      {
        _id: contactId,
        status: force ? { $ne: 'sending' } : { $nin: ['sending', 'sent'] }
      },
      {
        $set: {
          status: 'sending',
          idempotencyKey: effectiveKey,
          ...(subject ? { subject } : {}),
          ...(customBody ? { body: customBody } : {})
        },
        $inc: { sendAttempts: 1 }
      },
      { returnDocument: 'after' }
    );

    if (!updatedContact) {
      return NextResponse.json({
        error: 'Could not acquire sending lock. This email is already sending or was already sent.'
      }, { status: 409 });
    }

    currentContact = updatedContact;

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

    // Direct SMTP App Password is confirmed working and lightning-fast (< 500ms).
    // OAuth is only used if profile is explicitly 'google', token is present, and OAuth has not failed.
    const isExplicitGoogle = profile?.authProvider === 'google';
    const isOAuthCooldownActive = (Date.now() - oauthFailedRecentlyAt) < OAUTH_COOLDOWN_MS;
    const shouldUseOAuth = Boolean(
      isExplicitGoogle &&
      profile?.authProvider !== 'smtp' &&
      googleClientId && 
      googleClientSecret && 
      hasValidOAuthToken && 
      !isOAuthCooldownActive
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
        connectionTimeout: 4000, // Reduced from 12000ms to 4000ms for instant failover
        greetingTimeout: 4000,   // Reduced from 10000ms to 4000ms
        socketTimeout: 10000,    // Reduced from 20000ms to 10000ms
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

      // If primaryAuth was OAuth, never waste 5-10s retrying port 465 with the same dead OAuth token.
      // Jump immediately to Direct SMTP App Password if available.
      if (shouldUseOAuth && fallbackDirectAuth) {
        console.log(`[Email Dispatch] OAuth attempt failed. Instantly failing over to Direct SMTP App Password on port ${primaryPort}...`);
        try {
          activeTransporter = createTransport(primaryPort, fallbackDirectAuth);
          info = await activeTransporter.sendMail(mailOptions);
        } catch (directPortErr: any) {
          console.warn(`[Email Dispatch] Direct SMTP on port ${primaryPort} failed, trying port ${fallbackPort}...`, directPortErr.message || directPortErr);
          if (activeTransporter && typeof activeTransporter.close === 'function') {
            try { activeTransporter.close(); } catch {}
          }
          activeTransporter = createTransport(fallbackPort, fallbackDirectAuth);
          info = await activeTransporter.sendMail(mailOptions);
        }

        if (info) {
          oauthFailedRecentlyAt = Date.now();
          if (profile?._id) {
            Profile.updateOne({ _id: profile._id }, { $set: { authProvider: 'smtp' } }).catch(() => {});
            console.log('[Email Dispatch] Persisted authProvider: "smtp" to DB Profile for instant zero-latency future sends.');
          }
        }
      } else {
        // If primaryAuth was already SMTP or no fallbackDirectAuth, retry alternate port
        const isConnError = primaryErr.code === 'ECONNECTION' || 
          primaryErr.command === 'CONN' || 
          primaryErr.code === 'ETIMEDOUT' || 
          primaryErr.code === 'ESOCKET' ||
          (primaryErr.message && primaryErr.message.toLowerCase().includes('connection closed'));

        if (isConnError) {
          console.log(`[Email Dispatch] Retrying via fallback port ${fallbackPort}...`);
          activeTransporter = createTransport(fallbackPort, primaryAuth);
          try {
            info = await activeTransporter.sendMail(mailOptions);
          } catch (portFallbackErr: any) {
            console.warn(`[Email Dispatch] Fallback port ${fallbackPort} also failed:`, portFallbackErr.message || portFallbackErr);
          }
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
    currentContact.lastSentIdempotencyKey = effectiveKey;
    currentContact.messageId = info.messageId;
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
  } finally {
    if (lockedContactId) {
      inFlightDispatches.delete(lockedContactId);
    }
  }
}
