import { ArrowRightLeft, RotateCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fracToPlain, fromNumber, parseScalarInput } from '../math/fraction';
import { TransformationSolution } from '../math/linearAlgebra';
import { ParsedProblem } from '../math/problemParser';
import { CardExportActions } from './CardExportActions';
import { MathTex } from './MathTex';

interface MatrixVectorDeckProps {
  problem: ParsedProblem;
  solution: TransformationSolution;
  onUpdateMatrix: (nextMatrix: number[][]) => void;
  onUpdateDimensions: (nextM: number, nextN: number) => void;
  onUpdateInputVector: (nextVector: number[]) => void;
}

export function MatrixVectorDeck({
  problem,
  solution,
  onUpdateMatrix,
  onUpdateDimensions,
  onUpdateInputVector,
}: MatrixVectorDeckProps) {
  // Local draft strings so users can type "1/2" or "-" without losing focus
  const [cellDrafts, setCellDrafts] = useState<string[][]>([]);
  const [vecDrafts, setVecDrafts] = useState<string[]>([]);

  useEffect(() => {
    if (problem.matrix) {
      setCellDrafts(
        problem.matrix.map((row) => row.map((v) => fracToPlain(fromNumber(v))))
      );
    } else {
      setCellDrafts([]);
    }
  }, [problem.matrix]);

  useEffect(() => {
    setVecDrafts(problem.inputVector.map((v) => fracToPlain(fromNumber(v))));
  }, [problem.inputVector]);

  const handleCellChange = (r: number, c: number, raw: string) => {
    setCellDrafts((prev) =>
      prev.map((row, ri) => row.map((val, ci) => (ri === r && ci === c ? raw : val)))
    );
    const parsed = parseScalarInput(raw);
    if (parsed !== null && problem.matrix) {
      const next = problem.matrix.map((row, ri) =>
        row.map((val, ci) => (ri === r && ci === c ? parsed : val))
      );
      onUpdateMatrix(next);
    }
  };

  const handleVecTextChange = (idx: number, raw: string) => {
    setVecDrafts((prev) => prev.map((v, i) => (i === idx ? raw : v)));
    const parsed = parseScalarInput(raw);
    if (parsed !== null) {
      const next = problem.inputVector.map((v, i) => (i === idx ? parsed : v));
      onUpdateInputVector(next);
    }
  };

  const handleVecSliderChange = (idx: number, val: number) => {
    const next = problem.inputVector.map((v, i) => (i === idx ? val : v));
    onUpdateInputVector(next);
  };

  const handleTranspose = () => {
    if (!problem.matrix) return;
    const m = problem.matrix.length;
    const n = problem.matrix[0].length;
    const transposed = Array.from({ length: n }, (_, i) =>
      Array.from({ length: m }, (__, j) => problem.matrix![j][i])
    );
    onUpdateMatrix(transposed);
  };

  const handleApplyInverse = () => {
    if (!solution.inverseMatrix) return;
    onUpdateMatrix(solution.inverseMatrix);
  };

  const deckLatex = solution.isLinear
    ? `[T] = ${solution.matrixLatex}, \\quad T${solution.inputVectorLatex} = ${solution.outputVectorLatex}`
    : `T${solution.inputVectorLatex} = ${solution.outputVectorLatex}`;
  const deckMarkdown = solution.isLinear
    ? `### Standard Matrix & Vector\n$$[T] = ${solution.matrixLatex}$$\n$$T${solution.inputVectorLatex} = ${solution.outputVectorLatex}$$`
    : `### Vector Evaluation\n$$T${solution.inputVectorLatex} = ${solution.outputVectorLatex}$$`;

  return (
    <aside className="studio-surface studio-surface-glow rounded-2xl p-6 flex flex-col gap-5 h-full">
      {/* Dimensions & Matrix Grid */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#22D3EE]">
            Standard Matrix &amp; Dimensions
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <CardExportActions latex={deckLatex} markdown={deckMarkdown} compact />
            <div className="flex items-center gap-1.5 text-xs">
              <label htmlFor="codomain-dim" className="sr-only">
                Codomain rows
              </label>
              <select
                id="codomain-dim"
                value={problem.codomainDim}
                onChange={(e) => onUpdateDimensions(Number(e.target.value), problem.domainDim)}
                className="px-2 py-1 rounded-md border border-[#1E293B] bg-[#0A0F1A] font-mono text-xs text-[#22D3EE] cursor-pointer"
              >
              {[1, 2, 3, 4].map((d) => (
                <option key={d} value={d}>
                  {d} rows
                </option>
              ))}
            </select>
            <span className="text-[#94A3B8]">×</span>
            <label htmlFor="domain-dim" className="sr-only">
              Domain columns
            </label>
            <select
              id="domain-dim"
              value={problem.domainDim}
              onChange={(e) => onUpdateDimensions(problem.codomainDim, Number(e.target.value))}
              className="px-2 py-1 rounded-md border border-[#1E293B] bg-[#0A0F1A] font-mono text-xs text-[#22D3EE] cursor-pointer"
            >
              {[1, 2, 3, 4].map((d) => (
                <option key={d} value={d}>
                  {d} cols
                </option>
              ))}
            </select>
            </div>
          </div>
        </div>

        {problem.isLinear && problem.matrix ? (
          <>
            <div
              className="grid gap-2 p-3 bg-[#0A0F1A] border border-[#1E293B] rounded-xl"
              style={{
                gridTemplateColumns: `repeat(${problem.domainDim}, minmax(0, 1fr))`,
              }}
            >
              {cellDrafts.map((row, r) =>
                row.map((val, c) => (
                  <input
                    key={`${r}-${c}`}
                    type="text"
                    value={val}
                    aria-label={`Matrix entry row ${r + 1} column ${c + 1}`}
                    onChange={(e) => handleCellChange(r, c, e.target.value)}
                    className="w-full px-2 py-2 text-center font-mono text-sm font-medium bg-[#0F1624] border border-[#1E293B] rounded-md text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#22D3EE]/25 focus:border-[#22D3EE] tabular-nums"
                  />
                ))
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTranspose}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#1E293B] bg-[#0A0F1A] text-[#22D3EE] hover:border-[#22D3EE]/60 transition-colors cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Transpose [T]ᵀ
              </button>
              {solution.isInvertible && solution.inverseMatrix && (
                <button
                  type="button"
                  onClick={handleApplyInverse}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#1E293B] bg-[#0A0F1A] text-[#C084FC] hover:border-[#C084FC]/60 transition-colors cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Load Inverse T⁻¹
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="p-3 bg-[#FB7185]/10 border border-[#FB7185]/40 rounded-lg text-xs text-[#FB7185] leading-relaxed">
            Non-linear expressions cannot be written as a constant matrix. Edit the formula above or switch dimensions to create a linear matrix.
          </div>
        )}
      </div>

      <div className="border-t border-[#1E293B]" />

      {/* Input Vector v Sliders & Numeric Inputs */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#C084FC]">Input Vector v</h3>
          <span className="text-xs font-mono text-[#22D3EE]">
            ℝ^{problem.domainDim}
          </span>
        </div>

        <div className="space-y-3">
          {problem.inputVector.map((val, idx) => {
            const varLabel = problem.varNames[idx] || `x${idx + 1}`;
            return (
              <div key={idx} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`vec-slider-${idx}`}
                    className="text-xs font-medium text-[#94A3B8] font-mono"
                  >
                    Component {varLabel}:{' '}
                    <span className="text-[#F8FAFC] font-semibold tabular-nums">
                      {fracToPlain(fromNumber(val))}
                    </span>
                  </label>
                  <input
                    type="text"
                    value={vecDrafts[idx] ?? ''}
                    aria-label={`Input vector component ${varLabel}`}
                    onChange={(e) => handleVecTextChange(idx, e.target.value)}
                    className="w-20 px-2 py-1 text-right font-mono text-xs bg-[#0A0F1A] border border-[#1E293B] rounded-md text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE] tabular-nums"
                  />
                </div>
                <input
                  id={`vec-slider-${idx}`}
                  type="range"
                  min={-5}
                  max={5}
                  step={0.25}
                  value={Math.max(-5, Math.min(5, val))}
                  onChange={(e) => handleVecSliderChange(idx, Number(e.target.value))}
                  className="linearis-slider w-full"
                />
              </div>
            );
          })}
        </div>
      </div>

      <div className="border-t border-[#1E293B]" />

      {/* Live Output & Geometric Insight */}
      <div className="space-y-2.5 mt-auto">
        <div className="text-xs font-semibold text-[#34D399]">Live Evaluation</div>
        <div className="p-3 bg-[#0A0F1A] border border-[#1E293B] rounded-xl overflow-x-auto text-center text-[#F8FAFC]">
          <MathTex
            tex={`T${solution.inputVectorLatex} = ${solution.outputVectorLatex}`}
            display
          />
        </div>
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          {solution.geometricMeaning}
        </p>
      </div>
    </aside>
  );
}
