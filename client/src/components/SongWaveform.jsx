import React, { useEffect, useRef, useState } from 'react';
import WaveSurfer from 'wavesurfer.js';
import { getAudioStreamUrl } from '../services/api';
import { useTheme } from '../context/ThemeContext';

/**
 * Interactive WaveSurfer.js waveform synced to the persistent PlayerContext.
 * Falls back cleanly to precomputed server peak bars if WaveSurfer cannot decode the file.
 */
export const SongWaveform = ({
  audioUrl,
  peaks = [],
  duration = 0,
  currentTime = 0,
  isCurrentTrack = false,
  onSeek,
  height = 56
}) => {
  const containerRef = useRef(null);
  const wsRef = useRef(null);
  const { isDark } = useTheme();
  const [ready, setReady] = useState(false);
  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    if (!containerRef.current || !audioUrl) return;
    setReady(false);
    setUseFallback(false);

    let ws = null;
    try {
      ws = WaveSurfer.create({
        container: containerRef.current,
        url: getAudioStreamUrl(audioUrl),
        height,
        waveColor: isDark ? '#5c473b' : '#d5c3b0',
        progressColor: isDark ? '#e5a83b' : '#5c4034',
        cursorColor: isDark ? '#f5be57' : '#a84c26',
        cursorWidth: 2,
        barWidth: 2,
        barGap: 2,
        barRadius: 2,
        normalize: true,
        interact: true,
        peaks: peaks.length > 0 ? [peaks] : undefined,
        duration: duration > 0 ? duration : undefined
      });

      ws.on('ready', () => setReady(true));
      ws.on('interaction', (newTime) => {
        if (typeof onSeek === 'function') onSeek(newTime);
      });
      ws.on('error', () => {
        setUseFallback(true);
      });

      wsRef.current = ws;
    } catch {
      setUseFallback(true);
    }

    return () => {
      if (ws) {
        try { ws.destroy(); } catch {}
      }
      wsRef.current = null;
    };
  }, [audioUrl, isDark, height]);

  // Keep WaveSurfer playhead cursor synced with global persistent player
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !ready) return;
    const total = ws.getDuration() || duration || 1;
    if (isCurrentTrack && total > 0) {
      const ratio = Math.max(0, Math.min(1, currentTime / total));
      ws.seekTo(ratio);
    } else if (!isCurrentTrack) {
      ws.seekTo(0);
    }
  }, [currentTime, isCurrentTrack, ready, duration]);

  if (useFallback) {
    const fallbackPeaks = peaks.length > 0 ? peaks : Array.from({ length: 64 }, (_, i) => Math.sin(i * 0.25) * 0.35 + 0.5);
    const total = duration || 1;
    return (
      <div
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          if (onSeek) onSeek(ratio * total);
        }}
        className="w-full flex items-center gap-[2px] cursor-pointer px-1"
        style={{ height }}
      >
        {fallbackPeaks.map((val, idx) => {
          const played = isCurrentTrack && ((idx / fallbackPeaks.length) * total) <= currentTime;
          return (
            <span
              key={idx}
              className={`flex-1 rounded-full transition-colors ${played ? 'bg-[#5c4034] dark:bg-[#e5a83b]' : 'bg-[#d5c3b0] dark:bg-[#5c473b]'}`}
              style={{ height: `${Math.max(12, Math.min(100, Math.round(val * 95)))}%` }}
            />
          );
        })}
      </div>
    );
  }

  return (
    <div className="relative w-full" style={{ minHeight: height }}>
      <div ref={containerRef} className="w-full cursor-pointer" />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center text-[10px] font-mono text-[#816a5d] pointer-events-none">
          Loading waveform...
        </div>
      )}
    </div>
  );
};
