import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LyricsDiffView } from './LyricsDiffView';
import { 
  GitBranch, 
  Plus, 
  Trash2, 
  ShieldCheck, 
  GitCompare
} from 'lucide-react';

export const BranchManager = ({ repo, currentBranch, onSwitchBranch, userRole }) => {
  const { toast } = useToast();
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [fromBranch, setFromBranch] = useState(repo.defaultBranch || 'main');
  const [creating, setCreating] = useState(false);

  const [showCompareModal, setShowCompareModal] = useState(false);
  const [compareBase, setCompareBase] = useState(repo.defaultBranch || 'main');
  const [compareHead, setCompareHead] = useState('');
  const [compareResult, setCompareResult] = useState(null);
  const [comparing, setComparing] = useState(false);

  useEffect(() => {
    loadBranches();
  }, [repo._id]);

  const loadBranches = async () => {
    setLoading(true);
    try {
      const data = await api.getBranches(repo._id);
      setBranches(data.branches || []);
      const nonMain = data.branches.find(b => b.name !== (repo.defaultBranch || 'main'));
      if (nonMain) setCompareHead(nonMain.name);
    } catch (err) {
      console.error('Failed to load branches:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBranch = async (e) => {
    e.preventDefault();
    if (!newBranchName.trim()) return;
    setCreating(true);

    try {
      const res = await api.createBranch(repo._id, newBranchName.trim(), fromBranch);
      setShowCreateModal(false);
      setNewBranchName('');
      await loadBranches();
      toast.success(`Created branch "${res.branch.name}".`);
      if (onSwitchBranch) {
        onSwitchBranch(res.branch.name);
      }
    } catch (err) {
      toast.error('Failed to create branch: ' + err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteBranch = async (branchName) => {
    if (!confirm(`Delete branch "${branchName}"? Protected branches cannot be deleted.`)) return;

    try {
      await api.deleteBranch(repo._id, branchName);
      toast.success(`Branch "${branchName}" deleted.`);
      await loadBranches();
      if (currentBranch === branchName && onSwitchBranch) {
        onSwitchBranch(repo.defaultBranch || 'main');
      }
    } catch (err) {
      toast.error('Delete failed: ' + err.message);
    }
  };

  const handleRunCompare = async () => {
    if (!compareBase || !compareHead) return;
    setComparing(true);
    try {
      const res = await api.compareBranches(repo._id, compareBase, compareHead);
      setCompareResult(res);
    } catch (err) {
      toast.error('Comparison failed: ' + err.message);
    } finally {
      setComparing(false);
    }
  };

  const protectedList = repo.protectedBranches || ['main'];

  return (
    <div className="space-y-6">
      
      {/* Top Bar */}
      <div className="bg-[#121a15]/60 backdrop-blur-xl p-4 sm:p-5 rounded-3xl border border-white/10 shadow-soft flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
        <div className="flex items-center space-x-2">
          <GitBranch className="w-4 h-4 text-[#e89a48]" />
          <span className="font-bold uppercase text-white">
            BRANCH REGISTRY ({branches.length} BRANCHES)
          </span>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => {
              setShowCompareModal(true);
              if (compareBase && compareHead) handleRunCompare();
            }}
            className="px-3.5 py-1.5 rounded-full border border-white/15 bg-[#121a15]/60 backdrop-blur-xl hover:bg-[#221b16] text-white/85 font-medium flex items-center space-x-1.5 transition-colors shadow-sm"
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>Compare Branches</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="studio-btn-amber px-4 py-1.5 font-bold flex items-center space-x-1 shadow-sm font-sans"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span>New Branch</span>
          </button>
        </div>
      </div>

      {/* Branches Table */}
      <div className="bg-[#121a15]/60 backdrop-blur-xl rounded-3xl border border-white/10 shadow-soft overflow-hidden text-xs">
        <div className="p-4 bg-[#0b0f0d] border-b border-white/10 flex items-center justify-between font-bold uppercase text-[11px] text-white/50 font-mono">
          <span>BRANCH IDENTIFIER</span>
          <div className="flex space-x-12 pr-6">
            <span>PROTECTION</span>
            <span>CREATED BY</span>
            <span>ACTIONS</span>
          </div>
        </div>

        <div className="divide-y divide-white/10">
          {branches.map(branch => {
            const isProtected = protectedList.includes(branch.name) || branch.isProtected;
            const isCurrent = currentBranch === branch.name;

            return (
              <div 
                key={branch._id || branch.name}
                className={`p-4 flex items-center justify-between hover:bg-[#0b0f0d] transition-colors ${
 isCurrent ? 'bg-[#1a2820]/75' : 'bg-[#121a15]/60 backdrop-blur-xl'
 }`}
              >
                <div className="flex items-center space-x-3.5">
                  <div className="w-8 h-8 rounded-full bg-[#1f1814] flex items-center justify-center text-[#e89a48]">
                    <GitBranch className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-sm text-white font-mono">{branch.name}</span>
                      {isCurrent && (
                        <span className="bg-[#e89a48] text-[#0b0f0d] px-2 py-0.5 rounded-full text-[10px] font-bold font-mono">
                          CURRENT
                        </span>
                      )}
                      {branch.name === (repo.defaultBranch || 'main') && (
                        <span className="bg-[#1a1511] text-white/75 px-2 py-0.5 rounded-full text-[10px] font-mono">
                          DEFAULT
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-white/45 mt-0.5 font-mono">
                      Branched from <strong className="text-white/75">{branch.createdFromBranch || 'main'}</strong>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-10 font-mono">
                  <div>
                    {isProtected ? (
                      <span className="bg-emerald-950/60 text-emerald-300 border border-emerald-700/50 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center space-x-1">
                        <ShieldCheck className="w-3 h-3" />
                        <span>Protected</span>
                      </span>
                    ) : (
                      <span className="text-white/45 text-[10px]">Standard</span>
                    )}
                  </div>

                  <div className="text-white/65 text-[11px] min-w-24">
                    @{branch.createdBy?.username || 'vikash'}
                  </div>

                  <div className="flex items-center space-x-2">
                    {!isCurrent && (
                      <button
                        onClick={() => onSwitchBranch && onSwitchBranch(branch.name)}
                        className="px-3 py-1 rounded-full border border-white/15 bg-[#121a15]/60 backdrop-blur-xl hover:bg-[#221b16] text-[11px] font-bold text-white transition-colors"
                      >
                        Switch
                      </button>
                    )}

                    {!isProtected && branch.name !== 'main' && (
                      <button
                        onClick={() => handleDeleteBranch(branch.name)}
                        className="hover:text-rose-300 text-white/55 p-1 transition-colors"
                        title="Delete branch"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      </div>

      {/* Create Branch Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121a15]/60 backdrop-blur-xl max-w-md w-full p-6 sm:p-8 rounded-3xl shadow-player border border-white/15 space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <span className="font-bold uppercase tracking-wider text-white font-mono">
                CREATE NEW BRANCH
              </span>
              <button 
                onClick={() => setShowCreateModal(false)}
                className="text-neutral-500 hover:text-black font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateBranch} className="space-y-3.5">
              <div>
                <label className="block font-bold mb-1">BRANCH NAME *</label>
                <input
                  type="text"
                  required
                  value={newBranchName}
                  onChange={e => setNewBranchName(e.target.value)}
                  placeholder="e.g. vocals/maya-harmonies, guitar/solos"
                  className="studio-input w-full font-mono text-xs"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">BRANCH FROM</label>
                <select
                  value={fromBranch}
                  onChange={e => setFromBranch(e.target.value)}
                  className="studio-input w-full bg-[#121a15]/60 backdrop-blur-xl font-mono text-xs"
                >
                  {branches.map(b => (
                    <option key={b.name} value={b.name}>{b.name}</option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-[#120e0b] rounded-2xl border border-white/10 text-[11px] text-white/75 leading-relaxed">
                Independent workspace: you can edit lyrics and record stems without affecting the approved main version.
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={creating}
                  className="studio-btn-amber w-full py-2.5 font-bold shadow-copper text-sm"
                >
                  {creating ? 'BRANCHING WORKSPACE...' : 'CREATE BRANCH'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Compare Branches Modal */}
      {showCompareModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121a15]/60 backdrop-blur-xl max-w-2xl w-full p-6 sm:p-8 rounded-3xl shadow-player border border-white/15 space-y-4 text-xs font-sans max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <span className="font-bold uppercase tracking-wider text-white font-mono">
                BRANCH COMPARISON TOOL
              </span>
              <button 
                onClick={() => setShowCompareModal(false)}
                className="text-neutral-500 hover:text-black font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-[#120e0b] p-3.5 rounded-2xl border border-white/10">
              <div>
                <label className="block font-bold mb-1 font-mono text-[11px]">BASE BRANCH (TARGET):</label>
                <select
                  value={compareBase}
                  onChange={e => setCompareBase(e.target.value)}
                  className="studio-input w-full bg-[#121a15]/60 backdrop-blur-xl text-xs font-mono"
                >
                  {branches.map(b => (
                    <option key={b.name} value={b.name}>{b.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1 font-mono text-[11px]">HEAD BRANCH (COMPARE):</label>
                <select
                  value={compareHead}
                  onChange={e => setCompareHead(e.target.value)}
                  className="studio-input w-full bg-[#121a15]/60 backdrop-blur-xl text-xs font-mono"
                >
                  {branches.map(b => (
                    <option key={b.name} value={b.name}>{b.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <button
              onClick={handleRunCompare}
              disabled={comparing}
              className="studio-btn-primary w-full py-2.5 font-bold text-xs"
            >
              {comparing ? 'COMPUTING DIFF...' : 'RUN COMPARISON'}
            </button>

            {compareResult && (
              <div className="space-y-4 pt-2 border-t border-white/10 font-mono">
                <LyricsDiffView
                  diff={compareResult.lyricsDiff || []}
                  baseLabel={`Base: ${compareResult.base}`}
                  headLabel={`Head: ${compareResult.head}`}
                  defaultMode="split"
                  maxHeight="max-h-60"
                />

                <div className="space-y-1">
                  <span className="font-bold text-white uppercase block text-[11px]">AUDIO STEMS DELTA:</span>
                  <div className="border border-white/10 rounded-2xl p-3 bg-[#121a15]/60 backdrop-blur-xl space-y-1 text-xs">
                    <div>New Stems Added: {compareResult.trackComparison?.addedTracks?.length || 0}</div>
                    <div>Stems Modified / Takes Added: {compareResult.trackComparison?.modifiedTracks?.length || 0}</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
