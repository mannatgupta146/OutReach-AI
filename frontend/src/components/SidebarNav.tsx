'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Users, 
  Mail, 
  Settings, 
  User, 
  Send 
} from 'lucide-react';
import { useState, useEffect } from 'react';

export default function SidebarNav() {
  const pathname = usePathname();
  const [profileName, setProfileName] = useState<string>('Candidate');
  const [hasResume, setHasResume] = useState<boolean>(false);

  useEffect(() => {
    // Fetch profile info to update navbar bottom section
    const fetchProfile = async () => {
      try {
        const res = await fetch('/api/settings');
        if (res.ok) {
          const data = await res.json();
          if (data.name) {
            setProfileName(data.name);
          }
          setHasResume(data.hasResume);
        }
      } catch (err) {
        console.error('Failed to fetch profile in navbar:', err);
      }
    };
    fetchProfile();
  }, [pathname]); // Refresh when navigating to pick up profile updates

  const navItems = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Contacts & Leads', href: '/contacts', icon: Users },
    { name: 'Email Generator', href: '/email-generator', icon: Mail },
    { name: 'Settings', href: '/settings', icon: Settings },
  ];

  return (
    <aside className="w-full md:w-64 bg-card/40 border-b md:border-b-0 md:border-r border-card-border backdrop-blur-md flex flex-col h-auto md:h-screen sticky top-0 z-40">
      {/* Header / Logo */}
      <div className="p-6 border-b border-card-border flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-linear-to-tr from-primary to-accent flex items-center justify-center glow-blue">
          <Send className="w-4 h-4 text-white" />
        </div>
        <span className="text-xl font-bold bg-linear-to-r from-primary via-accent to-secondary bg-clip-text text-transparent">
          JobReach AI
        </span>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-4 space-y-2 flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-medium whitespace-nowrap md:whitespace-normal w-full
                ${isActive 
                  ? 'bg-primary/10 text-primary border-l-2 border-primary shadow-sm shadow-primary/5' 
                  : 'text-muted hover:text-white hover:bg-white/5 border-l-2 border-transparent'
                }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-primary' : 'text-muted'}`} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {/* User Section at the bottom */}
      <div className="p-6 border-t border-card-border hidden md:flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-white/5 border border-card-border flex items-center justify-center relative">
          <User className="w-5 h-5 text-muted" />
          <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-background 
            ${hasResume ? 'bg-success animate-pulse' : 'bg-error'}`} 
            title={hasResume ? 'Resume uploaded' : 'Resume missing'}
          />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-white truncate">{profileName}</p>
          <p className="text-xs text-muted truncate">
            {hasResume ? 'Resume Ready' : 'Upload Resume'}
          </p>
        </div>
      </div>
    </aside>
  );
}
