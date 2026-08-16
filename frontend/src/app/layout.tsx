import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import Link from 'next/link';
import SidebarNav from '@/components/SidebarNav';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'JobReach AI - Cold Email Agent',
  description: 'AI-powered recruiter email extractor and cold email personalization agent.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} dark`}>
      <body className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
        {/* Sidebar Container */}
        <SidebarNav />

        {/* Main Content Area */}
        <main className="flex-1 flex flex-col min-h-screen overflow-x-hidden">
          <header className="md:hidden flex items-center justify-between p-4 border-b border-card-border bg-card backdrop-blur-md sticky top-0 z-50">
            <span className="text-xl font-bold bg-linear-to-r from-primary to-accent bg-clip-text text-transparent">
              JobReach AI
            </span>
          </header>
          <div className="flex-1 p-6 md:p-10 max-w-7xl w-full mx-auto">
            {children}
          </div>
        </main>
      </body>
    </html>
  );
}
