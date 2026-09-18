import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Contact from '@/models/Contact';

// A base64 string representing a 1x1 transparent GIF
const TRANSPARENT_GIF_BASE64 = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (id) {
      // Background DB update
      // We don't await this so the response is as fast as possible
      connectDB().then(async () => {
        try {
          const contact = await Contact.findById(id);
          if (contact && !contact.openedAt) {
            contact.openedAt = new Date();
            await contact.save();
          }
        } catch (dbErr) {
          console.error('Error updating openedAt for contact:', id, dbErr);
        }
      });
    }

  } catch (err) {
    console.error('Error in track route:', err);
  }

  // Always return the 1x1 transparent GIF buffer
  const buffer = Buffer.from(TRANSPARENT_GIF_BASE64, 'base64');
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': 'image/gif',
      'Content-Length': buffer.length.toString(),
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
      'Pragma': 'no-cache',
      'Expires': '0',
    },
  });
}
