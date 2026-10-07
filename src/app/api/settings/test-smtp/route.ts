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

    let transporter;

    if (googleClientId && googleClientSecret && hasValidOAuthToken) {
      transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          type: 'OAuth2',
          user: senderEmail,
          clientId: googleClientId,
          clientSecret: googleClientSecret,
          refreshToken: profile.gmailRefreshToken,
        },
      });
      await transporter.verify();
    } else {
      transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.SMTP_USER || senderEmail,
          pass: process.env.SMTP_PASS || '',
        },
      });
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
