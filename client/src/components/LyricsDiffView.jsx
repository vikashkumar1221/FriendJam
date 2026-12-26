import React, { useState } from 'react';
import { Columns, AlignLeft } from 'lucide-react';

/**
 * Reusable GitHub-style Lyrics Diff Viewer supporting both Unified and Side-by-Side views
 * with clear color highlights for added (green), removed (red), and modified (amber) lines.
 */
export const LyricsDiffView = ({ diff = [], baseLabel = 'Base', headLabel = 'Head', defaultMode = 'split', maxHeight = 'max-h-72' }) => {
  const [mode, setMode] = useState(defaultMode);

  if (!diff || diff.length === 0) {
    return (
      <div className="p-4 border border-[#e8e4dc] dark:border-[#3c2d25] rounded-2xl bg-[#f8f6f2] dark:bg-[#221a16] text-[#7a7e85] text-xs font-mono">
        No lyrics differences detected.
      </div>
    );
  }

  const stats = diff.reduce((acc, d) => {
    if (d.type === 'added') acc.added++;
    else if (d.type === 'removed') acc.removed++;
    else if (d.type === 'modified') acc.modified++;
    return acc;
  }, { added: 0, removed: 0, modified: 0 });

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <div className="flex items-center space-x-2">
          <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold">
            +{stats.added} added
          </span>
          <span className="px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 font-bold">
            -{stats.removed} removed
          </span>
          <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold">
            ~{stats.modified} modified
          </span>
        </div>

        <div className="inline-flex rounded-xl border border-[#dfd3c3] dark:border-[#3c2d25] overflow-hidden bg-white dark:bg-[#1e1714]">
          <button
            type="button"
            onClick={() => setMode('split')}
            className={`px-2.5 py-1 flex items-center space-x-1 transition-colors ${mode === 'split' ? 'bg-[#5c4034] text-[#f3e9dc] font-bold' : 'text-[#6e5a4a] dark:text-[#b8a596] hover:bg-[#f3e9dc] dark:hover:bg-[#2c221d]'}`}
          >
            <Columns className="w-3 h-3" />
            <span>Split</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('unified')}
            className={`px-2.5 py-1 flex items-center space-x-1 transition-colors ${mode === 'unified' ? 'bg-[#5c4034] text-[#f3e9dc] font-bold' : 'text-[#6e5a4a] dark:text-[#b8a596] hover:bg-[#f3e9dc] dark:hover:bg-[#2c221d]'}`}
          >
            <AlignLeft className="w-3 h-3" />
            <span>Unified</span>
          </button>
        </div>
      </div>

      <div className={`${maxHeight} overflow-y-auto border border-[#dfd3c3] dark:border-[#3c2d25] rounded-2xl font-mono text-[11px] bg-[#fbfaf8] dark:bg-[#181210]`}>
        {mode === 'split' ? (
          <div className="min-w-[520px]">
            <div className="grid grid-cols-2 border-b border-[#dfd3c3] dark:border-[#3c2d25] bg-[#f3e9dc]/60 dark:bg-[#241b17] text-[10px] font-bold uppercase text-[#5c4034] dark:text-[#d8c7b8] sticky top-0 z-10">
              <div className="px-3 py-1.5 border-r border-[#dfd3c3] dark:border-[#3c2d25] truncate">{baseLabel}</div>
              <div className="px-3 py-1.5 truncate">{headLabel}</div>
            </div>
            <div className="divide-y divide-[#ece8e1] dark:divide-[#2c221d]">
              {diff.map((d, idx) => {
                const leftCls =
                  d.type === 'removed' ? 'bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200 line-through' :
                  d.type === 'modified' ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200' :
                  d.type === 'added' ? 'bg-neutral-100/60 dark:bg-[#1f1815] text-neutral-400' :
                  'text-[#4b4f57] dark:text-[#c9b8aa]';
                const rightCls =
                  d.type === 'added' ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-medium' :
                  d.type === 'modified' ? 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-200 font-medium' :
                  d.type === 'removed' ? 'bg-neutral-100/60 dark:bg-[#1f1815] text-neutral-400' :
                  'text-[#4b4f57] dark:text-[#c9b8aa]';

                return (
                  <div key={idx} className="grid grid-cols-2">
                    <div className={`px-2.5 py-1.5 border-r border-[#ece8e1] dark:border-[#2c221d] flex items-start space-x-2 ${leftCls}`}>
                      <span className="w-5 text-[10px] opacity-50 select-none text-right shrink-0">{d.baseLineNo ?? ''}</span>
                      <span className="whitespace-pre-wrap break-words flex-1">{d.baseText ?? ''}</span>
                    </div>
                    <div className={`px-2.5 py-1.5 flex items-start space-x-2 ${rightCls}`}>
                      <span className="w-5 text-[10px] opacity-50 select-none text-right shrink-0">{d.compareLineNo ?? ''}</span>
                      <span className="whitespace-pre-wrap break-words flex-1">{d.compareText ?? ''}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[#ece8e1] dark:divide-[#2c221d]">
            {diff.map((d, idx) => (
              <div
                key={idx}
                className={`px-3 py-1.5 flex items-start space-x-2 ${
                  d.type === 'added' ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 font-medium' :
                  d.type === 'removed' ? 'bg-red-50 dark:bg-red-950/40 text-red-950 dark:text-red-200 line-through' :
                  d.type === 'modified' ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 font-medium' :
                  'text-[#4b4f57] dark:text-[#c9b8aa]'
                }`}
              >
                <span className="w-4 font-bold select-none text-center shrink-0">
                  {d.type === 'added' ? '+' : d.type === 'removed' ? '-' : d.type === 'modified' ? '~' : ' '}
                </span>
                <span className="flex-1 whitespace-pre-wrap break-words">
                  {d.type === 'modified' ? (
                    <>
                      <span className="line-through text-red-700 dark:text-red-300 mr-2">{d.baseText}</span>
                      <span className="text-emerald-800 dark:text-emerald-300">→ {d.compareText}</span>
                    </>
                  ) : (
                    d.compareText !== null ? d.compareText : d.baseText
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
