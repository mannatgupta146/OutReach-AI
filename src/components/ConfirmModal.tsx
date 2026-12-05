'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';

export type ModalIntent = 'primary' | 'destructive' | 'alert' | 'success';

export type ConfirmModalProps = {
  isOpen: boolean;
  intent: ModalIntent;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmModal({
  isOpen,
  intent,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const [mounted, setMounted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setIsSubmitting(false);
    }
  }, [isOpen]);

  if (!isOpen || !mounted) return null;

  const isAlert = intent === 'alert';
  const isDestructive = intent === 'destructive';
  const isSuccess = intent === 'success';

  const getIcon = () => {
    if (isAlert) return <AlertCircle className="w-5 h-5" />;
    if (isDestructive) return <AlertTriangle className="w-5 h-5" />;
    if (isSuccess) return <CheckCircle2 className="w-5 h-5" />;
    return <CheckCircle2 className="w-5 h-5" />;
  };

  const getIconTheme = () => {
    if (isAlert) return 'bg-amber-50 text-amber-600 border-amber-100';
    if (isDestructive) return 'bg-red-50 text-red-600 border-red-100';
    if (isSuccess) return 'bg-emerald-50 text-emerald-600 border-emerald-100';
    return 'bg-primary/10 text-primary border-primary/20';
  };

  const getButtonTheme = () => {
    if (isAlert) return 'bg-amber-500 hover:bg-amber-600';
    if (isDestructive) return 'bg-red-100 border border-red-300 text-red-700 hover:bg-red-200 shadow-sm';
    if (isSuccess) return 'bg-emerald-500 hover:bg-emerald-600';
    return 'bg-primary hover:bg-primary/95';
  };

  return createPortal(
    <div className="fixed inset-0 z-99999 flex items-center justify-center bg-stone-900/20 backdrop-blur-xs animate-fade-in p-4">
      <div 
        className="bg-white border border-stone-200/90 rounded-2xl p-6 w-full max-w-md shadow-2xl relative overflow-hidden"
      >
        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-xl shrink-0 border ${getIconTheme()}`}>
            {getIcon()}
          </div>
          
          <div className="flex-1 mt-1">
            <h3 className="text-base font-bold text-stone-900">{title}</h3>
            <p className="text-sm text-stone-500 mt-1.5 leading-relaxed whitespace-pre-wrap">
              {message}
            </p>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-end gap-3 relative z-10">
          {!(isAlert || isSuccess) && (
            <button
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-stone-500 hover:text-stone-700 hover:bg-stone-100 transition-colors"
            >
              {cancelText}
            </button>
          )}
          <button
            disabled={isSubmitting}
            onClick={() => {
              if (isSubmitting) return;
              setIsSubmitting(true);
              onConfirm();
              onCancel();
            }}
            className={`px-4 py-2.5 rounded-xl text-sm font-bold text-white shadow-xs transition-all hover:scale-[1.02] ${getButtonTheme()} ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {isAlert ? 'Okay' : confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
