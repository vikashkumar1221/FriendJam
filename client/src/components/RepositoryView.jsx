import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { MultitrackStudio } from './MultitrackStudio';
import { RepoSongsPanel } from './RepoSongsPanel';
import { UploadSongModal } from './UploadSongModal';
import { usePlayer } from '../context/PlayerContext';
import { LyricsWorkspace } from './LyricsWorkspace';
import { CommitHistory } from './CommitHistory';
import { PullRequestWorkspace } from './PullRequestWorkspace';
import { BranchManager } from './BranchManager';
import { CollaboratorSettings } from './CollaboratorSettings';
import { TrashAuditWorkspace } from './TrashAuditWorkspace';
import { ProjectTasksPanel, ProjectCreditsPanel, ProjectChatPanel } from './ProjectExtraPanels';
import { 
  GitBranch, 
  Music, 
  FileText, 
  GitCommit, 
  GitPullRequest, 
  Settings, 
  Trash2, 
  ArrowLeft,
  ChevronDown,
  ShieldCheck,
  Disc3,
  Upload,
  Heart,
  Globe,
  Lock,
  GitFork,
  Pin,
  UserPlus,
  X,
  CheckSquare,
  Award,
  MessageSquare
} from 'lucide-react';

export const RepositoryView = ({ repo, onBackToDashboard, onViewProfile, onRepoDeleted, onOpenRepo }) => {
  const { toast } = useToast();
  const { addToQueue } = usePlayer();
  const [currentBranch, setCurrentBranch] = useState(repo.defaultBranch || 'main');
  const [branches, setBranches] = useState([]);
  const [activeTab, setActiveTab] = useState('songs');
  const [showUploadSongModal, setShowUploadSongModal] = useState(false);
  const [songsRefreshKey, setSongsRefreshKey] = useState(0);
  const [repoData, setRepoData] = useState(repo);
  const [userRole, setUserRole] = useState('viewer');
  const [showBranchMenu, setShowBranchMenu] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isStarred, setIsStarred] = useState(Boolean(repo.isStarred));
  const [starCount, setStarCount] = useState(repo.starCount || 0);
  const [togglingVis, setTogglingVis] = useState(false);
  const [togglingPin, setTogglingPin] = useState(false);
  const [forking, setForking] = useState(false);
  const [showCollabModal, setShowCollabModal] = useState(false);
  const [collabRole, setCollabRole] = useState('Vocals');
  const [collabMsg, setCollabMsg] = useState('');
  const [sendingCollab, setSendingCollab] = useState(false);

  useEffect(() => {
    loadRepoMeta();
  }, [repo._id]);

  const loadRepoMeta = async () => {
    try {
      const data = await api.getRepoBySlug(repo.owner?.username || 'vikash', repo.slug);
      setRepoData(data.repository);
      setUserRole(data.userRole || 'viewer');
      setBranches(data.branches || []);
      setIsStarred(Boolean(data.repository?.isStarred));
      setStarCount(data.repository?.starCount || 0);
    } catch (err) {
      toast.error('Failed to load repository: ' + err.message);
    }
  };

  const handleToggleStar = async () => {
    try {
      const res = await api.toggleStar(repoData._id);
      setIsStarred(res.isStarred);
      setStarCount(res.starCount);
      toast.success(res.isStarred ? 'Added to Favorite Songs' : 'Removed from Favorites');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleToggleVisibility = async () => {
    if (userRole !== 'owner') return;
    const nextVis = repoData.visibility === 'private' ? 'public' : 'private';
    setTogglingVis(true);
    try {
      const res = await api.updateRepo(repoData._id, { visibility: nextVis });
      setRepoData(prev => ({ ...prev, ...res.repository, visibility: nextVis }));
      toast.success(
        nextVis === 'public'
          ? 'Repository is now Public & discoverable!'
          : 'Repository is now Private (band & invite-only).'
      );
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTogglingVis(false);
    }
  };

  const handleTogglePin = async () => {
    if (userRole !== 'owner') return;
    const nextPin = !repoData.isPinned;
    setTogglingPin(true);
    try {
      const res = await api.updateRepo(repoData._id, { isPinned: nextPin });
      setRepoData(prev => ({ ...prev, ...res.repository, isPinned: nextPin }));
      toast.success(nextPin ? 'Pinned to your public musician portfolio!' : 'Unpinned from portfolio.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTogglingPin(false);
    }
  };

  const handleFork = async () => {
    setForking(true);
    try {
      const res = await api.forkRepo(repoData._id);
      toast.success(res.message || `Forked "${repoData.name}"!`);
      setRepoData(prev => ({ ...prev, forkCount: (prev.forkCount || 0) + 1 }));
      if (onOpenRepo && res.repository) onOpenRepo(res.repository);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setForking(false);
    }
  };

  const handleSubmitCollabRequest = async (e) => {
    e.preventDefault();
    setSendingCollab(true);
    try {
      await api.requestCollab(repoData._id, { roleRequested: collabRole, message: collabMsg });
      toast.success('Collaboration request sent to the song owner!');
      setShowCollabModal(false);
      setCollabMsg('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSendingCollab(false);
    }
  };

  const tabs = [
    { id: 'songs', label: 'Songs', icon: Disc3 },
    { id: 'tracks', label: 'Stems', icon: Music },
    { id: 'lyrics', label: 'Lyrics', icon: FileText },
    { id: 'commits', label: 'Versions', icon: GitCommit },
    { id: 'pulls', label: 'Contributions', icon: GitPullRequest },
    { id: 'branches', label: 'Alternates', icon: GitBranch },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare },
    { id: 'credits', label: 'Credits', icon: Award },
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'settings', label: 'Team & Settings', icon: Settings },
    { id: 'recovery', label: 'Trash & Audit', icon: Trash2 },
  ];

  const canUpload = ['contributor', 'maintainer', 'owner'].includes(userRole);

  return (
    <div className="px-5 sm:px-8 lg:px-12 py-8 lg:py-10 space-y-8 max-w-[1380px] mx-auto animate-editorial-reveal">
      
      {/* Top Breadcrumb Nav */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <button
          onClick={onBackToDashboard}
          className="font-mono uppercase tracking-[0.16em] text-[11px] text-white/60 hover:text-[#e89a48] flex items-center space-x-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#e89a48]" />
          <span>Back to Studio</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {canUpload && (
            <button
              onClick={() => setShowUploadSongModal(true)}
              className="studio-btn-amber px-4 py-1.5 text-[10px] inline-flex items-center space-x-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Song</span>
            </button>
          )}

          {userRole === 'owner' && (
            <>
              <button
                onClick={handleToggleVisibility}
                disabled={togglingVis}
                className={`px-3 py-1.5 rounded-full border text-[10px] font-mono uppercase tracking-[0.1em] font-bold flex items-center space-x-1.5 transition-colors cursor-pointer ${
                  repoData.visibility === 'private'
                    ? 'bg-stone-900 border-amber-500/40 text-amber-200 hover:border-[#e89a48]'
                    : 'bg-emerald-950/70 border-emerald-700/50 text-emerald-300 hover:border-emerald-400'
                }`}
                title="Click to toggle repository visibility"
              >
                {repoData.visibility === 'private' ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                <span>{togglingVis ? '...' : (repoData.visibility === 'private' ? 'Set Public' : 'Set Private')}</span>
              </button>

              <button
                onClick={handleTogglePin}
                disabled={togglingPin}
                className={`px-3 py-1.5 rounded-full border text-[10px] font-mono uppercase tracking-[0.1em] font-bold flex items-center space-x-1.5 transition-colors cursor-pointer ${
                  repoData.isPinned
                    ? 'bg-[#e89a48] border-[#e89a48] text-[#0b0f0d]'
                    : 'bg-[#121a15]/60 backdrop-blur-xl border-white/15 text-white/75 hover:border-[#e89a48]'
                }`}
                title="Pin or unpin on your public portfolio"
              >
                <Pin className="w-3 h-3" />
                <span>{repoData.isPinned ? 'Pinned' : 'Pin'}</span>
              </button>
            </>
          )}

          {repoData.visibility !== 'private' && (
            <button
              onClick={handleFork}
              disabled={forking}
              className="px-3 py-1.5 rounded-full border bg-[#121a15]/60 backdrop-blur-xl border-white/15 text-white/80 hover:border-[#e89a48] hover:text-[#e89a48] text-[10px] font-mono uppercase font-bold flex items-center space-x-1.5 transition-colors cursor-pointer"
              title="Fork this song repository into your studio"
            >
              <GitFork className="w-3 h-3" />
              <span>{forking ? 'Forking...' : `Fork${repoData.forkCount ? ` (${repoData.forkCount})` : ''}`}</span>
            </button>
          )}

          {userRole === 'viewer' && repoData.visibility !== 'private' && (
            <button
              onClick={() => setShowCollabModal(true)}
              className="studio-btn-amber px-4 py-1.5 text-[10px] inline-flex items-center space-x-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Request Collab</span>
            </button>
          )}

          <button
            onClick={handleToggleStar}
            className={`px-3 py-1.5 rounded-full border text-[10px] font-mono font-bold flex items-center space-x-1.5 transition-colors cursor-pointer ${
              isStarred
                ? 'bg-[#1a2820]/75 border-[#e89a48] text-[#e89a48]'
                : 'bg-[#121a15]/60 backdrop-blur-xl border-white/15 text-white/75 hover:border-[#e89a48]'
            }`}
            title="Star / Favorite this song"
          >
            <Heart className={`w-3.5 h-3.5 ${isStarred ? 'fill-[#e89a48] text-[#e89a48]' : ''}`} />
            <span>{starCount}</span>
          </button>

          <button
            onClick={() => {
              const url = `${window.location.origin}/u/${repoData.owner?.username || 'vikash'}`;
              navigator.clipboard.writeText(url);
              setCopiedLink(true);
              toast.success('Portfolio link copied!');
              setTimeout(() => setCopiedLink(false), 2500);
            }}
            className="px-3 py-1.5 rounded-full bg-[#121a15]/60 backdrop-blur-xl border border-white/15 text-white/80 hover:border-[#e89a48] text-[10px] font-mono uppercase tracking-[0.1em] font-bold flex items-center space-x-1.5 transition-colors cursor-pointer"
          >
            <span>{copiedLink ? 'COPIED!' : 'SHARE'}</span>
          </button>

          <span className="bg-[#e89a48]/15 text-[#e89a48] px-2.5 py-1 rounded-full font-bold uppercase text-[9px] font-mono tracking-[0.12em] border border-[#e89a48]/30">
            {userRole}
          </span>
        </div>
      </div>

      {/* Main Repository Header Card (Dark Editorial Hero Card) */}
      <div className="relative overflow-hidden studio-card studio-card-highlight p-6 sm:p-8 space-y-6">
        <div className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-[#e89a48]/15 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-white/10 pb-6">
          
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <button
                onClick={() => onViewProfile && onViewProfile(repoData.owner?.username || 'vikash')}
                className="text-[#e89a48] hover:text-white hover:underline font-bold transition-colors cursor-pointer inline-flex items-center space-x-1"
              >
                <span>@{repoData.owner?.username || 'vikash'}</span>
              </button>
              <span className="text-white/30">/</span>
              <span className="text-white/85 font-bold">{repoData.slug}</span>
              <span className={`px-2 py-0.5 rounded-full uppercase text-[9px] font-bold border inline-flex items-center space-x-1 ${
                repoData.visibility === 'private'
                  ? 'bg-stone-900 text-amber-200 border-amber-500/35'
                  : repoData.visibility === 'unlisted'
                    ? 'bg-white/5 text-white/70 border-white/15'
                    : 'bg-emerald-950/70 text-emerald-300 border-emerald-700/50'
              }`}>
                {repoData.visibility === 'private' ? <Lock className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
                <span>{repoData.visibility}</span>
              </span>
              {repoData.isPinned && (
                <span className="bg-[#e89a48] text-[#0b0f0d] px-2 py-0.5 rounded-full uppercase text-[9px] font-bold inline-flex items-center space-x-1">
                  <Pin className="w-2.5 h-2.5" />
                  <span>Pinned</span>
                </span>
              )}
              {repoData.collaborationStatus === 'open' && repoData.visibility !== 'private' && (
                <span className="bg-white/5 text-[#f4f6f5] border border-white/15 px-2 py-0.5 rounded-full text-[9px] uppercase font-bold">
                  Open to Collab
                </span>
              )}
            </div>

            {repoData.forkedFrom && (
              <div className="text-[11px] font-mono text-white/50 flex items-center space-x-1">
                <GitFork className="w-3 h-3 text-[#e89a48]" />
                <span>Forked from</span>
                <button
                  onClick={() => onViewProfile && repoData.forkedFrom.owner?.username && onViewProfile(repoData.forkedFrom.owner.username)}
                  className="text-[#e89a48] font-bold hover:underline cursor-pointer"
                >
                  @{repoData.forkedFrom.owner?.username || 'artist'}/{repoData.forkedFrom.slug || repoData.forkedFrom.name}
                </button>
              </div>
            )}

            <h1 className="font-display uppercase text-4xl sm:text-6xl leading-[0.88] text-white tracking-[-0.01em]">
              {repoData.name}
            </h1>

            {repoData.description && (
              <p className="font-editorial italic text-base sm:text-lg text-white/65 max-w-2xl leading-relaxed">
                {repoData.description}
              </p>
            )}

            {repoData.lookingFor?.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#e89a48] font-bold">Looking for:</span>
                {repoData.lookingFor.map(role => (
                  <span key={role} className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/15 text-[10px] font-mono font-bold text-[#f4f6f5]">
                    {role}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Musical Specs Pills */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono">
            <div className="bg-[#0b0f0d]/80 border border-white/15 px-4 py-2.5 rounded-2xl text-center min-w-20">
              <span className="text-[9px] text-white/45 block uppercase tracking-[0.16em]">Key</span>
              <span className="font-bold text-sm text-white">{repoData.keySignature}</span>
            </div>

            <div className="bg-[#0b0f0d]/80 border border-white/15 px-4 py-2.5 rounded-2xl text-center min-w-20">
              <span className="text-[9px] text-white/45 block uppercase tracking-[0.16em]">Tempo</span>
              <span className="font-bold text-sm text-white">{repoData.bpm} BPM</span>
            </div>

            <div className="bg-[#0b0f0d]/80 border border-white/15 px-4 py-2.5 rounded-2xl text-center min-w-20">
              <span className="text-[9px] text-white/45 block uppercase tracking-[0.16em]">Meter</span>
              <span className="font-bold text-sm text-white">{repoData.timeSignature}</span>
            </div>

            <div className="liquid-glass bg-[#e89a48]/15 border-[#e89a48]/35 px-4 py-2.5 rounded-2xl text-center min-w-24">
              <span className="text-[9px] text-[#e89a48] block font-bold uppercase tracking-[0.16em]">Status</span>
              <span className="font-display text-lg uppercase leading-tight text-white">{repoData.status}</span>
            </div>
          </div>

        </div>

        {/* Branch Selector & Active Workspace Strip */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
          
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-white/45 font-mono uppercase tracking-[0.14em] text-[10px]">Branch:</span>
            
            <div className="relative">
              <button
                onClick={() => setShowBranchMenu(!showBranchMenu)}
                className="flex items-center space-x-2 px-3.5 py-1.5 rounded-full border border-white/15 bg-[#0b0f0d] hover:border-[#e89a48] font-mono font-bold text-white transition-all cursor-pointer"
              >
                <GitBranch className="w-3.5 h-3.5 text-[#e89a48]" />
                <span>{currentBranch}</span>
                <ChevronDown className="w-3.5 h-3.5 text-white/45" />
              </button>

              {showBranchMenu && (
                <div className="absolute left-0 mt-2 w-64 bg-[#121a15]/60 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/15 z-40 p-2 text-xs">
                  <div className="font-bold uppercase text-[9px] tracking-[0.2em] text-[#e89a48] px-2.5 py-1.5 border-b border-white/10 mb-1 font-mono">
                    Select Branch
                  </div>
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {branches.map(b => (
                      <button
                        key={b.name}
                        onClick={() => {
                          setCurrentBranch(b.name);
                          setShowBranchMenu(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-xl border flex items-center justify-between transition-colors cursor-pointer font-mono ${
                          currentBranch === b.name 
                            ? 'bg-[#e89a48]/15 border-[#e89a48]/50 text-[#e89a48] font-bold' 
                            : 'bg-transparent hover:bg-white/5 border-transparent text-white/80'
                        }`}
                      >
                        <span>{b.name}</span>
                        {b.name === (repoData.defaultBranch || 'main') && (
                          <span className="text-[9px] bg-[#f4f6f5] text-[#0b0f0d] px-1.5 py-0.5 rounded-full font-bold">default</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {currentBranch === (repoData.defaultBranch || 'main') ? (
              <span className="bg-emerald-950/70 text-emerald-300 border border-emerald-700/50 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold flex items-center space-x-1">
                <ShieldCheck className="w-3 h-3" />
                <span>Protected Branch</span>
              </span>
            ) : (
              <span className="bg-white/5 text-white/60 border border-white/10 px-2.5 py-1 rounded-full text-[10px] font-mono">
                Contributor Branch
              </span>
            )}
          </div>

          <div className="text-[10px] text-white/40 font-mono">
            ID: <code className="bg-black/40 border border-white/10 px-2 py-0.5 rounded text-white/70">{repoData._id}</code>
          </div>

        </div>

      </div>

      {/* Workshop Navigation Tabs — Airy Wrapped Liquid Glass Pill Strip */}
      <div className="flex flex-wrap p-1.5 gap-1.5 text-[11px] font-mono uppercase tracking-[0.1em] liquid-pill rounded-3xl w-fit max-w-full">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 font-bold rounded-full flex items-center space-x-2 whitespace-nowrap transition-all duration-200 cursor-pointer ${
                isActive 
                  ? 'bg-[#e89a48] text-[#0b0f0d] shadow-[0_8px_22px_-8px_rgba(224,145,50,0.65)]' 
                  : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#0b0f0d]' : 'text-[#e89a48]/80'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="transition-opacity pb-16">
        {activeTab === 'songs' && (
          <RepoSongsPanel
            repo={repoData}
            currentBranch={currentBranch}
            userRole={userRole}
            refreshKey={songsRefreshKey}
            onOpenUpload={() => setShowUploadSongModal(true)}
          />
        )}

        {activeTab === 'tracks' && (
          <MultitrackStudio 
            repo={repoData} 
            currentBranch={currentBranch} 
            userRole={userRole} 
          />
        )}

        {activeTab === 'lyrics' && (
          <LyricsWorkspace 
            repo={repoData} 
            currentBranch={currentBranch} 
            userRole={userRole} 
          />
        )}

        {activeTab === 'commits' && (
          <CommitHistory 
            repo={repoData} 
            currentBranch={currentBranch} 
            userRole={userRole} 
          />
        )}

        {activeTab === 'pulls' && (
          <PullRequestWorkspace 
            repo={repoData} 
            currentBranch={currentBranch} 
            userRole={userRole} 
          />
        )}

        {activeTab === 'branches' && (
          <BranchManager 
            repo={repoData} 
            currentBranch={currentBranch} 
            onSwitchBranch={b => setCurrentBranch(b)}
            userRole={userRole} 
          />
        )}

        {activeTab === 'settings' && (
          <CollaboratorSettings 
            repo={repoData} 
            onRepoUpdated={r => setRepoData(r)}
            onRepoDeleted={id => {
              if (onRepoDeleted) onRepoDeleted(id);
              else onBackToDashboard();
            }}
            userRole={userRole} 
          />
        )}

        {activeTab === 'tasks' && (
          <ProjectTasksPanel repoId={repoData._id} userRole={userRole} />
        )}

        {activeTab === 'credits' && (
          <ProjectCreditsPanel repoId={repoData._id} userRole={userRole} />
        )}

        {activeTab === 'chat' && (
          <ProjectChatPanel repoId={repoData._id} />
        )}

        {activeTab === 'recovery' && (
          <TrashAuditWorkspace 
            repo={repoData} 
            userRole={userRole} 
          />
        )}
      </div>

      {showCollabModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0f1612]/70 backdrop-blur-xl max-w-md w-full p-6 sm:p-7 rounded-3xl shadow-2xl border border-white/15 space-y-4 text-xs text-white animate-editorial-reveal">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div>
                <p className="editorial-eyebrow mb-0.5">Collaboration</p>
                <h3 className="font-display uppercase text-2xl text-white">Request to Collaborate</h3>
              </div>
              <button onClick={() => setShowCollabModal(false)} className="text-white/50 hover:text-white p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-white/60 leading-relaxed">
              Send a collaboration pitch to <strong className="text-[#e89a48]">@{repoData.owner?.username}</strong> for <strong className="text-white">{repoData.name}</strong>.
            </p>
            <form onSubmit={handleSubmitCollabRequest} className="space-y-3">
              <div>
                <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1.5">Role / Instrument You Offer</label>
                <input
                  type="text"
                  required
                  value={collabRole}
                  onChange={e => setCollabRole(e.target.value)}
                  placeholder="e.g. Vocal Harmonies, Drums, Mixing"
                  className="studio-input w-full text-xs"
                />
              </div>
              <div>
                <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1.5">Pitch Message</label>
                <textarea
                  rows={3}
                  value={collabMsg}
                  onChange={e => setCollabMsg(e.target.value)}
                  placeholder="I loved the groove! I'd love to track harmonies on the chorus..."
                  className="studio-input w-full text-xs"
                />
              </div>
              <button type="submit" disabled={sendingCollab} className="studio-btn-amber w-full py-2.5 text-[11px] cursor-pointer">
                {sendingCollab ? 'Sending Request...' : 'Send Collaboration Request'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showUploadSongModal && (
        <UploadSongModal
          repo={repoData}
          currentBranch={currentBranch}
          onClose={() => setShowUploadSongModal(false)}
          onUploaded={(uploadedSong) => {
            setSongsRefreshKey(k => k + 1);
            setActiveTab('songs');
            if (uploadedSong) addToQueue(uploadedSong);
          }}
        />
      )}

    </div>
  );
};
