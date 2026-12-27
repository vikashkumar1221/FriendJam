import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { Plus, ArrowRight, UserPlus, Globe, Lock, Pin, GitFork, Check, X } from 'lucide-react';

export const StudioDashboard = ({
  onOpenRepo,
  onOpenNewRepoModal,
  onInviteModal,
  searchQuery,
  allRepos = [],
  onRefreshRepos,
  onOpenMessage,
  onViewProfile
}) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activities, setActivities] = useState([]);
  const [collaborators, setCollaborators] = useState([]);
  const [collabRequests, setCollabRequests] = useState([]);
  const [selectedTag, setSelectedTag] = useState('all');
  const [togglingId, setTogglingId] = useState('');

  useEffect(() => {
    api.getGlobalActivities()
      .then(data => setActivities(data.activities || []))
      .catch(() => setActivities([]));
    api.getDirectory()
      .then(data => setCollaborators(data.musicians || []))
      .catch(() => setCollaborators([]));
    api.getCollabRequests()
      .then(data => setCollabRequests((data.incoming || []).filter(r => r.status === 'pending')))
      .catch(() => setCollabRequests([]));
  }, []);

  const handleQuickToggleVisibility = async (e, repo) => {
    e.stopPropagation();
    const nextVis = repo.visibility === 'private' ? 'public' : 'private';
    setTogglingId(repo._id);
    try {
      await api.updateRepo(repo._id, { visibility: nextVis });
      toast.success(`"${repo.name}" is now ${nextVis}.`);
      if (onRefreshRepos) await onRefreshRepos();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTogglingId('');
    }
  };

  const handleRespondCollab = async (requestId, action) => {
    try {
      await api.respondCollabRequest(requestId, action, 'contributor');
      setCollabRequests(prev => prev.filter(r => r._id !== requestId));
      toast.success(action === 'accept' ? 'Collaborator added to your song!' : 'Request declined.');
      if (action === 'accept' && onRefreshRepos) await onRefreshRepos();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const genres = ['all', ...Array.from(new Set(allRepos.map(r => r.genre).filter(Boolean)))];

  const filteredRepos = allRepos.filter(r => {
    const q = (searchQuery || '').toLowerCase();
    const matchesSearch = !q ||
      r.name.toLowerCase().includes(q) ||
      r.slug.toLowerCase().includes(q) ||
      (r.genre || '').toLowerCase().includes(q) ||
      (r.description || '').toLowerCase().includes(q);
    const matchesTag = selectedTag === 'all' || (r.genre || '').toLowerCase() === selectedTag.toLowerCase();
    return matchesSearch && matchesTag;
  });

  // Real aggregated counts from backend repos
  const totalRepos = allRepos.length;
  const totalBranches = allRepos.reduce((sum, r) => sum + (r.branchCount || 0), 0);
  const totalCommits = allRepos.reduce((sum, r) => sum + (r.commitCount || 0), 0);
  const openPRs = allRepos.reduce((sum, r) => sum + (r.openPRCount || 0), 0);

  const formatTime = (date) => {
    if (!date) return '';
    const diffHours = Math.floor((Date.now() - new Date(date).getTime()) / 3600000);
    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${Math.floor(diffHours / 24)}d ago`;
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-7 max-w-7xl mx-auto">
      {/* Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#5c4034] dark:text-[#f3e9dc]">
            Welcome back, {user?.displayName?.split(' ')[0] || user?.username}
          </h1>
          <p className="text-xs sm:text-sm text-[#6e5a4a] dark:text-[#b8a596] mt-1">
            Your song repositories, recent commits, and collaborators.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onInviteModal}
            className="px-4 py-2 rounded-xl border border-[#dfd3c3] dark:border-[#3c2d25] bg-white dark:bg-[#1e1714] hover:bg-[#f3e9dc] dark:hover:bg-[#2a201b] text-xs font-bold text-[#5c4034] dark:text-[#f3e9dc] inline-flex items-center space-x-1.5 transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Invite</span>
          </button>
          <button
            onClick={onOpenNewRepoModal}
            className="studio-btn-amber px-4 py-2 text-xs font-bold inline-flex items-center space-x-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Song</span>
          </button>
        </div>
      </div>

      {/* Real Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="studio-card p-4 sm:p-5">
          <span className="text-[11px] font-mono uppercase text-[#816a5d] dark:text-[#b8a596]">Repositories</span>
          <div className="text-2xl sm:text-3xl font-extrabold mt-1">{totalRepos}</div>
        </div>
        <div className="studio-card p-4 sm:p-5">
          <span className="text-[11px] font-mono uppercase text-[#816a5d] dark:text-[#b8a596]">Branches</span>
          <div className="text-2xl sm:text-3xl font-extrabold mt-1">{totalBranches}</div>
        </div>
        <div className="studio-card p-4 sm:p-5">
          <span className="text-[11px] font-mono uppercase text-[#816a5d] dark:text-[#b8a596]">Commits</span>
          <div className="text-2xl sm:text-3xl font-extrabold mt-1">{totalCommits}</div>
        </div>
        <div className="studio-card p-4 sm:p-5">
          <span className="text-[11px] font-mono uppercase text-[#816a5d] dark:text-[#b8a596]">Open PRs</span>
          <div className="text-2xl sm:text-3xl font-extrabold mt-1">{openPRs}</div>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Song Repositories Table */}
        <div className="lg:col-span-8 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#5c4034] dark:text-[#f3e9dc]">
              Song Repositories ({filteredRepos.length})
            </h2>
            <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 sm:pb-0">
              {genres.map(g => (
                <button
                  key={g}
                  onClick={() => setSelectedTag(g)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors ${
                    selectedTag === g
                      ? 'bg-[#5c4034] dark:bg-[#f3e9dc] text-[#f3e9dc] dark:text-[#2a1e18] font-bold'
                      : 'bg-[#f0e6d8] dark:bg-[#2a201b] text-[#6e5a4a] dark:text-[#c9b8aa] hover:bg-[#e5d9ca]'
                  }`}
                >
                  {g === 'all' ? 'All' : g}
                </button>
              ))}
            </div>
          </div>

          <div className="studio-card overflow-hidden">
            {filteredRepos.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#816a5d]">
                No repositories match your filter.
              </div>
            ) : (
              <div className="divide-y divide-[#ece8e1] dark:divide-[#3c2d25]">
                {filteredRepos.map(repo => (
                  <div
                    key={repo._id}
                    onClick={() => onOpenRepo(repo)}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#fbf7f2] dark:hover:bg-[#261d19] cursor-pointer transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#5c4034] dark:text-[#f3e9dc] truncate">
                          {repo.name}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold inline-flex items-center space-x-1 border ${
                          repo.visibility === 'private'
                            ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                            : repo.visibility === 'unlisted'
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                              : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        }`}>
                          {repo.visibility === 'private' ? <Lock className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
                          <span className="uppercase">{repo.visibility}</span>
                        </span>
                        {repo.isPinned && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#5c4034] text-[#f3e9dc] inline-flex items-center space-x-1">
                            <Pin className="w-2.5 h-2.5" />
                            <span>Pinned</span>
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-[#816a5d] dark:text-[#b8a596] flex flex-wrap items-center gap-x-2">
                        <span>{repo.genre}</span>
                        <span>•</span>
                        <span>{repo.bpm} BPM</span>
                        <span>•</span>
                        <span>{repo.keySignature}</span>
                        <span>•</span>
                        <span>{repo.branchCount || 1} branches</span>
                        {repo.forkCount > 0 && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center space-x-0.5">
                              <GitFork className="w-2.5 h-2.5" />
                              <span>{repo.forkCount}</span>
                            </span>
                          </>
                        )}
                      </div>
                      {repo.forkedFrom && (
                        <div className="text-[10px] font-mono text-[#a67c52] inline-flex items-center space-x-1">
                          <GitFork className="w-2.5 h-2.5" />
                          <span>Forked from @{repo.forkedFrom.owner?.username}/{repo.forkedFrom.slug}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {repo.myRole === 'owner' && (
                        <button
                          type="button"
                          disabled={togglingId === repo._id}
                          onClick={(e) => handleQuickToggleVisibility(e, repo)}
                          className="px-2.5 py-1 rounded-lg border border-[#dfd3c3] dark:border-[#3c2d25] bg-white dark:bg-[#1e1714] hover:bg-[#f3e9dc] dark:hover:bg-[#2a201b] text-[10px] font-mono font-bold text-[#5c4034] dark:text-[#f3e9dc] inline-flex items-center space-x-1 transition-colors"
                          title="Toggle Public / Private visibility"
                        >
                          {repo.visibility === 'private' ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                          <span>{togglingId === repo._id ? '...' : (repo.visibility === 'private' ? 'Make Public' : 'Make Private')}</span>
                        </button>
                      )}
                      <span className="text-xs font-bold text-[#5c4034] dark:text-[#f5be57] inline-flex items-center space-x-1">
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Incoming Collab Requests + Recent Activity */}
        <div className="lg:col-span-4 space-y-5">
          {collabRequests.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-[#5c4034] dark:text-[#f3e9dc] flex items-center justify-between">
                <span>Collab Requests</span>
                <span className="px-2 py-0.5 rounded-full bg-[#a84c26] text-white text-[10px] font-mono font-bold">
                  {collabRequests.length}
                </span>
              </h2>
              <div className="studio-card p-3.5 space-y-3 text-xs">
                {collabRequests.map(req => (
                  <div key={req._id} className="pb-3 border-b border-[#ece8e1] dark:border-[#3c2d25] last:border-b-0 last:pb-0 space-y-2">
                    <div>
                      <p className="text-[#5c4034] dark:text-[#f3e9dc] leading-snug">
                        <button
                          type="button"
                          onClick={() => onViewProfile && onViewProfile(req.requester?.username)}
                          className="font-bold hover:underline"
                        >
                          @{req.requester?.username}
                        </button>{' '}
                        wants to join <strong>{req.repository?.name}</strong> as <span className="font-mono font-bold text-[#a67c52]">{req.roleRequested}</span>
                      </p>
                      {req.message && (
                        <p className="text-[11px] text-[#6e5a4a] dark:text-[#b8a596] mt-1 italic">"{req.message}"</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRespondCollab(req._id, 'accept')}
                        className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center justify-center space-x-1"
                      >
                        <Check className="w-3 h-3" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondCollab(req._id, 'decline')}
                        className="flex-1 py-1.5 rounded-lg border border-[#dfd3c3] dark:border-[#3c2d25] hover:bg-red-50 dark:hover:bg-red-950/40 text-[#5c4034] dark:text-[#f3e9dc] font-bold text-[11px] inline-flex items-center justify-center space-x-1"
                      >
                        <X className="w-3 h-3" />
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3.5">
            <h2 className="text-base font-bold text-[#5c4034] dark:text-[#f3e9dc]">
              Recent Activity
            </h2>
          <div className="studio-card p-4 space-y-3 text-xs">
            {activities.length === 0 ? (
              <p className="text-[#816a5d] text-xs py-2 text-center">No recent activity.</p>
            ) : (
              activities.slice(0, 7).map((act, idx) => (
                <div key={act._id || idx} className="pb-3 border-b border-[#ece8e1] dark:border-[#3c2d25] last:border-b-0 last:pb-0">
                  <p className="text-[#5c4034] dark:text-[#e6d7c8] leading-snug">
                    <strong>{act.user?.username === user?.username ? 'You' : act.user?.displayName || act.user?.username}</strong>{' '}
                    <span className="text-[#6e5a4a] dark:text-[#b8a596]">{act.details}</span>
                  </p>
                  <span className="text-[10px] font-mono text-[#816a5d] mt-0.5 block">
                    {formatTime(act.createdAt)}
                  </span>
                </div>
              ))
            )}
          </div>
          </div>
        </div>
      </div>

      {/* Collaborators Strip (Real DB Users) */}
      {collaborators.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base font-bold text-[#5c4034] dark:text-[#f3e9dc]">
            Collaborators
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {collaborators.map(c => (
              <div
                key={c.username}
                onClick={() => onViewProfile && onViewProfile(c.username)}
                className="studio-card p-4 text-center space-y-1.5 hover:border-[#5c4034]/40 cursor-pointer transition-colors"
              >
                <div className="w-10 h-10 mx-auto rounded-full bg-[#5c4034] text-[#f3e9dc] font-bold text-sm flex items-center justify-center">
                  {(c.displayName || c.username)[0]?.toUpperCase()}
                </div>
                <div className="text-xs font-bold truncate">{c.displayName}</div>
                <div className="text-[10px] font-mono text-[#816a5d] truncate">@{c.username}</div>
                <div className="pt-1 flex justify-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onOpenMessage) onOpenMessage(c.username);
                    }}
                    className="text-[10px] font-bold text-[#a67c52] hover:underline"
                  >
                    Message
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
