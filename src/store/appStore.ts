import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ResumeTemplate {
  id: string;
  name: string;
  roleCategory: string;
  subject?: string;
  template?: string;
  resumeName?: string;
  hasResume?: boolean;
  bioHook?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Profile {
  name: string;
  email: string;
  phone?: string;
  phoneCountryCode?: string;
  phoneNumber?: string;
  bio: string;
  targetRole?: string;
  resumeName: string;
  hasResume: boolean;
  resumeTemplates?: ResumeTemplate[];
  defaultSubject?: string;
  defaultTemplate?: string;
  links?: { label: string; url: string; preset?: boolean }[];
  hasGmailConnected?: boolean;
  authProvider?: string;
}

export interface Contact {
  _id: string;
  name?: string;
  email: string;
  company?: string;
  role?: string;
  rawContext?: string;
  status: 'extracted' | 'generating' | 'generated' | 'sending' | 'sent' | 'failed';
  subject?: string;
  body?: string;
  sendAttempts?: number;
  sentAt?: string;
  generatedAt?: string;
  extractedAt?: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

// ─── Store State ─────────────────────────────────────────────────────────────

interface AppState {
  // Profile / Settings
  profile: Profile | null;
  profileLoaded: boolean;

  // Contacts / Leads
  contacts: Contact[];
  contactsLoaded: boolean;

  // Setters (for after mutations)
  primaryAI: 'gemini' | 'mistral' | 'groq' | 'openrouter' | 'cohere';
  setPrimaryAI: (ai: 'gemini' | 'mistral' | 'groq' | 'openrouter' | 'cohere') => void;
  setProfile: (profile: Profile) => void;
  setContacts: (contacts: Contact[]) => void;
  invalidateContacts: () => void;
  invalidateProfile: () => void;

  // Async loaders – idempotent (skip fetch if cache is warm unless forced)
  loadProfile: (force?: boolean) => Promise<void>;
  loadContacts: (force?: boolean) => Promise<void>;
}

// ─── Preset labels helper ─────────────────────────────────────────────────────
const PRESETS = ['GitHub', 'LinkedIn', 'Portfolio', 'Website', 'Twitter', 'LeetCode'];

// ─── Store ───────────────────────────────────────────────────────────────────

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      // ── Initial state ──────────────────────────────────────────────────────────
      profile: null,
      profileLoaded: false,
      contacts: [],
      contactsLoaded: false,
      primaryAI: 'openrouter',

      // ── Setters ────────────────────────────────────────────────────────────────
      setPrimaryAI: (ai) => set({ primaryAI: ai }),
      setProfile: (profile) => set({ profile, profileLoaded: true }),
      setContacts: (contacts) => set({ contacts, contactsLoaded: true }),

      // Force next access to re-fetch (call after write mutations)
      invalidateContacts: () => set({ contactsLoaded: false }),
      invalidateProfile: () => set({ profileLoaded: false }),

      // ── Loaders ────────────────────────────────────────────────────────────────
      loadProfile: async (force?: boolean) => {
        if (!force && get().profileLoaded && get().profile?.name) return; // Cache hit – skip DB call unless forced
        try {
          const res = await fetch('/api/settings', { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            let countryCode = data.phoneCountryCode || '+91';
            let phoneNum = (data.phoneNumber || '').replace(/\D/g, '');
            if (!phoneNum && data.phone) {
              const parts = data.phone.trim().split(/\s+/);
              if (parts.length > 1 && parts[0].startsWith('+')) {
                countryCode = parts[0];
                phoneNum = parts.slice(1).join('').replace(/\D/g, '');
              } else {
                phoneNum = data.phone.replace(/\D/g, '');
              }
            }
            const cleanPhone = phoneNum ? `${countryCode} ${phoneNum}`.trim() : (data.phone || '');

            set({
              profile: {
                name: data.name || '',
                email: data.email || '',
                phone: cleanPhone,
                phoneCountryCode: countryCode,
                phoneNumber: phoneNum,
                bio: data.bio || '',
                targetRole: data.targetRole || '',
                resumeName: data.resumeName || '',
                hasResume: data.hasResume || false,
                resumeTemplates: data.resumeTemplates || [],
                defaultSubject: data.defaultSubject || '',
                defaultTemplate: data.defaultTemplate || '',
                hasGmailConnected: !!data.hasGmailConnected,
                authProvider: data.authProvider || 'google',
                links: (data.links || []).map((l: any) => ({
                  ...l,
                  preset: PRESETS.includes(l.label),
                })),
              },
              profileLoaded: true,
            });
          }
        } catch (err) {
          console.error('[Store] Failed to load profile:', err);
        }
      },

      loadContacts: async (force?: boolean) => {
        if (!force && get().contactsLoaded && get().contacts?.length > 0) return; // Cache hit – skip DB call unless forced
        try {
          const res = await fetch('/api/contacts', { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            set({ contacts: data.contacts || [], contactsLoaded: true });
          }
        } catch (err) {
          console.error('[Store] Failed to load contacts:', err);
        }
      },
    }),
    {
      name: 'jobreach-ai-storage',
      partialize: (state) => ({ 
        primaryAI: state.primaryAI,
        profile: state.profile // Persist profile locally as well
      }),
    }
  )
);
