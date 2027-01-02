import React, { useState, useEffect, useRef } from 'react';
import { api, getAudioStreamUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePlayer } from '../context/PlayerContext';
import {
  Plus,
  GitBranch,
  GitFork,
  Music,
  Search,
  ArrowRight,
  Sliders,
  CheckCircle,
  Heart,
  Sparkles,
  Globe,
  Lock,
  Pin,
  Play,
  Pause,
  MapPin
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

const PageHeader = ({ eyebrow, title, subtitle, right }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b border-white/[0.1] pb-8">
    <div className="space-y-2">
      <p className="editorial-eyebrow">{eyebrow}</p>
      <h1 className="elixara-headline text-4xl sm:text-5xl font-light leading-[1.05] text-white">
        {title}
      </h1>
      {subtitle && (
        <p className="font-editorial italic text-lg text-[#b5beb9]">
          {subtitle}
        </p>
      )}
    </div>
    {right && <div className="shrink-0">{right}</div>}
  </div>
);

/* -------------------------------------------------------------------------- */
/* 1. SONGS & REPOSITORIES VIEW                                               */
/* -------------------------------------------------------------------------- */
const formatShortDuration = (sec) => {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
};

export const SongsRepositoryView = ({ allRepos = [], onOpenRepo, onOpenNewRepoModal, onRefreshRepos }) => {
  const { toast } = useToast();
  const { currentTrack, isPlaying, playSong, togglePlay, queue, refreshLibrary } = usePlayer();
  const [filterGenre, setFilterGenre] = useState('all');
  const [filterKey, setFilterKey] = useState('all');
  const [visibilityFilter, setVisibilityFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [togglingId, setTogglingId] = useState('');
  const [playableSongs, setPlayableSongs] = useState([]);

  useEffect(() => {
    let active = true;
    api.getPlayableSongs()
      .then(res => {
        if (!active) return;
        const list = res.songs || [];
        setPlayableSongs(list);
        if (list.length > 0 && queue.length === 0) {
          refreshLibrary();
        }
      })
      .catch(() => {
        // Fallback silently if offline
      });
    return () => {
      active = false;
    };
  }, [allRepos.length]);

  const songByRepoId = playableSongs.reduce((acc, song) => {
    const rid = song.repository?._id || song.repository;
    if (rid && !acc[rid]) acc[rid] = song;
    return acc;
  }, {});

  const handleCardPlay = (e, song) => {
    e.stopPropagation();
    if (!song?.audioUrl) return;
    if (currentTrack?._id === song._id) {
      togglePlay();
    } else {
      playSong(song, playableSongs);
    }
  };

  const dynamicGenres = ['all', ...Array.from(new Set(allRepos.map(r => r.genre).filter(Boolean)))];
  const dynamicKeys = ['all', ...Array.from(new Set(allRepos.map(r => r.keySignature).filter(Boolean)))];

  const filtered = allRepos.filter(r => {
    const matchGenre = filterGenre === 'all' || (r.genre || '').toLowerCase() === filterGenre.toLowerCase();
    const matchKey = filterKey === 'all' || (r.keySignature || '').toLowerCase() === filterKey.toLowerCase();
    const matchVis = visibilityFilter === 'all' || r.visibility === visibilityFilter;
    const q = search.toLowerCase();
    const matchSearch = !q ||
      r.name?.toLowerCase().includes(q) ||
      r.genre?.toLowerCase().includes(q) ||
      r.description?.toLowerCase().includes(q);
    return matchGenre && matchKey && matchVis && matchSearch;
  });

  const handleToggleVis = async (e, repo) => {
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

  return (
    <div className="px-5 sm:px-8 lg:px-12 py-8 lg:py-10 space-y-10 max-w-[1380px] mx-auto animate-editorial-reveal">
      <PageHeader
        eyebrow="01 / Catalog"
        title="Song Repositories"
        subtitle="Manage visibility, stems, and branches across your own and shared song projects."
        right={
          <button onClick={onOpenNewRepoModal} data-cursor="NEW" className="studio-btn-amber px-5 py-2.5 text-[11px] flex items-center space-x-2 cursor-pointer">
            <Plus className="w-4 h-4" />
            <span>New Song Repo</span>
          </button>
        }
      />

      <div className="studio-card p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full">
          <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
            <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search songs, genres..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="studio-input w-full pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <select value={visibilityFilter} onChange={e => setVisibilityFilter(e.target.value)} className="studio-input py-2 text-[11px] font-mono">
            <option value="all">All Visibility</option>
            <option value="public">Public</option>
            <option value="private">Private</option>
            <option value="unlisted">Unlisted</option>
          </select>
          <select value={filterKey} onChange={e => setFilterKey(e.target.value)} className="studio-input py-2 text-[11px] font-mono">
            {dynamicKeys.map(k => (
              <option key={k} value={k}>{k === 'all' ? 'All Keys' : k}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full">
          {dynamicGenres.map(g => (
            <button
              key={g}
              onClick={() => setFilterGenre(g)}
              className={`px-3 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-[0.12em] whitespace-nowrap transition-all cursor-pointer ${
                filterGenre === g
                  ? 'bg-[#e89a48] text-[#0b0f0d] font-bold'
                  : 'bg-white/5 border border-white/10 text-white/60 hover:text-white'
              }`}
            >
              {g === 'all' ? 'All' : g}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="studio-card p-14 text-center space-y-2">
          <Music className="w-8 h-8 mx-auto text-white/25" />
          <p className="font-display uppercase text-2xl text-white">No Matching Repos</p>
          <p className="text-xs text-white/50">Adjust your search filters or create a new song repository.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map(repo => {
            const repoSong = songByRepoId[repo._id];
            const isCurrentSong = Boolean(repoSong && currentTrack?._id === repoSong._id);
            const isThisPlaying = isCurrentSong && isPlaying;
            return (
            <div
              key={repo._id}
              onClick={() => onOpenRepo(repo)}
              data-cursor="OPEN"
              className={`studio-card p-5 cursor-pointer hover:border-[#e89a48]/55 hover:-translate-y-0.5 transition-all group flex flex-col justify-between ${
                isCurrentSong ? 'border-[#e89a48]/70 shadow-[0_0_28px_-10px_rgba(232,154,72,0.45)]' : ''
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={(e) => repoSong ? handleCardPlay(e, repoSong) : onOpenRepo(repo)}
                    title={repoSong ? (isThisPlaying ? `Pause ${repo.name}` : `Play ${repo.name}`) : 'Open repo to upload audio'}
                    aria-label={repoSong ? (isThisPlaying ? `Pause ${repo.name}` : `Play ${repo.name}`) : `Open ${repo.name}`}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                      isThisPlaying
                        ? 'bg-[#e89a48] text-[#0b0f0d] shadow-[0_0_18px_rgba(232,154,72,0.5)] scale-105'
                        : repoSong
                          ? 'bg-gradient-to-br from-[#2e4a36] to-[#e89a48] text-white hover:scale-105 hover:shadow-[0_0_16px_rgba(232,154,72,0.4)]'
                          : 'bg-white/10 text-white/55 hover:bg-white/15'
                    }`}
                  >
                    {repoSong ? (
                      isThisPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />
                    ) : (
                      <Music className="w-4 h-4" />
                    )}
                  </button>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {isThisPlaying && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase bg-emerald-400/20 text-emerald-300 border border-emerald-400/40 inline-flex items-center gap-1">
                        <span className="inline-flex items-end gap-[1.5px] h-2" aria-hidden="true">
                          <span className="w-[1.5px] h-full bg-emerald-300 eq-bar" style={{ animationDelay: '0s' }} />
                          <span className="w-[1.5px] h-full bg-emerald-300 eq-bar" style={{ animationDelay: '0.2s' }} />
                          <span className="w-[1.5px] h-full bg-emerald-300 eq-bar" style={{ animationDelay: '0.4s' }} />
                        </span>
                        <span>Playing</span>
                      </span>
                    )}
                    {repo.isPinned && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase bg-[#e89a48] text-[#0b0f0d] inline-flex items-center space-x-0.5">
                        <Pin className="w-2.5 h-2.5" />
                        <span>Pinned</span>
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase inline-flex items-center space-x-1 border ${
                      repo.visibility === 'private'
                        ? 'bg-stone-900 text-amber-200 border-amber-500/35'
                        : 'bg-emerald-950/70 text-emerald-300 border-emerald-700/50'
                    }`}>
                      {repo.visibility === 'private' ? <Lock className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
                      <span>{repo.visibility}</span>
                    </span>
                  </div>
                </div>
                <div>
                  <h3 className="font-display uppercase text-2xl tracking-wide text-white group-hover:text-[#e89a48] transition-colors leading-tight">
                    {repo.name}
                  </h3>
                  {repo.forkedFrom && (
                    <div className="text-[10px] font-mono text-[#e89a48]/85 inline-flex items-center space-x-1 mt-1">
                      <GitFork className="w-2.5 h-2.5" />
                      <span>Forked from @{repo.forkedFrom.owner?.username}/{repo.forkedFrom.slug}</span>
                    </div>
                  )}
                  <p className="text-xs text-white/55 line-clamp-2 mt-1.5 leading-relaxed">
                    {repo.description || 'Collaborative multitrack repository with live stems and version control.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-[#f4f6f5] text-[#0b0f0d] font-bold">{repo.genre || 'Indie'}</span>
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-white/65">{repo.bpm || 120} BPM</span>
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-white/65">{repo.keySignature || 'C Major'}</span>
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-white/65">{repo.branchCount || 1} {(repo.branchCount || 1) === 1 ? 'branch' : 'branches'}</span>
                  {repoSong?.duration > 0 && (
                    <span className="px-2 py-0.5 rounded bg-[#e89a48]/15 border border-[#e89a48]/30 text-[#f3cfa0]">
                      {formatShortDuration(repoSong.duration)}
                    </span>
                  )}
                </div>
              </div>
              <div className="pt-4 border-t border-white/10 mt-4 flex items-center justify-between gap-2">
                <div className="flex items-center space-x-2 text-xs">
                  <span className="inline-flex items-center space-x-1 font-mono text-[11px] text-white/70">
                    <GitBranch className="w-3.5 h-3.5 text-[#e89a48]" />
                    <span>{repo.defaultBranch || 'main'}</span>
                  </span>
                  {repo.myRole === 'owner' && (
                    <button
                      type="button"
                      disabled={togglingId === repo._id}
                      onClick={(e) => handleToggleVis(e, repo)}
                      className="px-2.5 py-0.5 rounded-full border border-white/15 hover:border-[#e89a48] hover:text-[#e89a48] text-[9px] font-mono uppercase font-bold text-white/65 cursor-pointer"
                    >
                      {togglingId === repo._id ? '...' : (repo.visibility === 'private' ? 'Set Public' : 'Set Private')}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {repoSong && (
                    <button
                      type="button"
                      onClick={(e) => handleCardPlay(e, repoSong)}
                      className={`px-2.5 py-1 rounded-full font-mono text-[9.5px] uppercase tracking-[0.12em] font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                        isThisPlaying
                          ? 'bg-[#e89a48] text-[#0b0f0d]'
                          : 'border border-white/20 text-white/80 hover:border-[#e89a48] hover:text-[#e89a48]'
                      }`}
                    >
                      {isThisPlaying ? <Pause className="w-2.5 h-2.5 fill-current" /> : <Play className="w-2.5 h-2.5 fill-current" />}
                      <span>{isThisPlaying ? 'Pause' : 'Play'}</span>
                    </button>
                  )}
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] font-bold text-[#e89a48] flex items-center space-x-1">
                    <span>Open</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. COLLABORATIONS & BANDS VIEW (Polaroid-inspired Collective Roster)       */
/* -------------------------------------------------------------------------- */
export const CollaborationsView = ({ allRepos = [], onOpenRepo, onInviteModal, onViewProfile }) => {
  const [musicians, setMusicians] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getDirectory()
      .then(res => setMusicians(res.musicians || []))
      .catch(() => setMusicians([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="px-5 sm:px-8 lg:px-12 py-8 lg:py-10 space-y-10 max-w-[1380px] mx-auto animate-editorial-reveal">
      <PageHeader
        eyebrow="02 / The Collective"
        title="Band & Collaborators"
        subtitle="Real musicians registered on FriendJam contributing stems, takes, and lyrics."
        right={
          <button onClick={onInviteModal} className="studio-btn-amber px-5 py-2.5 text-[11px] flex items-center space-x-2 cursor-pointer">
            <Plus className="w-4 h-4" />
            <span>Invite Member</span>
          </button>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map(i => <div key={i} className="h-52 rounded-2xl bg-white/5 animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {musicians.map(m => {
            const portrait = LOCAL_PORTRAITS[m.username];
            return (
              <div key={m.username} className="studio-card p-5 space-y-4 hover:border-[#e89a48]/50 group">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center space-x-3.5">
                    <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[radial-gradient(circle_at_45%_28%,#2e4a36_0%,#26140b_65%,#0b0f0d_100%)] text-[#f4f6f5] font-display text-2xl flex items-center justify-center shrink-0 border border-white/10">
                      {portrait ? (
                        <img src={portrait} alt={m.displayName} className="w-full h-full object-cover object-top" />
                      ) : (
                        (m.displayName || m.username)[0]?.toUpperCase()
                      )}
                    </div>
                    <div>
                      <h3 className="font-display uppercase text-xl tracking-wide text-white leading-tight">{m.displayName}</h3>
                      <p className="text-[11px] font-mono text-[#e89a48] mt-0.5">{m.primaryRole}</p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-mono uppercase font-bold bg-emerald-950/70 text-emerald-300 border border-emerald-700/50 shrink-0">
                    Active
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#0b0f0d] border border-white/10 flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-white/50 truncate">@{m.username}</span>
                  <span className="font-bold text-[#f4f6f5] whitespace-nowrap">{m.publicReposCount} songs · {m.collaborationsCount} collabs</span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <button
                    onClick={() => onViewProfile && onViewProfile(m.username)}
                    className="font-mono text-[11px] uppercase tracking-[0.14em] font-bold text-[#e89a48] hover:underline cursor-pointer"
                  >
                    View Portfolio →
                  </button>
                  {allRepos[0] && (
                    <button
                      onClick={() => onOpenRepo(allRepos[0])}
                      className="text-[11px] font-mono text-white/50 hover:text-white cursor-pointer"
                    >
                      Open Studio
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. DISCOVER & MATCHING VIEW (Public Repos + Artists Filter Hub)            */
/* -------------------------------------------------------------------------- */
export const ArtistsDirectoryView = ({ onOpenRepo, onViewProfile, onRefreshRepos }) => {
  const { toast } = useToast();
  const [tab, setTab] = useState('repos');
  const [artists, setArtists] = useState([]);
  const [repos, setRepos] = useState([]);
  const [facets, setFacets] = useState({ genres: [], keys: [], instruments: [] });
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState('');
  const [genre, setGenre] = useState('all');
  const [keySig, setKeySig] = useState('all');
  const [instrument, setInstrument] = useState('all');
  const [minBpm, setMinBpm] = useState('');
  const [maxBpm, setMaxBpm] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [sort, setSort] = useState('recent');

  const [playingId, setPlayingId] = useState(null);
  const [forkingId, setForkingId] = useState('');
  const audioRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadDiscovery();
    }, 200);
    return () => clearTimeout(timer);
  }, [q, genre, keySig, instrument, minBpm, maxBpm, openOnly, sort]);

  useEffect(() => {
    return () => {
      if (audioRef.current) audioRef.current.pause();
    };
  }, []);

  const loadDiscovery = async () => {
    setLoading(true);
    try {
      const [discoverRes, dirRes] = await Promise.all([
        api.discoverPublic({
          q,
          genre,
          key: keySig,
          instrument,
          minBpm,
          maxBpm,
          openToCollaborate: openOnly ? 'true' : '',
          sort
        }),
        api.getDirectory({
          q,
          instrument,
          genre,
          openToCollaborate: openOnly ? 'true' : ''
        })
      ]);
      setRepos(discoverRes.repositories || []);
      if (discoverRes.facets) setFacets(discoverRes.facets);
      setArtists(dirRes.musicians || []);
    } catch {
      setRepos([]);
      setArtists([]);
    } finally {
      setLoading(false);
    }
  };

  const resetFilters = () => {
    setQ('');
    setGenre('all');
    setKeySig('all');
    setInstrument('all');
    setMinBpm('');
    setMaxBpm('');
    setOpenOnly(false);
    setSort('recent');
  };

  const togglePlayPreview = (e, repo) => {
    e.stopPropagation();
    if (!repo.previewAudioUrl) {
      toast.info('No demo stem uploaded for this repository yet.');
      return;
    }
    if (playingId === repo._id) {
      if (audioRef.current) audioRef.current.pause();
      setPlayingId(null);
    } else {
      setPlayingId(repo._id);
      if (audioRef.current) {
        audioRef.current.src = getAudioStreamUrl(repo.previewAudioUrl);
        audioRef.current.play().catch(err => {
          setPlayingId(null);
          toast.info('Preview unavailable: ' + err.message);
        });
      }
    }
  };

  const handleFork = async (e, repo) => {
    e.stopPropagation();
    setForkingId(repo._id);
    try {
      const res = await api.forkRepo(repo._id);
      toast.success(res.message || `Forked "${repo.name}"!`);
      if (onRefreshRepos) await onRefreshRepos();
      if (onOpenRepo && res.repository) onOpenRepo(res.repository);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setForkingId('');
    }
  };

  return (
    <div className="px-5 sm:px-8 lg:px-12 py-8 lg:py-10 space-y-10 max-w-[1380px] mx-auto animate-editorial-reveal">
      <PageHeader
        eyebrow="03 / Open Catalog"
        title="Discover & Match"
        subtitle="Filter public song repositories and musicians by instrument, genre, key, BPM, and availability."
        right={
          <div className="inline-flex bg-[#121a15]/60 backdrop-blur-xl p-1 rounded-full border border-white/15 font-mono text-[11px] uppercase tracking-[0.12em]">
            <button
              onClick={() => setTab('repos')}
              className={`px-4 py-1.5 rounded-full transition-colors cursor-pointer ${tab === 'repos' ? 'bg-[#e89a48] text-[#0b0f0d] font-bold' : 'text-white/60 hover:text-white'}`}
            >
              Repos ({repos.length})
            </button>
            <button
              onClick={() => setTab('artists')}
              className={`px-4 py-1.5 rounded-full transition-colors cursor-pointer ${tab === 'artists' ? 'bg-[#e89a48] text-[#0b0f0d] font-bold' : 'text-white/60 hover:text-white'}`}
            >
              Artists ({artists.length})
            </button>
          </div>
        }
      />

      {/* Matching Filters Bar */}
      <div className="studio-card p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          <div className="relative lg:col-span-4 flex items-center">
            <Search className="w-3.5 h-3.5 text-white/40 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="Search songs, artists, instruments..."
              className="studio-input w-full h-10 pl-10 pr-3 text-xs"
            />
          </div>

          <select value={instrument} onChange={e => setInstrument(e.target.value)} className="studio-input lg:col-span-2 h-10 pr-7 text-[11px] font-mono">
            <option value="all">Instruments</option>
            {facets.instruments.map(inst => <option key={inst} value={inst}>{inst}</option>)}
          </select>

          <select value={genre} onChange={e => setGenre(e.target.value)} className="studio-input lg:col-span-2 h-10 pr-7 text-[11px] font-mono">
            <option value="all">Genres</option>
            {facets.genres.map(g => <option key={g} value={g}>{g}</option>)}
          </select>

          <select value={keySig} onChange={e => setKeySig(e.target.value)} className="studio-input lg:col-span-2 h-10 pr-7 text-[11px] font-mono">
            <option value="all">Keys</option>
            {facets.keys.map(k => <option key={k} value={k}>{k}</option>)}
          </select>

          <select value={sort} onChange={e => setSort(e.target.value)} className="studio-input lg:col-span-2 h-10 pr-7 text-[11px] font-mono">
            <option value="recent">Recent</option>
            <option value="stars">Most Starred</option>
            <option value="forks">Most Forked</option>
            <option value="bpm_asc">BPM Low → High</option>
            <option value="bpm_desc">BPM High → Low</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center space-x-1.5 font-mono text-[11px]">
              <span className="text-white/50">BPM:</span>
              <input
                type="number"
                placeholder="Min"
                value={minBpm}
                onChange={e => setMinBpm(e.target.value)}
                className="studio-input w-20 py-1 text-xs font-mono"
              />
              <span className="text-white/40">–</span>
              <input
                type="number"
                placeholder="Max"
                value={maxBpm}
                onChange={e => setMaxBpm(e.target.value)}
                className="studio-input w-20 py-1 text-xs font-mono"
              />
            </div>

            <label className="inline-flex items-center space-x-2 cursor-pointer select-none font-mono text-[11px] text-white/80">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={e => setOpenOnly(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#e89a48] rounded [color-scheme:dark]"
              />
              <span>Open to Collaborate</span>
            </label>
          </div>

          <button onClick={resetFilters} className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#e89a48] font-bold hover:underline cursor-pointer">
            Reset Filters
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map(i => <div key={i} className="h-48 rounded-2xl bg-white/5 animate-pulse" />)}
        </div>
      ) : tab === 'repos' ? (
        repos.length === 0 ? (
          <div className="studio-card p-14 text-center space-y-2">
            <Music className="w-8 h-8 mx-auto text-white/25" />
            <p className="font-display uppercase text-2xl text-white">No Matching Repos</p>
            <p className="text-xs text-white/50">Try widening your BPM range or resetting filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pb-16">
            {repos.map(repo => {
              const isPlaying = playingId === repo._id;
              return (
                <div
                  key={repo._id}
                  onClick={() => onOpenRepo && onOpenRepo(repo)}
                  data-cursor="OPEN"
                  className="studio-card p-6 flex flex-col justify-between space-y-4 cursor-pointer hover:border-[#e89a48]/50 group"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-display uppercase text-2xl tracking-wide text-white group-hover:text-[#e89a48] transition-colors leading-tight">
                          {repo.name}
                        </h3>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); onViewProfile && onViewProfile(repo.owner?.username); }}
                          className="text-[11px] font-mono text-[#e89a48] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          @{repo.owner?.username} · Portfolio
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => togglePlayPreview(e, repo)}
                        disabled={!repo.previewAudioUrl}
                        data-cursor={repo.previewAudioUrl ? (isPlaying ? 'PAUSE' : 'PLAY') : ''}
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                          !repo.previewAudioUrl
                            ? 'bg-white/5 text-white/20 cursor-not-allowed'
                            : isPlaying
                              ? 'bg-[#e89a48] text-[#0b0f0d] shadow-[0_0_24px_rgba(224,145,50,0.65)]'
                              : 'bg-[#f4f6f5] text-[#0b0f0d] hover:bg-[#e89a48]'
                        }`}
                        title={repo.previewAudioUrl ? `Play demo: ${repo.previewLabel}` : 'No demo uploaded'}
                      >
                        {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
                      </button>
                    </div>

                    {repo.description && (
                      <p className="text-xs text-white/55 line-clamp-2 leading-relaxed">{repo.description}</p>
                    )}

                    <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-[#f4f6f5] text-[#0b0f0d] font-bold">{repo.genre}</span>
                      <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-white/70">{repo.bpm} BPM</span>
                      <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-white/70">{repo.keySignature}</span>
                      {repo.collaborationStatus !== 'closed' && (
                        <span className="px-2 py-0.5 rounded bg-emerald-950/70 text-emerald-300 border border-emerald-700/50 font-bold">
                          Open
                        </span>
                      )}
                    </div>

                    {repo.lookingFor?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-mono items-center">
                        <span className="text-[#e89a48] font-bold">Needs:</span>
                        {repo.lookingFor.slice(0, 3).map(lf => (
                          <span key={lf} className="px-1.5 py-0.5 rounded bg-white/5 text-white/75">{lf}</span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] font-mono">
                    <div className="flex items-center space-x-3 text-white/45 whitespace-nowrap">
                      <span className="inline-flex items-center space-x-1"><Heart className="w-3 h-3" /><span>{repo.starCount || 0}</span></span>
                      <span className="inline-flex items-center space-x-1"><GitFork className="w-3 h-3" /><span>{repo.forkCount || 0}</span></span>
                      <span>{repo.stemCount || 0} {(repo.stemCount || 0) === 1 ? 'stem' : 'stems'}</span>
                    </div>
                    <button
                      type="button"
                      disabled={forkingId === repo._id}
                      onClick={(e) => handleFork(e, repo)}
                      className="px-3 py-1 rounded-full border border-white/15 hover:border-[#e89a48] hover:text-[#e89a48] text-white/80 font-bold text-[10px] uppercase inline-flex items-center space-x-1 cursor-pointer"
                    >
                      <GitFork className="w-3 h-3" />
                      <span>{forkingId === repo._id ? '...' : 'Fork'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        artists.length === 0 ? (
          <div className="studio-card p-12 text-center text-xs font-mono text-white/40">No matching artists found.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {artists.map(artist => {
              const portrait = LOCAL_PORTRAITS[artist.username];
              return (
                <div key={artist.username} className="studio-card p-6 flex flex-col justify-between space-y-4 hover:border-[#e89a48]/50">
                  <div className="flex items-start gap-4">
                    <div className="w-16 h-20 rounded-xl overflow-hidden bg-[radial-gradient(circle_at_45%_28%,#2e4a36_0%,#26140b_65%,#0b0f0d_100%)] shrink-0 border border-white/10 flex items-center justify-center font-display text-3xl text-[#f4f6f5]">
                      {portrait ? (
                        <img src={portrait} alt={artist.displayName} className="w-full h-full object-cover object-top" />
                      ) : (
                        (artist.displayName || artist.username)[0]?.toUpperCase()
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display uppercase text-2xl text-white leading-none">{artist.displayName}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono uppercase font-bold border ${
                          artist.openToCollaborate !== false
                            ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/50'
                            : 'bg-white/5 text-white/50 border-white/10'
                        }`}>
                          {artist.openToCollaborate !== false ? '● Open' : 'Closed'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <button onClick={() => onViewProfile && onViewProfile(artist.username)} className="font-mono font-bold text-[#e89a48] hover:underline cursor-pointer">
                          @{artist.username}
                        </button>
                        <span className="text-white/30">·</span>
                        <span className="text-white/60">{artist.primaryRole}</span>
                        {artist.location && (
                          <span className="text-white/45 inline-flex items-center space-x-0.5">
                            <MapPin className="w-3 h-3" /><span>{artist.location}</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-white/60 leading-relaxed line-clamp-2">{artist.bio || 'Collaborating on FriendJam Studio.'}</p>
                      {artist.instruments?.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {artist.instruments.map(inst => (
                            <span key={inst} className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-mono text-white/70">
                              {inst}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                    <div className="text-[11px] font-mono text-white/45">
                      {artist.publicReposCount} Public Repos · {artist.collaborationsCount} Collabs
                    </div>
                    <button onClick={() => onViewProfile && onViewProfile(artist.username)} className="studio-btn-primary px-4 py-2 text-[10px] whitespace-nowrap shrink-0 cursor-pointer">
                      View Portfolio →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      <audio ref={audioRef} preload="none" onEnded={() => setPlayingId(null)} />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. FAVORITE SONGS (Real Starred Repos from Backend)                        */
/* -------------------------------------------------------------------------- */
export const LikedSongsView = ({ allRepos = [], onOpenRepo }) => {
  const starred = allRepos.filter(r => r.isStarred);

  return (
    <div className="p-4 sm:p-6 lg:p-10 space-y-8 max-w-5xl mx-auto animate-editorial-reveal">
      <PageHeader
        eyebrow="Library / Curated"
        title="Favorite Songs"
        subtitle="Repositories you have starred for quick access inside your studio workspace."
      />

      {starred.length === 0 ? (
        <div className="studio-card p-14 text-center space-y-2">
          <Heart className="w-8 h-8 mx-auto text-white/25" />
          <p className="font-display uppercase text-2xl text-white">No Favorites Yet</p>
          <p className="text-xs text-white/50">Open any song repository and click the heart button to pin it here.</p>
        </div>
      ) : (
        <div className="studio-card divide-y divide-white/10 overflow-hidden">
          {starred.map(repo => (
            <div key={repo._id} className="p-5 flex items-center justify-between gap-4 hover:bg-white/[0.04] transition-colors">
              <div className="min-w-0">
                <h4 className="font-display uppercase text-xl text-white truncate">{repo.name}</h4>
                <p className="text-[11px] font-mono text-white/50 mt-0.5">
                  @{repo.owner?.username} · {repo.bpm} BPM · {repo.keySignature} · {repo.genre}
                </p>
              </div>
              <button onClick={() => onOpenRepo(repo)} className="studio-btn-primary px-4 py-2 text-[10px] shrink-0 cursor-pointer">
                Open Studio
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. TEMPLATES VIEW (Passes Real Starter Tracks to Create Repo Modal)        */
/* -------------------------------------------------------------------------- */
export const TemplatesView = ({ onOpenNewRepoModal }) => {
  const templates = [
    {
      title: 'Indie Rock 4-Piece Band',
      genre: 'Indie Rock',
      bpm: 124,
      keySignature: 'E Minor',
      tracks: [
        { trackName: 'Lead Vocals', category: 'vocals' },
        { trackName: 'Electric Guitar', category: 'guitar' },
        { trackName: 'Bass Guitar', category: 'bass' },
        { trackName: 'Acoustic Drums', category: 'drums' }
      ],
      desc: 'Pre-configured 4-stem template with high-headroom bus routing and verse-chorus structure.'
    },
    {
      title: 'Acoustic Singer-Songwriter',
      genre: 'Acoustic Folk',
      bpm: 92,
      keySignature: 'G Major',
      tracks: [
        { trackName: 'Lead Vocals', category: 'vocals' },
        { trackName: 'Vocal Harmonies', category: 'vocals' },
        { trackName: 'Acoustic Guitar', category: 'guitar' },
        { trackName: 'Warm Bass Pad', category: 'keys' }
      ],
      desc: 'Optimized for intimate acoustic ballads with dedicated vocal take comparison slots.'
    },
    {
      title: 'Lo-Fi Chill & Hip-Hop',
      genre: 'Lo-Fi / Ambient',
      bpm: 84,
      keySignature: 'D Minor',
      tracks: [
        { trackName: 'Lo-Fi Drum Kit', category: 'drums' },
        { trackName: 'Rhodes Piano', category: 'keys' },
        { trackName: 'Sub Bass 808', category: 'bass' },
        { trackName: 'Ambient Foley', category: 'other' }
      ],
      desc: 'Groove-centric layout with percussion channels and warm saturation space.'
    },
    {
      title: 'Cinematic Orchestral',
      genre: 'Cinematic',
      bpm: 110,
      keySignature: 'A Minor',
      tracks: [
        { trackName: 'String Ensemble', category: 'instruments' },
        { trackName: 'Brass Horns', category: 'instruments' },
        { trackName: 'Timpani & Percussion', category: 'drums' },
        { trackName: 'Piano Lead', category: 'keys' }
      ],
      desc: 'Multi-layered orchestral arrangement ready for stems and score revisions.'
    }
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-10 space-y-8 max-w-6xl mx-auto animate-editorial-reveal">
      <PageHeader
        eyebrow="Library / Blueprints"
        title="Arrangement Templates"
        subtitle="Kickstart a new song with pre-arranged multitrack stems, BPM, and key signature."
        right={
          <button onClick={() => onOpenNewRepoModal(null)} className="studio-btn-amber px-5 py-2.5 text-[11px] flex items-center space-x-2 cursor-pointer">
            <Plus className="w-4 h-4" />
            <span>Blank Repo</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {templates.map((tpl, idx) => (
          <div key={idx} className="studio-card p-6 flex flex-col justify-between space-y-5 hover:border-[#e89a48]/50">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#e89a48]">
                    Template {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h3 className="font-display uppercase text-2xl text-white mt-0.5 leading-tight">{tpl.title}</h3>
                </div>
                <span className="font-mono text-[10px] px-2.5 py-1 rounded-full bg-[#f4f6f5] text-[#0b0f0d] font-bold shrink-0">
                  {tpl.bpm} BPM
                </span>
              </div>
              <p className="text-xs text-white/60 leading-relaxed">{tpl.desc}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {tpl.tracks.map((t, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-[#0b0f0d] border border-white/10 text-white/75">
                    {t.trackName}
                  </span>
                ))}
              </div>
            </div>
            <div className="pt-4 border-t border-white/10">
              <button onClick={() => onOpenNewRepoModal(tpl)} className="studio-btn-primary w-full py-2.5 text-[11px] flex items-center justify-center space-x-2 cursor-pointer">
                <span>Use This Template</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. SHARED WITH ME VIEW                                                     */
/* -------------------------------------------------------------------------- */
export const SharedWithMeView = ({ allRepos = [], onOpenRepo }) => {
  const shared = allRepos.filter(r => r.myRole && r.myRole !== 'owner');

  return (
    <div className="p-4 sm:p-6 lg:p-10 space-y-8 max-w-5xl mx-auto animate-editorial-reveal">
      <PageHeader
        eyebrow="Library / Shared"
        title="Shared With Me"
        subtitle="Songs where you collaborate as a maintainer, contributor, reviewer, or viewer."
      />

      {shared.length === 0 ? (
        <div className="studio-card p-14 text-center text-xs font-mono text-white/45">
          No shared repositories yet. Ask a bandmate to invite you!
        </div>
      ) : (
        <div className="space-y-3">
          {shared.map((repo) => (
            <div key={repo._id} className="studio-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#e89a48]/50">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="font-display uppercase text-2xl text-white leading-none">{repo.name}</h3>
                  <span className="px-2.5 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-[0.1em] bg-[#e89a48]/20 text-[#e89a48] border border-[#e89a48]/35">
                    {repo.myRole}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-white/50">
                  Owner: @{repo.owner?.username} · {repo.genre} · {repo.bpm} BPM · {repo.myInstrument || 'Collaborator'}
                </p>
              </div>
              <button onClick={() => onOpenRepo(repo)} className="studio-btn-amber px-4 py-2 text-[10px] self-start sm:self-auto cursor-pointer">
                Open Workspace
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. STUDIO ANALYTICS VIEW (Real Backend Telemetry)                          */
/* -------------------------------------------------------------------------- */
export const StudioAnalyticsView = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getAnalytics()
      .then(res => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  const formatBytes = (b = 0) => {
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
    return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const maxCommits = Math.max(1, ...(data?.weeklyVelocity || []).map(v => v.commits));

  return (
    <div className="p-4 sm:p-6 lg:p-10 space-y-8 max-w-6xl mx-auto animate-editorial-reveal">
      <PageHeader
        eyebrow="Library / Telemetry"
        title="Studio Analytics"
        subtitle="Live metrics computed directly from your repositories, commits, takes, and pull requests."
      />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-28 rounded-2xl bg-white/5 animate-pulse" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="studio-card p-5 space-y-1.5 hover:border-[#e89a48]/40">
              <span className="text-[10px] font-mono text-[#e89a48] uppercase tracking-[0.2em]">Total Commits</span>
              <p className="font-display text-5xl text-white leading-none">{data?.totalCommits ?? 0}</p>
              <p className="text-[11px] font-mono text-white/45">{data?.totalBranches ?? 0} active branches</p>
            </div>
            <div className="studio-card p-5 space-y-1.5 hover:border-[#e89a48]/40">
              <span className="text-[10px] font-mono text-[#e89a48] uppercase tracking-[0.2em]">Recorded Takes</span>
              <p className="font-display text-5xl text-[#f4f6f5] leading-none">{data?.totalTakes ?? 0}</p>
              <p className="text-[11px] font-mono text-white/45">Across {data?.totalTracks ?? 0} stems</p>
            </div>
            <div className="studio-card p-5 space-y-1.5 hover:border-[#e89a48]/40">
              <span className="text-[10px] font-mono text-[#e89a48] uppercase tracking-[0.2em]">Audio Storage</span>
              <p className="font-display text-4xl text-white leading-none pt-1">{formatBytes(data?.storageBytes)}</p>
              <p className="text-[11px] font-mono text-white/45">Preserved non-destructively</p>
            </div>
            <div className="studio-card p-5 space-y-1.5 hover:border-[#e89a48]/40">
              <span className="text-[10px] font-mono text-[#e89a48] uppercase tracking-[0.2em]">PR Merge Rate</span>
              <p className="font-display text-5xl text-[#e89a48] leading-none">{data?.mergeSuccessRate ?? 100}%</p>
              <p className="text-[11px] font-mono text-white/45">{data?.mergedPRs ?? 0} / {data?.totalPRs ?? 0} merged</p>
            </div>
          </div>

          <div className="studio-card p-6 sm:p-8 space-y-5">
            <div>
              <p className="editorial-eyebrow mb-1">Activity Pulse</p>
              <h3 className="font-display uppercase text-2xl sm:text-3xl text-white leading-none">7-Day Commit Velocity</h3>
            </div>
            <div className="h-48 flex items-end justify-between gap-3 pt-6 border-b border-white/10 pb-3">
              {(data?.weeklyVelocity || []).map((bar, idx) => {
                const heightPct = bar.commits > 0 ? Math.max(12, Math.round((bar.commits / maxCommits) * 100)) : 4;
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <span className="text-[10px] font-mono font-bold text-[#e89a48]">{bar.commits}</span>
                    <div
                      className="w-full max-w-[52px] rounded-t-xl bg-gradient-to-t from-[#263c2e] via-[#a6632c] to-[#e89a48] transition-all"
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="text-[11px] font-mono text-white/50">{bar.day}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. SETTINGS & PROFILE VIEW (Persisted via PUT /api/auth/me)                */
/* -------------------------------------------------------------------------- */
export const StudioSettingsView = () => {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const [aiStatus, setAiStatus] = useState(null);

  const [form, setForm] = useState({
    displayName: user?.displayName || '',
    primaryRole: user?.primaryRole || '',
    instrumentsText: (user?.instruments || []).join(', '),
    bio: user?.bio || '',
    location: user?.location || '',
    openToCollaborate: user?.openToCollaborate !== false
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.getAiStatus().then(setAiStatus).catch(() => {});
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const instruments = form.instrumentsText.split(',').map(s => s.trim()).filter(Boolean);
      const res = await api.updateProfile({
        displayName: form.displayName,
        primaryRole: form.primaryRole,
        instruments,
        bio: form.bio,
        location: form.location,
        openToCollaborate: form.openToCollaborate
      });
      updateUser(res.user);
      toast.success('Profile saved to database!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-10 space-y-8 max-w-4xl mx-auto animate-editorial-reveal">
      <PageHeader
        eyebrow="Studio / Configuration"
        title="Profile & Settings"
        subtitle="Manage your musician identity, discovery availability, and AI assistant engine."
      />

      {/* Musician Profile Form */}
      <form onSubmit={handleSaveProfile} className="studio-card p-6 sm:p-8 space-y-5">
        <div className="border-b border-white/10 pb-3">
          <p className="editorial-eyebrow mb-0.5">Identity</p>
          <h3 className="font-display uppercase text-2xl text-white">Musician Profile (@{user?.username})</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1.5">Display Name</label>
            <input type="text" required value={form.displayName} onChange={e => setForm({ ...form, displayName: e.target.value })} className="studio-input w-full text-xs" />
          </div>
          <div>
            <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1.5">Primary Role</label>
            <input type="text" value={form.primaryRole} onChange={e => setForm({ ...form, primaryRole: e.target.value })} className="studio-input w-full text-xs" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1.5">Instruments (comma separated)</label>
            <input type="text" value={form.instrumentsText} onChange={e => setForm({ ...form, instrumentsText: e.target.value })} placeholder="Acoustic Guitar, Vocals, Piano" className="studio-input w-full text-xs" />
          </div>
          <div>
            <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1.5">Location</label>
            <input type="text" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Mumbai, India" className="studio-input w-full text-xs" />
          </div>
        </div>
        <div>
          <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1.5">Bio</label>
          <textarea rows={3} maxLength={300} value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })} className="studio-input w-full text-xs" />
        </div>
        <label className="flex items-center space-x-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={form.openToCollaborate}
            onChange={e => setForm({ ...form, openToCollaborate: e.target.checked })}
            className="w-4 h-4 accent-[#e89a48] rounded"
          />
          <span className="text-xs font-bold text-white">
            Open to Collaborate{' '}
            <span className="font-normal text-white/50">(shows badge on your public musician portfolio &amp; discovery filters)</span>
          </span>
        </label>
        <button type="submit" disabled={saving} className="studio-btn-amber px-6 py-2.5 text-[11px] cursor-pointer">
          {saving ? 'Saving...' : 'Save Musician Profile'}
        </button>
      </form>

      {/* Intelligent Features Status */}
      <div className="studio-card studio-card-highlight p-6 sm:p-8 space-y-2.5 text-xs">
        <div className="flex items-center space-x-2">
          <Sparkles className="w-4 h-4 text-[#e89a48]" />
          <h3 className="font-display uppercase text-2xl text-white">AI Songwriting &amp; DSP Engine</h3>
        </div>
        <p className="text-white/70">
          Active Provider:{' '}
          <strong className="font-mono text-[#e89a48]">{aiStatus?.provider || 'local'}</strong>{' '}
          <span className="font-mono text-white/45">({aiStatus?.model || 'built-in'})</span>.
        </p>
        {!aiStatus?.configured && (
          <p className="text-[11px] text-white/50 leading-relaxed">
            Built-in offline rhyme, lyrics, title, mood, conflict-blend, and WAV BPM/key DSP engines are active. To enable cloud LLM generation, set{' '}
            <code className="bg-black/40 border border-white/10 text-[#f4f6f5] px-1.5 py-0.5 rounded">GEMINI_API_KEY</code> or{' '}
            <code className="bg-black/40 border border-white/10 text-[#f4f6f5] px-1.5 py-0.5 rounded">OPENAI_API_KEY</code> in your server{' '}
            <code className="bg-black/40 border border-white/10 text-[#f4f6f5] px-1.5 py-0.5 rounded">.env</code> file.
          </p>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 9. HELP & WORKFLOW GUIDE                                                   */
/* -------------------------------------------------------------------------- */
export const StudioHelpView = () => (
  <div className="p-4 sm:p-6 lg:p-10 space-y-8 max-w-4xl mx-auto animate-editorial-reveal">
    <PageHeader
      eyebrow="Documentation / Guide"
      title="Musician's Guide"
      subtitle="Learn how branching, commit graphs, multitrack mixdowns, and pull requests work in FriendJam."
    />
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs sm:text-sm leading-relaxed">
      <div className="studio-card p-6 space-y-2 hover:border-[#e89a48]/40">
        <span className="editorial-eyebrow">01 / Git Flow</span>
        <h3 className="font-display uppercase text-2xl text-white flex items-center space-x-2">
          <GitBranch className="w-4 h-4 text-[#e89a48]" />
          <span>Branching Songs</span>
        </h3>
        <p className="text-white/60">
          The <code className="text-[#f4f6f5] bg-black/40 px-1.5 py-0.5 rounded">main</code> branch holds your approved mix. Create a branch like <code className="text-[#f4f6f5] bg-black/40 px-1.5 py-0.5 rounded">vocals/harmony-take</code> to experiment freely without altering <code className="text-[#f4f6f5] bg-black/40 px-1.5 py-0.5 rounded">main</code>.
        </p>
      </div>
      <div className="studio-card p-6 space-y-2 hover:border-[#e89a48]/40">
        <span className="editorial-eyebrow">02 / Stems</span>
        <h3 className="font-display uppercase text-2xl text-white flex items-center space-x-2">
          <Music className="w-4 h-4 text-[#e89a48]" />
          <span>Non-Destructive Takes</span>
        </h3>
        <p className="text-white/60">
          Every uploaded take is magic-byte verified and preserved immutably. Use A/B cycling to compare takes, pan in stereo via Web Audio API, and export a real stereo WAV mixdown.
        </p>
      </div>
      <div className="studio-card p-6 space-y-2 hover:border-[#e89a48]/40">
        <span className="editorial-eyebrow">03 / Lyrics</span>
        <h3 className="font-display uppercase text-2xl text-white flex items-center space-x-2">
          <Sliders className="w-4 h-4 text-[#e89a48]" />
          <span>Real-Time Co-Writing</span>
        </h3>
        <p className="text-white/60">
          Multiple writers see each other live with cursor line badges. Divergent edits trigger 3-way conflict detection with optional AI-assisted blending so zero words are ever lost.
        </p>
      </div>
      <div className="studio-card p-6 space-y-2 hover:border-[#e89a48]/40">
        <span className="editorial-eyebrow">04 / Review</span>
        <h3 className="font-display uppercase text-2xl text-white flex items-center space-x-2">
          <CheckCircle className="w-4 h-4 text-[#e89a48]" />
          <span>Protected Pull Requests</span>
        </h3>
        <p className="text-white/60">
          Open a PR to merge a branch into <code className="text-[#f4f6f5] bg-black/40 px-1.5 py-0.5 rounded">main</code>. Reviewers inspect split lyrics diffs and audio stem deltas before owners/maintainers merge safely.
        </p>
      </div>
    </div>
  </div>
);
