import React, { useState } from 'react';
import {
  Home,
  Disc3,
  Users,
  FolderKanban,
  Heart,
  LayoutGrid,
  Share2,
  BarChart3,
  Settings,
  HelpCircle,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Shuffle,
  Repeat,
  Repeat1,
  ListMusic,
  X,
  Trash2,
  Sparkles
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

const FriendJamEmblem = ({ className = 'w-5 h-3.5' }) => (
  <svg viewBox="0 0 36 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M2 12C5 4 9 4 12 12C15 20 19 20 22 12C25 4 29 4 34 12"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <circle cx="18" cy="12" r="2.2" fill="currentColor" />
  </svg>
);

export const Sidebar = ({
  activeNav,
  setActiveNav,
  onOpenRepo,
  onOpenLanding,
  isOpen,
  onClose,
  allRepos = []
}) => {
  const {
    queue,
    currentTrack,
    currentIndex,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    playbackRate,
    repeatMode,
    shuffle,
    playerError,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTo,
    setVolume,
    toggleMute,
    cycleRepeat,
    toggleShuffle,
    setPlaybackRate,
    jumpToIndex,
    removeFromQueue
  } = usePlayer();

  const [showQueue, setShowQueue] = useState(false);

  const formatSecs = (sec = 0) => {
    const safe = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const primaryItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'repositories', label: 'Repositories', icon: Disc3 },
    { id: 'collaborations', label: 'Collaborators', icon: Users },
    { id: 'projects', label: 'Discover', icon: FolderKanban },
  ];

  const personalItems = [
    { id: 'liked', label: 'Favorites', icon: Heart },
    { id: 'templates', label: 'Templates', icon: LayoutGrid },
    { id: 'shared', label: 'Shared with Me', icon: Share2 },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  const handleOpenTrackRepo = () => {
    if (!currentTrack?.repository || !onOpenRepo) return;
    const match = allRepos.find(r => String(r._id) === String(currentTrack.repository._id || currentTrack.repository));
    if (match) onOpenRepo(match);
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/75 z-40 lg:hidden backdrop-blur-sm"
        />
      )}

      <aside className={`
        fixed top-0 bottom-0 left-0 w-64 bg-[#0d0a08]/65 backdrop-blur-2xl text-[#f5f2ed] z-50 flex flex-col justify-between
        transition-transform duration-200 ease-in-out border-r border-white/[0.07]
        shadow-[inset_-1px_0_0_rgba(255,255,255,0.03)]
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Soft flowing top amber sheen */}
        <div className="pointer-events-none absolute top-0 left-0 right-0 h-40 bg-[radial-gradient(circle_at_35%_0%,rgba(224,145,50,0.18),transparent_72%)]" />

        {/* Editorial Brand Wordmark */}
        <div className="relative z-10 px-6 h-16 flex items-center justify-between border-b border-white/[0.06]">
          <button
            type="button"
            onClick={() => { setActiveNav('dashboard'); if (onClose) onClose(); }}
            className="inline-flex items-center gap-1.5 text-white hover:opacity-85 transition-opacity cursor-pointer"
          >
            <span className="font-display text-xl tracking-[0.12em] uppercase">FRIEND</span>
            <FriendJamEmblem className="w-6 h-4 text-[#e09132]" />
            <span className="font-display text-xl tracking-[0.12em] uppercase">JAM</span>
          </button>
          <button onClick={onClose} className="lg:hidden p-1 text-white/60 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation */}
        <div className="relative z-10 flex-1 overflow-y-auto px-4 py-6 space-y-7 text-[13px] font-sans no-scrollbar">
          <div className="space-y-1.5">
            <span className="text-[10px] font-medium tracking-[0.22em] text-white/35 uppercase px-3 block mb-2.5 font-mono">
              Studio
            </span>
            {primaryItems.map(item => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => { setActiveNav(item.id); if (onClose) onClose(); }}
                  data-cursor="OPEN"
                  className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl font-medium transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#e09132]/50 ${
                    isActive
                      ? 'bg-gradient-to-r from-white/[0.13] to-[#e09132]/[0.14] text-white border border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_10px_28px_-14px_rgba(224,145,50,0.55)]'
                      : 'border border-transparent text-white/55 hover:bg-white/[0.045] hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#e09132]' : 'text-white/40'}`} />
                  <span className="tracking-wide">{item.label}</span>
                  {isActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#e09132] shadow-[0_0_10px_#e09132]" />}
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <span className="text-[10px] font-medium tracking-[0.22em] text-white/35 uppercase px-3 block mb-2.5 font-mono">
              Library
            </span>
            {personalItems.map(item => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => { setActiveNav(item.id); if (onClose) onClose(); }}
                  data-cursor="OPEN"
                  className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl font-medium transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#e09132]/50 ${
                    isActive
                      ? 'bg-gradient-to-r from-white/[0.13] to-[#e09132]/[0.14] text-white border border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_10px_28px_-14px_rgba(224,145,50,0.55)]'
                      : 'border border-transparent text-white/55 hover:bg-white/[0.045] hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#e09132]' : 'text-white/40'}`} />
                  <span className="tracking-wide">{item.label}</span>
                  {isActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#e09132] shadow-[0_0_10px_#e09132]" />}
                </button>
              );
            })}
          </div>

          <div className="pt-5 border-t border-white/[0.06] space-y-1.5">
            <button
              onClick={() => { setActiveNav('settings'); if (onClose) onClose(); }}
              className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl font-medium transition-all cursor-pointer ${
                activeNav === 'settings'
                  ? 'bg-gradient-to-r from-white/[0.13] to-[#e09132]/[0.14] text-white border border-white/[0.14]'
                  : 'border border-transparent text-white/55 hover:bg-white/[0.045] hover:text-white'
              }`}
            >
              <Settings className={`w-4 h-4 ${activeNav === 'settings' ? 'text-[#e09132]' : 'text-white/40'}`} />
              <span>Settings</span>
            </button>
            <button
              onClick={() => { setActiveNav('help'); if (onClose) onClose(); }}
              className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl font-medium transition-all cursor-pointer ${
                activeNav === 'help'
                  ? 'bg-gradient-to-r from-white/[0.13] to-[#e09132]/[0.14] text-white border border-white/[0.14]'
                  : 'border border-transparent text-white/55 hover:bg-white/[0.045] hover:text-white'
              }`}
            >
              <HelpCircle className={`w-4 h-4 ${activeNav === 'help' ? 'text-[#e09132]' : 'text-white/40'}`} />
              <span>Help</span>
            </button>
            {onOpenLanding && (
              <button
                onClick={() => { onOpenLanding(); if (onClose) onClose(); }}
                className="w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl font-mono text-[10px] uppercase tracking-[0.16em] text-[#e09132]/85 hover:bg-[#e09132]/10 hover:text-[#e09132] transition-all cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Showcase Home</span>
              </button>
            )}
          </div>
        </div>

        {/* Persistent Playback Queue Popover */}
        {showQueue && (
          <div className="relative z-10 mx-3 mb-2 bg-[#1a1410] border border-white/15 rounded-2xl p-3 max-h-56 flex flex-col text-xs shadow-2xl">
            <div className="flex items-center justify-between pb-2 mb-1.5 border-b border-white/10">
              <span className="font-bold font-mono text-[10px] uppercase tracking-[0.2em] text-[#e09132]">
                Queue ({queue.length})
              </span>
              <button onClick={() => setShowQueue(false)} className="text-white/60 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-1 flex-1">
              {queue.length === 0 ? (
                <p className="text-[11px] text-white/40 py-3 text-center font-mono">No songs queued.</p>
              ) : (
                queue.map((song, idx) => (
                  <div
                    key={song._id}
                    className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors ${
                      idx === currentIndex
                        ? 'bg-[#e09132] text-[#0e0c0a] font-bold'
                        : 'hover:bg-white/5 text-white/85'
                    }`}
                    onClick={() => jumpToIndex(idx)}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] truncate">{song.title}</div>
                      <div className={`text-[9px] font-mono truncate ${idx === currentIndex ? 'text-[#0e0c0a]/70' : 'text-white/45'}`}>
                        {song.artistName}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); removeFromQueue(song._id); }}
                      className="p-0.5 opacity-60 hover:opacity-100 shrink-0"
                      title="Remove from queue"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Persistent Liquid-Glass Bottom-Left Music Player */}
        <div className="relative z-10 p-3.5 border-t border-white/[0.06]">
          <div className="liquid-glass p-3.5 rounded-2xl space-y-3">
            <div className="flex items-start justify-between gap-2">
              <button
                onClick={handleOpenTrackRepo}
                className="min-w-0 flex-1 text-left cursor-pointer"
                disabled={!currentTrack}
              >
                <div className="flex items-center gap-1.5">
                  {isPlaying && (
                    <span className="inline-flex items-end gap-[2px] h-2.5 shrink-0" aria-hidden="true">
                      <span className="w-[2px] h-full bg-[#e09132] eq-bar" style={{ animationDelay: '0s' }} />
                      <span className="w-[2px] h-full bg-[#e09132] eq-bar" style={{ animationDelay: '0.2s' }} />
                      <span className="w-[2px] h-full bg-[#e09132] eq-bar" style={{ animationDelay: '0.4s' }} />
                    </span>
                  )}
                  <div className="font-bold text-xs text-white truncate hover:text-[#e09132] transition-colors">
                    {currentTrack?.title || 'No song selected'}
                  </div>
                </div>
                <div className="text-[10px] text-white/50 font-mono truncate mt-0.5">
                  {currentTrack?.artistName || 'Upload a song to play'}
                </div>
              </button>
              <button
                onClick={() => setShowQueue(q => !q)}
                className={`p-1 rounded-lg transition-colors shrink-0 cursor-pointer ${showQueue ? 'bg-[#e09132] text-[#0e0c0a]' : 'text-white/55 hover:text-white'}`}
                title="Playback Queue"
              >
                <ListMusic className="w-3.5 h-3.5" />
              </button>
            </div>

            {playerError && (
              <div className="text-[10px] text-[#e09132] font-mono truncate">{playerError}</div>
            )}

            {/* Seekable Progress Bar */}
            <div className="space-y-1">
              <div
                onClick={(e) => {
                  if (!duration) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  seekTo(ratio * duration);
                }}
                className="h-1 bg-white/15 rounded-full cursor-pointer overflow-hidden"
                title="Seek"
              >
                <div
                  className="h-full bg-[#e09132] rounded-full transition-[width] duration-75"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[9px] font-mono text-white/45">
                <span>{formatSecs(currentTime)}</span>
                <span>{formatSecs(duration)}</span>
              </div>
            </div>

            {/* Playback Controls */}
            <div className="flex items-center justify-between">
              <button
                onClick={toggleShuffle}
                className={`p-1 rounded transition-colors cursor-pointer ${shuffle ? 'text-[#e09132]' : 'text-white/45 hover:text-white'}`}
                title={`Shuffle: ${shuffle ? 'On' : 'Off'}`}
              >
                <Shuffle className="w-3 h-3" />
              </button>

              <button
                onClick={prevTrack}
                disabled={!queue.length}
                className="text-white/75 hover:text-white disabled:opacity-30 cursor-pointer"
                title="Previous"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={togglePlay}
                disabled={!currentTrack}
                data-cursor={isPlaying ? 'PAUSE' : 'PLAY'}
                className="w-8 h-8 rounded-full bg-[#f3ede3] hover:bg-[#e09132] flex items-center justify-center text-[#0e0c0a] disabled:opacity-35 transition-colors cursor-pointer"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
              </button>

              <button
                onClick={nextTrack}
                disabled={!queue.length}
                className="text-white/75 hover:text-white disabled:opacity-30 cursor-pointer"
                title="Next"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={cycleRepeat}
                className={`p-1 rounded transition-colors cursor-pointer ${repeatMode !== 'off' ? 'text-[#e09132]' : 'text-white/45 hover:text-white'}`}
                title={`Repeat: ${repeatMode}`}
              >
                {repeatMode === 'one' ? <Repeat1 className="w-3 h-3" /> : <Repeat className="w-3 h-3" />}
              </button>
            </div>

            {/* Volume + Mute + Speed */}
            <div className="flex items-center gap-2 pt-1.5 border-t border-white/10">
              <button
                onClick={toggleMute}
                className="text-white/60 hover:text-white shrink-0 cursor-pointer"
                title={isMuted ? 'Unmute' : 'Mute'}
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
                className="flex-1 accent-[#e09132] h-1 cursor-pointer min-w-0"
                aria-label="Volume"
              />
              <select
                value={playbackRate}
                onChange={e => setPlaybackRate(Number(e.target.value))}
                className="bg-[#0e0c0a] border border-white/10 text-white/80 text-[9px] font-mono rounded px-1 py-0.5 outline-none cursor-pointer"
                title="Playback Speed"
              >
                {[0.5, 0.75, 1, 1.25, 1.5, 2].map(r => (
                  <option key={r} value={r}>{r}x</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
