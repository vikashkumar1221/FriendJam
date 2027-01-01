import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { usePlayer } from '../context/PlayerContext';
import { useToast } from '../context/ToastContext';
import { SongWaveform } from './SongWaveform';
import { UploadSongModal } from './UploadSongModal';
import {
  Play,
  Pause,
  Upload,
  ListPlus,
  Download,
  Pencil,
  RefreshCw,
  Trash2,
  Music,
  X
} from 'lucide-react';

function formatBytes(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(secs = 0) {
  const s = Math.max(0, Math.floor(secs));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

export const RepoSongsPanel = ({ repo, currentBranch, userRole, refreshKey = 0, onOpenUpload }) => {
  const { toast } = useToast();
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    playSong,
    addToQueue,
    seekTo,
    updateTrackInQueue,
    removeFromQueue
  } = usePlayer();

  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingSong, setEditingSong] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', artistName: '', genre: '', description: '' });
  const [replaceTarget, setReplaceTarget] = useState(null);

  const canEdit = ['contributor', 'maintainer', 'owner'].includes(userRole);

  useEffect(() => {
    loadSongs();
  }, [repo._id, currentBranch, refreshKey]);

  const loadSongs = async () => {
    setLoading(true);
    try {
      const res = await api.getRepoSongs(repo._id, currentBranch);
      setSongs(res.songs || []);
    } catch (err) {
      toast.error('Failed to load songs: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenEdit = (song) => {
    setEditingSong(song);
    setEditForm({
      title: song.title || '',
      artistName: song.artistName || '',
      genre: song.genre || '',
      description: song.description || ''
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingSong || !editForm.title.trim()) return;
    try {
      const res = await api.updateSong(repo._id, editingSong._id, editForm);
      setSongs(prev => prev.map(s => s._id === res.song._id ? res.song : s));
      updateTrackInQueue(res.song);
      setEditingSong(null);
      toast.success('Song metadata updated.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (song) => {
    if (!confirm(`Move "${song.title}" to trash? You can restore it anytime from Trash & Audit.`)) return;
    try {
      await api.deleteSong(repo._id, song._id, false);
      setSongs(prev => prev.filter(s => s._id !== song._id));
      removeFromQueue(song._id);
      toast.success(`"${song.title}" moved to trash.`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="studio-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display uppercase text-xl text-white tracking-wide">
            Uploaded Songs ({songs.length})
          </h3>
          <p className="text-[11px] font-mono text-white/45">
            branch: <span className="text-[#e89a48]">{currentBranch}</span> · MP3, WAV, M4A, OGG
          </p>
        </div>

        {canEdit && (
          <button
            onClick={onOpenUpload}
            className="studio-btn-amber px-4 py-2 text-[10px] inline-flex items-center space-x-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Song</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map(i => (
            <div key={i} className="h-28 rounded-2xl bg-white/5 border border-white/10 animate-pulse" />
          ))}
        </div>
      ) : songs.length === 0 ? (
        <div className="studio-card p-12 text-center space-y-3">
          <Music className="w-8 h-8 mx-auto text-white/25" />
          <p className="font-display uppercase text-2xl text-white">No Songs On "{currentBranch}" Yet</p>
          <p className="text-xs text-white/50 max-w-md mx-auto">
            Upload full mixes, demos, or voice memos in MP3, WAV, M4A, or OGG format to play with interactive waveforms.
          </p>
          {canEdit && (
            <button onClick={onOpenUpload} className="studio-btn-amber px-5 py-2.5 text-[11px] inline-flex items-center space-x-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload First Song</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {songs.map(song => {
            const isCurrent = currentTrack?._id === song._id;
            const songPlaying = isCurrent && isPlaying;

            return (
              <div
                key={song._id}
                className={`studio-card p-5 transition-all space-y-3.5 ${
                  isCurrent ? 'border-[#e89a48]/70 studio-card-highlight' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <button
                      onClick={() => playSong(song, songs)}
                      data-cursor={songPlaying ? 'PAUSE' : 'PLAY'}
                      className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                        songPlaying
                          ? 'bg-[#e89a48] text-[#0b0f0d] shadow-[0_0_24px_rgba(224,145,50,0.65)]'
                          : 'bg-[#f4f6f5] text-[#0b0f0d] hover:bg-[#e89a48]'
                      }`}
                      aria-label={songPlaying ? 'Pause' : 'Play'}
                    >
                      {songPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                    </button>
                    <div className="min-w-0">
                      <h4 className="font-display uppercase text-xl sm:text-2xl text-white truncate tracking-wide leading-tight">
                        {song.title}
                      </h4>
                      <div className="text-[11px] font-mono text-white/50 flex flex-wrap items-center gap-x-2">
                        <span className="text-[#e89a48]">{song.artistName}</span>
                        {song.genre && <><span>·</span><span>{song.genre}</span></>}
                        <span>·</span>
                        <span>{formatDuration(isCurrent && duration ? duration : song.duration)}</span>
                        <span>·</span>
                        <span>{formatBytes(song.fileSize)}</span>
                        {song.versionsCount > 1 && <><span>·</span><span>v{song.versionsCount}</span></>}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <button
                      onClick={() => { addToQueue(song); toast.success(`Added "${song.title}" to queue.`); }}
                      className="p-2 rounded-full border border-white/15 hover:border-[#e89a48] text-white/75 hover:text-[#e89a48] cursor-pointer"
                      title="Add to queue"
                    >
                      <ListPlus className="w-3.5 h-3.5" />
                    </button>
                    <a
                      href={api.getSongDownloadUrl(repo._id, song._id)}
                      className="p-2 rounded-full border border-white/15 hover:border-[#e89a48] text-white/75 hover:text-[#e89a48]"
                      title="Download audio"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                    {canEdit && (
                      <>
                        <button
                          onClick={() => handleOpenEdit(song)}
                          className="p-2 rounded-full border border-white/15 hover:border-[#e89a48] text-white/75 hover:text-[#e89a48] cursor-pointer"
                          title="Rename / edit details"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setReplaceTarget(song)}
                          className="p-2 rounded-full border border-white/15 hover:border-[#e89a48] text-white/75 hover:text-[#e89a48] cursor-pointer"
                          title="Replace audio file"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(song)}
                          className="p-2 rounded-full border border-rose-500/30 hover:bg-rose-950/60 text-rose-400 cursor-pointer"
                          title="Delete (move to trash)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {song.description && (
                  <p className="text-xs text-white/60 leading-relaxed">
                    {song.description}
                  </p>
                )}

                {/* Interactive WaveSurfer.js Waveform */}
                <div className="bg-[#0b0f0d] border border-white/10 rounded-2xl p-3">
                  <SongWaveform
                    audioUrl={song.audioUrl}
                    peaks={song.waveformData}
                    duration={song.duration}
                    currentTime={isCurrent ? currentTime : 0}
                    isCurrentTrack={isCurrent}
                    height={56}
                    onSeek={(t) => {
                      if (!isCurrent) playSong(song, songs);
                      setTimeout(() => seekTo(t), isCurrent ? 0 : 120);
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rename / Edit Song Modal */}
      {editingSong && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0f1612]/70 backdrop-blur-xl max-w-md w-full p-6 rounded-3xl shadow-2xl border border-white/15 space-y-4 text-xs text-white animate-editorial-reveal">
            <div className="flex items-start justify-between border-b border-white/10 pb-2.5">
              <div>
                <p className="editorial-eyebrow mb-0.5">Metadata</p>
                <h3 className="font-display uppercase text-2xl text-white">Edit Song Details</h3>
              </div>
              <button onClick={() => setEditingSong(null)} className="text-white/50 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1">Song Title *</label>
                <input type="text" required value={editForm.title} onChange={e => setEditForm({ ...editForm, title: e.target.value })} className="studio-input w-full text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1">Artist Name</label>
                  <input type="text" value={editForm.artistName} onChange={e => setEditForm({ ...editForm, artistName: e.target.value })} className="studio-input w-full text-xs" />
                </div>
                <div>
                  <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1">Genre</label>
                  <input type="text" value={editForm.genre} onChange={e => setEditForm({ ...editForm, genre: e.target.value })} className="studio-input w-full text-xs" />
                </div>
              </div>
              <div>
                <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1">Description</label>
                <textarea rows={2} value={editForm.description} onChange={e => setEditForm({ ...editForm, description: e.target.value })} className="studio-input w-full text-xs" />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setEditingSong(null)} className="studio-btn-copper px-4 py-2 text-[10px] cursor-pointer">Cancel</button>
                <button type="submit" className="studio-btn-amber px-5 py-2 text-[10px] cursor-pointer">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Replace Audio Modal */}
      {replaceTarget && (
        <UploadSongModal
          repo={repo}
          currentBranch={replaceTarget.branch || currentBranch}
          replaceSong={replaceTarget}
          onClose={() => setReplaceTarget(null)}
          onUploaded={(updated) => {
            setSongs(prev => prev.map(s => s._id === updated._id ? updated : s));
            updateTrackInQueue(updated);
          }}
        />
      )}
    </div>
  );
};
