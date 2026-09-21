import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'OutReach AI',
  description: 'AI-powered bulk email outreach for recruiters',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="light">
      <body suppressHydrationWarning className={`${inter.className} min-h-screen w-screen bg-background text-foreground overflow-x-hidden`}>
        {children}
      </body>
    </html>
  );
}
