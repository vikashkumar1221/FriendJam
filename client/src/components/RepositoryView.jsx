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
import { 
  GitBranch, 
  Music, 
  FileText, 
  GitCommit, 
  GitPullRequest, 
  Settings, 
  Trash2, 
  Layers, 
  Sliders, 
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
  X
} from 'lucide-react';

export const RepositoryView = ({ repo, onBackToDashboard, onViewProfile, onRepoDeleted, onOpenRepo }) => {
  const { toast } = useToast();
  const { addToQueue } = usePlayer();
  const [currentBranch, setCurrentBranch] = useState(repo.defaultBranch || 'main');
  const [branches, setBranches] = useState([]);
  const [activeTab, setActiveTab] = useState('songs'); // 'songs', 'tracks', 'lyrics', 'commits', 'pulls', 'branches', 'settings', 'recovery'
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
    { id: 'tracks', label: 'Multitrack Studio', icon: Music },
    { id: 'lyrics', label: 'Lyrics Editor', icon: FileText },
    { id: 'commits', label: 'Commits Log', icon: GitCommit },
    { id: 'pulls', label: 'Pull Requests', icon: GitPullRequest },
    { id: 'branches', label: 'Branches', icon: GitBranch },
    { id: 'settings', label: 'Collaborators & Access', icon: Settings },
    { id: 'recovery', label: 'Trash & Audit', icon: Trash2 },
  ];

  const canUpload = ['contributor', 'maintainer', 'owner'].includes(userRole);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      
      {/* Top Breadcrumb Nav */}
      <div className="flex items-center justify-between text-xs">
        <button
          onClick={onBackToDashboard}
          className="hover:text-[#a84c26] flex items-center space-x-1.5 font-medium text-[#7a7e85] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to All Songs</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {canUpload && (
            <button
              onClick={() => setShowUploadSongModal(true)}
              className="studio-btn-amber px-3.5 py-1.5 text-xs font-bold inline-flex items-center space-x-1.5 shadow-sm cursor-pointer"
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
                className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold flex items-center space-x-1.5 transition-colors shadow-sm cursor-pointer ${
                  repoData.visibility === 'private'
                    ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100'
                }`}
                title="Click to toggle repository visibility between Public and Private"
              >
                {repoData.visibility === 'private' ? <Lock className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
                <span>{togglingVis ? 'Updating...' : (repoData.visibility === 'private' ? 'Private → Make Public' : 'Public → Make Private')}</span>
              </button>

              <button
                onClick={handleTogglePin}
                disabled={togglingPin}
                className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold flex items-center space-x-1.5 transition-colors shadow-sm cursor-pointer ${
                  repoData.isPinned
                    ? 'bg-[#5c4034] border-[#5c4034] text-[#f3e9dc]'
                    : 'bg-white dark:bg-[#1e1714] border-[#dfd3c3] dark:border-[#3c2d25] text-[#5c4034] dark:text-[#f3e9dc] hover:bg-[#f3e9dc]'
                }`}
                title="Pin or unpin this repository on your public musician portfolio"
              >
                <Pin className="w-3.5 h-3.5" />
                <span>{repoData.isPinned ? 'Pinned' : 'Pin'}</span>
              </button>
            </>
          )}

          {repoData.visibility !== 'private' && (
            <button
              onClick={handleFork}
              disabled={forking}
              className="px-3 py-1.5 rounded-xl border bg-white dark:bg-[#1e1714] border-[#dfd3c3] dark:border-[#3c2d25] text-[#5c4034] dark:text-[#f3e9dc] hover:bg-[#f3e9dc] text-xs font-mono font-bold flex items-center space-x-1.5 transition-colors shadow-sm cursor-pointer"
              title="Fork this song repository (branches, lyrics & stems) into your studio"
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>{forking ? 'Forking...' : `Fork${repoData.forkCount ? ` (${repoData.forkCount})` : ''}`}</span>
            </button>
          )}

          {userRole === 'viewer' && repoData.visibility !== 'private' && (
            <button
              onClick={() => setShowCollabModal(true)}
              className="studio-btn-amber px-3.5 py-1.5 text-xs font-bold inline-flex items-center space-x-1.5 shadow-sm cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Request Collab</span>
            </button>
          )}

          <button
            onClick={handleToggleStar}
            className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold flex items-center space-x-1.5 transition-colors shadow-sm cursor-pointer ${
              isStarred
                ? 'bg-[#fff7ed] border-[#f5be57] text-[#a84c26]'
                : 'bg-white dark:bg-[#1e1714] border-[#dfd3c3] dark:border-[#3c2d25] text-[#5c4034] dark:text-[#f3e9dc]'
            }`}
            title="Star / Favorite this song"
          >
            <Heart className={`w-3.5 h-3.5 ${isStarred ? 'fill-[#a84c26] text-[#a84c26]' : ''}`} />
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
            className="px-3 py-1.5 rounded-xl bg-white border border-[#dfd3c3] text-[#5c4034] hover:bg-[#f3e9dc] text-xs font-mono font-bold flex items-center space-x-1.5 transition-colors shadow-sm cursor-pointer"
            title="Copy shareable link to this musician's public repositories"
          >
            <span>{copiedLink ? 'COPIED!' : 'SHARE PORTFOLIO'}</span>
          </button>

          <span className="bg-[#f3e9dc] text-[#5c4034] px-2.5 py-1 rounded-full font-bold uppercase text-[10px] font-mono border border-[#dfd3c3]">
            {userRole}
          </span>
        </div>
      </div>

      {/* Main Repository Header Card */}
      <div className="bg-white p-6 sm:p-7 rounded-3xl border border-[#e8e4dc] shadow-soft space-y-5">
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 border-b border-[#ece8e1] pb-5">
          
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <button
                onClick={() => onViewProfile && onViewProfile(repoData.owner?.username || 'vikash')}
                className="text-[#a67c52] hover:text-[#5c4034] hover:underline font-bold transition-colors cursor-pointer flex items-center space-x-1"
                title={`View all public songs by @${repoData.owner?.username || 'vikash'}`}
              >
                <span>@{repoData.owner?.username || 'vikash'}</span>
                <span className="text-[10px] bg-[#5c4034]/10 text-[#5c4034] px-1.5 py-0.2 rounded-md">View Musician Repos ➔</span>
              </button>
              <span className="text-[#dfd3c3]">/</span>
              <span className="text-[#5c4034] font-bold">{repoData.slug}</span>
              <span className={`px-2 py-0.5 rounded-full uppercase text-[10px] font-bold border inline-flex items-center space-x-1 ${
                repoData.visibility === 'private'
                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                  : repoData.visibility === 'unlisted'
                    ? 'bg-slate-100 text-slate-700 border-slate-300'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}>
                {repoData.visibility === 'private' ? <Lock className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
                <span>{repoData.visibility}</span>
              </span>
              {repoData.isPinned && (
                <span className="bg-[#5c4034] text-[#f3e9dc] px-2 py-0.5 rounded-full uppercase text-[10px] font-bold inline-flex items-center space-x-1">
                  <Pin className="w-2.5 h-2.5" />
                  <span>Pinned</span>
                </span>
              )}
              {repoData.collaborationStatus === 'open' && repoData.visibility !== 'private' && (
                <span className="bg-[#f3e9dc] text-[#5c4034] border border-[#dfd3c3] px-2 py-0.5 rounded-full text-[10px] font-bold">
                  Open to Collab
                </span>
              )}
            </div>

            {repoData.forkedFrom && (
              <div className="text-[11px] font-mono text-[#816a5d] flex items-center space-x-1">
                <GitFork className="w-3 h-3" />
                <span>Forked from</span>
                <button
                  onClick={() => onViewProfile && repoData.forkedFrom.owner?.username && onViewProfile(repoData.forkedFrom.owner.username)}
                  className="text-[#a67c52] font-bold hover:underline"
                >
                  @{repoData.forkedFrom.owner?.username || 'artist'}/{repoData.forkedFrom.slug || repoData.forkedFrom.name}
                </button>
              </div>
            )}

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1c1e21] font-sans">
              {repoData.name}
            </h1>

            {repoData.description && (
              <p className="text-xs sm:text-sm text-[#5b5f69] max-w-2xl leading-relaxed pt-0.5">
                {repoData.description}
              </p>
            )}

            {repoData.lookingFor?.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] font-mono uppercase text-[#816a5d] font-bold">Looking for:</span>
                {repoData.lookingFor.map(role => (
                  <span key={role} className="px-2 py-0.5 rounded-md bg-[#fbf7f2] border border-[#dfd3c3] text-[10px] font-mono font-bold text-[#5c4034]">
                    {role}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Key musical parameters pills */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono">
            <div className="bg-[#f8f6f2] border border-[#e4dfd6] px-3.5 py-2 rounded-2xl text-center min-w-20 shadow-sm">
              <span className="text-[10px] text-[#8c9099] block font-bold">KEY</span>
              <span className="font-bold text-sm text-[#1c1e21]">{repoData.keySignature}</span>
            </div>

            <div className="bg-[#f8f6f2] border border-[#e4dfd6] px-3.5 py-2 rounded-2xl text-center min-w-20 shadow-sm">
              <span className="text-[10px] text-[#8c9099] block font-bold">TEMPO</span>
              <span className="font-bold text-sm text-[#1c1e21]">{repoData.bpm} BPM</span>
            </div>

            <div className="bg-[#f8f6f2] border border-[#e4dfd6] px-3.5 py-2 rounded-2xl text-center min-w-20 shadow-sm">
              <span className="text-[10px] text-[#8c9099] block font-bold">METER</span>
              <span className="font-bold text-sm text-[#1c1e21]">{repoData.timeSignature}</span>
            </div>

            <div className="bg-gradient-to-r from-[#a84c26] to-[#87381a] text-white px-4 py-2 rounded-2xl text-center min-w-24 shadow-copper">
              <span className="text-[10px] text-[#f5be57] block font-bold uppercase">STATUS</span>
              <span className="font-bold text-sm uppercase">{repoData.status}</span>
            </div>
          </div>

        </div>

        {/* Branch Selector & Active Workspace Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
          
          <div className="flex items-center space-x-2.5">
            <span className="text-[#7a7e85] font-medium font-mono">BRANCH:</span>
            
            <div className="relative">
              <button
                onClick={() => setShowBranchMenu(!showBranchMenu)}
                className="flex items-center space-x-2 px-3 py-1.5 rounded-full border border-[#e2ded5] bg-[#f8f6f2] hover:bg-[#f3efe9] font-semibold text-[#1c1e21] transition-all shadow-sm"
              >
                <GitBranch className="w-3.5 h-3.5 text-[#a84c26]" />
                <span>{currentBranch}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#8c9099]" />
              </button>

              {showBranchMenu && (
                <div className="absolute left-0 mt-2 w-64 bg-white rounded-2xl shadow-soft-lg border border-[#e2ded5] z-40 p-2 text-xs">
                  <div className="font-bold uppercase text-[10px] text-[#8c9099] px-2.5 py-1.5 border-b border-[#ece8e1] mb-1 font-mono">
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
                        className={`w-full text-left px-2.5 py-1.5 rounded-xl border flex items-center justify-between transition-colors ${
                          currentBranch === b.name 
                            ? 'bg-[#fff7ed] border-[#fed7aa] text-[#9a3412] font-bold' 
                            : 'bg-white hover:bg-[#f5f2ec] border-transparent text-[#2b2d30]'
                        }`}
                      >
                        <span>{b.name}</span>
                        {b.name === (repoData.defaultBranch || 'main') && (
                          <span className="text-[9px] bg-[#1c1e21] text-white px-1.5 py-0.2 rounded-full">default</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {currentBranch === (repoData.defaultBranch || 'main') ? (
              <span className="bg-[#f0f9f4] text-[#059669] border border-[#a7f3d0] px-2.5 py-0.5 rounded-full text-[11px] font-bold flex items-center space-x-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Protected Branch</span>
              </span>
            ) : (
              <span className="bg-[#f0ede6] text-[#555962] px-2.5 py-0.5 rounded-full text-[11px] font-medium font-mono">
                Independent Contributor Branch
              </span>
            )}
          </div>

          <div className="text-[11px] text-[#8c9099] font-mono">
            Song ID: <code className="bg-[#f0ede6] px-2 py-0.5 rounded-md text-[#3a3d44]">{repoData._id}</code>
          </div>

        </div>

      </div>

      {/* Workshop Navigation Tabs as Elegant Pills */}
      <div className="flex overflow-x-auto pb-1 gap-2 text-xs font-sans">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 font-bold rounded-full flex items-center space-x-2 whitespace-nowrap transition-all ${
                isActive 
                  ? 'studio-btn-primary shadow-sm' 
                  : 'bg-white text-[#555962] hover:bg-[#ede8dc] border border-[#e4dfd6]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#e5a83b]' : 'text-[#7a7e85]'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <main className="transition-opacity">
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

        {activeTab === 'recovery' && (
          <TrashAuditWorkspace 
            repo={repoData} 
            userRole={userRole} 
          />
        )}
      </main>

      {showCollabModal && (
        <div className="fixed inset-0 z-50 bg-[#5c4034]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#fbf7f2] max-w-md w-full p-6 rounded-3xl shadow-2xl border border-[#dfd3c3] space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#dfd3c3] pb-3">
              <span className="font-bold uppercase tracking-wider text-[#5c4034] font-mono">
                Request to Collaborate
              </span>
              <button onClick={() => setShowCollabModal(false)} className="text-[#5c4034] p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[#6e5a4a] leading-relaxed">
              Send a collaboration pitch to <strong>@{repoData.owner?.username}</strong> for <strong>{repoData.name}</strong>.
            </p>
            <form onSubmit={handleSubmitCollabRequest} className="space-y-3">
              <div>
                <label className="block font-bold mb-1">ROLE / INSTRUMENT YOU OFFER</label>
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
                <label className="block font-bold mb-1">PITCH MESSAGE</label>
                <textarea
                  rows={3}
                  value={collabMsg}
                  onChange={e => setCollabMsg(e.target.value)}
                  placeholder="I loved the groove! I'd love to track harmonies on the chorus..."
                  className="studio-input w-full text-xs"
                />
              </div>
              <button type="submit" disabled={sendingCollab} className="studio-btn-amber w-full py-2.5 font-bold text-xs">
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
