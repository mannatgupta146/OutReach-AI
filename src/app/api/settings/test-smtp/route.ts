import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import connectDB from '@/lib/db';
import Profile from '@/models/Profile';

export async function POST() {
  try {
    await connectDB();
    const profile = await Profile.findOne({});

    const senderEmail = profile?.email || '';

    if (!senderEmail) {
      return NextResponse.json({
        error: 'Candidate email address is missing. Please save your email in Settings (Step 1: Credentials).'
      }, { status: 400 });
    }

    const googleClientId = process.env.GOOGLE_CLIENT_ID;
    const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const hasValidOAuthToken = profile?.gmailRefreshToken && 
      profile.gmailRefreshToken.length > 20 && 
      !['connected_oauth_token', 'active_google_oauth_token'].includes(profile.gmailRefreshToken);

    const isExplicitGoogle = profile?.authProvider === 'google';
    const shouldUseOAuth = Boolean(
      isExplicitGoogle &&
      profile?.authProvider !== 'smtp' &&
      googleClientId && 
      googleClientSecret && 
      hasValidOAuthToken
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

    const createTransport = (port: number, auth: any) => {
      const isPort465 = port === 465;
      return nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port,
        secure: isPort465,
        requireTLS: !isPort465,
        family: 4, // Force IPv4 to prevent IPv6 drops / 3s resets
        auth,
        connectionTimeout: 4000,
        greetingTimeout: 4000,
        socketTimeout: 10000,
        tls: {
          rejectUnauthorized: true,
          minVersion: 'TLSv1.2',
        },
      } as any);
    };

    const configuredPort = Number(process.env.SMTP_PORT) || 587;
    const primaryPort = configuredPort === 465 ? 465 : 587;
    const fallbackPort = primaryPort === 587 ? 465 : 587;

    let verified = false;
    let activeTransporter: any = null;
    let lastError: any = null;

    try {
      activeTransporter = createTransport(primaryPort, primaryAuth);
      await activeTransporter.verify();
      verified = true;
    } catch (err: any) {
      lastError = err;
      if (activeTransporter && typeof activeTransporter.close === 'function') {
        try { activeTransporter.close(); } catch {}
      }

      // If OAuth failed, failover immediately to Direct SMTP App Password without retrying port 465 with dead OAuth
      if (shouldUseOAuth && fallbackDirectAuth) {
        try {
          activeTransporter = createTransport(primaryPort, fallbackDirectAuth);
          await activeTransporter.verify();
          verified = true;
          if (profile?._id) {
            Profile.updateOne({ _id: profile._id }, { $set: { authProvider: 'smtp' } }).catch(() => {});
          }
        } catch (directErr: any) {
          lastError = directErr;
          try {
            activeTransporter = createTransport(fallbackPort, fallbackDirectAuth);
            await activeTransporter.verify();
            verified = true;
            if (profile?._id) {
              Profile.updateOne({ _id: profile._id }, { $set: { authProvider: 'smtp' } }).catch(() => {});
            }
          } catch (p465Err: any) {
            lastError = p465Err;
          }
        }
      } else {
        // Try fallback port for SMTP
        try {
          activeTransporter = createTransport(fallbackPort, primaryAuth);
          await activeTransporter.verify();
          verified = true;
        } catch (portErr: any) {
          lastError = portErr;
        }
      }
    } finally {
      if (activeTransporter && typeof activeTransporter.close === 'function') {
        try { activeTransporter.close(); } catch {}
      }
    }

    if (!verified) {
      throw lastError || new Error('Failed to verify Gmail connection');
    }

    return NextResponse.json({
      message: 'Gmail Connection verified successfully! Outbound transport is active.'
    });

  } catch (error: any) {
    console.error('Gmail connection test failed:', error);
    return NextResponse.json({
      error: error.message || 'Gmail Connection Test Failed'
    }, { status: 500 });
  }
}
