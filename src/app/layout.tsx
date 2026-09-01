import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { Suspense } from 'react';
import Link from 'next/link';
import SidebarNav from '@/components/SidebarNav';

import { BulkActionProvider } from '@/context/BulkActionContext';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'OutReach AI - Cold Email Agent',
  description: 'AI-powered recruiter email extractor and cold email personalization agent.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="h-screen w-screen bg-background text-foreground flex flex-col md:flex-row overflow-hidden">
        <BulkActionProvider>
          {/* Sidebar Container */}
          <Suspense fallback={<aside className="w-full md:w-64 bg-[#f3eedd] border-b md:border-b-0 md:border-r border-card-border flex flex-col h-auto md:h-screen shrink-0" />}>
            <SidebarNav />
          </Suspense>

          {/* Main Content Area */}
          <main className="flex-1 flex flex-col h-screen overflow-hidden">
            <header className="md:hidden flex items-center justify-between p-4 border-b border-card-border bg-card backdrop-blur-md sticky top-0 z-50">
              <span className="text-xl font-bold text-zinc-900">
                OutReach AI
              </span>
            </header>
            <div className="flex-1 overflow-y-auto p-6 md:p-10 max-w-6xl w-full mx-auto">
              {children}
            </div>
          </main>
        </BulkActionProvider>
      </body>
    </html>
  );
}
