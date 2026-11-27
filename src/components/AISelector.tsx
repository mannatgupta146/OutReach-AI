'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useAppStore } from '@/store/appStore';
import { ChevronDown, Check, Activity } from 'lucide-react';
import AIDebuggerModal from './AIDebuggerModal';

const options = [
  { id: 'gemini', label: 'Gemini', icon: 'https://www.google.com/s2/favicons?domain=gemini.google.com&sz=64' },
  { id: 'mistral', label: 'Mistral', icon: 'https://www.google.com/s2/favicons?domain=mistral.ai&sz=64' },
  { id: 'groq', label: 'Groq', icon: 'https://www.google.com/s2/favicons?domain=groq.com&sz=64' },
  { id: 'openrouter', label: 'OpenRouter', icon: 'https://www.google.com/s2/favicons?domain=openrouter.ai&sz=64' },
  { id: 'cohere', label: 'Cohere', icon: 'https://www.google.com/s2/favicons?domain=cohere.com&sz=64' },
] as const;

export default function AISelector({ className = '' }: { className?: string }) {
  const { primaryAI, setPrimaryAI } = useAppStore();
  const [isOpen, setIsOpen] = useState(false);
  const [isDebuggerOpen, setIsDebuggerOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selected = options.find(o => o.id === primaryAI) || options[0];

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 h-9 px-3 bg-white/80 backdrop-blur-sm border border-stone-200 shadow-sm rounded-xl hover:bg-stone-50 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/20 active:scale-[0.98]"
      >
        <img src={selected.icon} alt={selected.label} className="w-4 h-4 rounded-sm object-contain" />
        <span className="text-sm font-bold tracking-wide text-stone-700">
          {selected.label}
        </span>
        <ChevronDown className={`w-4 h-4 text-stone-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-1.5 w-44 bg-white/95 backdrop-blur-md border border-stone-200 rounded-xl shadow-xl shadow-black/5 py-1.5 z-50 overflow-hidden transform origin-top-right transition-all">
          {options.map((option) => (
            <button
              key={option.id}
              onClick={() => {
                setPrimaryAI(option.id as any);
                setIsOpen(false);
              }}
              className="w-full text-left px-3 py-2 flex items-center justify-between hover:bg-stone-50 transition-colors group"
            >
              <div className="flex items-center gap-2.5">
                <img src={option.icon} alt={option.label} className={`w-4 h-4 rounded-sm object-contain opacity-50 group-hover:opacity-100 transition-opacity ${primaryAI === option.id ? 'opacity-100!' : ''}`} />
                <span className={`text-sm font-semibold transition-colors ${primaryAI === option.id ? 'text-stone-900' : 'text-stone-600 group-hover:text-stone-900'}`}>
                  {option.label}
                </span>
              </div>
              {primaryAI === option.id && <Check className="w-4 h-4 text-stone-900" />}
            </button>
          ))}
          <div className="my-1 border-t border-stone-100" />
          <button
            onClick={() => {
              setIsOpen(false);
              setIsDebuggerOpen(true);
            }}
            className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-blue-50 text-stone-600 hover:text-blue-700 transition-colors group"
          >
            <Activity className="w-3.5 h-3.5 text-stone-400 group-hover:text-blue-600 transition-colors" />
            <span className="text-xs font-semibold">AI Models & Debugger</span>
          </button>
        </div>
      )}

      <AIDebuggerModal
        isOpen={isDebuggerOpen}
        onClose={() => setIsDebuggerOpen(false)}
      />
    </div>
  );
}
