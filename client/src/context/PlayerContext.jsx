import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { api, getAudioStreamUrl } from '../services/api';
import { useAuth } from './AuthContext';

const PlayerContext = createContext(null);

export const PlayerProvider = ({ children }) => {
  const { user } = useAuth();
  const audioRef = useRef(null);

  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [repeatMode, setRepeatMode] = useState('off'); // 'off' | 'all' | 'one'
  const [shuffle, setShuffle] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [playerError, setPlayerError] = useState('');

  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  // Load real playable songs when user signs in
  const refreshLibrary = useCallback(async () => {
    try {
      const res = await api.getPlayableSongs();
      const songs = res.songs || [];
      setQueue(prev => {
        if (prev.length === 0) return songs;
        // Keep current track alive if it still exists
        return prev;
      });
      setCurrentIndex(prev => (prev === -1 && songs.length > 0 ? 0 : prev));
    } catch {
      // ignore if offline
    }
  }, []);

  useEffect(() => {
    if (user) {
      refreshLibrary();
    }
  }, [user, refreshLibrary]);

  // Apply volume, mute, playbackRate to HTML5 Audio element
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : Math.max(0, Math.min(1, volume));
    audio.playbackRate = playbackRate;
  }, [volume, isMuted, playbackRate, currentTrack?._id]);

  // Sync source whenever currentTrack changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack?.audioUrl) return;
    const nextUrl = getAudioStreamUrl(currentTrack.audioUrl);
    if (audio.dataset.trackId !== String(currentTrack._id) || audio.dataset.rawUrl !== currentTrack.audioUrl) {
      setPlayerError('');
      setCurrentTime(0);
      setDuration(currentTrack.duration || 0);
      audio.src = nextUrl;
      audio.dataset.trackId = String(currentTrack._id);
      audio.dataset.rawUrl = currentTrack.audioUrl;
      audio.playbackRate = playbackRate;
      audio.volume = isMuted ? 0 : volume;
      audio.load();
    }
    if (isPlaying) {
      audio.play().catch(() => setIsPlaying(false));
    }
  }, [currentTrack?._id, currentTrack?.audioUrl]);

  const nextTrack = useCallback(() => {
    setQueue(q => {
      if (q.length === 0) return q;
      setCurrentIndex(prev => {
        if (shuffle && q.length > 1) {
          let rand = prev;
          while (rand === prev) rand = Math.floor(Math.random() * q.length);
          return rand;
        }
        if (prev + 1 < q.length) return prev + 1;
        if (repeatMode === 'all') return 0;
        setIsPlaying(false);
        return prev;
      });
      return q;
    });
  }, [shuffle, repeatMode]);

  const prevTrack = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    setQueue(q => {
      if (q.length === 0) return q;
      setCurrentIndex(prev => (prev - 1 + q.length) % q.length);
      return q;
    });
  }, []);

  // Wire HTML5 audio events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onLoadedMetadata = () => {
      if (audio.duration && Number.isFinite(audio.duration)) setDuration(audio.duration);
      setLoadingAudio(false);
    };
    const onWaiting = () => setLoadingAudio(true);
    const onCanPlay = () => setLoadingAudio(false);
    const onError = () => {
      setLoadingAudio(false);
      setIsPlaying(false);
      setPlayerError('Could not load audio file.');
    };
    const onEnded = () => {
      if (repeatMode === 'one') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
      }
      if (currentIndex + 1 < queue.length || repeatMode === 'all' || (shuffle && queue.length > 1)) {
        nextTrack();
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('error', onError);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('ended', onEnded);
    };
  }, [repeatMode, currentIndex, queue.length, shuffle, nextTrack]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      if (!audio.src && currentTrack.audioUrl) {
        audio.src = getAudioStreamUrl(currentTrack.audioUrl);
      }
      audio.play().then(() => setIsPlaying(true)).catch(() => {
        setPlayerError('Playback blocked or unavailable.');
        setIsPlaying(false);
      });
    }
  };

  const playSong = (song, customQueue = null) => {
    if (!song?.audioUrl) return;
    if (Array.isArray(customQueue) && customQueue.length > 0) {
      const idx = customQueue.findIndex(s => s._id === song._id);
      setQueue(customQueue);
      setCurrentIndex(idx >= 0 ? idx : 0);
      setIsPlaying(true);
      if (currentTrack?._id === song._id && audioRef.current) {
        audioRef.current.play().catch(() => {});
      }
      return;
    }

    const existingIdx = queue.findIndex(s => s._id === song._id);
    if (existingIdx >= 0) {
      if (existingIdx === currentIndex) {
        togglePlay();
      } else {
        setQueue(prev => prev.map((s, i) => i === existingIdx ? song : s));
        setCurrentIndex(existingIdx);
        setIsPlaying(true);
      }
    } else {
      setQueue(prev => [...prev, song]);
      setCurrentIndex(queue.length);
      setIsPlaying(true);
    }
  };

  const addToQueue = (song) => {
    if (!song?.audioUrl) return;
    setQueue(prev => {
      if (prev.some(s => s._id === song._id)) return prev;
      return [...prev, song];
    });
    if (currentIndex === -1) setCurrentIndex(0);
  };

  const removeFromQueue = (songId) => {
    setQueue(prev => {
      const idx = prev.findIndex(s => s._id === songId);
      if (idx === -1) return prev;
      const next = prev.filter(s => s._id !== songId);
      if (next.length === 0) {
        setCurrentIndex(-1);
        setIsPlaying(false);
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.src = '';
        }
      } else if (idx < currentIndex) {
        setCurrentIndex(c => Math.max(0, c - 1));
      } else if (idx === currentIndex) {
        setCurrentIndex(c => Math.min(c, next.length - 1));
      }
      return next;
    });
  };

  const updateTrackInQueue = (updatedSong) => {
    setQueue(prev => prev.map(s => s._id === updatedSong._id ? updatedSong : s));
  };

  const seekTo = (seconds) => {
    const audio = audioRef.current;
    if (!audio) return;
    const clamped = Math.max(0, Math.min(duration || 0, seconds));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  };

  const setVolume = (v) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    if (clamped > 0 && isMuted) setIsMuted(false);
  };

  const toggleMute = () => setIsMuted(m => !m);

  const cycleRepeat = () => {
    setRepeatMode(prev => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  const setPlaybackRate = (rate) => {
    setPlaybackRateState(rate);
  };

  const clearQueue = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      delete audioRef.current.dataset.trackId;
      delete audioRef.current.dataset.rawUrl;
    }
    setQueue([]);
    setCurrentIndex(-1);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  };

  return (
    <PlayerContext.Provider value={{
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
      loadingAudio,
      playerError,
      playSong,
      togglePlay,
      nextTrack,
      prevTrack,
      seekTo,
      setVolume,
      toggleMute,
      cycleRepeat,
      toggleShuffle: () => setShuffle(s => !s),
      setPlaybackRate,
      addToQueue,
      removeFromQueue,
      updateTrackInQueue,
      clearQueue,
      refreshLibrary,
      jumpToIndex: (idx) => {
        if (idx >= 0 && idx < queue.length) {
          setCurrentIndex(idx);
          setIsPlaying(true);
        }
      }
    }}>
      {children}
      {/* Single persistent HTML5 Audio element — stays alive across page navigation */}
      <audio ref={audioRef} preload="metadata" className="hidden" />
    </PlayerContext.Provider>
  );
};

export const usePlayer = () => {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
};
