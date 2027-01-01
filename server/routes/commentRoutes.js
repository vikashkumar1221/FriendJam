const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const { authenticateToken, optionalAuth, requireRepoRole } = require('../middleware/auth');

// Get comments for a resource (audio timestamps, lyrics line, pr, or commit)
router.get('/:repoId/comments', optionalAuth, requireRepoRole('viewer'), async (req, res) => {
  try {
    const { resourceType, resourceId, lineId, trackId } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));

    const filter = { repository: req.repository._id };

    if (resourceType) filter.resourceType = resourceType;
    if (resourceId) filter.resourceId = resourceId;
    if (lineId) filter.lineId = lineId;
    if (trackId && mongoose.Types.ObjectId.isValid(trackId)) filter.trackId = trackId;

    const [comments, total] = await Promise.all([
      Comment.find(filter)
        .populate('author', 'username displayName avatar primaryRole')
        .populate('resolvedBy', 'username displayName')
        .sort({ createdAt: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Comment.countDocuments(filter)
    ]);

    res.json({ comments, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch {
    res.status(500).json({ error: 'Failed to fetch comments.' });
  }
});

// Post a comment (requires auth; viewer role on public/member repo can comment)
router.post('/:repoId/comments', authenticateToken, requireRepoRole('viewer'), async (req, res) => {
  try {
    const { resourceType, resourceId, trackId, timestampSeconds, lineId, content, parentId, versionRef } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Comment content cannot be empty.' });
    }

    const allowedTypes = ['audio_timestamp', 'lyrics_line', 'pull_request', 'commit'];
    const cleanType = allowedTypes.includes(resourceType) ? resourceType : 'audio_timestamp';

    const comment = new Comment({
      repository: req.repository._id,
      resourceType: cleanType,
      resourceId: resourceId ? String(resourceId) : '',
      trackId: trackId && mongoose.Types.ObjectId.isValid(trackId) ? trackId : null,
      timestampSeconds: timestampSeconds !== undefined && timestampSeconds !== null ? Math.max(0, Number(timestampSeconds)) : null,
      lineId: lineId || null,
      parentId: parentId && mongoose.Types.ObjectId.isValid(parentId) ? parentId : null,
      versionRef: versionRef ? String(versionRef).slice(0, 60) : '',
      author: req.user._id,
      content: content.trim().slice(0, 1500)
    });

    await comment.save();
    await comment.populate('author', 'username displayName avatar primaryRole');

    // Notify repo owner if someone else commented
    if (req.repository.owner.toString() !== req.user._id.toString()) {
      const notif = await new Notification({
        recipient: req.repository.owner,
        sender: req.user._id,
        repository: req.repository._id,
        type: 'comment_added',
        title: `New comment on ${req.repository.name}`,
        message: `@${req.user.username}: "${comment.content.slice(0, 100)}"`,
        link: `/${req.repository.slug}`
      }).save();

      if (req.io) {
        req.io.to(`user:${req.repository.owner.toString()}`).emit('notification_new', notif);
      }
    }

    if (req.io) {
      req.io.to(`repo:${req.repository._id}`).emit('comment_added', comment);
    }

    res.status(201).json({ comment });
  } catch (err) {
    console.error('Error posting comment:', err);
    res.status(500).json({ error: 'Failed to post comment.' });
  }
});

// Edit own comment
router.put('/:repoId/comments/:commentId', authenticateToken, requireRepoRole('viewer'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.commentId)) {
      return res.status(400).json({ error: 'Invalid comment ID.' });
    }
    const { content } = req.body || {};
    if (!content || !String(content).trim()) {
      return res.status(400).json({ error: 'Comment content cannot be empty.' });
    }
    const comment = await Comment.findOne({ _id: req.params.commentId, repository: req.repository._id });
    if (!comment) return res.status(404).json({ error: 'Comment not found.' });
    if (comment.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You can only edit your own comments.' });
    }
    comment.content = String(content).trim().slice(0, 1500);
    comment.editedAt = new Date();
    await comment.save();
    await comment.populate('author', 'username displayName avatar primaryRole');
    res.json({ comment });
  } catch {
    res.status(500).json({ error: 'Failed to edit comment.' });
  }
});

// Delete own comment or maintainer+
router.delete('/:repoId/comments/:commentId', authenticateToken, requireRepoRole('viewer'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.commentId)) {
      return res.status(400).json({ error: 'Invalid comment ID.' });
    }
    const comment = await Comment.findOne({ _id: req.params.commentId, repository: req.repository._id });
    if (!comment) return res.status(404).json({ error: 'Comment not found.' });

    const isOwner = comment.author.toString() === req.user._id.toString();
    const isMod = ['maintainer', 'owner'].includes(req.repoRole);
    if (!isOwner && !isMod) {
      return res.status(403).json({ error: 'You can only delete your own comments.' });
    }

    await comment.deleteOne();
    res.json({ message: 'Comment deleted.', commentId: req.params.commentId });
  } catch {
    res.status(500).json({ error: 'Failed to delete comment.' });
  }
});

// Toggle resolved status
router.put('/:repoId/comments/:commentId/resolve', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.commentId)) {
      return res.status(400).json({ error: 'Invalid comment ID.' });
    }
    const comment = await Comment.findOne({
      _id: req.params.commentId,
      repository: req.repository._id
    });

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found.' });
    }

    comment.resolved = !comment.resolved;
    comment.resolvedBy = comment.resolved ? req.user._id : null;
    await comment.save();
    await comment.populate('author', 'username displayName avatar primaryRole');
    await comment.populate('resolvedBy', 'username displayName');

    res.json({ comment });
  } catch {
    res.status(500).json({ error: 'Failed to update comment resolution.' });
  }
});

module.exports = router;
