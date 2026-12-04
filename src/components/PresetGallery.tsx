import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { PRESET_PROBLEMS, PresetProblem } from '../data/presets';

interface PresetGalleryProps {
  activeExpression: string;
  onSelectPreset: (expression: string) => void;
}

const CATEGORIES: Array<'All' | PresetProblem['category']> = [
  'All',
  '2D Geometry',
  'Kernel & Projection',
  '3D & Cross-Space',
  'Non-Linear Counterexample',
];

export function PresetGallery({ activeExpression, onSelectPreset }: PresetGalleryProps) {
  const [category, setCategory] = useState<'All' | PresetProblem['category']>('All');

  const filtered =
    category === 'All'
      ? PRESET_PROBLEMS
      : PRESET_PROBLEMS.filter((p) => p.category === category);

  return (
    <section id="presets" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className="font-display text-2xl font-semibold text-slate-900">Example Problem Library</h3>
          <p className="text-sm text-slate-600 mt-0.5">
            Select any textbook or geometric scenario to inspect its step-by-step proof and spatial transformation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((preset) => {
          const isActive = activeExpression.trim() === preset.expression.trim();
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset.expression)}
              className={`text-left p-5 rounded-2xl border transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                isActive
                  ? 'bg-sky-50/75 border-sky-400 shadow-sm'
                  : 'studio-surface hover:border-slate-300'
              }`}
            >
              <div className="space-y-1.5 w-full">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{preset.category}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </div>
                <h4 className="text-sm font-semibold text-slate-900">{preset.title}</h4>
                <div className="font-mono text-xs text-sky-700 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 overflow-x-auto whitespace-nowrap">
                  {preset.expression}
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{preset.summary}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
