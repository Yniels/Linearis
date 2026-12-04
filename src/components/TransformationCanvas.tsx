import { Pause, Play, RotateCcw, SkipForward, ZoomIn, ZoomOut } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TransformationSolution } from '../math/linearAlgebra';
import { ParsedProblem } from '../math/problemParser';

interface TransformationCanvasProps {
  problem: ParsedProblem;
  solution: TransformationSolution;
  onUpdateInputVector: (nextVec: number[]) => void;
  fillHeight?: boolean;
}

interface Vec2 {
  x: number;
  y: number;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function drawArrow2D(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width: number,
  dashed = false
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x1, y1, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const headLen = Math.min(12, Math.max(7, len * 0.25));
  const angle = Math.atan2(dy, dx);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (dashed) ctx.setLineDash([5, 5]);

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(angle) * (headLen * 0.65), y2 - Math.sin(angle) * (headLen * 0.65));
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawLabelPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  bgColor = 'rgba(10, 14, 22, 0.92)'
) {
  ctx.save();
  ctx.font = '600 11px "JetBrains Mono", monospace';
  const metrics = ctx.measureText(text);
  const padX = 5;
  const boxW = metrics.width + padX * 2;
  const boxH = 18;
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x - boxW / 2, y - boxH / 2, boxW, boxH, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

export function TransformationCanvas({
  problem,
  solution,
  onUpdateInputVector,
  fillHeight = false,
}: TransformationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const is3D = problem.domainDim === 3 || problem.codomainDim === 3;
  const isUnsupportedDim = problem.domainDim > 3 || problem.codomainDim > 3;

  // Animation state
  const [t, setT] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const animDirRef = useRef<1 | -1>(1);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  // Layer toggles
  const [showGrid, setShowGrid] = useState(true);
  const [showUnitArea, setShowUnitArea] = useState(true);
  const [showUnitCircle, setShowUnitCircle] = useState(true);
  const [showEigen, setShowEigen] = useState(true);
  const [showSubspaces, setShowSubspaces] = useState(true);

  // View state (2D zoom/pan, 3D orbit)
  const [zoom, setZoom] = useState<number>(1);
  const [orbit, setOrbit] = useState<{ yaw: number; pitch: number }>({
    yaw: 0.65,
    pitch: 0.42,
  });

  const dragStateRef = useRef<{
    mode: 'none' | 'vector2d' | 'orbit3d';
    lastX: number;
    lastY: number;
  }>({ mode: 'none', lastX: 0, lastY: 0 });
  const [hoveringVecTip, setHoveringVecTip] = useState(false);

  // When a new problem is loaded, animate smoothly from 0 -> 1 unless reduced motion
  const problemKey = `${problem.rawInput}|${problem.domainDim}|${problem.codomainDim}|${problem.componentExprs.join(',')}`;
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setT(1);
      setIsPlaying(false);
    } else {
      setT(0);
      animDirRef.current = 1;
      setIsPlaying(true);
    }
  }, [problemKey]);

  // Animation loop
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    lastTimeRef.current = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;
      setT((prev) => {
        const next = prev + dt * 0.72 * animDirRef.current;
        if (next >= 1) {
          setIsPlaying(false);
          return 1;
        }
        if (next <= 0) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying]);

  const handlePlayToggle = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (t >= 0.99) {
        setT(0);
        animDirRef.current = 1;
      } else {
        animDirRef.current = 1;
      }
      setIsPlaying(true);
    }
  };

  // Helper: map 2D world coordinates <-> canvas pixels
  const get2DTransform = useCallback(
    (width: number, height: number) => {
      const baseScale = Math.min(width, height) / 11;
      const scale = baseScale * zoom;
      const cx = width / 2;
      const cy = height / 2;
      return {
        scale,
        cx,
        cy,
        toScreen: (wx: number, wy: number): Vec2 => ({
          x: cx + wx * scale,
          y: cy - wy * scale,
        }),
        toWorld: (sx: number, sy: number): Vec2 => ({
          x: (sx - cx) / scale,
          y: (cy - sy) / scale,
        }),
      };
    },
    [zoom]
  );

  // Project 3D world point to 2D canvas
  const project3D = useCallback(
    (p: Vec3, width: number, height: number): { x: number; y: number; depth: number } => {
      const cy = Math.cos(orbit.yaw);
      const sy = Math.sin(orbit.yaw);
      const cp = Math.cos(orbit.pitch);
      const sp = Math.sin(orbit.pitch);

      // Standard math Z-up coordinates -> camera space
      const x1 = p.x * cy - p.y * sy;
      const y1 = p.x * sy + p.y * cy;
      const z1 = p.z;

      const x2 = x1;
      const y2 = y1 * cp - z1 * sp;
      const z2 = y1 * sp + z1 * cp;

      const cameraDist = 11;
      const perspective = cameraDist / (cameraDist + y2 * 0.45);
      const scale = (Math.min(width, height) / 9.5) * zoom * perspective;

      return {
        x: width / 2 + x2 * scale,
        y: height / 2 - z2 * scale,
        depth: y2,
      };
    },
    [orbit, zoom]
  );

  // Morph helper for any 2D point
  const morph2D = useCallback(
    (x: number, y: number, progress: number): Vec2 => {
      const out = problem.evaluator([x, y]);
      return {
        x: lerp(x, out[0] ?? 0, progress),
        y: lerp(y, out[1] ?? 0, progress),
      };
    },
    [problem]
  );

  // Morph helper for 3D / cross-dimensional points
  const morph3D = useCallback(
    (p: Vec3, progress: number): Vec3 => {
      const input =
        problem.domainDim === 2
          ? [p.x, p.y]
          : problem.domainDim === 1
            ? [p.x]
            : [p.x, p.y, p.z];
      const out = problem.evaluator(input);
      const targetX = out[0] ?? 0;
      const targetY = out[1] ?? 0;
      const targetZ = problem.codomainDim >= 3 ? (out[2] ?? 0) : 0;
      return {
        x: lerp(p.x, targetX, progress),
        y: lerp(p.y, targetY, progress),
        z: lerp(p.z, targetZ, progress),
      };
    },
    [problem]
  );

  // Render Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const render = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(300, Math.floor(rect.width));
      const height = Math.max(320, Math.floor(rect.height));
      const dpr = window.devicePixelRatio || 1;

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Deep Void Navy canvas background (#080C14)
      ctx.fillStyle = '#080C14';
      ctx.fillRect(0, 0, width, height);

      if (isUnsupportedDim) {
        ctx.fillStyle = '#94A3B8';
        ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `Algebraic solver active for R^${problem.domainDim} → R^${problem.codomainDim} (spatial plot supports up to 3D).`,
          width / 2,
          height / 2
        );
        return;
      }

      if (!is3D) {
        // ==========================================
        // 2D CARTESIAN & R^1 -> R^2 / R^2 -> R^1/2 RENDERER
        // ==========================================
        const { scale, toScreen } = get2DTransform(width, height);
        const gridRange = Math.ceil(Math.max(width, height) / scale / 2) + 2;

        // 1. Original subtle reference grid
        ctx.save();
        ctx.strokeStyle = '#131A26';
        ctx.lineWidth = 1;
        for (let i = -gridRange; i <= gridRange; i++) {
          const pA = toScreen(i, -gridRange);
          const pB = toScreen(i, gridRange);
          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
          ctx.stroke();

          const qA = toScreen(-gridRange, i);
          const qB = toScreen(gridRange, i);
          ctx.beginPath();
          ctx.moveTo(qA.x, qA.y);
          ctx.lineTo(qB.x, qB.y);
          ctx.stroke();
        }

        // Reference axes
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.25;
        const xAxisA = toScreen(-gridRange, 0);
        const xAxisB = toScreen(gridRange, 0);
        ctx.beginPath();
        ctx.moveTo(xAxisA.x, xAxisA.y);
        ctx.lineTo(xAxisB.x, xAxisB.y);
        ctx.stroke();

        const yAxisA = toScreen(0, -gridRange);
        const yAxisB = toScreen(0, gridRange);
        ctx.beginPath();
        ctx.moveTo(yAxisA.x, yAxisA.y);
        ctx.lineTo(yAxisB.x, yAxisB.y);
        ctx.stroke();

        // Axis ticks
        ctx.fillStyle = '#64748B';
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        for (let i = -Math.min(8, gridRange); i <= Math.min(8, gridRange); i++) {
          if (i === 0) continue;
          const px = toScreen(i, 0);
          ctx.fillText(`${i}`, px.x, px.y + 12);
          const py = toScreen(0, i);
          ctx.fillText(`${i}`, py.x - 12, py.y + 3);
        }
        ctx.restore();

        // 2. Transformed grid lines (works for both linear AND nonlinear!)
        if (showGrid && problem.domainDim === 2) {
          ctx.save();
          const warpRange = 5;
          const samples = problem.isLinear ? 2 : 36;
          for (let i = -warpRange; i <= warpRange; i++) {
            const isAxis = i === 0;
            ctx.strokeStyle = isAxis ? 'rgba(56, 189, 248, 0.65)' : 'rgba(56, 189, 248, 0.22)';
            ctx.lineWidth = isAxis ? 1.75 : 1;

            // Vertical line x = i
            ctx.beginPath();
            for (let s = 0; s <= samples; s++) {
              const y = lerp(-warpRange, warpRange, s / samples);
              const mp = morph2D(i, y, t);
              const sp = toScreen(mp.x, mp.y);
              if (s === 0) ctx.moveTo(sp.x, sp.y);
              else ctx.lineTo(sp.x, sp.y);
            }
            ctx.stroke();

            // Horizontal line y = i
            ctx.beginPath();
            for (let s = 0; s <= samples; s++) {
              const x = lerp(-warpRange, warpRange, s / samples);
              const mp = morph2D(x, i, t);
              const sp = toScreen(mp.x, mp.y);
              if (s === 0) ctx.moveTo(sp.x, sp.y);
              else ctx.lineTo(sp.x, sp.y);
            }
            ctx.stroke();
          }
          ctx.restore();
        }

        // 3. Unit Square Determinant Region
        if (showUnitArea && problem.domainDim === 2) {
          const stepsPerEdge = problem.isLinear ? 1 : 20;
          const pts: Vec2[] = [];
          for (let s = 0; s < stepsPerEdge; s++) pts.push(morph2D(s / stepsPerEdge, 0, t));
          for (let s = 0; s < stepsPerEdge; s++) pts.push(morph2D(1, s / stepsPerEdge, t));
          for (let s = 0; s < stepsPerEdge; s++) pts.push(morph2D(1 - s / stepsPerEdge, 1, t));
          for (let s = 0; s < stepsPerEdge; s++) pts.push(morph2D(0, 1 - s / stepsPerEdge, t));

          const det = solution.determinant;
          const flipped = det !== null && det < -1e-9;
          ctx.save();
          ctx.beginPath();
          pts.forEach((p, idx) => {
            const sp = toScreen(p.x, p.y);
            if (idx === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          });
          ctx.closePath();
          ctx.fillStyle = flipped ? 'rgba(251, 146, 60, 0.18)' : 'rgba(34, 211, 238, 0.16)';
          ctx.strokeStyle = flipped ? 'rgba(251, 146, 60, 0.85)' : 'rgba(34, 211, 238, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // 3b. Unit Circle -> Image Ellipse
        if (showUnitCircle && problem.domainDim === 2) {
          const segments = 72;
          ctx.save();
          ctx.strokeStyle = 'rgba(232, 121, 249, 0.8)';
          ctx.lineWidth = 1.75;
          ctx.beginPath();
          for (let s = 0; s <= segments; s++) {
            const ang = (s / segments) * Math.PI * 2;
            const mp = morph2D(Math.cos(ang), Math.sin(ang), t);
            const sp = toScreen(mp.x, mp.y);
            if (s === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }

        // 4. Kernel & Range Subspaces (when linear in R^2 -> R^2)
        if (showSubspaces && solution.isLinear && problem.domainDim === 2) {
          // Range line if rank == 1
          if (solution.rank === 1 && solution.rangeBasis.length === 1) {
            const r = solution.rangeBasis[0];
            const norm = Math.hypot(r[0], r[1]) || 1;
            const ux = r[0] / norm;
            const uy = r[1] / norm;
            const p1 = toScreen(-ux * 10, -uy * 10);
            const p2 = toScreen(ux * 10, uy * 10);
            ctx.save();
            ctx.strokeStyle = 'rgba(5, 150, 105, 0.5)';
            ctx.lineWidth = 2;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
            ctx.restore();
            const lblPos = toScreen(ux * 3.2, uy * 3.2);
            drawLabelPill(ctx, 'Im(T)', lblPos.x, lblPos.y - 12, '#34D399');
          }

          // Kernel line if nullity == 1
          if (solution.nullity === 1 && solution.kernelBasis.length === 1) {
            const k = solution.kernelBasis[0];
            const norm = Math.hypot(k[0], k[1]) || 1;
            const ux = k[0] / norm;
            const uy = k[1] / norm;
            const p1 = toScreen(-ux * 10, -uy * 10);
            const p2 = toScreen(ux * 10, uy * 10);
            ctx.save();
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
            ctx.restore();
            const lblPos = toScreen(-ux * 2.8, -uy * 2.8);
            drawLabelPill(ctx, 'ker(T)', lblPos.x, lblPos.y + 12, '#FBBF24');
          }
        }

        // 5. Real Eigenvectors & Eigenlines (2x2 linear)
        if (showEigen && solution.isLinear && solution.eigenPairs.length > 0 && problem.domainDim === 2) {
          solution.eigenPairs.forEach((pair) => {
            if (pair.isComplex) return;
            pair.eigenvectors.forEach((ev) => {
              const len = Math.hypot(ev[0], ev[1]);
              if (len < 1e-8) return;
              const ux = ev[0] / len;
              const uy = ev[1] / len;
              const p1 = toScreen(-ux * 10, -uy * 10);
              const p2 = toScreen(ux * 10, uy * 10);

              ctx.save();
              ctx.strokeStyle = 'rgba(129, 140, 248, 0.35)';
              ctx.lineWidth = 1.5;
              ctx.setLineDash([6, 4]);
              ctx.beginPath();
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.stroke();
              ctx.restore();

              const origin = toScreen(0, 0);
              const scaled = lerp(1, pair.eigenvalue, t);
              const tip = toScreen(ux * scaled * 1.4, uy * scaled * 1.4);
              drawArrow2D(ctx, origin.x, origin.y, tip.x, tip.y, '#818CF8', 2);
              drawLabelPill(
                ctx,
                `λ=${Number(pair.eigenvalue.toFixed(2))}`,
                tip.x + 18,
                tip.y - 12,
                '#A5B4FC'
              );
            });
          });
        }

        // 6. Basis Vectors i-hat (#22D3EE) & j-hat (#C084FC)
        const originPx = toScreen(0, 0);
        const iMorph = problem.domainDim >= 1 ? morph2D(1, 0, t) : { x: 1, y: 0 };
        const iPx = toScreen(iMorph.x, iMorph.y);
        drawArrow2D(ctx, originPx.x, originPx.y, iPx.x, iPx.y, '#22D3EE', 2.6);
        drawLabelPill(
          ctx,
          `î(${iMorph.x.toFixed(1)}, ${iMorph.y.toFixed(1)})`,
          iPx.x + 14,
          iPx.y - 14,
          '#22D3EE'
        );

        if (problem.domainDim >= 2) {
          const jMorph = morph2D(0, 1, t);
          const jPx = toScreen(jMorph.x, jMorph.y);
          drawArrow2D(ctx, originPx.x, originPx.y, jPx.x, jPx.y, '#C084FC', 2.6);
          drawLabelPill(
            ctx,
            `ĵ(${jMorph.x.toFixed(1)}, ${jMorph.y.toFixed(1)})`,
            jPx.x - 14,
            jPx.y - 14,
            '#C084FC'
          );
        }

        // 7. Interactive Input Vector v -> T(v)
        const vx = problem.inputVector[0] ?? 0;
        const vy = problem.inputVector[1] ?? 0;
        const vOrigPx = toScreen(vx, vy);
        const vMorphed = morph2D(vx, vy, t);
        const vMorphedPx = toScreen(vMorphed.x, vMorphed.y);

        // Dashed ghost of input v
        drawArrow2D(ctx, originPx.x, originPx.y, vOrigPx.x, vOrigPx.y, '#94A3B8', 1.8, true);
        // Solid morphed vector T(v) in Emerald Mint (#34D399)
        drawArrow2D(ctx, originPx.x, originPx.y, vMorphedPx.x, vMorphedPx.y, '#34D399', 3);

        // Draggable handle on input vector v
        ctx.save();
        ctx.beginPath();
        ctx.arc(vOrigPx.x, vOrigPx.y, hoveringVecTip ? 7 : 5.5, 0, Math.PI * 2);
        ctx.fillStyle = '#F8FAFC';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#080C14';
        ctx.stroke();
        ctx.restore();

        drawLabelPill(
          ctx,
          `v(${vx.toFixed(1)}, ${vy.toFixed(1)})`,
          vOrigPx.x,
          vOrigPx.y + 16,
          '#F8FAFC'
        );

        if (t > 0.02) {
          drawLabelPill(
            ctx,
            `T(v)(${vMorphed.x.toFixed(2)}, ${vMorphed.y.toFixed(2)})`,
            vMorphedPx.x,
            vMorphedPx.y - 16,
            '#34D399'
          );
        }
      } else {
        // ==========================================
        // 3D ORBIT PROJECTION RENDERER (R^2->R^3, R^3->R^2, R^3->R^3)
        // ==========================================
        const o = project3D({ x: 0, y: 0, z: 0 }, width, height);

        // Reference 3D axes
        const axes: Array<{ end: Vec3; label: string; color: string }> = [
          { end: { x: 4, y: 0, z: 0 }, label: 'x', color: '#94A3B8' },
          { end: { x: 0, y: 4, z: 0 }, label: 'y', color: '#94A3B8' },
          { end: { x: 0, y: 0, z: 4 }, label: 'z', color: '#94A3B8' },
        ];
        axes.forEach((ax) => {
          const neg = project3D({ x: -ax.end.x, y: -ax.end.y, z: -ax.end.z }, width, height);
          const pos = project3D(ax.end, width, height);
          ctx.save();
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(neg.x, neg.y);
          ctx.lineTo(pos.x, pos.y);
          ctx.stroke();
          ctx.fillStyle = '#94A3B8';
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.fillText(ax.label, pos.x + 6, pos.y);
          ctx.restore();
        });

        // Transformed 2D plane grid (if R^2 -> R^3) or 3D unit cube wireframe (if domainDim === 3)
        if (showGrid) {
          ctx.save();
          if (problem.domainDim === 2) {
            for (let i = -3; i <= 3; i++) {
              ctx.strokeStyle = i === 0 ? 'rgba(2, 132, 199, 0.5)' : 'rgba(2, 132, 199, 0.2)';
              ctx.lineWidth = i === 0 ? 1.5 : 1;

              const a1 = project3D(morph3D({ x: i, y: -3, z: 0 }, t), width, height);
              const b1 = project3D(morph3D({ x: i, y: 3, z: 0 }, t), width, height);
              ctx.beginPath();
              ctx.moveTo(a1.x, a1.y);
              ctx.lineTo(b1.x, b1.y);
              ctx.stroke();

              const a2 = project3D(morph3D({ x: -3, y: i, z: 0 }, t), width, height);
              const b2 = project3D(morph3D({ x: 3, y: i, z: 0 }, t), width, height);
              ctx.beginPath();
              ctx.moveTo(a2.x, a2.y);
              ctx.lineTo(b2.x, b2.y);
              ctx.stroke();
            }
          } else {
            // 3D lattice on z = 0 plane
            for (let i = -2; i <= 2; i++) {
              ctx.strokeStyle = 'rgba(2, 132, 199, 0.16)';
              ctx.lineWidth = 1;
              const a1 = project3D(morph3D({ x: i, y: -2, z: 0 }, t), width, height);
              const b1 = project3D(morph3D({ x: i, y: 2, z: 0 }, t), width, height);
              ctx.beginPath();
              ctx.moveTo(a1.x, a1.y);
              ctx.lineTo(b1.x, b1.y);
              ctx.stroke();

              const a2 = project3D(morph3D({ x: -2, y: i, z: 0 }, t), width, height);
              const b2 = project3D(morph3D({ x: 2, y: i, z: 0 }, t), width, height);
              ctx.beginPath();
              ctx.moveTo(a2.x, a2.y);
              ctx.lineTo(b2.x, b2.y);
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        // Unit Cube / Square Wireframe & Shaded Region
        if (showUnitArea) {
          if (problem.domainDim === 3) {
            const verts: Vec3[] = [
              { x: 0, y: 0, z: 0 },
              { x: 1, y: 0, z: 0 },
              { x: 1, y: 1, z: 0 },
              { x: 0, y: 1, z: 0 },
              { x: 0, y: 0, z: 1 },
              { x: 1, y: 0, z: 1 },
              { x: 1, y: 1, z: 1 },
              { x: 0, y: 1, z: 1 },
            ].map((p) => morph3D(p, t));

            const proj = verts.map((v) => project3D(v, width, height));
            const faces = [
              [0, 1, 2, 3],
              [4, 5, 6, 7],
              [0, 1, 5, 4],
              [2, 3, 7, 6],
              [1, 2, 6, 5],
              [0, 3, 7, 4],
            ];
            ctx.save();
            faces.forEach((f) => {
              ctx.beginPath();
              f.forEach((idx, k) => {
                if (k === 0) ctx.moveTo(proj[idx].x, proj[idx].y);
                else ctx.lineTo(proj[idx].x, proj[idx].y);
              });
              ctx.closePath();
              ctx.fillStyle = 'rgba(2, 132, 199, 0.08)';
              ctx.strokeStyle = 'rgba(2, 132, 199, 0.5)';
              ctx.lineWidth = 1.25;
              ctx.fill();
              ctx.stroke();
            });
            ctx.restore();
          } else if (problem.domainDim === 2) {
            const sq = [
              { x: 0, y: 0, z: 0 },
              { x: 1, y: 0, z: 0 },
              { x: 1, y: 1, z: 0 },
              { x: 0, y: 1, z: 0 },
            ].map((p) => project3D(morph3D(p, t), width, height));
            ctx.save();
            ctx.beginPath();
            sq.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
            ctx.closePath();
            ctx.fillStyle = 'rgba(2, 132, 199, 0.14)';
            ctx.strokeStyle = 'rgba(2, 132, 199, 0.6)';
            ctx.lineWidth = 1.5;
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }

        // Kernel line in 3D if nullity == 1
        if (showSubspaces && solution.isLinear && solution.nullity === 1 && solution.kernelBasis.length === 1) {
          const kb = solution.kernelBasis[0];
          const k3: Vec3 = { x: kb[0] ?? 0, y: kb[1] ?? 0, z: kb[2] ?? 0 };
          const norm = Math.hypot(k3.x, k3.y, k3.z) || 1;
          const pA = project3D({ x: (-k3.x / norm) * 4, y: (-k3.y / norm) * 4, z: (-k3.z / norm) * 4 }, width, height);
          const pB = project3D({ x: (k3.x / norm) * 4, y: (k3.y / norm) * 4, z: (k3.z / norm) * 4 }, width, height);
          ctx.save();
          ctx.strokeStyle = 'rgba(217, 119, 6, 0.75)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
          ctx.stroke();
          ctx.restore();
          drawLabelPill(ctx, 'ker(T)', pB.x, pB.y - 12, '#FBBF24');
        }

        // Basis vectors i (#22D3EE), j (#C084FC), (k)
        const i3 = morph3D({ x: 1, y: 0, z: 0 }, t);
        const i3p = project3D(i3, width, height);
        drawArrow2D(ctx, o.x, o.y, i3p.x, i3p.y, '#22D3EE', 2.4);
        drawLabelPill(ctx, 'î', i3p.x + 10, i3p.y - 10, '#22D3EE');

        const j3 = morph3D({ x: 0, y: 1, z: 0 }, t);
        const j3p = project3D(j3, width, height);
        drawArrow2D(ctx, o.x, o.y, j3p.x, j3p.y, '#C084FC', 2.4);
        drawLabelPill(ctx, 'ĵ', j3p.x + 10, j3p.y - 10, '#C084FC');

        if (problem.domainDim === 3) {
          const k3 = morph3D({ x: 0, y: 0, z: 1 }, t);
          const k3p = project3D(k3, width, height);
          drawArrow2D(ctx, o.x, o.y, k3p.x, k3p.y, '#F8FAFC', 2.4);
          drawLabelPill(ctx, 'k̂', k3p.x + 10, k3p.y - 10, '#F8FAFC');
        }

        // Input vector v -> T(v) in 3D
        const vIn: Vec3 = {
          x: problem.inputVector[0] ?? 0,
          y: problem.inputVector[1] ?? 0,
          z: problem.domainDim === 3 ? (problem.inputVector[2] ?? 0) : 0,
        };
        const vInP = project3D(vIn, width, height);
        const vOut = morph3D(vIn, t);
        const vOutP = project3D(vOut, width, height);

        drawArrow2D(ctx, o.x, o.y, vInP.x, vInP.y, '#94A3B8', 1.8, true);
        drawArrow2D(ctx, o.x, o.y, vOutP.x, vOutP.y, '#34D399', 3);
        drawLabelPill(ctx, 'v', vInP.x, vInP.y + 14, '#F8FAFC');
        if (t > 0.02) {
          drawLabelPill(
            ctx,
            `T(v)(${vOut.x.toFixed(1)}, ${vOut.y.toFixed(1)}, ${vOut.z.toFixed(1)})`,
            vOutP.x,
            vOutP.y - 14,
            '#34D399'
          );
        }
      }
    };

    render();
    const ro = new ResizeObserver(render);
    ro.observe(container);
    return () => ro.disconnect();
  }, [
    problem,
    solution,
    t,
    zoom,
    orbit,
    is3D,
    isUnsupportedDim,
    showGrid,
    showUnitArea,
    showUnitCircle,
    showEigen,
    showSubspaces,
    hoveringVecTip,
    get2DTransform,
    project3D,
    morph2D,
    morph3D,
  ]);

  // Pointer interaction: drag v in 2D, orbit camera in 3D
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || isUnsupportedDim) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (!is3D) {
      const { toScreen } = get2DTransform(rect.width, rect.height);
      const vx = problem.inputVector[0] ?? 0;
      const vy = problem.inputVector[1] ?? 0;
      const tip = toScreen(vx, vy);
      if (Math.hypot(sx - tip.x, sy - tip.y) <= 22) {
        dragStateRef.current = { mode: 'vector2d', lastX: sx, lastY: sy };
        canvas.setPointerCapture(e.pointerId);
      }
    } else {
      dragStateRef.current = { mode: 'orbit3d', lastX: sx, lastY: sy };
      canvas.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || isUnsupportedDim) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (dragStateRef.current.mode === 'vector2d' && !is3D) {
      const { toWorld } = get2DTransform(rect.width, rect.height);
      const w = toWorld(sx, sy);
      // Snap lightly to 0.25 increments for clean educational vectors
      const snapX = Math.round(w.x * 4) / 4;
      const snapY = Math.round(w.y * 4) / 4;
      const clampedX = Math.max(-6, Math.min(6, snapX));
      const clampedY = Math.max(-6, Math.min(6, snapY));
      if (problem.domainDim === 1) {
        onUpdateInputVector([clampedX]);
      } else {
        onUpdateInputVector([clampedX, clampedY]);
      }
      return;
    }

    if (dragStateRef.current.mode === 'orbit3d' && is3D) {
      const dx = sx - dragStateRef.current.lastX;
      const dy = sy - dragStateRef.current.lastY;
      dragStateRef.current.lastX = sx;
      dragStateRef.current.lastY = sy;
      setOrbit((prev) => ({
        yaw: prev.yaw - dx * 0.009,
        pitch: Math.max(-1.35, Math.min(1.35, prev.pitch + dy * 0.009)),
      }));
      return;
    }

    // Hover feedback on 2D vector tip
    if (!is3D) {
      const { toScreen } = get2DTransform(rect.width, rect.height);
      const vx = problem.inputVector[0] ?? 0;
      const vy = problem.inputVector[1] ?? 0;
      const tip = toScreen(vx, vy);
      setHoveringVecTip(Math.hypot(sx - tip.x, sy - tip.y) <= 18);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas && dragStateRef.current.mode !== 'none') {
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    dragStateRef.current.mode = 'none';
  };

  return (
    <div
      className={`studio-surface studio-surface-glow rounded-2xl overflow-hidden flex flex-col ${
        fillHeight ? 'h-full min-h-[420px]' : ''
      }`}
    >
      {/* Stage Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#1E293B] bg-[#0A0F1A]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePlayToggle}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg btn-primary-gradient whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause' : 'Animate'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setT(0);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#1E293B] bg-[#0F1624] text-[#F8FAFC] hover:border-[#22D3EE]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Reset to identity (t = 0)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            t = 0
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setT(1);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#1E293B] bg-[#0F1624] text-[#F8FAFC] hover:border-[#22D3EE]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Show final transformed state (t = 1)"
          >
            <SkipForward className="w-3.5 h-3.5" />
            t = 1
          </button>
        </div>

        {/* Morph Progress Slider */}
        <div className="flex items-center gap-3 flex-1 min-w-[190px] max-w-xs">
          <label
            htmlFor="morph-slider"
            className="text-xs font-medium text-[#94A3B8] whitespace-nowrap shrink-0"
          >
            Progress <span className="font-mono text-[#F8FAFC] tabular-nums">t = {t.toFixed(2)}</span>
          </label>
          <input
            id="morph-slider"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={t}
            onChange={(e) => {
              setIsPlaying(false);
              setT(Number(e.target.value));
            }}
            className="linearis-slider w-full"
          />
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.15).toFixed(2))))}
            className="p-1.5 rounded-md border border-[#1E293B] bg-[#0F1624] text-[#94A3B8] hover:text-[#F8FAFC] hover:border-[#22D3EE]/50 transition-colors cursor-pointer"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOrbit({ yaw: 0.65, pitch: 0.42 });
            }}
            className="px-2 py-1 text-xs font-mono text-[#F8FAFC] border border-[#1E293B] bg-[#0F1624] rounded-md cursor-pointer tabular-nums hover:border-[#22D3EE]/50"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
            className="p-1.5 rounded-md border border-[#1E293B] bg-[#0F1624] text-[#94A3B8] hover:text-[#F8FAFC] hover:border-[#22D3EE]/50 transition-colors cursor-pointer"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        ref={containerRef}
        className={`relative w-full bg-[#080C14] select-none ${
          fillHeight ? 'flex-1 min-h-[280px]' : 'h-[380px] lg:h-[460px]'
        }`}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`block w-full h-full touch-none ${
            is3D
              ? 'cursor-grab active:cursor-grabbing'
              : hoveringVecTip
                ? 'cursor-grab active:cursor-grabbing'
                : 'cursor-default'
          }`}
        />

        {/* Subtle interactive hint in bottom-left */}
        <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-[#0A0F1A]/90 border border-[#1E293B] text-[11px] text-[#94A3B8]">
          {is3D
            ? 'Drag anywhere to orbit 3D view'
            : 'Drag the white dot at tip of v to test different input vectors'}
        </div>
      </div>

      {/* Stage Legend & Layer Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-t border-[#1E293B] bg-[#0A0F1A] text-xs">
        <div className="flex flex-wrap items-center gap-4 text-[#94A3B8]">
          <span className="inline-flex items-center gap-1.5 text-[#F8FAFC]">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#22D3EE] inline-block" />
            <span>î = T(e₁)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#F8FAFC]">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#C084FC] inline-block" />
            <span>ĵ = T(e₂)</span>
          </span>
          {problem.domainDim === 3 && (
            <span className="inline-flex items-center gap-1.5 text-[#F8FAFC]">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#F8FAFC] inline-block" />
              <span>k̂ = T(e₃)</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-[#F8FAFC]">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#34D399] inline-block" />
            <span>T(v) Output</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#94A3B8] inline-block" />
            <span>v Input</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { label: 'Grid', active: showGrid, toggle: () => setShowGrid((v) => !v), activeClass: 'bg-[#22D3EE] text-[#060911] border-[#22D3EE]' },
            { label: 'Unit Region', active: showUnitArea, toggle: () => setShowUnitArea((v) => !v), activeClass: 'bg-[#34D399] text-[#060911] border-[#34D399]' },
            ...(!is3D
              ? [
                  { label: 'Unit Circle', active: showUnitCircle, toggle: () => setShowUnitCircle((v) => !v), activeClass: 'bg-[#C084FC] text-[#060911] border-[#C084FC]' },
                  { label: 'Eigenvectors', active: showEigen, toggle: () => setShowEigen((v) => !v), activeClass: 'bg-[#22D3EE] text-[#060911] border-[#22D3EE]' },
                ]
              : []),
            { label: 'Kernel / Range', active: showSubspaces, toggle: () => setShowSubspaces((v) => !v), activeClass: 'bg-[#C084FC] text-[#060911] border-[#C084FC]' },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.toggle}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                item.active
                  ? item.activeClass
                  : 'bg-[#0F1624] text-[#94A3B8] border-[#1E293B] hover:text-[#F8FAFC]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
