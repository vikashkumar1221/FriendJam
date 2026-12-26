const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const PullRequest = require('../models/PullRequest');
const Branch = require('../models/Branch');
const Commit = require('../models/Commit');
const Asset = require('../models/Asset');
const LyricsDocument = require('../models/LyricsDocument');
const AuditLog = require('../models/AuditLog');
const Notification = require('../models/Notification');
const { authenticateToken, optionalAuth, requireRepoRole } = require('../middleware/auth');
const { computeLyricsDiff, detectLyricsConflicts, compareTrackAssets } = require('../services/diffService');
const { buildTrackSnapshots } = require('./commitRoutes');
const { parseSectionsFromText } = require('./lyricsRoutes');

/**
 * Find the best common ancestor commit lyrics between sourceBranch and targetBranch
 * so 3-way conflict detection works accurately instead of comparing target to itself.
 */
async function findAncestorLyrics(repoId, sourceBranch, targetBranch, fallbackText) {
  try {
    const [sBranch, tBranch] = await Promise.all([
      Branch.findOne({ repository: repoId, name: sourceBranch }),
      Branch.findOne({ repository: repoId, name: targetBranch })
    ]);

    if (!sBranch || !tBranch) return fallbackText;

    // Walk ancestors of targetBranch
    const targetAncestors = new Set();
    const tQueue = tBranch.headCommit ? [tBranch.headCommit.toString()] : [];
    while (tQueue.length > 0 && targetAncestors.size < 200) {
      const id = tQueue.shift();
      if (targetAncestors.has(id)) continue;
      targetAncestors.add(id);
      const c = await Commit.findById(id).select('parentCommits');
      if (c && c.parentCommits) {
        c.parentCommits.forEach(p => tQueue.push(p.toString()));
      }
    }

    // BFS from sourceBranch head to find first commit in targetAncestors
    const sVisited = new Set();
    const sQueue = sBranch.headCommit ? [sBranch.headCommit.toString()] : [];
    while (sQueue.length > 0 && sVisited.size < 200) {
      const id = sQueue.shift();
      if (sVisited.has(id)) continue;
      sVisited.add(id);
      if (targetAncestors.has(id)) {
        const ancestor = await Commit.findById(id).select('snapshot.lyrics.content');
        if (ancestor?.snapshot?.lyrics?.content !== undefined) {
          return ancestor.snapshot.lyrics.content;
        }
      }
      const c = await Commit.findById(id).select('parentCommits');
      if (c && c.parentCommits) {
        c.parentCommits.forEach(p => sQueue.push(p.toString()));
      }
    }
  } catch {
    // Fallback cleanly
  }
  return fallbackText;
}

/**
 * Compute live diff & 3-way conflict state for a PR
 */
async function evaluatePullRequestDiff(repoId, sourceBranch, targetBranch) {
  const [sourceLyrics, targetLyrics, sourceTracks, targetTracks] = await Promise.all([
    LyricsDocument.findOne({ repository: repoId, branch: sourceBranch }),
    LyricsDocument.findOne({ repository: repoId, branch: targetBranch }),
    Asset.find({ repository: repoId, branch: sourceBranch, isDeleted: false }),
    Asset.find({ repository: repoId, branch: targetBranch, isDeleted: false })
  ]);

  const sourceText = sourceLyrics ? sourceLyrics.rawText : '';
  const targetText = targetLyrics ? targetLyrics.rawText : '';
  const baseText = await findAncestorLyrics(repoId, sourceBranch, targetBranch, targetText);

  const lyricsDiff = computeLyricsDiff(targetText, sourceText);
  const lyricsChanged = lyricsDiff.some(d => d.type !== 'unchanged');
  const conflictResult = detectLyricsConflicts(baseText, targetText, sourceText);
  const trackComparison = compareTrackAssets(sourceTracks, targetTracks);

  return {
    sourceLyrics,
    targetLyrics,
    sourceTracks,
    targetTracks,
    baseText,
    sourceText,
    targetText,
    lyricsDiff,
    lyricsChanged,
    conflictResult,
    trackComparison
  };
}

// List PRs for repository (supports public read & pagination)
router.get('/:repoId/pulls', optionalAuth, requireRepoRole('viewer'), async (req, res) => {
  try {
    const status = req.query.status || 'open';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

    const filter = { repository: req.repository._id };
    if (status !== 'all') {
      filter.status = status;
    }

    const [prs, total] = await Promise.all([
      PullRequest.find(filter)
        .populate('author', 'username displayName avatar')
        .populate('mergedBy', 'username displayName')
        .populate('reviewers.user', 'username displayName avatar')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      PullRequest.countDocuments(filter)
    ]);

    res.json({ pullRequests: prs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch {
    res.status(500).json({ error: 'Failed to fetch pull requests.' });
  }
});

// Create a new Pull Request
router.post('/:repoId/pulls', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    const { title, description, sourceBranch, targetBranch } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Title is required for the pull request.' });
    }

    if (!sourceBranch || !targetBranch) {
      return res.status(400).json({ error: 'Source and target branches must be specified.' });
    }

    if (sourceBranch === targetBranch) {
      return res.status(400).json({ error: 'Source and target branches cannot be the same.' });
    }

    const [srcExists, tgtExists] = await Promise.all([
      Branch.findOne({ repository: req.repository._id, name: sourceBranch }),
      Branch.findOne({ repository: req.repository._id, name: targetBranch })
    ]);
    if (!srcExists || !tgtExists) {
      return res.status(404).json({ error: 'Source or target branch does not exist.' });
    }

    const existingPR = await PullRequest.findOne({
      repository: req.repository._id,
      sourceBranch,
      targetBranch,
      status: 'open'
    });

    if (existingPR) {
      return res.status(409).json({ error: `An open pull request (#${existingPR.prNumber}) already exists for this branch comparison.` });
    }

    const evalRes = await evaluatePullRequestDiff(req.repository._id, sourceBranch, targetBranch);

    const lastPr = await PullRequest.findOne({ repository: req.repository._id }).sort({ prNumber: -1 }).select('prNumber');
    const prNumber = (lastPr?.prNumber || 0) + 1;

    const pr = new PullRequest({
      repository: req.repository._id,
      prNumber,
      title: title.trim().slice(0, 200),
      description: (description || '').trim().slice(0, 3000),
      sourceBranch,
      targetBranch,
      status: 'open',
      author: req.user._id,
      reviewers: [],
      diffSummary: {
        lyricsChanged: evalRes.lyricsChanged,
        addedTakesCount: evalRes.trackComparison.addedTracks.length + evalRes.trackComparison.modifiedTracks.length,
        hasConflicts: evalRes.conflictResult.hasConflicts,
        conflicts: evalRes.conflictResult.conflicts.map(c => ({
          type: 'lyrics',
          message: `Conflict at line ${c.lineIndex + 1}`,
          details: c
        }))
      }
    });

    await pr.save();
    await pr.populate('author', 'username displayName avatar');

    if (req.repository.owner.toString() !== req.user._id.toString()) {
      const notif = await new Notification({
        recipient: req.repository.owner,
        sender: req.user._id,
        repository: req.repository._id,
        type: evalRes.conflictResult.hasConflicts ? 'conflict_detected' : 'pr_opened',
        title: `New Pull Request #${pr.prNumber}`,
        message: `@${req.user.username} opened PR: "${pr.title}" (${sourceBranch} → ${targetBranch})`,
        link: `/${req.repository.slug}/pulls/${pr.prNumber}`
      }).save();

      if (req.io) {
        req.io.to(`user:${req.repository.owner.toString()}`).emit('notification_new', notif);
      }
    }

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'PR_OPENED',
      details: `Opened PR #${pr.prNumber}: "${pr.title}" (${sourceBranch} → ${targetBranch})`
    }).save();

    if (req.io) {
      req.io.to(`repo:${req.repository._id}`).emit('repo_updated', { type: 'pr_opened', prNumber });
    }

    res.status(201).json({ pullRequest: pr });
  } catch (err) {
    console.error('Error opening PR:', err);
    res.status(500).json({ error: 'Failed to create pull request.' });
  }
});

// Get single PR with live diff, conflict state, and reviews
router.get('/:repoId/pulls/:prNumber', optionalAuth, requireRepoRole('viewer'), async (req, res) => {
  try {
    const pr = await PullRequest.findOne({
      repository: req.repository._id,
      prNumber: Number(req.params.prNumber)
    })
      .populate('author', 'username displayName avatar')
      .populate('mergedBy', 'username displayName')
      .populate('reviewers.user', 'username displayName avatar');

    if (!pr) {
      return res.status(404).json({ error: 'Pull request not found.' });
    }

    const evalRes = await evaluatePullRequestDiff(req.repository._id, pr.sourceBranch, pr.targetBranch);

    // Keep open PR's diffSummary fresh with live branch state
    if (pr.status === 'open') {
      pr.diffSummary = {
        lyricsChanged: evalRes.lyricsChanged,
        addedTakesCount: evalRes.trackComparison.addedTracks.length + evalRes.trackComparison.modifiedTracks.length,
        hasConflicts: evalRes.conflictResult.hasConflicts,
        conflicts: evalRes.conflictResult.conflicts.map(c => ({
          type: 'lyrics',
          message: `Conflict at line ${c.lineIndex + 1}`,
          details: c
        }))
      };
      await pr.save();
    }

    res.json({
      pullRequest: pr,
      lyricsDiff: evalRes.lyricsDiff,
      trackComparison: evalRes.trackComparison,
      baseLyricsText: evalRes.baseText,
      sourceLyricsText: evalRes.sourceText,
      targetLyricsText: evalRes.targetText,
      conflictPreview: evalRes.conflictResult.mergedPreview
    });
  } catch (err) {
    console.error('Error loading PR:', err);
    res.status(500).json({ error: 'Failed to load pull request.' });
  }
});

// Resolve conflicts on an open PR (commits resolved lyrics to sourceBranch)
router.post('/:repoId/pulls/:prNumber/resolve', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    const { resolvedText, commitMessage } = req.body;
    if (typeof resolvedText !== 'string') {
      return res.status(400).json({ error: 'resolvedText is required.' });
    }

    const pr = await PullRequest.findOne({
      repository: req.repository._id,
      prNumber: Number(req.params.prNumber)
    });
    if (!pr) return res.status(404).json({ error: 'Pull request not found.' });
    if (pr.status !== 'open') return res.status(400).json({ error: 'Only open pull requests can resolve conflicts.' });

    const sourceLyrics = await LyricsDocument.findOne({ repository: req.repository._id, branch: pr.sourceBranch });
    const sections = parseSectionsFromText(resolvedText, req.user._id, req.user.displayName || req.user.username);

    if (sourceLyrics) {
      sourceLyrics.rawText = resolvedText;
      sourceLyrics.sections = sections;
      sourceLyrics.version += 1;
      sourceLyrics.draft.rawText = resolvedText;
      sourceLyrics.draft.lastEditedBy = req.user._id;
      sourceLyrics.draft.lastSavedAt = new Date();
      await sourceLyrics.save();
    }

    const [sourceBranchDoc, trackSnapshots] = await Promise.all([
      Branch.findOne({ repository: req.repository._id, name: pr.sourceBranch }),
      buildTrackSnapshots(req.repository._id, pr.sourceBranch)
    ]);

    const commitHash = crypto.randomBytes(4).toString('hex');
    const resolveCommit = new Commit({
      repository: req.repository._id,
      branch: pr.sourceBranch,
      commitHash,
      parentCommits: sourceBranchDoc?.headCommit ? [sourceBranchDoc.headCommit] : [],
      message: commitMessage || `Resolve conflicts for PR #${pr.prNumber} (${pr.sourceBranch} vs ${pr.targetBranch})`,
      author: req.user._id,
      snapshot: {
        lyrics: {
          content: resolvedText,
          sections: sections.map(s => ({ id: s.sectionId, label: s.label, lines: s.lines.map(l => l.text) })),
          version: sourceLyrics?.version || 1
        },
        tracks: trackSnapshots
      },
      changes: { lyricsChanged: true }
    });
    await resolveCommit.save();

    if (sourceBranchDoc) {
      sourceBranchDoc.headCommit = resolveCommit._id;
      await sourceBranchDoc.save();
    }

    pr.diffSummary.hasConflicts = false;
    pr.diffSummary.conflicts = [];
    await pr.save();

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'PR_CONFLICT_RESOLVED',
      details: `Resolved conflicts on PR #${pr.prNumber} via commit [${commitHash}] on ${pr.sourceBranch}.`
    }).save();

    res.json({ message: 'Conflicts resolved successfully. PR is now ready to merge.', pullRequest: pr, commit: resolveCommit });
  } catch (err) {
    console.error('Error resolving PR conflict:', err);
    res.status(500).json({ error: 'Failed to resolve pull request conflicts.' });
  }
});

// Submit review (Approve or Request Changes)
router.post('/:repoId/pulls/:prNumber/review', authenticateToken, requireRepoRole('reviewer'), async (req, res) => {
  try {
    const { status, note } = req.body;

    if (!['approved', 'changes_requested'].includes(status)) {
      return res.status(400).json({ error: 'Review status must be "approved" or "changes_requested".' });
    }

    const pr = await PullRequest.findOne({
      repository: req.repository._id,
      prNumber: Number(req.params.prNumber)
    });

    if (!pr) {
      return res.status(404).json({ error: 'Pull request not found.' });
    }

    if (pr.status !== 'open') {
      return res.status(400).json({ error: 'Cannot review a closed or merged pull request.' });
    }

    const existingIndex = pr.reviewers.findIndex(r => r.user.toString() === req.user._id.toString());
    if (existingIndex >= 0) {
      pr.reviewers[existingIndex].status = status;
      pr.reviewers[existingIndex].note = (note || '').trim().slice(0, 1000);
      pr.reviewers[existingIndex].reviewedAt = new Date();
    } else {
      pr.reviewers.push({
        user: req.user._id,
        status,
        note: (note || '').trim().slice(0, 1000),
        reviewedAt: new Date()
      });
    }

    await pr.save();
    await pr.populate('author', 'username displayName avatar');
    await pr.populate('reviewers.user', 'username displayName avatar');

    if (pr.author._id.toString() !== req.user._id.toString()) {
      const notif = await new Notification({
        recipient: pr.author._id,
        sender: req.user._id,
        repository: req.repository._id,
        type: 'review_submitted',
        title: `Review on PR #${pr.prNumber}: ${status.toUpperCase().replace('_', ' ')}`,
        message: `@${req.user.username} marked your PR as ${status.replace('_', ' ')}.`,
        link: `/${req.repository.slug}/pulls/${pr.prNumber}`
      }).save();

      if (req.io) {
        req.io.to(`user:${pr.author._id.toString()}`).emit('notification_new', notif);
      }
    }

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'PR_REVIEW_SUBMITTED',
      details: `Submitted review "${status}" on PR #${pr.prNumber}.`
    }).save();

    res.json({ message: 'Review successfully recorded.', pullRequest: pr });
  } catch {
    res.status(500).json({ error: 'Failed to record review.' });
  }
});

// Merge Pull Request (FIXED: added requireRepoRole('contributor') middleware!)
router.post('/:repoId/pulls/:prNumber/merge', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    const pr = await PullRequest.findOne({
      repository: req.repository._id,
      prNumber: Number(req.params.prNumber)
    });

    if (!pr) {
      return res.status(404).json({ error: 'Pull request not found.' });
    }

    if (pr.status !== 'open') {
      return res.status(400).json({ error: 'This pull request is already closed or merged.' });
    }

    // Protected branch enforcement: only owner or maintainer can merge into protected branches
    const isProtected = (req.repository.protectedBranches || ['main']).includes(pr.targetBranch);
    if (isProtected) {
      const isOwner = req.repository.owner.toString() === req.user._id.toString();
      const isMaintainer = req.repoRole === 'maintainer';

      if (!isOwner && !isMaintainer) {
        return res.status(403).json({
          error: `Branch "${pr.targetBranch}" is protected. Only maintainers or repository owners can merge into it.`
        });
      }
    }

    // Re-evaluate live diff & conflicts before merging
    const evalRes = await evaluatePullRequestDiff(req.repository._id, pr.sourceBranch, pr.targetBranch);

    if (evalRes.conflictResult.hasConflicts) {
      pr.diffSummary.hasConflicts = true;
      pr.diffSummary.conflicts = evalRes.conflictResult.conflicts.map(c => ({
        type: 'lyrics',
        message: `Conflict at line ${c.lineIndex + 1}`,
        details: c
      }));
      await pr.save();
      return res.status(409).json({
        error: 'Cannot merge with unresolved conflicts. Please resolve conflicting lyrics before merging.',
        conflicts: evalRes.conflictResult.conflicts,
        mergedPreview: evalRes.conflictResult.mergedPreview
      });
    }

    const { sourceLyrics, targetLyrics, sourceTracks, targetTracks } = evalRes;

    // Apply clean 3-way merged lyrics to target
    const mergedText = evalRes.conflictResult.mergedPreview || (sourceLyrics ? sourceLyrics.rawText : '');
    if (targetLyrics) {
      const mergedSections = parseSectionsFromText(mergedText, req.user._id, req.user.displayName || req.user.username);
      targetLyrics.rawText = mergedText;
      targetLyrics.sections = mergedSections;
      targetLyrics.version += 1;
      targetLyrics.draft.rawText = mergedText;
      targetLyrics.draft.lastEditedBy = req.user._id;
      targetLyrics.draft.lastSavedAt = new Date();
      await targetLyrics.save();
    }

    // Apply tracks merge safely (never overwrite existing takes!)
    for (const sTrack of sourceTracks) {
      const existingInTarget = targetTracks.find(t => t.trackName === sTrack.trackName);
      if (existingInTarget) {
        for (const take of sTrack.takes) {
          const alreadyHasTake = existingInTarget.takes.some(
            t => t.takeId === take.takeId || (take.fileHash && t.fileHash === take.fileHash)
          );
          if (!alreadyHasTake) {
            const nextTakeNumber = existingInTarget.takes.length + 1;
            existingInTarget.takes.push({
              takeId: take.takeId,
              takeNumber: nextTakeNumber,
              label: `${take.label} (from ${pr.sourceBranch})`,
              audioUrl: take.audioUrl,
              originalFileName: take.originalFileName,
              fileHash: take.fileHash,
              duration: take.duration,
              sampleRate: take.sampleRate,
              fileSize: take.fileSize,
              mimeType: take.mimeType,
              waveformData: take.waveformData,
              uploadedBy: take.uploadedBy,
              notes: take.notes,
              createdAt: take.createdAt
            });
          }
        }
        if (sTrack.activeTakeId) {
          existingInTarget.activeTakeId = sTrack.activeTakeId;
        }
        await existingInTarget.save();
      } else {
        await new Asset({
          repository: req.repository._id,
          branch: pr.targetBranch,
          trackName: sTrack.trackName,
          category: sTrack.category,
          activeTakeId: sTrack.activeTakeId,
          takes: sTrack.takes,
          volume: sTrack.volume,
          pan: sTrack.pan,
          isMuted: sTrack.isMuted,
          isSolo: sTrack.isSolo
        }).save();
      }
    }

    const [targetBranchDoc, sourceBranchDoc, trackSnapshots] = await Promise.all([
      Branch.findOne({ repository: req.repository._id, name: pr.targetBranch }),
      Branch.findOne({ repository: req.repository._id, name: pr.sourceBranch }),
      buildTrackSnapshots(req.repository._id, pr.targetBranch)
    ]);

    const parentCommits = [];
    if (targetBranchDoc?.headCommit) parentCommits.push(targetBranchDoc.headCommit);
    if (sourceBranchDoc?.headCommit) parentCommits.push(sourceBranchDoc.headCommit);

    const mergeHash = crypto.randomBytes(4).toString('hex');
    const mergeCommit = new Commit({
      repository: req.repository._id,
      branch: pr.targetBranch,
      commitHash: mergeHash,
      parentCommits,
      message: `Merge pull request #${pr.prNumber} from ${pr.sourceBranch} into ${pr.targetBranch}\n\n${pr.title}`,
      author: req.user._id,
      snapshot: {
        lyrics: targetLyrics ? {
          content: targetLyrics.rawText,
          sections: (targetLyrics.sections || []).map(s => ({
            id: s.sectionId,
            label: s.label,
            lines: (s.lines || []).map(l => l.text)
          })),
          version: targetLyrics.version
        } : null,
        tracks: trackSnapshots
      },
      changes: {
        lyricsChanged: Boolean(evalRes.lyricsChanged)
      }
    });

    await mergeCommit.save();

    if (targetBranchDoc) {
      targetBranchDoc.headCommit = mergeCommit._id;
      await targetBranchDoc.save();
    }

    pr.status = 'merged';
    pr.mergeCommit = mergeCommit._id;
    pr.mergedBy = req.user._id;
    pr.mergedAt = new Date();
    pr.diffSummary.hasConflicts = false;
    pr.diffSummary.conflicts = [];
    await pr.save();
    await pr.populate('author', 'username displayName avatar');
    await pr.populate('mergedBy', 'username displayName');
    await pr.populate('reviewers.user', 'username displayName avatar');

    if (pr.author._id.toString() !== req.user._id.toString()) {
      const notif = await new Notification({
        recipient: pr.author._id,
        sender: req.user._id,
        repository: req.repository._id,
        type: 'pr_merged',
        title: `PR #${pr.prNumber} Merged!`,
        message: `Your pull request "${pr.title}" was successfully merged into ${pr.targetBranch}.`,
        link: `/${req.repository.slug}/pulls/${pr.prNumber}`
      }).save();

      if (req.io) {
        req.io.to(`user:${pr.author._id.toString()}`).emit('notification_new', notif);
      }
    }

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'PR_MERGED',
      details: `Merged PR #${pr.prNumber} [${mergeHash}] into ${pr.targetBranch}.`
    }).save();

    if (req.io) {
      req.io.to(`repo:${req.repository._id}`).emit('repo_updated', { type: 'pr_merged', prNumber: pr.prNumber, branch: pr.targetBranch });
    }

    res.json({
      message: `Pull Request #${pr.prNumber} merged successfully.`,
      pullRequest: pr,
      mergeCommit
    });
  } catch (err) {
    console.error('Error merging PR:', err);
    res.status(500).json({ error: 'Failed to merge pull request.' });
  }
});

// Close PR without merging
router.post('/:repoId/pulls/:prNumber/close', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    const pr = await PullRequest.findOne({
      repository: req.repository._id,
      prNumber: Number(req.params.prNumber)
    });

    if (!pr) {
      return res.status(404).json({ error: 'Pull request not found.' });
    }

    if (pr.status !== 'open') {
      return res.status(400).json({ error: 'Cannot close an already finished PR.' });
    }

    pr.status = 'closed';
    pr.closedAt = new Date();
    await pr.save();
    await pr.populate('author', 'username displayName avatar');
    await pr.populate('reviewers.user', 'username displayName avatar');

    if (pr.author._id.toString() !== req.user._id.toString()) {
      await new Notification({
        recipient: pr.author._id,
        sender: req.user._id,
        repository: req.repository._id,
        type: 'pr_closed',
        title: `PR #${pr.prNumber} Closed`,
        message: `@${req.user.username} closed pull request "${pr.title}".`,
        link: `/${req.repository.slug}/pulls/${pr.prNumber}`
      }).save();
    }

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'PR_CLOSED',
      details: `Closed PR #${pr.prNumber} without merging.`
    }).save();

    res.json({ message: 'Pull request closed.', pullRequest: pr });
  } catch {
    res.status(500).json({ error: 'Failed to close pull request.' });
  }
});

module.exports = router;
