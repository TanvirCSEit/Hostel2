import { useState } from 'react';
import { Check, Copy, Smartphone, X } from 'lucide-react';
import { FLUTTER_FILES } from '../lib/flutterTemplates';

interface FlutterSdkPanelProps {
  onClose?: () => void;
  isModal?: boolean;
}

export default function FlutterSdkPanel({ onClose, isModal = false }: FlutterSdkPanelProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const activeFile = FLUTTER_FILES[selectedIndex];
  const activeCode = activeFile.content(origin);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const innerContent = (
    <div className="flex flex-col h-full bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900 truncate">
              Flutter Mobile Integration
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            Dart client source wired to {origin}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition flex items-center gap-1.5 whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy File</span>
              </>
            )}
          </button>
          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Flutter code viewer"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-slate-200 bg-slate-50 overflow-x-auto">
        {FLUTTER_FILES.map((file, idx) => (
          <button
            key={file.filename}
            type="button"
            onClick={() => {
              setSelectedIndex(idx);
              setCopied(false);
            }}
            className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              idx === selectedIndex
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
            }`}
          >
            {file.label}
          </button>
        ))}
      </div>

      <div className="px-5 py-3 border-b border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-xs text-slate-600">{activeFile.description}</p>
        <span className="font-mono text-xs text-slate-500 shrink-0">{activeFile.filename}</span>
      </div>

      <div className="flex-1 overflow-auto bg-slate-950 p-4 sm:p-5">
        <pre className="font-mono text-xs leading-relaxed text-slate-100 overflow-x-auto">
          <code>{activeCode}</code>
        </pre>
      </div>

      <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-medium text-slate-800">Active Endpoints:</span>
        <span className="font-mono">POST /api/auth/register</span>
        <span className="font-mono">POST /api/auth/login</span>
        <span className="font-mono">GET /api/rooms</span>
        <span className="font-mono">GET /api/notices</span>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-label="Flutter Mobile Integration Code"
      >
        <div className="w-full max-w-4xl h-[88vh] sm:h-[82vh] rounded-t-3xl sm:rounded-2xl overflow-hidden">
          {innerContent}
        </div>
      </div>
    );
  }

  return <div className="h-[calc(100vh-11rem)] min-h-[520px]">{innerContent}</div>;
}
