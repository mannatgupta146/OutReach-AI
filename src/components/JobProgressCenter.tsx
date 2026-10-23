'use client';

import React, { useMemo } from 'react';
import {
  X,
  Users,
  Mail,
  FileText,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';

export interface JobProgressCenterProps {
  isActive: boolean;
  type?: 'extract' | 'paste' | 'generate' | 'send' | 'batch' | string;
  title: string;
  description?: string;
  current: number;
  total: number;
  startTime?: number;
  activeItem?: string;
  onStop?: () => void;
  className?: string;
}

export default function JobProgressCenter({
  isActive,
  type = 'batch',
  title,
  description,
  current,
  total,
  activeItem,
  onStop,
  className = '',
}: JobProgressCenterProps) {
  const isSingle = total <= 1;
  const isComplete = total > 0 && current >= total;

  // Real, accurate percentage for multi-item batches
  const batchPercent = useMemo(() => {
    if (total <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((current / total) * 100)));
  }, [current, total]);

  const IconComponent = useMemo(() => {
    switch (type) {
      case 'extract':
      case 'paste':
      case 'batch':
        return Users;
      case 'generate':
        return FileText;
      case 'send':
        return Mail;
      default:
        return Sparkles;
    }
  }, [type]);

  const theme = useMemo(() => {
    switch (type) {
      case 'generate':
        return {
          gradient: 'from-purple-600 via-indigo-600 to-blue-600',
          accentBorder: 'border-purple-200/80',
          bgTint: 'from-white via-white to-purple-50/30',
        };
      case 'send':
        return {
          gradient: 'from-amber-600 via-orange-600 to-primary',
          accentBorder: 'border-amber-200/80',
          bgTint: 'from-white via-white to-amber-50/30',
        };
      case 'extract':
      case 'paste':
      case 'batch':
      default:
        return {
          gradient: 'from-blue-600 via-indigo-600 to-primary',
          accentBorder: 'border-blue-200/80',
          bgTint: 'from-white via-white to-blue-50/30',
        };
    }
  }, [type]);

  if (!isActive) return null;

  return (
    <div className={`transition-all duration-300 ease-out ${className}`}>
      <div className={`glass-panel border ${theme.accentBorder} bg-linear-to-br ${theme.bgTint} rounded-2xl p-4 shadow-sm relative overflow-hidden`}>
        {/* Top accent line */}
        <div className={`absolute top-0 inset-x-0 h-1 bg-linear-to-r ${theme.gradient}`} />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Left: Icon and Status */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 text-primary">
              {isComplete ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : (
                <IconComponent className="w-5 h-5 animate-pulse" />
              )}
            </div>

            <div className="min-w-0">
              <h3 className="text-sm font-bold text-stone-900 truncate">
                {title}
              </h3>
              <p className="text-xs text-stone-500 truncate mt-0.5 font-medium">
                {activeItem || description || (isSingle ? 'Saving...' : 'Processing...')}
              </p>
            </div>
          </div>

          {/* Right: Status / Counter and Stop button */}
          <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
            {isComplete ? (
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Done
              </div>
            ) : isSingle ? (
              <span className="text-xs font-semibold text-stone-500">Saving...</span>
            ) : (
              <div className="text-right">
                <span className="text-sm font-bold text-stone-900 tabular-nums">{batchPercent}%</span>
                <span className="text-xs text-stone-400 ml-1.5 font-medium tabular-nums">({current} of {total})</span>
              </div>
            )}

            {onStop && !isComplete && (
              <button
                type="button"
                onClick={onStop}
                className="px-3 py-1 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs rounded-xl border border-red-200 transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
              >
                <X className="w-3.5 h-3.5" />
                Stop
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Progress Track */}
        <div className="mt-3">
          <div className="w-full h-2.5 bg-stone-100 border border-stone-200/80 rounded-full overflow-hidden p-0.5 shadow-inner relative">
            {isSingle ? (
              isComplete ? (
                <div className="w-full h-full bg-linear-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500 ease-out" />
              ) : (
                <div className="w-full h-full relative overflow-hidden rounded-full">
                  <div className={`top-0 bottom-0 bg-linear-to-r ${theme.gradient} rounded-full animate-indeterminate-bar shadow-xs`} />
                </div>
              )
            ) : (
              <div
                className={`h-full ${isComplete ? 'bg-linear-to-r from-emerald-500 to-teal-500' : `bg-linear-to-r ${theme.gradient}`} rounded-full transition-all duration-500 ease-out relative overflow-hidden shadow-xs`}
                style={{ width: `${Math.max(4, Math.min(100, batchPercent))}%` }}
              >
                {!isComplete && (
                  <div className="absolute inset-0 w-full h-full bg-linear-to-r from-transparent via-white/40 to-transparent animate-progress-shimmer" />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
