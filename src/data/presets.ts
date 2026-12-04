export interface PresetProblem {
  id: string;
  title: string;
  category: '2D Geometry' | 'Kernel & Projection' | '3D & Cross-Space' | 'Non-Linear Counterexample';
  expression: string;
  summary: string;
}

export const PRESET_PROBLEMS: PresetProblem[] = [
  {
    id: 'shear-rotation-mix',
    title: 'Linear Map in R²',
    category: '2D Geometry',
    expression: 'T(x, y) = (2x - y, x + y); v = (2, 1)',
    summary: 'Invertible 2×2 map with positive determinant, scaling area by 3.',
  },
  {
    id: 'rotation-45',
    title: '45° Rotation',
    category: '2D Geometry',
    expression: 'rotate 45 deg; v = (2, 0)',
    summary: 'Orthogonal rotation with det = 1 and complex conjugate eigenvalues.',
  },
  {
    id: 'reflection-yx',
    title: 'Reflection Across y = x',
    category: '2D Geometry',
    expression: 'T(x, y) = (y, x); v = (3, 1)',
    summary: 'Orientation-reversing reflection (det = -1) with eigenvalues 1 and -1.',
  },
  {
    id: 'projection-1d',
    title: 'Singular Projection (Non-Trivial Kernel)',
    category: 'Kernel & Projection',
    expression: 'T(x, y) = (x + 2y, 2x + 4y); v = (1, 1)',
    summary: 'Rank-1 transformation collapsing R² onto a 1D line; nullity = 1.',
  },
  {
    id: 'horizontal-shear',
    title: 'Horizontal Shear',
    category: '2D Geometry',
    expression: 'T(x, y) = (x + 1.5y, y); v = (1, 2)',
    summary: 'Area-preserving shear (det = 1) with a repeated eigenvalue λ = 1.',
  },
  {
    id: 'r2-to-r3',
    title: 'Plane Embedding (R² → R³)',
    category: '3D & Cross-Space',
    expression: 'T(x, y) = (x + y, x - y, 2x); v = (1, 2)',
    summary: 'Injective map embedding 2D space as a tilted plane inside R³.',
  },
  {
    id: 'r3-to-r3-kernel',
    title: '3D Map with 1D Kernel',
    category: '3D & Cross-Space',
    expression: 'T(x, y, z) = (x + y, y + z, x - z); v = (2, -1, 1)',
    summary: 'Singular 3×3 transformation demonstrating Rank-Nullity (2 + 1 = 3).',
  },
  {
    id: 'r3-to-r2',
    title: '3D to 2D Projection (R³ → R²)',
    category: '3D & Cross-Space',
    expression: 'T(x, y, z) = (x - z, y + 2z); v = (2, 1, -1)',
    summary: 'Surjective projection from 3D space onto the 2D plane.',
  },
  {
    id: 'nonlinear-affine',
    title: 'Affine Shift (Not Linear)',
    category: 'Non-Linear Counterexample',
    expression: 'T(x, y) = (x + 1, 2y); v = (1, 1)',
    summary: 'Translation breaks T(0) = 0, proving affine maps are not linear.',
  },
  {
    id: 'nonlinear-warp',
    title: 'Quadratic Warp (Not Linear)',
    category: 'Non-Linear Counterexample',
    expression: 'T(x, y) = (x^2 - y, x + y); v = (1.5, 1)',
    summary: 'Degree-2 term curves straight grid lines and violates additivity.',
  },
];
