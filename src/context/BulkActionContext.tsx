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
  generatedAt?: string;
  extractedAt?: string;
  error?: string;
}

export interface BulkStatus {
  inProgress: boolean;
  type: 'generate' | 'send' | 'extract' | 'batch' | null;
  currentIdx: number;
  total: number;
  message: string;
  startTime?: number;
}

interface BulkActionContextType {
  bulkStatus: BulkStatus;
  bulkGenerateEmails: (extractedList: Contact[], onComplete: (processedCount: number) => void) => Promise<void>;
  bulkSendEmails: (draftsToSend: Contact[], sendDelay: number, onComplete: (processedCount: number) => void) => Promise<void>;
  bulkProcessBatch: (batchData: { email: string; rawContext?: string; name?: string; company?: string; role?: string }[], onComplete: (success: boolean, resultData?: any) => void) => Promise<void>;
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

  // Self-healing recovery check on initial mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('jobreach_active_job');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.inProgress) {
          // Clear stale job state on browser refresh & trigger store refresh to heal MongoDB statuses
          localStorage.removeItem('jobreach_active_job');
          useAppStore.getState().invalidateContacts();
          useAppStore.getState().loadContacts();
        }
      }
    } catch (e) {}
  }, []);

  // Sync active job status to localStorage
  useEffect(() => {
    if (bulkStatus.inProgress) {
      try {
        localStorage.setItem('jobreach_active_job', JSON.stringify(bulkStatus));
      } catch (e) {}
    } else {
      try {
        localStorage.removeItem('jobreach_active_job');
      } catch (e) {}
    }
  }, [bulkStatus]);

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
      startTime: Date.now(),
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

  const bulkProcessBatch = async (
    batchData: { email: string; rawContext?: string; name?: string; company?: string; role?: string }[],
    onComplete: (success: boolean, resultData?: any) => void
  ) => {
    if (isExecuting.current) return;
    isExecuting.current = true;
    abortProcess.current = false;

    setBulkStatus({
      inProgress: true,
      type: 'batch',
      total: batchData.length,
      currentIdx: 0,
      startTime: Date.now(),
      message: `Extracting & processing ${batchData.length} recruiter leads...`
    });

    try {
      const res = await fetch('/api/process-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batch: batchData, primaryAI: useAppStore.getState().primaryAI })
      });
      const data = await res.json();

      setBulkStatus({
        inProgress: false,
        type: null,
        currentIdx: 0,
        total: 0,
        message: ''
      });

      useAppStore.getState().invalidateContacts();
      await useAppStore.getState().loadContacts();
      onComplete(res.ok, data);
    } catch (err: any) {
      console.error('Failed to process batch:', err);
      setBulkStatus({
        inProgress: false,
        type: null,
        currentIdx: 0,
        total: 0,
        message: ''
      });
      onComplete(false, { error: err.message });
    } finally {
      isExecuting.current = false;
    }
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
      startTime: Date.now(),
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

      let attempt = 0;
      const maxRetries = 3;
      let success = false;

      while (attempt < maxRetries && !success && !abortProcess.current) {
        try {
          const res = await fetch('/api/send-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contactId: item._id })
          });
          
          if (res.ok) {
            success = true;
          } else {
            if (res.status >= 500) {
              throw new Error(`Server error: ${res.status}`);
            } else {
              console.error(`Client error for ${item.email}: ${res.status}`);
              break;
            }
          }
        } catch (err) {
          attempt++;
          if (attempt >= maxRetries) {
            console.error(`Failed to send email to ${item.email} after ${maxRetries} attempts`, err);
          } else {
            const backoffDelay = Math.pow(2, attempt - 1) * 1000;
            console.warn(`Send attempt ${attempt} failed for ${item.email}. Retrying in ${backoffDelay}ms...`);
            await new Promise(resolve => setTimeout(resolve, backoffDelay));
          }
        }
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
    <BulkActionContext.Provider value={{ bulkStatus, bulkGenerateEmails, bulkSendEmails, bulkProcessBatch, stopBulkAction }}>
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
