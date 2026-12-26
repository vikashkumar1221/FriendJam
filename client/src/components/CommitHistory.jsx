import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LyricsDiffView } from './LyricsDiffView';
import {
  GitCommit,
  GitMerge,
  GitCompare,
  Music,
  RefreshCw,
  MessageSquare,
  RotateCcw,
  History,
  Send
} from 'lucide-react';

const BRANCH_COLORS = ['#a84c26', '#2563eb', '#059669', '#7c3aed', '#d97706', '#0d9488', '#db2777'];

/**
 * Interactive SVG Git-style commit graph + Arbitrary Version Compare + Commit Inspector + Comments
 */
export const CommitHistory = ({ repo, currentBranch, userRole }) => {
  const { toast } = useToast();
  const [graphCommits, setGraphCommits] = useState([]);
  const [branches, setBranches] = useState([]);
  const [branchFilter, setBranchFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const [selectedCommit, setSelectedCommit] = useState(null);
  const [commitDetails, setCommitDetails] = useState(null);
  const [inspecting, setInspecting] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Arbitrary two-commit comparison
  const [compareBaseHash, setCompareBaseHash] = useState('');
  const [compareHeadHash, setCompareHeadHash] = useState('');
  const [compareResult, setCompareResult] = useState(null);
  const [comparing, setComparing] = useState(false);

  // Commit comments
  const [commitComments, setCommitComments] = useState([]);
  const [commentInput, setCommentInput] = useState('');

  useEffect(() => {
    loadGraph();
  }, [repo._id, currentBranch]);

  const loadGraph = async () => {
    setLoading(true);
    try {
      const data = await api.getCommitGraph(repo._id);
      setGraphCommits(data.commits || []);
      setBranches(data.branches || []);
      if (data.commits?.length >= 2) {
        setCompareBaseHash(prev => prev || data.commits[data.commits.length - 1].commitHash);
        setCompareHeadHash(prev => prev || data.commits[0].commitHash);
      }
    } catch (err) {
      toast.error('Failed to load commit graph: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const branchColorMap = useMemo(() => {
    const map = {};
    const names = Array.from(new Set([repo.defaultBranch || 'main', ...branches.map(b => b.name), ...graphCommits.map(c => c.branch)]));
    names.forEach((n, idx) => {
      map[n] = BRANCH_COLORS[idx % BRANCH_COLORS.length];
    });
    return map;
  }, [branches, graphCommits, repo.defaultBranch]);

  const visibleCommits = useMemo(() => {
    if (branchFilter === 'all') return graphCommits;
    return graphCommits.filter(c => c.branch === branchFilter);
  }, [graphCommits, branchFilter]);

  // Compute lane layout for SVG DAG
  const graphLayout = useMemo(() => {
    const laneNames = Array.from(new Set([repo.defaultBranch || 'main', ...visibleCommits.map(c => c.branch)]));
    const laneIndex = new Map(laneNames.map((n, i) => [n, i]));
    const rowHeight = 68;
    const laneGap = 24;
    const padX = 18;
    const hashToPos = new Map();

    const nodes = visibleCommits.map((c, rowIdx) => {
      const lane = laneIndex.get(c.branch) ?? 0;
      const x = padX + lane * laneGap;
      const y = rowIdx * rowHeight + rowHeight / 2;
      hashToPos.set(c._id, { x, y, lane, branch: c.branch });
      hashToPos.set(c.commitHash, { x, y, lane, branch: c.branch });
      return { commit: c, x, y, lane, color: branchColorMap[c.branch] || '#a84c26' };
    });

    const edges = [];
    nodes.forEach(node => {
      (node.commit.parentCommits || []).forEach((p) => {
        const pid = typeof p === 'object' ? (p._id || p.commitHash) : p;
        const target = hashToPos.get(pid);
        if (target) {
          edges.push({
            from: node,
            to: target,
            color: node.commit.parentCommits.length > 1 && target.branch !== node.commit.branch
              ? (branchColorMap[target.branch] || node.color)
              : node.color
          });
        }
      });
    });

    const width = Math.max(56, padX * 2 + (laneNames.length - 1) * laneGap + 14);
    const height = Math.max(rowHeight, nodes.length * rowHeight);
    return { nodes, edges, width, height, rowHeight };
  }, [visibleCommits, branchColorMap, repo.defaultBranch]);

  const handleInspectCommit = async (commit) => {
    setSelectedCommit(commit);
    setCompareResult(null);
    setInspecting(true);
    try {
      const [details, cmts] = await Promise.all([
        api.getCommit(repo._id, commit.commitHash),
        api.getComments(repo._id, { resourceType: 'commit', resourceId: commit.commitHash })
      ]);
      setCommitDetails(details);
      setCommitComments(cmts.comments || []);
    } catch (err) {
      toast.error('Failed to load commit details: ' + err.message);
    } finally {
      setInspecting(false);
    }
  };

  const handleCompareSelected = async () => {
    if (!compareBaseHash || !compareHeadHash) return;
    setComparing(true);
    try {
      const res = await api.compareCommits(repo._id, compareBaseHash, compareHeadHash);
      setCompareResult(res);
      setSelectedCommit(null);
    } catch (err) {
      toast.error('Compare failed: ' + err.message);
    } finally {
      setComparing(false);
    }
  };

  const handleRevertCommit = async (commitHash) => {
    if (!confirm(`Revert commit [${commitHash}]? This safely records a new revert commit restoring the parent lyrics and stems.`)) return;
    setActionLoading(true);
    try {
      const res = await api.revertCommit(repo._id, commitHash);
      toast.success(res.message);
      setSelectedCommit(null);
      await loadGraph();
    } catch (err) {
      toast.error('Revert failed: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRestoreCommit = async (commitHash) => {
    if (!confirm(`Restore branch "${currentBranch}" to commit [${commitHash}]? This records a new restore commit without deleting history.`)) return;
    setActionLoading(true);
    try {
      const res = await api.restoreCommit(repo._id, commitHash, currentBranch);
      toast.success(res.message);
      setSelectedCommit(null);
      await loadGraph();
    } catch (err) {
      toast.error('Restore failed: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!commentInput.trim() || !selectedCommit) return;
    try {
      const res = await api.postComment(repo._id, {
        resourceType: 'commit',
        resourceId: selectedCommit.commitHash,
        content: commentInput.trim()
      });
      setCommitComments(prev => [...prev, res.comment]);
      setCommentInput('');
      toast.success('Comment added to commit.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const canModify = ['contributor', 'maintainer', 'owner'].includes(userRole);

  return (
    <div className="space-y-6">
      {/* Header & Compare Any Two Versions Bar */}
      <div className="bg-white dark:bg-[#1e1714] p-4 sm:p-5 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] shadow-soft space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 font-mono">
            <GitCommit className="w-4 h-4 text-[#a84c26]" />
            <span className="font-bold text-[#1c1e21] dark:text-[#f3e9dc] uppercase">
              INTERACTIVE VERSION GRAPH ({visibleCommits.length} COMMITS)
            </span>
            <select
              value={branchFilter}
              onChange={e => setBranchFilter(e.target.value)}
              className="studio-input py-1 px-2.5 text-[11px] font-mono"
            >
              <option value="all">All Branches ({graphCommits.length})</option>
              {branches.map(b => (
                <option key={b.name} value={b.name}>{b.name}</option>
              ))}
            </select>
          </div>

          <button
            onClick={loadGraph}
            className="text-[#a84c26] dark:text-[#d9a066] hover:underline font-bold font-mono inline-flex items-center space-x-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>REFRESH</span>
          </button>
        </div>

        {/* Select and compare ANY two versions */}
        {graphCommits.length >= 2 && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#ece8e1] dark:border-[#3c2d25] font-mono">
            <GitCompare className="w-4 h-4 text-[#a67c52] shrink-0" />
            <span className="text-[11px] text-[#6e5a4a] dark:text-[#b8a596]">Compare</span>
            <select
              value={compareBaseHash}
              onChange={e => setCompareBaseHash(e.target.value)}
              className="studio-input py-1.5 px-2 text-[11px] max-w-[200px]"
            >
              {graphCommits.map(c => (
                <option key={`base-${c.commitHash}`} value={c.commitHash}>
                  [{c.commitHash}] {c.branch} — {c.message.slice(0, 24)}
                </option>
              ))}
            </select>
            <span className="text-[#8c9099]">→</span>
            <select
              value={compareHeadHash}
              onChange={e => setCompareHeadHash(e.target.value)}
              className="studio-input py-1.5 px-2 text-[11px] max-w-[200px]"
            >
              {graphCommits.map(c => (
                <option key={`head-${c.commitHash}`} value={c.commitHash}>
                  [{c.commitHash}] {c.branch} — {c.message.slice(0, 24)}
                </option>
              ))}
            </select>
            <button
              onClick={handleCompareSelected}
              disabled={comparing || !compareBaseHash || !compareHeadHash}
              className="studio-btn-amber px-3.5 py-1.5 text-[11px] font-bold"
            >
              {comparing ? 'Comparing...' : 'Compare Versions'}
            </button>
          </div>
        )}

        {/* Branch color legend */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {Object.entries(branchColorMap).map(([name, color]) => (
            <button
              key={name}
              onClick={() => setBranchFilter(branchFilter === name ? 'all' : name)}
              className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono border transition-all ${
                branchFilter === name
                  ? 'border-[#5c4034] bg-[#5c4034] text-[#f3e9dc] font-bold'
                  : 'border-[#dfd3c3] dark:border-[#3c2d25] bg-[#fbf7f2] dark:bg-[#261d19] text-[#5c4034] dark:text-[#d8c7b8]'
              }`}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
              <span>{name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Commit Graph + Inspector Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Visual SVG Graph Timeline */}
        <div className="lg:col-span-6 bg-white dark:bg-[#1e1714] rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] shadow-soft overflow-hidden">
          {loading ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-14 rounded-2xl bg-[#f3e9dc]/60 dark:bg-[#2a201b] animate-pulse" />
              ))}
            </div>
          ) : visibleCommits.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#7a7e85] space-y-2">
              <History className="w-7 h-7 mx-auto opacity-40" />
              <p>No commits recorded for this filter yet.</p>
            </div>
          ) : (
            <div className="flex overflow-x-auto">
              {/* SVG Lane Graph */}
              <svg
                width={graphLayout.width}
                height={graphLayout.height}
                className="shrink-0 bg-[#fbfaf8] dark:bg-[#181210] border-r border-[#ece8e1] dark:border-[#2c221d]"
              >
                {graphLayout.edges.map((e, i) => {
                  const midY = (e.from.y + e.to.y) / 2;
                  const d = e.from.x === e.to.x
                    ? `M ${e.from.x} ${e.from.y} L ${e.to.x} ${e.to.y}`
                    : `M ${e.from.x} ${e.from.y} C ${e.from.x} ${midY}, ${e.to.x} ${midY}, ${e.to.x} ${e.to.y}`;
                  return (
                    <path
                      key={i}
                      d={d}
                      fill="none"
                      stroke={e.color}
                      strokeWidth="2.5"
                      strokeOpacity="0.8"
                    />
                  );
                })}
                {graphLayout.nodes.map((n, i) => {
                  const isMerge = (n.commit.parentCommits || []).length > 1;
                  const isSelected = selectedCommit?.commitHash === n.commit.commitHash;
                  return (
                    <g
                      key={i}
                      className="cursor-pointer"
                      onClick={() => handleInspectCommit(n.commit)}
                    >
                      {isSelected && (
                        <circle cx={n.x} cy={n.y} r="10" fill={n.color} fillOpacity="0.2" />
                      )}
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={isMerge ? 6.5 : 5}
                        fill={isMerge ? '#ffffff' : n.color}
                        stroke={n.color}
                        strokeWidth={isMerge ? 3 : 2}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Commit Rows aligned to SVG rowHeight */}
              <div className="flex-1 min-w-[260px] divide-y divide-[#ece8e1] dark:divide-[#2c221d]">
                {graphLayout.nodes.map((n) => {
                  const commit = n.commit;
                  const isSelected = selectedCommit?.commitHash === commit.commitHash;
                  const isMerge = (commit.parentCommits || []).length > 1;

                  return (
                    <div
                      key={commit._id || commit.commitHash}
                      onClick={() => handleInspectCommit(commit)}
                      style={{ height: `${graphLayout.rowHeight}px` }}
                      className={`px-3.5 py-2 cursor-pointer transition-colors flex flex-col justify-center ${
                        isSelected
                          ? 'bg-[#fff7ed] dark:bg-[#2f231d]'
                          : 'hover:bg-[#fbfaf8] dark:hover:bg-[#241b17]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                        <div className="flex items-center space-x-1.5 min-w-0">
                          <span
                            className="px-1.5 py-0.5 rounded font-bold text-white shrink-0"
                            style={{ backgroundColor: n.color }}
                          >
                            {commit.commitHash}
                          </span>
                          <span className="truncate text-[#6e5a4a] dark:text-[#c7b3a1] font-semibold">
                            {commit.branch}
                          </span>
                          {isMerge && (
                            <GitMerge className="w-3 h-3 text-purple-600 shrink-0" title="Merge commit" />
                          )}
                        </div>
                        <span className="text-[#8c9099] shrink-0">
                          {new Date(commit.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </span>
                      </div>

                      <p className="font-bold text-xs text-[#1c1e21] dark:text-[#f3e9dc] truncate mt-0.5">
                        {commit.message.split('\n')[0]}
                      </p>

                      <div className="flex items-center justify-between text-[10px] font-mono text-[#8c9099] mt-0.5">
                        <span>@{commit.author?.username || 'musician'}</span>
                        <div className="flex items-center space-x-1">
                          {commit.changes?.lyricsChanged && (
                            <span className="bg-[#f0ede6] dark:bg-[#2c221d] px-1.5 rounded text-[#5c4034] dark:text-[#d8c7b8]">lyrics</span>
                          )}
                          {(commit.changes?.addedTakes?.length > 0 || commit.snapshot?.tracks?.length > 0) && (
                            <span className="bg-[#ffedd5] dark:bg-amber-950/60 px-1.5 rounded text-[#9a3412] dark:text-amber-300">
                              {commit.snapshot?.tracks?.length || commit.changes?.addedTakes?.length} stems
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCompareHeadHash(commit.commitHash);
                              toast.info(`Selected [${commit.commitHash}] as comparison head.`);
                            }}
                            className="hover:underline text-[#a84c26] dark:text-[#d9a066] ml-1"
                          >
                            Diff
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Commit Inspector OR Arbitrary Two-Commit Comparison */}
        <div className="lg:col-span-6 space-y-4">
          {compareResult ? (
            <div className="bg-white dark:bg-[#1e1714] p-6 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] shadow-soft space-y-4 text-xs sticky top-20">
              <div className="flex items-center justify-between border-b border-[#ece8e1] dark:border-[#3c2d25] pb-3">
                <div>
                  <span className="font-bold font-mono uppercase text-[#1c1e21] dark:text-[#f3e9dc] block">
                    COMPARE [{compareResult.baseCommit.commitHash}] → [{compareResult.headCommit.commitHash}]
                  </span>
                  <span className="text-[11px] font-mono text-[#8c9099]">
                    {compareResult.baseCommit.branch} vs {compareResult.headCommit.branch}
                  </span>
                </div>
                <button
                  onClick={() => setCompareResult(null)}
                  className="text-[#8c9099] hover:text-[#5c4034] dark:hover:text-white font-bold"
                >
                  Close
                </button>
              </div>

              <LyricsDiffView
                diff={compareResult.lyricsDiff}
                baseLabel={`Base [${compareResult.baseCommit.commitHash}]`}
                headLabel={`Head [${compareResult.headCommit.commitHash}]`}
                defaultMode="split"
              />

              <div className="space-y-1.5 pt-2 border-t border-[#ece8e1] dark:border-[#3c2d25] font-mono text-[11px]">
                <span className="font-bold uppercase text-[#5c4034] dark:text-[#f3e9dc] block">AUDIO STEMS DELTA</span>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300">
                    +{compareResult.trackComparison?.addedTracks?.length || 0} Added
                  </span>
                  <span className="px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300">
                    ~{compareResult.trackComparison?.modifiedTracks?.length || 0} Modified
                  </span>
                  <span className="px-2.5 py-1 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-300">
                    -{compareResult.trackComparison?.removedTracks?.length || 0} Removed
                  </span>
                </div>
              </div>
            </div>
          ) : selectedCommit ? (
            <div className="bg-white dark:bg-[#1e1714] p-6 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] shadow-soft space-y-4 text-xs sticky top-20">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ece8e1] dark:border-[#3c2d25] pb-3">
                <div>
                  <span className="font-bold uppercase tracking-wider text-[#1c1e21] dark:text-[#f3e9dc] font-mono block">
                    COMMIT [{selectedCommit.commitHash}]
                  </span>
                  <span className="text-[11px] text-[#8c9099] font-mono">
                    {new Date(selectedCommit.createdAt).toLocaleString()}
                  </span>
                </div>

                {canModify && (
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleRevertCommit(selectedCommit.commitHash)}
                      disabled={actionLoading}
                      className="px-3 py-1.5 rounded-full border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold inline-flex items-center space-x-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Revert</span>
                    </button>
                    <button
                      onClick={() => handleRestoreCommit(selectedCommit.commitHash)}
                      disabled={actionLoading}
                      className="studio-btn-amber px-3.5 py-1.5 text-xs font-bold"
                    >
                      Restore Here
                    </button>
                  </div>
                )}
              </div>

              <div className="bg-[#f8f5ee] dark:bg-[#261d19] p-3.5 rounded-2xl border border-[#ece8e1] dark:border-[#3c2d25] space-y-1">
                <span className="text-[10px] text-[#7a7e85] font-bold font-mono block">COMMIT MESSAGE</span>
                <p className="font-bold text-sm text-[#1c1e21] dark:text-[#f3e9dc] whitespace-pre-wrap">
                  {selectedCommit.message}
                </p>
                <div className="text-[10px] text-[#7a7e85] font-mono pt-1">
                  AUTHOR: @{selectedCommit.author?.username} ({selectedCommit.author?.displayName}) • BRANCH: {selectedCommit.branch}
                </div>
              </div>

              {inspecting ? (
                <div className="h-32 rounded-2xl bg-[#f3e9dc]/50 dark:bg-[#261d19] animate-pulse" />
              ) : (
                <LyricsDiffView
                  diff={commitDetails?.lyricsDiff || []}
                  baseLabel={commitDetails?.parentCommit ? `Parent [${commitDetails.parentCommit.commitHash}]` : 'Empty Base'}
                  headLabel={`This Commit [${selectedCommit.commitHash}]`}
                  defaultMode="split"
                />
              )}

              {selectedCommit.snapshot?.tracks?.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-[#1c1e21] dark:text-[#f3e9dc] uppercase text-[11px] font-mono block">
                    AUDIO STEMS SNAPSHOT ({selectedCommit.snapshot.tracks.length})
                  </span>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {selectedCommit.snapshot.tracks.map((t, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl border border-[#e8e4dc] dark:border-[#3c2d25] bg-[#fbf7f2] dark:bg-[#241b17] flex items-center justify-between text-xs">
                        <div className="flex items-center space-x-2">
                          <Music className="w-3.5 h-3.5 text-[#a84c26]" />
                          <span className="font-bold text-[#1c1e21] dark:text-[#f3e9dc]">{t.trackName}</span>
                        </div>
                        <span className="bg-[#f0ede6] dark:bg-[#332721] text-[#4a4d54] dark:text-[#d8c7b8] px-2 py-0.5 rounded-full text-[10px] font-mono">
                          {t.label || `Take ${t.takeNumber}`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Commit Comments Discussion */}
              <div className="pt-3 border-t border-[#ece8e1] dark:border-[#3c2d25] space-y-2.5">
                <div className="flex items-center space-x-1.5 font-mono font-bold text-[11px] text-[#5c4034] dark:text-[#f3e9dc]">
                  <MessageSquare className="w-3.5 h-3.5 text-[#a84c26]" />
                  <span>COMMIT NOTES ({commitComments.length})</span>
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {commitComments.length === 0 ? (
                    <p className="text-[#8c9099] text-[11px]">No comments on this commit yet.</p>
                  ) : (
                    commitComments.map(c => (
                      <div key={c._id} className="p-2.5 rounded-xl bg-[#fbf7f2] dark:bg-[#241b17] border border-[#e8e4dc] dark:border-[#3c2d25] text-[11px]">
                        <div className="flex justify-between font-bold text-[#1c1e21] dark:text-[#f3e9dc]">
                          <span>@{c.author?.username}</span>
                          <span className="font-mono text-[10px] text-[#8c9099]">{new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <p className="text-[#4b4f57] dark:text-[#c9b8aa] mt-0.5">{c.content}</p>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={handlePostComment} className="flex space-x-2">
                  <input
                    type="text"
                    value={commentInput}
                    onChange={e => setCommentInput(e.target.value)}
                    placeholder="Comment on this commit..."
                    className="studio-input flex-1 text-xs py-1.5"
                  />
                  <button type="submit" className="studio-btn-primary px-3 py-1.5 text-xs inline-flex items-center space-x-1">
                    <Send className="w-3 h-3" />
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#1e1714] p-12 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] text-center text-xs text-[#7a7e85] shadow-soft space-y-2">
              <GitCommit className="w-8 h-8 mx-auto opacity-40" />
              <p className="font-bold text-[#5c4034] dark:text-[#f3e9dc]">Inspect any version or compare two commits</p>
              <p>Click any node on the interactive branch graph to view its split lyrics diff, audio stem snapshot, or safely restore/revert.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
