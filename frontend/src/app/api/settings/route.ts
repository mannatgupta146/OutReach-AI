import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Profile from '@/models/Profile';

// GET: Fetch candidate settings/profile
export async function GET() {
  try {
    await connectDB();
    let profile = await Profile.findOne({});
    
    if (!profile) {
      // Create a default empty profile if none exists
      profile = await Profile.create({
        name: '',
        email: '',
        bio: '',
      });
    }

    // Return profile. We omit the raw base64 data to keep response size light, 
    // but we send a boolean indicating whether the resume exists.
    return NextResponse.json({
      name: profile.name,
      email: profile.email,
      bio: profile.bio,
      resumeName: profile.resumeName,
      hasResume: !!profile.resumeBase64,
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
    const bio = formData.get('bio') as string || '';
    const file = formData.get('file') as File | null;

    let profile = await Profile.findOne({});

    if (!profile) {
      profile = new Profile();
    }

    profile.name = name;
    profile.email = email;
    profile.bio = bio;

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
        bio: profile.bio,
        resumeName: profile.resumeName,
        hasResume: !!profile.resumeBase64,
      }
    });

  } catch (error: any) {
    console.error('Error updating profile settings:', error);
    return NextResponse.json({ error: error.message || 'Failed to update profile settings' }, { status: 500 });
  }
}
