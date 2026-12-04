import { CornerDownLeft, Grid3x3 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fracToPlain, fromNumber, parseScalarInput } from '../math/fraction';

interface MatrixGridBuilderProps {
  initialMatrix?: number[][] | null;
  initialVector?: number[];
  onSolveMatrix: (matrix: number[][], vector: number[]) => void;
}

export function MatrixGridBuilder({
  initialMatrix,
  initialVector,
  onSolveMatrix,
}: MatrixGridBuilderProps) {
  const [rows, setRows] = useState<number>(() =>
    initialMatrix && initialMatrix.length >= 1 && initialMatrix.length <= 4
      ? initialMatrix.length
      : 2
  );
  const [cols, setCols] = useState<number>(() =>
    initialMatrix && initialMatrix[0]?.length >= 1 && initialMatrix[0].length <= 4
      ? initialMatrix[0].length
      : 2
  );

  const [cells, setCells] = useState<string[][]>(() => {
    const rCount =
      initialMatrix && initialMatrix.length >= 1 && initialMatrix.length <= 4
        ? initialMatrix.length
        : 2;
    const cCount =
      initialMatrix && initialMatrix[0]?.length >= 1 && initialMatrix[0].length <= 4
        ? initialMatrix[0].length
        : 2;
    return Array.from({ length: rCount }, (_, r) =>
      Array.from({ length: cCount }, (__, c) => {
        const val = initialMatrix?.[r]?.[c];
        return val !== undefined ? fracToPlain(fromNumber(val)) : r === c ? '1' : '0';
      })
    );
  });

  const [vecCells, setVecCells] = useState<string[]>(() => {
    const cCount =
      initialMatrix && initialMatrix[0]?.length >= 1 && initialMatrix[0].length <= 4
        ? initialMatrix[0].length
        : 2;
    return Array.from({ length: cCount }, (_, idx) => {
      const val = initialVector?.[idx];
      return val !== undefined ? fracToPlain(fromNumber(val)) : idx === 0 ? '2' : idx === 1 ? '1' : '0';
    });
  });

  const [gridError, setGridError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialMatrix || initialMatrix.length === 0) return;
    const rCount = Math.min(4, Math.max(1, initialMatrix.length));
    const cCount = Math.min(4, Math.max(1, initialMatrix[0]?.length ?? 2));
    setRows(rCount);
    setCols(cCount);
    setCells(
      Array.from({ length: rCount }, (_, r) =>
        Array.from({ length: cCount }, (__, c) => {
          const val = initialMatrix[r]?.[c] ?? 0;
          return fracToPlain(fromNumber(val));
        })
      )
    );
    setVecCells(
      Array.from({ length: cCount }, (_, idx) => {
        const val = initialVector?.[idx] ?? (idx === 0 ? 2 : idx === 1 ? 1 : 0);
        return fracToPlain(fromNumber(val));
      })
    );
  }, [initialMatrix, initialVector]);

  const handleResize = (nextR: number, nextC: number) => {
    setRows(nextR);
    setCols(nextC);
    setCells((prev) =>
      Array.from({ length: nextR }, (_, r) =>
        Array.from({ length: nextC }, (__, c) => prev[r]?.[c] ?? (r === c ? '1' : '0'))
      )
    );
    setVecCells((prev) =>
      Array.from({ length: nextC }, (_, idx) => prev[idx] ?? (idx === 0 ? '2' : idx === 1 ? '1' : '0'))
    );
    setGridError(null);
  };

  const handleApply = () => {
    const numericMatrix: number[][] = [];
    for (let r = 0; r < rows; r++) {
      const rowVals: number[] = [];
      for (let c = 0; c < cols; c++) {
        const parsed = parseScalarInput(cells[r]?.[c] ?? '');
        if (parsed === null) {
          setGridError(
            `Invalid number at row ${r + 1}, col ${c + 1} (supports integers, decimals, or fractions like 1/2).`
          );
          return;
        }
        rowVals.push(parsed);
      }
      numericMatrix.push(rowVals);
    }

    const numericVec: number[] = [];
    for (let c = 0; c < cols; c++) {
      const parsed = parseScalarInput(vecCells[c] ?? '');
      if (parsed === null) {
        setGridError(`Invalid entry in evaluation vector v at component ${c + 1}.`);
        return;
      }
      numericVec.push(parsed);
    }

    setGridError(null);
    onSolveMatrix(numericMatrix, numericVec);
  };

  return (
    <div className="rounded-xl bg-[#0A0F1A] border border-[#1E293B] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Grid3x3 className="w-4 h-4 text-[#22D3EE] shrink-0" />
          <span className="text-xs font-bold text-[#F8FAFC]">
            Visual Matrix Grid Builder
          </span>
          <span className="font-mono text-[11px] text-[#C084FC] bg-[#C084FC]/10 border border-[#C084FC]/30 rounded px-2 py-0.5">
            ℝ^{cols} → ℝ^{rows}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="builder-rows" className="text-[#94A3B8]">
            Rows
          </label>
          <select
            id="builder-rows"
            value={rows}
            onChange={(e) => handleResize(Number(e.target.value), cols)}
            className="px-2 py-1 rounded-md bg-[#0F1624] border border-[#1E293B] font-mono text-xs text-[#22D3EE] focus:outline-none focus:border-[#22D3EE] cursor-pointer"
          >
            {[1, 2, 3, 4].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <span className="text-[#94A3B8] font-mono">×</span>
          <label htmlFor="builder-cols" className="text-[#94A3B8]">
            Cols
          </label>
          <select
            id="builder-cols"
            value={cols}
            onChange={(e) => handleResize(rows, Number(e.target.value))}
            className="px-2 py-1 rounded-md bg-[#0F1624] border border-[#1E293B] font-mono text-xs text-[#22D3EE] focus:outline-none focus:border-[#22D3EE] cursor-pointer"
          >
            {[1, 2, 3, 4].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-stretch md:items-end gap-4">
        {/* Matrix Grid */}
        <div className="flex-1 space-y-1.5">
          <div className="text-[11px] font-medium text-[#94A3B8]">Standard Matrix [T]</div>
          <div
            className="grid gap-2 p-3 rounded-xl bg-[#0F1624] border border-[#1E293B]"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {cells.map((row, r) =>
              row.map((val, c) => (
                <input
                  key={`${r}-${c}`}
                  type="text"
                  value={val}
                  aria-label={`Grid matrix row ${r + 1} column ${c + 1}`}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setCells((prev) =>
                      prev.map((rr, ri) =>
                        rr.map((cc, ci) => (ri === r && ci === c ? nextVal : cc))
                      )
                    );
                    if (gridError) setGridError(null);
                  }}
                  className="w-full px-2 py-2 text-center font-mono text-sm bg-[#0A0F1A] border border-[#1E293B] rounded-lg text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-[#22D3EE]/20 tabular-nums"
                />
              ))
            )}
          </div>
        </div>

        {/* Evaluation Vector v */}
        <div className="w-full md:w-52 space-y-1.5">
          <div className="text-[11px] font-medium text-[#94A3B8]">
            Test Vector v (ℝ^{cols})
          </div>
          <div
            className="grid gap-2 p-3 rounded-xl bg-[#0F1624] border border-[#1E293B]"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {vecCells.map((val, idx) => (
              <input
                key={idx}
                type="text"
                value={val}
                aria-label={`Grid input vector component ${idx + 1}`}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setVecCells((prev) => prev.map((v, i) => (i === idx ? nextVal : v)));
                  if (gridError) setGridError(null);
                }}
                className="w-full px-2 py-2 text-center font-mono text-sm bg-[#0A0F1A] border border-[#1E293B] rounded-lg text-[#C084FC] focus:outline-none focus:border-[#C084FC] focus:ring-2 focus:ring-[#C084FC]/20 tabular-nums"
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleApply}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-bold rounded-xl btn-primary-gradient whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Apply &amp; Solve</span>
          <CornerDownLeft className="w-3.5 h-3.5" />
        </button>
      </div>

      {gridError && (
        <div className="text-xs text-[#FB7185] bg-[#FB7185]/10 border border-[#FB7185]/40 rounded-lg px-3 py-2">
          {gridError}
        </div>
      )}
    </div>
  );
}
