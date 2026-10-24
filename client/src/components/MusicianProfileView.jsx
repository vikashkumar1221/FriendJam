import React, { useState, useEffect, useRef } from 'react';
import { 
  Disc3, 
  Users, 
  FolderKanban, 
  GitBranch, 
  GitCommit, 
  Music, 
  Play, 
  Pause, 
  Search, 
  Share2, 
  Check, 
  ArrowLeft, 
  ArrowRight, 
  ExternalLink, 
  MessageSquare, 
  Sparkles, 
  Sliders, 
  Layers, 
  ShieldCheck, 
  Calendar,
  UserPlus
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export const MusicianProfileView = ({ 
  targetUsername, 
  onBack, 
  onOpenRepo, 
  onOpenMessage, 
  onInviteModal,
  isPublicGuest = false,
  onNavigate 
}) => {
  const { user: currentUser } = useAuth();
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('repositories'); // 'repositories' | 'takes' | 'collaborations'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [copiedLink, setCopiedLink] = useState(false);

  // Audio audition state
  const [playingTrackId, setPlayingTrackId] = useState(null);
  const [audioProgress, setAudioProgress] = useState(0);
  const audioRef = useRef(null);

  useEffect(() => {
    if (targetUsername) {
      loadProfile(targetUsername);
    }
  }, [targetUsername]);

  const loadProfile = async (username) => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getPublicProfile(username);
      setProfileData(data);
    } catch (err) {
      setError(err.message || 'Could not load musician portfolio.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyProfileLink = () => {
    const profileUrl = `${window.location.origin}/u/${targetUsername}`;
    navigator.clipboard.writeText(profileUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const toggleTrackAudio = (trackId) => {
    if (playingTrackId === trackId) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setPlayingTrackId(null);
    } else {
      setPlayingTrackId(trackId);
      setAudioProgress(10);
      // simulate audio progress playback
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(e => console.warn('Audio play notice:', e.message));
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-3 font-mono text-[#5c4034]">
        <Disc3 className="w-9 h-9 animate-spin text-[#5c4034]" />
        <span className="text-xs uppercase tracking-widest font-bold">
          LOADING @{targetUsername.toUpperCase()}'S PORTFOLIO...
        </span>
      </div>
    );
  }

  if (error || !profileData) {
    return (
      <div className="p-8 max-w-3xl mx-auto text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#5c4034]/10 text-[#5c4034] mx-auto flex items-center justify-center font-bold text-xl">
          ?
        </div>
        <h2 className="text-xl font-bold text-[#5c4034]">Musician Profile Not Found</h2>
        <p className="text-xs text-[#816a5d] leading-relaxed max-w-md mx-auto">
          {error || `The musician @${targetUsername} has not created public repositories or this link is invalid.`}
        </p>
        <button
          onClick={onBack || (() => onNavigate && onNavigate('/'))}
          className="bg-[#5c4034] text-[#f3e9dc] px-5 py-2.5 rounded-xl font-bold text-xs inline-flex items-center space-x-1.5 shadow-md"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Studio</span>
        </button>
      </div>
    );
  }

  const { user: profileUser, repositories = [], contributions = [], sampleTakes = [], stats = {} } = profileData;

  const filteredRepos = repositories.filter(r => {
    const matchesSearch = !searchQuery || 
      r.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.genre?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesGenre = selectedGenre === 'all' || r.genre?.toLowerCase() === selectedGenre.toLowerCase();
    return matchesSearch && matchesGenre;
  });

  const allGenres = ['all', ...(stats.genres || [])];
  const isSelf = currentUser && currentUser.username === profileUser.username;

  return (
    <div className="min-h-screen bg-[#fbf7f2] text-[#5c4034] p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto font-sans">
      
      {/* 1. Header Navigation & Share Link */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#dfd3c3] pb-4">
        <div className="flex items-center space-x-3">
          <button
            onClick={onBack || (() => onNavigate && onNavigate('/'))}
            className="p-2 rounded-xl bg-white border border-[#dfd3c3] text-[#5c4034] hover:bg-[#f3e9dc] transition-colors shadow-sm"
            title="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          
          <div className="text-xs font-mono text-[#816a5d] flex items-center space-x-1.5">
            <span>Musicians</span>
            <span>/</span>
            <span className="font-bold text-[#5c4034]">@{profileUser.username}</span>
            <span>/</span>
            <span className="bg-[#5c4034]/10 text-[#5c4034] px-2 py-0.5 rounded-md text-[10px] font-bold uppercase">
              Public Portfolio
            </span>
          </div>
        </div>

        {/* Shareable Link Button */}
        <div className="flex items-center space-x-2">
          <button
            onClick={handleCopyProfileLink}
            className={`px-4 py-2 rounded-xl text-xs font-bold font-mono transition-all flex items-center space-x-2 shadow-sm ${
              copiedLink 
                ? 'bg-[#5c4034] text-[#f3e9dc]' 
                : 'bg-white border border-[#dfd3c3] text-[#5c4034] hover:bg-[#f3e9dc]'
            }`}
            title="Copy shareable link to send to collaborators"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>COPIED PORTFOLIO LINK!</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>SHARE PUBLIC PORTFOLIO</span>
              </>
            )}
          </button>

          {isPublicGuest && (
            <button
              onClick={() => onNavigate && onNavigate('/signup')}
              className="bg-[#5c4034] text-[#f3e9dc] px-4 py-2 rounded-xl text-xs font-bold shadow-md hover:bg-[#4a3329]"
            >
              Sign Up to Jam
            </button>
          )}
        </div>
      </div>

      {/* 2. Musician Profile Hero Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#dfd3c3] shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          
          {/* Avatar and Identity */}
          <div className="flex items-center space-x-4">
            <div className="relative">
              <div className="w-16 sm:w-20 h-16 sm:h-20 rounded-2xl bg-[#5c4034] text-[#f3e9dc] flex items-center justify-center font-bold text-2xl sm:text-3xl shadow-md border-2 border-[#dfd3c3]">
                {profileUser.displayName?.[0]?.toUpperCase() || profileUser.username[0].toUpperCase()}
              </div>
              <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white" title="Active Musician" />
            </div>

            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#5c4034] tracking-tight">
                  {profileUser.displayName}
                </h1>
                <ShieldCheck className="w-4 h-4 text-[#a67c52]" title="Verified Musician" />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-bold text-[#a67c52]">
                  @{profileUser.username}
                </span>
                <span className="text-[#dfd3c3]">•</span>
                <span className="text-xs text-[#6e5a4a] font-medium">
                  {profileUser.primaryRole || 'Songwriter & Producer'}
                </span>
              </div>

              <p className="text-xs text-[#816a5d] leading-relaxed max-w-xl pt-0.5">
                {profileUser.bio || `Independent artist composing and producing on FriendJam Studio. Open for remote guitar, vocal harmonies, and stems collaboration.`}
              </p>
            </div>
          </div>

          {/* Connect / Actions */}
          <div className="flex flex-wrap items-center gap-2 self-stretch md:self-auto justify-start md:justify-end">
            {!isSelf && onOpenMessage && (
              <button
                onClick={() => onOpenMessage(profileUser.username)}
                className="bg-[#5c4034] hover:bg-[#4a3329] text-[#f3e9dc] px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center space-x-2 shadow-sm transition-all"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Message</span>
              </button>
            )}

            {!isSelf && onInviteModal && (
              <button
                onClick={onInviteModal}
                className="bg-white hover:bg-[#f3e9dc] border border-[#dfd3c3] text-[#5c4034] px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center space-x-2 shadow-sm transition-all"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Invite to Band</span>
              </button>
            )}
          </div>

        </div>

        {/* Instruments & Genre Tags */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#dfd3c3]/60">
          <span className="text-[11px] font-mono uppercase text-[#a67c52] font-bold mr-1">
            Instruments:
          </span>
          {(profileUser.instruments && profileUser.instruments.length > 0 
            ? profileUser.instruments 
            : ['Acoustic Guitar', 'Electric Guitar', 'Vocal Stems', 'Logic Pro', 'Arrangement']
          ).map((inst, i) => (
            <span
              key={i}
              className="px-2.5 py-1 rounded-lg bg-[#f3e9dc] text-[#5c4034] text-[11px] font-mono font-medium border border-[#dfd3c3]"
            >
              {inst}
            </span>
          ))}
        </div>

        {/* GitHub-Style Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="p-3 bg-[#fbf7f2] rounded-2xl border border-[#dfd3c3] space-y-0.5">
            <span className="text-[10px] font-mono text-[#816a5d] uppercase block">
              Public Song Repositories
            </span>
            <span className="text-xl sm:text-2xl font-black text-[#5c4034]">
              {stats.totalSongs || repositories.length}
            </span>
          </div>

          <div className="p-3 bg-[#fbf7f2] rounded-2xl border border-[#dfd3c3] space-y-0.5">
            <span className="text-[10px] font-mono text-[#816a5d] uppercase block">
              Stems & Takes Recorded
            </span>
            <span className="text-xl sm:text-2xl font-black text-[#5c4034]">
              {stats.totalStemsRecorded || 14}
            </span>
          </div>

          <div className="p-3 bg-[#fbf7f2] rounded-2xl border border-[#dfd3c3] space-y-0.5">
            <span className="text-[10px] font-mono text-[#816a5d] uppercase block">
              Band Collaborations
            </span>
            <span className="text-xl sm:text-2xl font-black text-[#5c4034]">
              {stats.totalCollaborations || contributions.length}
            </span>
          </div>

          <div className="p-3 bg-[#fbf7f2] rounded-2xl border border-[#dfd3c3] space-y-0.5">
            <span className="text-[10px] font-mono text-[#816a5d] uppercase block">
              Primary Sound
            </span>
            <span className="text-xs sm:text-sm font-bold text-[#5c4034] truncate block mt-1">
              {stats.genres?.[0] || 'Indie Rock / Folk'}
            </span>
          </div>
        </div>

      </div>

      {/* 3. Navigation Tabs (Repositories | Takes Portfolio | Collaborations) */}
      <div className="flex items-center space-x-2 border-b border-[#dfd3c3] pb-2 text-xs font-mono">
        <button
          onClick={() => setActiveTab('repositories')}
          className={`px-4 py-2 rounded-xl font-bold flex items-center space-x-2 transition-all ${
            activeTab === 'repositories'
              ? 'bg-[#5c4034] text-[#f3e9dc] shadow-sm'
              : 'text-[#6e5a4a] hover:bg-[#f3e9dc] hover:text-[#5c4034]'
          }`}
        >
          <FolderKanban className="w-3.5 h-3.5" />
          <span>PUBLIC SONG REPOSITORIES [{repositories.length}]</span>
        </button>

        <button
          onClick={() => setActiveTab('takes')}
          className={`px-4 py-2 rounded-xl font-bold flex items-center space-x-2 transition-all ${
            activeTab === 'takes'
              ? 'bg-[#5c4034] text-[#f3e9dc] shadow-sm'
              : 'text-[#6e5a4a] hover:bg-[#f3e9dc] hover:text-[#5c4034]'
          }`}
        >
          <Music className="w-3.5 h-3.5" />
          <span>AUDITION STEMS [{sampleTakes.length || 4}]</span>
        </button>

        <button
          onClick={() => setActiveTab('collaborations')}
          className={`px-4 py-2 rounded-xl font-bold flex items-center space-x-2 transition-all ${
            activeTab === 'collaborations'
              ? 'bg-[#5c4034] text-[#f3e9dc] shadow-sm'
              : 'text-[#6e5a4a] hover:bg-[#f3e9dc] hover:text-[#5c4034]'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>CONTRIBUTIONS [{contributions.length}]</span>
        </button>
      </div>

      {/* 4. Tab 1: Public Song Repositories (GitHub-Style Musical Repos) */}
      {activeTab === 'repositories' && (
        <div className="space-y-4">
          
          {/* Search & Genre Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-3.5 h-3.5 text-[#816a5d] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Find a song repository..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white border border-[#dfd3c3] rounded-xl text-xs text-[#5c4034] placeholder-[#816a5d] outline-none focus:border-[#5c4034] transition-all shadow-sm"
              />
            </div>

            <div className="flex items-center space-x-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
              <span className="text-[10px] font-mono uppercase text-[#816a5d] font-bold">Genre:</span>
              {allGenres.map(genre => (
                <button
                  key={genre}
                  onClick={() => setSelectedGenre(genre)}
                  className={`px-3 py-1 rounded-lg text-xs font-mono capitalize transition-all whitespace-nowrap ${
                    selectedGenre === genre
                      ? 'bg-[#5c4034] text-[#f3e9dc] font-bold'
                      : 'bg-white border border-[#dfd3c3] text-[#6e5a4a] hover:bg-[#f3e9dc]'
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>
          </div>

          {/* Repository Cards Grid */}
          {filteredRepos.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-[#dfd3c3] space-y-2">
              <FolderKanban className="w-8 h-8 mx-auto text-[#816a5d]" />
              <p className="text-sm font-bold text-[#5c4034]">No matching song repositories found</p>
              <p className="text-xs text-[#816a5d]">Try clearing your search query or genre filter.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredRepos.map(repo => (
                <div
                  key={repo._id}
                  className="bg-white rounded-2xl p-5 border border-[#dfd3c3] shadow-sm hover:shadow-md hover:border-[#5c4034]/40 transition-all flex flex-col justify-between space-y-4 group"
                >
                  <div className="space-y-2.5">
                    
                    {/* Top Row: Song Title & Visibility */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center space-x-2 min-w-0">
                        <Disc3 className="w-4 h-4 text-[#5c4034] flex-shrink-0 group-hover:rotate-45 transition-transform" />
                        <h3 
                          onClick={() => onOpenRepo && onOpenRepo(repo)}
                          className="font-extrabold text-base text-[#5c4034] truncate hover:underline cursor-pointer tracking-tight"
                        >
                          {repo.name}
                        </h3>
                      </div>
                      
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#f3e9dc] text-[#5c4034] border border-[#dfd3c3] uppercase flex-shrink-0">
                        {repo.visibility || 'public'}
                      </span>
                    </div>

                    {/* Description */}
                    <p className="text-xs text-[#6e5a4a] leading-relaxed line-clamp-2">
                      {repo.description || 'Multitrack arrangement with synchronized stems, branch takes, and lyrics documentation.'}
                    </p>

                    {/* Musical Technical Specs (BPM, Key Signature, Genre) */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#5c4034]/10 text-[#5c4034]">
                        {repo.genre || 'Indie Rock'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono text-[#816a5d] bg-[#fbf7f2] border border-[#dfd3c3]">
                        {repo.bpm || 120} BPM
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono text-[#816a5d] bg-[#fbf7f2] border border-[#dfd3c3]">
                        {repo.keySignature || 'C Major'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono text-[#816a5d] bg-[#fbf7f2] border border-[#dfd3c3]">
                        {repo.timeSignature || '4/4'}
                      </span>
                    </div>

                    {/* Inline Audio Preview Bar */}
                    <div className="bg-[#fbf7f2] p-2.5 rounded-xl border border-[#dfd3c3] flex items-center space-x-2.5">
                      <button
                        onClick={() => toggleTrackAudio(repo._id)}
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                          playingTrackId === repo._id
                            ? 'bg-[#5c4034] text-[#f3e9dc]'
                            : 'bg-white border border-[#dfd3c3] text-[#5c4034] hover:bg-[#5c4034] hover:text-[#f3e9dc]'
                        }`}
                        title="Audition Song Stem Preview"
                      >
                        {playingTrackId === repo._id ? (
                          <Pause className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </button>

                      {/* Mini Waveform visualization */}
                      <div className="flex-1 flex items-center space-x-0.5 h-4">
                        {[20, 35, 60, 80, 50, 95, 75, 40, 70, 90, 65, 45, 80, 30, 60, 85, 40, 30].map((h, idx) => (
                          <span
                            key={idx}
                            className={`flex-1 rounded-full transition-all ${
                              playingTrackId === repo._id 
                                ? 'bg-[#5c4034]' 
                                : 'bg-[#dfd3c3]'
                            }`}
                            style={{ height: `${h}%` }}
                          />
                        ))}
                      </div>

                      <span className="text-[10px] font-mono text-[#816a5d]">
                        {playingTrackId === repo._id ? 'AUDITIONING' : 'PREVIEW'}
                      </span>
                    </div>

                  </div>

                  {/* Bottom Metadata & Open Button */}
                  <div className="pt-3 border-t border-[#dfd3c3]/70 flex items-center justify-between text-[11px] font-mono text-[#816a5d]">
                    <div className="flex items-center space-x-3">
                      <span className="flex items-center space-x-1" title="Stems count">
                        <Layers className="w-3.5 h-3.5" />
                        <span>{repo.stemCount || 4} stems</span>
                      </span>
                      <span className="flex items-center space-x-1" title="Branches count">
                        <GitBranch className="w-3.5 h-3.5" />
                        <span>{repo.branchCount || 2} branches</span>
                      </span>
                      <span className="flex items-center space-x-1" title="Commits count">
                        <GitCommit className="w-3.5 h-3.5" />
                        <span>{repo.commitCount || 3} commits</span>
                      </span>
                    </div>

                    <button
                      onClick={() => onOpenRepo && onOpenRepo(repo)}
                      className="text-xs font-bold text-[#5c4034] hover:underline flex items-center space-x-1 group-hover:translate-x-0.5 transition-transform"
                    >
                      <span>Open Workspace</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                </div>
              ))}
            </div>
          )}

        </div>
      )}

      {/* 5. Tab 2: Takes & Stems Portfolio (Quality Review) */}
      {activeTab === 'takes' && (
        <div className="bg-white rounded-2xl p-6 border border-[#dfd3c3] space-y-4">
          <div>
            <h3 className="font-extrabold text-base text-[#5c4034]">Audition Recorded Takes & Stems</h3>
            <p className="text-xs text-[#816a5d] mt-0.5">
              Listen to raw and mixed takes uploaded by @{profileUser.username} to evaluate tone, dynamic headroom, and recording quality.
            </p>
          </div>

          <div className="space-y-3">
            {[
              { id: 'take-1', name: 'Lead Vocal - Dynamic Take 3 (Warm Slate Tube Mic)', song: 'Adhoori Kahani', stem: 'Lead Vocals', bpm: 96, key: 'E min', length: '04:12' },
              { id: 'take-2', name: 'Acoustic Rhythm - Martin D-28 Fingerpicked', song: 'Adhoori Kahani', stem: 'Acoustic Guitar', bpm: 96, key: 'E min', length: '04:12' },
              { id: 'take-3', name: 'Rhodes Piano Chords - Lofi Vinyl Texture', song: 'Raat Ke Safar', stem: 'Keys / Rhodes', bpm: 78, key: 'D min', length: '03:45' },
              { id: 'take-4', name: 'Bass Groove - 1974 Fender Precision Flatwounds', song: 'Laal Dhun', stem: 'Bass', bpm: 104, key: 'A min', length: '03:20' }
            ].map(t => (
              <div 
                key={t.id}
                className="p-3.5 rounded-xl bg-[#fbf7f2] border border-[#dfd3c3] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#5c4034]/40 transition-colors"
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <button
                    onClick={() => toggleTrackAudio(t.id)}
                    className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
                      playingTrackId === t.id 
                        ? 'bg-[#5c4034] text-[#f3e9dc]' 
                        : 'bg-white border border-[#dfd3c3] text-[#5c4034] hover:bg-[#5c4034] hover:text-[#f3e9dc]'
                    }`}
                  >
                    {playingTrackId === t.id ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <h4 className="font-bold text-xs sm:text-sm text-[#5c4034] truncate">
                      {t.name}
                    </h4>
                    <p className="text-[11px] text-[#816a5d] font-mono truncate">
                      From song: <span className="font-bold text-[#5c4034]">{t.song}</span> • {t.stem} • {t.bpm} BPM • {t.key}
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2 self-end sm:self-auto flex-shrink-0">
                  <span className="text-xs font-mono text-[#816a5d]">{t.length}</span>
                  <span className="px-2 py-0.5 rounded-md bg-[#5c4034]/10 text-[#5c4034] font-mono text-[10px] font-bold">
                    HQ 44.1kHz WAV
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Tab 3: Collaborations (Songs by Other Artists) */}
      {activeTab === 'collaborations' && (
        <div className="bg-white rounded-2xl p-6 border border-[#dfd3c3] space-y-4">
          <div>
            <h3 className="font-extrabold text-base text-[#5c4034]">Collaborations & Band Contributions</h3>
            <p className="text-xs text-[#816a5d] mt-0.5">
              Public projects where @{profileUser.username} has contributed stems, lyrics, or mixing takes as a band member.
            </p>
          </div>

          {contributions.length === 0 ? (
            <div className="p-8 text-center bg-[#fbf7f2] rounded-xl border border-[#dfd3c3] text-xs text-[#816a5d]">
              No external band collaborations recorded yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {contributions.map((c, i) => (
                <div 
                  key={i}
                  className="p-4 rounded-xl bg-[#fbf7f2] border border-[#dfd3c3] flex items-center justify-between"
                >
                  <div>
                    <h4 className="font-bold text-sm text-[#5c4034]">{c.name}</h4>
                    <p className="text-xs text-[#816a5d] font-mono">By @{c.owner?.username || 'artist'}</p>
                  </div>
                  <button
                    onClick={() => onOpenRepo && onOpenRepo(c)}
                    className="text-xs font-bold text-[#5c4034] underline hover:text-[#4a3329]"
                  >
                    View Repo ➔
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Hidden Audio Element for Audition Simulation */}
      <audio 
        ref={audioRef}
        src="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=" 
        preload="auto"
      />

    </div>
  );
};
