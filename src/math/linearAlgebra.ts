import {
  Frac,
  addF,
  divF,
  fracToLatex,
  fracToPlain,
  fromNumber,
  isOneF,
  isZeroF,
  makeFrac,
  mulF,
  negF,
  subF,
} from './fraction';
import { ParsedProblem } from './problemParser';

export interface RrefStep {
  operationLatex: string;
  description: string;
  matrixLatex: string;
}

export interface EigenPair {
  eigenvalue: number;
  eigenvalueLatex: string;
  isComplex: boolean;
  imagPart?: number;
  eigenvectors: number[][];
  eigenvectorLatex: string[];
}

export interface TransformationSolution {
  isLinear: boolean;
  domainDim: number;
  codomainDim: number;
  varNames: string[];
  inputVector: number[];
  outputVector: number[];
  outputVectorLatex: string;
  inputVectorLatex: string;

  // Linearity proof or disproof
  linearityVerdict: string;
  linearityStepsLatex: string[];
  nonLinearCounterexample?: {
    kind: 'zero' | 'additivity' | 'homogeneity';
    explanation: string;
    latexProof: string[];
  };

  // Matrix & algebraic properties (when linear)
  matrix: number[][] | null;
  fracMatrix: Frac[][] | null;
  matrixLatex: string;
  basisImagesLatex: string[];
  imageCalcLatex: string[];

  rrefMatrix: Frac[][] | null;
  rrefLatex: string;
  rrefSteps: RrefStep[];
  pivotCols: number[];
  freeCols: number[];
  rank: number;
  nullity: number;

  kernelBasis: number[][];
  kernelBasisLatex: string;
  kernelParametricLatex: string;
  rangeBasis: number[][];
  rangeBasisLatex: string;

  isInjective: boolean;
  isSurjective: boolean;
  isInvertible: boolean;
  injectiveReason: string;
  surjectiveReason: string;

  determinant: number | null;
  determinantLatex: string | null;
  determinantStepsLatex: string[];
  geometricMeaning: string;

  inverseMatrix: number[][] | null;
  inverseMatrixLatex: string | null;
  inverseFormulaLatex: string | null;
  inverseStepsLatex: string[];

  characteristicPolyLatex: string | null;
  eigenPairs: EigenPair[];
  trace: number | null;
  traceLatex: string | null;
}

export function vectorToLatex(v: number[] | Frac[]): string {
  const fracs = v.map((x) => (typeof x === 'number' ? fromNumber(x) : x));
  return `\\begin{bmatrix} ${fracs.map(fracToLatex).join(' \\\\ ')} \\end{bmatrix}`;
}

export function matrixToLatex(m: (number | Frac)[][]): string {
  const rows = m.map((row) =>
    row.map((x) => (typeof x === 'number' ? fracToLatex(fromNumber(x)) : fracToLatex(x))).join(' & ')
  );
  return `\\begin{bmatrix} ${rows.join(' \\\\ ')} \\end{bmatrix}`;
}

function augmentedMatrixToLatex(left: Frac[][], right: Frac[][]): string {
  const m = left.length;
  const nL = left[0].length;
  const nR = right[0].length;
  const colSpec = 'c'.repeat(nL) + '|' + 'c'.repeat(nR);
  const rows = Array.from({ length: m }, (_, i) => {
    const l = left[i].map(fracToLatex).join(' & ');
    const r = right[i].map(fracToLatex).join(' & ');
    return `${l} & ${r}`;
  });
  return `\\left[\\begin{array}{${colSpec}} ${rows.join(' \\\\ ')} \\end{array}\\right]`;
}

function computeRrefWithSteps(fracMat: Frac[][]): {
  rref: Frac[][];
  steps: RrefStep[];
  pivotCols: number[];
} {
  const m = fracMat.length;
  const n = fracMat[0].length;
  const A: Frac[][] = fracMat.map((r) => r.map((c) => ({ ...c })));
  const steps: RrefStep[] = [
    {
      operationLatex: '[T]',
      description: 'Start with the standard matrix.',
      matrixLatex: matrixToLatex(A),
    },
  ];

  const pivotCols: number[] = [];
  let row = 0;

  for (let col = 0; col < n && row < m; col++) {
    // Find best pivot (prefer 1 or -1 if exact, otherwise largest magnitude)
    let pivotRow = -1;
    let bestScore = -1;
    for (let r = row; r < m; r++) {
      if (!isZeroF(A[r][col])) {
        const mag = Math.abs(A[r][col].val);
        const score = isOneF(A[r][col]) || Math.abs(A[r][col].val + 1) < 1e-10 ? 1e6 : mag;
        if (score > bestScore) {
          bestScore = score;
          pivotRow = r;
        }
      }
    }
    if (pivotRow === -1) continue;

    if (pivotRow !== row) {
      const tmp = A[row];
      A[row] = A[pivotRow];
      A[pivotRow] = tmp;
      steps.push({
        operationLatex: `R_${row + 1} \\leftrightarrow R_${pivotRow + 1}`,
        description: `Swap row ${row + 1} and row ${pivotRow + 1} to bring a non-zero pivot into position.`,
        matrixLatex: matrixToLatex(A),
      });
    }

    const pivotVal = A[row][col];
    if (!isOneF(pivotVal)) {
      const inv = divF(makeFrac(1, 1), pivotVal);
      for (let c = col; c < n; c++) {
        A[row][c] = mulF(A[row][c], inv);
      }
      A[row][col] = makeFrac(1, 1);
      steps.push({
        operationLatex: `R_${row + 1} \\leftarrow ${fracToLatex(inv)} R_${row + 1}`,
        description: `Scale row ${row + 1} by ${fracToPlain(inv)} to normalize the leading pivot to 1.`,
        matrixLatex: matrixToLatex(A),
      });
    }

    // Eliminate above and below
    for (let r = 0; r < m; r++) {
      if (r === row || isZeroF(A[r][col])) continue;
      const factor = A[r][col];
      for (let c = col; c < n; c++) {
        A[r][c] = subF(A[r][c], mulF(factor, A[row][c]));
      }
      A[r][col] = makeFrac(0, 1);
      const signStr = factor.val > 0 ? '-' : '+';
      const absFactorLatex = fracToLatex(factor.val < 0 ? negF(factor) : factor);
      const coeffPrefix = Math.abs(Math.abs(factor.val) - 1) < 1e-10 ? '' : absFactorLatex;
      steps.push({
        operationLatex: `R_${r + 1} \\leftarrow R_${r + 1} ${signStr} ${coeffPrefix} R_${row + 1}`,
        description: `Eliminate entry in row ${r + 1}, column ${col + 1}.`,
        matrixLatex: matrixToLatex(A),
      });
    }

    pivotCols.push(col);
    row++;
  }

  return { rref: A, steps, pivotCols };
}

function computeNullspaceBasis(rref: Frac[][], pivotCols: number[], n: number): Frac[][] {
  const pivotSet = new Set(pivotCols);
  const freeCols: number[] = [];
  for (let c = 0; c < n; c++) {
    if (!pivotSet.has(c)) freeCols.push(c);
  }
  if (freeCols.length === 0) return [];

  const basis: Frac[][] = [];
  for (const fc of freeCols) {
    const vec: Frac[] = Array.from({ length: n }, () => makeFrac(0, 1));
    vec[fc] = makeFrac(1, 1);
    pivotCols.forEach((pc, pivotRowIdx) => {
      vec[pc] = negF(rref[pivotRowIdx][fc]);
    });
    basis.push(vec);
  }
  return basis;
}

function computeDeterminant(mat: Frac[][]): { det: Frac; steps: string[] } {
  const n = mat.length;
  if (n === 1) {
    return {
      det: mat[0][0],
      steps: [`\\det(A) = ${fracToLatex(mat[0][0])}`],
    };
  }
  if (n === 2) {
    const a = mat[0][0], b = mat[0][1], c = mat[1][0], d = mat[1][1];
    const ad = mulF(a, d);
    const bc = mulF(b, c);
    const det = subF(ad, bc);
    return {
      det,
      steps: [
        `\\det(A) = ad - bc = (${fracToLatex(a)})(${fracToLatex(d)}) - (${fracToLatex(b)})(${fracToLatex(c)})`,
        `\\det(A) = ${fracToLatex(ad)} - (${fracToLatex(bc)}) = ${fracToLatex(det)}`,
      ],
    };
  }
  if (n === 3) {
    const [r0, r1, r2] = mat;
    const m0 = subF(mulF(r1[1], r2[2]), mulF(r1[2], r2[1]));
    const m1 = subF(mulF(r1[0], r2[2]), mulF(r1[2], r2[0]));
    const m2 = subF(mulF(r1[0], r2[1]), mulF(r1[1], r2[0]));
    const t0 = mulF(r0[0], m0);
    const t1 = mulF(r0[1], m1);
    const t2 = mulF(r0[2], m2);
    const det = addF(subF(t0, t1), t2);
    return {
      det,
      steps: [
        `\\text{Cofactor expansion along Row 1:}`,
        `\\det(A) = (${fracToLatex(r0[0])})\\begin{vmatrix}${fracToLatex(r1[1])} & ${fracToLatex(r1[2])} \\\\ ${fracToLatex(r2[1])} & ${fracToLatex(r2[2])}\\end{vmatrix} - (${fracToLatex(r0[1])})\\begin{vmatrix}${fracToLatex(r1[0])} & ${fracToLatex(r1[2])} \\\\ ${fracToLatex(r2[0])} & ${fracToLatex(r2[2])}\\end{vmatrix} + (${fracToLatex(r0[2])})\\begin{vmatrix}${fracToLatex(r1[0])} & ${fracToLatex(r1[1])} \\\\ ${fracToLatex(r2[0])} & ${fracToLatex(r2[1])}\\end{vmatrix}`,
        `\\det(A) = ${fracToLatex(t0)} - (${fracToLatex(t1)}) + (${fracToLatex(t2)}) = ${fracToLatex(det)}`,
      ],
    };
  }
  // 4x4 via Gaussian elimination
  const A = mat.map((r) => r.map((c) => ({ ...c })));
  let det = makeFrac(1, 1);
  let swaps = 0;
  for (let col = 0; col < n; col++) {
    let pivot = -1;
    for (let r = col; r < n; r++) {
      if (!isZeroF(A[r][col])) {
        pivot = r;
        break;
      }
    }
    if (pivot === -1) {
      return { det: makeFrac(0, 1), steps: ['\\text{Row reduction yields a zero pivot, so } \\det(A) = 0.'] };
    }
    if (pivot !== col) {
      const tmp = A[col];
      A[col] = A[pivot];
      A[pivot] = tmp;
      swaps++;
    }
    det = mulF(det, A[col][col]);
    for (let r = col + 1; r < n; r++) {
      if (isZeroF(A[r][col])) continue;
      const factor = divF(A[r][col], A[col][col]);
      for (let c = col; c < n; c++) {
        A[r][c] = subF(A[r][c], mulF(factor, A[col][c]));
      }
    }
  }
  if (swaps % 2 === 1) det = negF(det);
  return {
    det,
    steps: [
      `\\text{Upper-triangular reduction with } ${swaps} \\text{ row swap(s) gives } \\det(A) = ${fracToLatex(det)}.`,
    ],
  };
}

function computeInverse(mat: Frac[][], det: Frac): { inv: Frac[][]; steps: string[] } {
  const n = mat.length;
  if (n === 2) {
    const a = mat[0][0], b = mat[0][1], c = mat[1][0], d = mat[1][1];
    const adj = [
      [d, negF(b)],
      [negF(c), a],
    ];
    const invDet = divF(makeFrac(1, 1), det);
    const inv = adj.map((r) => r.map((x) => mulF(invDet, x)));
    return {
      inv,
      steps: [
        `A^{-1} = \\frac{1}{\\det(A)} \\begin{bmatrix} d & -b \\\\ -c & a \\end{bmatrix} = ${fracToLatex(invDet)} ${matrixToLatex(adj)}`,
        `A^{-1} = ${matrixToLatex(inv)}`,
      ],
    };
  }

  // Gauss-Jordan [A | I] -> [I | A^-1]
  const left = mat.map((r) => r.map((c) => ({ ...c })));
  const right: Frac[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (__, j) => makeFrac(i === j ? 1 : 0, 1))
  );
  const steps: string[] = [
    `\\text{Augment } [A \\mid I]: \\quad ${augmentedMatrixToLatex(left, right)}`,
  ];

  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col; r < n; r++) {
      if (Math.abs(left[r][col].val) > Math.abs(left[pivot][col].val)) {
        pivot = r;
      }
    }
    if (pivot !== col) {
      [left[col], left[pivot]] = [left[pivot], left[col]];
      [right[col], right[pivot]] = [right[pivot], right[col]];
    }
    const piv = left[col][col];
    if (!isOneF(piv)) {
      const invPiv = divF(makeFrac(1, 1), piv);
      for (let c = 0; c < n; c++) {
        left[col][c] = mulF(left[col][c], invPiv);
        right[col][c] = mulF(right[col][c], invPiv);
      }
    }
    for (let r = 0; r < n; r++) {
      if (r === col || isZeroF(left[r][col])) continue;
      const factor = left[r][col];
      for (let c = 0; c < n; c++) {
        left[r][c] = subF(left[r][c], mulF(factor, left[col][c]));
        right[r][c] = subF(right[r][c], mulF(factor, right[col][c]));
      }
    }
  }
  steps.push(`\\text{Row-reducing } [A \\mid I] \\to [I \\mid A^{-1}]: \\quad ${augmentedMatrixToLatex(left, right)}`);
  return { inv: right, steps };
}

function solve2x2Eigen(mat: number[][]): { polyLatex: string; pairs: EigenPair[] } {
  const a = mat[0][0], b = mat[0][1], c = mat[1][0], d = mat[1][1];
  const tr = a + d;
  const det = a * d - b * c;
  const trF = fromNumber(tr);
  const detF = fromNumber(det);

  const trTerm = isZeroF(trF)
    ? ''
    : trF.val > 0
      ? ` - ${isOneF(trF) ? '' : fracToLatex(trF)}\\lambda`
      : ` + ${isOneF(negF(trF)) ? '' : fracToLatex(negF(trF))}\\lambda`;
  const detTerm = isZeroF(detF)
    ? ''
    : detF.val > 0
      ? ` + ${fracToLatex(detF)}`
      : ` - ${fracToLatex(negF(detF))}`;
  const polyLatex = `p(\\lambda) = \\lambda^2${trTerm}${detTerm} = 0`;

  const disc = tr * tr - 4 * det;
  if (disc < -1e-9) {
    const real = tr / 2;
    const imag = Math.sqrt(-disc) / 2;
    const realTex = fracToLatex(fromNumber(real));
    const imagTex = fracToLatex(fromNumber(imag));
    return {
      polyLatex,
      pairs: [
        {
          eigenvalue: real,
          eigenvalueLatex: `${isZeroF(fromNumber(real)) ? '' : realTex + ' '}+ ${imagTex}i`,
          isComplex: true,
          imagPart: imag,
          eigenvectors: [],
          eigenvectorLatex: ['\\text{Complex rotation-scaling (no real invariant lines)}'],
        },
        {
          eigenvalue: real,
          eigenvalueLatex: `${isZeroF(fromNumber(real)) ? '' : realTex + ' '}- ${imagTex}i`,
          isComplex: true,
          imagPart: -imag,
          eigenvectors: [],
          eigenvectorLatex: [],
        },
      ],
    };
  }

  const sqrtDisc = Math.sqrt(Math.max(0, disc));
  const rawRoots =
    sqrtDisc < 1e-9 ? [tr / 2] : [(tr + sqrtDisc) / 2, (tr - sqrtDisc) / 2];

  const pairs: EigenPair[] = rawRoots.map((lam) => {
    const shifted: Frac[][] = [
      [fromNumber(a - lam), fromNumber(b)],
      [fromNumber(c), fromNumber(d - lam)],
    ];
    // Extract nullspace manually robustly for 2x2
    let vecs: number[][] = [];
    const r0Zero = Math.abs(shifted[0][0].val) < 1e-7 && Math.abs(shifted[0][1].val) < 1e-7;
    const r1Zero = Math.abs(shifted[1][0].val) < 1e-7 && Math.abs(shifted[1][1].val) < 1e-7;
    if (r0Zero && r1Zero) {
      vecs = [[1, 0], [0, 1]];
    } else {
      const row =
        Math.hypot(shifted[0][0].val, shifted[0][1].val) >=
        Math.hypot(shifted[1][0].val, shifted[1][1].val)
          ? [a - lam, b]
          : [c, d - lam];
      let vx = -row[1];
      let vy = row[0];
      // Normalize nicely if one component is clean
      const len = Math.hypot(vx, vy);
      if (len > 1e-10) {
        if (Math.abs(vx) > 1e-7 && Math.abs(vy / vx) <= 10) {
          vy = vy / vx;
          vx = 1;
        } else if (Math.abs(vy) > 1e-7) {
          vx = vx / vy;
          vy = 1;
        }
        const fx = fromNumber(vx);
        const fy = fromNumber(vy);
        if (fx.isExact && fy.isExact && fx.d <= 20 && fy.d <= 20) {
          const lcmDen = (fx.d * fy.d) / (() => {
            let p = fx.d, q = fy.d;
            while (q) { const t = q; q = p % q; p = t; }
            return p;
          })();
          vx = Math.round(vx * lcmDen);
          vy = Math.round(vy * lcmDen);
        }
      }
      vecs = [[vx, vy]];
    }

    return {
      eigenvalue: lam,
      eigenvalueLatex: fracToLatex(fromNumber(lam)),
      isComplex: false,
      eigenvectors: vecs,
      eigenvectorLatex: vecs.map((v) => vectorToLatex(v)),
    };
  });

  return { polyLatex, pairs };
}

function solve3x3RealEigen(mat: number[][]): { polyLatex: string; pairs: EigenPair[] } {
  // Characteristic polynomial det(λI - A) = λ³ - c2 λ² + c1 λ - c0
  const tr = mat[0][0] + mat[1][1] + mat[2][2];
  const m00 = mat[1][1] * mat[2][2] - mat[1][2] * mat[2][1];
  const m11 = mat[0][0] * mat[2][2] - mat[0][2] * mat[2][0];
  const m22 = mat[0][0] * mat[1][1] - mat[0][1] * mat[1][0];
  const c1 = m00 + m11 + m22;
  const det =
    mat[0][0] * m00 -
    mat[0][1] * (mat[1][0] * mat[2][2] - mat[1][2] * mat[2][0]) +
    mat[0][2] * (mat[1][0] * mat[2][1] - mat[1][1] * mat[2][0]);

  const polyLatex = `p(\\lambda) = \\lambda^3 - (${fracToLatex(fromNumber(tr))})\\lambda^2 + (${fracToLatex(fromNumber(c1))})\\lambda - (${fracToLatex(fromNumber(det))}) = 0`;

  // Depressed cubic λ = t + tr/3 => t³ + pt + q = 0
  const a2 = -tr;
  const a1 = c1;
  const a0 = -det;
  const p = a1 - (a2 * a2) / 3;
  const q = (2 * a2 * a2 * a2) / 27 - (a2 * a1) / 3 + a0;
  const disc = (q * q) / 4 + (p * p * p) / 27;

  let roots: number[] = [];
  if (disc <= 1e-10) {
    // 3 real roots
    if (Math.abs(p) < 1e-11 && Math.abs(q) < 1e-11) {
      roots = [-a2 / 3];
    } else {
      const r = 2 * Math.sqrt(Math.max(0, -p / 3));
      const cosArg = Math.max(-1, Math.min(1, (3 * q) / (2 * p) * Math.sqrt(-3 / p)));
      const phi = Math.acos(cosArg) / 3;
      roots = [
        r * Math.cos(phi) - a2 / 3,
        r * Math.cos(phi - (2 * Math.PI) / 3) - a2 / 3,
        r * Math.cos(phi - (4 * Math.PI) / 3) - a2 / 3,
      ];
    }
  } else {
    // 1 real root
    const sqrtD = Math.sqrt(disc);
    const u = Math.cbrt(-q / 2 + sqrtD);
    const v = Math.cbrt(-q / 2 - sqrtD);
    roots = [u + v - a2 / 3];
  }

  // Deduplicate close roots
  const uniqueRoots: number[] = [];
  roots.sort((x, y) => y - x);
  for (const r of roots) {
    if (!uniqueRoots.some((u) => Math.abs(u - r) < 1e-5)) {
      uniqueRoots.push(Math.abs(r) < 1e-9 ? 0 : r);
    }
  }

  const pairs: EigenPair[] = uniqueRoots.map((lam) => {
    const shifted: Frac[][] = mat.map((row, i) =>
      row.map((val, j) => fromNumber(i === j ? val - lam : val))
    );
    const { rref, pivotCols } = computeRrefWithSteps(shifted);
    const nullBasis = computeNullspaceBasis(rref, pivotCols, 3);
    const vecs = nullBasis.map((b) => b.map((f) => f.val));
    return {
      eigenvalue: lam,
      eigenvalueLatex: fracToLatex(fromNumber(lam)),
      isComplex: false,
      eigenvectors: vecs,
      eigenvectorLatex: vecs.length > 0 ? vecs.map((v) => vectorToLatex(v)) : ['\\text{Numerical tolerance boundary}'],
    };
  });

  return { polyLatex, pairs };
}

function findNonLinearCounterexample(
  problem: ParsedProblem
): NonNullable<TransformationSolution['nonLinearCounterexample']> {
  const n = problem.domainDim;
  const zero = new Array(n).fill(0);
  const tZero = problem.evaluator(zero);
  if (tZero.some((val) => Math.abs(val) > 1e-8)) {
    return {
      kind: 'zero',
      explanation: 'Every linear transformation must map the zero vector to the zero vector: T(0) = 0.',
      latexProof: [
        `T(${vectorToLatex(zero)}) = ${vectorToLatex(tZero)} \\neq ${vectorToLatex(new Array(problem.codomainDim).fill(0))}`,
      ],
    };
  }

  // Test homogeneity T(c*u) != c*T(u) and additivity T(u+v) != T(u)+T(v)
  const candidates: number[][] = [];
  for (let i = 0; i < n; i++) {
    const e = new Array(n).fill(0);
    e[i] = 1;
    candidates.push(e);
    const negE = new Array(n).fill(0);
    negE[i] = -1;
    candidates.push(negE);
  }
  candidates.push(new Array(n).fill(1));

  for (const u of candidates) {
    const tu = problem.evaluator(u);
    const twoU = u.map((x) => 2 * x);
    const tTwoU = problem.evaluator(twoU);
    const twoTu = tu.map((x) => 2 * x);
    const diff = tTwoU.some((val, i) => Math.abs(val - twoTu[i]) > 1e-6);
    if (diff) {
      return {
        kind: 'homogeneity',
        explanation: 'Homogeneity fails: scaling the input by c = 2 does not scale the output by 2.',
        latexProof: [
          `\\mathbf{u} = ${vectorToLatex(u)}, \\quad 2\\mathbf{u} = ${vectorToLatex(twoU)}`,
          `T(2\\mathbf{u}) = ${vectorToLatex(tTwoU)} \\neq 2T(\\mathbf{u}) = ${vectorToLatex(twoTu)}`,
        ],
      };
    }
  }

  for (let i = 0; i < candidates.length; i++) {
    for (let j = i; j < candidates.length; j++) {
      const u = candidates[i];
      const v = candidates[j];
      const uPlusV = u.map((x, idx) => x + v[idx]);
      const tSum = problem.evaluator(uPlusV);
      const sumT = problem.evaluator(u).map((x, idx) => x + problem.evaluator(v)[idx]);
      if (tSum.some((val, idx) => Math.abs(val - sumT[idx]) > 1e-6)) {
        return {
          kind: 'additivity',
          explanation: 'Additivity fails: T(u + v) is not equal to T(u) + T(v).',
          latexProof: [
            `\\mathbf{u} = ${vectorToLatex(u)}, \\quad \\mathbf{v} = ${vectorToLatex(v)}`,
            `T(\\mathbf{u} + \\mathbf{v}) = ${vectorToLatex(tSum)} \\neq T(\\mathbf{u}) + T(\\mathbf{v}) = ${vectorToLatex(sumT)}`,
          ],
        };
      }
    }
  }

  return {
    kind: 'additivity',
    explanation: 'The algebraic rule contains nonlinear operations.',
    latexProof: problem.nonLinearReasons.map((r) => `\\text{${r}}`),
  };
}

export function solveTransformation(problem: ParsedProblem): TransformationSolution {
  const n = problem.domainDim;
  const m = problem.codomainDim;
  const v = problem.inputVector;
  const out = problem.evaluator(v);

  if (!problem.isLinear || !problem.matrix) {
    const counter = findNonLinearCounterexample(problem);
    return {
      isLinear: false,
      domainDim: n,
      codomainDim: m,
      varNames: problem.varNames,
      inputVector: v,
      outputVector: out,
      inputVectorLatex: vectorToLatex(v),
      outputVectorLatex: vectorToLatex(out),
      linearityVerdict: 'Not a Linear Transformation',
      linearityStepsLatex: counter.latexProof,
      nonLinearCounterexample: counter,
      matrix: null,
      fracMatrix: null,
      matrixLatex: '',
      basisImagesLatex: [],
      imageCalcLatex: [
        `T${vectorToLatex(v)} = ${vectorToLatex(out)}`,
      ],
      rrefMatrix: null,
      rrefLatex: '',
      rrefSteps: [],
      pivotCols: [],
      freeCols: [],
      rank: 0,
      nullity: 0,
      kernelBasis: [],
      kernelBasisLatex: '',
      kernelParametricLatex: '',
      rangeBasis: [],
      rangeBasisLatex: '',
      isInjective: false,
      isSurjective: false,
      isInvertible: false,
      injectiveReason: 'Linearity properties (kernel/rank) do not apply because T is nonlinear.',
      surjectiveReason: 'Linearity properties (range/column space) do not apply because T is nonlinear.',
      determinant: null,
      determinantLatex: null,
      determinantStepsLatex: [],
      geometricMeaning: 'Nonlinear transformations warp straight grid lines into curves or shift the origin away from (0, 0).',
      inverseMatrix: null,
      inverseMatrixLatex: null,
      inverseFormulaLatex: null,
      inverseStepsLatex: [],
      characteristicPolyLatex: null,
      eigenPairs: [],
      trace: null,
      traceLatex: null,
    };
  }

  const A = problem.matrix;
  const fracA: Frac[][] = A.map((row) => row.map(fromNumber));

  // Basis images T(e_j)
  const basisImagesLatex: string[] = [];
  for (let j = 0; j < n; j++) {
    const ej = Array.from({ length: n }, (_, idx) => (idx === j ? 1 : 0));
    const col = fracA.map((row) => row[j]);
    basisImagesLatex.push(`T(\\mathbf{e}_${j + 1}) = T${vectorToLatex(ej)} = ${vectorToLatex(col)}`);
  }

  // Image calculation as linear combination of columns
  const vFracs = v.map(fromNumber);
  const colComboTerms = vFracs.map((vj, j) => {
    const col = fracA.map((row) => row[j]);
    return `(${fracToLatex(vj)})${vectorToLatex(col)}`;
  });
  const imageCalcLatex = [
    `T(\\mathbf{v}) = [T]\\mathbf{v} = ${matrixToLatex(fracA)} ${vectorToLatex(vFracs)}`,
    `T(\\mathbf{v}) = ${colComboTerms.join(' + ')} = ${vectorToLatex(out)}`,
  ];

  // RREF
  const { rref, steps: rrefSteps, pivotCols } = computeRrefWithSteps(fracA);
  const pivotSet = new Set(pivotCols);
  const freeCols = Array.from({ length: n }, (_, c) => c).filter((c) => !pivotSet.has(c));
  const rank = pivotCols.length;
  const nullity = n - rank;

  // Kernel basis
  const kernelFracBasis = computeNullspaceBasis(rref, pivotCols, n);
  const kernelBasis = kernelFracBasis.map((vec) => vec.map((f) => f.val));
  const kernelBasisLatex =
    kernelFracBasis.length === 0
      ? '\\ker(T) = \\{\\mathbf{0}\\}'
      : `\\ker(T) = \\operatorname{span}\\left\\{ ${kernelFracBasis.map((b) => vectorToLatex(b)).join(',\\; ')} \\right\\}`;

  let kernelParametricLatex = '\\mathbf{x} = \\mathbf{0}';
  if (kernelFracBasis.length > 0) {
    const paramNames = ['s', 't', 'u', 'w'];
    const terms = kernelFracBasis.map((b, idx) => `${paramNames[idx] || `t_${idx + 1}`}${vectorToLatex(b)}`);
    kernelParametricLatex = `\\mathbf{x} = ${terms.join(' + ')}`;
  }

  // Range basis (pivot columns of original matrix A)
  const rangeFracBasis = pivotCols.map((pc) => fracA.map((row) => row[pc]));
  const rangeBasis = rangeFracBasis.map((col) => col.map((f) => f.val));
  const rangeBasisLatex =
    rangeFracBasis.length === 0
      ? '\\operatorname{Im}(T) = \\{\\mathbf{0}\\}'
      : `\\operatorname{Im}(T) = \\operatorname{span}\\left\\{ ${rangeFracBasis.map((b) => vectorToLatex(b)).join(',\\; ')} \\right\\}`;

  const isInjective = nullity === 0;
  const isSurjective = rank === m;
  const isSquare = n === m;

  const injectiveReason = isInjective
    ? `nullity(T) = 0, so ker(T) = {0} and every output comes from at most one input.`
    : `nullity(T) = ${nullity} > 0, so infinitely many inputs map to the same output (non-trivial kernel).`;

  const surjectiveReason = isSurjective
    ? `rank(T) = ${rank} = dim(R^${m}), so the columns of [T] span all of R^${m}.`
    : `rank(T) = ${rank} < ${m}, so the image is a proper ${rank}-dimensional subspace of R^${m}.`;

  // Square matrix properties: Determinant, Inverse, Trace, Eigenvalues
  let determinant: number | null = null;
  let determinantLatex: string | null = null;
  let determinantStepsLatex: string[] = [];
  let geometricMeaning = '';
  let isInvertible = false;
  let inverseMatrix: number[][] | null = null;
  let inverseMatrixLatex: string | null = null;
  let inverseFormulaLatex: string | null = null;
  let inverseStepsLatex: string[] = [];
  let characteristicPolyLatex: string | null = null;
  let eigenPairs: EigenPair[] = [];
  let trace: number | null = null;
  let traceLatex: string | null = null;

  if (isSquare) {
    const detRes = computeDeterminant(fracA);
    determinant = detRes.det.val;
    determinantLatex = fracToLatex(detRes.det);
    determinantStepsLatex = detRes.steps;
    isInvertible = !isZeroF(detRes.det);

    const trVal = A.reduce((acc, row, i) => acc + row[i], 0);
    trace = trVal;
    traceLatex = fracToLatex(fromNumber(trVal));

    if (Math.abs(determinant) < 1e-10) {
      geometricMeaning = `det(A) = 0: Space collapses onto a lower-dimensional ${rank}D subspace; ${n === 2 ? 'area' : 'volume'} shrinks to 0.`;
    } else if (determinant > 0) {
      geometricMeaning = `det(A) = ${fracToPlain(detRes.det)} > 0: Orientation is preserved and ${n === 2 ? 'area' : 'volume'} scales by a factor of ${fracToPlain(detRes.det)}.`;
    } else {
      geometricMeaning = `det(A) = ${fracToPlain(detRes.det)} < 0: Orientation is reversed (flipped) and ${n === 2 ? 'area' : 'volume'} scales by |det(A)| = ${fracToPlain(negF(detRes.det))}.`;
    }

    if (isInvertible) {
      const invRes = computeInverse(fracA, detRes.det);
      inverseMatrix = invRes.inv.map((r) => r.map((f) => f.val));
      inverseMatrixLatex = matrixToLatex(invRes.inv);
      inverseStepsLatex = invRes.steps;
      const yVars = n <= 3 ? ['y_1', 'y_2', 'y_3'].slice(0, n) : Array.from({ length: n }, (_, i) => `y_${i + 1}`);
      const invExprs = invRes.inv.map((row) => {
        let s = '';
        row.forEach((coeff, j) => {
          if (isZeroF(coeff)) return;
          const sign = coeff.val < 0 ? (s ? ' - ' : '-') : s ? ' + ' : '';
          const absC = coeff.val < 0 ? negF(coeff) : coeff;
          const mag = isOneF(absC) ? '' : fracToLatex(absC);
          s += `${sign}${mag}${yVars[j]}`;
        });
        return s || '0';
      });
      inverseFormulaLatex = `T^{-1}(${yVars.join(', ')}) = \\left(${invExprs.join(',\\; ')}\\right)`;
    }

    if (n === 2) {
      const eig = solve2x2Eigen(A);
      characteristicPolyLatex = eig.polyLatex;
      eigenPairs = eig.pairs;
    } else if (n === 3) {
      const eig = solve3x3RealEigen(A);
      characteristicPolyLatex = eig.polyLatex;
      eigenPairs = eig.pairs;
    }
  } else {
    geometricMeaning = `Maps ${n}D domain space into ${m}D codomain space via a ${rank}-dimensional image.`;
  }

  return {
    isLinear: true,
    domainDim: n,
    codomainDim: m,
    varNames: problem.varNames,
    inputVector: v,
    outputVector: out,
    inputVectorLatex: vectorToLatex(v),
    outputVectorLatex: vectorToLatex(out),
    linearityVerdict: 'Valid Linear Transformation',
    linearityStepsLatex: [
      `T(\\mathbf{0}) = ${matrixToLatex(fracA)} ${vectorToLatex(new Array(n).fill(0))} = ${vectorToLatex(new Array(m).fill(0))}`,
      `T(\\mathbf{u} + \\mathbf{v}) = A(\\mathbf{u} + \\mathbf{v}) = A\\mathbf{u} + A\\mathbf{v} = T(\\mathbf{u}) + T(\\mathbf{v})`,
      `T(c\\mathbf{u}) = A(c\\mathbf{u}) = c(A\\mathbf{u}) = cT(\\mathbf{u})`,
    ],
    matrix: A,
    fracMatrix: fracA,
    matrixLatex: matrixToLatex(fracA),
    basisImagesLatex,
    imageCalcLatex,
    rrefMatrix: rref,
    rrefLatex: matrixToLatex(rref),
    rrefSteps,
    pivotCols,
    freeCols,
    rank,
    nullity,
    kernelBasis,
    kernelBasisLatex,
    kernelParametricLatex,
    rangeBasis,
    rangeBasisLatex,
    isInjective,
    isSurjective,
    isInvertible,
    injectiveReason,
    surjectiveReason,
    determinant,
    determinantLatex,
    determinantStepsLatex,
    geometricMeaning,
    inverseMatrix,
    inverseMatrixLatex,
    inverseFormulaLatex,
    inverseStepsLatex,
    characteristicPolyLatex,
    eigenPairs,
    trace,
    traceLatex,
  };
}
