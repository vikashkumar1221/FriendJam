import React, { useState, useEffect, useRef } from 'react';
import { api, getAudioStreamUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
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
  Sun,
  Moon,
  Globe,
  Lock,
  Pin,
  Play,
  Pause,
  MapPin
} from 'lucide-react';

/* -------------------------------------------------------------------------- */
/* 1. SONGS & REPOSITORIES VIEW                                               */
/* -------------------------------------------------------------------------- */
export const SongsRepositoryView = ({ allRepos = [], onOpenRepo, onOpenNewRepoModal, onRefreshRepos }) => {
  const { toast } = useToast();
  const [filterGenre, setFilterGenre] = useState('all');
  const [filterKey, setFilterKey] = useState('all');
  const [visibilityFilter, setVisibilityFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [togglingId, setTogglingId] = useState('');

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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1c1e21] dark:text-[#f3e9dc] tracking-tight">My Song Repositories</h1>
          <p className="text-xs sm:text-sm text-[#7c8088] mt-1">Manage visibility, stems, and branches across your own and shared song projects.</p>
        </div>
        <button onClick={onOpenNewRepoModal} className="studio-btn-amber px-5 py-2.5 font-bold text-xs flex items-center space-x-2 self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          <span>New Song Repository</span>
        </button>
      </div>

      <div className="studio-card p-4 flex flex-col lg:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#9ba0a9] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search songs, genres..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="studio-input w-full pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <select value={visibilityFilter} onChange={e => setVisibilityFilter(e.target.value)} className="studio-input py-2 text-xs font-mono">
            <option value="all">All Visibility</option>
            <option value="public">Public</option>
            <option value="private">Private</option>
            <option value="unlisted">Unlisted</option>
          </select>
          <select value={filterKey} onChange={e => setFilterKey(e.target.value)} className="studio-input py-2 text-xs font-mono">
            {dynamicKeys.map(k => (
              <option key={k} value={k}>{k === 'all' ? 'All Keys' : k}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center space-x-1.5 overflow-x-auto w-full lg:w-auto pb-1 lg:pb-0">
          {dynamicGenres.map(g => (
            <button
              key={g}
              onClick={() => setFilterGenre(g)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                filterGenre === g
                  ? 'bg-[#232528] dark:bg-[#f3e9dc] text-white dark:text-[#2a1e18]'
                  : 'bg-[#f5f3ef] dark:bg-[#2a201b] text-[#7c8088] dark:text-[#c9b8aa]'
              }`}
            >
              {g === 'all' ? 'All Genres' : g}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="studio-card p-12 text-center space-y-2">
          <Music className="w-8 h-8 mx-auto opacity-30" />
          <p className="font-bold text-sm">No matching song repositories found.</p>
          <p className="text-xs text-[#7c8088]">Adjust your search filters or create a new song repository.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map(repo => (
            <div key={repo._id} onClick={() => onOpenRepo(repo)} className="studio-card p-5 cursor-pointer hover:-translate-y-0.5 transition-all group flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#a84c26] to-[#e5a83b] flex items-center justify-center text-white shadow-sm shrink-0">
                    <Music className="w-5 h-5" />
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {repo.isPinned && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#5c4034] text-[#f3e9dc] inline-flex items-center space-x-0.5">
                        <Pin className="w-2.5 h-2.5" />
                        <span>Pinned</span>
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase inline-flex items-center space-x-1 border ${
                      repo.visibility === 'private'
                        ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                        : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    }`}>
                      {repo.visibility === 'private' ? <Lock className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
                      <span>{repo.visibility}</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#f5f3ef] dark:bg-[#2a201b] text-[#4b4f57] dark:text-[#d8c7b8]">
                      {repo.genre || 'Indie'}
                    </span>
                  </div>
                </div>
                <div>
                  <h3 className="font-extrabold text-base group-hover:text-[#a84c26] transition-colors">{repo.name}</h3>
                  {repo.forkedFrom && (
                    <div className="text-[10px] font-mono text-[#a67c52] inline-flex items-center space-x-1 mt-0.5">
                      <GitFork className="w-2.5 h-2.5" />
                      <span>Forked from @{repo.forkedFrom.owner?.username}/{repo.forkedFrom.slug}</span>
                    </div>
                  )}
                  <p className="text-xs text-[#7c8088] line-clamp-2 mt-1 leading-relaxed">
                    {repo.description || 'Collaborative multitrack repository with live stems and version control.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 text-[11px] font-mono text-[#7c8088]">
                  <span>{repo.bpm || 120} BPM</span>
                  <span>•</span>
                  <span>{repo.keySignature || 'C Major'}</span>
                  <span>•</span>
                  <span>{repo.branchCount || 1} branches</span>
                  <span>•</span>
                  <span>{repo.commitCount || 1} commits</span>
                </div>
              </div>
              <div className="pt-4 border-t border-[#f0ece4] dark:border-[#3c2d25] mt-4 flex items-center justify-between gap-2">
                <div className="flex items-center space-x-2 text-xs">
                  <span className="inline-flex items-center space-x-1">
                    <GitBranch className="w-3.5 h-3.5 text-[#a84c26]" />
                    <span className="font-semibold">{repo.defaultBranch || 'main'}</span>
                  </span>
                  {repo.myRole === 'owner' && (
                    <button
                      type="button"
                      disabled={togglingId === repo._id}
                      onClick={(e) => handleToggleVis(e, repo)}
                      className="px-2 py-0.5 rounded-lg border border-[#dfd3c3] dark:border-[#3c2d25] text-[10px] font-mono font-bold hover:bg-[#f3e9dc] dark:hover:bg-[#2a201b]"
                    >
                      {togglingId === repo._id ? '...' : (repo.visibility === 'private' ? 'Set Public' : 'Set Private')}
                    </button>
                  )}
                </div>
                <span className="text-xs font-bold text-[#a84c26] flex items-center space-x-1">
                  <span>Open</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. COLLABORATIONS & BANDS VIEW (Live DB Directory)                         */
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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1c1e21] dark:text-[#f3e9dc] tracking-tight">Band & Collaborator Roster</h1>
          <p className="text-xs sm:text-sm text-[#7c8088] mt-1">Real musicians registered on FriendJam contributing stems, takes, and lyrics.</p>
        </div>
        <button onClick={onInviteModal} className="studio-btn-amber px-5 py-2.5 font-bold text-xs flex items-center space-x-2 self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          <span>Invite Band Member</span>
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map(i => <div key={i} className="h-44 rounded-2xl bg-[#f3e9dc]/50 dark:bg-[#261d19] animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {musicians.map(m => (
            <div key={m.username} className="studio-card p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#5c4034] text-[#f3e9dc] font-extrabold flex items-center justify-center text-lg shadow-sm">
                    {(m.displayName || m.username)[0]?.toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm">{m.displayName}</h3>
                    <p className="text-xs text-[#a84c26] dark:text-[#d9a066] font-medium">{m.primaryRole}</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  Active
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#fbfaf8] dark:bg-[#261d19] border border-[#ece8e1] dark:border-[#3c2d25] flex items-center justify-between text-xs font-mono">
                <span className="text-[#7c8088]">@{m.username}</span>
                <span className="font-bold">{m.publicReposCount} songs • {m.collaborationsCount} collabs</span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <button onClick={() => onViewProfile && onViewProfile(m.username)} className="text-xs font-bold text-[#a84c26] dark:text-[#d9a066] hover:underline">
                  View Portfolio →
                </button>
                {allRepos[0] && (
                  <button onClick={() => onOpenRepo(allRepos[0])} className="text-xs text-[#7c8088] hover:underline">
                    Open Studio
                  </button>
                )}
              </div>
            </div>
          ))}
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
  const [tab, setTab] = useState('repos'); // 'repos' | 'artists'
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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#5c4034] dark:text-[#f3e9dc] tracking-tight">
            Discover & Matching
          </h1>
          <p className="text-xs sm:text-sm text-[#816a5d] mt-1">
            Filter public song repositories and musicians by instrument, genre, key, BPM, and collab availability.
          </p>
        </div>

        <div className="inline-flex bg-[#f3e9dc] dark:bg-[#261d19] p-1 rounded-xl border border-[#dfd3c3] dark:border-[#3c2d25] text-xs font-mono font-bold self-start">
          <button
            onClick={() => setTab('repos')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors ${tab === 'repos' ? 'bg-[#5c4034] text-[#f3e9dc]' : 'text-[#5c4034] dark:text-[#c9b8aa]'}`}
          >
            Public Repos ({repos.length})
          </button>
          <button
            onClick={() => setTab('artists')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors ${tab === 'artists' ? 'bg-[#5c4034] text-[#f3e9dc]' : 'text-[#5c4034] dark:text-[#c9b8aa]'}`}
          >
            Artists ({artists.length})
          </button>
        </div>
      </div>

      {/* Matching Filters Bar */}
      <div className="studio-card p-4 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-[#816a5d] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="Search songs, artists, instruments..."
              className="studio-input w-full pl-9 py-2 text-xs"
            />
          </div>

          <select value={instrument} onChange={e => setInstrument(e.target.value)} className="studio-input py-2 text-xs font-mono">
            <option value="all">All Instruments / Roles</option>
            {facets.instruments.map(inst => <option key={inst} value={inst}>{inst}</option>)}
          </select>

          <select value={genre} onChange={e => setGenre(e.target.value)} className="studio-input py-2 text-xs font-mono">
            <option value="all">All Genres</option>
            {facets.genres.map(g => <option key={g} value={g}>{g}</option>)}
          </select>

          <select value={keySig} onChange={e => setKeySig(e.target.value)} className="studio-input py-2 text-xs font-mono">
            <option value="all">All Keys</option>
            {facets.keys.map(k => <option key={k} value={k}>{k}</option>)}
          </select>

          <select value={sort} onChange={e => setSort(e.target.value)} className="studio-input py-2 text-xs font-mono">
            <option value="recent">Sort: Recent</option>
            <option value="stars">Sort: Most Starred</option>
            <option value="forks">Sort: Most Forked</option>
            <option value="bpm_asc">Sort: BPM Low → High</option>
            <option value="bpm_desc">Sort: BPM High → Low</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center space-x-1.5 font-mono">
              <span className="text-[#816a5d]">BPM:</span>
              <input
                type="number"
                placeholder="Min"
                value={minBpm}
                onChange={e => setMinBpm(e.target.value)}
                className="studio-input w-20 py-1 text-xs font-mono"
              />
              <span className="text-[#816a5d]">–</span>
              <input
                type="number"
                placeholder="Max"
                value={maxBpm}
                onChange={e => setMaxBpm(e.target.value)}
                className="studio-input w-20 py-1 text-xs font-mono"
              />
            </div>

            <label className="inline-flex items-center space-x-2 cursor-pointer select-none font-bold text-[#5c4034] dark:text-[#f3e9dc]">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={e => setOpenOnly(e.target.checked)}
                className="w-3.5 h-3.5 accent-emerald-600 rounded"
              />
              <span>Open to Collaborate only</span>
            </label>
          </div>

          <button onClick={resetFilters} className="text-[11px] font-mono text-[#a67c52] font-bold hover:underline">
            Reset Filters
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map(i => <div key={i} className="h-44 rounded-2xl bg-[#f3e9dc]/50 dark:bg-[#261d19] animate-pulse" />)}
        </div>
      ) : tab === 'repos' ? (
        repos.length === 0 ? (
          <div className="studio-card p-12 text-center space-y-2">
            <Music className="w-8 h-8 mx-auto opacity-30" />
            <p className="font-bold text-sm">No matching public song repositories</p>
            <p className="text-xs text-[#7c8088]">Try widening your BPM range or resetting filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {repos.map(repo => (
              <div
                key={repo._id}
                onClick={() => onOpenRepo && onOpenRepo(repo)}
                className="studio-card p-5 flex flex-col justify-between space-y-4 cursor-pointer hover:border-[#5c4034]/40 transition-all"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-base truncate">{repo.name}</h3>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onViewProfile && onViewProfile(repo.owner?.username); }}
                        className="text-[11px] font-mono text-[#a67c52] font-bold hover:underline"
                      >
                        @{repo.owner?.username} • View Musician Repos
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => togglePlayPreview(e, repo)}
                      disabled={!repo.previewAudioUrl}
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        !repo.previewAudioUrl
                          ? 'bg-[#e8dcce]/50 text-[#816a5d]/40 cursor-not-allowed'
                          : playingId === repo._id
                            ? 'bg-[#5c4034] text-[#f3e9dc]'
                            : 'bg-[#f3e9dc] dark:bg-[#2a201b] text-[#5c4034] dark:text-[#f3e9dc] hover:bg-[#5c4034] hover:text-[#f3e9dc]'
                      }`}
                      title={repo.previewAudioUrl ? `Play demo: ${repo.previewLabel}` : 'No demo uploaded'}
                    >
                      {playingId === repo._id ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
                    </button>
                  </div>

                  {repo.description && (
                    <p className="text-xs text-[#6e5a4a] dark:text-[#c9b8aa] line-clamp-2 leading-relaxed">{repo.description}</p>
                  )}

                  <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                    <span className="px-2 py-0.5 rounded bg-[#5c4034]/10 dark:bg-[#a67c52]/20 font-bold">{repo.genre}</span>
                    <span className="px-2 py-0.5 rounded bg-[#fbf7f2] dark:bg-[#261d19] border border-[#dfd3c3] dark:border-[#3c2d25]">{repo.bpm} BPM</span>
                    <span className="px-2 py-0.5 rounded bg-[#fbf7f2] dark:bg-[#261d19] border border-[#dfd3c3] dark:border-[#3c2d25]">{repo.keySignature}</span>
                    {repo.collaborationStatus !== 'closed' && (
                      <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold">
                        Open
                      </span>
                    )}
                  </div>

                  {repo.lookingFor?.length > 0 && (
                    <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                      <span className="text-[#a67c52] font-bold">Needs:</span>
                      {repo.lookingFor.slice(0, 3).map(lf => (
                        <span key={lf} className="px-1.5 py-0.5 rounded bg-[#f3e9dc] dark:bg-[#2a201b]">{lf}</span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#dfd3c3]/70 dark:border-[#3c2d25] flex items-center justify-between text-[11px] font-mono">
                  <div className="flex items-center space-x-3 text-[#816a5d]">
                    <span className="inline-flex items-center space-x-1"><Heart className="w-3 h-3" /><span>{repo.starCount || 0}</span></span>
                    <span className="inline-flex items-center space-x-1"><GitFork className="w-3 h-3" /><span>{repo.forkCount || 0}</span></span>
                    <span>{repo.stemCount || 0} stems</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      disabled={forkingId === repo._id}
                      onClick={(e) => handleFork(e, repo)}
                      className="px-2.5 py-1 rounded-lg border border-[#dfd3c3] dark:border-[#3c2d25] hover:bg-[#f3e9dc] dark:hover:bg-[#2a201b] font-bold text-[10px] inline-flex items-center space-x-1"
                    >
                      <GitFork className="w-3 h-3" />
                      <span>{forkingId === repo._id ? '...' : 'Fork'}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        artists.length === 0 ? (
          <div className="studio-card p-12 text-center text-xs text-[#7c8088]">No matching artists found.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {artists.map(artist => (
              <div key={artist.username} className="studio-card p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-extrabold text-lg">{artist.displayName}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                          artist.openToCollaborate !== false
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                        }`}>
                          {artist.openToCollaborate !== false ? '● Open to Collab' : 'Closed'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5">
                        <button onClick={() => onViewProfile && onViewProfile(artist.username)} className="text-xs font-mono font-bold text-[#a67c52] hover:underline">
                          @{artist.username}
                        </button>
                        {artist.location && (
                          <span className="text-[11px] text-[#816a5d] inline-flex items-center space-x-0.5">
                            <MapPin className="w-3 h-3" /><span>{artist.location}</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#f3e9dc] dark:bg-[#2a201b] text-[#5c4034] dark:text-[#d8c7b8] shrink-0">
                      {artist.primaryRole}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#6e5a4a] dark:text-[#c9b8aa] leading-relaxed">{artist.bio || 'Collaborating on FriendJam Studio.'}</p>
                  {artist.instruments?.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {artist.instruments.map(inst => (
                        <span key={inst} className="px-2 py-0.5 rounded-md bg-[#fbf7f2] dark:bg-[#261d19] border border-[#dfd3c3] dark:border-[#3c2d25] text-[10px] font-mono">
                          {inst}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="pt-4 border-t border-[#dfd3c3]/70 dark:border-[#3c2d25] flex items-center justify-between">
                  <div className="text-xs font-mono text-[#816a5d]">
                    {artist.publicReposCount} Public Repos • {artist.collaborationsCount} Collabs
                  </div>
                  <button onClick={() => onViewProfile && onViewProfile(artist.username)} className="studio-btn-primary px-4 py-2 text-xs">
                    View Musician Repos →
                  </button>
                </div>
              </div>
            ))}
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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1c1e21] dark:text-[#f3e9dc] tracking-tight">Favorite Songs</h1>
        <p className="text-xs sm:text-sm text-[#7c8088] mt-1">Repositories you have starred for quick access inside your studio workspace.</p>
      </div>

      {starred.length === 0 ? (
        <div className="studio-card p-12 text-center space-y-2">
          <Heart className="w-8 h-8 mx-auto opacity-30" />
          <p className="font-bold text-sm">No favorite songs yet</p>
          <p className="text-xs text-[#7c8088]">Open any song repository and click the heart button to pin it here.</p>
        </div>
      ) : (
        <div className="studio-card divide-y divide-[#f0ece4] dark:divide-[#3c2d25] overflow-hidden">
          {starred.map(repo => (
            <div key={repo._id} className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-[#fbfaf8] dark:hover:bg-[#261d19]">
              <div className="min-w-0">
                <h4 className="font-bold text-sm truncate">{repo.name}</h4>
                <p className="text-xs text-[#7c8088] mt-0.5">@{repo.owner?.username} • {repo.bpm} BPM • {repo.keySignature} • {repo.genre}</p>
              </div>
              <button onClick={() => onOpenRepo(repo)} className="studio-btn-primary px-3.5 py-1.5 text-xs shrink-0">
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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1c1e21] dark:text-[#f3e9dc] tracking-tight">Arrangement Templates</h1>
          <p className="text-xs sm:text-sm text-[#7c8088] mt-1">Kickstart a new song with pre-arranged multitrack stems, BPM, and key signature.</p>
        </div>
        <button onClick={() => onOpenNewRepoModal(null)} className="studio-btn-amber px-5 py-2.5 font-bold text-xs flex items-center space-x-2">
          <Plus className="w-4 h-4" />
          <span>Create Blank Repo</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {templates.map((tpl, idx) => (
          <div key={idx} className="studio-card p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-base">{tpl.title}</h3>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-[#f5f3ef] dark:bg-[#2a201b]">{tpl.bpm} BPM</span>
              </div>
              <p className="text-xs text-[#7c8088] leading-relaxed">{tpl.desc}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {tpl.tracks.map((t, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-lg text-xs bg-[#fbfaf8] dark:bg-[#261d19] border border-[#ece8e1] dark:border-[#3c2d25]">
                    {t.trackName}
                  </span>
                ))}
              </div>
            </div>
            <div className="pt-4 border-t border-[#f0ece4] dark:border-[#3c2d25]">
              <button onClick={() => onOpenNewRepoModal(tpl)} className="studio-btn-primary w-full py-2.5 font-bold text-xs flex items-center justify-center space-x-2">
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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1c1e21] dark:text-[#f3e9dc] tracking-tight">Shared with Me</h1>
        <p className="text-xs sm:text-sm text-[#7c8088] mt-1">Songs where you collaborate as a maintainer, contributor, reviewer, or viewer.</p>
      </div>

      {shared.length === 0 ? (
        <div className="studio-card p-12 text-center text-xs text-[#7c8088]">No shared repositories yet. Ask a bandmate to invite you!</div>
      ) : (
        <div className="space-y-3">
          {shared.map((repo) => (
            <div key={repo._id} className="studio-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center space-x-2.5">
                  <h3 className="font-extrabold text-base">{repo.name}</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-[#e5a83b]/20 text-[#853718] dark:text-[#f5be57]">
                    {repo.myRole}
                  </span>
                </div>
                <p className="text-xs text-[#7c8088]">
                  Owner: @{repo.owner?.username} • {repo.genre} • {repo.bpm} BPM • {repo.myInstrument || 'Collaborator'}
                </p>
              </div>
              <button onClick={() => onOpenRepo(repo)} className="studio-btn-amber px-4 py-2 font-bold text-xs self-start sm:self-auto">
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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1c1e21] dark:text-[#f3e9dc] tracking-tight">Studio Analytics</h1>
        <p className="text-xs sm:text-sm text-[#7c8088] mt-1">Live metrics computed directly from your repositories, commits, takes, and pull requests.</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-28 rounded-2xl bg-[#f3e9dc]/50 dark:bg-[#261d19] animate-pulse" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="studio-card p-5 space-y-1">
              <span className="text-[11px] font-mono text-[#7c8088] uppercase">Total Commits</span>
              <p className="text-3xl font-extrabold text-emerald-600">{data?.totalCommits ?? 0}</p>
              <p className="text-xs text-[#7c8088]">{data?.totalBranches ?? 0} active branches</p>
            </div>
            <div className="studio-card p-5 space-y-1">
              <span className="text-[11px] font-mono text-[#7c8088] uppercase">Recorded Takes</span>
              <p className="text-3xl font-extrabold text-[#a84c26]">{data?.totalTakes ?? 0}</p>
              <p className="text-xs text-[#7c8088]">Across {data?.totalTracks ?? 0} stems</p>
            </div>
            <div className="studio-card p-5 space-y-1">
              <span className="text-[11px] font-mono text-[#7c8088] uppercase">Audio Storage Used</span>
              <p className="text-3xl font-extrabold">{formatBytes(data?.storageBytes)}</p>
              <p className="text-xs text-[#7c8088]">Preserved non-destructively</p>
            </div>
            <div className="studio-card p-5 space-y-1">
              <span className="text-[11px] font-mono text-[#7c8088] uppercase">PR Merge Rate</span>
              <p className="text-3xl font-extrabold text-[#e5a83b]">{data?.mergeSuccessRate ?? 100}%</p>
              <p className="text-xs text-[#7c8088]">{data?.mergedPRs ?? 0} / {data?.totalPRs ?? 0} merged</p>
            </div>
          </div>

          <div className="studio-card p-6 space-y-4">
            <h3 className="font-extrabold text-base">7-Day Commit Velocity</h3>
            <div className="h-44 flex items-end justify-between gap-3 pt-6 border-b border-[#ece8e1] dark:border-[#3c2d25] pb-2">
              {(data?.weeklyVelocity || []).map((bar, idx) => {
                const heightPct = bar.commits > 0 ? Math.max(12, Math.round((bar.commits / maxCommits) * 100)) : 4;
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <span className="text-[10px] font-mono font-bold text-[#a84c26] dark:text-[#f5be57]">{bar.commits}</span>
                    <div className="w-full max-w-[48px] rounded-t-xl bg-gradient-to-t from-[#a84c26] to-[#e5a83b] transition-all" style={{ height: `${heightPct}%` }} />
                    <span className="text-xs font-mono text-[#7c8088]">{bar.day}</span>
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
  const { isDark, toggleTheme } = useTheme();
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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1c1e21] dark:text-[#f3e9dc] tracking-tight">Profile & Studio Settings</h1>
        <p className="text-xs sm:text-sm text-[#7c8088] mt-1">Manage your musician identity, appearance theme, and AI assistant configuration.</p>
      </div>

      {/* Musician Profile Form */}
      <form onSubmit={handleSaveProfile} className="studio-card p-6 space-y-4">
        <h3 className="font-extrabold text-base border-b border-[#ece8e1] dark:border-[#3c2d25] pb-3">Musician Profile (@{user?.username})</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold mb-1">DISPLAY NAME</label>
            <input type="text" required value={form.displayName} onChange={e => setForm({ ...form, displayName: e.target.value })} className="studio-input w-full text-xs" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">PRIMARY ROLE</label>
            <input type="text" value={form.primaryRole} onChange={e => setForm({ ...form, primaryRole: e.target.value })} className="studio-input w-full text-xs" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-xs font-bold mb-1">INSTRUMENTS (COMMA SEPARATED)</label>
            <input type="text" value={form.instrumentsText} onChange={e => setForm({ ...form, instrumentsText: e.target.value })} placeholder="Acoustic Guitar, Vocals, Piano" className="studio-input w-full text-xs" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">LOCATION</label>
            <input type="text" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Mumbai, India" className="studio-input w-full text-xs" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">BIO</label>
          <textarea rows={3} maxLength={300} value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })} className="studio-input w-full text-xs" />
        </div>
        <label className="flex items-center space-x-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={form.openToCollaborate}
            onChange={e => setForm({ ...form, openToCollaborate: e.target.checked })}
            className="w-4 h-4 accent-emerald-600 rounded"
          />
          <span className="text-xs font-bold">Open to Collaborate <span className="font-normal text-[#7c8088]">(shows badge on your public musician profile & discovery filters)</span></span>
        </label>
        <button type="submit" disabled={saving} className="studio-btn-amber px-6 py-2.5 font-bold text-xs">
          {saving ? 'Saving...' : 'Save Musician Profile'}
        </button>
      </form>

      {/* Theme Toggle */}
      <div className="studio-card p-6 flex items-center justify-between gap-4">
        <div>
          <h3 className="font-extrabold text-base">Appearance Theme</h3>
          <p className="text-xs text-[#7c8088] mt-0.5">Switch between Warm Espresso Cream (light) and Dark Studio mode.</p>
        </div>
        <button onClick={toggleTheme} className="studio-btn-primary px-4 py-2 text-xs inline-flex items-center space-x-2">
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          <span>{isDark ? 'Light Theme' : 'Dark Theme'}</span>
        </button>
      </div>

      {/* Intelligent Features Status */}
      <div className="studio-card p-6 space-y-2 text-xs">
        <div className="flex items-center space-x-2 font-extrabold text-base">
          <Sparkles className="w-4 h-4 text-[#a84c26]" />
          <span>AI Songwriting & DSP Engine</span>
        </div>
        <p className="text-[#7c8088]">
          Active Provider: <strong className="font-mono text-[#5c4034] dark:text-[#f5be57]">{aiStatus?.provider || 'local'}</strong> ({aiStatus?.model || 'built-in'}).
        </p>
        {!aiStatus?.configured && (
          <p className="text-[11px] text-[#8c9099] leading-relaxed">
            Built-in offline rhyme, lyrics, title, mood, conflict-blend, and WAV BPM/key DSP engines are active. To enable cloud LLM generation, set <code className="bg-[#f3e9dc] dark:bg-[#2a201b] px-1.5 py-0.5 rounded">GEMINI_API_KEY</code> or <code className="bg-[#f3e9dc] dark:bg-[#2a201b] px-1.5 py-0.5 rounded">OPENAI_API_KEY</code> in your server <code className="bg-[#f3e9dc] dark:bg-[#2a201b] px-1.5 py-0.5 rounded">.env</code> file.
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
  <div className="p-4 sm:p-6 lg:p-8 space-y-5 max-w-4xl mx-auto">
    <div>
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1c1e21] dark:text-[#f3e9dc] tracking-tight">Musician's Guide to Version Control</h1>
      <p className="text-xs sm:text-sm text-[#7c8088] mt-1">Learn how branching, commit graphs, multitrack mixdowns, and pull requests work in FriendJam.</p>
    </div>
    <div className="space-y-4 text-xs sm:text-sm leading-relaxed">
      <div className="studio-card p-6 space-y-1.5">
        <h3 className="font-extrabold text-base flex items-center space-x-2"><GitBranch className="w-4 h-4 text-[#a84c26]" /><span>1. Branching Songs</span></h3>
        <p className="text-[#6e5a4a] dark:text-[#c9b8aa]">The <code>main</code> branch holds your approved mix. Create a branch like <code>vocals/harmony-take</code> to experiment freely without altering <code>main</code>.</p>
      </div>
      <div className="studio-card p-6 space-y-1.5">
        <h3 className="font-extrabold text-base flex items-center space-x-2"><Music className="w-4 h-4 text-[#a84c26]" /><span>2. Non-Destructive Audio Takes & Mix Export</span></h3>
        <p className="text-[#6e5a4a] dark:text-[#c9b8aa]">Every uploaded take is magic-byte verified and preserved immutably. Use A/B cycling to compare takes, pan in stereo via Web Audio API, and export a real stereo WAV mixdown.</p>
      </div>
      <div className="studio-card p-6 space-y-1.5">
        <h3 className="font-extrabold text-base flex items-center space-x-2"><Sliders className="w-4 h-4 text-[#a84c26]" /><span>3. Real-Time Lyrics & Conflict Resolution</span></h3>
        <p className="text-[#6e5a4a] dark:text-[#c9b8aa]">Multiple writers see each other live with cursor line badges. Divergent edits trigger 3-way conflict detection with optional AI-assisted blending so zero words are ever lost.</p>
      </div>
      <div className="studio-card p-6 space-y-1.5">
        <h3 className="font-extrabold text-base flex items-center space-x-2"><CheckCircle className="w-4 h-4 text-[#a84c26]" /><span>4. Protected Branches & Pull Requests</span></h3>
        <p className="text-[#6e5a4a] dark:text-[#c9b8aa]">Open a PR to merge a branch into <code>main</code>. Reviewers inspect split lyrics diffs and audio stem deltas before owners/maintainers merge safely.</p>
      </div>
    </div>
  </div>
);
