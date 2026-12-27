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
  Trash2
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export const Sidebar = ({
  activeNav,
  setActiveNav,
  onOpenRepo,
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
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm"
        />
      )}

      <aside className={`
        fixed top-0 bottom-0 left-0 w-64 bg-[#5c4034] text-[#f3e9dc] z-50 flex flex-col justify-between
        transition-transform duration-200 ease-in-out border-r border-[#4a3329]
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Brand */}
        <div className="px-6 py-5 flex items-center justify-between border-b border-[#4a3329]">
          <span className="font-bold text-lg tracking-tight text-[#f3e9dc]">FriendJam.</span>
          <button onClick={onClose} className="lg:hidden p-1 text-[#f3e9dc]/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6 text-xs font-sans">
          <div className="space-y-1">
            <span className="text-[10px] font-bold tracking-wider text-[#d9b99b]/70 uppercase px-3 block mb-1.5 font-mono">
              Studio
            </span>
            {primaryItems.map(item => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => { setActiveNav(item.id); if (onClose) onClose(); }}
                  className={`w-full flex items-center space-x-3 px-3 py-2 rounded-xl font-medium transition-colors ${
                    isActive
                      ? 'bg-[#f3e9dc] text-[#5c4034] font-bold'
                      : 'text-[#f3e9dc]/80 hover:bg-[#4a3329] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold tracking-wider text-[#d9b99b]/70 uppercase px-3 block mb-1.5 font-mono">
              Library
            </span>
            {personalItems.map(item => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => { setActiveNav(item.id); if (onClose) onClose(); }}
                  className={`w-full flex items-center space-x-3 px-3 py-2 rounded-xl font-medium transition-colors ${
                    isActive
                      ? 'bg-[#f3e9dc] text-[#5c4034] font-bold'
                      : 'text-[#f3e9dc]/80 hover:bg-[#4a3329] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#4a3329] space-y-1">
            <button
              onClick={() => { setActiveNav('settings'); if (onClose) onClose(); }}
              className={`w-full flex items-center space-x-3 px-3 py-2 rounded-xl font-medium transition-colors ${
                activeNav === 'settings'
                  ? 'bg-[#f3e9dc] text-[#5c4034] font-bold'
                  : 'text-[#f3e9dc]/80 hover:bg-[#4a3329] hover:text-white'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Settings</span>
            </button>
            <button
              onClick={() => { setActiveNav('help'); if (onClose) onClose(); }}
              className={`w-full flex items-center space-x-3 px-3 py-2 rounded-xl font-medium transition-colors ${
                activeNav === 'help'
                  ? 'bg-[#f3e9dc] text-[#5c4034] font-bold'
                  : 'text-[#f3e9dc]/80 hover:bg-[#4a3329] hover:text-white'
              }`}
            >
              <HelpCircle className="w-4 h-4" />
              <span>Help</span>
            </button>
          </div>
        </div>

        {/* Persistent Playback Queue Popover */}
        {showQueue && (
          <div className="mx-3 mb-2 bg-[#3d2920] border border-[#6e5243] rounded-2xl p-3 max-h-56 flex flex-col text-xs shadow-xl">
            <div className="flex items-center justify-between pb-2 mb-1.5 border-b border-[#5c4034]">
              <span className="font-bold font-mono text-[10px] uppercase tracking-wider text-[#f3e9dc]">
                Queue ({queue.length})
              </span>
              <button onClick={() => setShowQueue(false)} className="text-[#f3e9dc]/70 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-1 flex-1">
              {queue.length === 0 ? (
                <p className="text-[11px] text-[#d9b99b]/70 py-3 text-center">No songs queued.</p>
              ) : (
                queue.map((song, idx) => (
                  <div
                    key={song._id}
                    className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-colors ${
                      idx === currentIndex
                        ? 'bg-[#f3e9dc] text-[#5c4034] font-bold'
                        : 'hover:bg-[#4a3329] text-[#f3e9dc]/90'
                    }`}
                    onClick={() => jumpToIndex(idx)}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] truncate">{song.title}</div>
                      <div className={`text-[9px] font-mono truncate ${idx === currentIndex ? 'text-[#6e5a4a]' : 'text-[#d9b99b]/70'}`}>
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

        {/* Fully Functional Persistent Bottom-Left Music Player */}
        <div className="p-3 border-t border-[#4a3329]">
          <div className="bg-[#4a3329] p-3 rounded-2xl space-y-2.5">
            {/* Song Title & Artist + Queue Toggle */}
            <div className="flex items-start justify-between gap-2">
              <button
                onClick={handleOpenTrackRepo}
                className="min-w-0 flex-1 text-left cursor-pointer"
                disabled={!currentTrack}
              >
                <div className="font-bold text-xs text-[#f3e9dc] truncate hover:underline">
                  {currentTrack?.title || 'No song selected'}
                </div>
                <div className="text-[10px] text-[#d9b99b]/85 font-mono truncate">
                  {currentTrack?.artistName || 'Upload a song to play'}
                </div>
              </button>
              <button
                onClick={() => setShowQueue(q => !q)}
                className={`p-1 rounded-lg transition-colors shrink-0 ${showQueue ? 'bg-[#f3e9dc] text-[#5c4034]' : 'text-[#f3e9dc]/75 hover:text-white'}`}
                title="Playback Queue"
              >
                <ListMusic className="w-3.5 h-3.5" />
              </button>
            </div>

            {playerError && (
              <div className="text-[10px] text-amber-200 font-mono truncate">{playerError}</div>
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
                className="h-1.5 bg-[#3a271f] rounded-full cursor-pointer overflow-hidden"
                title="Seek"
              >
                <div
                  className="h-full bg-[#f3e9dc] rounded-full transition-[width] duration-75"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[9px] font-mono text-[#f3e9dc]/70">
                <span>{formatSecs(currentTime)}</span>
                <span>{formatSecs(duration)}</span>
              </div>
            </div>

            {/* Playback Controls */}
            <div className="flex items-center justify-between">
              <button
                onClick={toggleShuffle}
                className={`p-1 rounded transition-colors ${shuffle ? 'text-[#f5be57]' : 'text-[#f3e9dc]/55 hover:text-white'}`}
                title={`Shuffle: ${shuffle ? 'On' : 'Off'}`}
              >
                <Shuffle className="w-3 h-3" />
              </button>

              <button
                onClick={prevTrack}
                disabled={!queue.length}
                className="text-[#f3e9dc]/85 hover:text-white disabled:opacity-40"
                title="Previous"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={togglePlay}
                disabled={!currentTrack}
                className="w-8 h-8 rounded-full bg-[#f3e9dc] hover:bg-white flex items-center justify-center text-[#5c4034] disabled:opacity-40 cursor-pointer"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 fill-[#5c4034]" /> : <Play className="w-3.5 h-3.5 fill-[#5c4034] ml-0.5" />}
              </button>

              <button
                onClick={nextTrack}
                disabled={!queue.length}
                className="text-[#f3e9dc]/85 hover:text-white disabled:opacity-40"
                title="Next"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={cycleRepeat}
                className={`p-1 rounded transition-colors ${repeatMode !== 'off' ? 'text-[#f5be57]' : 'text-[#f3e9dc]/55 hover:text-white'}`}
                title={`Repeat: ${repeatMode}`}
              >
                {repeatMode === 'one' ? <Repeat1 className="w-3 h-3" /> : <Repeat className="w-3 h-3" />}
              </button>
            </div>

            {/* Volume + Mute + Speed */}
            <div className="flex items-center gap-2 pt-0.5 border-t border-[#3a271f]">
              <button
                onClick={toggleMute}
                className="text-[#f3e9dc]/80 hover:text-white shrink-0"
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
                className="flex-1 accent-[#f3e9dc] h-1 cursor-pointer min-w-0"
                aria-label="Volume"
              />
              <select
                value={playbackRate}
                onChange={e => setPlaybackRate(Number(e.target.value))}
                className="bg-[#3a271f] text-[#f3e9dc] text-[9px] font-mono rounded px-1 py-0.5 outline-none cursor-pointer"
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
