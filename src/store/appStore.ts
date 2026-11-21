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
  primaryAI: 'gemini' | 'mistral' | 'groq' | 'openrouter';
  setPrimaryAI: (ai: 'gemini' | 'mistral' | 'groq' | 'openrouter') => void;
  setProfile: (profile: Profile) => void;
  setContacts: (contacts: Contact[]) => void;
  invalidateContacts: () => void;
  invalidateProfile: () => void;

  // Async loaders – idempotent (skip fetch if cache is warm)
  loadProfile: () => Promise<void>;
  loadContacts: () => Promise<void>;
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
      primaryAI: 'gemini',

      // ── Setters ────────────────────────────────────────────────────────────────
      setPrimaryAI: (ai) => set({ primaryAI: ai }),
      setProfile: (profile) => set({ profile, profileLoaded: true }),
      setContacts: (contacts) => set({ contacts, contactsLoaded: true }),

      // Force next access to re-fetch (call after write mutations)
      invalidateContacts: () => set({ contactsLoaded: false }),
      invalidateProfile: () => set({ profileLoaded: false }),

      // ── Loaders ────────────────────────────────────────────────────────────────
      loadProfile: async () => {
        if (get().profileLoaded) return; // Cache hit – skip DB call
        try {
          const res = await fetch('/api/settings', { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            set({
              profile: {
                name: data.name || '',
                email: data.email || '',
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

      loadContacts: async () => {
        if (get().contactsLoaded) return; // Cache hit – skip DB call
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
