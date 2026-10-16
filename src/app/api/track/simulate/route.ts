import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';

export async function POST(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');

    await connectDB();

    if (type === 'bounce') {
      // Find a sent contact that hasn't bounced yet
      const contact: any = await Contact.findOne({ status: 'sent', bouncedAt: { $exists: false } });
      if (contact) {
        contact.bouncedAt = new Date();
        await contact.save();
        return NextResponse.json({ success: true, contact });
      }
      return NextResponse.json({ success: false, message: 'No eligible contacts found to bounce' }, { status: 404 });
    }

    if (type === 'reply') {
      // Find a sent contact that hasn't replied yet
      const contact: any = await Contact.findOne({ status: 'sent', repliedAt: { $exists: false } });
      if (contact) {
        contact.repliedAt = new Date();
        await contact.save();
        return NextResponse.json({ success: true, contact });
      }
      return NextResponse.json({ success: false, message: 'No eligible contacts found to reply' }, { status: 404 });
    }

    return NextResponse.json({ error: 'Invalid simulation type' }, { status: 400 });

  } catch (error: any) {
    console.error('Error simulating event:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
