import { fracToPlain, fromNumber } from './fraction';
import { TransformationSolution } from './linearAlgebra';
import { ParsedProblem } from './problemParser';

export interface ExportSnippet {
  latex: string;
  markdown: string;
}

export function formatFinalAnswerExport(
  problem: ParsedProblem,
  solution: TransformationSolution
): ExportSnippet {
  const inputStr = `(${problem.inputVector.map((x) => fracToPlain(fromNumber(x))).join(', ')})`;
  const outputStr = `(${solution.outputVector.map((x) => fracToPlain(fromNumber(x))).join(', ')})`;

  if (solution.isLinear) {
    const latex = [
      `T : \\mathbb{R}^{${solution.domainDim}} \\to \\mathbb{R}^{${solution.codomainDim}}`,
      `[T] = ${solution.matrixLatex}`,
      `T${solution.inputVectorLatex} = ${solution.outputVectorLatex}`,
      solution.determinantLatex !== null ? `\\det([T]) = ${solution.determinantLatex}` : null,
    ]
      .filter(Boolean)
      .join(' \\\\ ');

    const markdown = [
      `### ${solution.linearityVerdict}`,
      `- **Mapping:** \`T : R^${solution.domainDim} -> R^${solution.codomainDim}\``,
      `- **Standard Matrix:** \`$$[T] = ${solution.matrixLatex}$$\``,
      `- **Evaluated Image:** \`T${inputStr} = ${outputStr}\``,
      `- **Rank / Nullity:** ${solution.rank} / ${solution.nullity}`,
      `- **Injective / Surjective:** ${solution.isInjective ? 'Yes' : 'No'} / ${solution.isSurjective ? 'Yes' : 'No'}`,
      solution.determinantLatex !== null ? `- **Determinant:** \`${solution.determinantLatex}\`` : null,
    ]
      .filter(Boolean)
      .join('\n');

    return { latex, markdown };
  }

  const latex = `T${solution.inputVectorLatex} = ${solution.outputVectorLatex} \\quad (\\text{Nonlinear})`;
  const markdown = [
    `### ${solution.linearityVerdict}`,
    `- **Reason:** ${solution.nonLinearCounterexample?.explanation ?? problem.nonLinearReasons.join('; ')}`,
    `- **Evaluated Image:** \`T${inputStr} = ${outputStr}\``,
  ].join('\n');

  return { latex, markdown };
}

export function formatLinearityStepExport(
  problem: ParsedProblem,
  solution: TransformationSolution
): ExportSnippet {
  const latex = solution.linearityStepsLatex.join(' \\\\ ');
  const markdown = [
    `### 01. Linearity Verification — ${solution.isLinear ? 'Linear' : 'Nonlinear'}`,
    solution.isLinear
      ? 'Satisfies additivity $T(\\mathbf{u}+\\mathbf{v}) = T(\\mathbf{u})+T(\\mathbf{v})$ and homogeneity $T(c\\mathbf{u}) = cT(\\mathbf{u})$.'
      : `Counterexample (${solution.nonLinearCounterexample?.kind}): ${solution.nonLinearCounterexample?.explanation}`,
    '',
    ...solution.linearityStepsLatex.map((t) => `$$${t}$$`),
    ...(problem.nonLinearReasons.length > 0 ? problem.nonLinearReasons.map((r) => `- ${r}`) : []),
  ].join('\n');
  return { latex, markdown };
}

export function formatMatrixStepExport(solution: TransformationSolution): ExportSnippet {
  const latex = [
    ...solution.basisImagesLatex,
    `[T] = ${solution.matrixLatex}`,
  ].join(' \\\\ ');
  const markdown = [
    '### 02. Standard Matrix Representation',
    ...solution.basisImagesLatex.map((t) => `- $$${t}$$`),
    `$$[T] = ${solution.matrixLatex}$$`,
  ].join('\n');
  return { latex, markdown };
}

export function formatImageStepExport(solution: TransformationSolution): ExportSnippet {
  const latex = solution.imageCalcLatex.join(' \\\\ ');
  const markdown = [
    '### 03. Computing the Image T(v)',
    ...solution.imageCalcLatex.map((t) => `$$${t}$$`),
  ].join('\n');
  return { latex, markdown };
}

export function formatRrefStepExport(solution: TransformationSolution): ExportSnippet {
  const latex = solution.rrefSteps
    .map((s) => `${s.operationLatex} \\implies ${s.matrixLatex}`)
    .join(' \\\\ ');
  const markdown = [
    '### 04. Row Reduction to RREF',
    ...solution.rrefSteps.map(
      (s, i) => `${i}. **${s.description}** ($${s.operationLatex}$)\n$$${s.matrixLatex}$$`
    ),
  ].join('\n');
  return { latex, markdown };
}

export function formatKernelRangeStepExport(solution: TransformationSolution): ExportSnippet {
  const latex = [
    solution.kernelParametricLatex,
    solution.kernelBasisLatex,
    solution.rangeBasisLatex,
    `\\operatorname{rank}(T) + \\operatorname{nullity}(T) = ${solution.rank} + ${solution.nullity} = ${solution.domainDim}`,
  ].join(' \\\\ ');
  const markdown = [
    '### 05. Kernel, Range & Rank-Nullity',
    `- **Nullity:** ${solution.nullity} — ${solution.injectiveReason}`,
    `$$${solution.kernelParametricLatex}$$`,
    `$$${solution.kernelBasisLatex}$$`,
    `- **Rank:** ${solution.rank} — ${solution.surjectiveReason}`,
    `$$${solution.rangeBasisLatex}$$`,
  ].join('\n');
  return { latex, markdown };
}

export function formatEigenInverseStepExport(solution: TransformationSolution): ExportSnippet {
  const latexParts = [
    ...solution.determinantStepsLatex,
    ...(solution.inverseFormulaLatex ? [solution.inverseFormulaLatex] : []),
    ...(solution.characteristicPolyLatex ? [solution.characteristicPolyLatex] : []),
  ];
  const latex = latexParts.join(' \\\\ ');
  const markdown = [
    '### 06. Determinant, Inverse & Spectral Analysis',
    ...solution.determinantStepsLatex.map((t) => `$$${t}$$`),
    `- **Geometric Meaning:** ${solution.geometricMeaning}`,
    solution.inverseFormulaLatex ? `$$${solution.inverseFormulaLatex}$$` : '- **Inverse:** Does not exist (singular).',
    solution.characteristicPolyLatex ? `$$${solution.characteristicPolyLatex}$$` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return { latex, markdown };
}

export function formatGeneralFormulaExport(
  problem: ParsedProblem,
  solution: TransformationSolution,
  componentRuleTex: string,
  latexComps: string[]
): ExportSnippet {
  const varsCol = `\\begin{bmatrix} ${problem.varNames.join(' \\\\ ')} \\end{bmatrix}`;
  const exprCol = `\\begin{bmatrix} ${latexComps.join(' \\\\ ')} \\end{bmatrix}`;
  const matrixRuleTex = solution.isLinear
    ? `T${varsCol} = ${solution.matrixLatex}${varsCol} = ${exprCol}`
    : '';
  const latex = [componentRuleTex, matrixRuleTex].filter(Boolean).join(' \\\\ ');
  const markdown = [
    '### General Formula',
    `$$${componentRuleTex}$$`,
    matrixRuleTex ? `$$${matrixRuleTex}$$` : '',
    ...latexComps.map((expr, i) => `- $y_${i + 1} = ${expr}$`),
  ]
    .filter(Boolean)
    .join('\n');
  return { latex, markdown };
}
