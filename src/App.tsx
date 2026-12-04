import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  CornerDownLeft,
  Grid3x3,
  History,
  PencilLine,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FinalAnswerHighlight } from './components/FinalAnswerHighlight';
import { GeneralFormulaView } from './components/GeneralFormulaView';
import { MatrixGridBuilder } from './components/MatrixGridBuilder';
import { MatrixVectorDeck } from './components/MatrixVectorDeck';
import { RightToolRail, WorkspaceSection } from './components/RightToolRail';
import { StepByStepSolution } from './components/StepByStepSolution';
import { SupportedFormatsModal } from './components/SupportedFormatsModal';
import { TransformationCanvas } from './components/TransformationCanvas';
import { fracToPlain, fromNumber } from './math/fraction';
import { solveTransformation } from './math/linearAlgebra';
import { matrixToComponentExprs, parseProblemInput, ParsedProblem } from './math/problemParser';

const DEFAULT_EXPRESSION = 'T(x, y) = (2x - y, x + 3y); v = (2, 1)';

const EXAMPLE_PRESETS: Array<{ label: string; expression: string; hint: string }> = [
  {
    label: '2D Shear & Scale',
    expression: 'T(x, y) = (2x - y, x + 3y); v = (2, 1)',
    hint: 'Linear 2×2 coordinate rule with vector evaluation',
  },
  {
    label: 'Non-Linear Check',
    expression: 'T(x, y) = (x^2 + y, 2y)',
    hint: 'Detects quadratic term violating homogeneity',
  },
  {
    label: '3×3 Matrix',
    expression: '[[1, 2, 0], [0, -1, 3], [2, 0, 1]]',
    hint: 'Full 3D matrix RREF, determinant, and inverse',
  },
  {
    label: '90° Rotation',
    expression: 'Rotate R^2 counter-clockwise by 90 deg',
    hint: 'Geometric rotation command in ℝ²',
  },
];

const QUICK_SYMBOLS = ['ℝ²', 'ℝ³', '→', 'λ', 'θ', 'π', '²', '³'];

interface HistoryEntry {
  id: string;
  expression: string;
  domainDim: number;
  codomainDim: number;
  isLinear: boolean;
  timestamp: string;
}

function formatProblemRule(
  varNames: string[],
  componentExprs: string[],
  inputVector: number[]
): string {
  const vecStr = inputVector.map((x) => fracToPlain(fromNumber(x))).join(', ');
  return `T(${varNames.join(', ')}) = (${componentExprs.join(', ')}); v = (${vecStr})`;
}

function formatDimSuperscript(dim: number): string {
  const map: Record<number, string> = { 1: '¹', 2: '²', 3: '³', 4: '⁴' };
  return `ℝ${map[dim] ?? `^${dim}`}`;
}

export default function App() {
  const [inputText, setInputText] = useState<string>(DEFAULT_EXPRESSION);
  const [activeProblem, setActiveProblem] = useState<ParsedProblem>(() =>
    parseProblemInput(DEFAULT_EXPRESSION)
  );
  const [hasSubmitted, setHasSubmitted] = useState<boolean>(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('problem');
  const [showFormatsModal, setShowFormatsModal] = useState<boolean>(false);
  const [showMatrixBuilder, setShowMatrixBuilder] = useState<boolean>(false);
  const [isCommandExpanded, setIsCommandExpanded] = useState<boolean>(true);
  const [lockedNotice, setLockedNotice] = useState<boolean>(false);

  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showHistoryMenu, setShowHistoryMenu] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const historyMenuRef = useRef<HTMLDivElement | null>(null);
  const analyticalPaneRef = useRef<HTMLDivElement | null>(null);

  const liveParsed = useMemo(() => parseProblemInput(inputText), [inputText]);
  const previewProblem = liveParsed.ok ? liveParsed : activeProblem;
  const solution = useMemo(() => solveTransformation(activeProblem), [activeProblem]);
  const previewSolution = useMemo(() => solveTransformation(previewProblem), [previewProblem]);

  useEffect(() => {
    if (!showHistoryMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (historyMenuRef.current && !historyMenuRef.current.contains(e.target as Node)) {
        setShowHistoryMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowHistoryMenu(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [showHistoryMenu]);

  useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(false), 4500);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  const recordHistory = (parsed: ParsedProblem) => {
    const trimmed = parsed.rawInput.trim();
    if (!trimmed) return;
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setHistory((prev) => {
      const filtered = prev.filter((item) => item.expression !== trimmed);
      return [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          expression: trimmed,
          domainDim: parsed.domainDim,
          codomainDim: parsed.codomainDim,
          isLinear: parsed.isLinear,
          timestamp: nowLabel,
        },
        ...filtered,
      ].slice(0, 12);
    });
  };

  const applyNewExpression = (raw: string, nextSection?: WorkspaceSection) => {
    setInputText(raw);
    const parsed = parseProblemInput(raw);
    if (parsed.ok) {
      setActiveProblem(parsed);
      setHasSubmitted(true);
      setParseError(null);
      setLockedNotice(false);
      recordHistory(parsed);
      if (nextSection) {
        setActiveSection(nextSection);
      }
    } else {
      setParseError(parsed.error || 'Could not parse transformation problem.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applyNewExpression(inputText);
  };

  const handleInsertSymbol = (symbol: string) => {
    const el = inputRef.current;
    if (!el) {
      setInputText((prev) => prev + symbol);
      return;
    }
    const start = el.selectionStart ?? inputText.length;
    const end = el.selectionEnd ?? inputText.length;
    const next = inputText.slice(0, start) + symbol + inputText.slice(end);
    setInputText(next);
    if (parseError) setParseError(null);
    window.requestAnimationFrame(() => {
      el.focus();
      const caret = start + symbol.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const handleSolveFromGridBuilder = (nextMatrix: number[][], nextVector: number[]) => {
    const m = nextMatrix.length;
    const n = nextMatrix[0]?.length ?? 2;
    const varNames =
      n <= 3 ? ['x', 'y', 'z'].slice(0, n) : Array.from({ length: n }, (_, i) => `x${i + 1}`);
    const exprs = matrixToComponentExprs(nextMatrix, varNames);
    const matLiteral = `[${nextMatrix.map((row) => `[${row.map((v) => fracToPlain(fromNumber(v))).join(', ')}]`).join(', ')}]`;
    const vecLiteral = `[${nextVector.map((v) => fracToPlain(fromNumber(v))).join(', ')}]`;
    const nextRule = `${matLiteral} * ${vecLiteral}`;

    const builtProblem: ParsedProblem = {
      ok: true,
      rawInput: nextRule,
      sourceKind: 'matrix',
      domainDim: n,
      codomainDim: m,
      varNames,
      componentExprs: exprs,
      inputVector: nextVector,
      hasExplicitVector: true,
      focus: activeProblem.focus,
      isLinear: true,
      matrix: nextMatrix,
      evaluator: (v) =>
        nextMatrix.map((row) => row.reduce((acc, aij, j) => acc + aij * (v[j] ?? 0), 0)),
      nonLinearReasons: [],
    };

    setInputText(nextRule);
    setActiveProblem(builtProblem);
    setHasSubmitted(true);
    setParseError(null);
    setLockedNotice(false);
    recordHistory(builtProblem);
  };

  const handleUpdateInputVector = (nextVec: number[]) => {
    setActiveProblem((prev) => {
      const updated = {
        ...prev,
        inputVector: nextVec,
        hasExplicitVector: true,
      };
      setInputText(formatProblemRule(updated.varNames, updated.componentExprs, nextVec));
      return updated;
    });
    setHasSubmitted(true);
    setParseError(null);
  };

  const handleUpdateMatrix = (nextMatrix: number[][]) => {
    const m = nextMatrix.length;
    const n = nextMatrix[0]?.length ?? 2;
    const varNames =
      n <= 3 ? ['x', 'y', 'z'].slice(0, n) : Array.from({ length: n }, (_, i) => `x${i + 1}`);
    const exprs = matrixToComponentExprs(nextMatrix, varNames);
    const vec =
      activeProblem.inputVector.length === n
        ? activeProblem.inputVector
        : Array.from({ length: n }, (_, i) => (i === 0 ? 2 : i === 1 ? 1 : 0));
    const nextRule = formatProblemRule(varNames, exprs, vec);
    setInputText(nextRule);
    setHasSubmitted(true);
    setParseError(null);
    setActiveProblem({
      ok: true,
      rawInput: nextRule,
      sourceKind: 'matrix',
      domainDim: n,
      codomainDim: m,
      varNames,
      componentExprs: exprs,
      inputVector: vec,
      hasExplicitVector: true,
      focus: activeProblem.focus,
      isLinear: true,
      matrix: nextMatrix,
      evaluator: (v) =>
        nextMatrix.map((row) => row.reduce((acc, aij, j) => acc + aij * (v[j] ?? 0), 0)),
      nonLinearReasons: [],
    });
  };

  const handleUpdateDimensions = (nextM: number, nextN: number) => {
    const cur = activeProblem.matrix ?? [[1, 0], [0, 1]];
    const nextMat = Array.from({ length: nextM }, (_, r) =>
      Array.from({ length: nextN }, (__, c) => {
        if (r < cur.length && c < cur[0].length) return cur[r][c];
        return r === c ? 1 : 0;
      })
    );
    handleUpdateMatrix(nextMat);
  };

  const handleResetWorkspace = () => {
    setInputText(DEFAULT_EXPRESSION);
    setActiveProblem(parseProblemInput(DEFAULT_EXPRESSION));
    setHasSubmitted(false);
    setParseError(null);
    setActiveSection('problem');
    setConfirmReset(false);
    setShowMatrixBuilder(false);
    setIsCommandExpanded(true);
    setLockedNotice(false);
  };

  const handleSelectWorkspaceSection = (section: WorkspaceSection) => {
    setActiveSection(section);
    if (analyticalPaneRef.current) {
      analyticalPaneRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const activeVectorStr = `(${previewProblem.inputVector
    .map((x) => fracToPlain(fromNumber(x)))
    .join(', ')})`;
  const activeOutputStr = `(${previewSolution.outputVector
    .map((x) => fracToPlain(fromNumber(x)))
    .join(', ')})`;

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-drafting-grid text-[#F8FAFC] lg:overflow-hidden">
      {/* Compact Desktop-Style Application Title Bar */}
      <header className="h-13 shrink-0 bg-[#080C14]/95 backdrop-blur-md border-b border-[#1E293B] px-4 sm:px-5 flex items-center justify-between gap-4 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => handleSelectWorkspaceSection('problem')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer group"
          >
            <span className="w-7 h-7 rounded-lg btn-primary-gradient flex items-center justify-center font-mono text-xs font-extrabold tracking-tighter">
              [T]
            </span>
            <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#F8FAFC] group-hover:text-[#22D3EE] transition-colors">
              Linearis
            </span>
          </button>

          <span className="hidden md:inline-block h-4 w-[1px] bg-[#1E293B]" />

          <div className="hidden md:flex items-center gap-2 min-w-0">
            <span className="font-display text-xs font-semibold text-[#94A3B8] whitespace-nowrap">
              Linear Transformation Solver
            </span>
            {hasSubmitted && (
              <span
                className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded border whitespace-nowrap ${
                  solution.isLinear
                    ? 'bg-[#34D399]/10 border-[#34D399]/35 text-[#34D399]'
                    : 'bg-[#FB7185]/10 border-[#FB7185]/35 text-[#FB7185]'
                }`}
              >
                {formatDimSuperscript(solution.domainDim)} →{' '}
                {formatDimSuperscript(solution.codomainDim)} •{' '}
                {solution.isLinear ? 'Linear' : 'Non-Linear'}
              </span>
            )}
          </div>
        </div>

        {/* Top Bar Actions: Supported Formats, History, Ghost Reset Workspace */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowFormatsModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#1E293B] bg-[#0F1624] text-[#94A3B8] hover:text-[#22D3EE] hover:border-[#22D3EE]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Supported Formats</span>
            <span className="sm:hidden">Formats</span>
          </button>

          {/* History Dropdown */}
          <div className="relative" ref={historyMenuRef}>
            <button
              type="button"
              onClick={() => setShowHistoryMenu((s) => !s)}
              aria-expanded={showHistoryMenu}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#1E293B] bg-[#0F1624] text-[#F8FAFC] hover:border-[#22D3EE]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-[#22D3EE]" />
              <span>History</span>
              {history.length > 0 && (
                <span className="font-mono text-[10px] px-1.5 rounded bg-[#22D3EE]/15 text-[#22D3EE] border border-[#22D3EE]/30 tabular-nums">
                  {history.length}
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#94A3B8] transition-transform ${
                  showHistoryMenu ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showHistoryMenu && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-[#0F1624] border border-[#1E293B] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)] overflow-hidden z-40"
              >
                <div className="px-4 py-2.5 bg-[#080C14] border-b border-[#1E293B] flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#F8FAFC]">Solved History</span>
                  {history.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setHistory([])}
                      className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#FB7185] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Clear
                    </button>
                  )}
                </div>
                {history.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#94A3B8]">
                    Solved transformations appear here so you can revisit them anytime.
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#1E293B]">
                    {history.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          applyNewExpression(entry.expression);
                          setShowHistoryMenu(false);
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#0A0F1A] transition-colors space-y-1 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono text-[#22D3EE]">
                            {formatDimSuperscript(entry.domainDim)} →{' '}
                            {formatDimSuperscript(entry.codomainDim)} ·{' '}
                            <span className={entry.isLinear ? 'text-[#34D399]' : 'text-[#FB7185]'}>
                              {entry.isLinear ? 'Linear' : 'Non-Linear'}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#94A3B8] font-mono">
                            <Clock className="w-2.5 h-2.5" />
                            {entry.timestamp}
                          </span>
                        </div>
                        <div className="font-mono text-xs text-[#F8FAFC] truncate">
                          {entry.expression}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Subtle Ghost Reset Workspace with Confirmation */}
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#1E293B] bg-transparent text-[#94A3B8] hover:text-[#FB7185] hover:border-[#FB7185]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset Workspace</span>
              <span className="sm:hidden">Reset</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#FB7185]/60 bg-[#FB7185]/10 px-2 py-1">
              <button
                type="button"
                onClick={handleResetWorkspace}
                className="px-2 py-0.5 rounded bg-[#FB7185] text-[#060911] text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-1.5 py-0.5 text-xs text-[#94A3B8] hover:text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Application Shell Body */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 lg:overflow-hidden">
        {/* Left Navigation Sidebar */}
        <div className="w-full lg:w-[272px] shrink-0 border-b lg:border-b-0 lg:border-r border-[#1E293B] lg:h-full lg:overflow-hidden">
          <RightToolRail
            activeSection={activeSection}
            onSelectSection={handleSelectWorkspaceSection}
            hasSubmitted={hasSubmitted}
            onLockedClick={() => {
              setLockedNotice(true);
              setIsCommandExpanded(true);
              window.setTimeout(() => inputRef.current?.focus(), 40);
            }}
            isLinear={solution.isLinear}
            domainDim={solution.domainDim}
            codomainDim={solution.codomainDim}
          />
        </div>

        {/* Right Application Workspace (Command Dock + Split Viewport) */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 lg:overflow-hidden">
          {/* Docked Transformation Command Bar */}
          <section
            aria-label="Transformation input dock"
            className="shrink-0 border-b border-[#1E293B] bg-[#0F1624] px-4 sm:px-5 py-3"
          >
            {!isCommandExpanded ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#22D3EE] shrink-0">
                    Active Rule
                  </span>
                  <code className="font-mono text-xs sm:text-sm text-[#F8FAFC] truncate">
                    {activeProblem.rawInput}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsCommandExpanded(true);
                    window.setTimeout(() => inputRef.current?.focus(), 40);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1E293B] bg-[#0A0F1A] text-xs font-semibold text-[#F8FAFC] hover:border-[#22D3EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PencilLine className="w-3.5 h-3.5 text-[#22D3EE]" />
                  <span>Edit Input</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-2.5">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  {/* Input Box with :focus-within cyan-to-orchid glow */}
                  <div className="input-focus-shell flex-1">
                    <div className="rounded-[13px] bg-[#0A0F1A] flex items-center px-3">
                      <PencilLine className="w-4 h-4 text-[#22D3EE] shrink-0 mr-2" />
                      <input
                        ref={inputRef}
                        id="problem-input"
                        type="text"
                        value={inputText}
                        onChange={(e) => {
                          setInputText(e.target.value);
                          if (parseError) setParseError(null);
                          if (lockedNotice) setLockedNotice(false);
                        }}
                        placeholder="e.g. T(x, y) = (2x - y, x + 3y); v = (2, 1) or [[1, 2], [0, -1]]"
                        className="w-full min-w-0 bg-transparent py-2.5 font-mono text-xs sm:text-sm text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none"
                      />

                      {inputText && (
                        <button
                          type="button"
                          onClick={() => {
                            setInputText('');
                            setParseError(null);
                            inputRef.current?.focus();
                          }}
                          aria-label="Clear input"
                          className="p-1 text-[#94A3B8] hover:text-[#FB7185] transition-colors shrink-0 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Live-Updating Domain/Codomain Badge */}
                      <div aria-live="polite" className="hidden md:flex items-center pl-2 shrink-0">
                        {liveParsed.ok ? (
                          <span
                            className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded border whitespace-nowrap ${
                              liveParsed.isLinear
                                ? 'bg-[#34D399]/10 border-[#34D399]/40 text-[#34D399]'
                                : 'bg-[#FB7185]/10 border-[#FB7185]/40 text-[#FB7185]'
                            }`}
                          >
                            {formatDimSuperscript(liveParsed.domainDim)} →{' '}
                            {formatDimSuperscript(liveParsed.codomainDim)} •{' '}
                            {liveParsed.isLinear ? 'Linear' : 'Non-Linear'}
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] font-medium px-2 py-0.5 rounded border bg-[#FB7185]/10 border-[#FB7185]/40 text-[#FB7185] whitespace-nowrap">
                            {inputText.trim() ? 'Check syntax' : 'Empty'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="submit"
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-extrabold rounded-xl btn-primary-gradient whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Solve Problem</span>
                      <CornerDownLeft className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsCommandExpanded(false)}
                      title="Collapse command bar"
                      aria-label="Collapse command bar"
                      className="p-2.5 rounded-xl border border-[#1E293B] bg-[#0A0F1A] text-[#94A3B8] hover:text-[#F8FAFC] hover:border-[#22D3EE]/50 transition-colors cursor-pointer"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Toolbar Row: Quick-Insert Symbols + Presets + Matrix Grid Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-[#94A3B8] mr-0.5">
                      Symbols:
                    </span>
                    {QUICK_SYMBOLS.map((sym) => (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => handleInsertSymbol(sym)}
                        className="px-2 py-0.5 rounded bg-[#0A0F1A] border border-[#1E293B] font-mono text-[11px] font-semibold text-[#22D3EE] hover:text-[#F8FAFC] hover:border-[#22D3EE] transition-colors cursor-pointer"
                      >
                        {sym}
                      </button>
                    ))}

                    <span className="hidden sm:inline-block h-3.5 w-[1px] bg-[#1E293B] mx-1" />

                    <span className="text-[11px] font-medium text-[#94A3B8] mr-0.5">
                      Presets:
                    </span>
                    {EXAMPLE_PRESETS.map((preset) => {
                      const isSelected =
                        hasSubmitted && activeProblem.rawInput.trim() === preset.expression;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => applyNewExpression(preset.expression)}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isSelected
                              ? 'bg-[#0A0F1A] border-[#22D3EE] text-[#22D3EE]'
                              : 'bg-[#0A0F1A] border-[#1E293B] text-[#94A3B8] hover:text-[#F8FAFC] hover:border-[#22D3EE]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowMatrixBuilder((v) => !v)}
                    aria-pressed={showMatrixBuilder}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      showMatrixBuilder
                        ? 'border-[#22D3EE] bg-[#22D3EE]/12 text-[#22D3EE]'
                        : 'border-[#1E293B] bg-[#0A0F1A] text-[#94A3B8] hover:border-[#C084FC] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <Grid3x3 className="w-3.5 h-3.5" />
                    <span>
                      {showMatrixBuilder ? 'Hide Matrix Grid' : 'Matrix Grid Builder'}
                    </span>
                  </button>
                </div>

                {showMatrixBuilder && (
                  <div className="pt-1">
                    <MatrixGridBuilder
                      initialMatrix={activeProblem.matrix}
                      initialVector={activeProblem.inputVector}
                      onSolveMatrix={handleSolveFromGridBuilder}
                    />
                  </div>
                )}

                {parseError && (
                  <div
                    role="alert"
                    className="text-xs font-medium text-[#FB7185] bg-[#FB7185]/10 border border-[#FB7185]/45 rounded-lg px-3 py-2"
                  >
                    {parseError}
                  </div>
                )}

                {lockedNotice && !hasSubmitted && (
                  <div className="text-xs font-medium text-[#22D3EE] bg-[#22D3EE]/10 border border-[#22D3EE]/40 rounded-lg px-3 py-2">
                    Click Solve Problem or select any Preset above to unlock the 6 Workspace Views.
                  </div>
                )}
              </form>
            )}
          </section>

          {/* Split Desktop Workspace: Analytical Pane (Left) + Live Geometry Viewport (Right) */}
          <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 min-h-0 lg:overflow-hidden">
            {/* LEFT / CENTER ANALYTICAL PANE */}
            <div
              ref={analyticalPaneRef}
              className="xl:col-span-7 lg:overflow-y-auto p-4 sm:p-6 space-y-5 min-h-0"
            >
              {!hasSubmitted ? (
                <div className="space-y-5">
                  {/* Ready-State App Workspace Panel */}
                  <div className="studio-surface rounded-2xl p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#22D3EE]">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Interactive Workspace Ready</span>
                        </div>
                        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F8FAFC]">
                          Linear Transformation Solver
                        </h1>
                        <p className="text-sm text-[#94A3B8] max-w-xl leading-relaxed">
                          Enter a rule, matrix, basis images, or geometric command in the bar above—or launch one of the presets below to unlock all 6 analytical modules.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {EXAMPLE_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => applyNewExpression(preset.expression)}
                          className="group text-left rounded-xl bg-[#0A0F1A] border border-[#1E293B] hover:border-[#22D3EE] p-4 space-y-1.5 transition-all cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#F8FAFC] group-hover:text-[#22D3EE] transition-colors">
                              {preset.label}
                            </span>
                            <span className="font-mono text-[10px] text-[#C084FC]">
                              Run →
                            </span>
                          </div>
                          <code className="block font-mono text-[11px] text-[#22D3EE] truncate">
                            {preset.expression}
                          </code>
                          <p className="text-[11px] text-[#94A3B8]">{preset.hint}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* OVERVIEW VIEW */}
                  {activeSection === 'problem' && (
                    <div className="space-y-5">
                      <FinalAnswerHighlight
                        problem={activeProblem}
                        solution={solution}
                        showActionButtons
                        onOpenGraph={() => handleSelectWorkspaceSection('image')}
                        onOpenSolution={() => handleSelectWorkspaceSection('solution')}
                      />

                      <MatrixVectorDeck
                        problem={activeProblem}
                        solution={solution}
                        onUpdateMatrix={handleUpdateMatrix}
                        onUpdateDimensions={handleUpdateDimensions}
                        onUpdateInputVector={handleUpdateInputVector}
                      />
                    </div>
                  )}

                  {/* VIEW 1: LINEAR OR NOT */}
                  {activeSection === 'linear' && (
                    <StepByStepSolution
                      problem={activeProblem}
                      solution={solution}
                      forcedTab="linearity"
                      hideSummaryCard
                    />
                  )}

                  {/* VIEW 2: IMAGE OF VECTOR */}
                  {activeSection === 'image' && (
                    <div className="space-y-5">
                      <StepByStepSolution
                        problem={activeProblem}
                        solution={solution}
                        forcedTab="image"
                        hideSummaryCard
                      />
                      <MatrixVectorDeck
                        problem={activeProblem}
                        solution={solution}
                        onUpdateMatrix={handleUpdateMatrix}
                        onUpdateDimensions={handleUpdateDimensions}
                        onUpdateInputVector={handleUpdateInputVector}
                      />
                    </div>
                  )}

                  {/* VIEW 3: GENERAL FORMULA */}
                  {activeSection === 'formula' && (
                    <GeneralFormulaView problem={activeProblem} solution={solution} />
                  )}

                  {/* VIEW 4: STANDARD MATRIX */}
                  {activeSection === 'matrix' && (
                    <div className="space-y-5">
                      <StepByStepSolution
                        problem={activeProblem}
                        solution={solution}
                        forcedTab="matrix"
                        hideSummaryCard
                      />
                      <MatrixVectorDeck
                        problem={activeProblem}
                        solution={solution}
                        onUpdateMatrix={handleUpdateMatrix}
                        onUpdateDimensions={handleUpdateDimensions}
                        onUpdateInputVector={handleUpdateInputVector}
                      />
                    </div>
                  )}

                  {/* VIEW 5: KERNEL AND RANGE */}
                  {activeSection === 'kernel_range' && (
                    <StepByStepSolution
                      problem={activeProblem}
                      solution={solution}
                      forcedTab="kernel_range"
                      hideSummaryCard
                    />
                  )}

                  {/* VIEW 6: STEP-BY-STEP SOLUTION */}
                  {activeSection === 'solution' && (
                    <StepByStepSolution problem={activeProblem} solution={solution} />
                  )}
                </>
              )}

              {/* Mobile-only School Project Credits Box */}
              <div className="lg:hidden pt-2">
                <div className="rounded-xl border border-[#1E293B] bg-[#0F1624] px-5 py-4 text-center sm:text-left">
                  <div className="font-display text-xl font-extrabold tracking-tight leading-none bg-gradient-to-r from-[#22D3EE] to-[#C084FC] bg-clip-text text-transparent">
                    School Project
                  </div>
                  <div className="text-[11px] font-semibold text-[#22D3EE] mt-2">
                    Created by:
                  </div>
                  <div className="mt-1 space-y-0.5 text-xs text-[#F8FAFC]">
                    <div>Reiniel Canceller</div>
                    <div>Rance Javriel Guinto</div>
                    <div>Belle Moreen Zita</div>
                    <div>Mary Grace Miranda</div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT PERSISTENT INTERACTIVE GEOMETRY STAGE */}
            <aside
              aria-label="Interactive coordinate visualizer"
              className="xl:col-span-5 border-t xl:border-t-0 xl:border-l border-[#1E293B] bg-[#080C14] p-4 sm:p-5 flex flex-col gap-3 min-h-[460px] lg:overflow-y-auto"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC]">
                    Live Coordinate Stage
                  </h2>
                  <p className="text-[11px] text-[#94A3B8]">
                    Real-time basis deformation &amp; vector mapping
                  </p>
                </div>
                <div className="font-mono text-[11px] px-2.5 py-1 rounded-md bg-[#0A0F1A] border border-[#1E293B] text-[#94A3B8]">
                  v={activeVectorStr} →{' '}
                  <span className="text-[#34D399] font-semibold">T(v)={activeOutputStr}</span>
                </div>
              </div>

              <div className="flex-1 min-h-0">
                <TransformationCanvas
                  problem={previewProblem}
                  solution={previewSolution}
                  onUpdateInputVector={handleUpdateInputVector}
                  fillHeight
                />
              </div>
            </aside>
          </div>
        </div>
      </div>

      {/* Supported Formats Dismissible Modal */}
      <SupportedFormatsModal
        isOpen={showFormatsModal}
        onClose={() => setShowFormatsModal(false)}
        onApplyExample={(expr) => {
          applyNewExpression(expr);
          setActiveSection('problem');
        }}
      />
    </div>
  );
}
