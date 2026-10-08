"use client"

import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import {
  LayoutDashboard,
  Users,
  Mail,
  Settings,
  User,
  Send,
  BookOpen,
  BarChart3,
} from "lucide-react"
import { useState, useEffect } from "react"

export default function SidebarNav() {
  const pathname = usePathname()
  const [profileName, setProfileName] = useState<string>("Candidate")
  const [hasResume, setHasResume] = useState<boolean>(false)

  const searchParams = useSearchParams()
  const activeSection = searchParams.get("section") || "getting-started"

  useEffect(() => {
    // Fetch profile info to update navbar bottom section
    const fetchProfile = async () => {
      try {
        const res = await fetch("/api/settings")
        if (res.ok) {
          const data = await res.json()
          if (data.name) {
            setProfileName(data.name)
          }
          setHasResume(data.hasResume)
        }
      } catch (err) {
        console.error("Failed to fetch profile in navbar:", err)
      }
    }

    fetchProfile()

    const handleProfileUpdate = () => {
      fetchProfile()
    }

    window.addEventListener("profileUpdated", handleProfileUpdate)
    return () => {
      window.removeEventListener("profileUpdated", handleProfileUpdate)
    }
  }, []) // Run once on mount and update on custom event

  const navItems = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Email & Leads", href: "/contacts", icon: Mail },
    { name: "Analytics", href: "/analytics", icon: BarChart3 },
    { name: "Settings", href: "/settings", icon: Settings },
    { name: "Documentation", href: "/documentation", icon: BookOpen },
  ]

  return (
    <aside className="w-full md:w-56 lg:w-60 bg-[#f3eedd] border-b md:border-b-0 md:border-r border-card-border flex flex-col h-auto md:h-screen sticky top-0 z-40">
      {/* Header / Logo */}
      <div className="p-4.5 border-b border-card-border flex items-center gap-2.5">
        <div className="group cursor-pointer w-8.5 h-8.5 rounded-xl bg-orange flex items-center justify-center transition-all duration-300 hover:scale-105 border border-white/40 shadow-xs shrink-0 relative overflow-hidden">
          <Send
            color="#ffffff"
            stroke="#ffffff"
            className="relative z-10 w-4.5 h-4.5 text-white stroke-white transform transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:-rotate-12"
            strokeWidth={2.4}
          />
        </div>
        <span className="font-bold text-xl tracking-tight text-stone-800">
          OutReach AI
        </span>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-3 space-y-1 flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href

          return (
            <div key={item.href} className="w-full">
              <Link
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-200 text-[13.8px] whitespace-nowrap md:whitespace-normal w-full
                  ${
                    isActive
                      ? "bg-white text-stone-900 border-l-4 border-orange shadow-xs font-medium"
                      : "text-stone-600 hover:text-stone-900 hover:bg-stone-200/50 border-l-4 border-transparent font-normal"
                  }`}
              >
                <Icon
                  className={`w-4.5 h-4.5 ${isActive ? "text-orange" : "text-stone-500"}`}
                />
                {item.name}
              </Link>

              {/* Nested Docs Navigation items */}
              {item.href === "/documentation" && isActive && (
                <div className="ml-7 mt-1 space-y-0 hidden md:flex md:flex-col pb-1">
                  {/* Item 1: Getting Started */}
                  <Link
                    href="/documentation?section=getting-started"
                    className="flex items-center gap-2.5 py-1.5 text-[13px] text-stone-600 hover:text-stone-900 group"
                  >
                    <div className="w-4 h-6 relative shrink-0 select-none">
                      <div className="absolute left-1.75 top-0 bottom-0 w-px bg-stone-300" />
                      <div className="absolute left-1.75 top-3 w-2.5 h-px bg-stone-300" />
                    </div>
                    <span
                      className={`transition-all ${activeSection === "getting-started" ? "text-stone-900 font-semibold" : "text-stone-500 font-normal"}`}
                    >
                      Getting Started
                    </span>
                  </Link>

                  {/* Item 2: SMTP Configuration */}
                  <Link
                    href="/documentation?section=smtp-setup"
                    className="flex items-center gap-2.5 py-1.5 text-[13px] text-stone-600 hover:text-stone-900 group"
                  >
                    <div className="w-4 h-6 relative shrink-0 select-none">
                      <div className="absolute left-1.75 top-0 bottom-0 w-px bg-stone-300" />
                      <div className="absolute left-1.75 top-3 w-2.5 h-px bg-stone-300" />
                    </div>
                    <span
                      className={`transition-all ${activeSection === "smtp-setup" ? "text-stone-900 font-semibold" : "text-stone-500 font-normal"}`}
                    >
                      Google OAuth Setup
                    </span>
                  </Link>

                  {/* Item 3: AI Personalization */}
                  <Link
                    href="/documentation?section=ai-personalization"
                    className="flex items-center gap-2.5 py-1.5 text-[13px] text-stone-600 hover:text-stone-900 group"
                  >
                    <div className="w-4 h-6 relative shrink-0 select-none">
                      <div className="absolute left-1.75 top-0 bottom-0 w-px bg-stone-300" />
                      <div className="absolute left-1.75 top-3 w-2.5 h-px bg-stone-300" />
                    </div>
                    <span
                      className={`transition-all ${activeSection === "ai-personalization" ? "text-stone-900 font-semibold" : "text-stone-500 font-normal"}`}
                    >
                      AI Personalization
                    </span>
                  </Link>

                  {/* Item 4: Troubleshooting */}
                  <Link
                    href="/documentation?section=troubleshooting"
                    className="flex items-center gap-2.5 py-1.5 text-[13px] text-stone-600 hover:text-stone-900 group"
                  >
                    <div className="w-4 h-6 relative shrink-0 select-none">
                      <div className="absolute left-1.75 top-0 h-3 w-px bg-stone-300" />
                      <div className="absolute left-1.75 top-3 w-2.5 h-px bg-stone-300" />
                    </div>
                    <span
                      className={`transition-all ${activeSection === "troubleshooting" ? "text-stone-900 font-semibold" : "text-stone-500 font-normal"}`}
                    >
                      Troubleshooting
                    </span>
                  </Link>
                </div>
              )}
            </div>
          )
        })}
      </nav>

      {/* User Section at the bottom */}
      <div className="p-6 border-t border-card-border hidden md:flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-[#e6e2d3] border border-card-border flex items-center justify-center relative">
          <User className="w-5 h-5 text-stone-600" />
          <span
            className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-background 
            ${hasResume ? "bg-success animate-pulse" : "bg-error"}`}
            title={hasResume ? "Resume uploaded" : "Resume missing"}
          />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-zinc-900 truncate">
            {profileName}
          </p>
          <p className="text-xs text-stone-500 truncate">
            {hasResume ? "Resume Ready" : "Upload Resume"}
          </p>
        </div>
      </div>
    </aside>
  )
}
