import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Profile from '@/models/Profile';

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const code = searchParams.get('code');
  const baseUrl = req.nextUrl.origin || process.env.NEXTAUTH_URL || 'http://localhost:3000';

  if (!code) {
    return NextResponse.redirect(`${baseUrl}/settings?error=oauth_code_missing`);
  }

  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${baseUrl}/api/auth/callback/google`;

    // Exchange auth code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId || '',
        client_secret: clientSecret || '',
        redirect_uri: redirectUri,
        grant_type: 'authorization_code'
      })
    });

    const tokenData = await tokenRes.json();

    if (!tokenRes.ok || tokenData.error) {
      console.error('[Google OAuth Callback] Token exchange failed:', tokenData);
      return NextResponse.redirect(`${baseUrl}/settings?error=${encodeURIComponent(tokenData.error_description || tokenData.error || 'Token exchange failed')}`);
    }

    const refreshToken = tokenData.refresh_token;

    await connectDB();
    let profile = await Profile.findOne({});
    if (!profile) profile = new Profile();

    if (refreshToken) {
      profile.gmailRefreshToken = refreshToken;
    }
    profile.authProvider = 'google';
    await profile.save();

    return NextResponse.redirect(`${baseUrl}/settings?gmail_connected=true`);
  } catch (err: any) {
    console.error('[Google OAuth Callback] Exception:', err);
    return NextResponse.redirect(`${baseUrl}/settings?error=${encodeURIComponent(err.message)}`);
  }
}
