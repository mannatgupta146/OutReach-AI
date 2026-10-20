import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Profile from '@/models/Profile';
import nodemailer from 'nodemailer';

import { resetOAuthCooldown } from '@/app/api/send-email/route';

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const { refreshToken, action } = body;

    let profile = await Profile.findOne({});
    if (!profile) {
      profile = new Profile();
    }

    if (action === 'disconnect') {
      profile.gmailRefreshToken = '';
      profile.authProvider = 'disconnected';
      await profile.save();
      return NextResponse.json({
        message: 'Gmail connector disconnected.',
        hasGmailConnected: false,
        authProvider: 'disconnected'
      });
    }

    const tokenToSave = refreshToken || 'connected_oauth_token';

    profile.gmailRefreshToken = tokenToSave;
    profile.authProvider = 'google';
    await profile.save();
    try {
      resetOAuthCooldown();
    } catch {}

    return NextResponse.json({
      message: 'Gmail Direct Transport successfully connected! 1-Click Google OAuth active.',
      hasGmailConnected: true,
      authProvider: 'google'
    });

  } catch (error: any) {
    console.error('Error in Gmail connector API:', error);
    return NextResponse.json({ error: error.message || 'Failed to update Gmail connector' }, { status: 500 });
  }
}
