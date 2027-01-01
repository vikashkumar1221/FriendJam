import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { getSocket } from '../services/socket';
import { UploadSongModal } from './UploadSongModal';
import {
  ArrowLeft,
  Upload,
  ArrowRight,
  LayoutGrid,
  Search,
  MoonStar,
  Mic,
  Music2,
  AudioLines,
  Radio,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  MoreVertical,
  Heart,
  Star,
  Clock,
  Lock,
  Globe,
  Plus,
  UserPlus,
  MessageSquare,
  Bell,
  X,
  Check,
  ChevronDown,
  Disc3,
  Users,
  FolderKanban,
  BarChart3,
  Settings,
  HelpCircle,
  Share2,
  Sparkles,
  LogOut,
  CheckCircle2,
  GitBranch,
  GitCommit,
  GitPullRequest,
  ExternalLink,
  FileText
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

const THUMB_GRADIENTS = [
  'from-[#2e4a36] via-[#1c2b22] to-[#0d1410]',
  'from-[#523d28] via-[#26201a] to-[#0e1410]',
  'from-[#264246] via-[#17282b] to-[#0c1213]',
  'from-[#3d4d2c] via-[#1f2918] to-[#0d120c]',
  'from-[#473330] via-[#241b19] to-[#0f100e]'
];

// Official 30-second HTTPS audio previews & artwork from Apple's public iTunes Search API (India)
const BOLLYWOOD_PREVIEWS = [
  {
    _id: 'itunes-tum-hi-ho',
    title: 'Tum Hi Ho',
    artistName: 'Mithoon & Arijit Singh',
    genre: 'Romantic',
    bpm: 94,
    keySignature: 'F Minor',
    duration: 30,
    recordType: 'song',
    isExternalPreview: true,
    coverArt: 'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/bb/23/ee/bb23eeed-0c35-4f1d-2b11-485622777ae4/8902894353007_cover.jpg/300x300bb.jpg',
    audioUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/3a/8c/9b/3a8c9b0b-2def-750a-f615-1555bf941edf/mzaf_17229496441442805917.plus.aac.p.m4a',
    description: 'From Aashiqui 2 (Original Motion Picture Soundtrack). Official 30s audio preview streamed via Apple iTunes.'
  },
  {
    _id: 'itunes-kesariya',
    title: 'Kesariya (From "Brahmastra")',
    artistName: 'Pritam, Arijit Singh & Amitabh Bhattacharya',
    genre: 'Bollywood',
    bpm: 94,
    keySignature: 'C Major',
    duration: 30,
    recordType: 'song',
    isExternalPreview: true,
    coverArt: 'https://is1-ssl.mzstatic.com/image/thumb/Music112/v4/9f/13/ca/9f13ca3b-e533-03e0-f19a-f0aaa774581d/196589311191.jpg/300x300bb.jpg',
    audioUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/38/4c/5c/384c5c8f-3ff8-e457-b2f7-3158ce108649/mzaf_12389299033886433185.plus.aac.p.m4a',
    description: 'From Brahmastra — iconic romantic Bollywood anthem. Official 30s audio preview streamed via Apple iTunes.'
  },
  {
    _id: 'itunes-channa-mereya',
    title: 'Channa Mereya',
    artistName: 'Pritam & Arijit Singh',
    genre: 'Soul',
    bpm: 112,
    keySignature: 'D Minor',
    duration: 30,
    recordType: 'song',
    isExternalPreview: true,
    coverArt: 'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/bc/6e/4d/bc6e4d0c-adec-b431-7b60-16f5689f9664/886446201597.jpg/300x300bb.jpg',
    audioUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/d5/f9/98/d5f998a7-0090-ee2d-03f8-557ad6c5bf65/mzaf_14251357991592637728.plus.aac.p.m4a',
    description: 'From Ae Dil Hai Mushkil (Original Motion Picture Soundtrack). Official 30s audio preview streamed via Apple iTunes.'
  },
  {
    _id: 'itunes-raataan-lambiyan',
    title: 'Raataan Lambiyan',
    artistName: 'Tanishk Bagchi, Jubin Nautiyal & Asees Kaur',
    genre: 'Acoustic',
    bpm: 118,
    keySignature: 'C Major',
    duration: 30,
    recordType: 'song',
    isExternalPreview: true,
    coverArt: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/61/65/ae/6165aee9-8bb9-0bd4-02b0-5d0f1e6257a3/886449510238.jpg/300x300bb.jpg',
    audioUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/99/0c/38/990c381b-0530-8c0d-87a9-18b050b97f0a/mzaf_10418866714500530894.plus.aac.p.m4a',
    description: 'From Shershaah (Original Motion Picture Soundtrack). Official 30s audio preview streamed via Apple iTunes.'
  }
];

const formatTimeMMSS = (sec = 0) => {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
};

const formatDurationLabel = (sec = 0, bpm = 0) => {
  if (sec && sec > 0) {
    const safe = Math.floor(sec);
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m}:${s < 10 ? '0' : ''}${s} Min`;
  }
  return bpm ? `${bpm} BPM` : 'Session';
};

// Deterministic organic tick-waveform bar heights per track ID
const buildWaveformBars = (seedStr = 'friendjam', count = 68) => {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars = [];
  for (let i = 0; i < count; i++) {
    hash ^= i * 1103515245;
    hash = Math.imul(hash, 16777619);
    const rand = ((hash >>> 0) % 1000) / 1000;
    const envelope = Math.sin((i / (count - 1)) * Math.PI);
    const wave = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.28 + rand * 1.4));
    const heightPct = Math.max(16, Math.min(96, Math.round((0.2 + envelope * 0.8) * wave * 100)));
    bars.push(heightPct);
  }
  return bars;
};

export const StudioDashboard = ({
  allRepos = [],
  onOpenRepo,
  onOpenNewRepoModal,
  onInviteModal,
  searchQuery = '',
  onSearch,
  onRefreshRepos,
  onOpenMessage,
  onViewProfile,
  setActiveNav,
  onToggleMessages,
  onOpenLanding
}) => {
  const { user, logout, switchDemoAccount } = useAuth();
  const { toast } = useToast();
  const {
    queue,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    playbackRate,
    repeatMode,
    shuffle,
    playSong,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTo,
    setVolume,
    toggleMute,
    cycleRepeat,
    toggleShuffle,
    setPlaybackRate,
    refreshLibrary
  } = usePlayer();

  // Mode toggle (matches Basic | Premium segmented pill)
  const [viewMode, setViewMode] = useState('studio'); // 'studio' | 'discover'
  const [discoverRepos, setDiscoverRepos] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [localSearch, setLocalSearch] = useState(searchQuery || '');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [expandDesc, setExpandDesc] = useState(false);

  // Overlays / Popovers
  const [showDrawer, setShowDrawer] = useState(false);
  const [showVolumePopover, setShowVolumePopover] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [switching, setSwitching] = useState(false);

  // Live Studio Data
  const [activities, setActivities] = useState([]);
  const [collaborators, setCollaborators] = useState([]);
  const [collabRequests, setCollabRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [starredMap, setStarredMap] = useState({});
  const [likedPreviewMap, setLikedPreviewMap] = useState(() => {
    try { return JSON.parse(localStorage.getItem('fj_liked_previews') || '{}'); } catch { return {}; }
  });
  const [togglingVis, setTogglingVis] = useState(false);
  const [uploadTargetRepo, setUploadTargetRepo] = useState(null);
  const [showLyricsPanel, setShowLyricsPanel] = useState(false);
  const [lyricsText, setLyricsText] = useState('');
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [customLyricsNotes, setCustomLyricsNotes] = useState(() => {
    try { return JSON.parse(localStorage.getItem('fj_lyrics_notes') || '{}'); } catch { return {}; }
  });
  const [editingNote, setEditingNote] = useState(false);

  const overviewRef = useRef(null);
  const waveformRef = useRef(null);

  useEffect(() => {
    setLocalSearch(searchQuery || '');
  }, [searchQuery]);

  // Seed local starred state from loaded repositories
  useEffect(() => {
    const next = {};
    allRepos.forEach(r => {
      if (r._id) next[r._id] = Boolean(r.isStarred || (Array.isArray(r.stars) && user?._id && r.stars.some(id => String(id) === String(user._id))));
    });
    setStarredMap(prev => ({ ...next, ...prev }));
  }, [allRepos, user?._id]);

  // Load activities, collaborators, collab requests, discover catalog, notifications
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
    api.discoverPublic()
      .then(data => setDiscoverRepos(data.repositories || []))
      .catch(() => setDiscoverRepos([]));
  }, []);

  useEffect(() => {
    if (!user) return;
    const loadNotifs = async () => {
      try {
        const data = await api.getNotifications();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      } catch {
        // ignore
      }
    };
    loadNotifs();
    const socket = getSocket();
    const onNewNotif = (notif) => {
      setNotifications(prev => [notif, ...prev.slice(0, 49)]);
      setUnreadCount(c => c + 1);
      toast.info(notif.title || 'New studio notification');
    };
    socket.on('notification_new', onNewNotif);
    return () => socket.off('notification_new', onNewNotif);
  }, [user]);

  // Close popovers on outside Escape
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setShowDrawer(false);
        setShowMoreMenu(false);
        setShowVolumePopover(false);
        setShowNotifs(false);
        setShowUserMenu(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Build unified queue items: playable audio songs + repos without audio
  const activeReposSource = viewMode === 'discover' ? discoverRepos : allRepos;

  const unifiedItems = useMemo(() => {
    const items = [];
    const repoMap = new Map();
    [...allRepos, ...discoverRepos].forEach(r => {
      if (r?._id) repoMap.set(String(r._id), r);
    });

    if (viewMode === 'studio') {
      // 1. User's own genuine uploaded full songs first (skip legacy dummy stems like "Guide Guitar / Keys")
      const realUserSongs = queue.filter(
        s => s && s.audioUrl && s.recordType === 'song' && !String(s.title || '').toLowerCase().includes('guide guitar')
      );
      realUserSongs.forEach((song, idx) => {
        const repoId = String(song.repository?._id || song.repository || '');
        const repo = repoMap.get(repoId) || null;
        const repoName = repo?.name || song.repository?.name || '';
        const realStars = Array.isArray(repo?.starredBy)
          ? repo.starredBy.length
          : (repo?.starCount || 0);
        items.push({
          id: `song:${song._id}`,
          kind: 'song',
          song,
          repo,
          repoId,
          coverArt: song.coverArt || repo?.coverArt || '',
          title: song.title || repoName || 'Untitled Song',
          trackLabel: repoName,
          artistName: song.artistName || repo?.owner?.displayName || repo?.owner?.username || user?.displayName || 'FriendJam Artist',
          artistUsername: repo?.owner?.username || song.artistUsername || user?.username || '',
          genre: song.genre || repo?.genre || 'Music',
          bpm: repo?.bpm || song.bpm || 0,
          keySignature: repo?.keySignature || '',
          duration: song.duration || 0,
          description: song.description || repo?.description || 'Original uploaded song on FriendJam.',
          visibility: repo?.visibility || 'public',
          starsCount: realStars,
          rating: realStars > 0 ? String(realStars) : '0',
          branchCount: repo?.branchCount || 1,
          commitCount: repo?.commitCount || 0,
          gradient: THUMB_GRADIENTS[idx % THUMB_GRADIENTS.length]
        });
      });

      // 2. Featured official Bollywood song previews (real playable HTTPS streams from Apple iTunes)
      BOLLYWOOD_PREVIEWS.forEach((track, idx) => {
        items.push({
          id: `preview:${track._id}`,
          kind: 'song',
          song: track,
          repo: null,
          repoId: '',
          isExternalPreview: true,
          coverArt: track.coverArt,
          title: track.title,
          trackLabel: 'Bollywood Preview',
          artistName: track.artistName,
          artistUsername: '',
          genre: track.genre,
          bpm: track.bpm,
          keySignature: track.keySignature,
          duration: track.duration,
          description: track.description,
          visibility: 'public',
          starsCount: likedPreviewMap[track._id] ? 1 : 0,
          rating: likedPreviewMap[track._id] ? '1' : '0',
          branchCount: 1,
          commitCount: 0,
          gradient: THUMB_GRADIENTS[(idx + 1) % THUMB_GRADIENTS.length]
        });
      });
    }

    // Add repos not yet represented (ensures Discover mode & repos without audio appear cleanly)
    const representedRepoIds = new Set(items.map(i => i.repoId).filter(Boolean));
    activeReposSource.forEach((repo, idx) => {
      const repoId = String(repo._id || '');
      if (viewMode === 'studio' && representedRepoIds.has(repoId)) return;
      const realStars = Array.isArray(repo.starredBy) ? repo.starredBy.length : (repo.starCount || 0);
      items.push({
        id: `repo:${repoId}`,
        kind: 'repo',
        song: null,
        repo,
        repoId,
        title: repo.name || 'Untitled Session',
        artistName: repo.owner?.displayName || repo.owner?.username || user?.displayName || 'FriendJam Studio',
        artistUsername: repo.owner?.username || user?.username || '',
        genre: repo.genre || 'Indie',
        bpm: repo.bpm || 0,
        keySignature: repo.keySignature || '',
        duration: 0,
        description: repo.description || 'Collaborative song repository with versioned multitrack stems, lyrics drafts, and mix branches.',
        visibility: repo.visibility || 'public',
        starsCount: realStars,
        rating: realStars > 0 ? String(realStars) : '—',
        branchCount: repo.branchCount || 1,
        commitCount: repo.commitCount || 0,
        gradient: THUMB_GRADIENTS[(idx + 1) % THUMB_GRADIENTS.length]
      });
    });

    return items;
  }, [queue, allRepos, discoverRepos, activeReposSource, viewMode, user?.displayName, user?.username, likedPreviewMap]);

  // 5-node U-shaped arched category rail derived dynamically from real genres
  const categoryNodes = useMemo(() => {
    const rawGenres = Array.from(
      new Set(unifiedItems.map(i => i.genre).filter(Boolean))
    );
    const fallbacks = ['Ambient', 'Vocals', 'Beats', 'Acoustic'];
    const outer = [];
    for (const g of rawGenres) {
      if (outer.length < 4 && g.toLowerCase() !== 'all') outer.push(g);
    }
    for (const f of fallbacks) {
      if (outer.length < 4 && !outer.some(x => x.toLowerCase() === f.toLowerCase())) {
        outer.push(f);
      }
    }
    const shortLabel = (g) => {
      if (!g) return '';
      const first = String(g).split(/[\/,&]/)[0].trim();
      return first.length > 12 ? first.slice(0, 12) : first;
    };
    return [
      { id: outer[0], label: shortLabel(outer[0]), icon: MoonStar, offsetClass: 'md:translate-y-0' },
      { id: outer[1], label: shortLabel(outer[1]), icon: Mic, offsetClass: 'md:translate-y-6' },
      { id: 'all', label: 'Sessions', icon: Music2, offsetClass: 'md:translate-y-10', isCenter: true },
      { id: outer[2], label: shortLabel(outer[2]), icon: AudioLines, offsetClass: 'md:translate-y-6' },
      { id: outer[3], label: shortLabel(outer[3]), icon: Radio, offsetClass: 'md:translate-y-0' },
    ];
  }, [unifiedItems]);

  // Filtered queue list
  const filteredItems = useMemo(() => {
    const q = (localSearch || '').trim().toLowerCase();
    return unifiedItems.filter(item => {
      const matchesCat =
        selectedCategory === 'all' ||
        (item.genre || '').toLowerCase() === selectedCategory.toLowerCase();
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.artistName.toLowerCase().includes(q) ||
        (item.genre || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [unifiedItems, selectedCategory, localSearch]);

  const handleOpenLyrics = async (item) => {
    if (!item) return;
    setShowLyricsPanel(true);
    setEditingNote(false);
    if (item.repoId) {
      setLyricsLoading(true);
      try {
        const res = await api.getLyrics(item.repoId, item.repo?.defaultBranch || 'main');
        const doc = res?.lyrics || res?.lyricsDoc;
        const raw = doc?.draft?.rawText || doc?.rawText || '';
        setLyricsText(raw);
      } catch {
        setLyricsText('');
      } finally {
        setLyricsLoading(false);
      }
    } else {
      setLyricsText(customLyricsNotes[item.id] || '');
    }
  };

  const handleSaveLyricsNote = () => {
    if (!activeItem) return;
    const next = { ...customLyricsNotes, [activeItem.id]: lyricsText };
    setCustomLyricsNotes(next);
    try { localStorage.setItem('fj_lyrics_notes', JSON.stringify(next)); } catch {}
    setEditingNote(false);
    toast.success('Lyrics notes saved!');
  };

  // Keep featured item synced with active player track or first filtered item
  const activeItem = useMemo(() => {
    if (selectedItemId) {
      const found = filteredItems.find(i => i.id === selectedItemId) || unifiedItems.find(i => i.id === selectedItemId);
      if (found) return found;
    }
    if (currentTrack && viewMode === 'studio') {
      const playingMatch = filteredItems.find(i => i.kind === 'song' && i.song?._id === currentTrack._id);
      if (playingMatch) return playingMatch;
    }
    return filteredItems[0] || unifiedItems[0] || null;
  }, [selectedItemId, filteredItems, unifiedItems, currentTrack, viewMode]);

  const isActiveItemPlaying =
    Boolean(isPlaying && activeItem?.kind === 'song' && currentTrack?._id === activeItem.song?._id);

  const activeDuration =
    activeItem?.kind === 'song' && currentTrack?._id === activeItem.song?._id
      ? (duration || activeItem.duration || 0)
      : (activeItem?.duration || 0);

  const activeElapsed =
    activeItem?.kind === 'song' && currentTrack?._id === activeItem.song?._id
      ? currentTime
      : 0;

  const progressRatio = activeDuration > 0 ? Math.max(0, Math.min(1, activeElapsed / activeDuration)) : 0;

  const waveformBars = useMemo(() => {
    const rawPeaks = activeItem?.song?.waveformData;
    if (Array.isArray(rawPeaks) && rawPeaks.length >= 16) {
      const target = 68;
      const bars = [];
      for (let i = 0; i < target; i++) {
        const idx = Math.floor((i / target) * rawPeaks.length);
        const p = Math.max(0.12, Math.min(1, Number(rawPeaks[idx]) || 0.15));
        bars.push(Math.round(p * 94));
      }
      return bars;
    }
    return buildWaveformBars(activeItem?.id || 'friendjam-session', 68);
  }, [activeItem?.id, activeItem?.song?.waveformData]);

  const playListQueue = useMemo(
    () => unifiedItems.filter(i => i.kind === 'song' && i.song?.audioUrl).map(i => i.song),
    [unifiedItems]
  );

  // Handlers
  const handleSelectItem = (item) => {
    setSelectedItemId(item.id);
    setExpandDesc(false);
    if (item.kind === 'song' && item.song?.audioUrl) {
      playSong(item.song, playListQueue.length > 0 ? playListQueue : undefined);
      api.recordListeningHistory({
        songId: item.song._id,
        repoId: item.repoId || null,
        title: item.title,
        artistName: item.artistName
      }).catch(() => {});
    }
  };

  const handleHeroPlayPause = () => {
    if (!activeItem) return;
    if (activeItem.kind === 'song' && activeItem.song?.audioUrl) {
      if (currentTrack?._id === activeItem.song._id) {
        togglePlay();
      } else {
        playSong(activeItem.song, playListQueue.length > 0 ? playListQueue : undefined);
      }
      return;
    }
    // If featured item is a repo without uploaded audio, open it in the Studio
    if (activeItem.repo && onOpenRepo) {
      onOpenRepo(activeItem.repo);
    }
  };

  const handleWaveformScrub = (e) => {
    if (!waveformRef.current) return;
    const rect = waveformRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    if (activeItem?.kind === 'song' && currentTrack?._id === activeItem.song?._id && activeDuration > 0) {
      seekTo(ratio * activeDuration);
    } else if (activeItem?.kind === 'song' && activeItem.song?.audioUrl) {
      playSong(activeItem.song, playListQueue.length > 0 ? playListQueue : undefined);
    }
  };

  const handleToggleFavorite = async (e, item) => {
    e.stopPropagation();
    if (item.isExternalPreview && item.song?._id) {
      const next = { ...likedPreviewMap, [item.song._id]: !likedPreviewMap[item.song._id] };
      setLikedPreviewMap(next);
      try { localStorage.setItem('fj_liked_previews', JSON.stringify(next)); } catch {}
      toast.success(next[item.song._id] ? `Added "${item.title}" to favorites.` : `Removed "${item.title}" from favorites.`);
      return;
    }
    const repoId = item.repoId || item.repo?._id;
    if (!repoId) {
      toast.info('Save this track to a song repository to favorite it.');
      return;
    }
    const prev = Boolean(starredMap[repoId]);
    setStarredMap(m => ({ ...m, [repoId]: !prev }));
    try {
      const res = await api.toggleStar(repoId);
      const nextStar = res?.isStarred !== undefined ? Boolean(res.isStarred) : !prev;
      setStarredMap(m => ({ ...m, [repoId]: nextStar }));
      toast.success(nextStar ? `Added "${item.title}" to favorites.` : `Removed "${item.title}" from favorites.`);
      if (onRefreshRepos) onRefreshRepos();
    } catch (err) {
      setStarredMap(m => ({ ...m, [repoId]: prev }));
      toast.error(err.message || 'Could not update favorite.');
    }
  };

  const handleQuickToggleVisibility = async () => {
    if (!activeItem?.repo?._id) return;
    const nextVis = activeItem.repo.visibility === 'private' ? 'public' : 'private';
    setTogglingVis(true);
    try {
      await api.updateRepo(activeItem.repo._id, { visibility: nextVis });
      toast.success(`"${activeItem.repo.name}" is now ${nextVis}.`);
      setShowMoreMenu(false);
      if (onRefreshRepos) await onRefreshRepos();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTogglingVis(false);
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

  const handleSwitchAccount = async (username) => {
    setSwitching(true);
    try {
      await switchDemoAccount(username);
      setShowUserMenu(false);
      toast.success(`Switched persona to @${username}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSwitching(false);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  const formatTimeAgo = (date) => {
    if (!date) return '';
    const diffHours = Math.floor((Date.now() - new Date(date).getTime()) / 3600000);
    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${Math.floor(diffHours / 24)}d ago`;
  };

  const totalRepos = allRepos.length;
  const totalBranches = allRepos.reduce((sum, r) => sum + (r.branchCount || 0), 0);
  const totalCommits = allRepos.reduce((sum, r) => sum + (r.commitCount || 0), 0);
  const openPRs = allRepos.reduce((sum, r) => sum + (r.openPRCount || 0), 0);

  const navLinks = [
    { id: 'repositories', label: 'Repositories', icon: Disc3 },
    { id: 'collaborations', label: 'Collaborators', icon: Users },
    { id: 'projects', label: 'Discover', icon: FolderKanban },
    { id: 'liked', label: 'Favorites', icon: Heart },
    { id: 'templates', label: 'Templates', icon: LayoutGrid },
    { id: 'shared', label: 'Shared with Me', icon: Share2 },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'help', label: 'Help', icon: HelpCircle },
  ];

  const personas = [
    { u: 'vikash', role: 'Songwriter & Producer' },
    { u: 'neha', role: 'Vocalist & Producer' },
    { u: 'maya-vocals', role: 'Lead Vocalist & Lyricist' },
    { u: 'sid-guitar', role: 'Lead Guitarist' },
    { u: 'arjun-drums', role: 'Drummer & Percussionist' },
    { u: 'rohan', role: 'Bass & Arrangement' },
  ];

  const visibleQueueRows = filteredItems.slice(0, 4);
  const extraQueueCount = Math.max(0, filteredItems.length - 4);
  const activeAvatar = activeItem?.artistUsername ? LOCAL_PORTRAITS[activeItem.artistUsername] : null;
  const userAvatar = user?.username ? LOCAL_PORTRAITS[user.username] : null;

  return (
    <div className="relative min-h-screen w-full text-[#F4F6F5] overflow-x-clip bg-[#0B0F0D]">

      {/* ================================================================== */}
      {/* FULL-BLEED NOCTURNAL SCENIC BACKGROUND                             */}
      {/* ================================================================== */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-[1.01]"
          style={{
            backgroundImage: `url('/images/elixara-bg.jpg'), radial-gradient(circle at 52% 78%, rgba(232, 154, 72, 0.28) 0%, rgba(46, 68, 40, 0.45) 36%, rgba(11, 15, 13, 1) 76%)`
          }}
        />
        <div className="absolute inset-0 elixara-vignette" />
        {/* Soft glowing amber warmth at bottom campfire center */}
        <div className="absolute bottom-[-8%] left-[44%] -translate-x-1/2 w-[520px] h-[260px] rounded-full bg-[#e89a48]/15 blur-[110px]" />
      </div>

      {/* ================================================================== */}
      {/* MAIN SERENE DASHBOARD STAGE (100vh hero viewport)                  */}
      {/* ================================================================== */}
      <div className="relative z-10 min-h-screen flex flex-col justify-between max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 pt-6 pb-8">

        {/* 1. TOP 3-ZONE HEADER BAR */}
        <header className="flex flex-wrap items-center justify-between gap-4 relative z-40">
          {/* Left: Serif Wordmark */}
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setLocalSearch('');
              if (onSearch) onSearch('');
              setViewMode('studio');
            }}
            className="font-editorial text-3xl sm:text-[34px] tracking-tight text-white hover:opacity-85 transition-opacity cursor-pointer leading-none shrink-0"
            title="FriendJam Studio Home"
          >
            friend<span className="italic text-white/80">jam</span>
          </button>

          {/* Center: Clear, Simple Glass Navigation Capsule */}
          <div className="flex items-center gap-2 order-3 md:order-2 w-full md:w-auto justify-center flex-wrap">
            <div className="elixara-pill rounded-full p-1 flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setViewMode('studio');
                  setSelectedCategory('all');
                  setSelectedItemId('');
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-medium tracking-wide transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  viewMode === 'studio'
                    ? 'bg-white text-[#111613] shadow-[0_6px_18px_-6px_rgba(255,255,255,0.65)]'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('discover');
                  setSelectedItemId('');
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-medium tracking-wide transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  viewMode === 'discover'
                    ? 'bg-white text-[#111613] shadow-[0_6px_18px_-6px_rgba(255,255,255,0.65)]'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                Discover
              </button>
              <button
                type="button"
                onClick={() => setActiveNav && setActiveNav('repositories')}
                className="px-4 py-1.5 rounded-full text-xs font-medium tracking-wide text-white/70 hover:text-white hover:bg-white/10 transition-all duration-200 cursor-pointer whitespace-nowrap"
              >
                Projects
              </button>
              <button
                type="button"
                onClick={() => setActiveNav && setActiveNav('collaborations')}
                className="px-4 py-1.5 rounded-full text-xs font-medium tracking-wide text-white/70 hover:text-white hover:bg-white/10 transition-all duration-200 cursor-pointer whitespace-nowrap"
              >
                Collabs
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowDrawer(prev => !prev)}
              className={`h-9 px-3.5 rounded-full elixara-pill flex items-center gap-1.5 text-xs font-medium transition-all cursor-pointer relative shrink-0 ${
                showDrawer ? 'bg-white text-[#111613]' : 'text-white/80 hover:text-white hover:border-white/30'
              }`}
              title="Open all pages (Favorites, Templates, Analytics, Settings)"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Menu</span>
              {collabRequests.length > 0 && !showDrawer && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#e89a48] ring-2 ring-[#0b0f0d]" />
              )}
            </button>
          </div>

          {/* Right: Pill Search + Subtle Notifs/Msg + Circular User Avatar */}
          <div className="flex items-center gap-2.5 order-2 md:order-3 shrink-0">
            <div className="relative hidden sm:block">
              <Search className="w-3.5 h-3.5 text-white/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={localSearch}
                onChange={e => {
                  setLocalSearch(e.target.value);
                  if (onSearch) onSearch(e.target.value);
                }}
                placeholder="Search here"
                className="w-44 lg:w-52 pl-9 pr-4 py-2 rounded-full elixara-pill text-xs text-white placeholder-white/45 focus:outline-none focus:border-white/35 transition-all"
              />
            </div>

            <button
              type="button"
              onClick={onToggleMessages}
              className="w-9 h-9 rounded-full elixara-pill flex items-center justify-center text-white/70 hover:text-white hover:border-white/30 transition-all cursor-pointer"
              title="Studio Messages"
            >
              <MessageSquare className="w-3.5 h-3.5" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifs(v => !v);
                  setShowUserMenu(false);
                }}
                className="w-9 h-9 rounded-full elixara-pill flex items-center justify-center text-white/70 hover:text-white hover:border-white/30 transition-all relative cursor-pointer"
                title="Notifications"
              >
                <Bell className="w-3.5 h-3.5" />
                {unreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-[#e89a48]" />
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-3 w-80 elixara-glass-active rounded-3xl p-4 z-50 text-xs text-white">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#e89a48]">
                      Activity · {unreadCount} unread
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[10px] text-white/60 hover:text-white underline cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-1.5 no-scrollbar">
                    {notifications.length === 0 ? (
                      <p className="py-5 text-center text-white/45 font-mono text-[11px]">No notifications yet.</p>
                    ) : (
                      notifications.map(n => (
                        <div
                          key={n._id}
                          className={`p-2.5 rounded-2xl border text-[11px] ${
                            n.isRead ? 'bg-black/20 border-white/10' : 'bg-white/10 border-[#e89a48]/40'
                          }`}
                        >
                          <div className="font-medium text-white flex justify-between gap-2">
                            <span className="truncate">{n.title}</span>
                            <span className="text-[9px] font-mono text-white/45 shrink-0">
                              {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-white/60 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowUserMenu(v => !v);
                  setShowNotifs(false);
                }}
                className="w-10 h-10 rounded-full overflow-hidden border-2 border-white/30 hover:border-white transition-all cursor-pointer bg-gradient-to-br from-[#2e4428] to-[#0f1612] flex items-center justify-center shrink-0"
                title={user?.displayName || user?.username}
              >
                {userAvatar ? (
                  <img src={userAvatar} alt={user.displayName} className="w-full h-full object-cover object-top" />
                ) : (
                  <span className="text-sm font-semibold text-white">
                    {(user?.displayName || user?.username || 'V')[0]?.toUpperCase()}
                  </span>
                )}
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-3 w-72 elixara-glass-active rounded-3xl p-4 z-50 text-xs text-white space-y-3">
                  <div className="pb-2.5 border-b border-white/10 space-y-2">
                    <div>
                      <div className="font-medium text-white text-sm leading-tight">
                        {user?.displayName || 'Musician'}
                      </div>
                      <div className="text-[11px] font-mono text-[#e89a48] mt-0.5">
                        @{user?.username} · {user?.primaryRole || 'Artist'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false);
                          if (onViewProfile) onViewProfile(user?.username);
                        }}
                        className="flex-1 py-1.5 px-3 rounded-full bg-white text-[#111613] font-medium text-[11px] hover:bg-white/90 transition-colors cursor-pointer"
                      >
                        View Portfolio
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(`${window.location.origin}/u/${user?.username}`);
                          toast.success('Portfolio link copied!');
                        }}
                        className="w-8 h-8 rounded-full elixara-pill flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
                        title="Copy Portfolio URL"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1 max-h-44 overflow-y-auto no-scrollbar">
                    <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-white/45 px-2 pb-1">
                      Switch Persona
                    </p>
                    {personas.map(p => (
                      <button
                        key={p.u}
                        type="button"
                        disabled={switching}
                        onClick={() => handleSwitchAccount(p.u)}
                        className={`w-full text-left px-3 py-1.5 rounded-xl flex items-center justify-between transition-colors cursor-pointer ${
                          user?.username === p.u ? 'bg-white/15 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <div>
                          <div className="font-mono text-[11px]">@{p.u}</div>
                          <div className="text-[10px] text-white/45">{p.role}</div>
                        </div>
                        {user?.username === p.u && <CheckCircle2 className="w-3.5 h-3.5 text-[#e89a48]" />}
                      </button>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between px-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        if (setActiveNav) setActiveNav('settings');
                      }}
                      className="text-[11px] text-white/65 hover:text-white cursor-pointer"
                    >
                      Settings
                    </button>
                    <button
                      type="button"
                      onClick={logout}
                      className="text-[11px] text-rose-300 hover:text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Log Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* 2. UPPER-CENTER HERO HEADLINE & 5-NODE U-SHAPED CATEGORY ARC */}
        <section className="flex flex-col items-center text-center pt-6 sm:pt-8 md:pt-10 pb-8 md:pb-14">
          <h1 className="elixara-headline text-3xl sm:text-5xl lg:text-[54px] font-light leading-[1.08] max-w-2xl">
            <span className="block text-white">
              {viewMode === 'studio' ? 'Free music & sessions' : 'Explore songs & stems'}
            </span>
            <span className="block text-[#8C9690]/90 font-light mt-0.5">
              {viewMode === 'studio' ? 'for better creation.' : 'across your collective.'}
            </span>
          </h1>

          {/* 5-node U-shaped arched category rail */}
          <div className="mt-7 sm:mt-9 w-full max-w-[680px] flex items-center justify-between sm:justify-center sm:gap-12 md:gap-16 px-2">
            {categoryNodes.map((node) => {
              const Icon = node.icon;
              const isActive = selectedCategory.toLowerCase() === node.id.toLowerCase();
              return (
                <button
                  key={`${node.id}-${node.label}`}
                  type="button"
                  onClick={() => setSelectedCategory(node.id)}
                  className={`group flex flex-col items-center gap-2.5 transition-all duration-300 cursor-pointer ${node.offsetClass}`}
                >
                  <span
                    className={`text-[10px] sm:text-[11px] tracking-wide transition-colors whitespace-nowrap max-w-[74px] truncate ${
                      isActive ? 'text-white font-medium' : 'text-white/55 group-hover:text-white/85'
                    }`}
                  >
                    {node.label}
                  </span>
                  <div
                    className={`rounded-full flex items-center justify-center transition-all duration-300 ${
                      isActive
                        ? 'w-12 h-12 sm:w-14 sm:h-14 bg-white text-[#111613] elixara-white-glow scale-105'
                        : 'w-10 h-10 sm:w-12 sm:h-12 elixara-pill text-white/75 group-hover:text-white group-hover:border-white/30 group-hover:scale-105'
                    }`}
                  >
                    <Icon className={isActive ? 'w-5 h-5' : 'w-4 h-4'} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. LOWER TWO-COLUMN SPLIT CONTENT AREA (Featured Player + Glass Queue) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end pb-4">

          {/* LEFT COLUMN: Featured Track & Immersive Tick-Waveform Player */}
          <div className="lg:col-span-6 space-y-5 min-w-0">
            {activeItem ? (
              <>
                {/* Author / Meta Row */}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-white/80">
                  <button
                    type="button"
                    onClick={() => activeItem.artistUsername && onViewProfile && onViewProfile(activeItem.artistUsername)}
                    className="inline-flex items-center gap-2 hover:text-white transition-colors cursor-pointer"
                  >
                    <div className={`w-6 h-6 rounded-full overflow-hidden border border-white/25 bg-gradient-to-br ${activeItem.gradient} flex items-center justify-center shrink-0`}>
                      {activeItem.coverArt ? (
                        <img src={activeItem.coverArt} alt={activeItem.title} className="w-full h-full object-cover" />
                      ) : activeAvatar ? (
                        <img src={activeAvatar} alt={activeItem.artistName} className="w-full h-full object-cover object-top" />
                      ) : (
                        <span className="text-[10px] font-semibold text-white">
                          {activeItem.artistName[0]?.toUpperCase()}
                        </span>
                      )}
                    </div>
                    <span className="font-medium text-white/90">{activeItem.artistName}</span>
                  </button>
                  <span className="text-white/35">•</span>
                  <span className="inline-flex items-center gap-1 text-white/70">
                    <Clock className="w-3 h-3" />
                    <span>{formatDurationLabel(activeItem.duration, activeItem.bpm)} · {activeItem.genre}</span>
                  </span>
                  <span className="text-white/35">•</span>
                  <span className="inline-flex items-center gap-1 text-white/85 font-medium" title="Saved / starred count">
                    <Star className={`w-3 h-3 ${activeItem.starsCount > 0 ? 'text-[#F5C451] fill-[#F5C451]' : 'text-white/40'}`} />
                    <span>{activeItem.starsCount > 0 ? activeItem.starsCount : '0'}</span>
                  </span>
                </div>

                {/* Track Title */}
                <div className="space-y-2">
                  <div className="flex items-start gap-3">
                    <h2 className="elixara-headline text-2xl sm:text-[32px] font-normal text-white leading-[1.12] truncate">
                      {activeItem.title}
                    </h2>
                    {activeItem.visibility === 'private' && (
                      <span className="mt-1.5 shrink-0 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[9px] font-mono uppercase tracking-wider text-[#e89a48] inline-flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" />
                        <span>Private</span>
                      </span>
                    )}
                  </div>

                  {/* Description with See More inline toggle */}
                  <p className={`text-xs sm:text-[13px] text-[#B5BEB9] leading-relaxed max-w-xl ${expandDesc ? '' : 'line-clamp-2'}`}>
                    {activeItem.description}{' '}
                    <button
                      type="button"
                      onClick={() => setExpandDesc(v => !v)}
                      className="text-white font-semibold hover:underline cursor-pointer inline"
                    >
                      {expandDesc ? 'Show Less' : 'See More'}
                    </button>
                  </p>

                  {expandDesc && (
                    <div className="pt-2 flex flex-wrap items-center gap-2">
                      {activeItem.repo && (
                        <button
                          type="button"
                          onClick={() => onOpenRepo && onOpenRepo(activeItem.repo)}
                          className="px-4 py-1.5 rounded-full bg-white text-[#111613] text-[11px] font-medium inline-flex items-center gap-1.5 hover:bg-white/90 transition-colors cursor-pointer"
                        >
                          <span>Open Repository</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onInviteModal}
                        className="px-3.5 py-1.5 rounded-full elixara-pill text-[11px] text-white/85 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>Invite</span>
                      </button>
                      <span className="text-[11px] font-mono text-white/45 px-2">
                        {activeItem.branchCount} {activeItem.branchCount === 1 ? 'branch' : 'branches'} · {activeItem.commitCount} commits
                        {activeItem.keySignature ? ` · ${activeItem.keySignature}` : ''}
                      </span>
                    </div>
                  )}
                </div>

                {/* Large Thin Tabular Timer + Honest Upload Action when no real audio uploaded */}
                <div className="pt-1 flex flex-wrap items-center gap-4">
                  <div className="flex items-baseline gap-3">
                    <div className="elixara-timer text-5xl sm:text-[56px] text-white/95 leading-none">
                      {activeItem.kind === 'song'
                        ? formatTimeMMSS(activeElapsed || activeItem.duration || 0)
                        : (activeItem.bpm ? `${activeItem.bpm}` : '--')}
                    </div>
                    <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/45">
                      {activeItem.kind === 'song'
                        ? (activeDuration > 0 ? `/ ${formatTimeMMSS(activeDuration)}` : 'Audio Track')
                        : 'No audio uploaded'}
                    </span>
                  </div>

                  {activeItem.kind === 'repo' && activeItem.repo && ['owner', 'maintainer', 'contributor'].includes(activeItem.repo.myRole || 'owner') && (
                    <button
                      type="button"
                      onClick={() => setUploadTargetRepo(activeItem.repo)}
                      className="px-4 py-1.5 rounded-full bg-white text-[#111613] text-[11px] font-semibold inline-flex items-center gap-1.5 hover:bg-white/90 transition-all elixara-white-glow cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Real Song</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpenLyrics(activeItem)}
                    className="px-3.5 py-1.5 rounded-full elixara-pill text-[11px] font-medium text-white/85 hover:text-white hover:border-white/35 inline-flex items-center gap-1.5 transition-all cursor-pointer"
                    title="View lyrics or chords notes for this track"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#e89a48]" />
                    <span>Lyrics</span>
                  </button>
                </div>

                {/* Signature Vertical Tick-Mark Waveform Scrubber */}
                <div className="space-y-2 max-w-[520px]">
                  <div
                    ref={waveformRef}
                    onClick={handleWaveformScrub}
                    className="relative h-12 flex items-center gap-[3px] cursor-pointer group select-none"
                    title={activeItem.kind === 'song' ? 'Click anywhere to seek' : 'Open repo to upload audio stems'}
                  >
                    {waveformBars.map((h, i) => {
                      const ratio = i / (waveformBars.length - 1);
                      const isPlayed = activeItem.kind === 'song'
                        ? ratio <= progressRatio
                        : false;
                      return (
                        <span
                          key={i}
                          style={{ height: `${h}%` }}
                          className={`flex-1 rounded-full transition-colors duration-150 ${
                            isPlayed
                              ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.45)]'
                              : 'bg-white/[0.22] group-hover:bg-white/35'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-white/45 px-0.5">
                    <span>{activeItem.kind === 'song' ? formatTimeMMSS(activeElapsed) : (activeItem.keySignature || 'C Major')}</span>
                    <span className="text-white/60">
                      {activeItem.bpm ? `${activeItem.bpm} BPM` : activeItem.genre}
                    </span>
                    <span>{activeItem.kind === 'song' ? formatTimeMMSS(activeDuration || activeItem.duration) : `${activeItem.branchCount} branch`}</span>
                  </div>
                </div>

                {/* Transport Controls Row */}
                <div className="flex items-center justify-between max-w-[520px] pt-1 relative">
                  {/* Left: Volume + expandable slider */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowVolumePopover(v => !v);
                        setShowMoreMenu(false);
                      }}
                      className="w-10 h-10 rounded-full elixara-pill flex items-center justify-center text-white/80 hover:text-white hover:border-white/30 transition-all cursor-pointer"
                      title="Volume"
                    >
                      {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>

                    {showVolumePopover && (
                      <div className="absolute left-0 bottom-12 elixara-glass-active rounded-full px-3.5 py-2 flex items-center gap-2.5 z-30 w-44">
                        <button
                          type="button"
                          onClick={toggleMute}
                          className="text-white/80 hover:text-white cursor-pointer shrink-0"
                        >
                          {isMuted || volume === 0 ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        </button>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.02"
                          value={isMuted ? 0 : volume}
                          onChange={e => setVolume(Number(e.target.value))}
                          className="flex-1 accent-white h-1 cursor-pointer min-w-0"
                        />
                      </div>
                    )}
                  </div>

                  {/* Center: Shuffle / Prev / Solid White Play-Pause / Next / Repeat */}
                  <div className="flex items-center gap-4 sm:gap-5">
                    <button
                      type="button"
                      onClick={toggleShuffle}
                      className={`p-1.5 transition-colors cursor-pointer ${shuffle ? 'text-white' : 'text-white/45 hover:text-white/85'}`}
                      title={`Shuffle: ${shuffle ? 'On' : 'Off'}`}
                    >
                      <Shuffle className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedItemId('');
                        prevTrack();
                      }}
                      className="p-1.5 text-white/75 hover:text-white transition-colors cursor-pointer"
                      title="Previous Track"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={handleHeroPlayPause}
                      className="w-12 h-12 rounded-full bg-white text-[#111613] flex items-center justify-center elixara-white-glow hover:scale-105 transition-transform cursor-pointer"
                      title={activeItem.kind === 'song' ? (isActiveItemPlaying ? 'Pause' : 'Play') : 'Open Repository'}
                    >
                      {isActiveItemPlaying ? (
                        <Pause className="w-5 h-5 fill-current" />
                      ) : (
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedItemId('');
                        nextTrack();
                      }}
                      className="p-1.5 text-white/75 hover:text-white transition-colors cursor-pointer"
                      title="Next Track"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={cycleRepeat}
                      className={`p-1.5 transition-colors cursor-pointer ${repeatMode !== 'off' ? 'text-white' : 'text-white/45 hover:text-white/85'}`}
                      title={`Repeat: ${repeatMode}`}
                    >
                      {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Right: More options popover (⋮) */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(v => !v);
                        setShowVolumePopover(false);
                      }}
                      className="w-10 h-10 rounded-full elixara-pill flex items-center justify-center text-white/80 hover:text-white hover:border-white/30 transition-all cursor-pointer"
                      title="More Actions"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {showMoreMenu && (
                      <div className="absolute right-0 bottom-12 w-56 elixara-glass-active rounded-3xl p-2 z-30 text-xs text-white space-y-0.5">
                        {activeItem.repo && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowMoreMenu(false);
                              if (onOpenRepo) onOpenRepo(activeItem.repo);
                            }}
                            className="w-full text-left px-3.5 py-2 rounded-2xl hover:bg-white/10 flex items-center justify-between cursor-pointer"
                          >
                            <span>Open Repository</span>
                            <ArrowRight className="w-3.5 h-3.5 text-white/55" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setShowMoreMenu(false);
                            if (onOpenNewRepoModal) onOpenNewRepoModal();
                          }}
                          className="w-full text-left px-3.5 py-2 rounded-2xl hover:bg-white/10 flex items-center justify-between cursor-pointer"
                        >
                          <span>New Song Repo</span>
                          <Plus className="w-3.5 h-3.5 text-white/55" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowMoreMenu(false);
                            if (onInviteModal) onInviteModal();
                          }}
                          className="w-full text-left px-3.5 py-2 rounded-2xl hover:bg-white/10 flex items-center justify-between cursor-pointer"
                        >
                          <span>Invite Collaborator</span>
                          <UserPlus className="w-3.5 h-3.5 text-white/55" />
                        </button>
                        {activeItem.repo?.myRole === 'owner' && (
                          <button
                            type="button"
                            disabled={togglingVis}
                            onClick={handleQuickToggleVisibility}
                            className="w-full text-left px-3.5 py-2 rounded-2xl hover:bg-white/10 flex items-center justify-between cursor-pointer"
                          >
                            <span>{activeItem.repo.visibility === 'private' ? 'Make Public' : 'Make Private'}</span>
                            {activeItem.repo.visibility === 'private' ? <Globe className="w-3.5 h-3.5 text-white/55" /> : <Lock className="w-3.5 h-3.5 text-white/55" />}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            setShowMoreMenu(false);
                            if (activeItem.repo && window.location) {
                              const url = `${window.location.origin}/u/${activeItem.artistUsername || user?.username}`;
                              try {
                                await navigator.clipboard.writeText(url);
                                toast.success('Project artist link copied!');
                              } catch {
                                toast.info(url);
                              }
                            }
                          }}
                          className="w-full text-left px-3.5 py-2 rounded-2xl hover:bg-white/10 flex items-center justify-between cursor-pointer"
                        >
                          <span>Share Project</span>
                          <Share2 className="w-3.5 h-3.5 text-white/55" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setShowMoreMenu(false);
                            const reason = window.prompt('Why are you reporting this project? (e.g. copyright, spam, abuse)');
                            if (!reason || !reason.trim()) return;
                            try {
                              await api.submitReport({
                                targetType: reason.toLowerCase().includes('copy') ? 'copyright' : 'project',
                                targetRepoId: activeItem.repoId || undefined,
                                reason: reason.trim()
                              });
                              toast.success('Report submitted for review.');
                            } catch (err) {
                              toast.error(err.message);
                            }
                          }}
                          className="w-full text-left px-3.5 py-2 rounded-2xl hover:bg-white/10 flex items-center justify-between cursor-pointer text-rose-300/90"
                        >
                          <span>Report Project</span>
                          <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                        </button>
                        <div className="px-3.5 pt-2 pb-1.5 border-t border-white/10 flex items-center justify-between">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-white/45">Speed</span>
                          <div className="flex gap-1">
                            {[0.75, 1, 1.25, 1.5].map(r => (
                              <button
                                key={r}
                                type="button"
                                onClick={() => setPlaybackRate(r)}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono cursor-pointer ${
                                  playbackRate === r ? 'bg-white text-[#111613] font-bold' : 'text-white/55 hover:text-white'
                                }`}
                              >
                                {r}x
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="elixara-glass rounded-3xl p-8 space-y-4 max-w-md">
                <p className="text-sm text-white/75">
                  No songs match this filter yet. Create your first song repository or switch back to <strong className="text-white">Sessions</strong>.
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('all');
                      setLocalSearch('');
                    }}
                    className="px-4 py-2 rounded-full elixara-pill text-xs text-white cursor-pointer"
                  >
                    Reset Filter
                  </button>
                  <button
                    type="button"
                    onClick={onOpenNewRepoModal}
                    className="px-4 py-2 rounded-full bg-white text-[#111613] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Song</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: 4 Stacked Horizontal Glass Pill Track Cards */}
          <div className="lg:col-span-6 space-y-3 min-w-0">
            {visibleQueueRows.length === 0 ? (
              <div className="elixara-glass rounded-3xl p-10 text-center text-xs font-mono text-white/45">
                No tracks found for &ldquo;{localSearch || selectedCategory}&rdquo;.
              </div>
            ) : (
              visibleQueueRows.map((item) => {
                const isSelected = activeItem?.id === item.id;
                const rowPlaying = isPlaying && item.kind === 'song' && currentTrack?._id === item.song?._id;
                const isStarred = item.isExternalPreview
                  ? Boolean(likedPreviewMap[item.song?._id])
                  : (item.repoId ? Boolean(starredMap[item.repoId]) : false);
                const thumbPortrait = item.artistUsername ? LOCAL_PORTRAITS[item.artistUsername] : null;
                const thumbSrc = item.coverArt || thumbPortrait;

                return (
                  <div
                    key={item.id}
                    onClick={() => handleSelectItem(item)}
                    className={`group flex items-center gap-4 p-2.5 pr-4 rounded-full transition-all duration-300 cursor-pointer ${
                      isSelected
                        ? 'elixara-glass-active -translate-y-0.5'
                        : 'elixara-glass hover:border-white/25 hover:bg-white/[0.08]'
                    }`}
                  >
                    {/* Circular Thumbnail with Active Play/Pause Overlay */}
                    <div className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden shrink-0 bg-gradient-to-br ${item.gradient} border border-white/15 flex items-center justify-center`}>
                      {thumbSrc ? (
                        <img
                          src={thumbSrc}
                          alt={item.title}
                          className={`w-full h-full object-cover ${item.coverArt ? '' : 'object-top'} transition-transform duration-500 ${isSelected ? 'scale-105 opacity-75' : 'group-hover:scale-105'}`}
                        />
                      ) : (
                        <Music2 className="w-5 h-5 text-white/55" />
                      )}

                      <div className={`absolute inset-0 flex items-center justify-center transition-opacity ${
                        isSelected ? 'bg-black/35 opacity-100' : 'bg-black/40 opacity-0 group-hover:opacity-100'
                      }`}>
                        {rowPlaying ? (
                          <Pause className="w-4 h-4 text-white fill-white" />
                        ) : (
                          <Play className="w-4 h-4 text-white fill-white ml-0.5" />
                        )}
                      </div>
                    </div>

                    {/* Track Title */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-sm sm:text-[15px] truncate transition-colors ${isSelected ? 'text-white font-medium' : 'text-white/85 group-hover:text-white'}`}>
                          {item.title}
                        </span>
                        {item.visibility === 'private' && (
                          <Lock className="w-3 h-3 text-[#e89a48]/85 shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-white/45 truncate mt-0.5">
                        {item.artistName} · {item.genre}
                      </div>
                    </div>

                    {/* Duration / BPM */}
                    <span className="hidden sm:inline text-xs font-light tabular-nums text-[#B5BEB9] shrink-0 pr-1">
                      {formatDurationLabel(item.duration, item.bpm)}
                    </span>

                    {/* Circular Heart Favorite Button */}
                    <button
                      type="button"
                      onClick={(e) => handleToggleFavorite(e, item)}
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                        isStarred
                          ? 'bg-white text-[#111613] shadow-[0_0_16px_rgba(255,255,255,0.45)]'
                          : 'elixara-pill text-white/75 hover:text-white hover:border-white/30'
                      }`}
                      title={isStarred ? 'Remove from favorites' : 'Save to favorites'}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isStarred ? 'fill-[#111613]' : ''}`} />
                    </button>
                  </div>
                );
              })
            )}

            {/* Clear, Obvious Next-Step Actions under Queue */}
            <div className="pt-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveNav && setActiveNav('repositories')}
                  className="px-4 py-2 rounded-full elixara-pill hover:border-white/35 text-white/90 hover:text-white transition-all inline-flex items-center gap-1.5 cursor-pointer font-medium"
                >
                  <span>Open My Projects ({totalRepos})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                {collabRequests.length > 0 && (
                  <button
                    type="button"
                    onClick={() => overviewRef.current?.scrollIntoView({ behavior: 'smooth' })}
                    className="px-3 py-1.5 rounded-full bg-[#e89a48]/20 border border-[#e89a48]/45 text-[#f6c98e] font-mono text-[10px] cursor-pointer"
                  >
                    {collabRequests.length} Pending Request{collabRequests.length > 1 ? 's' : ''}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={onOpenNewRepoModal}
                className="px-4 py-2 rounded-full bg-white text-[#111613] hover:bg-white/90 transition-all inline-flex items-center gap-1.5 cursor-pointer font-semibold elixara-white-glow"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Song</span>
              </button>
            </div>
          </div>
        </section>

        {/* Subtle Scroll Cue to Studio Overview */}
        <div className="pt-4 flex justify-center">
          <button
            type="button"
            onClick={() => overviewRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className="px-4 py-1.5 rounded-full elixara-pill text-[10px] font-mono uppercase tracking-[0.2em] text-white/70 hover:text-white hover:border-white/30 inline-flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <span>Studio Overview</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ================================================================== */}
      {/* BELOW THE FOLD: CALM FOREST-GLASS STUDIO OVERVIEW                  */}
      {/* ================================================================== */}
      <div
        ref={overviewRef}
        className="relative z-10 max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 pt-10 pb-20 space-y-10"
      >
        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {[
            { label: 'Repositories', value: totalRepos, icon: Disc3, meta: 'Active sessions' },
            { label: 'Branches', value: totalBranches, icon: GitBranch, meta: 'Parallel mixes' },
            { label: 'Commits', value: totalCommits, icon: GitCommit, meta: 'Saved snapshots' },
            { label: 'Open PRs', value: openPRs, icon: GitPullRequest, meta: 'Awaiting review' },
          ].map(stat => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="elixara-glass rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-white/25 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-white/50">
                    {stat.label}
                  </span>
                  <div className="w-8 h-8 rounded-full elixara-pill flex items-center justify-center text-[#e89a48]">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div>
                  <div className="elixara-timer text-4xl sm:text-5xl text-white leading-none">{stat.value}</div>
                  <p className="text-[11px] text-white/45 mt-1.5">{stat.meta}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pending Requests + Recent Activity + Collective */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 space-y-4">
            <h3 className="text-lg font-normal text-white tracking-tight px-1">Recent Activity</h3>
            <div className="elixara-glass rounded-3xl p-6">
              {activities.length === 0 ? (
                <p className="text-xs font-mono text-white/45 py-4 text-center">No recent activity yet.</p>
              ) : (
                <div className="relative pl-5 space-y-5 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-gradient-to-b before:from-white/50 before:via-white/15 before:to-transparent">
                  {activities.slice(0, 6).map((act, idx) => (
                    <div key={act._id || idx} className="relative text-xs leading-relaxed">
                      <span
                        className={`absolute -left-[20px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-[#0b0f0d] ${
                          idx < 2 ? 'bg-[#e89a48] shadow-[0_0_10px_#e89a48]' : 'bg-white/35'
                        }`}
                      />
                      <p className="text-white/85">
                        <strong className="text-white font-medium">
                          {act.user?.username === user?.username ? 'You' : act.user?.displayName || act.user?.username}
                        </strong>{' '}
                        <span className="text-white/55">{act.details}</span>
                      </p>
                      <span className="text-[10px] font-mono text-white/40 mt-0.5 block">
                        {formatTimeAgo(act.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="xl:col-span-7 space-y-6">
            {collabRequests.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-lg font-normal text-white tracking-tight">Pending Collab Requests</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#e89a48] text-[#0b0f0d] text-[10px] font-mono font-bold">
                    {collabRequests.length}
                  </span>
                </div>
                <div className="elixara-glass-active rounded-3xl p-5 space-y-4">
                  {collabRequests.map(req => (
                    <div key={req._id} className="pb-4 border-b border-white/10 last:border-b-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="text-white/85">
                          <button
                            type="button"
                            onClick={() => onViewProfile && onViewProfile(req.requester?.username)}
                            className="font-semibold text-white hover:text-[#e89a48] cursor-pointer"
                          >
                            @{req.requester?.username}
                          </button>{' '}
                          wants to join <strong className="text-white">{req.repository?.name}</strong> as{' '}
                          <span className="font-mono text-[#e89a48]">{req.roleRequested}</span>
                        </p>
                        {req.message && (
                          <p className="font-editorial italic text-sm text-white/60 mt-0.5">&ldquo;{req.message}&rdquo;</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRespondCollab(req._id, 'accept')}
                          className="px-4 py-1.5 rounded-full bg-white text-[#111613] font-medium text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespondCollab(req._id, 'decline')}
                          className="px-4 py-1.5 rounded-full elixara-pill text-white/80 hover:text-white text-[11px] inline-flex items-center gap-1 cursor-pointer"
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
              <div className="flex items-center justify-between px-1">
                <h3 className="text-lg font-normal text-white tracking-tight">The Collective</h3>
                <button
                  type="button"
                  onClick={() => setActiveNav && setActiveNav('collaborations')}
                  className="text-xs text-white/55 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>View all</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {collaborators.slice(0, 6).map((c, idx) => {
                  const portrait = LOCAL_PORTRAITS[c.username];
                  return (
                    <div
                      key={c.username}
                      onClick={() => onViewProfile && onViewProfile(c.username)}
                      className="elixara-glass rounded-full p-2 pr-4 flex items-center gap-3 hover:border-white/25 transition-all cursor-pointer group"
                    >
                      <div className={`w-11 h-11 rounded-full overflow-hidden shrink-0 bg-gradient-to-br ${THUMB_GRADIENTS[idx % THUMB_GRADIENTS.length]} border border-white/15 flex items-center justify-center`}>
                        {portrait ? (
                          <img src={portrait} alt={c.displayName} className="w-full h-full object-cover object-top" />
                        ) : (
                          <span className="text-sm font-semibold text-white">
                            {(c.displayName || c.username)[0]?.toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-white truncate">{c.displayName}</div>
                        <div className="text-[10px] font-mono text-white/45 truncate">@{c.username}</div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onOpenMessage) onOpenMessage(c.username);
                        }}
                        className="w-8 h-8 rounded-full elixara-pill flex items-center justify-center text-white/70 hover:bg-white hover:text-[#111613] transition-colors cursor-pointer shrink-0"
                        title={`Message @${c.username}`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================== */}
      {/* FLOATING GLASS STUDIO DRAWER (Opened via 4-dot LayoutGrid icon)    */}
      {/* ================================================================== */}
      {showDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowDrawer(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-2xl elixara-glass-active rounded-[32px] p-6 sm:p-8 text-white space-y-6 animate-editorial-reveal"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#e89a48]">Navigation</p>
                <h3 className="font-editorial text-3xl text-white leading-tight mt-0.5">FriendJam Studio</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDrawer(false)}
                className="w-9 h-9 rounded-full elixara-pill flex items-center justify-center text-white/75 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {navLinks.map(link => {
                const Icon = link.icon;
                return (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => {
                      setShowDrawer(false);
                      if (setActiveNav) setActiveNav(link.id);
                    }}
                    className="elixara-glass rounded-2xl p-4 flex flex-col items-start gap-2.5 hover:bg-white/[0.12] hover:border-white/30 transition-all cursor-pointer text-left"
                  >
                    <Icon className="w-4 h-4 text-[#e89a48]" />
                    <span className="text-xs font-medium text-white">{link.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    if (onOpenNewRepoModal) onOpenNewRepoModal();
                  }}
                  className="px-4 py-2 rounded-full bg-white text-[#111613] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Song Repo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    if (onInviteModal) onInviteModal();
                  }}
                  className="px-4 py-2 rounded-full elixara-pill text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Invite</span>
                </button>
              </div>

              {onOpenLanding && (
                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    onOpenLanding();
                  }}
                  className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#e89a48] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Showcase Home</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {showLyricsPanel && activeItem && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowLyricsPanel(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-xl elixara-glass-active rounded-[32px] p-6 sm:p-8 text-white space-y-5 animate-editorial-reveal max-h-[86vh] flex flex-col"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className={`w-12 h-12 rounded-2xl overflow-hidden shrink-0 bg-gradient-to-br ${activeItem.gradient} border border-white/15 flex items-center justify-center`}>
                  {activeItem.coverArt ? (
                    <img src={activeItem.coverArt} alt={activeItem.title} className="w-full h-full object-cover" />
                  ) : (
                    <FileText className="w-5 h-5 text-[#e89a48]" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#e89a48]">
                    {activeItem.repoId ? 'Project Lyrics' : 'Lyrics & Chords'}
                  </p>
                  <h3 className="elixara-headline text-2xl font-light text-white truncate mt-0.5">
                    {activeItem.title}
                  </h3>
                  <p className="text-[11px] text-[#b5beb9] truncate">{activeItem.artistName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLyricsPanel(false)}
                className="w-9 h-9 rounded-full elixara-pill flex items-center justify-center text-white/75 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar pr-1">
              {lyricsLoading ? (
                <p className="py-12 text-center text-xs font-mono text-white/45">Loading lyrics...</p>
              ) : editingNote ? (
                <textarea
                  rows={12}
                  value={lyricsText}
                  onChange={e => setLyricsText(e.target.value)}
                  placeholder={"Paste or write your lyrics, chorus, or chords here...\n\n[Verse 1]\n...\n\n[Chorus]\n..."}
                  className="studio-input w-full text-sm leading-relaxed font-sans resize-none"
                />
              ) : lyricsText && lyricsText.trim() ? (
                <pre className="whitespace-pre-wrap font-sans text-sm sm:text-[15px] leading-[1.9] text-[#f4f6f5]/90">
                  {lyricsText}
                </pre>
              ) : (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-white/75">
                    {activeItem.repoId
                      ? 'Is project mein abhi koi lyrics save nahi hue hain.'
                      : 'Copyright ki wajah se official Bollywood song ke full lyrics app mein bundle nahi kiye gaye hain.'}
                  </p>
                  <p className="text-xs text-white/45 max-w-sm mx-auto">
                    {activeItem.repoId
                      ? 'Project open karke version-controlled Lyrics Editor mein lyrics likhein.'
                      : 'Aap apne personal lyrics/chords notes yahan save kar sakte ho ya online search kar sakte ho.'}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              {activeItem.repoId && activeItem.repo ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowLyricsPanel(false);
                    if (onOpenRepo) onOpenRepo(activeItem.repo);
                  }}
                  className="px-4 py-2 rounded-full bg-white text-[#111613] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Open Lyrics Editor</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : editingNote ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveLyricsNote}
                    className="px-4 py-2 rounded-full bg-white text-[#111613] font-semibold cursor-pointer"
                  >
                    Save Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingNote(false)}
                    className="px-4 py-2 rounded-full elixara-pill text-white/80 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingNote(true)}
                    className="px-4 py-2 rounded-full bg-white text-[#111613] font-semibold cursor-pointer"
                  >
                    {lyricsText ? 'Edit Notes' : 'Add My Lyrics / Chords'}
                  </button>
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(`${activeItem.title} ${activeItem.artistName} lyrics`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-full elixara-pill text-white/85 hover:text-white inline-flex items-center gap-1.5"
                  >
                    <span>Search Lyrics</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {uploadTargetRepo && (
        <UploadSongModal
          repo={uploadTargetRepo}
          currentBranch={uploadTargetRepo.defaultBranch || 'main'}
          onClose={() => setUploadTargetRepo(null)}
          onUploaded={async (uploadedSong) => {
            setUploadTargetRepo(null);
            await refreshLibrary();
            if (onRefreshRepos) await onRefreshRepos();
            if (uploadedSong?.audioUrl) {
              playSong(uploadedSong, [uploadedSong, ...queue.filter(q => q._id !== uploadedSong._id)]);
              setSelectedItemId(`song:${uploadedSong._id}`);
            }
          }}
        />
      )}
    </div>
  );
};
