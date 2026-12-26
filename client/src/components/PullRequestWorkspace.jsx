import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LyricsDiffView } from './LyricsDiffView';
import {
  GitPullRequest,
  CheckCircle,
  XCircle,
  AlertTriangle,
  GitMerge,
  Plus,
  Check,
  Sparkles
} from 'lucide-react';

export const PullRequestWorkspace = ({ repo, userRole }) => {
  const { toast } = useToast();
  const [prs, setPrs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activePR, setActivePR] = useState(null);
  const [prDetails, setPrDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState('open');

  const [showNewPRModal, setShowNewPRModal] = useState(false);
  const [branches, setBranches] = useState([]);
  const [newPRData, setNewPRData] = useState({
    title: '',
    description: '',
    sourceBranch: '',
    targetBranch: repo.defaultBranch || 'main'
  });
  const [submittingPR, setSubmittingPR] = useState(false);

  const [reviewNote, setReviewNote] = useState('');
  const [prComments, setPrComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Conflict resolver modal for PR
  const [showConflictModal, setShowConflictModal] = useState(false);
  const [resolvedText, setResolvedText] = useState('');
  const [aiAssisting, setAiAssisting] = useState(false);

  useEffect(() => {
    loadPullRequests();
    loadBranches();
  }, [repo._id, filterStatus]);

  const loadPullRequests = async () => {
    setLoading(true);
    try {
      const data = await api.getPullRequests(repo._id, filterStatus);
      setPrs(data.pullRequests || []);
    } catch (err) {
      toast.error('Failed to load pull requests: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadBranches = async () => {
    try {
      const data = await api.getBranches(repo._id);
      setBranches(data.branches || []);
      const nonMain = (data.branches || []).find(b => b.name !== (repo.defaultBranch || 'main'));
      if (nonMain) {
        setNewPRData(prev => ({ ...prev, sourceBranch: prev.sourceBranch || nonMain.name }));
      }
    } catch {
      // ignore
    }
  };

  const openPRDetails = async (pr) => {
    setActivePR(pr);
    setDetailsLoading(true);
    try {
      const [data, commentsData] = await Promise.all([
        api.getPullRequest(repo._id, pr.prNumber),
        api.getComments(repo._id, { resourceType: 'pull_request', resourceId: String(pr.prNumber) })
      ]);
      setPrDetails(data);
      setActivePR(data.pullRequest || pr);
      setPrComments(commentsData.comments || []);
    } catch (err) {
      toast.error('Failed to load pull request: ' + err.message);
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleCreatePR = async (e) => {
    e.preventDefault();
    if (!newPRData.title.trim() || !newPRData.sourceBranch) return;
    setSubmittingPR(true);

    try {
      const res = await api.createPullRequest(repo._id, newPRData);
      setShowNewPRModal(false);
      setNewPRData({ title: '', description: '', sourceBranch: '', targetBranch: repo.defaultBranch || 'main' });
      toast.success(`Pull Request #${res.pullRequest.prNumber} opened!`);
      await loadPullRequests();
      openPRDetails(res.pullRequest);
    } catch (err) {
      toast.error('Failed to open pull request: ' + err.message);
    } finally {
      setSubmittingPR(false);
    }
  };

  const handleSubmitReview = async (status) => {
    if (!activePR) return;
    setActionLoading(true);
    try {
      const res = await api.submitReview(repo._id, activePR.prNumber, status, reviewNote);
      toast.success(res.message);
      setReviewNote('');
      await openPRDetails(res.pullRequest);
    } catch (err) {
      toast.error('Review failed: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleMergePR = async () => {
    if (!activePR) return;
    if (!confirm(`Merge PR #${activePR.prNumber} into ${activePR.targetBranch}? Stems and lyrics will be safely combined.`)) return;

    setActionLoading(true);
    try {
      const res = await api.mergePullRequest(repo._id, activePR.prNumber);
      toast.success(res.message);
      await loadPullRequests();
      await openPRDetails(res.pullRequest);
    } catch (err) {
      toast.error('Merge failed: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleClosePR = async () => {
    if (!activePR) return;
    if (!confirm(`Close PR #${activePR.prNumber} without merging?`)) return;

    setActionLoading(true);
    try {
      const res = await api.closePullRequest(repo._id, activePR.prNumber);
      toast.info(res.message);
      await loadPullRequests();
      await openPRDetails(res.pullRequest);
    } catch (err) {
      toast.error('Close failed: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenConflictResolver = () => {
    setResolvedText(prDetails?.conflictPreview || prDetails?.sourceLyricsText || '');
    setShowConflictModal(true);
  };

  const handleAiResolve = async () => {
    setAiAssisting(true);
    try {
      const res = await api.aiResolveConflict({
        base: prDetails?.baseLyricsText || '',
        current: prDetails?.targetLyricsText || '',
        incoming: prDetails?.sourceLyricsText || ''
      });
      setResolvedText(res.resolvedText);
      toast.success(`Conflict blended via ${res.source}.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAiAssisting(false);
    }
  };

  const handleSaveResolvedPR = async () => {
    setActionLoading(true);
    try {
      await api.resolvePullRequestConflict(repo._id, activePR.prNumber, resolvedText);
      setShowConflictModal(false);
      toast.success('Conflicts resolved! Ready to merge.');
      await loadPullRequests();
      await openPRDetails(activePR);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handlePostPRComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !activePR) return;

    try {
      const res = await api.postComment(repo._id, {
        resourceType: 'pull_request',
        resourceId: String(activePR.prNumber),
        content: newComment.trim()
      });
      setPrComments(prev => [...prev, res.comment]);
      setNewComment('');
    } catch (err) {
      toast.error('Failed to post comment: ' + err.message);
    }
  };

  // FIXED: read from prDetails.pullRequest.diffSummary (was prDetails.diffSummary!)
  const hasConflicts = Boolean(prDetails?.pullRequest?.diffSummary?.hasConflicts ?? activePR?.diffSummary?.hasConflicts);
  const canCreate = ['contributor', 'maintainer', 'owner'].includes(userRole);
  const canReview = ['reviewer', 'maintainer', 'owner'].includes(userRole);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="bg-white dark:bg-[#1e1714] p-4 sm:p-5 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] shadow-soft flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-1.5 text-xs">
          {['open', 'merged', 'closed', 'all'].map(st => (
            <button
              key={st}
              onClick={() => { setFilterStatus(st); setActivePR(null); setPrDetails(null); }}
              className={`px-3.5 py-1.5 rounded-full uppercase font-medium transition-all ${
                filterStatus === st
                  ? 'bg-[#1c1e21] dark:bg-[#f3e9dc] text-white dark:text-[#2a1e18] shadow-sm font-bold'
                  : 'bg-[#f5f2ec] dark:bg-[#2a201b] text-[#555962] dark:text-[#c9b8aa] hover:bg-[#ede8dc]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {canCreate && (
          <button
            onClick={() => setShowNewPRModal(true)}
            className="studio-btn-amber px-4 py-2 text-xs font-bold flex items-center space-x-1.5 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span>New Pull Request</span>
          </button>
        )}
      </div>

      {/* Main PR List / Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3 text-xs">
          {loading ? (
            <div className="space-y-3">
              {[1, 2].map(i => <div key={i} className="h-28 rounded-2xl bg-[#f3e9dc]/60 dark:bg-[#2a201b] animate-pulse" />)}
            </div>
          ) : prs.length === 0 ? (
            <div className="bg-white dark:bg-[#1e1714] p-8 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] text-center space-y-2 shadow-soft">
              <GitPullRequest className="w-6 h-6 mx-auto text-[#a84c26]" />
              <p className="font-bold text-sm text-[#1c1e21] dark:text-[#f3e9dc]">No {filterStatus} pull requests found.</p>
              <p className="text-[#7a7e85] text-xs">Open a PR to propose merging lyrics or audio takes into main.</p>
            </div>
          ) : (
            prs.map(pr => {
              const isSelected = activePR?.prNumber === pr.prNumber;
              return (
                <div
                  key={pr._id}
                  onClick={() => openPRDetails(pr)}
                  className={`p-4 rounded-2xl cursor-pointer transition-all border space-y-2 shadow-sm ${
                    isSelected
                      ? 'bg-[#fff7ed] dark:bg-[#2e221c] border-[#fed7aa] dark:border-[#6e4a38] shadow-md'
                      : 'bg-white dark:bg-[#1e1714] border-[#e8e4dc] dark:border-[#3c2d25] hover:border-[#a84c26]/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1c1e21] dark:text-[#f3e9dc] font-mono">#{pr.prNumber}</span>
                    <span className={`text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full ${
                      pr.status === 'open' ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' :
                      pr.status === 'merged' ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300' :
                      'bg-[#f0ede6] dark:bg-[#2c221d] text-[#555962] dark:text-[#c9b8aa]'
                    }`}>
                      {pr.status}
                    </span>
                  </div>

                  <h4 className="font-bold text-sm sm:text-base text-[#1c1e21] dark:text-[#f3e9dc] leading-snug">{pr.title}</h4>

                  <div className="flex items-center space-x-1.5 text-[11px] text-[#7a7e85] font-mono">
                    <span className="bg-[#f0ede6] dark:bg-[#2c221d] px-2 py-0.5 rounded-md font-semibold text-[#1c1e21] dark:text-[#f3e9dc]">{pr.sourceBranch}</span>
                    <span>→</span>
                    <span className="bg-[#f0ede6] dark:bg-[#2c221d] px-2 py-0.5 rounded-md font-semibold text-[#1c1e21] dark:text-[#f3e9dc]">{pr.targetBranch}</span>
                  </div>

                  {pr.diffSummary?.hasConflicts && (
                    <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-1.5 rounded-xl text-red-800 dark:text-red-200 font-bold text-[10px] flex items-center space-x-1">
                      <AlertTriangle className="w-3 h-3 text-red-600" />
                      <span>Unresolved Conflicts</span>
                    </div>
                  )}

                  <div className="text-[10px] text-[#8c9099] pt-1 border-t border-[#ece8e1] dark:border-[#2c221d] flex justify-between font-mono">
                    <span>@{pr.author?.username}</span>
                    <span>{new Date(pr.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7">
          {activePR ? (
            <div className="bg-white dark:bg-[#1e1714] p-6 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] shadow-soft space-y-5 text-xs">
              <div className="border-b border-[#ece8e1] dark:border-[#3c2d25] pb-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 font-mono">
                    <span className="bg-[#1c1e21] text-[#f5be57] font-bold px-2.5 py-0.5 rounded-md">PR #{activePR.prNumber}</span>
                    <span className={`text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full ${
                      activePR.status === 'open' ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' :
                      activePR.status === 'merged' ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300' :
                      'bg-[#f0ede6] dark:bg-[#2c221d] text-[#555962] dark:text-[#c9b8aa]'
                    }`}>
                      {activePR.status}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#8c9099] font-mono">{new Date(activePR.createdAt).toLocaleString()}</span>
                </div>

                <h3 className="font-bold text-xl sm:text-2xl text-[#1c1e21] dark:text-[#f3e9dc]">{activePR.title}</h3>

                <div className="flex items-center space-x-2 font-mono">
                  <span className="text-[#7a7e85]">Merge</span>
                  <span className="bg-[#f0ede6] dark:bg-[#2c221d] px-2 py-0.5 rounded-md font-semibold text-[#1c1e21] dark:text-[#f3e9dc]">{activePR.sourceBranch}</span>
                  <span>into</span>
                  <span className="bg-[#f0ede6] dark:bg-[#2c221d] px-2 py-0.5 rounded-md font-semibold text-[#1c1e21] dark:text-[#f3e9dc]">{activePR.targetBranch}</span>
                </div>
              </div>

              <div className="bg-[#f8f5ee] dark:bg-[#261d19] p-4 rounded-2xl border border-[#ece8e1] dark:border-[#3c2d25] space-y-1">
                <span className="font-bold text-[10px] text-[#7a7e85] uppercase font-mono block">PROPOSED CHANGES & NOTES</span>
                <p className="text-sm text-[#3a3d44] dark:text-[#d8c7b8] leading-relaxed">{activePR.description || 'No detailed description provided.'}</p>
                <div className="text-[10px] text-[#7a7e85] font-mono pt-1">
                  BY @{activePR.author?.username} ({activePR.author?.displayName})
                </div>
              </div>

              {/* Live Diff & Conflict Status */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold border-b border-[#ece8e1] dark:border-[#3c2d25] pb-1.5 font-mono">
                  <span className="text-xs text-[#1c1e21] dark:text-[#f3e9dc]">DIFF & IMPACT ANALYSIS</span>
                  <div className="flex items-center space-x-2 text-[10px]">
                    {hasConflicts ? (
                      <>
                        <span className="bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-200 border border-red-300 dark:border-red-900 px-2.5 py-0.5 rounded-full font-bold inline-flex items-center space-x-1">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Conflict Detected</span>
                        </span>
                        {activePR.status === 'open' && canCreate && (
                          <button
                            onClick={handleOpenConflictResolver}
                            className="px-2.5 py-0.5 rounded-full bg-[#5c4034] text-[#f3e9dc] font-bold hover:opacity-90"
                          >
                            Resolve Conflicts
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-900 px-2.5 py-0.5 rounded-full font-bold inline-flex items-center space-x-1">
                        <Check className="w-3 h-3" />
                        <span>Able to Merge Cleanly</span>
                      </span>
                    )}
                  </div>
                </div>

                {detailsLoading ? (
                  <div className="h-32 rounded-2xl bg-[#f3e9dc]/50 dark:bg-[#261d19] animate-pulse" />
                ) : (
                  <LyricsDiffView
                    diff={prDetails?.lyricsDiff || []}
                    baseLabel={`Target: ${activePR.targetBranch}`}
                    headLabel={`Source: ${activePR.sourceBranch}`}
                    defaultMode="split"
                    maxHeight="max-h-60"
                  />
                )}

                {prDetails?.trackComparison && (
                  <div className="border border-[#e8e4dc] dark:border-[#3c2d25] rounded-2xl p-3 bg-[#fbf7f2] dark:bg-[#241b17] space-y-1 text-xs font-mono">
                    <span className="text-[10px] font-bold text-[#7a7e85] block">AUDIO STEMS DELTA:</span>
                    {prDetails.trackComparison.addedTracks?.length > 0 && (
                      <div className="text-emerald-700 dark:text-emerald-300 font-bold">
                        + New Stems: {prDetails.trackComparison.addedTracks.map(t => t.trackName).join(', ')}
                      </div>
                    )}
                    {prDetails.trackComparison.modifiedTracks?.length > 0 && (
                      <div className="text-blue-700 dark:text-blue-300 font-bold">
                        ~ Updated Takes: {prDetails.trackComparison.modifiedTracks.map(t => `${t.trackName} (${t.sourceTakesCount} takes)`).join(', ')}
                      </div>
                    )}
                    {prDetails.trackComparison.addedTracks?.length === 0 && prDetails.trackComparison.modifiedTracks?.length === 0 && (
                      <div className="text-[#7a7e85]">Audio track configurations match.</div>
                    )}
                  </div>
                )}
              </div>

              {/* Reviews */}
              <div className="border-t border-[#ece8e1] dark:border-[#3c2d25] pt-3.5 space-y-3">
                <span className="font-bold uppercase tracking-wider block font-mono text-xs text-[#1c1e21] dark:text-[#f3e9dc]">
                  COLLABORATOR REVIEWS ({activePR.reviewers?.length || 0})
                </span>
                <div className="space-y-2">
                  {!activePR.reviewers?.length ? (
                    <p className="text-[#7a7e85]">No reviews submitted yet.</p>
                  ) : (
                    activePR.reviewers.map((r, idx) => (
                      <div key={idx} className="p-3 rounded-2xl border border-[#e8e4dc] dark:border-[#3c2d25] bg-[#f8f6f2] dark:bg-[#241b17] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center space-x-2">
                          {r.status === 'approved' ? <CheckCircle className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-red-600" />}
                          <span className="font-bold text-[#1c1e21] dark:text-[#f3e9dc]">@{r.user?.username}</span>
                          <span className="text-[#7a7e85]">({r.status.replace('_', ' ')})</span>
                        </div>
                        {r.note && <span className="italic text-[#7a7e85] text-[11px]">"{r.note}"</span>}
                      </div>
                    ))
                  )}
                </div>

                {activePR.status === 'open' && canReview && (
                  <div className="bg-[#f8f5ee] dark:bg-[#261d19] p-3.5 rounded-2xl border border-[#ece8e1] dark:border-[#3c2d25] space-y-2.5">
                    <span className="font-bold block text-[#1c1e21] dark:text-[#f3e9dc]">SUBMIT PEER REVIEW:</span>
                    <input
                      type="text"
                      value={reviewNote}
                      onChange={e => setReviewNote(e.target.value)}
                      placeholder="Feedback note (e.g. Harmonies sound balanced)"
                      className="studio-input text-xs w-full"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => handleSubmitReview('approved')}
                        disabled={actionLoading}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-full text-xs font-bold"
                      >
                        ✓ Approve Changes
                      </button>
                      <button
                        onClick={() => handleSubmitReview('changes_requested')}
                        disabled={actionLoading}
                        className="bg-red-600 hover:bg-red-700 text-white px-3.5 py-1.5 rounded-full text-xs font-bold"
                      >
                        Request Revision
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Merge Controls */}
              {activePR.status === 'open' && canCreate && (
                <div className="border-t border-[#ece8e1] dark:border-[#3c2d25] pt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-[#7a7e85] font-mono">Target: <strong>{activePR.targetBranch}</strong></div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={handleClosePR}
                      disabled={actionLoading}
                      className="px-4 py-2 rounded-full border border-[#e2ded5] dark:border-[#3c2d25] text-[#555962] dark:text-[#c9b8aa] hover:bg-[#ede8dc] text-xs font-semibold"
                    >
                      Close PR
                    </button>
                    <button
                      onClick={handleMergePR}
                      disabled={actionLoading || hasConflicts}
                      className={`studio-btn-amber px-5 py-2 text-xs font-bold flex items-center space-x-1.5 ${hasConflicts ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <GitMerge className="w-4 h-4" />
                      <span>Merge into {activePR.targetBranch}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Discussion Thread */}
              <div className="border-t border-[#ece8e1] dark:border-[#3c2d25] pt-3.5 space-y-3">
                <span className="font-bold uppercase tracking-wider block font-mono text-[#1c1e21] dark:text-[#f3e9dc]">
                  DISCUSSION THREAD ({prComments.length})
                </span>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {prComments.map(c => (
                    <div key={c._id} className="p-2.5 rounded-2xl border border-[#e8e4dc] dark:border-[#3c2d25] bg-[#fbfaf8] dark:bg-[#241b17]">
                      <div className="font-bold text-[#1c1e21] dark:text-[#f3e9dc] flex justify-between">
                        <span>@{c.author?.username}</span>
                        <span className="text-[10px] text-[#8c9099] font-mono">{new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="text-[#4b4f57] dark:text-[#c9b8aa] mt-1">{c.content}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={handlePostPRComment} className="flex space-x-2">
                  <input
                    type="text"
                    value={newComment}
                    onChange={e => setNewComment(e.target.value)}
                    placeholder="Leave a comment on this PR..."
                    className="studio-input text-xs flex-1"
                  />
                  <button type="submit" className="studio-btn-primary px-4 py-1.5 text-xs font-bold">Reply</button>
                </form>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#1e1714] p-12 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] text-center text-xs text-[#7a7e85] shadow-soft">
              Select a pull request on the left to review its split lyrics diff, stems delta, conflicts, and merge status.
            </div>
          )}
        </div>
      </div>

      {/* New PR Modal */}
      {showNewPRModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e1714] max-w-md w-full p-6 sm:p-8 rounded-3xl shadow-player border border-[#e2ded5] dark:border-[#3c2d25] space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#ece8e1] dark:border-[#3c2d25] pb-3">
              <span className="font-bold uppercase tracking-wider text-[#1c1e21] dark:text-[#f3e9dc] font-mono">CREATE PULL REQUEST</span>
              <button onClick={() => setShowNewPRModal(false)} className="text-neutral-500 font-bold p-1">✕</button>
            </div>
            <form onSubmit={handleCreatePR} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-[#1c1e21] dark:text-[#f3e9dc]">SOURCE (HEAD)</label>
                  <select value={newPRData.sourceBranch} onChange={e => setNewPRData({ ...newPRData, sourceBranch: e.target.value })} className="studio-input w-full font-mono">
                    {branches.map(b => <option key={b.name} value={b.name}>{b.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-[#1c1e21] dark:text-[#f3e9dc]">TARGET (BASE)</label>
                  <select value={newPRData.targetBranch} onChange={e => setNewPRData({ ...newPRData, targetBranch: e.target.value })} className="studio-input w-full font-mono">
                    {branches.map(b => <option key={b.name} value={b.name}>{b.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1 text-[#1c1e21] dark:text-[#f3e9dc]">TITLE *</label>
                <input type="text" required value={newPRData.title} onChange={e => setNewPRData({ ...newPRData, title: e.target.value })} className="studio-input w-full" placeholder="e.g. Add vocal harmonies to Chorus" />
              </div>
              <div>
                <label className="block font-bold mb-1 text-[#1c1e21] dark:text-[#f3e9dc]">DESCRIPTION</label>
                <textarea rows={3} value={newPRData.description} onChange={e => setNewPRData({ ...newPRData, description: e.target.value })} className="studio-input w-full" placeholder="Explain what changed..." />
              </div>
              <button type="submit" disabled={submittingPR} className="studio-btn-amber w-full py-2.5 font-bold text-sm">
                {submittingPR ? 'COMPUTING DIFF...' : 'OPEN PULL REQUEST'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PR Conflict Resolver Modal */}
      {showConflictModal && activePR && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e1714] max-w-2xl w-full p-6 rounded-3xl shadow-player border border-[#e2ded5] dark:border-[#3c2d25] space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-3 rounded-2xl">
              <div className="flex items-center space-x-2 text-red-900 dark:text-red-200 font-bold">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                <span>RESOLVE CONFLICTS — PR #{activePR.prNumber}</span>
              </div>
              <button
                onClick={handleAiResolve}
                disabled={aiAssisting}
                className="px-3 py-1.5 rounded-full bg-[#5c4034] text-[#f3e9dc] font-bold text-[11px] inline-flex items-center space-x-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{aiAssisting ? 'Blending...' : 'AI-Assisted Merge'}</span>
              </button>
            </div>
            <textarea
              rows={12}
              value={resolvedText}
              onChange={e => setResolvedText(e.target.value)}
              className="studio-input w-full font-mono text-xs leading-relaxed"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowConflictModal(false)} className="px-4 py-2 rounded-full border border-[#dfd3c3] dark:border-[#3c2d25]">Cancel</button>
              <button onClick={handleSaveResolvedPR} disabled={actionLoading} className="studio-btn-amber px-5 py-2 font-bold">
                Commit Resolution
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
