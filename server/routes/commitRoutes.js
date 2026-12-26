const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Commit = require('../models/Commit');
const Branch = require('../models/Branch');
const Asset = require('../models/Asset');
const LyricsDocument = require('../models/LyricsDocument');
const AuditLog = require('../models/AuditLog');
const { authenticateToken, optionalAuth, requireRepoRole } = require('../middleware/auth');
const { computeLyricsDiff, compareTrackAssets } = require('../services/diffService');

/**
 * Helper: build a full track snapshot array from active Asset documents on a branch
 */
async function buildTrackSnapshots(repoId, branchName) {
  const currentTracks = await Asset.find({ repository: repoId, branch: branchName, isDeleted: false });
  return currentTracks.map(t => {
    const activeTake = t.takes.find(tk => tk.takeId === t.activeTakeId) || t.takes[0];
    return {
      assetId: t._id,
      trackName: t.trackName,
      category: t.category,
      takeId: t.activeTakeId || (activeTake ? activeTake.takeId : ''),
      takeNumber: activeTake ? activeTake.takeNumber : 1,
      label: activeTake ? activeTake.label : '',
      audioUrl: activeTake ? activeTake.audioUrl : '',
      originalFileName: activeTake ? activeTake.originalFileName : '',
      duration: activeTake ? activeTake.duration : 0,
      volume: t.volume,
      pan: t.pan,
      isMuted: t.isMuted,
      isSolo: t.isSolo
    };
  });
}

/**
 * Helper: restore Asset active takes/mix settings from a commit snapshot without deleting existing takes
 */
async function restoreTracksFromSnapshot(repoId, branchName, snapshotTracks = []) {
  if (!Array.isArray(snapshotTracks) || snapshotTracks.length === 0) return 0;
  let restored = 0;
  for (const snap of snapshotTracks) {
    const asset = await Asset.findOne({
      repository: repoId,
      branch: branchName,
      trackName: snap.trackName
    });
    if (asset) {
      asset.isDeleted = false;
      asset.deletedAt = null;
      asset.deletedBy = null;
      if (snap.takeId && asset.takes.some(tk => tk.takeId === snap.takeId)) {
        asset.activeTakeId = snap.takeId;
      }
      if (typeof snap.volume === 'number') asset.volume = snap.volume;
      if (typeof snap.pan === 'number') asset.pan = snap.pan;
      if (typeof snap.isMuted === 'boolean') asset.isMuted = snap.isMuted;
      if (typeof snap.isSolo === 'boolean') asset.isSolo = snap.isSolo;
      await asset.save();
      restored += 1;
    }
  }
  return restored;
}

// Get full commit graph across ALL branches for interactive visualization
router.get('/:repoId/commits/graph', optionalAuth, requireRepoRole('viewer'), async (req, res) => {
  try {
    const limit = Math.min(200, Math.max(10, Number(req.query.limit) || 100));
    const [commits, branches] = await Promise.all([
      Commit.find({ repository: req.repository._id })
        .populate('author', 'username displayName primaryRole avatar')
        .populate('parentCommits', 'commitHash branch message')
        .sort({ createdAt: -1 })
        .limit(limit),
      Branch.find({ repository: req.repository._id })
        .populate('headCommit', 'commitHash')
        .sort({ name: 1 })
    ]);

    res.json({
      commits,
      branches: branches.map(b => ({
        name: b.name,
        createdFromBranch: b.createdFromBranch,
        isProtected: b.isProtected,
        headCommitHash: b.headCommit?.commitHash || null
      })),
      defaultBranch: req.repository.defaultBranch || 'main'
    });
  } catch (err) {
    console.error('Error building commit graph:', err);
    res.status(500).json({ error: 'Failed to load commit graph.' });
  }
});

// Compare any two commits by hash
router.get('/:repoId/commits/compare', optionalAuth, requireRepoRole('viewer'), async (req, res) => {
  try {
    const { base, head } = req.query;
    if (!base || !head) {
      return res.status(400).json({ error: 'Both "base" and "head" commit hashes are required.' });
    }

    const [baseCommit, headCommit] = await Promise.all([
      Commit.findOne({ repository: req.repository._id, commitHash: base }).populate('author', 'username displayName'),
      Commit.findOne({ repository: req.repository._id, commitHash: head }).populate('author', 'username displayName')
    ]);

    if (!baseCommit || !headCommit) {
      return res.status(404).json({ error: 'One or both commits were not found.' });
    }

    const baseLyricsText = baseCommit.snapshot?.lyrics?.content || '';
    const headLyricsText = headCommit.snapshot?.lyrics?.content || '';
    const lyricsDiff = computeLyricsDiff(baseLyricsText, headLyricsText);
    const trackComparison = compareTrackAssets(
      headCommit.snapshot?.tracks || [],
      baseCommit.snapshot?.tracks || []
    );

    res.json({
      baseCommit,
      headCommit,
      baseLyricsText,
      headLyricsText,
      lyricsDiff,
      trackComparison
    });
  } catch (err) {
    console.error('Error comparing commits:', err);
    res.status(500).json({ error: 'Failed to compare commits.' });
  }
});

// List commits for a branch with pagination
router.get('/:repoId/commits', optionalAuth, requireRepoRole('viewer'), async (req, res) => {
  try {
    const branchName = req.query.branch || req.repository.defaultBranch || 'main';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

    const filter = { repository: req.repository._id };
    if (branchName !== 'all') filter.branch = branchName;

    const [commits, total] = await Promise.all([
      Commit.find(filter)
        .populate('author', 'username displayName primaryRole avatar')
        .populate('parentCommits', 'commitHash branch')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Commit.countDocuments(filter)
    ]);

    res.json({ commits, branch: branchName, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch {
    res.status(500).json({ error: 'Failed to fetch commits.' });
  }
});

// Get single commit details with diff against its parent
router.get('/:repoId/commits/:commitHash', optionalAuth, requireRepoRole('viewer'), async (req, res) => {
  try {
    const commit = await Commit.findOne({
      repository: req.repository._id,
      commitHash: req.params.commitHash
    }).populate('author', 'username displayName primaryRole avatar');

    if (!commit) {
      return res.status(404).json({ error: 'Commit not found.' });
    }

    let parentCommit = null;
    let lyricsDiff = [];
    let trackComparison = null;

    if (commit.parentCommits && commit.parentCommits.length > 0) {
      parentCommit = await Commit.findById(commit.parentCommits[0]);
      if (parentCommit) {
        lyricsDiff = computeLyricsDiff(
          parentCommit.snapshot?.lyrics?.content || '',
          commit.snapshot?.lyrics?.content || ''
        );
        trackComparison = compareTrackAssets(
          commit.snapshot?.tracks || [],
          parentCommit.snapshot?.tracks || []
        );
      }
    } else if (commit.snapshot?.lyrics?.content) {
      lyricsDiff = computeLyricsDiff('', commit.snapshot.lyrics.content);
    }

    res.json({
      commit,
      parentCommit,
      lyricsDiff,
      trackComparison
    });
  } catch {
    res.status(500).json({ error: 'Failed to fetch commit details.' });
  }
});

// Create a new commit capturing full lyrics & audio snapshot
router.post('/:repoId/commits', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    const { branch, message, lyricsChanged, addedTakes } = req.body;
    const branchName = branch || req.repository.defaultBranch || 'main';

    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Commit message is required.' });
    }

    const branchDoc = await Branch.findOne({ repository: req.repository._id, name: branchName });
    if (!branchDoc) {
      return res.status(404).json({ error: `Branch "${branchName}" not found.` });
    }

    const [currentLyrics, trackSnapshots] = await Promise.all([
      LyricsDocument.findOne({ repository: req.repository._id, branch: branchName }),
      buildTrackSnapshots(req.repository._id, branchName)
    ]);

    const commitHash = crypto.randomBytes(4).toString('hex');
    const commit = new Commit({
      repository: req.repository._id,
      branch: branchName,
      commitHash,
      parentCommits: branchDoc.headCommit ? [branchDoc.headCommit] : [],
      message: message.trim(),
      author: req.user._id,
      snapshot: {
        lyrics: currentLyrics ? {
          content: currentLyrics.rawText,
          sections: (currentLyrics.sections || []).map(s => ({
            id: s.sectionId,
            label: s.label,
            lines: (s.lines || []).map(l => l.text)
          })),
          version: currentLyrics.version
        } : null,
        tracks: trackSnapshots
      },
      changes: {
        lyricsChanged: Boolean(lyricsChanged),
        addedTakes: Array.isArray(addedTakes) ? addedTakes : []
      }
    });

    await commit.save();
    await commit.populate('author', 'username displayName primaryRole avatar');

    branchDoc.headCommit = commit._id;
    await branchDoc.save();

    if (currentLyrics) {
      currentLyrics.publishedCommitId = commit._id;
      await currentLyrics.save();
    }

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'COMMIT_CREATED',
      details: `Created commit [${commitHash}] on ${branchName}: "${commit.message}"`
    }).save();

    if (req.io) {
      req.io.to(`repo:${req.repository._id}`).emit('repo_updated', { type: 'commit_created', branch: branchName, commitHash });
    }

    res.status(201).json({ commit });
  } catch (err) {
    console.error('Error creating commit:', err);
    res.status(500).json({ error: 'Failed to record commit.' });
  }
});

// Revert a commit (creates a new commit restoring the parent's lyrics AND audio snapshot)
router.post('/:repoId/commits/:commitHash/revert', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    const targetCommit = await Commit.findOne({
      repository: req.repository._id,
      commitHash: req.params.commitHash
    });

    if (!targetCommit) {
      return res.status(404).json({ error: 'Commit to revert was not found.' });
    }

    if (!targetCommit.parentCommits || targetCommit.parentCommits.length === 0) {
      return res.status(400).json({ error: 'Cannot revert the initial repository commit.' });
    }

    const parentCommit = await Commit.findById(targetCommit.parentCommits[0]);
    if (!parentCommit) {
      return res.status(404).json({ error: 'Parent commit of the target commit could not be loaded.' });
    }

    const branchName = targetCommit.branch;
    const branchDoc = await Branch.findOne({ repository: req.repository._id, name: branchName });
    if (!branchDoc) {
      return res.status(404).json({ error: `Branch "${branchName}" no longer exists.` });
    }

    // Restore lyrics state to parent commit
    if (parentCommit.snapshot?.lyrics) {
      const lyricsDoc = await LyricsDocument.findOne({ repository: req.repository._id, branch: branchName });
      if (lyricsDoc) {
        lyricsDoc.rawText = parentCommit.snapshot.lyrics.content || '';
        lyricsDoc.version += 1;
        lyricsDoc.draft.rawText = parentCommit.snapshot.lyrics.content || '';
        lyricsDoc.draft.lastEditedBy = req.user._id;
        lyricsDoc.draft.lastSavedAt = new Date();
        await lyricsDoc.save();
      }
    }

    // Restore audio tracks active takes & mix state safely
    const tracksRestored = await restoreTracksFromSnapshot(
      req.repository._id,
      branchName,
      parentCommit.snapshot?.tracks || []
    );

    const revertHash = crypto.randomBytes(4).toString('hex');
    const revertCommit = new Commit({
      repository: req.repository._id,
      branch: branchName,
      commitHash: revertHash,
      parentCommits: branchDoc.headCommit ? [branchDoc.headCommit] : [],
      message: `Revert "[${targetCommit.commitHash}] ${targetCommit.message}"`,
      author: req.user._id,
      snapshot: parentCommit.snapshot,
      changes: {
        lyricsChanged: Boolean(targetCommit.changes?.lyricsChanged),
        revertedFromCommit: targetCommit.commitHash
      }
    });

    await revertCommit.save();

    branchDoc.headCommit = revertCommit._id;
    await branchDoc.save();

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'COMMIT_REVERTED',
      details: `Reverted commit [${targetCommit.commitHash}] via new commit [${revertHash}] (${tracksRestored} stems synced).`
    }).save();

    if (req.io) {
      req.io.to(`repo:${req.repository._id}`).emit('repo_updated', { type: 'commit_reverted', branch: branchName, commitHash: revertHash });
    }

    res.json({
      message: `Successfully reverted commit ${targetCommit.commitHash} via [${revertHash}].`,
      commit: revertCommit,
      tracksRestored
    });
  } catch (err) {
    console.error('Error reverting commit:', err);
    res.status(500).json({ error: 'Failed to revert commit.' });
  }
});

// Restore previous version (creates new commit pointing to historic lyrics AND audio snapshot)
router.post('/:repoId/commits/:commitHash/restore', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    const historicalCommit = await Commit.findOne({
      repository: req.repository._id,
      commitHash: req.params.commitHash
    });

    if (!historicalCommit) {
      return res.status(404).json({ error: 'Historical commit not found.' });
    }

    const branchName = req.body.branch || historicalCommit.branch;
    const branchDoc = await Branch.findOne({ repository: req.repository._id, name: branchName });

    if (!branchDoc) {
      return res.status(404).json({ error: `Target branch "${branchName}" not found.` });
    }

    if (historicalCommit.snapshot?.lyrics) {
      const lyricsDoc = await LyricsDocument.findOne({ repository: req.repository._id, branch: branchName });
      if (lyricsDoc) {
        lyricsDoc.rawText = historicalCommit.snapshot.lyrics.content || '';
        lyricsDoc.version += 1;
        lyricsDoc.draft.rawText = historicalCommit.snapshot.lyrics.content || '';
        lyricsDoc.draft.lastEditedBy = req.user._id;
        lyricsDoc.draft.lastSavedAt = new Date();
        await lyricsDoc.save();
      }
    }

    const tracksRestored = await restoreTracksFromSnapshot(
      req.repository._id,
      branchName,
      historicalCommit.snapshot?.tracks || []
    );

    const restoreHash = crypto.randomBytes(4).toString('hex');
    const restoreCommit = new Commit({
      repository: req.repository._id,
      branch: branchName,
      commitHash: restoreHash,
      parentCommits: branchDoc.headCommit ? [branchDoc.headCommit] : [],
      message: `Restore state to commit [${historicalCommit.commitHash}]: ${historicalCommit.message}`,
      author: req.user._id,
      snapshot: historicalCommit.snapshot,
      changes: {
        lyricsChanged: Boolean(historicalCommit.snapshot?.lyrics),
        restoredFromCommit: historicalCommit.commitHash
      }
    });

    await restoreCommit.save();

    branchDoc.headCommit = restoreCommit._id;
    await branchDoc.save();

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'VERSION_RESTORED',
      details: `Restored repository state from commit [${historicalCommit.commitHash}] on ${branchName} (${tracksRestored} stems synced).`
    }).save();

    if (req.io) {
      req.io.to(`repo:${req.repository._id}`).emit('repo_updated', { type: 'version_restored', branch: branchName, commitHash: restoreHash });
    }

    res.json({
      message: `Successfully restored state from commit ${historicalCommit.commitHash} via [${restoreHash}].`,
      commit: restoreCommit,
      tracksRestored
    });
  } catch (err) {
    console.error('Error restoring commit:', err);
    res.status(500).json({ error: 'Failed to restore historical commit.' });
  }
});

module.exports = router;
module.exports.buildTrackSnapshots = buildTrackSnapshots;
