import { fromNumber } from './fraction';

export type SolutionFocus =
  | 'all'
  | 'image'
  | 'matrix'
  | 'linearity'
  | 'kernel_range'
  | 'eigen_inverse';

export interface ParsedProblem {
  ok: boolean;
  error?: string;
  rawInput: string;
  sourceKind: 'formula' | 'matrix' | 'geometric';
  domainDim: number; // n
  codomainDim: number; // m
  varNames: string[]; // e.g. ['x', 'y'] or ['x', 'y', 'z']
  componentExprs: string[]; // e.g. ['2x - y', 'x + 3y']
  inputVector: number[]; // length n
  hasExplicitVector: boolean;
  focus: SolutionFocus;
  isLinear: boolean;
  matrix: number[][] | null; // m x n if linear
  evaluator: (v: number[]) => number[];
  nonLinearReasons: string[];
  geometricDescription?: string;
}

type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'abs' };

type ExprNode =
  | { kind: 'num'; value: number }
  | { kind: 'var'; index: number; name: string }
  | { kind: 'unary'; op: '-'; child: ExprNode }
  | { kind: 'bin'; op: '+' | '-' | '*' | '/' | '^'; left: ExprNode; right: ExprNode }
  | { kind: 'call'; fn: string; arg: ExprNode };

function tokenizeExpr(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = expr.trim();
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < s.length && /[0-9.]/.test(s[i])) {
        numStr += s[i++];
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) {
        throw new Error(`Invalid number "${numStr}"`);
      }
      tokens.push({ type: 'num', value: val });
      continue;
    }
    if (/[a-zA-Z_θλ]/.test(ch)) {
      let ident = '';
      while (i < s.length && /[a-zA-Z0-9_θλ]/.test(s[i])) {
        ident += s[i++];
      }
      tokens.push({ type: 'ident', value: ident });
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === '[') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')' || ch === ']') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === '|') {
      tokens.push({ type: 'abs' });
      i++;
      continue;
    }
    if (ch === '°') {
      // treat ° as *(pi/180)
      tokens.push({ type: 'op', value: '*' });
      tokens.push({ type: 'num', value: Math.PI / 180 });
      i++;
      continue;
    }
    throw new Error(`Unexpected character "${ch}" in expression "${expr}"`);
  }

  // Insert implicit multiplication tokens
  const withMul: Token[] = [];
  const fnNames = new Set(['sin', 'cos', 'tan', 'sqrt', 'abs', 'exp', 'ln', 'log']);
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k];
    const prev = withMul[withMul.length - 1];
    if (prev) {
      const prevIsVal =
        prev.type === 'num' ||
        prev.type === 'rparen' ||
        (prev.type === 'ident' && !fnNames.has(prev.value.toLowerCase()));
      const curStartsVal =
        cur.type === 'num' || cur.type === 'ident' || cur.type === 'lparen';
      if (prevIsVal && curStartsVal) {
        withMul.push({ type: 'op', value: '*' });
      }
    }
    withMul.push(cur);
  }
  return withMul;
}

function parseExpression(expr: string, varNames: string[]): ExprNode {
  const rawTokens = tokenizeExpr(expr);
  // Convert |...| pairs to abs(...)
  const tokens: Token[] = [];
  let absOpen = false;
  for (const t of rawTokens) {
    if (t.type === 'abs') {
      if (!absOpen) {
        tokens.push({ type: 'ident', value: 'abs' });
        tokens.push({ type: 'lparen' });
        absOpen = true;
      } else {
        tokens.push({ type: 'rparen' });
        absOpen = false;
      }
    } else {
      tokens.push(t);
    }
  }
  if (absOpen) throw new Error('Unclosed absolute value bars |...|');

  // Re-run implicit multiplication pass after |...| normalization
  const fnNames = new Set(['sin', 'cos', 'tan', 'sqrt', 'abs', 'exp', 'ln', 'log']);
  const finalTokens: Token[] = [];
  for (const cur of tokens) {
    const prev = finalTokens[finalTokens.length - 1];
    if (prev) {
      const prevIsVal =
        prev.type === 'num' ||
        prev.type === 'rparen' ||
        (prev.type === 'ident' && !fnNames.has(prev.value.toLowerCase()));
      const curStartsVal =
        cur.type === 'num' || cur.type === 'ident' || cur.type === 'lparen';
      if (prevIsVal && curStartsVal && !(prev.type === 'ident' && prev.value.toLowerCase() === 'abs' && cur.type === 'lparen')) {
        finalTokens.push({ type: 'op', value: '*' });
      }
    }
    finalTokens.push(cur);
  }

  let pos = 0;
  const peek = () => finalTokens[pos];
  const consume = () => finalTokens[pos++];

  function parseAddSub(): ExprNode {
    let node = parseMulDiv();
    while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value.match(/^[+-]$/)) {
      const op = (consume() as { type: 'op'; value: '+' | '-' }).value;
      const right = parseMulDiv();
      node = { kind: 'bin', op, left: node, right };
    }
    return node;
  }

  function parseMulDiv(): ExprNode {
    let node = parseUnary();
    while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value.match(/^[*/]$/)) {
      const op = (consume() as { type: 'op'; value: '*' | '/' }).value;
      const right = parseUnary();
      node = { kind: 'bin', op, left: node, right };
    }
    return node;
  }

  function parseUnary(): ExprNode {
    const t = peek();
    if (t?.type === 'op' && t.value === '-') {
      consume();
      return { kind: 'unary', op: '-', child: parseUnary() };
    }
    if (t?.type === 'op' && t.value === '+') {
      consume();
      return parseUnary();
    }
    return parsePow();
  }

  function parsePow(): ExprNode {
    let node = parsePrimary();
    if (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value === '^') {
      consume();
      const right = parseUnary();
      node = { kind: 'bin', op: '^', left: node, right };
    }
    return node;
  }

  function parsePrimary(): ExprNode {
    const t = peek();
    if (!t) throw new Error('Unexpected end of expression');
    if (t.type === 'num') {
      consume();
      return { kind: 'num', value: t.value };
    }
    if (t.type === 'lparen') {
      consume();
      const inner = parseAddSub();
      if (peek()?.type !== 'rparen') throw new Error('Missing closing parenthesis');
      consume();
      return inner;
    }
    if (t.type === 'ident') {
      consume();
      const lower = t.value.toLowerCase();
      if (lower === 'pi') return { kind: 'num', value: Math.PI };
      if (lower === 'e') return { kind: 'num', value: Math.E };
      if (lower === 'deg') return { kind: 'num', value: Math.PI / 180 };
      if (fnNames.has(lower)) {
        if (peek()?.type !== 'lparen') {
          throw new Error(`Expected "(" after function ${t.value}`);
        }
        consume();
        const arg = parseAddSub();
        if (peek()?.type !== 'rparen') throw new Error(`Missing ")" after ${t.value}(...)`);
        consume();
        return { kind: 'call', fn: lower, arg };
      }
      // Check variable names (case-sensitive first, then insensitive)
      let varIdx = varNames.indexOf(t.value);
      if (varIdx === -1) {
        varIdx = varNames.findIndex((vn) => vn.toLowerCase() === lower);
      }
      if (varIdx !== -1) {
        return { kind: 'var', index: varIdx, name: varNames[varIdx] };
      }
      // Support implicit splitting like "xy" -> x * y if all chars are single-letter varNames
      if (t.value.length > 1 && t.value.split('').every((ch) => varNames.includes(ch))) {
        let product: ExprNode = {
          kind: 'var',
          index: varNames.indexOf(t.value[0]),
          name: t.value[0],
        };
        for (let idx = 1; idx < t.value.length; idx++) {
          const ch = t.value[idx];
          product = {
            kind: 'bin',
            op: '*',
            left: product,
            right: { kind: 'var', index: varNames.indexOf(ch), name: ch },
          };
        }
        return product;
      }
      throw new Error(`Unknown variable or symbol "${t.value}". Declared variables: (${varNames.join(', ')})`);
    }
    throw new Error('Invalid syntax in expression');
  }

  const ast = parseAddSub();
  if (pos < finalTokens.length) {
    throw new Error(`Unexpected token near "${expr}"`);
  }
  return ast;
}

function evalAst(node: ExprNode, vars: number[]): number {
  switch (node.kind) {
    case 'num':
      return node.value;
    case 'var':
      return vars[node.index] ?? 0;
    case 'unary':
      return -evalAst(node.child, vars);
    case 'bin': {
      const l = evalAst(node.left, vars);
      const r = evalAst(node.right, vars);
      if (node.op === '+') return l + r;
      if (node.op === '-') return l - r;
      if (node.op === '*') return l * r;
      if (node.op === '/') return r === 0 ? NaN : l / r;
      return Math.pow(l, r);
    }
    case 'call': {
      const a = evalAst(node.arg, vars);
      switch (node.fn) {
        case 'sin':
          return Math.sin(a);
        case 'cos':
          return Math.cos(a);
        case 'tan':
          return Math.tan(a);
        case 'sqrt':
          return Math.sqrt(a);
        case 'abs':
          return Math.abs(a);
        case 'exp':
          return Math.exp(a);
        case 'ln':
        case 'log':
          return Math.log(a);
        default:
          return NaN;
      }
    }
  }
}

// Check symbolically if an AST node depends on variables and whether it is strictly affine/linear
interface AffineCheck {
  isAffine: boolean;
  constant: number;
  coeffs: number[];
  reason?: string;
}

function analyzeAffine(node: ExprNode, n: number): AffineCheck {
  const zeroCoeffs = () => new Array(n).fill(0);

  switch (node.kind) {
    case 'num':
      return { isAffine: true, constant: node.value, coeffs: zeroCoeffs() };
    case 'var': {
      const c = zeroCoeffs();
      c[node.index] = 1;
      return { isAffine: true, constant: 0, coeffs: c };
    }
    case 'unary': {
      const ch = analyzeAffine(node.child, n);
      if (!ch.isAffine) return ch;
      return {
        isAffine: true,
        constant: -ch.constant,
        coeffs: ch.coeffs.map((x) => -x),
      };
    }
    case 'bin': {
      const l = analyzeAffine(node.left, n);
      const r = analyzeAffine(node.right, n);
      if (!l.isAffine) return l;
      if (!r.isAffine) return r;

      const lHasVar = l.coeffs.some((c) => Math.abs(c) > 1e-12);
      const rHasVar = r.coeffs.some((c) => Math.abs(c) > 1e-12);

      if (node.op === '+') {
        return {
          isAffine: true,
          constant: l.constant + r.constant,
          coeffs: l.coeffs.map((c, i) => c + r.coeffs[i]),
        };
      }
      if (node.op === '-') {
        return {
          isAffine: true,
          constant: l.constant - r.constant,
          coeffs: l.coeffs.map((c, i) => c - r.coeffs[i]),
        };
      }
      if (node.op === '*') {
        if (!lHasVar) {
          return {
            isAffine: true,
            constant: l.constant * r.constant,
            coeffs: r.coeffs.map((c) => l.constant * c),
          };
        }
        if (!rHasVar) {
          return {
            isAffine: true,
            constant: l.constant * r.constant,
            coeffs: l.coeffs.map((c) => r.constant * c),
          };
        }
        return {
          isAffine: false,
          constant: 0,
          coeffs: zeroCoeffs(),
          reason: 'Contains a product of variables (degree ≥ 2), violating additivity/homogeneity.',
        };
      }
      if (node.op === '/') {
        if (!rHasVar && Math.abs(r.constant) > 1e-12) {
          return {
            isAffine: true,
            constant: l.constant / r.constant,
            coeffs: l.coeffs.map((c) => c / r.constant),
          };
        }
        return {
          isAffine: false,
          constant: 0,
          coeffs: zeroCoeffs(),
          reason: 'Divides by an expression containing a variable.',
        };
      }
      if (node.op === '^') {
        if (!lHasVar && !rHasVar) {
          return {
            isAffine: true,
            constant: Math.pow(l.constant, r.constant),
            coeffs: zeroCoeffs(),
          };
        }
        if (!rHasVar && Math.abs(r.constant - 1) < 1e-12) {
          return l;
        }
        return {
          isAffine: false,
          constant: 0,
          coeffs: zeroCoeffs(),
          reason: 'Contains a nonlinear power or exponent of a variable.',
        };
      }
      return { isAffine: false, constant: 0, coeffs: zeroCoeffs(), reason: 'Nonlinear operation.' };
    }
    case 'call': {
      const arg = analyzeAffine(node.arg, n);
      if (!arg.isAffine) return arg;
      const argHasVar = arg.coeffs.some((c) => Math.abs(c) > 1e-12);
      if (!argHasVar) {
        return {
          isAffine: true,
          constant: evalAst(node, []),
          coeffs: zeroCoeffs(),
        };
      }
      return {
        isAffine: false,
        constant: 0,
        coeffs: zeroCoeffs(),
        reason: `Applies nonlinear function ${node.fn}(...) to a variable.`,
      };
    }
  }
}

function splitTopLevelCommas(str: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of str) {
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function detectFocus(raw: string): SolutionFocus {
  const lower = raw.toLowerCase();
  if (/\b(kernel|null\s*space|nullspace|nullity)\b/.test(lower)) return 'kernel_range';
  if (/\b(range|image\s*space|column\s*space|rank)\b/.test(lower)) return 'kernel_range';
  if (/\b(eigen|characteristic|diagonaliz|inverse|invertible)\b/.test(lower)) return 'eigen_inverse';
  if (/\b(is\s+linear|check\s+linearity|linear\?|prove\s+linear)\b/.test(lower)) return 'linearity';
  if (/\b(standard\s+matrix|matrix\s+representation)\b/.test(lower)) return 'matrix';
  if (/\b(evaluate|find\s+t\(|at\s+v|image\s+of)\b/.test(lower)) return 'image';
  return 'all';
}

function extractVectorFromText(raw: string, expectedLen?: number): number[] | null {
  // Look for patterns like v = (1, 2), at (1, -3), image of (2, 1), vector [2, 1], * [1, 2]
  const vecPatterns = [
    /(?:image\s+of\s+(?:v\s*=)?|v|u|x|vec|vector|at|evaluate\s+at)\s*=?\s*[\[(]([^)\]]+)[\])]/i,
    /\*\s*[\[(]([^)\]]+)[\])]/,
  ];
  for (const pat of vecPatterns) {
    const m = raw.match(pat);
    if (m) {
      const parts = splitTopLevelCommas(m[1]);
      if (!expectedLen || parts.length === expectedLen) {
        try {
          const nums = parts.map((p) => {
            const ast = parseExpression(p, []);
            return evalAst(ast, []);
          });
          if (nums.every(Number.isFinite)) return nums;
        } catch {
          // ignore
        }
      }
    }
  }
  return null;
}

function defaultVector(n: number): number[] {
  if (n === 1) return [2];
  if (n === 2) return [2, 1];
  if (n === 3) return [2, 1, -1];
  return Array.from({ length: n }, (_, i) => (i === 0 ? 1 : i === 1 ? 2 : 0));
}

function formatLinearTerm(coeff: number, varName: string, isFirst: boolean): string {
  const f = fromNumber(coeff);
  const absVal = Math.abs(f.val);
  if (absVal < 1e-10) return '';
  const sign = f.val < 0 ? (isFirst ? '-' : ' - ') : isFirst ? '' : ' + ';
  if (Math.abs(absVal - 1) < 1e-10) {
    return `${sign}${varName}`;
  }
  const numText = f.isExact ? (f.d === 1 ? `${Math.abs(f.n)}` : `(${Math.abs(f.n)}/${f.d})`) : `${Number(absVal.toFixed(3))}`;
  return `${sign}${numText}${varName}`;
}

export function matrixToComponentExprs(matrix: number[][], varNames: string[]): string[] {
  return matrix.map((row) => {
    let expr = '';
    row.forEach((val, j) => {
      const term = formatLinearTerm(val, varNames[j], expr === '');
      expr += term;
    });
    return expr || '0';
  });
}

function preprocessMathInput(raw: string): string {
  return raw
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/·/g, '*')
    .replace(/ℝ\s*²/g, 'R^2')
    .replace(/ℝ\s*³/g, 'R^3')
    .replace(/ℝ/g, 'R')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/→|↦/g, '->')
    .replace(/π/g, 'pi');
}

function tryParseGeometricCommand(raw: string, displayRaw: string): ParsedProblem | null {
  const lower = raw.toLowerCase();
  const focus = detectFocus(raw);

  // Rotation: "rotate 45 deg", "Rotate R^2 counter-clockwise by 90 deg", "rotation clockwise by pi/4"
  if (/rotat(?:e|ion)/.test(lower)) {
    const isClockwise =
      /\bclockwise\b|\bcw\b/.test(lower) && !/counter[\s-]*clockwise|\bccw\b/.test(lower);
    const rotCleaned = lower.replace(/\br\s*\^\s*\d+\b/g, ' ');
    const rotMatch = rotCleaned.match(
      /rotat(?:e|ion)(?:\s+(?:in|on|the|plane|counter[\s-]*clockwise|clockwise|ccw|cw|by|of))*\s*([+-]?\s*(?:\d+(?:\.\d+)?(?:\s*\*\s*pi(?:\s*\/\s*\d+)?)?|pi(?:\s*\/\s*\d+)?))\s*(deg(?:rees?)?|rad(?:ians?)?|°)?/
    );
    if (rotMatch) {
      const angleExpr = rotMatch[1].replace(/\s+/g, '');
      const unit = rotMatch[2] || (angleExpr.includes('pi') ? 'rad' : 'deg');
      let theta = 0;
      try {
        theta = evalAst(parseExpression(angleExpr, []), []);
      } catch {
        return null;
      }
      if (isClockwise) {
        theta = -theta;
      }
      if (unit.startsWith('deg') || unit === '°') {
        theta = (theta * Math.PI) / 180;
      }
      const c = Math.cos(theta);
      const s = Math.sin(theta);
      const matrix = [
        [Math.abs(c) < 1e-12 ? 0 : c, Math.abs(s) < 1e-12 ? 0 : -s],
        [Math.abs(s) < 1e-12 ? 0 : s, Math.abs(c) < 1e-12 ? 0 : c],
      ];
      const vec = extractVectorFromText(raw, 2);
      const varNames = ['x', 'y'];
      const degVal = Math.abs((theta * 180) / Math.PI);
      const degText = Number.isInteger(Number(degVal.toFixed(4)))
        ? String(Math.round(degVal))
        : degVal.toFixed(1);
      return {
        ok: true,
        rawInput: displayRaw,
        sourceKind: 'geometric',
        domainDim: 2,
        codomainDim: 2,
        varNames,
        componentExprs: matrixToComponentExprs(matrix, varNames),
        inputVector: vec ?? [2, 1],
        hasExplicitVector: Boolean(vec),
        focus,
        isLinear: true,
        matrix,
        evaluator: (v) => [
          matrix[0][0] * v[0] + matrix[0][1] * v[1],
          matrix[1][0] * v[0] + matrix[1][1] * v[1],
        ],
        nonLinearReasons: [],
        geometricDescription: `${theta < 0 ? 'Clockwise' : 'Counterclockwise'} rotation in R² by ${degText}°`,
      };
    }
  }

  // Reflection: "reflect across x-axis", "reflect over y=x", "reflection across y=-x", "reflect across y=2x"
  if (/reflect/.test(lower)) {
    let matrix: number[][] | null = null;
    let desc = '';
    if (/x\s*-?\s*axis|y\s*=\s*0/.test(lower)) {
      matrix = [[1, 0], [0, -1]];
      desc = 'Reflection across the x-axis (y = 0)';
    } else if (/y\s*-?\s*axis|x\s*=\s*0/.test(lower)) {
      matrix = [[-1, 0], [0, 1]];
      desc = 'Reflection across the y-axis (x = 0)';
    } else if (/y\s*=\s*-\s*x/.test(lower)) {
      matrix = [[0, -1], [-1, 0]];
      desc = 'Reflection across the line y = -x';
    } else if (/y\s*=\s*x/.test(lower)) {
      matrix = [[0, 1], [1, 0]];
      desc = 'Reflection across the line y = x';
    } else {
      const slopeMatch = lower.match(/y\s*=\s*([+-]?\d+(?:\.\d+)?)\s*\*?\s*x/);
      if (slopeMatch) {
        const m = Number(slopeMatch[1]);
        const denom = 1 + m * m;
        matrix = [
          [(1 - m * m) / denom, (2 * m) / denom],
          [(2 * m) / denom, (m * m - 1) / denom],
        ];
        desc = `Reflection across the line y = ${m}x`;
      }
    }
    if (matrix) {
      const vec = extractVectorFromText(raw, 2);
      const varNames = ['x', 'y'];
      return {
        ok: true,
        rawInput: displayRaw,
        sourceKind: 'geometric',
        domainDim: 2,
        codomainDim: 2,
        varNames,
        componentExprs: matrixToComponentExprs(matrix, varNames),
        inputVector: vec ?? [2, 1],
        hasExplicitVector: Boolean(vec),
        focus,
        isLinear: true,
        matrix,
        evaluator: (v) => [matrix![0][0] * v[0] + matrix![0][1] * v[1], matrix![1][0] * v[0] + matrix![1][1] * v[1]],
        nonLinearReasons: [],
        geometricDescription: desc,
      };
    }
  }

  // Projection onto vector u = (a, b) or onto x-axis / y-axis
  if (/project/.test(lower)) {
    let matrix: number[][] | null = null;
    let desc = '';
    if (/x\s*-?\s*axis/.test(lower)) {
      matrix = [[1, 0], [0, 0]];
      desc = 'Orthogonal projection onto the x-axis';
    } else if (/y\s*-?\s*axis/.test(lower)) {
      matrix = [[0, 0], [0, 1]];
      desc = 'Orthogonal projection onto the y-axis';
    } else {
      const ontoMatch = lower.match(/onto\s*[\[(]([^)\]]+)[\])]/);
      if (ontoMatch) {
        const parts = splitTopLevelCommas(ontoMatch[1]).map(Number);
        if (parts.length === 2 && parts.every(Number.isFinite)) {
          const [ux, uy] = parts;
          const normSq = ux * ux + uy * uy;
          if (normSq > 1e-12) {
            matrix = [
              [(ux * ux) / normSq, (ux * uy) / normSq],
              [(ux * uy) / normSq, (uy * uy) / normSq],
            ];
            desc = `Orthogonal projection onto span{(${ux}, ${uy})}`;
          }
        }
      }
    }
    if (matrix) {
      const vec = extractVectorFromText(raw, 2);
      const varNames = ['x', 'y'];
      return {
        ok: true,
        rawInput: displayRaw,
        sourceKind: 'geometric',
        domainDim: 2,
        codomainDim: 2,
        varNames,
        componentExprs: matrixToComponentExprs(matrix, varNames),
        inputVector: vec ?? [2, 1],
        hasExplicitVector: Boolean(vec),
        focus,
        isLinear: true,
        matrix,
        evaluator: (v) => [matrix![0][0] * v[0] + matrix![0][1] * v[1], matrix![1][0] * v[0] + matrix![1][1] * v[1]],
        nonLinearReasons: [],
        geometricDescription: desc,
      };
    }
  }

  // Shear: "shear x by 1.5", "horizontal shear 2", "vertical shear -1"
  const shearMatch = lower.match(/(horizontal|vertical|x|y)?\s*shear\s*(?:x|y)?\s*(?:by|k\s*=)?\s*([+-]?\d+(?:\.\d+)?(?:\/\d+)?)/);
  if (shearMatch) {
    const dir = shearMatch[1] || (lower.includes('y') || lower.includes('vertical') ? 'y' : 'x');
    const k = evalAst(parseExpression(shearMatch[2], []), []);
    const isHoriz = dir === 'x' || dir === 'horizontal';
    const matrix = isHoriz ? [[1, k], [0, 1]] : [[1, 0], [k, 1]];
    const vec = extractVectorFromText(raw, 2);
    const varNames = ['x', 'y'];
    return {
      ok: true,
      rawInput: displayRaw,
      sourceKind: 'geometric',
      domainDim: 2,
      codomainDim: 2,
      varNames,
      componentExprs: matrixToComponentExprs(matrix, varNames),
      inputVector: vec ?? [2, 1],
      hasExplicitVector: Boolean(vec),
      focus,
      isLinear: true,
      matrix,
      evaluator: (v) => [matrix[0][0] * v[0] + matrix[0][1] * v[1], matrix[1][0] * v[0] + matrix[1][1] * v[1]],
      nonLinearReasons: [],
      geometricDescription: `${isHoriz ? 'Horizontal' : 'Vertical'} shear with factor k = ${k}`,
    };
  }

  // Scaling: "scale by (2, 0.5)" or "scale by 3"
  const scaleMatch = lower.match(/(?:scale|dilat(?:e|ion))\s*(?:by)?\s*(?:[\[(]([^)\]]+)[\])]|([+-]?\d+(?:\.\d+)?))/);
  if (scaleMatch) {
    let sx = 1;
    let sy = 1;
    if (scaleMatch[1]) {
      const nums = splitTopLevelCommas(scaleMatch[1]).map(Number);
      if (nums.length >= 2 && nums.every(Number.isFinite)) {
        sx = nums[0];
        sy = nums[1];
      }
    } else if (scaleMatch[2]) {
      sx = sy = Number(scaleMatch[2]);
    }
    const matrix = [[sx, 0], [0, sy]];
    const vec = extractVectorFromText(raw, 2);
    const varNames = ['x', 'y'];
    return {
      ok: true,
      rawInput: displayRaw,
      sourceKind: 'geometric',
      domainDim: 2,
      codomainDim: 2,
      varNames,
      componentExprs: matrixToComponentExprs(matrix, varNames),
      inputVector: vec ?? [2, 1],
      hasExplicitVector: Boolean(vec),
      focus,
      isLinear: true,
      matrix,
      evaluator: (v) => [sx * v[0], sy * v[1]],
      nonLinearReasons: [],
      geometricDescription: `Anisotropic scaling by (${sx}, ${sy})`,
    };
  }

  return null;
}

function tryParseMatrixNotation(raw: string): ParsedProblem | null {
  const focus = detectFocus(raw);
  // Nested brackets: [[a, b], [c, d]]
  const nestedMatch = raw.match(/\[\s*(\[[^\]]+\](?:\s*,\s*\[[^\]]+\])*)\s*\]/);
  let rows: number[][] | null = null;

  if (nestedMatch) {
    const inner = nestedMatch[1];
    const rowStrings = inner.match(/\[([^\]]+)\]/g);
    if (rowStrings && rowStrings.length >= 1) {
      try {
        rows = rowStrings.map((rs) => {
          const content = rs.slice(1, -1);
          return splitTopLevelCommas(content).map((item) => evalAst(parseExpression(item, []), []));
        });
      } catch {
        rows = null;
      }
    }
  } else {
    // Semicolon separated matrix: [2 -1; 1 3] or [2, -1; 1, 3]
    const semiMatch = raw.match(/\[([^\[\]]+;[^\[\]]+)\]/);
    if (semiMatch) {
      try {
        rows = semiMatch[1].split(';').map((rowStr) => {
          const items = rowStr.includes(',')
            ? splitTopLevelCommas(rowStr)
            : rowStr.trim().split(/\s+/);
          return items.map((item) => evalAst(parseExpression(item, []), []));
        });
      } catch {
        rows = null;
      }
    }
  }

  if (!rows || rows.length === 0) return null;
  const n = rows[0].length;
  const m = rows.length;
  if (n === 0 || rows.some((r) => r.length !== n) || rows.some((r) => r.some((x) => !Number.isFinite(x)))) {
    return null;
  }

  const varNames = n <= 3 ? ['x', 'y', 'z'].slice(0, n) : Array.from({ length: n }, (_, i) => `x${i + 1}`);
  const afterMatrix = raw.slice((nestedMatch?.index ?? 0) + (nestedMatch?.[0].length ?? 0));
  const vec = extractVectorFromText(afterMatrix || raw, n);

  return {
    ok: true,
    rawInput: raw,
    sourceKind: 'matrix',
    domainDim: n,
    codomainDim: m,
    varNames,
    componentExprs: matrixToComponentExprs(rows, varNames),
    inputVector: vec ?? defaultVector(n),
    hasExplicitVector: Boolean(vec),
    focus,
    isLinear: true,
    matrix: rows,
    evaluator: (v) => rows!.map((row) => row.reduce((acc, aij, j) => acc + aij * (v[j] ?? 0), 0)),
    nonLinearReasons: [],
  };
}

function invertSquareMatrix(mat: number[][]): number[][] | null {
  const n = mat.length;
  const aug = mat.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[piv][col])) piv = r;
    }
    if (Math.abs(aug[piv][col]) < 1e-10) return null;
    [aug[col], aug[piv]] = [aug[piv], aug[col]];
    const div = aug[col][col];
    for (let c = 0; c < 2 * n; c++) aug[col][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let c = 0; c < 2 * n; c++) aug[r][c] -= factor * aug[col][c];
    }
  }
  return aug.map((row) => row.slice(n));
}

function tryParsePointImages(raw: string): ParsedProblem | null {
  const focus = detectFocus(raw);
  const pairRegex = /(?:[A-Za-z]\s*)?[\[(]([^)\]]+)[\])]\s*(?:=|->|↦)\s*[\[(]([^)\]]+)[\])]/g;
  const matches: Array<{ u: number[]; w: number[]; endIndex: number }> = [];
  let m: RegExpExecArray | null;

  while ((m = pairRegex.exec(raw)) !== null) {
    const uParts = splitTopLevelCommas(m[1]);
    const wParts = splitTopLevelCommas(m[2]);
    // Skip symbolic variable rules like T(x, y) = (...)
    if (uParts.some((p) => /[a-zA-Z]/.test(p) && !/\b(?:pi|e|deg|sin|cos|tan|sqrt|abs)\b/i.test(p))) {
      return null;
    }
    try {
      const u = uParts.map((p) => evalAst(parseExpression(p, []), []));
      const w = wParts.map((p) => evalAst(parseExpression(p, []), []));
      if (u.every(Number.isFinite) && w.every(Number.isFinite)) {
        matches.push({ u, w, endIndex: m.index + m[0].length });
      }
    } catch {
      return null;
    }
  }

  if (matches.length === 0) return null;
  const n = matches[0].u.length;
  const codim = matches[0].w.length;
  if (n < 1 || n > 4 || codim < 1 || codim > 4) return null;
  if (matches.some((item) => item.u.length !== n || item.w.length !== codim)) return null;
  if (matches.length !== n) {
    return {
      ok: false,
      error: `Provide ${n} linearly independent basis/input images to uniquely determine a transformation from R^${n} to R^${codim} (received ${matches.length}).`,
      rawInput: raw,
      sourceKind: 'matrix',
      domainDim: n,
      codomainDim: codim,
      varNames: n <= 3 ? ['x', 'y', 'z'].slice(0, n) : Array.from({ length: n }, (_, i) => `x${i + 1}`),
      componentExprs: [],
      inputVector: defaultVector(n),
      hasExplicitVector: false,
      focus,
      isLinear: false,
      matrix: null,
      evaluator: (v) => v,
      nonLinearReasons: [],
    };
  }

  // Build U (n x n columns u_j) and W (m x n columns w_j), then A = W * U^-1
  const U = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (__, c) => matches[c].u[r]));
  const Uinv = invertSquareMatrix(U);
  if (!Uinv) {
    return {
      ok: false,
      error: 'The given input vectors are linearly dependent, so they do not form a basis to uniquely determine T.',
      rawInput: raw,
      sourceKind: 'matrix',
      domainDim: n,
      codomainDim: codim,
      varNames: n <= 3 ? ['x', 'y', 'z'].slice(0, n) : Array.from({ length: n }, (_, i) => `x${i + 1}`),
      componentExprs: [],
      inputVector: defaultVector(n),
      hasExplicitVector: false,
      focus,
      isLinear: false,
      matrix: null,
      evaluator: (v) => v,
      nonLinearReasons: [],
    };
  }

  const W = Array.from({ length: codim }, (_, r) => Array.from({ length: n }, (__, c) => matches[c].w[r]));
  const A = Array.from({ length: codim }, (_, r) =>
    Array.from({ length: n }, (__, c) =>
      Array.from({ length: n }, (___, k) => W[r][k] * Uinv[k][c]).reduce((a, b) => a + b, 0)
    )
  );

  const varNames = n <= 3 ? ['x', 'y', 'z'].slice(0, n) : Array.from({ length: n }, (_, i) => `x${i + 1}`);
  const trailing = raw.slice(matches[matches.length - 1].endIndex);
  const vec = extractVectorFromText(trailing, n);

  return {
    ok: true,
    rawInput: raw,
    sourceKind: 'matrix',
    domainDim: n,
    codomainDim: codim,
    varNames,
    componentExprs: matrixToComponentExprs(A, varNames),
    inputVector: vec ?? defaultVector(n),
    hasExplicitVector: Boolean(vec),
    focus,
    isLinear: true,
    matrix: A,
    evaluator: (v) => A.map((row) => row.reduce((acc, aij, j) => acc + aij * (v[j] ?? 0), 0)),
    nonLinearReasons: [],
    geometricDescription: `Linear map uniquely determined from ${n} basis image(s)`,
  };
}

export function parseProblemInput(rawInput: string): ParsedProblem {
  const displayRaw = rawInput.trim();
  const raw = preprocessMathInput(displayRaw);
  const focus = detectFocus(raw);

  if (!raw) {
    return {
      ok: false,
      error: 'Enter a transformation like T(x, y) = (2x - y, x + 3y) or a matrix like [[2, -1], [1, 3]].',
      rawInput: displayRaw,
      sourceKind: 'formula',
      domainDim: 2,
      codomainDim: 2,
      varNames: ['x', 'y'],
      componentExprs: ['x', 'y'],
      inputVector: [2, 1],
      hasExplicitVector: false,
      focus,
      isLinear: true,
      matrix: [[1, 0], [0, 1]],
      evaluator: (v) => v,
      nonLinearReasons: [],
    };
  }

  // 0. Check basis/point-image specification: T(1, 0) = (2, 1), T(0, 1) = (-1, 3)
  const pointImagesParsed = tryParsePointImages(raw);
  if (pointImagesParsed) return { ...pointImagesParsed, rawInput: displayRaw };

  // 1. Check T(vars) = (exprs) pattern
  const ruleMatch = raw.match(
    /(?:[A-Za-z]\s*)?\(\s*([a-zA-Z0-9_,\s]+?)\s*\)\s*(?:=|->|↦)\s*[\[(](.+)[\])](?:\s*(?:;|,|at|where|for|with|evaluate|\n|$)(.*))?/is
  );

  // Careful with nested parens on RHS: let's match LHS `T(vars) =` and then extract balanced `(...)` or `[...]`
  const lhsMatch = raw.match(/([A-Za-z]?)\s*\(\s*([a-zA-Z0-9_,\s]+?)\s*\)\s*(?:=|->|↦)\s*([\[(])/);
  if (lhsMatch && lhsMatch.index !== undefined) {
    const varNames = lhsMatch[2]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (varNames.length === 0 || varNames.length > 4) {
      return {
        ok: false,
        error: 'Supported domain dimensions are 1 to 4 variables (e.g. T(x, y) or T(x, y, z)).',
        rawInput,
        sourceKind: 'formula',
        domainDim: 2,
        codomainDim: 2,
        varNames: ['x', 'y'],
        componentExprs: ['x', 'y'],
        inputVector: [2, 1],
        hasExplicitVector: false,
        focus,
        isLinear: false,
        matrix: null,
        evaluator: (v) => v,
        nonLinearReasons: [],
      };
    }

    const openChar = lhsMatch[3];
    const closeChar = openChar === '(' ? ')' : ']';
    const rhsStart = lhsMatch.index + lhsMatch[0].length;
    let depth = 1;
    let rhsEnd = -1;
    for (let i = rhsStart; i < raw.length; i++) {
      if (raw[i] === openChar || (openChar === '(' && raw[i] === '[')) depth++;
      else if (raw[i] === closeChar || (closeChar === ')' && raw[i] === ']')) depth--;
      if (depth === 0) {
        rhsEnd = i;
        break;
      }
    }

    if (rhsEnd === -1) {
      return {
        ok: false,
        error: `Missing closing "${closeChar}" in transformation output tuple.`,
        rawInput,
        sourceKind: 'formula',
        domainDim: varNames.length,
        codomainDim: 2,
        varNames,
        componentExprs: [],
        inputVector: defaultVector(varNames.length),
        hasExplicitVector: false,
        focus,
        isLinear: false,
        matrix: null,
        evaluator: (v) => v,
        nonLinearReasons: [],
      };
    }

    const rhsContent = raw.slice(rhsStart, rhsEnd);
    const componentExprs = splitTopLevelCommas(rhsContent);
    if (componentExprs.length === 0 || componentExprs.length > 4) {
      return {
        ok: false,
        error: 'Supported codomain dimensions are 1 to 4 components.',
        rawInput,
        sourceKind: 'formula',
        domainDim: varNames.length,
        codomainDim: 2,
        varNames,
        componentExprs: [],
        inputVector: defaultVector(varNames.length),
        hasExplicitVector: false,
        focus,
        isLinear: false,
        matrix: null,
        evaluator: (v) => v,
        nonLinearReasons: [],
      };
    }

    try {
      const asts = componentExprs.map((expr) => parseExpression(expr, varNames));
      const analyses = asts.map((ast) => analyzeAffine(ast, varNames.length));
      const nonLinearReasons: string[] = [];

      analyses.forEach((an, idx) => {
        if (!an.isAffine) {
          nonLinearReasons.push(`Component ${idx + 1} (${componentExprs[idx]}): ${an.reason}`);
        } else if (Math.abs(an.constant) > 1e-10) {
          nonLinearReasons.push(
            `Component ${idx + 1} (${componentExprs[idx]}) has non-zero constant term ${fromNumber(an.constant).isExact ? fromNumber(an.constant).n + (fromNumber(an.constant).d !== 1 ? '/' + fromNumber(an.constant).d : '') : an.constant.toFixed(3)}, so T(0) ≠ 0.`
          );
        }
      });

      const isLinear = nonLinearReasons.length === 0;
      const matrix = isLinear ? analyses.map((an) => an.coeffs) : null;

      // Extract optional evaluation vector from trailing text OR secondary T(num, num)
      const trailing = raw.slice(rhsEnd + 1);
      let vec = extractVectorFromText(trailing, varNames.length);
      if (!vec) {
        // Also check if user wrote e.g. "T(3, -1)" after the definition
        const evalCallMatch = trailing.match(/[A-Za-z]\s*\(\s*([^)]+)\s*\)/);
        if (evalCallMatch) {
          const parts = splitTopLevelCommas(evalCallMatch[1]);
          if (parts.length === varNames.length) {
            try {
              vec = parts.map((p) => evalAst(parseExpression(p, []), []));
            } catch {
              vec = null;
            }
          }
        }
      }

      return {
        ok: true,
        rawInput,
        sourceKind: 'formula',
        domainDim: varNames.length,
        codomainDim: componentExprs.length,
        varNames,
        componentExprs,
        inputVector: vec ?? defaultVector(varNames.length),
        hasExplicitVector: Boolean(vec),
        focus,
        isLinear,
        matrix,
        evaluator: (v) => asts.map((ast) => evalAst(ast, v)),
        nonLinearReasons,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to parse transformation formula.',
        rawInput,
        sourceKind: 'formula',
        domainDim: varNames.length,
        codomainDim: 2,
        varNames,
        componentExprs,
        inputVector: defaultVector(varNames.length),
        hasExplicitVector: false,
        focus,
        isLinear: false,
        matrix: null,
        evaluator: (v) => v,
        nonLinearReasons: [],
      };
    }
  }

  // 2. Check matrix syntax [[...], [...]]
  const matParsed = tryParseMatrixNotation(raw);
  if (matParsed) return { ...matParsed, rawInput: displayRaw };

  // 3. Check geometric command ("rotate 45 deg", "reflect across y = x", etc.)
  const geoParsed = tryParseGeometricCommand(raw, displayRaw);
  if (geoParsed) return geoParsed;

  // 4. Check ruleMatch fallback if user wrote bare tuple without T(x,y) e.g. "(2x - y, x + 3y)"
  if (!ruleMatch) {
    const bareMatch = raw.match(/^\s*[\[(](.+)[\])]\s*$/);
    if (bareMatch) {
      const comps = splitTopLevelCommas(bareMatch[1]);
      if (comps.length >= 1 && comps.length <= 4 && /[xyz]/.test(bareMatch[1])) {
        const usedVars: string[] = [];
        if (/\bx\b|(?:\d|\b)x/.test(bareMatch[1])) usedVars.push('x');
        if (/\by\b|(?:\d|\b)y/.test(bareMatch[1])) usedVars.push('y');
        if (/\bz\b|(?:\d|\b)z/.test(bareMatch[1])) usedVars.push('z');
        if (usedVars.length >= 1) {
          const inferred = `T(${usedVars.join(', ')}) = (${bareMatch[1]})`;
          return parseProblemInput(inferred);
        }
      }
    }
  }

  return {
    ok: false,
    error:
      'Could not recognize transformation format. Try "T(x, y) = (2x - y, x + 3y)", "[[2, -1], [1, 3]]", or "rotate 45 deg".',
    rawInput,
    sourceKind: 'formula',
    domainDim: 2,
    codomainDim: 2,
    varNames: ['x', 'y'],
    componentExprs: ['x', 'y'],
    inputVector: [2, 1],
    hasExplicitVector: false,
    focus,
    isLinear: false,
    matrix: null,
    evaluator: (v) => v,
    nonLinearReasons: [],
  };
}
