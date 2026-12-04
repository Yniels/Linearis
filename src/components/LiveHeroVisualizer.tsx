import { Maximize2, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ParsedProblem } from '../math/problemParser';

interface LiveHeroVisualizerProps {
  problem: ParsedProblem;
  onExpandFullVisualizer?: () => void;
  canExpand?: boolean;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function drawMiniArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width: number
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const headLen = Math.min(8, Math.max(5, len * 0.24));
  const angle = Math.atan2(dy, dx);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(angle) * (headLen * 0.65), y2 - Math.sin(angle) * (headLen * 0.65));
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function LiveHeroVisualizer({
  problem,
  onExpandFullVisualizer,
  canExpand = false,
}: LiveHeroVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [t, setT] = useState<number>(1);
  const [animKey, setAnimKey] = useState<number>(0);

  const problemSig = `${problem.rawInput}|${problem.domainDim}|${problem.codomainDim}|${problem.componentExprs.join(',')}`;

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setT(1);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const duration = 950;
    setT(0);

    const step = (now: number) => {
      const rawProgress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - rawProgress, 3);
      setT(eased);
      if (rawProgress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [problemSig, animKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = 232;
    const height = 148;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background: Obsidian Blue (#0A0F1A)
    ctx.fillStyle = '#0A0F1A';
    ctx.fillRect(0, 0, width, height);

    const is3D = problem.domainDim === 3 || problem.codomainDim === 3;

    const evalPoint2D = (x: number, y: number): { x: number; y: number } => {
      if (!problem.ok) return { x, y };
      const input =
        problem.domainDim === 1 ? [x] : problem.domainDim === 2 ? [x, y] : [x, y, 0];
      const out = problem.evaluator(input);
      const tx = Number.isFinite(out[0]) ? out[0] : x;
      const ty = Number.isFinite(out[1]) ? out[1] : 0;
      if (is3D) {
        const tz = Number.isFinite(out[2]) ? out[2] : 0;
        const px = tx - tz * 0.45;
        const py = ty + tz * 0.35;
        return { x: lerp(x, px, t), y: lerp(y, py, t) };
      }
      return { x: lerp(x, tx, t), y: lerp(y, ty, t) };
    };

    const samplePts = [
      evalPoint2D(0, 0),
      evalPoint2D(1, 0),
      evalPoint2D(0, 1),
      evalPoint2D(1, 1),
    ];
    const maxExtent = Math.max(
      2.2,
      ...samplePts.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y)) * 1.25)
    );
    const scale = Math.min(width, height) / (maxExtent * 2.15);
    const cx = width * 0.42;
    const cy = height * 0.62;
    const toScreen = (wx: number, wy: number) => ({
      x: cx + wx * scale,
      y: cy - wy * scale,
    });

    // Reference subtle grid (#111827 / #1E293B)
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.75)';
    ctx.lineWidth = 1;
    for (let i = -4; i <= 4; i++) {
      const vx1 = toScreen(i, -4);
      const vx2 = toScreen(i, 4);
      ctx.beginPath();
      ctx.moveTo(vx1.x, vx1.y);
      ctx.lineTo(vx2.x, vx2.y);
      ctx.stroke();

      const hx1 = toScreen(-4, i);
      const hx2 = toScreen(4, i);
      ctx.beginPath();
      ctx.moveTo(hx1.x, hx1.y);
      ctx.lineTo(hx2.x, hx2.y);
      ctx.stroke();
    }

    // Standard reference unit square (ghosted)
    const refSq = [
      toScreen(0, 0),
      toScreen(1, 0),
      toScreen(1, 1),
      toScreen(0, 1),
    ];
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    refSq.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Transformed grid lines (-2..2)
    ctx.save();
    const samples = problem.isLinear ? 2 : 16;
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = i === 0 ? 'rgba(34, 211, 238, 0.42)' : 'rgba(34, 211, 238, 0.14)';
      ctx.lineWidth = i === 0 ? 1.25 : 0.9;
      ctx.beginPath();
      for (let s = 0; s <= samples; s++) {
        const y = lerp(-2, 2, s / samples);
        const mp = evalPoint2D(i, y);
        const sp = toScreen(mp.x, mp.y);
        if (s === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      }
      ctx.stroke();

      ctx.beginPath();
      for (let s = 0; s <= samples; s++) {
        const x = lerp(-2, 2, s / samples);
        const mp = evalPoint2D(x, i);
        const sp = toScreen(mp.x, mp.y);
        if (s === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Transformed Unit Square
    const stepsPerEdge = problem.isLinear ? 1 : 14;
    const polyPts: Array<{ x: number; y: number }> = [];
    for (let s = 0; s < stepsPerEdge; s++) polyPts.push(evalPoint2D(s / stepsPerEdge, 0));
    for (let s = 0; s < stepsPerEdge; s++) polyPts.push(evalPoint2D(1, s / stepsPerEdge));
    for (let s = 0; s < stepsPerEdge; s++) polyPts.push(evalPoint2D(1 - s / stepsPerEdge, 1));
    for (let s = 0; s < stepsPerEdge; s++) polyPts.push(evalPoint2D(0, 1 - s / stepsPerEdge));

    ctx.save();
    ctx.beginPath();
    polyPts.forEach((p, idx) => {
      const sp = toScreen(p.x, p.y);
      if (idx === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    });
    ctx.closePath();
    ctx.fillStyle = problem.isLinear ? 'rgba(192, 132, 252, 0.18)' : 'rgba(251, 113, 133, 0.2)';
    ctx.strokeStyle = problem.isLinear ? '#C084FC' : '#FB7185';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Basis vectors: i-hat in Electric Cyan (#22D3EE), j-hat in Neon Orchid (#C084FC)
    const origin = toScreen(0, 0);
    const iEnd = evalPoint2D(1, 0);
    const iPx = toScreen(iEnd.x, iEnd.y);
    drawMiniArrow(ctx, origin.x, origin.y, iPx.x, iPx.y, '#22D3EE', 2.4);

    if (problem.domainDim >= 2) {
      const jEnd = evalPoint2D(0, 1);
      const jPx = toScreen(jEnd.x, jEnd.y);
      drawMiniArrow(ctx, origin.x, origin.y, jPx.x, jPx.y, '#C084FC', 2.4);
    }

    // Origin dot
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Crisp corner basis labels
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#22D3EE';
    ctx.fillText('î', Math.min(width - 14, Math.max(8, iPx.x + 5)), Math.min(height - 8, Math.max(12, iPx.y - 4)));
    if (problem.domainDim >= 2) {
      const jEnd = evalPoint2D(0, 1);
      const jPx = toScreen(jEnd.x, jEnd.y);
      ctx.fillStyle = '#C084FC';
      ctx.fillText('ĵ', Math.min(width - 14, Math.max(8, jPx.x - 11)), Math.min(height - 8, Math.max(12, jPx.y - 4)));
    }
  }, [problem, t]);

  return (
    <div className="shrink-0 rounded-xl border border-[#1E293B] bg-[#0A0F1A] p-2.5">
      <div className="flex items-center justify-between gap-2 px-0.5 pb-1.5">
        <div className="flex items-center gap-2.5 font-mono text-[10px] text-[#94A3B8]">
          <span className="inline-flex items-center gap-1 text-[#22D3EE]">
            <span className="w-2 h-2 rounded-xs bg-[#22D3EE]" />
            î
          </span>
          <span className="inline-flex items-center gap-1 text-[#C084FC]">
            <span className="w-2 h-2 rounded-xs bg-[#C084FC]" />
            ĵ
          </span>
          <span className="tabular-nums">t={t.toFixed(2)}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setAnimKey((k) => k + 1)}
            title="Replay basis transformation"
            aria-label="Replay basis transformation"
            className="p-1 rounded border border-[#1E293B] bg-[#0F1624] text-[#94A3B8] hover:text-[#22D3EE] hover:border-[#22D3EE]/50 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          {canExpand && onExpandFullVisualizer && (
            <button
              type="button"
              onClick={onExpandFullVisualizer}
              title="Open full interactive visualizer"
              aria-label="Open full interactive visualizer"
              className="p-1 rounded border border-[#1E293B] bg-[#0F1624] text-[#94A3B8] hover:text-[#C084FC] hover:border-[#C084FC]/50 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
      <canvas
        ref={canvasRef}
        className="block w-[232px] h-[148px] rounded-lg border border-[#1E293B]"
        aria-label="Live geometric preview animating the unit square and basis vectors î and ĵ"
      />
    </div>
  );
}
