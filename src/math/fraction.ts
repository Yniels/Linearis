export interface Frac {
  n: number;
  d: number;
  isExact: boolean;
  val: number;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x === 0 ? 1 : x;
}

export function makeFrac(n: number, d: number = 1): Frac {
  if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) {
    return { n: 0, d: 1, isExact: false, val: 0 };
  }
  if (Number.isInteger(n) && Number.isInteger(d)) {
    if (n === 0) return { n: 0, d: 1, isExact: true, val: 0 };
    const sign = d < 0 ? -1 : 1;
    const g = gcd(n, d);
    const num = (sign * n) / g;
    const den = Math.abs(d) / g;
    return { n: num, d: den, isExact: true, val: num / den };
  }
  const val = n / d;
  return fromNumber(val);
}

export function fromNumber(x: number): Frac {
  if (Math.abs(x) < 1e-11) {
    return { n: 0, d: 1, isExact: true, val: 0 };
  }
  if (Number.isInteger(x)) {
    return { n: x, d: 1, isExact: true, val: x };
  }
  // Check if x is a clean decimal (up to 6 decimal places) or simple rational
  const str = x.toString();
  if (!str.includes('e') && str.includes('.')) {
    const decimals = str.split('.')[1].length;
    if (decimals <= 4) {
      const den = Math.pow(10, decimals);
      const num = Math.round(x * den);
      return makeFrac(num, den);
    }
  }
  // Try continued fraction approximation for simple rationals (denominator <= 1000)
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
  let b = ax;
  for (let i = 0; i < 12; i++) {
    const a = Math.floor(b);
    const h = a * h1 + h2;
    const k = a * k1 + k2;
    if (k > 1000) break;
    h2 = h1; h1 = h;
    k2 = k1; k1 = k;
    if (Math.abs(ax - h / k) < 1e-10) {
      return makeFrac(sign * h, k);
    }
    const rem = b - a;
    if (rem < 1e-12) break;
    b = 1 / rem;
  }
  return { n: x, d: 1, isExact: false, val: x };
}

export function addF(a: Frac, b: Frac): Frac {
  if (a.isExact && b.isExact) {
    return makeFrac(a.n * b.d + b.n * a.d, a.d * b.d);
  }
  return fromNumber(a.val + b.val);
}

export function subF(a: Frac, b: Frac): Frac {
  if (a.isExact && b.isExact) {
    return makeFrac(a.n * b.d - b.n * a.d, a.d * b.d);
  }
  return fromNumber(a.val - b.val);
}

export function mulF(a: Frac, b: Frac): Frac {
  if (a.isExact && b.isExact) {
    return makeFrac(a.n * b.n, a.d * b.d);
  }
  return fromNumber(a.val * b.val);
}

export function divF(a: Frac, b: Frac): Frac {
  if (Math.abs(b.val) < 1e-11) {
    throw new Error('Division by zero');
  }
  if (a.isExact && b.isExact) {
    return makeFrac(a.n * b.d, a.d * b.n);
  }
  return fromNumber(a.val / b.val);
}

export function negF(a: Frac): Frac {
  if (a.isExact) {
    return { n: -a.n, d: a.d, isExact: true, val: -a.val };
  }
  return { n: -a.val, d: 1, isExact: false, val: -a.val };
}

export function isZeroF(a: Frac): boolean {
  return Math.abs(a.val) < 1e-10;
}

export function isOneF(a: Frac): boolean {
  return Math.abs(a.val - 1) < 1e-10;
}

export function isNegOneF(a: Frac): boolean {
  return Math.abs(a.val + 1) < 1e-10;
}

export function fracToLatex(f: Frac): string {
  if (isZeroF(f)) return '0';
  if (f.isExact) {
    if (f.d === 1) return `${f.n}`;
    if (f.n < 0) return `-\\frac{${Math.abs(f.n)}}{${f.d}}`;
    return `\\frac{${f.n}}{${f.d}}`;
  }
  // Clean common square roots for nicer display (e.g. sqrt(2)/2, sqrt(3)/2)
  const commonRoots: Array<[number, string]> = [
    [Math.SQRT2 / 2, '\\frac{\\sqrt{2}}{2}'],
    [-Math.SQRT2 / 2, '-\\frac{\\sqrt{2}}{2}'],
    [Math.sqrt(3) / 2, '\\frac{\\sqrt{3}}{2}'],
    [-Math.sqrt(3) / 2, '-\\frac{\\sqrt{3}}{2}'],
    [Math.SQRT2, '\\sqrt{2}'],
    [-Math.SQRT2, '-\\sqrt{2}'],
    [Math.sqrt(3), '\\sqrt{3}'],
    [-Math.sqrt(3), '-\\sqrt{3}'],
    [1 / Math.sqrt(3), '\\frac{1}{\\sqrt{3}}'],
    [-1 / Math.sqrt(3), '-\\frac{1}{\\sqrt{3}}'],
  ];
  for (const [target, tex] of commonRoots) {
    if (Math.abs(f.val - target) < 1e-6) return tex;
  }
  const rounded = Number(f.val.toFixed(4));
  return `${rounded}`;
}

export function fracToPlain(f: Frac): string {
  if (isZeroF(f)) return '0';
  if (f.isExact) {
    return f.d === 1 ? `${f.n}` : `${f.n}/${f.d}`;
  }
  return `${Number(f.val.toFixed(3))}`;
}

export function parseScalarInput(raw: string): number | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  // Support expressions like 1/2, -3/4, sqrt(2)/2, pi/4, cos(45 deg), sin(pi/6)
  try {
    const val = evaluateConstantExpr(s);
    return Number.isFinite(val) ? val : null;
  } catch {
    return null;
  }
}

export function evaluateConstantExpr(input: string): number {
  let s = input
    .replace(/\s+/g, '')
    .replace(/(\d)(pi|sqrt|sin|cos|tan)/g, '$1*$2')
    .replace(/\)(pi|sqrt|sin|cos|tan|\d)/g, ')*$1')
    .replace(/deg\b/g, '*(Math.PI/180)')
    .replace(/°/g, '*(Math.PI/180)')
    .replace(/\bpi\b/g, 'Math.PI')
    .replace(/\be\b/g, 'Math.E')
    .replace(/\bsqrt\(/g, 'Math.sqrt(')
    .replace(/\bsin\(/g, 'Math.sin(')
    .replace(/\bcos\(/g, 'Math.cos(')
    .replace(/\btan\(/g, 'Math.tan(')
    .replace(/\babs\(/g, 'Math.abs(')
    .replace(/\^/g, '**');

  // Strict allowlist check before Function evaluation
  const stripped = s
    .replace(/Math\.(PI|E|sqrt|sin|cos|tan|abs)/g, '')
    .replace(/[0-9.+\-*/()]/g, '');
  if (stripped.length > 0) {
    throw new Error(`Unsupported token in scalar: ${stripped}`);
  }
  // eslint-disable-next-line no-new-func
  const res = Function(`"use strict"; return (${s});`)();
  if (typeof res !== 'number' || !Number.isFinite(res)) {
    throw new Error('Invalid scalar expression');
  }
  return res;
}
