import React from 'react';
import { XCircle, Download } from 'lucide-react';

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

  // Reset error when modal opens/closes
  React.useEffect(() => {
    if (isOpen) setError('');
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-scale-in">
        <div className="p-6 border-b border-stone-100 flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-stone-900">Export PDF Report</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-700 transition-colors">
            <XCircle className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-6 space-y-6">
          <div className="space-y-4">
            <p className="text-sm text-stone-500 leading-relaxed">
              Select a predefined range or pick custom dates below to filter your report.
            </p>
            <div className="flex w-full bg-stone-100/80 p-1 rounded-xl">
              <button 
                onClick={() => handlePdfPreset('1day')} 
                className={`flex-1 px-2 py-2 rounded-lg text-sm font-semibold transition-all ${pdfDateMode === '1day' ? 'bg-white shadow-sm text-primary border border-stone-200/50' : 'text-stone-500 hover:text-stone-800'}`}
              >Today</button>
              <button 
                onClick={() => handlePdfPreset('1week')} 
                className={`flex-1 px-2 py-2 rounded-lg text-sm font-semibold transition-all ${pdfDateMode === '1week' ? 'bg-white shadow-sm text-primary border border-stone-200/50' : 'text-stone-500 hover:text-stone-800'}`}
              >1 Week</button>
              <button 
                onClick={() => handlePdfPreset('1month')} 
                className={`flex-1 px-2 py-2 rounded-lg text-sm font-semibold transition-all ${pdfDateMode === '1month' ? 'bg-white shadow-sm text-primary border border-stone-200/50' : 'text-stone-500 hover:text-stone-800'}`}
              >1 Month</button>
              <button 
                onClick={() => handlePdfPreset('all')} 
                className={`flex-1 px-2 py-2 rounded-lg text-sm font-semibold transition-all ${pdfDateMode === 'all' ? 'bg-white shadow-sm text-primary border border-stone-200/50' : 'text-stone-500 hover:text-stone-800'}`}
              >All Time</button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 bg-stone-50/80 p-4 rounded-2xl border border-stone-100/80">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">From Date</label>
              <input
                type="date"
                value={pdfStartDate}
                onChange={(e) => { setPdfStartDate(e.target.value); setPdfDateMode('custom'); }}
                className="w-full px-3 py-2.5 bg-white border border-stone-200/80 rounded-xl text-sm font-medium text-stone-700 shadow-sm focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20 transition-all cursor-text"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">To Date</label>
              <input
                type="date"
                value={pdfEndDate}
                onChange={(e) => { setPdfEndDate(e.target.value); setPdfDateMode('custom'); }}
                className="w-full px-3 py-2.5 bg-white border border-stone-200/80 rounded-xl text-sm font-medium text-stone-700 shadow-sm focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20 transition-all cursor-text"
              />
            </div>
          </div>
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-sm font-semibold text-red-600 animate-fade-in flex items-center gap-2">
              <XCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}
        </div>

        <div className="p-6 bg-stone-50 border-t border-stone-100 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-bold text-stone-600 hover:bg-stone-200 transition-colors"
          >
            Cancel
          </button>
          <button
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
            className="px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold shadow-sm hover:bg-primary/90 transition-colors flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Generate PDF
          </button>
        </div>
      </div>
    </div>
  );
}
