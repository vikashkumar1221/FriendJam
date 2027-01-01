import React, { useState } from 'react';
import { Columns, AlignLeft } from 'lucide-react';

/**
 * Reusable GitHub-style Lyrics Diff Viewer supporting both Unified and Side-by-Side views
 * Styled in dark editorial obsidian & amber-gold to match LandingPage.
 */
export const LyricsDiffView = ({ diff = [], baseLabel = 'Base', headLabel = 'Head', defaultMode = 'split', maxHeight = 'max-h-72' }) => {
  const [mode, setMode] = useState(defaultMode);

  if (!diff || diff.length === 0) {
    return (
      <div className="p-4 border border-white/10 rounded-2xl bg-[#0b0f0d] text-white/45 text-xs font-mono">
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
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.1em]">
        <div className="flex items-center space-x-2">
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 font-bold">
            +{stats.added} added
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-rose-950/70 border border-rose-700/50 text-rose-300 font-bold">
            -{stats.removed} removed
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-950/70 border border-amber-700/50 text-amber-300 font-bold">
            ~{stats.modified} modified
          </span>
        </div>

        <div className="inline-flex rounded-full border border-white/15 overflow-hidden bg-[#121a15]/60 backdrop-blur-xl p-0.5">
          <button
            type="button"
            onClick={() => setMode('split')}
            className={`px-3 py-1 rounded-full flex items-center space-x-1 transition-colors cursor-pointer ${mode === 'split' ? 'bg-[#e89a48] text-[#0b0f0d] font-bold' : 'text-white/60 hover:text-white'}`}
          >
            <Columns className="w-3 h-3" />
            <span>Split</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('unified')}
            className={`px-3 py-1 rounded-full flex items-center space-x-1 transition-colors cursor-pointer ${mode === 'unified' ? 'bg-[#e89a48] text-[#0b0f0d] font-bold' : 'text-white/60 hover:text-white'}`}
          >
            <AlignLeft className="w-3 h-3" />
            <span>Unified</span>
          </button>
        </div>
      </div>

      <div className={`${maxHeight} overflow-y-auto border border-white/10 rounded-2xl font-mono text-[11px] bg-[#0b0f0d]`}>
        {mode === 'split' ? (
          <div className="min-w-[520px]">
            <div className="grid grid-cols-2 border-b border-white/10 bg-[#121a15]/60 backdrop-blur-xl text-[10px] font-bold uppercase tracking-[0.14em] text-[#e89a48] sticky top-0 z-10">
              <div className="px-3 py-2 border-r border-white/10 truncate">{baseLabel}</div>
              <div className="px-3 py-2 truncate">{headLabel}</div>
            </div>
            <div className="divide-y divide-white/5">
              {diff.map((d, idx) => {
                const leftCls =
                  d.type === 'removed' ? 'bg-rose-950/45 text-rose-200 line-through' :
                  d.type === 'modified' ? 'bg-amber-950/35 text-amber-200' :
                  d.type === 'added' ? 'bg-white/[0.02] text-white/25' :
                  'text-white/70';
                const rightCls =
                  d.type === 'added' ? 'bg-emerald-950/45 text-emerald-200 font-medium' :
                  d.type === 'modified' ? 'bg-emerald-950/35 text-emerald-200 font-medium' :
                  d.type === 'removed' ? 'bg-white/[0.02] text-white/25' :
                  'text-white/70';

                return (
                  <div key={idx} className="grid grid-cols-2">
                    <div className={`px-2.5 py-1.5 border-r border-white/5 flex items-start space-x-2 ${leftCls}`}>
                      <span className="w-5 text-[10px] opacity-45 select-none text-right shrink-0">{d.baseLineNo ?? ''}</span>
                      <span className="whitespace-pre-wrap break-words flex-1">{d.baseText ?? ''}</span>
                    </div>
                    <div className={`px-2.5 py-1.5 flex items-start space-x-2 ${rightCls}`}>
                      <span className="w-5 text-[10px] opacity-45 select-none text-right shrink-0">{d.compareLineNo ?? ''}</span>
                      <span className="whitespace-pre-wrap break-words flex-1">{d.compareText ?? ''}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {diff.map((d, idx) => (
              <div
                key={idx}
                className={`px-3 py-1.5 flex items-start space-x-2 ${
                  d.type === 'added' ? 'bg-emerald-950/45 text-emerald-200 font-medium' :
                  d.type === 'removed' ? 'bg-rose-950/45 text-rose-200 line-through' :
                  d.type === 'modified' ? 'bg-amber-950/40 text-amber-200 font-medium' :
                  'text-white/70'
                }`}
              >
                <span className="w-4 font-bold select-none text-center shrink-0">
                  {d.type === 'added' ? '+' : d.type === 'removed' ? '-' : d.type === 'modified' ? '~' : ' '}
                </span>
                <span className="flex-1 whitespace-pre-wrap break-words">
                  {d.type === 'modified' ? (
                    <>
                      <span className="line-through text-rose-300 mr-2">{d.baseText}</span>
                      <span className="text-emerald-300">→ {d.compareText}</span>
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
