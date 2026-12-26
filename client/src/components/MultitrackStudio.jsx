import React, { useState, useEffect, useRef } from 'react';
import { api, getAudioStreamUrl } from '../services/api';
import { getSocket } from '../services/socket';
import { useToast } from '../context/ToastContext';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Volume2,
  Plus,
  MessageSquare,
  Download,
  Trash2,
  Headphones,
  Repeat,
  GitCommit,
  Activity,
  Radio,
  ArrowLeftRight
} from 'lucide-react';

/**
 * Encode an AudioBuffer into a standard 16-bit stereo PCM WAV Blob
 */
function encodeAudioBufferToWav(audioBuffer) {
  const numChannels = Math.min(2, audioBuffer.numberOfChannels);
  const sampleRate = audioBuffer.sampleRate;
  const length = audioBuffer.length;
  const dataSize = length * numChannels * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, audioBuffer.getChannelData(c)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export const MultitrackStudio = ({ repo, currentBranch, userRole }) => {
  const { toast } = useToast();
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(16);
  const [masterVolume, setMasterVolume] = useState(90);
  const [comments, setComments] = useState([]);
  const [syncListen, setSyncListen] = useState(false);
  const [mixingExport, setMixingExport] = useState(false);
  const [analyzingTakeId, setAnalyzingTakeId] = useState(null);
  const [analysisMap, setAnalysisMap] = useState({});

  // Modals
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [targetTrack, setTargetTrack] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);
  const [takeLabel, setTakeLabel] = useState('');
  const [takeNote, setTakeNote] = useState('');
  const [uploading, setUploading] = useState(false);

  const [showNewTrackModal, setShowNewTrackModal] = useState(false);
  const [newTrackName, setNewTrackName] = useState('');
  const [newTrackCategory, setNewTrackCategory] = useState('vocals');

  const [showCommentModal, setShowCommentModal] = useState(false);
  const [commentTimestamp, setCommentTimestamp] = useState(0);
  const [commentTrack, setCommentTrack] = useState(null);
  const [commentText, setCommentText] = useState('');

  const [showCommitModal, setShowCommitModal] = useState(false);
  const [commitMessage, setCommitMessage] = useState('');
  const [committing, setCommitting] = useState(false);

  // Audio refs & Web Audio API graph
  const audioRefs = useRef(new Map());
  const audioCtxRef = useRef(null);
  const graphRef = useRef(new Map()); // trackId -> { source, gain, panner }
  const masterGainRef = useRef(null);
  const rafRef = useRef(null);

  const canEdit = ['contributor', 'maintainer', 'owner'].includes(userRole);

  useEffect(() => {
    loadTracks();
    loadComments();
    return () => {
      stopPlayback();
    };
  }, [repo._id, currentBranch]);

  // Real-time collaborative seek & track updates
  useEffect(() => {
    const socket = getSocket();
    socket.emit('join_repo', { repoId: repo._id, branch: currentBranch, tab: 'tracks' });

    const onSyncSeek = (data) => {
      if (syncListen && typeof data.time === 'number') {
        seekTo(data.time, false);
      }
    };
    const onCommentAdded = (comment) => {
      if (comment?.resourceType === 'audio_timestamp') {
        setComments(prev => prev.some(c => c._id === comment._id) ? prev : [...prev, comment]);
      }
    };
    const onRepoUpdated = (data) => {
      if (['take_uploaded', 'track_created', 'pr_merged'].includes(data?.type) && (!data.branch || data.branch === currentBranch)) {
        loadTracks();
      }
    };

    socket.on('audio_sync_seek', onSyncSeek);
    socket.on('comment_added', onCommentAdded);
    socket.on('repo_updated', onRepoUpdated);

    return () => {
      socket.off('audio_sync_seek', onSyncSeek);
      socket.off('comment_added', onCommentAdded);
      socket.off('repo_updated', onRepoUpdated);
    };
  }, [repo._id, currentBranch, syncListen]);

  // Re-apply gains & pans whenever tracks/masterVolume change
  useEffect(() => {
    applyMixToAudioNodes(tracks, masterVolume);
  }, [tracks, masterVolume]);

  useEffect(() => {
    audioRefs.current.forEach(el => {
      if (el) el.playbackRate = playbackRate;
    });
  }, [playbackRate]);

  const ensureAudioGraph = () => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      const masterGain = ctx.createGain();
      masterGain.gain.value = masterVolume / 100;
      masterGain.connect(ctx.destination);
      audioCtxRef.current = ctx;
      masterGainRef.current = masterGain;
    }

    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    tracks.forEach(t => {
      const el = audioRefs.current.get(t._id);
      if (!el || graphRef.current.has(t._id)) return;
      try {
        el.crossOrigin = 'anonymous';
        const source = ctx.createMediaElementSource(el);
        const gain = ctx.createGain();
        const panner = ctx.createStereoPanner();
        source.connect(gain);
        gain.connect(panner);
        panner.connect(masterGainRef.current);
        graphRef.current.set(t._id, { source, gain, panner });
      } catch {
        // Fallback to native HTMLAudio volume if already connected
      }
    });

    return ctx;
  };

  const applyMixToAudioNodes = (trackList, mVol) => {
    const hasSolo = trackList.some(t => t.isSolo);
    if (masterGainRef.current) {
      masterGainRef.current.gain.value = mVol / 100;
    }
    trackList.forEach(t => {
      const active = !t.isMuted && (!hasSolo || t.isSolo);
      const node = graphRef.current.get(t._id);
      const el = audioRefs.current.get(t._id);
      if (node) {
        node.gain.gain.value = active ? (t.volume / 100) : 0;
        node.panner.pan.value = Math.max(-1, Math.min(1, (t.pan || 0) / 50));
      } else if (el) {
        el.volume = active ? (t.volume / 100) * (mVol / 100) : 0;
      }
    });
  };

  const loadTracks = async () => {
    setLoading(true);
    try {
      const data = await api.getTracks(repo._id, currentBranch);
      const fetched = data.tracks || [];
      setTracks(fetched);
      let maxDur = 16;
      fetched.forEach(t => {
        const active = t.takes.find(tk => tk.takeId === t.activeTakeId) || t.takes[0];
        if (active && active.duration > maxDur) maxDur = active.duration;
      });
      setDuration(maxDur);
    } catch (err) {
      toast.error('Failed to load tracks: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadComments = async () => {
    try {
      const data = await api.getComments(repo._id, { resourceType: 'audio_timestamp' });
      setComments(data.comments || []);
    } catch {
      // ignore
    }
  };

  const startClockLoop = () => {
    cancelAnimationFrame(rafRef.current);
    const tick = () => {
      // Sync clock from first playable audio element to eliminate drift
      let refTime = null;
      for (const t of tracks) {
        const el = audioRefs.current.get(t._id);
        if (el && !el.paused && el.readyState >= 1) {
          refTime = el.currentTime;
          break;
        }
      }
      if (refTime !== null) {
        setCurrentTime(refTime);
        if (refTime >= duration - 0.08) {
          if (isLooping) {
            seekTo(0, false);
          } else {
            stopPlayback();
            return;
          }
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const togglePlay = () => {
    if (isPlaying) pausePlayback();
    else startPlayback();
  };

  const startPlayback = () => {
    ensureAudioGraph();
    applyMixToAudioNodes(tracks, masterVolume);
    setIsPlaying(true);

    tracks.forEach(t => {
      const el = audioRefs.current.get(t._id);
      if (el) {
        el.playbackRate = playbackRate;
        el.currentTime = currentTime;
        el.play().catch(() => {});
      }
    });
    startClockLoop();
  };

  const pausePlayback = () => {
    setIsPlaying(false);
    cancelAnimationFrame(rafRef.current);
    audioRefs.current.forEach(el => { if (el) el.pause(); });
  };

  const stopPlayback = () => {
    setIsPlaying(false);
    cancelAnimationFrame(rafRef.current);
    setCurrentTime(0);
    audioRefs.current.forEach(el => {
      if (el) {
        el.pause();
        el.currentTime = 0;
      }
    });
  };

  const seekTo = (seconds, broadcast = true) => {
    const clamped = Math.max(0, Math.min(duration, Number(seconds.toFixed(2))));
    setCurrentTime(clamped);
    audioRefs.current.forEach(el => {
      if (el) el.currentTime = clamped;
    });
    if (broadcast && syncListen) {
      getSocket().emit('audio_sync_seek', { repoId: repo._id, time: clamped });
    }
  };

  const handleToggleMute = async (track) => {
    const updatedMute = !track.isMuted;
    setTracks(prev => prev.map(t => t._id === track._id ? { ...t, isMuted: updatedMute } : t));
    if (canEdit) {
      api.updateTrackMix(repo._id, track._id, { isMuted: updatedMute }).catch(() => {});
    }
  };

  const handleToggleSolo = async (track) => {
    const updatedSolo = !track.isSolo;
    setTracks(prev => prev.map(t => t._id === track._id ? { ...t, isSolo: updatedSolo } : t));
    if (canEdit) {
      api.updateTrackMix(repo._id, track._id, { isSolo: updatedSolo }).catch(() => {});
    }
  };

  const handleVolumeChange = (track, val) => {
    setTracks(prev => prev.map(t => t._id === track._id ? { ...t, volume: val } : t));
    if (canEdit) {
      api.updateTrackMix(repo._id, track._id, { volume: val }).catch(() => {});
    }
  };

  const handlePanChange = (track, val) => {
    setTracks(prev => prev.map(t => t._id === track._id ? { ...t, pan: val } : t));
    if (canEdit) {
      api.updateTrackMix(repo._id, track._id, { pan: val }).catch(() => {});
    }
  };

  const handleSwitchTake = async (track, takeId) => {
    const prevTime = currentTime;
    const wasPlaying = isPlaying;
    try {
      const res = await api.switchActiveTake(repo._id, track._id, takeId);
      setTracks(prev => prev.map(t => t._id === track._id ? res.track : t));
      toast.success(`Switched "${track.trackName}" to selected take.`);
      setTimeout(() => {
        const el = audioRefs.current.get(track._id);
        if (el) {
          el.currentTime = prevTime;
          if (wasPlaying) el.play().catch(() => {});
        }
      }, 150);
    } catch (err) {
      toast.error('Failed to switch take: ' + err.message);
    }
  };

  const handleABCycle = (track) => {
    if (!track.takes || track.takes.length < 2) return;
    const idx = track.takes.findIndex(t => t.takeId === track.activeTakeId);
    const nextTake = track.takes[(idx + 1) % track.takes.length];
    handleSwitchTake(track, nextTake.takeId);
  };

  const handleDeleteTrack = async (track) => {
    if (!confirm(`Move track "${track.trackName}" to trash? You can restore it anytime.`)) return;
    try {
      await api.deleteTrack(repo._id, track._id);
      setTracks(prev => prev.filter(t => t._id !== track._id));
      toast.success(`"${track.trackName}" moved to recoverable trash.`);
    } catch (err) {
      toast.error('Failed to delete track: ' + err.message);
    }
  };

  const handleUploadTake = async (e) => {
    e.preventDefault();
    if (!uploadFile || !targetTrack) return;
    if (uploadFile.size > 150 * 1024 * 1024) {
      return toast.error('File exceeds 150 MB limit.');
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('audio', uploadFile);
      if (takeLabel) formData.append('label', takeLabel);
      if (takeNote) formData.append('notes', takeNote);

      const res = await api.uploadTake(repo._id, targetTrack._id, formData);
      toast.success(res.message || 'Audio take uploaded!');
      setShowUploadModal(false);
      setUploadFile(null);
      setTakeLabel('');
      setTakeNote('');
      await loadTracks();
    } catch (err) {
      toast.error('Upload failed: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleCreateTrack = async (e) => {
    e.preventDefault();
    if (!newTrackName.trim()) return;
    try {
      await api.createTrack(repo._id, newTrackName.trim(), newTrackCategory, currentBranch);
      toast.success(`Track "${newTrackName.trim()}" created.`);
      setShowNewTrackModal(false);
      setNewTrackName('');
      await loadTracks();
    } catch (err) {
      toast.error('Failed to create track: ' + err.message);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    try {
      const res = await api.postComment(repo._id, {
        resourceType: 'audio_timestamp',
        trackId: commentTrack?._id,
        timestampSeconds: commentTimestamp,
        content: commentText.trim()
      });
      setComments(prev => prev.some(c => c._id === res.comment._id) ? prev : [...prev, res.comment]);
      setShowCommentModal(false);
      setCommentText('');
      toast.success(`Timecode comment pinned at ${formatTime(commentTimestamp)}.`);
    } catch (err) {
      toast.error('Failed to post comment: ' + err.message);
    }
  };

  const handleCommitSnapshot = async (e) => {
    e.preventDefault();
    if (!commitMessage.trim()) return;
    setCommitting(true);
    try {
      const res = await api.createCommit(repo._id, currentBranch, commitMessage.trim(), false);
      toast.success(`Committed mix & stem snapshot [${res.commit.commitHash}].`);
      setShowCommitModal(false);
      setCommitMessage('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCommitting(false);
    }
  };

  // Real client-side multitrack mixdown & WAV bounce using OfflineAudioContext
  const handleExportMixdown = async () => {
    const hasSolo = tracks.some(t => t.isSolo);
    const activeTracks = tracks.filter(t => {
      const take = t.takes.find(tk => tk.takeId === t.activeTakeId) || t.takes[0];
      return take && !t.isMuted && (!hasSolo || t.isSolo);
    });

    if (activeTracks.length === 0) {
      return toast.warning('No audible tracks to export. Unmute at least one stem with audio.');
    }

    setMixingExport(true);
    toast.info(`Mixing ${activeTracks.length} stem(s) into stereo WAV...`);
    try {
      const sampleRate = 44100;
      const tempCtx = new (window.AudioContext || window.webkitAudioContext)();
      const decodedEntries = await Promise.all(activeTracks.map(async (t) => {
        const take = t.takes.find(tk => tk.takeId === t.activeTakeId) || t.takes[0];
        const res = await fetch(getAudioStreamUrl(take.audioUrl));
        if (!res.ok) throw new Error(`Failed to fetch stem "${t.trackName}"`);
        const arrBuf = await res.arrayBuffer();
        const audioBuf = await tempCtx.decodeAudioData(arrBuf);
        return { track: t, audioBuf };
      }));

      const maxLen = Math.max(...decodedEntries.map(e => e.audioBuf.length));
      const offline = new OfflineAudioContext(2, maxLen, sampleRate);
      const master = offline.createGain();
      master.gain.value = masterVolume / 100;
      master.connect(offline.destination);

      decodedEntries.forEach(({ track, audioBuf }) => {
        const src = offline.createBufferSource();
        src.buffer = audioBuf;
        const g = offline.createGain();
        g.gain.value = track.volume / 100;
        const p = offline.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, (track.pan || 0) / 50));
        src.connect(g);
        g.connect(p);
        p.connect(master);
        src.start(0);
      });

      const rendered = await offline.startRendering();
      tempCtx.close().catch(() => {});

      const wavBlob = encodeAudioBufferToWav(rendered);
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${repo.slug}-${currentBranch.replace(/\//g, '-')}-mixdown.wav`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast.success('Master stereo WAV mixdown exported!');
    } catch (err) {
      toast.error('Mixdown export failed: ' + err.message);
    } finally {
      setMixingExport(false);
    }
  };

  // Detect BPM & musical key via server DSP
  const handleAnalyzeTake = async (track, take) => {
    setAnalyzingTakeId(take.takeId);
    try {
      const res = await api.analyzeAudio(repo._id, take.takeId);
      if (res.supported) {
        setAnalysisMap(prev => ({ ...prev, [take.takeId]: res }));
        toast.success(`Detected: ${res.bpm ? `${res.bpm} BPM` : '—'} • ${res.keySignature || '—'} (${Math.round((res.keyConfidence || 0) * 100)}% conf)`);
      } else {
        toast.info(res.message || 'BPM/Key DSP requires uncompressed WAV audio.');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAnalyzingTakeId(null);
    }
  };

  const formatTime = (secs) => {
    const safe = Math.max(0, secs || 0);
    const m = Math.floor(safe / 60);
    const s = Math.floor(safe % 60);
    const ms = Math.floor((safe % 1) * 10);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}.${ms}`;
  };

  return (
    <div className="space-y-6">
      {/* Master Transport Bar */}
      <div className="bg-[#1e2023] text-white p-4 sm:p-5 rounded-3xl shadow-player border border-[#2b2e34] sticky top-20 z-30 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Playback Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={togglePlay}
              className="w-10 h-10 rounded-full bg-[#e5a83b] hover:bg-[#f5be57] text-[#1c1e21] flex items-center justify-center font-bold shadow-copper transition-transform hover:scale-105"
              title={isPlaying ? 'Pause' : 'Play all stems in sync'}
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-[#1c1e21]" /> : <Play className="w-4 h-4 fill-[#1c1e21] ml-0.5" />}
            </button>
            <button onClick={stopPlayback} className="w-8 h-8 rounded-full bg-[#2d3036] hover:bg-[#383b42] flex items-center justify-center" title="Stop">
              <Square className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => seekTo(0)} className="w-8 h-8 rounded-full bg-[#2d3036] hover:bg-[#383b42] flex items-center justify-center" title="Rewind">
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setIsLooping(v => !v)}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${isLooping ? 'bg-[#e5a83b] text-[#1c1e21]' : 'bg-[#2d3036] hover:bg-[#383b42] text-white'}`}
              title="Toggle Loop"
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>

            <div className="bg-[#141518] border border-[#2d3036] px-3 py-1.5 rounded-full font-mono text-xs text-[#f5be57] font-bold tracking-wider">
              {formatTime(currentTime)} / {formatTime(duration)}
            </div>

            {/* Playback Speed */}
            <select
              value={playbackRate}
              onChange={e => setPlaybackRate(Number(e.target.value))}
              className="bg-[#141518] border border-[#2d3036] px-2.5 py-1.5 rounded-full font-mono text-[11px] text-white outline-none cursor-pointer"
              title="Playback Speed"
            >
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map(r => (
                <option key={r} value={r}>{r}x</option>
              ))}
            </select>

            <button
              onClick={() => setSyncListen(v => !v)}
              className={`px-2.5 py-1.5 rounded-full text-[10px] font-mono font-bold inline-flex items-center space-x-1 border transition-colors ${
                syncListen ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300' : 'bg-[#141518] border-[#2d3036] text-neutral-400 hover:text-white'
              }`}
              title="Broadcast/follow playhead position across collaborators"
            >
              <Radio className="w-3 h-3" />
              <span>{syncListen ? 'SYNC ON' : 'SYNC'}</span>
            </button>
          </div>

          {/* Master Volume & Actions */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <div className="flex items-center space-x-2 bg-[#141518] px-3 py-1.5 rounded-full border border-[#2d3036]">
              <Volume2 className="w-3.5 h-3.5 text-[#8c9099]" />
              <input
                type="range"
                min="0"
                max="100"
                value={masterVolume}
                onChange={e => setMasterVolume(Number(e.target.value))}
                className="w-16 accent-[#e5a83b] h-1.5 cursor-pointer"
              />
              <span className="w-7 text-right text-[10px]">{masterVolume}%</span>
            </div>

            <button
              onClick={handleExportMixdown}
              disabled={mixingExport || tracks.length === 0}
              className="px-3 py-1.5 rounded-full bg-[#2d3036] hover:bg-[#3e424a] text-white text-[11px] font-bold font-sans inline-flex items-center space-x-1 disabled:opacity-50"
              title="Bounce & download stereo WAV mix of active tracks"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{mixingExport ? 'Mixing...' : 'Export Mix'}</span>
            </button>

            {canEdit && (
              <>
                <button
                  onClick={() => {
                    setCommitMessage(`Snapshot stems on ${currentBranch}`);
                    setShowCommitModal(true);
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#2d3036] hover:bg-[#3e424a] text-[#f5be57] text-[11px] font-bold font-sans inline-flex items-center space-x-1"
                >
                  <GitCommit className="w-3.5 h-3.5" />
                  <span>Commit</span>
                </button>
                <button
                  onClick={() => setShowNewTrackModal(true)}
                  className="bg-[#e5a83b] hover:bg-[#f5be57] text-[#1c1e21] px-3.5 py-1.5 rounded-full text-xs font-bold font-sans flex items-center space-x-1"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  <span>Add Stem</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Master Scrubber Timeline */}
        <div className="pt-1">
          <div
            onClick={e => {
              const rect = e.currentTarget.getBoundingClientRect();
              seekTo(((e.clientX - rect.left) / rect.width) * duration);
            }}
            className="h-5 bg-[#141518] rounded-xl border border-[#2d3036] relative cursor-pointer overflow-hidden"
          >
            <div
              className="h-full bg-[#e5a83b]/30 border-r-2 border-[#e5a83b]"
              style={{ width: `${Math.min(100, (currentTime / duration) * 100)}%` }}
            />
            {comments.map((c, idx) => {
              if (c.timestampSeconds === null || c.timestampSeconds === undefined) return null;
              const pct = Math.min(99, (c.timestampSeconds / duration) * 100);
              return (
                <button
                  key={c._id || idx}
                  type="button"
                  onClick={(e) => { e.stopPropagation(); seekTo(c.timestampSeconds); }}
                  className="absolute top-0 w-2 h-full bg-[#f97316] hover:w-3 z-10 transition-all"
                  style={{ left: `${pct}%` }}
                  title={`@${c.author?.username || 'User'} at ${formatTime(c.timestampSeconds)}: "${c.content}"`}
                />
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] text-neutral-400 font-mono mt-1 px-1">
            <span>00:00.0</span>
            <span>{formatTime(duration * 0.25)}</span>
            <span>{formatTime(duration * 0.5)}</span>
            <span>{formatTime(duration * 0.75)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>
      </div>

      {/* Multitrack Matrix */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-32 rounded-3xl bg-white dark:bg-[#1e1714] border border-[#e8e4dc] dark:border-[#3c2d25] animate-pulse" />
          ))}
        </div>
      ) : tracks.length === 0 ? (
        <div className="bg-white dark:bg-[#1e1714] p-12 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] text-center space-y-3 shadow-soft">
          <Headphones className="w-8 h-8 mx-auto text-[#a84c26]" />
          <h3 className="font-bold text-base text-[#1c1e21] dark:text-[#f3e9dc]">No audio tracks on branch "{currentBranch}" yet.</h3>
          <p className="text-xs text-[#7a7e85] max-w-md mx-auto">Add a track stem and upload WAV, MP3, FLAC, OGG, or M4A takes to begin collaborating.</p>
          {canEdit && (
            <button onClick={() => setShowNewTrackModal(true)} className="studio-btn-amber px-4 py-2 text-xs font-bold inline-flex items-center space-x-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Track</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {tracks.map(track => {
            const activeTake = track.takes.find(t => t.takeId === track.activeTakeId) || track.takes[0];
            const takesCount = track.takes.length;
            const trackComments = comments.filter(c => c.trackId === track._id);
            const peaks = activeTake?.waveformData?.length ? activeTake.waveformData : Array.from({ length: 80 }, (_, i) => Math.sin(i * 0.25) * 0.35 + 0.5);
            const analysis = activeTake ? analysisMap[activeTake.takeId] : null;

            return (
              <div
                key={track._id}
                className={`bg-white dark:bg-[#1e1714] p-5 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] shadow-soft transition-all ${
                  track.isMuted ? 'opacity-55' : track.isSolo ? 'ring-2 ring-[#a84c26]' : ''
                }`}
              >
                {activeTake && (
                  <audio
                    key={activeTake.takeId}
                    ref={el => {
                      if (el) audioRefs.current.set(track._id, el);
                      else {
                        audioRefs.current.delete(track._id);
                        graphRef.current.delete(track._id);
                      }
                    }}
                    src={getAudioStreamUrl(activeTake.audioUrl)}
                    preload="auto"
                    crossOrigin="anonymous"
                    onLoadedMetadata={(e) => {
                      const d = e.currentTarget.duration;
                      if (d && Number.isFinite(d) && d > duration) setDuration(Number(d.toFixed(2)));
                    }}
                  />
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                  {/* Left: Track Info & Mixer Controls */}
                  <div className="lg:col-span-4 space-y-3 border-b lg:border-b-0 lg:border-r border-[#ece8e1] dark:border-[#3c2d25] pb-4 lg:pb-0 lg:pr-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#a84c26] shrink-0" />
                        <span className="font-bold text-base text-[#1c1e21] dark:text-[#f3e9dc] truncate">{track.trackName}</span>
                      </div>
                      <span className="bg-[#f0ede6] dark:bg-[#2c221d] text-[#555962] dark:text-[#d8c7b8] text-[10px] font-mono px-2 py-0.5 rounded-full uppercase shrink-0">
                        {track.category}
                      </span>
                    </div>

                    {/* Take selector + A/B compare + Upload Take */}
                    <div className="flex items-center space-x-1.5 text-xs">
                      <select
                        value={track.activeTakeId || activeTake?.takeId || ''}
                        onChange={e => handleSwitchTake(track, e.target.value)}
                        className="studio-input py-1.5 px-2 text-xs font-mono flex-1 min-w-0"
                        disabled={!takesCount}
                      >
                        {takesCount === 0 ? (
                          <option value="">No takes uploaded yet</option>
                        ) : (
                          track.takes.map(tk => (
                            <option key={tk.takeId} value={tk.takeId}>{tk.label} ({tk.duration}s)</option>
                          ))
                        )}
                      </select>

                      {takesCount >= 2 && (
                        <button
                          onClick={() => handleABCycle(track)}
                          className="p-1.5 rounded-xl bg-[#f5f2ec] dark:bg-[#2a201b] hover:bg-[#e8dcce] text-[#5c4034] dark:text-[#f3e9dc] border border-[#dfd3c3] dark:border-[#3c2d25]"
                          title="A/B compare next take"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {canEdit && (
                        <button
                          onClick={() => {
                            setTargetTrack(track);
                            setTakeLabel(`Take ${takesCount + 1 < 10 ? '0' : ''}${takesCount + 1}`);
                            setShowUploadModal(true);
                          }}
                          className="studio-btn-amber px-2.5 py-1.5 text-xs font-bold flex items-center space-x-1 shrink-0"
                          title="Upload a new take (preserves previous takes)"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Take</span>
                        </button>
                      )}
                    </div>

                    {/* Mute, Solo, Volume, Stereo Pan */}
                    <div className="flex items-center space-x-2 pt-1 text-xs">
                      <button
                        onClick={() => handleToggleMute(track)}
                        className={`w-7 h-7 rounded-full font-bold transition-all text-xs flex items-center justify-center ${
                          track.isMuted ? 'bg-red-600 text-white' : 'bg-[#f0ede6] dark:bg-[#2c221d] text-[#4a4d54] dark:text-[#d8c7b8]'
                        }`}
                        title="Mute track"
                      >
                        M
                      </button>
                      <button
                        onClick={() => handleToggleSolo(track)}
                        className={`w-7 h-7 rounded-full font-bold transition-all text-xs flex items-center justify-center ${
                          track.isSolo ? 'bg-blue-600 text-white' : 'bg-[#f0ede6] dark:bg-[#2c221d] text-[#4a4d54] dark:text-[#d8c7b8]'
                        }`}
                        title="Solo track"
                      >
                        S
                      </button>

                      <div className="flex items-center space-x-1 flex-1">
                        <span className="text-[10px] text-[#8c9099] font-mono">VOL</span>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={track.volume}
                          onChange={e => handleVolumeChange(track, Number(e.target.value))}
                          className="w-full accent-[#a84c26] h-1.5 cursor-pointer"
                        />
                        <span className="text-[10px] w-6 text-right font-mono text-[#555962] dark:text-[#c9b8aa]">{track.volume}</span>
                      </div>

                      <div className="flex items-center space-x-1 w-20">
                        <span className="text-[10px] text-[#8c9099] font-mono">
                          {track.pan === 0 ? 'C' : track.pan < 0 ? `L${Math.abs(track.pan)}` : `R${track.pan}`}
                        </span>
                        <input
                          type="range"
                          min="-50"
                          max="50"
                          value={track.pan}
                          onChange={e => handlePanChange(track, Number(e.target.value))}
                          className="w-full accent-[#a84c26] h-1.5 cursor-pointer"
                          title="Stereo Pan (L/R via Web Audio API)"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Right: Interactive Waveform + Timecode Pins + Actions */}
                  <div className="lg:col-span-8 space-y-2">
                    <div
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                        seekTo(pct * duration);
                      }}
                      className="h-20 bg-[#f8f6f2] dark:bg-[#16110f] rounded-2xl border border-[#e4dfd6] dark:border-[#3c2d25] relative overflow-hidden cursor-pointer group hover:border-[#a84c26]/60 transition-colors"
                      title="Click anywhere to seek playhead"
                    >
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-[#1c1e21] dark:bg-[#f5be57] z-20 pointer-events-none"
                        style={{ left: `${Math.min(100, (currentTime / duration) * 100)}%` }}
                      />

                      <div className="h-full w-full flex items-center justify-between gap-[1px] px-2">
                        {peaks.map((val, idx) => {
                          const heightPct = Math.max(10, Math.min(100, Math.round(val * 96)));
                          const isPlayed = ((idx / peaks.length) * duration) <= currentTime;
                          return (
                            <div
                              key={idx}
                              className={`flex-1 rounded-full transition-colors ${
                                isPlayed ? 'bg-[#a84c26]' : 'bg-[#e5a83b] opacity-65 group-hover:opacity-90'
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          );
                        })}
                      </div>

                      {trackComments.map((c, idx) => {
                        const pct = Math.min(96, ((c.timestampSeconds || 0) / duration) * 100);
                        return (
                          <button
                            key={c._id || idx}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              seekTo(c.timestampSeconds || 0);
                              toast.info(`@${c.author?.username} (${formatTime(c.timestampSeconds)}): "${c.content}"`);
                            }}
                            className="absolute top-2 z-30 bg-[#ea580c] text-white text-[9px] font-mono px-2 py-0.5 rounded-full shadow-sm hover:scale-105 transition-transform"
                            style={{ left: `${pct}%` }}
                            title={`@${c.author?.username}: ${c.content}`}
                          >
                            💬 {formatTime(c.timestampSeconds)}
                          </button>
                        );
                      })}
                    </div>

                    {/* Metadata & Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7a7e85]">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span>ACTIVE: <strong className="text-[#1c1e21] dark:text-[#f3e9dc]">{activeTake?.label || 'No take'}</strong></span>
                        {activeTake && <span>• @{activeTake.uploadedBy?.username || 'musician'}</span>}
                        {analysis && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono text-[10px] font-bold">
                            {analysis.bpm ? `${analysis.bpm} BPM` : ''} {analysis.keySignature ? `• ${analysis.keySignature}` : ''}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center space-x-3">
                        <button
                          onClick={() => {
                            setCommentTrack(track);
                            setCommentTimestamp(Number(currentTime.toFixed(2)));
                            setShowCommentModal(true);
                          }}
                          className="hover:text-[#a84c26] font-semibold inline-flex items-center space-x-1"
                          title="Add comment at current playhead timestamp"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Pin @ {formatTime(currentTime)}</span>
                        </button>

                        {activeTake && (
                          <>
                            <button
                              onClick={() => handleAnalyzeTake(track, activeTake)}
                              disabled={analyzingTakeId === activeTake.takeId}
                              className="hover:text-[#a84c26] font-semibold inline-flex items-center space-x-1"
                              title="Detect BPM & musical key from WAV audio"
                            >
                              <Activity className="w-3.5 h-3.5" />
                              <span>{analyzingTakeId === activeTake.takeId ? '...' : 'BPM/Key'}</span>
                            </button>

                            <a
                              href={getAudioStreamUrl(activeTake.audioUrl)}
                              download={activeTake.originalFileName || `${track.trackName}.wav`}
                              className="hover:text-[#a84c26] font-semibold inline-flex items-center space-x-1"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>WAV</span>
                            </a>
                          </>
                        )}

                        {canEdit && (
                          <button onClick={() => handleDeleteTrack(track)} className="hover:text-red-700 text-[#a0a4ad] p-1" title="Move track to trash">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Take Modal */}
      {showUploadModal && targetTrack && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e1714] max-w-md w-full p-6 sm:p-8 rounded-3xl shadow-player border border-[#e2ded5] dark:border-[#3c2d25] space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#ece8e1] dark:border-[#3c2d25] pb-3">
              <span className="font-bold uppercase tracking-wider text-[#1c1e21] dark:text-[#f3e9dc] font-mono">UPLOAD NEW TAKE</span>
              <button onClick={() => setShowUploadModal(false)} className="text-neutral-500 font-bold p-1">✕</button>
            </div>
            <div className="bg-[#f8f5ee] dark:bg-[#261d19] p-3 rounded-2xl border border-[#ece8e1] dark:border-[#3c2d25] space-y-1">
              <div>TRACK: <strong>{targetTrack.trackName}</strong> [{targetTrack.category}]</div>
              <div className="text-[10px] text-[#7a7e85]">Previous takes are never overwritten. Magic-byte verified (max 150 MB).</div>
            </div>
            <form onSubmit={handleUploadTake} className="space-y-3.5">
              <input type="file" required accept="audio/*" onChange={e => setUploadFile(e.target.files[0])} className="studio-input w-full p-2 text-xs" />
              <input type="text" value={takeLabel} onChange={e => setTakeLabel(e.target.value)} placeholder="Take label (e.g. Take 02 Warm Mic)" className="studio-input w-full" />
              <textarea rows={2} value={takeNote} onChange={e => setTakeNote(e.target.value)} placeholder="Session notes..." className="studio-input w-full" />
              <button type="submit" disabled={uploading || !uploadFile} className="studio-btn-amber w-full py-2.5 font-bold text-sm">
                {uploading ? 'VERIFYING & EXTRACTING WAVEFORM...' : 'UPLOAD TAKE'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* New Track Modal */}
      {showNewTrackModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e1714] max-w-md w-full p-6 sm:p-8 rounded-3xl shadow-player border border-[#e2ded5] dark:border-[#3c2d25] space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#ece8e1] dark:border-[#3c2d25] pb-3">
              <span className="font-bold uppercase tracking-wider text-[#1c1e21] dark:text-[#f3e9dc] font-mono">ADD TRACK STEM</span>
              <button onClick={() => setShowNewTrackModal(false)} className="text-neutral-500 font-bold p-1">✕</button>
            </div>
            <form onSubmit={handleCreateTrack} className="space-y-3.5">
              <input type="text" required value={newTrackName} onChange={e => setNewTrackName(e.target.value)} placeholder="e.g. Lead Synth Solo" className="studio-input w-full" />
              <select value={newTrackCategory} onChange={e => setNewTrackCategory(e.target.value)} className="studio-input w-full">
                <option value="vocals">Vocals</option>
                <option value="guitar">Guitar</option>
                <option value="bass">Bass</option>
                <option value="drums">Drums & Percussion</option>
                <option value="keys">Keys & Synthesizers</option>
                <option value="instruments">Acoustic / Orchestral</option>
                <option value="master">Master Bus</option>
                <option value="other">Other</option>
              </select>
              <button type="submit" className="studio-btn-amber w-full py-2.5 font-bold text-sm">CREATE STEM</button>
            </form>
          </div>
        </div>
      )}

      {/* Timestamp Comment Modal */}
      {showCommentModal && commentTrack && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e1714] max-w-md w-full p-6 rounded-3xl shadow-player border border-[#e2ded5] dark:border-[#3c2d25] space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#ece8e1] dark:border-[#3c2d25] pb-2">
              <span className="font-bold uppercase tracking-wider text-[#1c1e21] dark:text-[#f3e9dc] font-mono">
                TIMECODE PIN @ {formatTime(commentTimestamp)}
              </span>
              <button onClick={() => setShowCommentModal(false)} className="text-neutral-500 font-bold p-1">✕</button>
            </div>
            <div className="text-[#6e5a4a] dark:text-[#c9b8aa]">TRACK: <strong>{commentTrack.trackName}</strong></div>
            <form onSubmit={handleAddComment} className="space-y-3">
              <textarea rows={3} required value={commentText} onChange={e => setCommentText(e.target.value)} placeholder="Mix critique or arrangement note..." className="studio-input w-full" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCommentModal(false)} className="px-4 py-1.5 rounded-full border border-[#e2ded5] dark:border-[#3c2d25]">Cancel</button>
                <button type="submit" className="studio-btn-amber px-4 py-1.5 font-bold">Post Pin</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Commit Stems Snapshot Modal */}
      {showCommitModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e1714] max-w-md w-full p-6 rounded-3xl shadow-player border border-[#e2ded5] dark:border-[#3c2d25] space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#ece8e1] dark:border-[#3c2d25] pb-2">
              <span className="font-bold font-mono uppercase text-[#1c1e21] dark:text-[#f3e9dc]">COMMIT AUDIO & MIX SNAPSHOT</span>
              <button onClick={() => setShowCommitModal(false)} className="text-neutral-500 font-bold p-1">✕</button>
            </div>
            <form onSubmit={handleCommitSnapshot} className="space-y-3">
              <input type="text" required value={commitMessage} onChange={e => setCommitMessage(e.target.value)} className="studio-input w-full" placeholder="Describe your mix or take changes..." />
              <button type="submit" disabled={committing} className="studio-btn-amber w-full py-2.5 font-bold text-sm">
                {committing ? 'COMMITTING...' : 'RECORD COMMIT SNAPSHOT'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
