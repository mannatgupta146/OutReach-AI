'use client';

import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import { useAppStore } from '@/store/appStore';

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
  sentAt?: string;
  error?: string;
}

export interface BulkStatus {
  inProgress: boolean;
  type: 'generate' | 'send' | null;
  currentIdx: number;
  total: number;
  message: string;
}

interface BulkActionContextType {
  bulkStatus: BulkStatus;
  bulkGenerateEmails: (extractedList: Contact[], onComplete: (processedCount: number) => void) => Promise<void>;
  bulkSendEmails: (draftsToSend: Contact[], sendDelay: number, onComplete: (processedCount: number) => void) => Promise<void>;
  stopBulkAction: () => void;
}

const BulkActionContext = createContext<BulkActionContextType | undefined>(undefined);

export const BulkActionProvider = ({ children }: { children: React.ReactNode }) => {
  const abortProcess = useRef(false);
  const isExecuting = useRef(false);

  const [bulkStatus, setBulkStatus] = useState<BulkStatus>({
    inProgress: false,
    type: null,
    currentIdx: 0,
    total: 0,
    message: ''
  });

  const stopBulkAction = () => {
    abortProcess.current = true;
  };

  const bulkGenerateEmails = async (extractedList: Contact[], onComplete: (processedCount: number) => void) => {
    if (isExecuting.current) return;
    isExecuting.current = true;
    abortProcess.current = false;
    setBulkStatus({
      inProgress: true,
      type: 'generate',
      total: extractedList.length,
      currentIdx: 0,
      message: 'Starting bulk AI generation...'
    });

    let processed = 0;
    for (let i = 0; i < extractedList.length; i++) {
      if (abortProcess.current) break;
      const item = extractedList[i];
      setBulkStatus(prev => ({
        ...prev,
        currentIdx: i + 1,
        message: `Personalizing draft for ${item.email} (${i + 1}/${extractedList.length})...`
      }));

      try {
        await fetch('/api/generate-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contactId: item._id, primaryAI: useAppStore.getState().primaryAI })
        });
      } catch (err) {
        console.error(`Failed to generate email for ${item.email}`, err);
      }
      processed++;
    }

    setBulkStatus({
      inProgress: false,
      type: null,
      currentIdx: 0,
      total: 0,
      message: ''
    });

    onComplete(processed);
    isExecuting.current = false;
  };

  const bulkSendEmails = async (draftsToSend: Contact[], sendDelay: number, onComplete: (processedCount: number) => void) => {
    if (isExecuting.current) return;
    isExecuting.current = true;
    abortProcess.current = false;
    setBulkStatus({
      inProgress: true,
      type: 'send',
      total: draftsToSend.length,
      currentIdx: 0,
      message: 'Preparing outbound batch...'
    });

    let processed = 0;
    for (let i = 0; i < draftsToSend.length; i++) {
      if (abortProcess.current) break;
      
      const item = draftsToSend[i];
      setBulkStatus(prev => ({
        ...prev,
        currentIdx: i + 1,
        message: `Sending email to ${item.email} (${i + 1}/${draftsToSend.length})...`
      }));

      try {
        await fetch('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contactId: item._id })
        });
      } catch (err) {
        console.error(`Failed to send email to ${item.email}`, err);
      }

      if (i < draftsToSend.length - 1 && !abortProcess.current) {
        await new Promise(resolve => setTimeout(resolve, sendDelay * 1000));
      }
      processed++;
    }

    setBulkStatus({
      inProgress: false,
      type: null,
      currentIdx: 0,
      total: 0,
      message: ''
    });

    onComplete(processed);
    isExecuting.current = false;
  };

  return (
    <BulkActionContext.Provider value={{ bulkStatus, bulkGenerateEmails, bulkSendEmails, stopBulkAction }}>
      {children}
    </BulkActionContext.Provider>
  );
};

export const useBulkAction = () => {
  const context = useContext(BulkActionContext);
  if (context === undefined) {
    throw new Error('useBulkAction must be used within a BulkActionProvider');
  }
  return context;
};
