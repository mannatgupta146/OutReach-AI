import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

export async function POST() {
  try {
    const host = process.env.SMTP_HOST;
    const port = parseInt(process.env.SMTP_PORT || '587');
    const secure = process.env.SMTP_SECURE === 'true';
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS?.replace(/\s+/g, '');

    if (!host || !user || !pass) {
      return NextResponse.json({ 
        error: 'SMTP Host, User, and Pass must be configured in your .env.local file.' 
      }, { status: 400 });
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user,
        pass,
      },
    });

    // Verify SMTP connection
    await transporter.verify();

    return NextResponse.json({
      message: 'SMTP credentials verified successfully! The connection is active.'
    });

  } catch (error: any) {
    console.error('SMTP verification failed:', error);
    return NextResponse.json({ 
      error: error.message || 'SMTP Connection Test Failed' 
    }, { status: 500 });
  }
}
