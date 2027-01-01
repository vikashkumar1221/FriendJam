import React, { useState, useRef } from 'react';
import { Upload, X, FileAudio, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const ALLOWED_EXTS = ['.mp3', '.wav', '.m4a', '.ogg'];
const MAX_SIZE_BYTES = 150 * 1024 * 1024;

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const UploadSongModal = ({
  repo,
  currentBranch,
  replaceSong = null,
  onClose,
  onUploaded
}) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const inputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState(replaceSong?.title || '');
  const [artistName, setArtistName] = useState(replaceSong?.artistName || user?.displayName || user?.username || '');
  const [genre, setGenre] = useState(replaceSong?.genre || repo?.genre || '');
  const [description, setDescription] = useState(replaceSong?.description || '');
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const validateAndSelectFile = (selected) => {
    setError('');
    if (!selected) return;
    const ext = `.${(selected.name.split('.').pop() || '').toLowerCase()}`;
    const mimeOk = /^audio\/(mpeg|mp3|wav|x-wav|wave|mp4|m4a|x-m4a|ogg|aac)/i.test(selected.type || '');
    if (!ALLOWED_EXTS.includes(ext) && !mimeOk) {
      setError(`Unsupported format (${ext || selected.type}). Allowed: MP3, WAV, M4A, OGG.`);
      return;
    }
    if (selected.size > MAX_SIZE_BYTES) {
      setError(`File is too large (${formatBytes(selected.size)}). Maximum allowed size is 150 MB.`);
      return;
    }
    if (selected.size < 100) {
      setError('Selected file appears empty or corrupted.');
      return;
    }
    setFile(selected);
    if (!replaceSong && !title.trim()) {
      const autoTitle = selected.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setTitle(autoTitle);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    const dropped = e.dataTransfer?.files?.[0];
    validateAndSelectFile(dropped);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please select an audio file to upload.');
      return;
    }
    setError('');
    setUploading(true);
    setProgress(0);

    try {
      const formData = new FormData();
      formData.append('audio', file);

      let res;
      if (replaceSong) {
        formData.append('notes', description.trim() || `Replaced with ${file.name}`);
        res = await api.replaceSongAudio(repo._id, replaceSong._id, formData, setProgress);
        toast.success(res.message || 'Song audio replaced!');
      } else {
        formData.append('title', title.trim());
        formData.append('artistName', artistName.trim());
        formData.append('genre', genre.trim());
        formData.append('description', description.trim());
        formData.append('branch', currentBranch || repo.defaultBranch || 'main');
        res = await api.uploadSong(repo._id, formData, setProgress);
        toast.success(res.message || 'Song uploaded!');
      }

      if (onUploaded) onUploaded(res.song);
      onClose();
    } catch (err) {
      setError(err.message || 'Upload failed.');
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#0f1612]/70 backdrop-blur-xl max-w-lg w-full p-6 sm:p-7 rounded-3xl shadow-2xl border border-white/15 space-y-5 text-xs text-white animate-editorial-reveal">
        <div className="flex items-start justify-between border-b border-white/10 pb-3">
          <div>
            <p className="editorial-eyebrow mb-0.5">{repo.name} · {currentBranch}</p>
            <h3 className="font-display uppercase text-2xl sm:text-3xl text-white leading-none">
              {replaceSong ? `Replace Audio: ${replaceSong.title}` : 'Upload Song'}
            </h3>
          </div>
          <button onClick={onClose} disabled={uploading} className="p-1 text-white/50 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-[#1a2820]/75 border border-[#e89a48]/40 text-[#f6d8ad] rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#e89a48]" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => !uploading && inputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-colors ${
              dragging
                ? 'border-[#e89a48] bg-[#1a2820]/75/60'
                : 'border-white/15 bg-[#0b0f0d] hover:border-[#e89a48]/60'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".mp3,.wav,.m4a,.ogg,audio/mpeg,audio/wav,audio/mp4,audio/ogg,audio/*"
              className="hidden"
              onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
            />
            {file ? (
              <div className="flex items-center justify-center gap-3 text-left">
                <FileAudio className="w-7 h-7 text-[#e89a48] shrink-0" />
                <div className="min-w-0">
                  <p className="font-bold text-xs text-white truncate">{file.name}</p>
                  <p className="text-[11px] font-mono text-white/50">{formatBytes(file.size)}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Upload className="w-6 h-6 mx-auto text-[#e89a48]" />
                <p className="font-bold text-white">
                  Drag &amp; drop audio file here, or click to browse
                </p>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-white/45">
                  MP3, WAV, M4A, OGG · Max 150 MB
                </p>
              </div>
            )}
          </div>

          {!replaceSong && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1">Song Title *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. Midnight Acoustic Demo"
                    className="studio-input w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1">Artist Name</label>
                  <input
                    type="text"
                    value={artistName}
                    onChange={e => setArtistName(e.target.value)}
                    placeholder="e.g. Vikash Sharma"
                    className="studio-input w-full text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1">Genre</label>
                <input
                  type="text"
                  value={genre}
                  onChange={e => setGenre(e.target.value)}
                  placeholder="e.g. Indie Folk, Lo-Fi, Pop"
                  className="studio-input w-full text-xs"
                />
              </div>
            </>
          )}

          <div>
            <label className="block font-mono uppercase tracking-[0.14em] text-[10px] text-white/55 mb-1">
              {replaceSong ? 'Version Note' : 'Description'}
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder={replaceSong ? 'Describe what changed in this new audio version...' : 'Notes about this mix, take, or arrangement...'}
              className="studio-input w-full text-xs"
            />
          </div>

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-[#e89a48]">
                <span>{progress < 100 ? 'Uploading audio...' : 'Processing waveform...'}</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#e89a48] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="studio-btn-copper px-4 py-2 text-[10px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !file}
              className="studio-btn-amber px-5 py-2 text-[10px] disabled:opacity-40 cursor-pointer"
            >
              {uploading ? `Uploading ${progress}%` : replaceSong ? 'Replace Audio' : 'Upload Song'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
