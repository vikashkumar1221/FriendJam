import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import {
  Plus,
  ArrowRight,
  UserPlus,
  Globe,
  Lock,
  Pin,
  GitFork,
  GitBranch,
  GitCommit,
  GitPullRequest,
  Disc3,
  Check,
  X
} from 'lucide-react';

const LOCAL_PORTRAITS = {
  'arjun-drums': '/images/arjun.jpg',
  neha: '/images/neha.jpg',
  rohan: '/images/rohan.jpg',
  vikash: '/images/vikash.jpg',
  'maya-vocals': '/images/maya.jpg',
  'sid-guitar': '/images/sid.jpg',
  'kabir-synth': '/images/kabir.jpg',
  'ananya-keys': '/images/ananya.jpg',
  'dev-mix': '/images/dev.jpg',
  'tara-strings': '/images/tara.jpg'
};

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

  const stats = [
    { label: 'Repositories', value: totalRepos, icon: Disc3, meta: 'Active sessions' },
    { label: 'Branches', value: totalBranches, icon: GitBranch, meta: 'Parallel mixes' },
    { label: 'Commits', value: totalCommits, icon: GitCommit, meta: 'Saved snapshots' },
    { label: 'Open PRs', value: openPRs, icon: GitPullRequest, meta: 'Awaiting review' },
  ];

  return (
    <div className="px-5 sm:px-8 lg:px-12 py-8 lg:py-10 space-y-12 max-w-[1380px] mx-auto animate-editorial-reveal">

      {/* Spacious Editorial Hero Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2.5">
          <p className="editorial-eyebrow">Studio Workspace</p>
          <h1 className="font-display uppercase text-4xl sm:text-5xl lg:text-6xl leading-[0.9] text-white tracking-[-0.01em]">
            Welcome Back,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-b from-white via-[#f3ede3] to-[#d9b99b]">
              {user?.displayName?.split(' ')[0] || user?.username}
            </span>
          </h1>
          <p className="font-editorial italic text-lg sm:text-xl text-white/55">
            Your song repositories, recent commits, and collective sessions.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={onInviteModal}
            className="studio-btn-copper px-5 py-2.5 text-[11px] inline-flex items-center space-x-2 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Invite</span>
          </button>
          <button
            onClick={onOpenNewRepoModal}
            data-cursor="NEW"
            className="studio-btn-amber px-5 py-2.5 text-[11px] inline-flex items-center space-x-2 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Song</span>
          </button>
        </div>
      </div>

      {/* Airy Liquid Glass Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {stats.map(stat => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="studio-card group p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-[#e09132]/35 hover:-translate-y-0.5"
            >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-white/50 truncate">
                    {stat.label}
                  </span>
                  <div className="w-8 h-8 shrink-0 rounded-full bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-[#e09132] group-hover:bg-[#e09132]/15 group-hover:border-[#e09132]/35 transition-colors">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                </div>
              <div>
                <div className="font-display text-4xl sm:text-5xl text-white leading-none tracking-tight">
                  {stat.value}
                </div>
                <p className="text-[11px] text-white/40 mt-1.5">{stat.meta}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Two-Column Liquid Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 lg:gap-10 items-start">

        {/* Left: Song Repositories with clean single-line heading + scrollable filter row */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <div className="flex items-baseline gap-3">
                <h2 className="font-display uppercase text-2xl sm:text-3xl text-white leading-none whitespace-nowrap">
                  Song Repositories
                </h2>
                <span className="px-2.5 py-0.5 rounded-full liquid-pill font-mono text-[11px] text-[#e09132]">
                  {filteredRepos.length}
                </span>
              </div>
            </div>

            {/* Clean dedicated wrapped filter chip row (zero clipping!) */}
            <div className="flex flex-wrap items-center gap-2">
              {genres.map(g => (
                <button
                  key={g}
                  onClick={() => setSelectedTag(g)}
                  className={`px-3.5 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-[0.12em] whitespace-nowrap transition-all duration-200 cursor-pointer shrink-0 ${
                    selectedTag === g
                      ? 'bg-[#e09132] text-[#0e0c0a] font-bold shadow-[0_8px_22px_-8px_rgba(224,145,50,0.65)]'
                      : 'liquid-pill text-white/60 hover:text-white hover:border-white/25'
                  }`}
                >
                  {g === 'all' ? 'All Genres' : g}
                </button>
              ))}
            </div>
          </div>

          {/* Individual Floating Liquid Repo Cards */}
          {filteredRepos.length === 0 ? (
            <div className="studio-card p-14 text-center text-xs font-mono text-white/40">
              No repositories match your filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRepos.map(repo => (
                <div
                  key={repo._id}
                  onClick={() => onOpenRepo(repo)}
                  data-cursor="OPEN"
                  className="studio-card p-5 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#e09132]/40 hover:bg-white/[0.04] hover:-translate-y-0.5 cursor-pointer group"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display uppercase text-xl sm:text-[22px] tracking-wide text-white group-hover:text-[#f3ede3] transition-colors truncate leading-none">
                        {repo.name}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-[0.1em] inline-flex items-center gap-1 border ${
                        repo.visibility === 'private'
                          ? 'bg-amber-950/40 text-amber-200/90 border-amber-500/30'
                          : repo.visibility === 'unlisted'
                            ? 'bg-white/5 text-white/65 border-white/15'
                            : 'bg-emerald-950/50 text-emerald-300 border-emerald-500/30'
                      }`}>
                        {repo.visibility === 'private' ? <Lock className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
                        <span>{repo.visibility}</span>
                      </span>
                      {repo.isPinned && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-[0.1em] bg-[#e09132]/15 text-[#e09132] border border-[#e09132]/30 inline-flex items-center gap-1">
                          <Pin className="w-2.5 h-2.5" />
                          <span>Pinned</span>
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] font-mono text-white/45 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="text-[#f3ede3]/75">{repo.genre}</span>
                      <span className="text-white/20">·</span>
                      <span>{repo.bpm} BPM</span>
                      <span className="text-white/20">·</span>
                      <span>{repo.keySignature}</span>
                      <span className="text-white/20">·</span>
                      <span>{repo.branchCount || 1} {(repo.branchCount || 1) === 1 ? 'branch' : 'branches'}</span>
                      {repo.forkCount > 0 && (
                        <>
                          <span className="text-white/20">·</span>
                          <span className="inline-flex items-center gap-1">
                            <GitFork className="w-2.5 h-2.5" />
                            <span>{repo.forkCount}</span>
                          </span>
                        </>
                      )}
                    </div>

                    {repo.forkedFrom && (
                      <div className="text-[10px] font-mono text-[#e09132]/80 inline-flex items-center gap-1">
                        <GitFork className="w-2.5 h-2.5" />
                        <span>Forked from @{repo.forkedFrom.owner?.username}/{repo.forkedFrom.slug}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {repo.myRole === 'owner' && (
                      <button
                        type="button"
                        disabled={togglingId === repo._id}
                        onClick={(e) => handleQuickToggleVisibility(e, repo)}
                        className="px-3.5 py-1.5 rounded-full liquid-pill hover:border-[#e09132]/50 hover:text-[#e09132] text-[10px] font-mono uppercase tracking-[0.08em] font-semibold text-white/65 inline-flex items-center gap-1.5 transition-all cursor-pointer"
                        title="Toggle Public / Private visibility"
                      >
                        {repo.visibility === 'private' ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        <span>{togglingId === repo._id ? '...' : (repo.visibility === 'private' ? 'Make Public' : 'Make Private')}</span>
                      </button>
                    )}
                    <span className="w-9 h-9 rounded-full liquid-pill flex items-center justify-center text-[#e09132] group-hover:bg-[#e09132] group-hover:text-[#0e0c0a] group-hover:border-[#e09132] transition-all">
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Incoming Collab Requests + Liquid Activity Timeline */}
        <div className="xl:col-span-4 space-y-8 min-w-0">
          {collabRequests.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display uppercase text-2xl text-white leading-none">
                  Collab Requests
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#e09132] text-[#0e0c0a] text-[10px] font-mono font-bold">
                  {collabRequests.length}
                </span>
              </div>
              <div className="studio-card studio-card-highlight p-5 space-y-4 text-xs">
                {collabRequests.map(req => (
                  <div key={req._id} className="pb-4 border-b border-white/[0.08] last:border-b-0 last:pb-0 space-y-3">
                    <div>
                      <p className="text-white/85 leading-relaxed">
                        <button
                          type="button"
                          onClick={() => onViewProfile && onViewProfile(req.requester?.username)}
                          className="font-bold text-white hover:text-[#e09132] cursor-pointer"
                        >
                          @{req.requester?.username}
                        </button>{' '}
                        wants to join <strong className="text-white">{req.repository?.name}</strong> as{' '}
                        <span className="font-mono font-bold text-[#e09132]">{req.roleRequested}</span>
                      </p>
                      {req.message && (
                        <p className="text-[12px] font-editorial italic text-white/60 mt-1">&ldquo;{req.message}&rdquo;</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRespondCollab(req._id, 'accept')}
                        className="flex-1 py-2 rounded-full studio-btn-amber text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondCollab(req._id, 'decline')}
                        className="flex-1 py-2 rounded-full studio-btn-copper text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer"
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

          <div className="space-y-4">
            <h2 className="font-display uppercase text-2xl sm:text-3xl text-white leading-none">
              Recent Activity
            </h2>
            <div className="studio-card p-6">
              {activities.length === 0 ? (
                <p className="text-white/40 font-mono text-[11px] py-4 text-center">No recent activity yet.</p>
              ) : (
                <div className="relative pl-5 space-y-6 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-gradient-to-b before:from-[#e09132]/60 before:via-white/15 before:to-transparent">
                  {activities.slice(0, 7).map((act, idx) => (
                    <div key={act._id || idx} className="relative text-xs leading-relaxed">
                      <span
                        className={`absolute -left-[20px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-[#0e0c0a] ${
                          idx < 2
                            ? 'bg-[#e09132] shadow-[0_0_12px_rgba(224,145,50,0.8)]'
                            : 'bg-white/30'
                        }`}
                      />
                      <p className="text-white/80">
                        <strong className="text-white font-semibold">
                          {act.user?.username === user?.username ? 'You' : act.user?.displayName || act.user?.username}
                        </strong>{' '}
                        <span className="text-white/50">{act.details}</span>
                      </p>
                      <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#e09132]/75 mt-1 block">
                        {formatTime(act.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Collaborators Strip — Airy Frosted Liquid Portrait Cards */}
      {collaborators.length > 0 && (
        <div className="space-y-5 pt-2">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="editorial-eyebrow mb-1">The Collective</p>
              <h2 className="font-display uppercase text-2xl sm:text-3xl text-white leading-none">
                Collaborators
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pb-16">
            {collaborators.slice(0, 6).map(c => {
              const portrait = LOCAL_PORTRAITS[c.username];
              return (
                <div
                  key={c.username}
                  onClick={() => onViewProfile && onViewProfile(c.username)}
                  data-cursor="VIEW"
                  className="studio-card group p-4 flex items-center gap-4 cursor-pointer hover:border-[#e09132]/45 hover:-translate-y-0.5"
                >
                  <div className="w-16 h-16 shrink-0 rounded-2xl overflow-hidden bg-[radial-gradient(circle_at_45%_28%,#7d4018_0%,#26140b_65%,#0e0c0a_100%)] flex items-center justify-center relative border border-white/[0.08]">
                    {portrait ? (
                      <img
                        src={portrait}
                        alt={c.displayName}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <span className="font-display text-2xl text-[#f3ede3]">
                        {(c.displayName || c.username)[0]?.toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-display uppercase text-lg tracking-wide text-white truncate leading-tight">
                      {c.displayName}
                    </div>
                    <div className="text-[11px] font-mono text-white/45 truncate">@{c.username}</div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onOpenMessage) onOpenMessage(c.username);
                      }}
                      className="mt-1 px-3 py-1 rounded-full liquid-pill hover:bg-[#e09132] hover:border-[#e09132] hover:text-[#0e0c0a] text-[10px] font-mono uppercase tracking-[0.12em] font-bold text-white/75 transition-all cursor-pointer"
                    >
                      Message
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
