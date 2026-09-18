'use client';

import React, { useState, useRef, useEffect, ReactNode } from 'react';
import { ChevronDown, Check } from 'lucide-react';

interface Option {
  value: string | number;
  label: string;
}

interface CustomSelectProps {
  value: string | number;
  onChange: (value: any) => void;
  options: Option[];
  disabled?: boolean;
  label: string;
  icon?: ReactNode;
}

export default function CustomSelect({ value, onChange, options, disabled, label, icon }: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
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

  const selected = options.find(o => o.value === value) || options[0];

  return (
    <div className={`relative ${disabled ? 'opacity-50 pointer-events-none' : ''}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        disabled={disabled}
        className="flex items-center gap-2 bg-white/80 backdrop-blur-sm hover:bg-white border border-stone-200 hover:border-stone-300 px-3.5 py-1.5 rounded-xl shadow-sm shrink-0 h-10 transition-all focus:outline-none focus:ring-2 focus:ring-primary/20 group active:scale-[0.98]"
      >
        {icon && (
          <div className="text-stone-400 group-hover:text-primary transition-colors">
            {icon}
          </div>
        )}
        <div className="flex items-baseline gap-1.5">
          <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider">{label}:</span>
          <span className="text-xs font-bold text-stone-800">{selected?.label}</span>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-stone-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''} ml-0.5`} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-1.5 min-w-30 w-full bg-white/95 backdrop-blur-md border border-stone-200 rounded-xl shadow-xl shadow-black/5 py-1.5 z-50 overflow-hidden transform origin-top transition-all">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
              }}
              className="w-full text-left px-3 py-2 flex items-center justify-between hover:bg-stone-50 transition-colors group/item"
            >
              <span className={`text-xs font-semibold transition-colors ${value === option.value ? 'text-stone-900' : 'text-stone-600 group-hover/item:text-stone-900'}`}>
                {option.label}
              </span>
              {value === option.value && <Check className="w-3.5 h-3.5 text-stone-900 ml-3" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
