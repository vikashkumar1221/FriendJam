import React, { useState, useEffect, useRef } from 'react';
import {
  Disc3,
  Users,
  FolderKanban,
  GitBranch,
  GitCommit,
  GitFork,
  Music,
  Play,
  Pause,
  Search,
  Share2,
  Check,
  ArrowLeft,
  ArrowRight,
  MessageSquare,
  ShieldCheck,
  UserPlus,
  Globe,
  Lock,
  Pin,
  MapPin,
  Heart,
  Layers,
  X,
  Settings,
  ChevronDown,
  VolumeX
} from 'lucide-react';
import { api, getAudioStreamUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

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

export const MusicianProfileView = ({
  targetUsername,
  onBack,
  onOpenRepo,
  onOpenMessage,
  onInviteModal,
  onEditProfile,
  isPublicGuest = false,
  onNavigate
}) => {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('repositories');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [selectedKey, setSelectedKey] = useState('all');
  const [selectedVisibility, setSelectedVisibility] = useState('all');
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [isSavedArtist, setIsSavedArtist] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);

  const [playingTrackId, setPlayingTrackId] = useState(null);
  const audioRef = useRef(null);

  const [forkingId, setForkingId] = useState('');
  const [updatingId, setUpdatingId] = useState('');
  const [collabTargetRepo, setCollabTargetRepo] = useState(null);
  const [collabRole, setCollabRole] = useState('Vocals');
  const [collabMsg, setCollabMsg] = useState('');
  const [sendingCollab, setSendingCollab] = useState(false);

  useEffect(() => {
    if (targetUsername) loadProfile(targetUsername);
    return () => {
      if (audioRef.current) audioRef.current.pause();
    };
  }, [targetUsername]);

  const loadProfile = async (username) => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getPublicProfile(username);
      setProfileData(data);
      setIsFollowing(Boolean(data.user?.isFollowing));
      setFollowersCount(Number(data.user?.followersCount || 0));
      setIsSavedArtist(Boolean(data.user?.isSaved));
    } catch (err) {
      setError(err.message || 'Could not load musician portfolio.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleFollow = async () => {
    if (!currentUser) {
      toast.info('Please log in to follow artists.');
      return;
    }
    try {
      const res = await api.toggleFollow(targetUsername);
      setIsFollowing(res.isFollowing);
      setFollowersCount(res.followersCount);
      toast.success(res.isFollowing ? `Following @${targetUsername}` : `Unfollowed @${targetUsername}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleToggleSaveArtist = async () => {
    if (!currentUser) {
      toast.info('Please log in to save artists.');
      return;
    }
    try {
      const res = await api.toggleSaveArtist(targetUsername);
      setIsSavedArtist(res.isSaved);
      toast.success(res.isSaved ? `Saved @${targetUsername}` : `Removed @${targetUsername} from saved`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleBlockUser = async () => {
    if (!currentUser) return;
    try {
      const res = await api.toggleBlockUser(targetUsername);
      setIsBlocked(res.isBlocked);
      toast.success(res.isBlocked ? `Blocked @${targetUsername}` : `Unblocked @${targetUsername}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleReportUser = async () => {
    if (!currentUser) {
      toast.info('Please log in to report a profile.');
      return;
    }
    const reason = window.prompt(`Why are you reporting @${targetUsername}?`);
    if (!reason || !reason.trim()) return;
    try {
      await api.submitReport({ targetType: 'user', targetUsername, reason: reason.trim() });
      toast.success('Report submitted for review.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCopyProfileLink = () => {
    const profileUrl = `${window.location.origin}/u/${targetUsername}`;
    navigator.clipboard.writeText(profileUrl);
    setCopiedLink(true);
    toast.success('Portfolio link copied!');
    setTimeout(() => setCopiedLink(false), 2200);
  };

  const toggleTrackAudio = (trackId, audioUrl = '') => {
    if (!audioUrl) return;
    if (playingTrackId === trackId) {
      if (audioRef.current) audioRef.current.pause();
      setPlayingTrackId(null);
    } else {
      setPlayingTrackId(trackId);
      if (audioRef.current) {
        audioRef.current.src = getAudioStreamUrl(audioUrl);
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(e => {
          setPlayingTrackId(null);
          toast.info('Audio preview unavailable: ' + e.message);
        });
      }
    }
  };

  const handleToggleVisibility = async (repo) => {
    const nextVis = repo.visibility === 'private' ? 'public' : 'private';
    setUpdatingId(`vis-${repo._id}`);
    try {
      await api.updateRepo(repo._id, { visibility: nextVis });
      toast.success(`"${repo.name}" is now ${nextVis}.`);
      loadProfile(targetUsername);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingId('');
    }
  };

  const handleTogglePin = async (repo) => {
    const nextPin = !repo.isPinned;
    setUpdatingId(`pin-${repo._id}`);
    try {
      await api.updateRepo(repo._id, { isPinned: nextPin });
      toast.success(nextPin ? `Pinned "${repo.name}".` : `Unpinned "${repo.name}".`);
      loadProfile(targetUsername);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingId('');
    }
  };

  const handleFork = async (repo) => {
    if (!currentUser) {
      if (onNavigate) onNavigate('/signup');
      return;
    }
    setForkingId(repo._id);
    try {
      const res = await api.forkRepo(repo._id);
      toast.success(res.message || `Forked "${repo.name}"!`);
      if (onOpenRepo && res.repository) onOpenRepo(res.repository);
      else loadProfile(targetUsername);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setForkingId('');
    }
  };

  const handleOpenCollabModal = (repo) => {
    if (!currentUser) {
      if (onNavigate) onNavigate('/signup');
      return;
    }
    setCollabTargetRepo(repo);
    setCollabRole(currentUser.primaryRole || 'Vocals');
    setCollabMsg('');
  };

  const handleSubmitCollab = async (e) => {
    e.preventDefault();
    if (!collabTargetRepo) return;
    setSendingCollab(true);
    try {
      await api.requestCollab(collabTargetRepo._id, {
        roleRequested: collabRole,
        message: collabMsg
      });
      toast.success(`Collaboration request sent for "${collabTargetRepo.name}"!`);
      setCollabTargetRepo(null);
      setCollabMsg('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSendingCollab(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[75vh] bg-transparent flex flex-col items-center justify-center space-y-3 font-mono text-white">
        <Disc3 className="w-8 h-8 animate-spin text-[#e89a48]" />
        <span className="text-xs uppercase tracking-[0.22em] text-white/70">
          Loading @{targetUsername}...
        </span>
      </div>
    );
  }

  if (error || !profileData) {
    return (
      <div className="relative min-h-screen bg-[#0b0f0d] text-white p-8 flex flex-col items-center justify-center text-center space-y-4">
        <div
          className="fixed inset-0 bg-cover bg-center bg-no-repeat pointer-events-none"
          style={{ backgroundImage: `url('/images/elixara-bg.jpg')` }}
        />
        <div className="fixed inset-0 elixara-vignette pointer-events-none" />
        <div className="relative z-10 flex flex-col items-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#1a2820]/75 border border-[#e89a48]/40 text-[#e89a48] flex items-center justify-center font-display text-2xl">
          ?
        </div>
        <h2 className="font-display uppercase text-3xl tracking-wide">Musician Not Found</h2>
        <p className="text-xs text-white/60 max-w-md">
          {error || `The musician @${targetUsername} has not published any repositories yet.`}
        </p>
        <button
          onClick={onBack || (() => onNavigate && onNavigate('/'))}
          className="bg-[#f4f6f5] text-[#0b0f0d] hover:bg-[#e89a48] hover:text-white px-5 py-2.5 rounded-full font-mono uppercase text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return</span>
        </button>
        </div>
      </div>
    );
  }

  const { user: profileUser, repositories = [], contributions = [], sampleTakes = [], stats = {} } = profileData;
  const isSelf = currentUser && currentUser.username === profileUser.username;
  const isOpenToCollab = profileUser.openToCollaborate !== false;
  const portraitSrc = LOCAL_PORTRAITS[profileUser.username] || profileUser.avatar || '';

  const pinnedRepos = repositories.filter(r => r.isPinned);
  const hasActiveFilter = Boolean(searchQuery || selectedGenre !== 'all' || selectedKey !== 'all' || selectedVisibility !== 'all');

  const filteredRepos = repositories.filter(r => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q ||
      r.name?.toLowerCase().includes(q) ||
      r.description?.toLowerCase().includes(q) ||
      r.genre?.toLowerCase().includes(q) ||
      (r.lookingFor || []).some(lf => lf.toLowerCase().includes(q));
    const matchesGenre = selectedGenre === 'all' || r.genre?.toLowerCase() === selectedGenre.toLowerCase();
    const matchesKey = selectedKey === 'all' || r.keySignature?.toLowerCase() === selectedKey.toLowerCase();
    const matchesVis = selectedVisibility === 'all' || r.visibility === selectedVisibility;
    return matchesSearch && matchesGenre && matchesKey && matchesVis;
  });

  const nonPinnedFilteredRepos = (!hasActiveFilter && pinnedRepos.length > 0)
    ? filteredRepos.filter(r => !r.isPinned)
    : filteredRepos;

  const allGenres = ['all', ...(stats.genres || [])];
  const allKeys = ['all', ...(stats.keys || [])];
  const firstOpenPublicRepo = repositories.find(r => r.visibility === 'public' && r.collaborationStatus !== 'closed');

  const renderRepoCard = (repo, isPinnedSection = false) => {
    const hasAudio = Boolean(repo.previewAudioUrl);
    const isThisPlaying = playingTrackId === repo._id;
    const bars = (repo.previewWaveform?.length > 10
      ? repo.previewWaveform.slice(0, 26).map(v => Math.max(18, Math.min(100, Math.round(v * 100))))
      : [22, 38, 60, 82, 48, 92, 70, 42, 68, 88, 62, 44, 78, 32, 58, 82, 46, 34, 62, 40]);

    return (
      <article
        key={`${isPinnedSection ? 'pin-' : ''}${repo._id}`}
        className={`rounded-2xl p-4 sm:p-5 border transition-all flex flex-col h-full ${
          isPinnedSection
            ? 'bg-gradient-to-br from-[#16221b] via-[#121a15] to-[#0f1612] border-[#e89a48]/45 shadow-[0_14px_40px_-18px_rgba(232, 154, 72,0.45)]'
            : 'bg-[#121a15]/60 backdrop-blur-xl border-white/10 hover:border-[#e89a48]/50'
        }`}
      >
        {/* Title + Visibility */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            {repo.isPinned ? (
              <Pin className="w-3.5 h-3.5 text-[#e89a48] shrink-0" />
            ) : (
              <Disc3 className="w-3.5 h-3.5 text-white/45 shrink-0" />
            )}
            <h3
              onClick={() => onOpenRepo && onOpenRepo(repo)}
              className="font-display uppercase text-xl tracking-wide text-white truncate hover:text-[#e89a48] transition-colors cursor-pointer"
            >
              {repo.name}
            </h3>
          </div>

          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold capitalize border shrink-0 inline-flex items-center gap-1 ${
            repo.visibility === 'private'
              ? 'bg-stone-900/80 text-amber-200 border-stone-600/60'
              : repo.visibility === 'unlisted'
                ? 'bg-white/5 text-white/70 border-white/15'
                : 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60'
          }`}>
            {repo.visibility === 'private' ? <Lock className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
            <span>{repo.visibility || 'public'}</span>
          </span>
        </div>

        {repo.forkedFrom && (
          <div className="text-[10px] font-mono text-[#e89a48]/90 flex items-center gap-1 mt-1 truncate">
            <GitFork className="w-3 h-3 shrink-0" />
            <span className="truncate">
              Forked from @{repo.forkedFrom.owner?.username || 'artist'}/{repo.forkedFrom.slug || repo.forkedFrom.name}
            </span>
          </div>
        )}

        {/* Description (uniform 2-line rhythm for aligned cards) */}
        <p className="text-xs text-white/60 leading-relaxed line-clamp-2 min-h-[2.45rem] mt-2">
          {repo.description || 'Collaborative song repository with stems, branches, and lyrics.'}
        </p>

        {/* Compact Specs */}
        <div className="flex flex-wrap items-center gap-1.5 mt-3 text-[10px] font-mono">
          <span className="px-2 py-0.5 rounded-md font-bold bg-[#f4f6f5] text-[#0b0f0d]">
            {repo.genre || 'Indie'}
          </span>
          <span className="px-1.5 py-0.5 rounded-md text-white/70 bg-white/5 border border-white/10">
            {repo.bpm || 120} BPM
          </span>
          <span className="px-1.5 py-0.5 rounded-md text-white/70 bg-white/5 border border-white/10">
            {repo.keySignature || 'C Major'}
          </span>
          <span className="px-1.5 py-0.5 rounded-md text-white/70 bg-white/5 border border-white/10">
            {repo.timeSignature || '4/4'}
          </span>
        </div>

        {repo.lookingFor?.length > 0 && repo.collaborationStatus !== 'closed' && (
          <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[10px] font-mono">
            <span className="text-[#e89a48] font-bold">Needs:</span>
            {repo.lookingFor.slice(0, 3).map((lf, idx) => (
              <span key={lf} className="text-white/70">
                {idx > 0 && <span className="text-white/30 mr-1.5">·</span>}
                {lf}
              </span>
            ))}
          </div>
        )}

        {/* Audio Preview */}
        <div className="mt-3 pt-3 border-t border-white/10">
          {hasAudio ? (
            <div className="flex items-center gap-2.5 bg-black/40 px-2.5 py-2 rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => toggleTrackAudio(repo._id, repo.previewAudioUrl)}
                data-cursor={isThisPlaying ? 'PAUSE' : 'PLAY'}
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                  isThisPlaying
                    ? 'bg-[#e89a48] text-white shadow-[0_0_20px_rgba(232, 154, 72,0.65)]'
                    : 'bg-[#f4f6f5] text-[#0b0f0d] hover:bg-[#e89a48] hover:text-white'
                }`}
                title={repo.previewLabel || 'Play demo preview'}
              >
                {isThisPlaying ? <Pause className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current ml-0.5" />}
              </button>
              <div className="flex-1 flex items-center gap-[2px] h-3.5">
                {bars.map((h, idx) => (
                  <span
                    key={idx}
                    className={`flex-1 rounded-full transition-colors ${
                      isThisPlaying ? 'bg-[#e89a48]' : 'bg-white/25'
                    }`}
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
              <span className="text-[10px] font-mono text-white/55 shrink-0">
                {isThisPlaying ? 'Playing' : (repo.previewDuration ? `${repo.previewDuration}s` : 'Demo')}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-white/35 py-1">
              <VolumeX className="w-3.5 h-3.5 shrink-0" />
              <span>No demo audio uploaded yet</span>
            </div>
          )}
        </div>

        {/* Footer Stats & Actions */}
        <div className="mt-auto pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-white/50">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1" title="Stems"><Layers className="w-3 h-3" />{repo.stemCount ?? 0}</span>
            <span className="inline-flex items-center gap-1" title="Branches"><GitBranch className="w-3 h-3" />{repo.branchCount ?? 0}</span>
            <span className="inline-flex items-center gap-1" title="Commits"><GitCommit className="w-3 h-3" />{repo.commitCount ?? 0}</span>
            <span className="inline-flex items-center gap-1" title="Stars"><Heart className="w-3 h-3" />{repo.starCount ?? 0}</span>
            <span className="inline-flex items-center gap-1" title="Forks"><GitFork className="w-3 h-3" />{repo.forkCount ?? 0}</span>
          </div>

          <div className="flex items-center gap-1.5">
            {isSelf ? (
              <>
                <button
                  type="button"
                  disabled={updatingId === `pin-${repo._id}`}
                  onClick={() => handleTogglePin(repo)}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors cursor-pointer ${
                    repo.isPinned
                      ? 'bg-[#e89a48] border-[#e89a48] text-white'
                      : 'border-white/15 text-white/70 hover:border-white/40 hover:text-white'
                  }`}
                >
                  {repo.isPinned ? 'Pinned' : 'Pin'}
                </button>
                <button
                  type="button"
                  disabled={updatingId === `vis-${repo._id}`}
                  onClick={() => handleToggleVisibility(repo)}
                  className="px-2 py-1 rounded-lg border border-white/15 text-white/70 hover:border-white/40 hover:text-white text-[10px] font-bold transition-colors cursor-pointer"
                >
                  {repo.visibility === 'private' ? 'Public' : 'Private'}
                </button>
              </>
            ) : (
              repo.visibility === 'public' && (
                <>
                  <button
                    type="button"
                    disabled={forkingId === repo._id}
                    onClick={() => handleFork(repo)}
                    className="px-2 py-1 rounded-lg border border-white/15 text-white/80 hover:border-[#e89a48] hover:text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <GitFork className="w-3 h-3" />
                    <span>{forkingId === repo._id ? '...' : 'Fork'}</span>
                  </button>
                  {repo.collaborationStatus !== 'closed' && (
                    <button
                      type="button"
                      onClick={() => handleOpenCollabModal(repo)}
                      className="px-2 py-1 rounded-lg bg-[#e89a48] hover:bg-[#f2b36a] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <UserPlus className="w-3 h-3" />
                      <span>Collab</span>
                    </button>
                  )}
                </>
              )
            )}
            <button
              type="button"
              onClick={() => onOpenRepo && onOpenRepo(repo)}
              className="pl-1 text-[11px] font-bold text-[#f4f6f5] hover:text-[#e89a48] inline-flex items-center gap-0.5 cursor-pointer"
            >
              <span>Open</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className={`relative min-h-screen ${isPublicGuest ? 'bg-[#0b0f0d]' : 'bg-transparent'} text-[#f4f6f5] px-4 sm:px-6 lg:px-8 pt-4 pb-24 font-sans selection:bg-[#e89a48] selection:text-[#0b0f0d] overflow-hidden`}>

      {isPublicGuest && (
        <div className="fixed inset-0 pointer-events-none z-0">
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-[1.01]"
            style={{ backgroundImage: `url('/images/elixara-bg.jpg')` }}
          />
          <div className="absolute inset-0 elixara-vignette" />
        </div>
      )}

      {/* Subtle Ambient Forest Glow */}
      <div className="pointer-events-none fixed -top-40 right-0 w-[460px] h-[460px] rounded-full bg-[#2e4a36]/25 blur-[120px]" />

      <div className="relative z-10 max-w-[1260px] mx-auto">
        {/* Slim Breadcrumb */}
        <div className="flex items-center justify-between gap-3 pb-4 mb-6 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={onBack || (() => onNavigate && onNavigate('/'))}
              className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-white/80 hover:border-[#e89a48] hover:text-white transition-colors cursor-pointer"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="text-xs font-mono text-white/50 flex items-center gap-1.5 truncate uppercase tracking-wider">
              <span>Musicians</span>
              <span>/</span>
              <span className="font-bold text-white truncate">@{profileUser.username}</span>
            </div>
          </div>

          {isPublicGuest && (
            <button
              onClick={() => onNavigate && onNavigate('/signup')}
              className="bg-[#f4f6f5] hover:bg-[#e89a48] text-[#0b0f0d] hover:text-white px-4 py-1.5 rounded-full font-mono uppercase tracking-[0.14em] text-[11px] font-bold transition-colors cursor-pointer"
            >
              Sign Up to Jam
            </button>
          )}
        </div>

        {/* Systematic 2-Column Editorial Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* LEFT COLUMN: Sticky Polaroid-Style Profile Sidebar */}
          <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-20 space-y-4">
            <div className="rounded-2xl bg-[#121a15]/60 backdrop-blur-xl border border-white/10 p-5 space-y-5">
              {/* Mini Cream Polaroid Avatar */}
              <div className="flex lg:flex-col items-center lg:items-start gap-4">
                <div className="polaroid-card p-1.5 pb-3 rounded-[2px] w-24 lg:w-full shrink-0 [transform:rotate(-1.2deg)]">
                  <div className="aspect-[4/4] lg:aspect-[4/3] overflow-hidden bg-[radial-gradient(circle_at_45%_25%,#8c4b1f_0%,#2b150a_65%,#0f0805_100%)] relative flex items-center justify-center">
                    {portraitSrc ? (
                      <img src={portraitSrc} alt={profileUser.displayName} className="w-full h-full object-cover object-top" />
                    ) : (
                      <span className="font-display text-5xl lg:text-7xl text-white/95">
                        {profileUser.displayName?.[0]?.toUpperCase() || profileUser.username[0].toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="pt-1.5 px-0.5 flex items-center justify-between text-[#111113] font-mono text-[9px] uppercase font-bold">
                    <span className="truncate">@{profileUser.username}</span>
                    <span className={`w-2 h-2 rounded-full shrink-0 ${isOpenToCollab ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                  </div>
                </div>

                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h1 className="font-display uppercase text-2xl sm:text-3xl tracking-wide text-white leading-none truncate">
                      {profileUser.displayName}
                    </h1>
                    <ShieldCheck className="w-4 h-4 text-[#e89a48] shrink-0" />
                  </div>
                  <p className="text-xs font-mono text-[#e89a48] font-bold">@{profileUser.username}</p>
                  <p className="text-xs text-white/65">{profileUser.primaryRole || 'Songwriter & Producer'}</p>
                </div>
              </div>

              {/* Status & Location */}
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border inline-flex items-center gap-1.5 ${
                  isOpenToCollab
                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60'
                    : 'bg-white/5 text-white/55 border-white/15'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${isOpenToCollab ? 'bg-emerald-400' : 'bg-white/40'}`} />
                  {isOpenToCollab ? 'Open to Collab' : 'Closed'}
                </span>
                {profileUser.location && (
                  <span className="text-[11px] font-mono text-white/55 inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#e89a48]" />
                    <span>{profileUser.location}</span>
                  </span>
                )}
              </div>

              {/* Bio */}
              <p className="text-xs text-white/65 leading-relaxed">
                {profileUser.bio || 'Independent artist composing and collaborating on FriendJam Studio.'}
              </p>

              {/* Actions */}
              <div className="flex flex-col gap-2">
                {!isSelf && currentUser && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleToggleFollow}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        isFollowing
                          ? 'bg-white/10 text-white border border-white/25 hover:bg-white/15'
                          : 'bg-white text-[#111613] hover:bg-white/90'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'} · {followersCount}
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleSaveArtist}
                      className={`py-2 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isSavedArtist
                          ? 'bg-[#e89a48]/20 border-[#e89a48]/50 text-[#f6d8ad]'
                          : 'border-white/15 bg-white/5 text-white/80 hover:border-white/35'
                      }`}
                      title="Save Artist"
                    >
                      <Heart className={`w-3.5 h-3.5 ${isSavedArtist ? 'fill-[#e89a48] text-[#e89a48]' : ''}`} />
                      <span>{isSavedArtist ? 'Saved' : 'Save'}</span>
                    </button>
                  </div>
                )}

                {!isSelf && firstOpenPublicRepo && (
                  <button
                    onClick={() => handleOpenCollabModal(firstOpenPublicRepo)}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#e89a48] hover:bg-[#f2b36a] text-white text-xs font-mono uppercase tracking-wider font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Request Collab</span>
                  </button>
                )}

                <div className="flex gap-2">
                  {isSelf && onEditProfile ? (
                    <button
                      onClick={onEditProfile}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#f4f6f5] hover:bg-[#e89a48] text-[#0b0f0d] hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Edit Profile</span>
                    </button>
                  ) : (
                    !isSelf && onOpenMessage && (
                      <button
                        onClick={() => onOpenMessage(profileUser.username)}
                        className="flex-1 py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Message</span>
                      </button>
                    )
                  )}

                  <button
                    onClick={handleCopyProfileLink}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      copiedLink
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-white/15 bg-white/5 text-white hover:border-white/40'
                    }`}
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Copied' : 'Share'}</span>
                  </button>
                </div>

                {!isSelf && onInviteModal && (
                  <button
                    onClick={onInviteModal}
                    className="w-full py-2 px-3 rounded-xl border border-white/15 text-white/80 hover:border-[#e89a48] hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Invite to Project</span>
                  </button>
                )}

                {!isSelf && currentUser && (
                  <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[10px] font-mono text-white/45">
                    <button type="button" onClick={handleBlockUser} className="hover:text-white cursor-pointer">
                      {isBlocked ? 'Unblock User' : 'Block User'}
                    </button>
                    <button type="button" onClick={handleReportUser} className="hover:text-rose-300 cursor-pointer">
                      Report User
                    </button>
                  </div>
                )}
              </div>

              {/* Instruments */}
              <div className="pt-4 border-t border-white/10 space-y-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-white/45 block">
                  Instruments
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(profileUser.instruments && profileUser.instruments.length > 0
                    ? profileUser.instruments
                    : [profileUser.primaryRole || 'Songwriting']
                  ).map((inst, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-md bg-white/5 text-white/80 text-[11px] font-mono border border-white/10"
                    >
                      {inst}
                    </span>
                  ))}
                </div>
              </div>

              {/* Compact 2×2 Stats */}
              <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
                  <span className="text-[10px] font-mono text-white/45 uppercase block">Repos</span>
                  <span className="font-display text-2xl text-white">{stats.totalSongs ?? repositories.length}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
                  <span className="text-[10px] font-mono text-white/45 uppercase block">Stems</span>
                  <span className="font-display text-2xl text-white">{stats.totalStemsRecorded ?? 0}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
                  <span className="text-[10px] font-mono text-white/45 uppercase block">Collabs</span>
                  <span className="font-display text-2xl text-white">{stats.totalCollaborations ?? contributions.length}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-black/40 border border-white/5 min-w-0">
                  <span className="text-[10px] font-mono text-white/45 uppercase block">Sound</span>
                  <span className="text-xs font-bold text-[#e89a48] truncate block mt-1.5" title={stats.genres?.[0] || 'Indie'}>
                    {stats.genres?.[0]?.split('/')[0]?.trim() || 'Indie'}
                  </span>
                </div>
              </div>
            </div>
          </aside>

          {/* RIGHT COLUMN: Tabs + Filters + Aligned Equal-Height Cards */}
          <section className="lg:col-span-8 xl:col-span-9 min-w-0 space-y-5">
            {/* Underline Tabs */}
            <div className="flex items-center gap-2 sm:gap-6 border-b border-white/10 overflow-x-auto no-scrollbar">
              {[
                { id: 'repositories', label: 'Repositories', count: repositories.length, icon: FolderKanban },
                { id: 'takes', label: 'Stems & Takes', count: sampleTakes.length, icon: Music },
                { id: 'collaborations', label: 'Contributions', count: contributions.length, icon: Users }
              ].map(tab => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`pb-3 px-1 font-mono uppercase tracking-[0.14em] text-[11px] font-bold whitespace-nowrap inline-flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#e89a48] text-white'
                        : 'border-transparent text-white/45 hover:text-white/85'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                      active ? 'bg-[#e89a48] text-white' : 'bg-white/10 text-white/60'
                    }`}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeTab === 'repositories' && (
              <div className="space-y-6">
                {/* Filter Row */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Find a song repository..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-[#121a15]/60 backdrop-blur-xl border border-white/10 focus:border-[#e89a48] rounded-xl text-xs text-white placeholder-white/40 outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { value: selectedGenre, setter: setSelectedGenre, options: allGenres, allLabel: 'All Genres' },
                      { value: selectedKey, setter: setSelectedKey, options: allKeys, allLabel: 'All Keys' },
                      ...(isSelf ? [{ value: selectedVisibility, setter: setSelectedVisibility, options: ['all', 'public', 'private', 'unlisted'], allLabel: 'All Visibility' }] : [])
                    ].map((sel, i) => (
                      <div key={i} className="relative">
                        <select
                          value={sel.value}
                          onChange={e => sel.setter(e.target.value)}
                          className="appearance-none pl-3 pr-7 py-2 bg-[#121a15]/60 backdrop-blur-xl border border-white/10 rounded-xl text-xs font-mono text-white/85 outline-none focus:border-[#e89a48] cursor-pointer capitalize"
                        >
                          {sel.options.map(opt => (
                            <option key={opt} value={opt}>{opt === 'all' ? sel.allLabel : opt}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-white/45 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
                      </div>
                    ))}
                    {hasActiveFilter && (
                      <button
                        onClick={() => {
                          setSearchQuery('');
                          setSelectedGenre('all');
                          setSelectedKey('all');
                          setSelectedVisibility('all');
                        }}
                        className="text-xs font-mono text-[#e89a48] hover:underline px-1 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Pinned */}
                {!hasActiveFilter && pinnedRepos.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="text-[11px] font-mono font-bold uppercase tracking-[0.2em] text-[#e89a48] flex items-center gap-1.5">
                      <Pin className="w-3.5 h-3.5" />
                      <span>Pinned Repositories</span>
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                      {pinnedRepos.map(repo => renderRepoCard(repo, true))}
                    </div>
                  </div>
                )}

                {/* All */}
                <div className="space-y-3">
                  {!hasActiveFilter && pinnedRepos.length > 0 && nonPinnedFilteredRepos.length > 0 && (
                    <h2 className="text-[11px] font-mono font-bold uppercase tracking-[0.2em] text-white/45">
                      All Repositories
                    </h2>
                  )}
                  {filteredRepos.length === 0 ? (
                    <div className="p-12 text-center bg-[#121a15]/60 backdrop-blur-xl rounded-2xl border border-white/10 space-y-2">
                      <FolderKanban className="w-7 h-7 mx-auto text-white/30" />
                      <p className="text-sm font-bold text-white">No matching song repositories</p>
                      <p className="text-xs text-white/50">Try adjusting your search or filter selections.</p>
                    </div>
                  ) : nonPinnedFilteredRepos.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                      {nonPinnedFilteredRepos.map(repo => renderRepoCard(repo, false))}
                    </div>
                  ) : null}
                </div>
              </div>
            )}

            {activeTab === 'takes' && (
              <div className="bg-[#121a15]/60 backdrop-blur-xl rounded-2xl p-5 border border-white/10 space-y-4">
                <div>
                  <h2 className="font-display uppercase text-2xl tracking-wide text-white">Recorded Takes &amp; Stems</h2>
                  <p className="text-xs text-white/55 mt-0.5">
                    Audition stems uploaded by @{profileUser.username} across public song repositories.
                  </p>
                </div>

                {sampleTakes.length === 0 ? (
                  <div className="p-10 text-center bg-black/30 rounded-xl text-xs text-white/45">
                    No public audio takes uploaded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-white/10">
                    {sampleTakes.map(t => (
                      <div key={t.takeId} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            onClick={() => toggleTrackAudio(t.takeId, t.audioUrl)}
                            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                              playingTrackId === t.takeId
                                ? 'bg-[#e89a48] text-white shadow-[0_0_20px_rgba(232, 154, 72,0.55)]'
                                : 'bg-[#f4f6f5] text-[#0b0f0d] hover:bg-[#e89a48] hover:text-white'
                            }`}
                          >
                            {playingTrackId === t.takeId ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
                          </button>
                          <div className="min-w-0">
                            <h4 className="font-bold text-xs sm:text-sm text-white truncate">{t.trackName} — {t.label}</h4>
                            <p className="text-[11px] text-white/50 font-mono truncate">
                              {t.repository?.name || 'Song'} · {t.category} · {t.repository?.bpm || 120} BPM · {t.repository?.keySignature || 'C Major'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto text-[11px] font-mono">
                          <span className="text-white/55">{t.duration ? `${t.duration}s` : '—'}</span>
                          <span className="px-2 py-0.5 rounded-md bg-[#e89a48]/20 border border-[#e89a48]/40 text-[#f6d8ad] font-bold">
                            {Math.round((t.sampleRate || 44100) / 100) / 10}kHz WAV
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'collaborations' && (
              <div className="bg-[#121a15]/60 backdrop-blur-xl rounded-2xl p-5 border border-white/10 space-y-4">
                <div>
                  <h2 className="font-display uppercase text-2xl tracking-wide text-white">Band Contributions</h2>
                  <p className="text-xs text-white/55 mt-0.5">
                    Public songs where @{profileUser.username} collaborates as a member.
                  </p>
                </div>

                {contributions.length === 0 ? (
                  <div className="p-10 text-center bg-black/30 rounded-xl text-xs text-white/45">
                    No external collaborations yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {contributions.map((c, i) => (
                      <div key={c._id || i} className="p-4 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <h4 className="font-display uppercase text-lg text-white truncate">{c.name}</h4>
                          <p className="text-[11px] text-[#e89a48] font-mono">@{c.owner?.username || 'artist'}</p>
                        </div>
                        <button
                          onClick={() => onOpenRepo && onOpenRepo(c)}
                          className="text-xs font-mono font-bold text-[#f4f6f5] hover:text-[#e89a48] shrink-0 cursor-pointer"
                        >
                          Open →
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Request Collab Modal */}
      {collabTargetRepo && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#121a15]/60 backdrop-blur-xl max-w-md w-full p-6 rounded-2xl shadow-2xl border border-[#e89a48]/35 space-y-4 text-xs text-white">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <span className="font-display uppercase text-2xl tracking-wide">Request Collaboration</span>
              <button onClick={() => setCollabTargetRepo(null)} className="p-1 text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-white/65 leading-relaxed">
              Send a collaboration pitch to <strong className="text-white">@{profileUser.username}</strong> for <strong className="text-white">{collabTargetRepo.name}</strong>.
            </p>
            <form onSubmit={handleSubmitCollab} className="space-y-3">
              <div>
                <label className="block font-mono uppercase text-[10px] text-white/55 mb-1">Song Repository</label>
                <select
                  value={collabTargetRepo._id}
                  onChange={e => {
                    const match = repositories.find(r => r._id === e.target.value);
                    if (match) setCollabTargetRepo(match);
                  }}
                  className="w-full px-3 py-2 bg-[#0b0f0d] border border-white/15 rounded-xl text-white text-xs outline-none focus:border-[#e89a48]"
                >
                  {repositories.filter(r => r.visibility === 'public' && r.collaborationStatus !== 'closed').map(r => (
                    <option key={r._id} value={r._id}>{r.name} ({r.bpm} BPM · {r.keySignature})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-mono uppercase text-[10px] text-white/55 mb-1">Role / Instrument</label>
                <input
                  type="text"
                  required
                  value={collabRole}
                  onChange={e => setCollabRole(e.target.value)}
                  placeholder="e.g. Vocals, Lead Guitar, Drums, Mixing"
                  className="w-full px-3 py-2 bg-[#0b0f0d] border border-white/15 rounded-xl text-white text-xs outline-none focus:border-[#e89a48]"
                />
              </div>
              <div>
                <label className="block font-mono uppercase text-[10px] text-white/55 mb-1">Message</label>
                <textarea
                  rows={3}
                  value={collabMsg}
                  onChange={e => setCollabMsg(e.target.value)}
                  placeholder="Hey! I'd love to add harmonies / stems to this track..."
                  className="w-full px-3 py-2 bg-[#0b0f0d] border border-white/15 rounded-xl text-white text-xs outline-none focus:border-[#e89a48]"
                />
              </div>
              <button
                type="submit"
                disabled={sendingCollab}
                className="w-full py-2.5 rounded-xl bg-[#e89a48] hover:bg-[#f2b36a] text-white font-mono uppercase tracking-[0.16em] font-bold text-xs cursor-pointer"
              >
                {sendingCollab ? 'Sending...' : 'Send Collaboration Request'}
              </button>
            </form>
          </div>
        </div>
      )}

      <audio ref={audioRef} preload="none" onEnded={() => setPlayingTrackId(null)} />
    </div>
  );
};
