import {
  CheckSquare,
  ChevronRight,
  FunctionSquare,
  GitBranch,
  Grid3x3,
  LayoutDashboard,
  ListChecks,
  Lock,
  MoveUpRight,
} from 'lucide-react';
import React from 'react';

export type WorkspaceSection =
  | 'problem'
  | 'linear'
  | 'image'
  | 'formula'
  | 'matrix'
  | 'kernel_range'
  | 'solution';

interface RightToolRailProps {
  activeSection: WorkspaceSection;
  onSelectSection: (section: WorkspaceSection) => void;
  hasSubmitted: boolean;
  onLockedClick?: () => void;
  isLinear: boolean;
  domainDim: number;
  codomainDim: number;
}

interface RailItem {
  id: Exclude<WorkspaceSection, 'problem'>;
  label: string;
  description: string;
  tone: 'cyan' | 'orchid';
  icon: React.ComponentType<{ className?: string }>;
}

const RAIL_ITEMS: RailItem[] = [
  {
    id: 'linear',
    label: 'Linear or Not',
    description: 'Additivity & homogeneity',
    tone: 'cyan',
    icon: CheckSquare,
  },
  {
    id: 'image',
    label: 'Image of Vector',
    description: 'Evaluate T(v) & vector map',
    tone: 'orchid',
    icon: MoveUpRight,
  },
  {
    id: 'formula',
    label: 'General Formula',
    description: 'Explicit T(x) & inverse',
    tone: 'orchid',
    icon: FunctionSquare,
  },
  {
    id: 'matrix',
    label: 'Standard Matrix',
    description: 'Construct [T] from basis',
    tone: 'cyan',
    icon: Grid3x3,
  },
  {
    id: 'kernel_range',
    label: 'Kernel and Range',
    description: 'RREF, ker(T) & Im(T)',
    tone: 'cyan',
    icon: GitBranch,
  },
  {
    id: 'solution',
    label: 'Step-by-Step Solution',
    description: 'Complete derivation',
    tone: 'orchid',
    icon: ListChecks,
  },
];

export function RightToolRail({
  activeSection,
  onSelectSection,
  hasSubmitted,
  onLockedClick,
  isLinear,
  domainDim,
  codomainDim,
}: RightToolRailProps) {
  const isOverviewActive = activeSection === 'problem';

  return (
    <aside
      aria-label="Workspace views"
      className="h-full flex flex-col justify-between bg-[#0A0F1A] p-3.5 lg:p-4 gap-4 lg:overflow-y-auto"
    >
      <div className="space-y-4">
        {/* Overview Button */}
        <div className="space-y-1.5">
          <div className="px-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Workspace
            </span>
            <span className="font-mono text-[11px] text-[#F8FAFC]">
              ℝ^{domainDim} → ℝ^{codomainDim} ·{' '}
              <span className={isLinear ? 'text-[#34D399]' : 'text-[#FB7185]'}>
                {isLinear ? 'Linear' : 'Non-Linear'}
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelectSection('problem')}
            aria-current={isOverviewActive ? 'page' : undefined}
            className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all flex items-center gap-2.5 cursor-pointer ${
              isOverviewActive
                ? 'bg-[#0F1624] border-[#22D3EE] text-[#F8FAFC] shadow-[0_0_16px_-6px_rgba(34,211,238,0.3)]'
                : 'bg-transparent border-transparent text-[#94A3B8] hover:bg-[#0F1624] hover:border-[#1E293B] hover:text-[#F8FAFC]'
            }`}
          >
            <span
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                isOverviewActive
                  ? 'bg-[#22D3EE] text-[#060911]'
                  : 'bg-[#0F1624] border border-[#1E293B] text-[#22D3EE]'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold truncate">Solver Overview</span>
              <span className="block text-[11px] text-[#94A3B8] truncate">
                Summary &amp; quick inspector
              </span>
            </span>
          </button>
        </div>

        {/* 6 Workspace Views Navigation */}
        <div className="space-y-1.5">
          <div className="px-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Workspace Views
            </span>
            {!hasSubmitted && (
              <span className="font-mono text-[10px] text-[#94A3B8]">Locked</span>
            )}
          </div>

          <nav className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
            {RAIL_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = hasSubmitted && activeSection === item.id;
              const isLocked = !hasSubmitted;
              const isCyan = item.tone === 'cyan';

              const activeCardClass = isCyan
                ? 'bg-[#0F1624] border-[#22D3EE] text-[#F8FAFC] shadow-[0_0_18px_-6px_rgba(34,211,238,0.28)]'
                : 'bg-[#0F1624] border-[#C084FC] text-[#F8FAFC] shadow-[0_0_18px_-6px_rgba(192,132,252,0.28)]';

              const iconContainerClass = isLocked
                ? 'bg-[#0F1624] border border-[#1E293B] text-[#94A3B8]'
                : isActive
                  ? isCyan
                    ? 'bg-[#22D3EE] text-[#060911]'
                    : 'bg-[#C084FC] text-[#060911]'
                  : isCyan
                    ? 'bg-[#22D3EE]/12 border border-[#22D3EE]/30 text-[#22D3EE] group-hover:bg-[#22D3EE]/20'
                    : 'bg-[#C084FC]/12 border border-[#C084FC]/30 text-[#C084FC] group-hover:bg-[#C084FC]/20';

              const hoverIdleClass = isCyan
                ? 'bg-transparent border-transparent text-[#F8FAFC] hover:bg-[#0F1624] hover:border-[#1E293B]'
                : 'bg-transparent border-transparent text-[#F8FAFC] hover:bg-[#0F1624] hover:border-[#1E293B]';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (isLocked) {
                      onLockedClick?.();
                    } else {
                      onSelectSection(item.id);
                    }
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  aria-disabled={isLocked}
                  className={`group w-full text-left px-3 py-2.5 rounded-xl border transition-all duration-150 flex items-center gap-2.5 cursor-pointer ${
                    isLocked
                      ? 'bg-[#0F1624]/45 border-[#1E293B]/60 text-[#94A3B8] opacity-75 hover:opacity-95 hover:border-[#22D3EE]/40'
                      : isActive
                        ? activeCardClass
                        : hoverIdleClass
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${iconContainerClass}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-xs font-bold truncate ${
                        isLocked ? 'text-[#94A3B8]' : 'text-[#F8FAFC]'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="block text-[11px] truncate text-[#94A3B8]">
                      {item.description}
                    </span>
                  </span>

                  {isLocked ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0F1624] border border-[#1E293B] font-mono text-[10px] text-[#94A3B8] whitespace-nowrap shrink-0">
                      <Lock className="w-2.5 h-2.5" />
                      Solve to view
                    </span>
                  ) : (
                    <ChevronRight
                      className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                        isActive
                          ? `${isCyan ? 'text-[#22D3EE]' : 'text-[#C084FC]'} translate-x-0.5`
                          : `text-[#94A3B8] ${isCyan ? 'group-hover:text-[#22D3EE]' : 'group-hover:text-[#C084FC]'} group-hover:translate-x-0.5`
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Pinned Desktop App Sidebar Footer: School Project Box */}
      <div className="hidden lg:block pt-2 border-t border-[#1E293B]">
        <div className="rounded-xl border border-[#1E293B] bg-[#0F1624] px-4 py-3">
          <div className="font-display text-lg font-extrabold tracking-tight leading-none bg-gradient-to-r from-[#22D3EE] to-[#C084FC] bg-clip-text text-transparent">
            School Project
          </div>
          <div className="text-[10px] font-semibold text-[#22D3EE] mt-2">
            Created by:
          </div>
          <div className="mt-1 space-y-0.5 text-[11px] text-[#F8FAFC]">
            <div>Reiniel Canceller</div>
            <div>Rance Javriel Guinto</div>
            <div>Belle Moreen Zita</div>
            <div>Mary Grace Miranda</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
