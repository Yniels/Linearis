import { formatGeneralFormulaExport } from '../math/exportFormatters';
import { fracToLatex, isOneF, isZeroF, negF } from '../math/fraction';
import { TransformationSolution } from '../math/linearAlgebra';
import { ParsedProblem } from '../math/problemParser';
import { CardExportActions } from './CardExportActions';
import { MathTex } from './MathTex';

interface GeneralFormulaViewProps {
  problem: ParsedProblem;
  solution: TransformationSolution;
}

function buildLinearLatexExprs(solution: TransformationSolution, varNames: string[]): string[] | null {
  if (!solution.isLinear || !solution.fracMatrix) return null;
  return solution.fracMatrix.map((row) => {
    let expr = '';
    row.forEach((coeff, j) => {
      if (isZeroF(coeff)) return;
      const isNeg = coeff.val < 0;
      const absCoeff = isNeg ? negF(coeff) : coeff;
      const sign = isNeg ? (expr ? ' - ' : '-') : expr ? ' + ' : '';
      const mag = isOneF(absCoeff) ? '' : fracToLatex(absCoeff);
      expr += `${sign}${mag}${varNames[j]}`;
    });
    return expr || '0';
  });
}

export function GeneralFormulaView({ problem, solution }: GeneralFormulaViewProps) {
  const varsJoined = problem.varNames.join(', ');
  const latexComps = buildLinearLatexExprs(solution, problem.varNames) ?? problem.componentExprs;
  const exprsJoined = latexComps.join(',\\; ');
  const componentRuleTex = `T(${varsJoined}) = \\left(${exprsJoined}\\right)`;

  const varColTex = `\\begin{bmatrix} ${problem.varNames.join(' \\\\ ')} \\end{bmatrix}`;
  const exprColTex = `\\begin{bmatrix} ${latexComps.join(' \\\\ ')} \\end{bmatrix}`;

  const mainExport = formatGeneralFormulaExport(problem, solution, componentRuleTex, latexComps);
  const compLatex = latexComps.map((expr, idx) => `y_${idx + 1} = ${expr}`).join(' \\\\ ');
  const compMarkdown = [
    '### Component-by-Component Equations',
    ...latexComps.map((expr, idx) => `- $y_${idx + 1} = ${expr}$`),
  ].join('\n');

  const inverseLatex =
    solution.isLinear && solution.isInvertible && solution.inverseFormulaLatex
      ? solution.inverseFormulaLatex
      : 'T^{-1} \\text{ does not exist.}';
  const inverseMarkdown =
    solution.isLinear && solution.isInvertible && solution.inverseFormulaLatex
      ? `### Inverse General Formula\n$$${solution.inverseFormulaLatex}$$`
      : '### Inverse General Formula\nNo inverse transformation exists.';

  return (
    <section className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
          General Formula
        </h2>
        <p className="text-sm text-[#94A3B8] mt-0.5">
          Explicit coordinate mapping rule and matrix-vector form for arbitrary inputs in{' '}
          <MathTex tex={`\\mathbb{R}^${solution.domainDim}`} />.
        </p>
      </div>

      {/* Highlighted Final General Formula Box */}
      <div className="studio-surface studio-surface-glow rounded-2xl overflow-hidden">
        <div className="bg-[#080C14] border-b border-[#1E293B] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold tracking-wide text-[#C084FC]">
              Final Answer · General Formula
            </span>
            <span className="font-mono text-xs text-[#94A3B8]">
              T : ℝ^{solution.domainDim} → ℝ^{solution.codomainDim}
            </span>
          </div>
          <CardExportActions latex={mainExport.latex} markdown={mainExport.markdown} compact />
        </div>
        <div className="p-5 space-y-4 bg-[#0F1624]">
          <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 overflow-x-auto text-center text-[#F8FAFC]">
            <div className="text-xs font-semibold text-[#C084FC] mb-1">Coordinate Rule</div>
            <MathTex tex={componentRuleTex} display />
          </div>

          {solution.isLinear && (
            <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 overflow-x-auto text-center text-[#F8FAFC]">
              <div className="text-xs font-semibold text-[#22D3EE] mb-1">
                Matrix-Vector Form T(x) = [T]x
              </div>
              <MathTex
                tex={`T${varColTex} = ${solution.matrixLatex} ${varColTex} = ${exprColTex}`}
                display
              />
            </div>
          )}
        </div>
      </div>

      {/* Component Breakdown */}
      <div className="studio-surface studio-surface-glow rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-[#F8FAFC]">
            Component-by-Component Equations
          </h3>
          <CardExportActions latex={compLatex} markdown={compMarkdown} compact />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {latexComps.map((expr, idx) => {
            const isEven = idx % 2 === 0;
            return (
              <div
                key={idx}
                className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 overflow-x-auto text-[#F8FAFC]"
              >
                <div className={`text-xs font-semibold mb-1 ${isEven ? 'text-[#22D3EE]' : 'text-[#C084FC]'}`}>
                  Output Coordinate {idx + 1}
                </div>
                <MathTex tex={`y_${idx + 1} = ${expr}`} display />
              </div>
            );
          })}
        </div>
      </div>

      {/* Inverse General Formula */}
      <div className="studio-surface studio-surface-glow rounded-2xl p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-[#C084FC]">
            Inverse General Formula <MathTex tex="T^{-1}" />
          </h3>
          <CardExportActions latex={inverseLatex} markdown={inverseMarkdown} compact />
        </div>
        {solution.isLinear && solution.isInvertible && solution.inverseFormulaLatex ? (
          <div className="bg-[#0A0F1A] border border-[#1E293B] rounded-xl p-4 overflow-x-auto space-y-2 text-[#F8FAFC]">
            <p className="text-xs text-[#94A3B8]">
              Because <MathTex tex={`\\det([T]) = ${solution.determinantLatex} \\neq 0`} />, the transformation is invertible with general inverse formula:
            </p>
            <MathTex tex={solution.inverseFormulaLatex} display />
          </div>
        ) : (
          <p className="text-sm text-[#94A3B8]">
            {!solution.isLinear
              ? 'A general linear inverse formula T⁻¹ = [T]⁻¹y does not exist because T is non-linear.'
              : solution.domainDim !== solution.codomainDim
                ? `No two-sided inverse formula exists because domain dimension (${solution.domainDim}) does not equal codomain dimension (${solution.codomainDim}).`
                : 'No inverse formula exists because det([T]) = 0 (the transformation is singular and collapses space).'}
          </p>
        )}
      </div>
    </section>
  );
}
