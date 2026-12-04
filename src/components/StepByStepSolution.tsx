import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  formatEigenInverseStepExport,
  formatFinalAnswerExport,
  formatImageStepExport,
  formatKernelRangeStepExport,
  formatLinearityStepExport,
  formatMatrixStepExport,
  formatRrefStepExport,
} from '../math/exportFormatters';
import { TransformationSolution } from '../math/linearAlgebra';
import { ParsedProblem, SolutionFocus } from '../math/problemParser';
import { CardExportActions } from './CardExportActions';
import { FinalAnswerHighlight } from './FinalAnswerHighlight';
import { MathTex } from './MathTex';

interface StepByStepSolutionProps {
  problem: ParsedProblem;
  solution: TransformationSolution;
  forcedTab?: FilterTab;
  hideSummaryCard?: boolean;
}

type FilterTab = SolutionFocus;

const FILTER_TABS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'All Steps' },
  { id: 'linearity', label: 'Linearity' },
  { id: 'matrix', label: 'Matrix [T]' },
  { id: 'image', label: 'Image T(v)' },
  { id: 'kernel_range', label: 'Kernel & Range' },
  { id: 'eigen_inverse', label: 'Inverse & Eigen' },
];

export function StepByStepSolution({
  problem,
  solution,
  forcedTab,
  hideSummaryCard = false,
}: StepByStepSolutionProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>(forcedTab || problem.focus || 'all');
  const [rrefIdx, setRrefIdx] = useState<number>(0);
  const [showAllRref, setShowAllRref] = useState<boolean>(true);

  useEffect(() => {
    setActiveTab(forcedTab || problem.focus || 'all');
    setRrefIdx(0);
  }, [problem.rawInput, problem.focus, forcedTab]);

  const showSection = (section: FilterTab) => activeTab === 'all' || activeTab === section;

  const linearityExport = formatLinearityStepExport(problem, solution);
  const matrixExport = formatMatrixStepExport(solution);
  const imageExport = formatImageStepExport(solution);
  const rrefExport = formatRrefStepExport(solution);
  const kernelRangeExport = formatKernelRangeStepExport(solution);
  const eigenInverseExport = formatEigenInverseStepExport(solution);
  const finalExport = formatFinalAnswerExport(problem, solution);

  return (
    <section id="solution-steps" className="space-y-6">
      {/* Highlighted Final Answer Summary Panel */}
      {!hideSummaryCard && (
        <FinalAnswerHighlight problem={problem} solution={solution} />
      )}

      {/* Solution Section Tabs */}
      {!forcedTab ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Step-by-Step Mathematical Derivation
          </h3>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0F1624] border border-[#1E293B] rounded-xl">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'btn-primary-gradient font-bold'
                    : 'font-medium text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
            {forcedTab === 'linearity' && 'Linearity Verification (Linear or Not)'}
            {forcedTab === 'image' && 'Image of Input Vector T(v)'}
            {forcedTab === 'matrix' && 'Standard Matrix Representation [T]'}
            {forcedTab === 'kernel_range' && 'Kernel, Range & Row Reduction (RREF)'}
            {forcedTab === 'eigen_inverse' && 'Determinant, Inverse & Spectral Analysis'}
          </h2>
          {!solution.isLinear &&
            (forcedTab === 'matrix' || forcedTab === 'kernel_range' || forcedTab === 'eigen_inverse') && (
              <div className="mt-4 bg-[#FB7185]/10 border border-[#FB7185]/45 rounded-xl p-5 text-sm text-[#FB7185]">
                {forcedTab === 'matrix'
                  ? 'A constant standard matrix [T] only exists for linear transformations. Check Linear or Not for the non-linearity counterexample.'
                  : forcedTab === 'kernel_range'
                    ? 'Kernel, range, and RREF require a linear transformation with a standard matrix [T]. Check Linear or Not for the non-linearity counterexample.'
                    : 'Determinant, inverse matrix, and eigenvalues only apply to linear transformations.'}
              </div>
            )}
        </div>
      )}

      {/* Step 1: Linearity Verification (Structural -> #22D3EE) */}
      {showSection('linearity') && (
        <div className="studio-surface studio-surface-glow rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h4 className="text-base font-bold text-[#22D3EE]">
                01. Linearity Verification
              </h4>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  solution.isLinear ? 'text-[#34D399]' : 'text-[#FB7185]'
                }`}
              >
                {solution.isLinear ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Satisfies Both Axioms
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4" />
                    Axiom Violated
                  </>
                )}
              </span>
            </div>
            <CardExportActions
              latex={linearityExport.latex}
              markdown={linearityExport.markdown}
              compact
            />
          </div>

          <p className="text-sm text-[#94A3B8] leading-relaxed">
            A mapping{' '}
            <MathTex tex={`T : \\mathbb{R}^${solution.domainDim} \\to \\mathbb{R}^${solution.codomainDim}`} />{' '}
            is linear if and only if for all vectors{' '}
            <MathTex tex="\mathbf{u}, \mathbf{v}" /> and scalars <MathTex tex="c" />:
            {' '}additivity <MathTex tex="T(\mathbf{u} + \mathbf{v}) = T(\mathbf{u}) + T(\mathbf{v})" /> and
            homogeneity <MathTex tex="T(c\mathbf{u}) = cT(\mathbf{u})" /> hold.
          </p>

          {solution.isLinear ? (
            <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 space-y-2 overflow-x-auto">
              <p className="text-xs font-medium text-[#94A3B8]">
                Every component of <MathTex tex="T" /> is a homogeneous linear combination of the input variables with zero constant offset, so <MathTex tex="T(\mathbf{x}) = A\mathbf{x}" />:
              </p>
              {solution.linearityStepsLatex.map((tex, idx) => (
                <div key={idx} className="text-[#F8FAFC]">
                  <MathTex tex={tex} display />
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-[#FB7185]/10 border border-[#FB7185]/40 rounded-xl p-4 space-y-2 overflow-x-auto">
              <p className="text-sm font-medium text-[#FB7185]">
                Counterexample ({solution.nonLinearCounterexample?.kind}):{' '}
                {solution.nonLinearCounterexample?.explanation}
              </p>
              {solution.linearityStepsLatex.map((tex, idx) => (
                <div key={idx} className="text-[#F8FAFC]">
                  <MathTex tex={tex} display />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Step 2: Standard Matrix Representation (Structural -> #22D3EE) */}
      {solution.isLinear && showSection('matrix') && (
        <div className="studio-surface studio-surface-glow rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-base font-bold text-[#22D3EE]">
              02. Standard Matrix Representation <MathTex tex="[T]" />
            </h4>
            <CardExportActions
              latex={matrixExport.latex}
              markdown={matrixExport.markdown}
              compact
            />
          </div>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            The <MathTex tex="j" />-th column of the standard matrix <MathTex tex="[T]" /> is the image of the{' '}
            <MathTex tex="j" />-th standard basis vector <MathTex tex="\mathbf{e}_j" />.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {solution.basisImagesLatex.map((tex, idx) => (
              <div
                key={idx}
                className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-3 overflow-x-auto flex items-center justify-center text-[#F8FAFC]"
              >
                <MathTex tex={tex} />
              </div>
            ))}
          </div>
          <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 overflow-x-auto text-[#F8FAFC]">
            <div className="text-xs font-medium text-[#22D3EE] mb-1">Assembling Columns into [T]</div>
            <MathTex
              tex={`[T] = \\begin{bmatrix} ${Array.from({ length: solution.domainDim }, (_, i) => `T(\\mathbf{e}_${i + 1})`).join(' & ')} \\end{bmatrix} = ${solution.matrixLatex}`}
              display
            />
          </div>
        </div>
      )}

      {/* Step 3: Evaluating T(v) (Vector Calculation -> #C084FC) */}
      {showSection('image') && (
        <div className="studio-surface studio-surface-glow rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-base font-bold text-[#C084FC]">
              03. Computing the Image <MathTex tex="T(\mathbf{v})" />
            </h4>
            <CardExportActions
              latex={imageExport.latex}
              markdown={imageExport.markdown}
              compact
            />
          </div>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            {solution.isLinear
              ? 'Applying T to the input vector v is equivalent to taking the linear combination of the columns of [T] weighted by the coordinates of v.'
              : 'Substitute the coordinates of v directly into the rule for T.'}
          </p>
          <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 space-y-2 overflow-x-auto text-[#F8FAFC]">
            {solution.imageCalcLatex.map((tex, idx) => (
              <div key={idx}>
                <MathTex tex={tex} display />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step 4: Gaussian Elimination (RREF -> #22D3EE / #C084FC) */}
      {solution.isLinear && (activeTab === 'all' || activeTab === 'kernel_range' || activeTab === 'matrix') && (
        <div className="studio-surface studio-surface-glow rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-base font-bold text-[#C084FC]">
              04. Row Reduction to RREF
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAllRref((v) => !v)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#1E293B] bg-[#0A0F1A] text-[#C084FC] hover:border-[#C084FC]/60 transition-colors cursor-pointer"
              >
                {showAllRref ? 'Step-by-Step Slider' : 'Show All Operations'}
              </button>
              <CardExportActions
                latex={rrefExport.latex}
                markdown={rrefExport.markdown}
                compact
              />
            </div>
          </div>

          {showAllRref ? (
            <div className="space-y-3">
              {solution.rrefSteps.map((step, idx) => (
                <div
                  key={idx}
                  className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#C084FC]">
                      Step {idx} · <MathTex tex={step.operationLatex} />
                    </div>
                    <p className="text-sm text-[#94A3B8]">{step.description}</p>
                  </div>
                  <div className="overflow-x-auto shrink-0 text-[#F8FAFC]">
                    <MathTex tex={step.matrixLatex} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={rrefIdx === 0}
                  onClick={() => setRrefIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#1E293B] bg-[#0F1624] text-[#F8FAFC] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
                  Operation {rrefIdx} of {solution.rrefSteps.length - 1}
                </span>
                <button
                  type="button"
                  disabled={rrefIdx >= solution.rrefSteps.length - 1}
                  onClick={() => setRrefIdx((i) => Math.min(solution.rrefSteps.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#1E293B] bg-[#0F1624] text-[#F8FAFC] disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {solution.rrefSteps[rrefIdx] && (
                <div className="text-center space-y-2">
                  <div className="text-sm font-medium text-[#22D3EE]">
                    <MathTex tex={solution.rrefSteps[rrefIdx].operationLatex} />
                  </div>
                  <p className="text-sm text-[#94A3B8]">
                    {solution.rrefSteps[rrefIdx].description}
                  </p>
                  <div className="overflow-x-auto pt-2 text-[#F8FAFC]">
                    <MathTex tex={solution.rrefSteps[rrefIdx].matrixLatex} display />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Step 5: Kernel, Range & Rank-Nullity (Structural -> #22D3EE) */}
      {solution.isLinear && showSection('kernel_range') && (
        <div className="studio-surface studio-surface-glow rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-base font-bold text-[#22D3EE]">
              05. Kernel (Null Space), Range (Image) &amp; Rank-Nullity
            </h4>
            <CardExportActions
              latex={kernelRangeExport.latex}
              markdown={kernelRangeExport.markdown}
              compact
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Kernel */}
            <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 space-y-2 overflow-x-auto text-[#F8FAFC]">
              <div className="text-xs font-semibold text-[#C084FC]">
                Kernel · Nullity(T) = {solution.nullity}
              </div>
              <p className="text-xs text-[#94A3B8]">
                Solve <MathTex tex="[T]\mathbf{x} = \mathbf{0}" /> using free column(s){' '}
                {solution.freeCols.length > 0
                  ? solution.freeCols.map((c) => problem.varNames[c]).join(', ')
                  : 'none'}
                :
              </p>
              <MathTex tex={solution.kernelParametricLatex} display />
              <MathTex tex={solution.kernelBasisLatex} display />
              <p className="text-xs text-[#94A3B8] pt-1">{solution.injectiveReason}</p>
            </div>

            {/* Range */}
            <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 space-y-2 overflow-x-auto text-[#F8FAFC]">
              <div className="text-xs font-semibold text-[#34D399]">
                Range / Column Space · Rank(T) = {solution.rank}
              </div>
              <p className="text-xs text-[#94A3B8]">
                Formed by taking the pivot columns of the original matrix <MathTex tex="[T]" /> (columns{' '}
                {solution.pivotCols.length > 0
                  ? solution.pivotCols.map((c) => c + 1).join(', ')
                  : 'none'}
                ):
              </p>
              <MathTex tex={solution.rangeBasisLatex} display />
              <p className="text-xs text-[#94A3B8] pt-1">{solution.surjectiveReason}</p>
            </div>
          </div>

          <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-[#F8FAFC]">
              <strong className="text-[#22D3EE]">Rank-Nullity Theorem Verification:</strong>{' '}
              <MathTex
                tex={`\\operatorname{rank}(T) + \\operatorname{nullity}(T) = ${solution.rank} + ${solution.nullity} = ${solution.domainDim} = \\dim(\\mathbb{R}^${solution.domainDim})`}
              />
            </div>
          </div>
        </div>
      )}

      {/* Step 6: Determinant, Inverse & Eigen-Analysis (Derivation -> #C084FC) */}
      {solution.isLinear && showSection('eigen_inverse') && (
        <div className="studio-surface studio-surface-glow rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-base font-bold text-[#C084FC]">
              06. Determinant, Inverse &amp; Spectral Analysis
            </h4>
            <CardExportActions
              latex={eigenInverseExport.latex}
              markdown={eigenInverseExport.markdown}
              compact
            />
          </div>

          {solution.domainDim !== solution.codomainDim ? (
            <p className="text-sm text-[#94A3B8]">
              Determinants, matrix inverses, and eigenvalues are only defined for square transformations (when domain and codomain dimensions match). Here{' '}
              <MathTex tex={`n = ${solution.domainDim} \\neq m = ${solution.codomainDim}`} />.
            </p>
          ) : (
            <div className="space-y-5">
              {/* Determinant */}
              <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 space-y-2 overflow-x-auto text-[#F8FAFC]">
                <div className="text-xs font-semibold text-[#22D3EE]">
                  Determinant &amp; Geometric Scaling
                </div>
                {solution.determinantStepsLatex.map((tex, i) => (
                  <div key={i}>
                    <MathTex tex={tex} display />
                  </div>
                ))}
                <p className="text-xs text-[#94A3B8] pt-1">{solution.geometricMeaning}</p>
              </div>

              {/* Inverse */}
              <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 space-y-2 overflow-x-auto text-[#F8FAFC]">
                <div className="text-xs font-semibold text-[#C084FC]">
                  Inverse Transformation <MathTex tex="T^{-1}" />
                </div>
                {solution.isInvertible && solution.inverseFormulaLatex ? (
                  <>
                    {solution.inverseStepsLatex.map((tex, i) => (
                      <div key={i}>
                        <MathTex tex={tex} display />
                      </div>
                    ))}
                    <div className="pt-1 text-[#22D3EE]">
                      <MathTex tex={solution.inverseFormulaLatex} display />
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-[#94A3B8]">
                    Because <MathTex tex="\det([T]) = 0" />, the transformation is singular and has no inverse (<MathTex tex="T^{-1}" /> does not exist).
                  </p>
                )}
              </div>

              {/* Eigenvalues & Eigenvectors */}
              {solution.characteristicPolyLatex && (
                <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 space-y-3 overflow-x-auto text-[#F8FAFC]">
                  <div className="text-xs font-semibold text-[#C084FC]">
                    Eigenvalues &amp; Eigenvectors
                  </div>
                  <p className="text-xs text-[#94A3B8]">
                    Solve <MathTex tex="\det([T] - \lambda I) = 0" /> using trace{' '}
                    <MathTex tex={`\\operatorname{tr}([T]) = ${solution.traceLatex}`} /> and determinant{' '}
                    <MathTex tex={`\\det([T]) = ${solution.determinantLatex}`} />:
                  </p>
                  <MathTex tex={solution.characteristicPolyLatex} display />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {solution.eigenPairs.map((pair, idx) => (
                      <div
                        key={idx}
                        className="bg-[#0F1624] border border-[#1E293B] rounded-lg p-3 space-y-2 text-[#F8FAFC]"
                      >
                        <div className="text-xs font-semibold text-[#22D3EE]">
                          <MathTex tex={`\\lambda_${idx + 1} = ${pair.eigenvalueLatex}`} />
                        </div>
                        {pair.eigenvectorLatex.length > 0 && (
                          <div className="flex flex-wrap items-center gap-3 overflow-x-auto">
                            {pair.eigenvectorLatex.map((evTex, j) => (
                              <MathTex key={j} tex={evTex} />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Highlighted Final Answer Conclusion */}
      <div
        className={`rounded-2xl border overflow-hidden bg-[#0F1624] ${
          solution.isLinear
            ? 'border-[#34D399]/50 shadow-[0_0_26px_-12px_rgba(52,211,153,0.28)]'
            : 'border-[#FB7185]/50 shadow-[0_0_26px_-12px_rgba(251,113,133,0.28)]'
        }`}
      >
        <div className="bg-[#080C14] border-b border-[#1E293B] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold tracking-wide text-[#22D3EE]">
            Final Answer
          </span>
          <CardExportActions latex={finalExport.latex} markdown={finalExport.markdown} compact />
        </div>
        <div className="p-5">
          {solution.isLinear ? (
            <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 flex flex-wrap items-center justify-around gap-6 overflow-x-auto text-[#F8FAFC]">
              <MathTex tex={`[T] = ${solution.matrixLatex}`} display />
              <MathTex
                tex={`T${solution.inputVectorLatex} = ${solution.outputVectorLatex}`}
                display
              />
              {solution.determinantLatex !== null && (
                <MathTex tex={`\\det([T]) = ${solution.determinantLatex}`} display />
              )}
            </div>
          ) : (
            <div className="bg-[#0A0F1A] border border-[#FB7185]/40 rounded-xl p-4 overflow-x-auto text-[#F8FAFC]">
              <p className="text-sm font-semibold text-[#FB7185] mb-1">
                {solution.linearityVerdict} — {solution.nonLinearCounterexample?.explanation}
              </p>
              <MathTex
                tex={`T${solution.inputVectorLatex} = ${solution.outputVectorLatex}`}
                display
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
