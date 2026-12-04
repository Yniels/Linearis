import { Check, Copy, Play, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface SupportedFormatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyExample: (expression: string) => void;
}

interface FormatCategory {
  title: string;
  accentClass: string;
  description: string;
  examples: Array<{ label: string; syntax: string }>;
}

const FORMAT_CATEGORIES: FormatCategory[] = [
  {
    title: 'Coordinate Rules & Non-Linear Checks',
    accentClass: 'text-[#22D3EE]',
    description: 'Write explicit variable mappings with an optional evaluation vector v.',
    examples: [
      { label: '2D Linear + Vector', syntax: 'T(x, y) = (2x - y, x + 3y); v = (2, 1)' },
      { label: '3D to 2D Projection', syntax: 'T(x, y, z) = (x + 2z, y - z); v = (1, 3, -2)' },
      { label: 'Non-Linear Test', syntax: 'T(x, y) = (x^2 + y, 2y)' },
    ],
  },
  {
    title: 'Matrix Notation',
    accentClass: 'text-[#C084FC]',
    description: 'Enter nested row arrays or semicolon-separated brackets, optionally multiplied by v.',
    examples: [
      { label: '2×2 Matrix × Vector', syntax: '[[2, -1], [1, 3]] * [2, 1]' },
      { label: '3×3 Matrix', syntax: '[[1, 2, 0], [0, -1, 3], [2, 0, 1]]' },
      { label: 'MATLAB Semicolon Style', syntax: '[1 2; -1 4]' },
    ],
  },
  {
    title: 'Basis & Point Images',
    accentClass: 'text-[#22D3EE]',
    description: 'Specify images of linearly independent vectors to uniquely reconstruct [T].',
    examples: [
      { label: 'Standard Basis R²', syntax: 'T(1, 0) = (2, 1), T(0, 1) = (-1, 3)' },
      { label: 'Non-Standard Basis', syntax: 'T(1, 1) = (3, 1), T(1, -1) = (1, 5); v = (2, 0)' },
      { label: 'R³ Basis Images', syntax: 'T(1,0,0)=(1,0,2), T(0,1,0)=(0,2,-1), T(0,0,1)=(3,1,0)' },
    ],
  },
  {
    title: 'Geometric Commands',
    accentClass: 'text-[#C084FC]',
    description: 'Use natural geometric transformations in R² with optional vector evaluation.',
    examples: [
      { label: 'Counter-Clockwise Rotation', syntax: 'Rotate R^2 counter-clockwise by 90 deg' },
      { label: 'Line Reflection', syntax: 'reflect across y = x; v = (3, 1)' },
      { label: 'Horizontal Shear', syntax: 'shear x by 1.5; v = (1, 2)' },
    ],
  },
];

export function SupportedFormatsModal({
  isOpen,
  onClose,
  onApplyExample,
}: SupportedFormatsModalProps) {
  const [copiedSyntax, setCopiedSyntax] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async (syntax: string) => {
    try {
      await navigator.clipboard.writeText(syntax);
      setCopiedSyntax(syntax);
      window.setTimeout(() => {
        setCopiedSyntax((cur) => (cur === syntax ? null : cur));
      }, 1500);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080C14]/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supported-formats-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-2xl bg-[#0F1624] border border-[#1E293B] shadow-[0_24px_70px_-16px_rgba(34,211,238,0.2)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#080C14] border-b border-[#1E293B] flex items-center justify-between gap-4">
          <div>
            <h2
              id="supported-formats-title"
              className="text-lg font-bold tracking-tight text-[#F8FAFC]"
            >
              Supported Input Formats
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Copy any syntax template or click Apply to populate and solve immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close supported formats modal"
            className="p-2 rounded-lg border border-[#1E293B] bg-[#0A0F1A] text-[#94A3B8] hover:text-[#F8FAFC] hover:border-[#22D3EE]/50 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4">
          {FORMAT_CATEGORIES.map((cat) => (
            <div
              key={cat.title}
              className="rounded-xl bg-[#0A0F1A] border border-[#1E293B] p-4 space-y-3"
            >
              <div>
                <h3 className={`text-sm font-bold ${cat.accentClass}`}>{cat.title}</h3>
                <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
                  {cat.description}
                </p>
              </div>
              <div className="space-y-2">
                {cat.examples.map((ex) => {
                  const isCopied = copiedSyntax === ex.syntax;
                  return (
                    <div
                      key={ex.syntax}
                      className="rounded-lg bg-[#0F1624] border border-[#1E293B] p-2.5 space-y-1.5 hover:border-[#22D3EE]/40 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#F8FAFC]">
                          {ex.label}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopy(ex.syntax)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#1E293B] bg-[#0A0F1A] text-[11px] font-medium text-[#94A3B8] hover:text-[#F8FAFC] hover:border-[#22D3EE]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {isCopied ? (
                              <Check className="w-3 h-3 text-[#34D399]" />
                            ) : (
                              <Copy className="w-3 h-3 text-[#94A3B8]" />
                            )}
                            <span>{isCopied ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onApplyExample(ex.syntax);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded btn-primary-gradient text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Play className="w-2.5 h-2.5" />
                            <span>Apply</span>
                          </button>
                        </div>
                      </div>
                      <code className="block font-mono text-[11px] text-[#22D3EE] break-all">
                        {ex.syntax}
                      </code>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
