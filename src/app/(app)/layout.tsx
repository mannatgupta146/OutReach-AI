import SidebarNav from '@/components/SidebarNav';
import { BulkActionProvider } from '@/context/BulkActionContext';
import { Suspense } from 'react';

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="h-screen w-screen flex flex-col md:flex-row overflow-hidden bg-background text-foreground">
      <BulkActionProvider>
        {/* Sidebar Container */}
        <Suspense fallback={<aside className="w-full md:w-60 bg-background border-b md:border-b-0 md:border-r border-card-border flex flex-col h-auto md:h-screen shrink-0" />}>
          <SidebarNav />
        </Suspense>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 h-[calc(100vh-(--spacing(16)))] md:h-screen overflow-y-auto scroll-smooth bg-background p-4 md:px-6 md:py-5 lg:px-7 lg:py-6">
          <div className="max-w-7xl mx-auto h-full flex flex-col">
            {children}
          </div>
        </main>
      </BulkActionProvider>
    </div>
  );
}
