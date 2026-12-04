import { Check, Code2, FileText } from 'lucide-react';
import { useState } from 'react';

interface CardExportActionsProps {
  latex: string;
  markdown: string;
  compact?: boolean;
}

export function CardExportActions({ latex, markdown, compact = false }: CardExportActionsProps) {
  const [copiedMode, setCopiedMode] = useState<'latex' | 'markdown' | null>(null);

  const handleCopy = async (mode: 'latex' | 'markdown') => {
    const payload = mode === 'latex' ? latex : markdown;
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedMode(mode);
      window.setTimeout(() => {
        setCopiedMode((cur) => (cur === mode ? null : cur));
      }, 1700);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={() => handleCopy('latex')}
        title="Copy result as LaTeX"
        aria-label="Copy LaTeX"
        className={`inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
        } ${
          copiedMode === 'latex'
            ? 'border-[#34D399]/70 bg-[#34D399]/15 text-[#34D399]'
            : 'border-[#1E293B] bg-[#0A0F1A] text-[#94A3B8] hover:text-[#F8FAFC] hover:border-[#22D3EE]/60'
        }`}
      >
        {copiedMode === 'latex' ? (
          <Check className="w-3.5 h-3.5 text-[#34D399]" />
        ) : (
          <Code2 className="w-3.5 h-3.5 text-[#22D3EE]" />
        )}
        <span>{copiedMode === 'latex' ? 'LaTeX Copied' : 'Copy LaTeX'}</span>
      </button>

      <button
        type="button"
        onClick={() => handleCopy('markdown')}
        title="Copy result as Markdown"
        aria-label="Copy Markdown"
        className={`inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
        } ${
          copiedMode === 'markdown'
            ? 'border-[#34D399]/70 bg-[#34D399]/15 text-[#34D399]'
            : 'border-[#1E293B] bg-[#0A0F1A] text-[#94A3B8] hover:text-[#F8FAFC] hover:border-[#C084FC]/60'
        }`}
      >
        {copiedMode === 'markdown' ? (
          <Check className="w-3.5 h-3.5 text-[#34D399]" />
        ) : (
          <FileText className="w-3.5 h-3.5 text-[#C084FC]" />
        )}
        <span>{copiedMode === 'markdown' ? 'MD Copied' : 'Copy Markdown'}</span>
      </button>
    </div>
  );
}
