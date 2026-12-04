import { CheckCircle2, Compass, ListChecks, XCircle } from 'lucide-react';
import { formatFinalAnswerExport } from '../math/exportFormatters';
import { fracToPlain, fromNumber } from '../math/fraction';
import { TransformationSolution } from '../math/linearAlgebra';
import { ParsedProblem } from '../math/problemParser';
import { CardExportActions } from './CardExportActions';
import { MathTex } from './MathTex';

interface FinalAnswerHighlightProps {
  problem: ParsedProblem;
  solution: TransformationSolution;
  onOpenGraph?: () => void;
  onOpenSolution?: () => void;
  showActionButtons?: boolean;
}

export function FinalAnswerHighlight({
  problem,
  solution,
  onOpenGraph,
  onOpenSolution,
  showActionButtons = false,
}: FinalAnswerHighlightProps) {
  const formattedInputVec = `(${problem.inputVector.map((x) => fracToPlain(fromNumber(x))).join(', ')})`;
  const formattedOutputVec = `(${solution.outputVector.map((x) => fracToPlain(fromNumber(x))).join(', ')})`;
  const exportSnippet = formatFinalAnswerExport(problem, solution);

  return (
    <div
      className={`rounded-2xl border overflow-hidden transition-all duration-300 bg-[#0F1624] ${
        solution.isLinear
          ? 'border-[#34D399]/50 shadow-[0_0_28px_-12px_rgba(52,211,153,0.28)]'
          : 'border-[#FB7185]/50 shadow-[0_0_28px_-12px_rgba(251,113,133,0.28)]'
      }`}
    >
      {/* Header Strip with Copy LaTeX & Copy Markdown */}
      <div className="bg-[#080C14] border-b border-[#1E293B] text-[#F8FAFC] px-5 sm:px-6 py-4 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-semibold tracking-wide text-[#22D3EE]">
            Final Answer ·{' '}
            <span className="font-mono text-[#94A3B8]">
              T : ℝ^{solution.domainDim} → ℝ^{solution.codomainDim}
            </span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F8FAFC] flex items-center gap-2">
            {solution.isLinear ? (
              <>
                <CheckCircle2 className="w-5 h-5 text-[#34D399] shrink-0" />
                <span>{solution.linearityVerdict}</span>
              </>
            ) : (
              <>
                <XCircle className="w-5 h-5 text-[#FB7185] shrink-0" />
                <span>{solution.linearityVerdict}</span>
              </>
            )}
          </h2>
          {problem.geometricDescription && (
            <p className="text-xs text-[#94A3B8]">{problem.geometricDescription}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-lg px-3 py-1.5 font-mono text-xs sm:text-sm text-[#94A3B8]">
            v = {formattedInputVec} →{' '}
            <span className="font-bold text-[#22D3EE]">T(v) = {formattedOutputVec}</span>
          </div>
          <CardExportActions
            latex={exportSnippet.latex}
            markdown={exportSnippet.markdown}
          />
        </div>
      </div>

      {/* Body Result Cards */}
      <div className="p-5 sm:p-6 space-y-5 bg-[#0F1624]">
        {solution.isLinear ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#0A0F1A] border border-[#1E293B] hover:border-[#22D3EE]/50 rounded-xl p-4 flex flex-col justify-between transition-colors">
              <div className="text-xs font-semibold text-[#22D3EE] mb-2">
                Standard Matrix [T]
              </div>
              <div className="overflow-x-auto text-[#F8FAFC] text-base">
                <MathTex tex={`[T] = ${solution.matrixLatex}`} display />
              </div>
            </div>

            <div className="bg-[#0A0F1A] border border-[#1E293B] hover:border-[#C084FC]/50 rounded-xl p-4 flex flex-col justify-between transition-colors">
              <div className="text-xs font-semibold text-[#C084FC] mb-2">
                Evaluated Image T(v)
              </div>
              <div className="overflow-x-auto text-[#F8FAFC] text-base">
                <MathTex
                  tex={`T${solution.inputVectorLatex} = ${solution.outputVectorLatex}`}
                  display
                />
              </div>
            </div>

            <div className="bg-[#0A0F1A] border border-[#1E293B] hover:border-[#34D399]/50 rounded-xl p-4 space-y-2 text-xs transition-colors">
              <div className="font-semibold text-[#34D399] mb-1">Key Properties</div>
              <div className="flex justify-between gap-2">
                <span className="text-[#94A3B8]">Rank / Nullity</span>
                <span className="font-mono font-semibold text-[#F8FAFC] tabular-nums">
                  {solution.rank} / {solution.nullity} (n = {solution.domainDim})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#94A3B8]">One-to-One (Injective)</span>
                <span className={`font-semibold ${solution.isInjective ? 'text-[#34D399]' : 'text-[#FB7185]'}`}>
                  {solution.isInjective ? 'Yes (ker = {0})' : 'No'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#94A3B8]">Onto (Surjective)</span>
                <span className={`font-semibold ${solution.isSurjective ? 'text-[#34D399]' : 'text-[#FB7185]'}`}>
                  {solution.isSurjective ? `Yes (Im = ℝ^${solution.codomainDim})` : 'No'}
                </span>
              </div>
              {solution.determinantLatex !== null && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#94A3B8]">Determinant</span>
                  <span className="font-mono font-semibold text-[#22D3EE] tabular-nums">
                    <MathTex tex={`\\det([T]) = ${solution.determinantLatex}`} />
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-[#94A3B8]">Invertible</span>
                <span className={`font-semibold ${solution.isInvertible ? 'text-[#34D399]' : 'text-[#FB7185]'}`}>
                  {solution.isInvertible ? 'Yes (Isomorphism)' : 'No'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#0A0F1A] border border-[#FB7185]/45 rounded-xl p-4 space-y-2">
              <div className="text-xs font-semibold text-[#FB7185]">
                Conclusion: Not a Linear Transformation
              </div>
              <p className="text-sm text-[#F8FAFC] leading-relaxed">
                {solution.nonLinearCounterexample?.explanation}
              </p>
              <ul className="space-y-1 text-xs text-[#94A3B8] list-disc list-inside">
                {problem.nonLinearReasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>

            <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 flex flex-col justify-between">
              <div className="text-xs font-semibold text-[#C084FC] mb-1">
                Direct Evaluation at v
              </div>
              <div className="overflow-x-auto text-base text-[#F8FAFC]">
                <MathTex
                  tex={`T${solution.inputVectorLatex} = ${solution.outputVectorLatex}`}
                  display
                />
              </div>
              <p className="text-xs text-[#94A3B8] mt-2">
                Non-linear maps do not have a constant standard matrix [T].
              </p>
            </div>
          </div>
        )}

        {showActionButtons && (onOpenGraph || onOpenSolution) && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {onOpenGraph && (
              <button
                type="button"
                onClick={onOpenGraph}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg btn-primary-gradient whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Image of Vector &amp; Graph</span>
              </button>
            )}
            {onOpenSolution && (
              <button
                type="button"
                onClick={onOpenSolution}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-[#1E293B] bg-[#0A0F1A] text-[#F8FAFC] hover:border-[#C084FC]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ListChecks className="w-3.5 h-3.5 text-[#C084FC]" />
                <span>View Step-by-Step Solution</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
