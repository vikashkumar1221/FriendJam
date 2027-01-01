const express = require('express');
const router = express.Router();
const globalSongsRouter = express.Router();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Asset = require('../models/Asset');
const SongRepository = require('../models/SongRepository');
const AuditLog = require('../models/AuditLog');
const Notification = require('../models/Notification');
const { authenticateToken, optionalAuth, requireRepoRole, getAccessibleRepoIds } = require('../middleware/auth');
const { audioUpload, UPLOADS_DIR } = require('../middleware/upload');
const { isValidAudioMagicBytes } = require('../middleware/security');
const { extractWaveformPeaks, getFileChecksum, estimateDurationSeconds, parseWavFile } = require('../services/audioService');

const ALLOWED_SONG_EXTS = new Set(['.mp3', '.wav', '.m4a', '.ogg', '.flac', '.aac', '.webm', '.aiff', '.aif']);

/**
 * Format an Asset document (recordType: 'song') into a consistent Song DTO
 */
function serializeSong(doc) {
  const obj = doc.toObject ? doc.toObject() : doc;
  const activeTake = (obj.takes || []).find(t => t.takeId === obj.activeTakeId && !t.isDeleted)
    || (obj.takes || []).filter(t => !t.isDeleted).slice(-1)[0]
    || (obj.takes || [])[0];

  const repoInfo = obj.repository && typeof obj.repository === 'object' && obj.repository.name
    ? {
        _id: obj.repository._id,
        name: obj.repository.name,
        slug: obj.repository.slug,
        genre: obj.repository.genre,
        visibility: obj.repository.visibility,
        owner: obj.repository.owner
      }
    : { _id: obj.repository };

  return {
    _id: obj._id,
    id: obj._id,
    repository: repoInfo,
    branch: obj.branch,
    title: obj.trackName,
    artistName: obj.artistName || activeTake?.uploadedBy?.displayName || activeTake?.uploadedBy?.username || 'Unknown Artist',
    genre: obj.genre || repoInfo.genre || '',
    description: obj.description || '',
    recordType: obj.recordType || 'stem',
    activeTakeId: activeTake?.takeId || obj.activeTakeId || '',
    audioUrl: activeTake?.audioUrl || '',
    originalFileName: activeTake?.originalFileName || '',
    fileSize: activeTake?.fileSize || 0,
    mimeType: activeTake?.mimeType || 'audio/mpeg',
    duration: activeTake?.duration || 0,
    sampleRate: activeTake?.sampleRate || 44100,
    waveformData: activeTake?.waveformData || [],
    versionsCount: (obj.takes || []).filter(t => !t.isDeleted).length,
    uploadedBy: activeTake?.uploadedBy || obj.uploadedBy || null,
    takes: (obj.takes || []).filter(t => !t.isDeleted),
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt
  };
}

/**
 * Process an uploaded audio file with magic-byte validation, WAV parsing, peaks & checksum
 */
async function processUploadedAudioFile(file, reqUser, label, notes = '') {
  const filePath = file.path;
  const ext = path.extname(file.originalname).toLowerCase();

  if (!ALLOWED_SONG_EXTS.has(ext) && !file.mimetype.startsWith('audio/')) {
    try { fs.unlinkSync(filePath); } catch {}
    const err = new Error('Unsupported format. Allowed: MP3, WAV, M4A, OGG (plus FLAC/AAC/WebM).');
    err.status = 400;
    throw err;
  }

  if (!isValidAudioMagicBytes(filePath)) {
    try { fs.unlinkSync(filePath); } catch {}
    const err = new Error('Uploaded file failed audio integrity check. Please upload a valid audio file.');
    err.status = 400;
    throw err;
  }

  const wavInfo = parseWavFile(filePath, 0.2);
  const waveformData = extractWaveformPeaks(filePath, 140);
  const checksum = await getFileChecksum(filePath);
  const duration = wavInfo?.duration || estimateDurationSeconds(file.size, file.mimetype, filePath);

  return {
    takeId: `take-${crypto.randomBytes(4).toString('hex')}`,
    audioUrl: `/uploads/audio/${path.basename(filePath)}`,
    originalFileName: file.originalname,
    fileHash: checksum,
    duration,
    sampleRate: wavInfo?.sampleRate || 44100,
    fileSize: file.size,
    mimeType: file.mimetype,
    waveformData,
    uploadedBy: reqUser._id,
    label,
    notes: String(notes || '').trim().slice(0, 500),
    isDeleted: false,
    createdAt: new Date()
  };
}

/* ========================================================================== */
/* GLOBAL PLAYABLE SONGS (powers persistent bottom-left music player queue)   */
/* ========================================================================== */
globalSongsRouter.get('/playable', optionalAuth, async (req, res) => {
  try {
    const publicRepos = await SongRepository.find({ visibility: 'public', isArchived: false }).select('_id');
    const allowedIds = new Set(publicRepos.map(r => r._id.toString()));

    if (req.user) {
      const myIds = await getAccessibleRepoIds(req.user);
      myIds.forEach(id => allowedIds.add(id));
    }

    const includeStems = req.query.includeStems === 'true';
    const filter = {
      repository: { $in: Array.from(allowedIds).map(id => new mongoose.Types.ObjectId(id)) },
      isDeleted: false,
      ...(includeStems ? {} : { recordType: 'song' }),
      'takes.0': { $exists: true }
    };

    if (req.query.repoId && mongoose.Types.ObjectId.isValid(req.query.repoId)) {
      const rid = req.query.repoId;
      if (allowedIds.has(rid)) filter.repository = new mongoose.Types.ObjectId(rid);
    }

    // Return genuine uploaded songs only by default (never disguise dummy/scratch stems as songs!)
    const assets = await Asset.find(filter)
      .populate({ path: 'repository', select: 'name slug genre visibility owner', populate: { path: 'owner', select: 'username displayName' } })
      .populate('takes.uploadedBy', 'username displayName avatar')
      .populate('uploadedBy', 'username displayName avatar')
      .sort({ updatedAt: -1 })
      .limit(80);

    const songs = assets
      .filter(a => a.repository && a.takes && a.takes.length > 0)
      .map(serializeSong)
      .filter(s => Boolean(s.audioUrl));

    // Sort: full songs first, then stems
    songs.sort((a, b) => {
      if (a.recordType === 'song' && b.recordType !== 'song') return -1;
      if (a.recordType !== 'song' && b.recordType === 'song') return 1;
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

    res.json({ songs });
  } catch (err) {
    console.error('Error loading playable songs:', err);
    res.status(500).json({ error: 'Failed to load playable audio library.' });
  }
});

/* ========================================================================== */
/* REPOSITORY FULL-SONG UPLOAD & MANAGEMENT ENDPOINTS                         */
/* ========================================================================== */

// List uploaded songs for a repository & branch
router.get('/:repoId/songs', optionalAuth, requireRepoRole('viewer'), async (req, res) => {
  try {
    const branchName = req.query.branch || req.repository.defaultBranch || 'main';
    const filter = {
      repository: req.repository._id,
      recordType: 'song',
      isDeleted: false
    };
    if (branchName !== 'all') filter.branch = branchName;

    const docs = await Asset.find(filter)
      .populate({ path: 'repository', select: 'name slug genre visibility owner' })
      .populate('takes.uploadedBy', 'username displayName avatar')
      .populate('uploadedBy', 'username displayName avatar')
      .sort({ createdAt: -1 });

    res.json({ songs: docs.map(serializeSong), branch: branchName });
  } catch (err) {
    console.error('Error listing repo songs:', err);
    res.status(500).json({ error: 'Failed to load songs.' });
  }
});

// Upload a new song into a repository + branch
router.post('/:repoId/songs', authenticateToken, requireRepoRole('contributor'), audioUpload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select an audio file (MP3, WAV, M4A, or OGG).' });
    }

    const branchName = (req.body.branch || req.repository.defaultBranch || 'main').trim();
    const fallbackTitle = path.basename(req.file.originalname, path.extname(req.file.originalname)).replace(/[_-]+/g, ' ').trim();
    const title = (req.body.title && req.body.title.trim()) ? req.body.title.trim().slice(0, 120) : fallbackTitle || 'Untitled Song';
    const artistName = (req.body.artistName && req.body.artistName.trim())
      ? req.body.artistName.trim().slice(0, 120)
      : (req.user.displayName || req.user.username);
    const genre = (req.body.genre || req.repository.genre || '').trim().slice(0, 60);
    const description = (req.body.description || '').trim().slice(0, 1000);

    const processedTake = await processUploadedAudioFile(req.file, req.user, `${title} (v1)`, description);
    processedTake.takeNumber = 1;

    const songDoc = new Asset({
      repository: req.repository._id,
      branch: branchName,
      trackName: title,
      category: 'song',
      recordType: 'song',
      artistName,
      genre,
      description,
      uploadedBy: req.user._id,
      activeTakeId: processedTake.takeId,
      takes: [processedTake],
      volume: 100,
      pan: 0
    });

    await songDoc.save();
    await songDoc.populate({ path: 'repository', select: 'name slug genre visibility owner' });
    await songDoc.populate('takes.uploadedBy', 'username displayName avatar');
    await songDoc.populate('uploadedBy', 'username displayName avatar');

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'SONG_UPLOADED',
      details: `Uploaded song "${title}" by ${artistName} on ${branchName} (${processedTake.originalFileName}).`
    }).save();

    if (req.repository.owner.toString() !== req.user._id.toString()) {
      const notif = await new Notification({
        recipient: req.repository.owner,
        sender: req.user._id,
        repository: req.repository._id,
        type: 'take_uploaded',
        title: `New song uploaded: ${title}`,
        message: `@${req.user.username} uploaded "${title}" to ${req.repository.name} (${branchName}).`,
        link: `/${req.repository.slug}`
      }).save();
      if (req.io) req.io.to(`user:${req.repository.owner.toString()}`).emit('notification_new', notif);
    }

    const serialized = serializeSong(songDoc);
    if (req.io) {
      req.io.to(`repo:${req.repository._id}`).emit('repo_updated', { type: 'song_uploaded', branch: branchName, song: serialized });
    }

    res.status(201).json({ message: `Uploaded "${title}" successfully.`, song: serialized });
  } catch (err) {
    if (req.file && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch {}
    }
    console.error('Error uploading song:', err);
    res.status(err.status || 500).json({ error: err.message || 'Failed to upload song.' });
  }
});

// Rename / update song metadata
router.put('/:repoId/songs/:songId', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.songId)) {
      return res.status(400).json({ error: 'Invalid song ID.' });
    }

    const songDoc = await Asset.findOne({
      _id: req.params.songId,
      repository: req.repository._id,
      recordType: 'song',
      isDeleted: false
    });

    if (!songDoc) return res.status(404).json({ error: 'Song not found.' });

    const { title, artistName, genre, description } = req.body;
    if (title !== undefined && String(title).trim()) {
      songDoc.trackName = String(title).trim().slice(0, 120);
    }
    if (artistName !== undefined) songDoc.artistName = String(artistName).trim().slice(0, 120);
    if (genre !== undefined) songDoc.genre = String(genre).trim().slice(0, 60);
    if (description !== undefined) songDoc.description = String(description).trim().slice(0, 1000);

    await songDoc.save();
    await songDoc.populate({ path: 'repository', select: 'name slug genre visibility owner' });
    await songDoc.populate('takes.uploadedBy', 'username displayName avatar');
    await songDoc.populate('uploadedBy', 'username displayName avatar');

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'SONG_UPDATED',
      details: `Updated song metadata for "${songDoc.trackName}".`
    }).save();

    const serialized = serializeSong(songDoc);
    if (req.io) req.io.to(`repo:${req.repository._id}`).emit('repo_updated', { type: 'song_updated', branch: songDoc.branch, song: serialized });

    res.json({ message: 'Song updated.', song: serialized });
  } catch (err) {
    console.error('Error updating song:', err);
    res.status(500).json({ error: 'Failed to update song.' });
  }
});

// Replace a song's audio file (appends new version non-destructively so history is preserved!)
router.post('/:repoId/songs/:songId/replace', authenticateToken, requireRepoRole('contributor'), audioUpload.single('audio'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No replacement audio file uploaded.' });
    if (!mongoose.Types.ObjectId.isValid(req.params.songId)) {
      try { fs.unlinkSync(req.file.path); } catch {}
      return res.status(400).json({ error: 'Invalid song ID.' });
    }

    const songDoc = await Asset.findOne({
      _id: req.params.songId,
      repository: req.repository._id,
      recordType: 'song',
      isDeleted: false
    });

    if (!songDoc) {
      try { fs.unlinkSync(req.file.path); } catch {}
      return res.status(404).json({ error: 'Song not found.' });
    }

    const nextNum = (songDoc.takes?.length || 0) + 1;
    const processedTake = await processUploadedAudioFile(
      req.file,
      req.user,
      `${songDoc.trackName} (v${nextNum})`,
      req.body.notes || 'Replaced audio version'
    );
    processedTake.takeNumber = nextNum;

    songDoc.takes.push(processedTake);
    songDoc.activeTakeId = processedTake.takeId;
    await songDoc.save();
    await songDoc.populate({ path: 'repository', select: 'name slug genre visibility owner' });
    await songDoc.populate('takes.uploadedBy', 'username displayName avatar');
    await songDoc.populate('uploadedBy', 'username displayName avatar');

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'SONG_REPLACED',
      details: `Replaced audio for "${songDoc.trackName}" (v${nextNum}: ${processedTake.originalFileName}).`
    }).save();

    const serialized = serializeSong(songDoc);
    if (req.io) req.io.to(`repo:${req.repository._id}`).emit('repo_updated', { type: 'song_replaced', branch: songDoc.branch, song: serialized });

    res.json({ message: `Replaced audio for "${songDoc.trackName}" (v${nextNum}).`, song: serialized });
  } catch (err) {
    if (req.file && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch {}
    }
    console.error('Error replacing song audio:', err);
    res.status(err.status || 500).json({ error: err.message || 'Failed to replace song audio.' });
  }
});

// Secure download for a song
router.get('/:repoId/songs/:songId/download', optionalAuth, requireRepoRole('viewer'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.songId)) {
      return res.status(400).json({ error: 'Invalid song ID.' });
    }
    const songDoc = await Asset.findOne({
      _id: req.params.songId,
      repository: req.repository._id,
      isDeleted: false
    });
    if (!songDoc) return res.status(404).json({ error: 'Song not found.' });

    const take = songDoc.takes.find(t => t.takeId === songDoc.activeTakeId) || songDoc.takes[songDoc.takes.length - 1];
    if (!take) return res.status(404).json({ error: 'No audio file attached to this song.' });

    const filename = path.basename(take.audioUrl);
    const fullPath = path.join(UPLOADS_DIR, filename);
    if (!fs.existsSync(fullPath)) return res.status(404).json({ error: 'Audio file not found on storage disk.' });

    const ext = path.extname(take.originalFileName || filename) || '.wav';
    const safeDownloadName = `${songDoc.trackName.replace(/[^a-zA-Z0-9 _-]/g, '_')}${ext}`;
    res.download(fullPath, safeDownloadName);
  } catch {
    res.status(500).json({ error: 'Failed to download song.' });
  }
});

// Delete a song (soft-delete to Trash by default; permanent optional for owner/maintainer)
router.delete('/:repoId/songs/:songId', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.songId)) {
      return res.status(400).json({ error: 'Invalid song ID.' });
    }
    const songDoc = await Asset.findOne({
      _id: req.params.songId,
      repository: req.repository._id,
      recordType: 'song',
      isDeleted: false
    });
    if (!songDoc) return res.status(404).json({ error: 'Song not found.' });

    const permanent = req.query.permanent === 'true';
    if (permanent) {
      if (!['owner', 'maintainer'].includes(req.repoRole)) {
        return res.status(403).json({ error: 'Only owners or maintainers can permanently delete uploaded audio.' });
      }
      // Clean up disk files only if no other Asset references them
      for (const take of songDoc.takes || []) {
        const refCount = await Asset.countDocuments({ _id: { $ne: songDoc._id }, 'takes.audioUrl': take.audioUrl });
        if (refCount === 0) {
          const fp = path.join(UPLOADS_DIR, path.basename(take.audioUrl));
          if (fs.existsSync(fp)) {
            try { fs.unlinkSync(fp); } catch {}
          }
        }
      }
      await songDoc.deleteOne();
      return res.json({ message: `Permanently deleted "${songDoc.trackName}".`, songId: req.params.songId });
    }

    songDoc.isDeleted = true;
    songDoc.deletedAt = new Date();
    songDoc.deletedBy = req.user._id;
    await songDoc.save();

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'SONG_SOFT_DELETED',
      details: `Moved song "${songDoc.trackName}" to trash.`
    }).save();

    if (req.io) req.io.to(`repo:${req.repository._id}`).emit('repo_updated', { type: 'song_deleted', branch: songDoc.branch, songId: songDoc._id });

    res.json({ message: `"${songDoc.trackName}" moved to recoverable trash.`, songId: songDoc._id });
  } catch {
    res.status(500).json({ error: 'Failed to delete song.' });
  }
});

/* ========================================================================== */
/* MULTITRACK STEMS & TAKES (existing functionality preserved!)               */
/* ========================================================================== */

// Get all active multitrack stems for a branch
router.get('/:repoId/tracks', optionalAuth, requireRepoRole('viewer'), async (req, res) => {
  try {
    const branchName = req.query.branch || req.repository.defaultBranch || 'main';

    const tracks = await Asset.find({
      repository: req.repository._id,
      branch: branchName,
      isDeleted: false,
      recordType: { $ne: 'song' }
    }).populate('takes.uploadedBy', 'username displayName avatar');

    res.json({ tracks, branch: branchName });
  } catch {
    res.status(500).json({ error: 'Failed to fetch audio tracks.' });
  }
});

// Create a new track
router.post('/:repoId/tracks', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    const { trackName, category, branch } = req.body;
    const branchName = branch || req.repository.defaultBranch || 'main';

    if (!trackName || !trackName.trim()) {
      return res.status(400).json({ error: 'Track name is required.' });
    }

    const existingTrack = await Asset.findOne({
      repository: req.repository._id,
      branch: branchName,
      trackName: trackName.trim(),
      isDeleted: false,
      recordType: { $ne: 'song' }
    });

    if (existingTrack) {
      return res.status(409).json({ error: `A track named "${trackName.trim()}" already exists on branch "${branchName}".` });
    }

    const allowedCategories = ['vocals', 'guitar', 'bass', 'drums', 'keys', 'instruments', 'master', 'other'];
    const cleanCategory = allowedCategories.includes(category) ? category : 'other';

    const newTrack = new Asset({
      repository: req.repository._id,
      branch: branchName,
      trackName: trackName.trim().slice(0, 80),
      category: cleanCategory,
      recordType: 'stem',
      volume: 80,
      pan: 0,
      isMuted: false,
      isSolo: false,
      takes: []
    });

    await newTrack.save();

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'TRACK_CREATED',
      details: `Created new audio track "${newTrack.trackName}" [${newTrack.category}] on ${branchName}.`
    }).save();

    if (req.io) {
      req.io.to(`repo:${req.repository._id}`).emit('repo_updated', { type: 'track_created', branch: branchName });
    }

    res.status(201).json({ track: newTrack });
  } catch (err) {
    console.error('Error creating track:', err);
    res.status(500).json({ error: 'Failed to create audio track.' });
  }
});

// Upload a new take to a track (Preserves previous takes + verifies magic bytes!)
router.post('/:repoId/tracks/:trackId/takes', authenticateToken, requireRepoRole('contributor'), audioUpload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file was uploaded.' });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.trackId)) {
      try { fs.unlinkSync(req.file.path); } catch {}
      return res.status(400).json({ error: 'Invalid track ID.' });
    }

    const track = await Asset.findOne({
      _id: req.params.trackId,
      repository: req.repository._id,
      isDeleted: false
    });

    if (!track) {
      try { fs.unlinkSync(req.file.path); } catch {}
      return res.status(404).json({ error: 'Track not found.' });
    }

    const takeNumber = (track.takes.length || 0) + 1;
    const label = req.body.label && req.body.label.trim()
      ? req.body.label.trim().slice(0, 100)
      : `Take ${takeNumber < 10 ? '0' : ''}${takeNumber}`;

    const newTake = await processUploadedAudioFile(req.file, req.user, label, req.body.notes);
    newTake.takeNumber = takeNumber;

    track.takes.push(newTake);
    track.activeTakeId = newTake.takeId;
    await track.save();

    await track.populate('takes.uploadedBy', 'username displayName avatar');

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'TAKE_UPLOADED',
      details: `Uploaded new take "${newTake.label}" for track "${track.trackName}" on ${track.branch}.`
    }).save();

    if (req.repository.owner.toString() !== req.user._id.toString()) {
      await new Notification({
        recipient: req.repository.owner,
        sender: req.user._id,
        repository: req.repository._id,
        type: 'take_uploaded',
        title: `New take on ${track.trackName}`,
        message: `@${req.user.username} uploaded "${newTake.label}" to ${req.repository.name} (${track.branch}).`,
        link: `/${req.repository.slug}`
      }).save();
    }

    if (req.io) {
      req.io.to(`repo:${req.repository._id}`).emit('repo_updated', { type: 'take_uploaded', branch: track.branch, trackId: track._id });
    }

    res.status(201).json({
      message: `Uploaded ${newTake.label} successfully.`,
      track,
      take: newTake
    });
  } catch (err) {
    if (req.file && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch {}
    }
    console.error('Error uploading take:', err);
    res.status(err.status || 500).json({ error: err.message || 'Failed to process audio take.' });
  }
});

// Switch active take for a track
router.put('/:repoId/tracks/:trackId/active-take', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    const { takeId } = req.body;
    if (!mongoose.Types.ObjectId.isValid(req.params.trackId)) {
      return res.status(400).json({ error: 'Invalid track ID.' });
    }
    const track = await Asset.findOne({
      _id: req.params.trackId,
      repository: req.repository._id,
      isDeleted: false
    });

    if (!track) return res.status(404).json({ error: 'Track not found.' });

    const takeExists = track.takes.find(t => t.takeId === takeId && !t.isDeleted);
    if (!takeExists) return res.status(404).json({ error: 'Take not found on this track.' });

    track.activeTakeId = takeId;
    await track.save();
    await track.populate('takes.uploadedBy', 'username displayName avatar');

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'TAKE_ACTIVATED',
      details: `Switched active take to "${takeExists.label}" on track "${track.trackName}".`
    }).save();

    res.json({ message: 'Active take updated.', track });
  } catch {
    res.status(500).json({ error: 'Failed to switch active take.' });
  }
});

// Update track mix settings (volume, pan, mute, solo)
router.put('/:repoId/tracks/:trackId/mix', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.trackId)) {
      return res.status(400).json({ error: 'Invalid track ID.' });
    }
    const { volume, pan, isMuted, isSolo } = req.body;
    const track = await Asset.findOne({
      _id: req.params.trackId,
      repository: req.repository._id,
      isDeleted: false
    });

    if (!track) return res.status(404).json({ error: 'Track not found.' });

    if (volume !== undefined && Number.isFinite(Number(volume))) {
      track.volume = Math.max(0, Math.min(100, Number(volume)));
    }
    if (pan !== undefined && Number.isFinite(Number(pan))) {
      track.pan = Math.max(-100, Math.min(100, Number(pan)));
    }
    if (isMuted !== undefined) track.isMuted = Boolean(isMuted);
    if (isSolo !== undefined) track.isSolo = Boolean(isSolo);

    await track.save();
    res.json({ track });
  } catch {
    res.status(500).json({ error: 'Failed to update track mix settings.' });
  }
});

// Soft delete track (Moves to trash)
router.delete('/:repoId/tracks/:trackId', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.trackId)) {
      return res.status(400).json({ error: 'Invalid track ID.' });
    }
    const track = await Asset.findOne({
      _id: req.params.trackId,
      repository: req.repository._id,
      isDeleted: false
    });

    if (!track) return res.status(404).json({ error: 'Track not found.' });

    track.isDeleted = true;
    track.deletedAt = new Date();
    track.deletedBy = req.user._id;
    await track.save();

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'TRACK_SOFT_DELETED',
      details: `Moved track "${track.trackName}" to trash.`
    }).save();

    res.json({ message: `Track "${track.trackName}" moved to trash.`, trackId: track._id });
  } catch {
    res.status(500).json({ error: 'Failed to delete track.' });
  }
});

// Secure download / export of audio take
router.get('/:repoId/takes/:takeId/download', optionalAuth, requireRepoRole('viewer'), async (req, res) => {
  try {
    const track = await Asset.findOne({
      repository: req.repository._id,
      'takes.takeId': req.params.takeId
    });

    if (!track) return res.status(404).json({ error: 'Audio take not found.' });

    const take = track.takes.find(t => t.takeId === req.params.takeId);
    if (!take) return res.status(404).json({ error: 'Audio take not found.' });

    const filename = path.basename(take.audioUrl);
    const fullPath = path.join(UPLOADS_DIR, filename);

    if (!fs.existsSync(fullPath)) return res.status(404).json({ error: 'Audio file not found on storage disk.' });

    res.download(fullPath, take.originalFileName || filename);
  } catch {
    res.status(500).json({ error: 'Failed to download audio file.' });
  }
});

module.exports = router;
module.exports.globalSongsRouter = globalSongsRouter;
