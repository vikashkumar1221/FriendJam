import React, { useState, useRef } from 'react';
import { Upload, X, FileAudio, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const ALLOWED_EXTS = ['.mp3', '.wav', '.m4a', '.ogg'];
const MAX_SIZE_BYTES = 150 * 1024 * 1024; // 150 MB

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const UploadSongModal = ({
  repo,
  currentBranch,
  replaceSong = null, // When provided, replaces audio file for existing song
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
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#1e1714] max-w-lg w-full p-6 sm:p-7 rounded-3xl shadow-2xl border border-[#dfd3c3] dark:border-[#3c2d25] space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-[#ece8e1] dark:border-[#3c2d25] pb-3">
          <div>
            <h3 className="font-bold text-sm text-[#5c4034] dark:text-[#f3e9dc]">
              {replaceSong ? `Replace Audio: ${replaceSong.title}` : 'Upload Song'}
            </h3>
            <p className="text-[11px] text-[#816a5d] font-mono mt-0.5">
              {repo.name} • branch: {currentBranch}
            </p>
          </div>
          <button onClick={onClose} disabled={uploading} className="p-1 text-[#816a5d] hover:text-[#5c4034] dark:hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Drag-and-Drop Dropzone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => !uploading && inputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-colors ${
              dragging
                ? 'border-[#5c4034] bg-[#f3e9dc]/70 dark:bg-[#2f231d]'
                : 'border-[#dfd3c3] dark:border-[#3c2d25] bg-[#fbf7f2] dark:bg-[#241b17] hover:border-[#a67c52]'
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
                <FileAudio className="w-7 h-7 text-[#a84c26] shrink-0" />
                <div className="min-w-0">
                  <p className="font-bold text-xs text-[#5c4034] dark:text-[#f3e9dc] truncate">{file.name}</p>
                  <p className="text-[11px] font-mono text-[#816a5d]">{formatBytes(file.size)}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Upload className="w-6 h-6 mx-auto text-[#816a5d]" />
                <p className="font-bold text-[#5c4034] dark:text-[#f3e9dc]">
                  Drag & drop audio file here, or click to browse
                </p>
                <p className="text-[11px] font-mono text-[#816a5d]">
                  MP3, WAV, M4A, OGG • Max 150 MB
                </p>
              </div>
            )}
          </div>

          {!replaceSong && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-[#5c4034] dark:text-[#f3e9dc]">Song Title *</label>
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
                  <label className="block font-bold mb-1 text-[#5c4034] dark:text-[#f3e9dc]">Artist Name</label>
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
                <label className="block font-bold mb-1 text-[#5c4034] dark:text-[#f3e9dc]">Genre</label>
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
            <label className="block font-bold mb-1 text-[#5c4034] dark:text-[#f3e9dc]">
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

          {/* Real Upload Progress Bar */}
          {uploading && (
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[11px] text-[#5c4034] dark:text-[#f3e9dc]">
                <span>{progress < 100 ? 'Uploading audio...' : 'Processing waveform...'}</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 bg-[#f3e9dc] dark:bg-[#2a201b] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#5c4034] dark:bg-[#e5a83b] transition-all duration-150"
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
              className="px-4 py-2 rounded-xl border border-[#dfd3c3] dark:border-[#3c2d25] font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !file}
              className="studio-btn-amber px-5 py-2 font-bold text-xs disabled:opacity-50"
            >
              {uploading ? `Uploading ${progress}%` : replaceSong ? 'Replace Audio' : 'Upload Song'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
