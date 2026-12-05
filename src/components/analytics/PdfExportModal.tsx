import React from 'react';
import { createPortal } from 'react-dom';
import { X, Download, AlertCircle, FileText } from 'lucide-react';

interface PdfExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  pdfStartDate: string;
  pdfEndDate: string;
  pdfDateMode: '1day' | '1week' | '1month' | 'all' | 'custom';
  setPdfStartDate: (date: string) => void;
  setPdfEndDate: (date: string) => void;
  setPdfDateMode: (mode: '1day' | '1week' | '1month' | 'all' | 'custom') => void;
  handlePdfPreset: (mode: '1day' | '1week' | '1month' | 'all' | 'custom') => void;
  onExport: () => void;
}

export function PdfExportModal({
  isOpen,
  onClose,
  pdfStartDate,
  pdfEndDate,
  pdfDateMode,
  setPdfStartDate,
  setPdfEndDate,
  setPdfDateMode,
  handlePdfPreset,
  onExport,
}: PdfExportModalProps) {
  const [error, setError] = React.useState<string>('');
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Auto-populate dates when modal opens if empty
  React.useEffect(() => {
    if (isOpen) {
      setError('');
      if (!pdfStartDate || !pdfEndDate) {
        handlePdfPreset(pdfDateMode || 'all');
      }
    }
  }, [isOpen, pdfStartDate, pdfEndDate, pdfDateMode, handlePdfPreset]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-99999 bg-stone-900/20 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white border border-stone-200/90 shadow-2xl rounded-3xl w-full max-w-md overflow-hidden animate-scale-in">
        {/* Header */}
        <div className="px-6 py-5 border-b border-stone-200 bg-stone-50/80 flex items-center justify-between">
          <h3 className="text-lg font-black text-stone-900 tracking-tight flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            Export Analytics Report
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-stone-200/70 text-stone-500 hover:text-stone-900 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4.5 bg-white">
          <div>
            <label className="block text-[11px] font-extrabold text-stone-800 uppercase tracking-wider mb-1.5">
              Preset Range
            </label>
            <div className="grid grid-cols-4 gap-1.5 bg-stone-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => handlePdfPreset('1day')}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  pdfDateMode === '1day'
                    ? 'bg-white shadow-sm text-primary border border-stone-200/60'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => handlePdfPreset('1week')}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  pdfDateMode === '1week'
                    ? 'bg-white shadow-sm text-primary border border-stone-200/60'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                1 Week
              </button>
              <button
                type="button"
                onClick={() => handlePdfPreset('1month')}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  pdfDateMode === '1month'
                    ? 'bg-white shadow-sm text-primary border border-stone-200/60'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                1 Month
              </button>
              <button
                type="button"
                onClick={() => handlePdfPreset('all')}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  pdfDateMode === 'all'
                    ? 'bg-white shadow-sm text-primary border border-stone-200/60'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                All Time
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-extrabold text-stone-800 uppercase tracking-wider mb-1.5">
              From Date
            </label>
            <input
              type="date"
              value={pdfStartDate}
              onChange={(e) => {
                setPdfStartDate(e.target.value);
                setPdfDateMode('custom');
              }}
              className="w-full bg-stone-50 border border-stone-200 text-stone-900 font-medium px-4 py-2.5 rounded-xl text-sm focus:bg-white focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-extrabold text-stone-800 uppercase tracking-wider mb-1.5">
              To Date
            </label>
            <input
              type="date"
              value={pdfEndDate}
              onChange={(e) => {
                setPdfEndDate(e.target.value);
                setPdfDateMode('custom');
              }}
              className="w-full bg-stone-50 border border-stone-200 text-stone-900 font-medium px-4 py-2.5 rounded-xl text-sm focus:bg-white focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none"
            />
            <p className="text-[11px] font-medium text-stone-500 mt-1.5">
              Generate a print-ready report of campaign metrics, roles, and contacts within this range.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl text-xs font-semibold flex items-start gap-2.5 shadow-2xs bg-red-50 text-red-800 border border-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-stone-200 bg-stone-50/80 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4.5 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-bold transition-all shadow-2xs cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (!pdfStartDate || !pdfEndDate) {
                setError('Please select both a Start Date and an End Date.');
                return;
              }
              if (new Date(pdfStartDate) > new Date(pdfEndDate)) {
                setError('The Start Date cannot be later than the End Date.');
                return;
              }
              setError('');
              onExport();
              onClose();
            }}
            className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-md shadow-primary/20 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Generate PDF
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
