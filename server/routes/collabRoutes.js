const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const mongoose = require('mongoose');
const SongRepository = require('../models/SongRepository');
const RepositoryMember = require('../models/RepositoryMember');
const ProjectInvitation = require('../models/ProjectInvitation');
const ProjectTask = require('../models/ProjectTask');
const Report = require('../models/Report');
const Message = require('../models/Message');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const User = require('../models/User');
const { authenticateToken, requireRepoRole, JWT_SECRET } = require('../middleware/auth');

function createSignedAudioToken(filename, expiresInSec = 3600) {
  const exp = Math.floor(Date.now() / 1000) + expiresInSec;
  const sig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${filename}:${exp}`)
    .digest('hex');
  return { exp, sig };
}

/* ========================================================================== */
/* DIRECT PROJECT INVITATIONS                                                 */
/* ========================================================================== */
router.get('/invitations/mine', authenticateToken, async (req, res) => {
  try {
    const [incoming, outgoing] = await Promise.all([
      ProjectInvitation.find({ invitee: req.user._id })
        .populate('repository', 'name slug genre bpm keySignature visibility')
        .populate('inviter', 'username displayName primaryRole avatar')
        .sort({ createdAt: -1 })
        .limit(50),
      ProjectInvitation.find({ inviter: req.user._id })
        .populate('repository', 'name slug genre bpm keySignature visibility')
        .populate('invitee', 'username displayName primaryRole avatar')
        .sort({ createdAt: -1 })
        .limit(50)
    ]);
    res.json({ incoming, outgoing });
  } catch {
    res.status(500).json({ error: 'Failed to load invitations.' });
  }
});

router.post('/invitations', authenticateToken, async (req, res) => {
  try {
    const { repositoryId, inviteeUsername, role, memberRole, message, collaborationType, deadline } = req.body || {};
    if (!repositoryId || !mongoose.Types.ObjectId.isValid(repositoryId) || !inviteeUsername) {
      return res.status(400).json({ error: 'Project and recipient username are required.' });
    }

    const repo = await SongRepository.findById(repositoryId);
    if (!repo) return res.status(404).json({ error: 'Project not found.' });

    const isOwner = repo.owner.toString() === req.user._id.toString();
    const myMember = await RepositoryMember.findOne({ repository: repo._id, user: req.user._id });
    if (!isOwner && !(myMember && myMember.role === 'maintainer')) {
      return res.status(403).json({ error: 'Only project owners or managers can send invitations.' });
    }

    const invitee = await User.findOne({ username: String(inviteeUsername).trim().toLowerCase() });
    if (!invitee) return res.status(404).json({ error: `Artist @${inviteeUsername} not found.` });
    if (invitee._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ error: 'You cannot invite yourself.' });
    }

    const alreadyMember = await RepositoryMember.findOne({ repository: repo._id, user: invitee._id });
    if (alreadyMember || repo.owner.toString() === invitee._id.toString()) {
      return res.status(409).json({ error: `@${invitee.username} is already a project member.` });
    }

    const dup = await ProjectInvitation.findOne({ repository: repo._id, invitee: invitee._id, status: 'pending' });
    if (dup) return res.status(409).json({ error: 'A pending invitation already exists for this artist.' });

    const allowedMemberRoles = ['viewer', 'contributor', 'reviewer', 'maintainer'];
    const allowedCollabTypes = ['free', 'paid', 'revenue_share', 'negotiable'];

    const invitation = await new ProjectInvitation({
      repository: repo._id,
      inviter: req.user._id,
      invitee: invitee._id,
      role: String(role || invitee.primaryRole || 'Collaborator').slice(0, 60),
      memberRole: allowedMemberRoles.includes(memberRole) ? memberRole : 'contributor',
      message: String(message || '').slice(0, 600),
      collaborationType: allowedCollabTypes.includes(collaborationType) ? collaborationType : 'free',
      deadline: deadline ? new Date(deadline) : null
    }).save();

    const notif = await new Notification({
      recipient: invitee._id,
      sender: req.user._id,
      repository: repo._id,
      type: 'project_invitation',
      title: `Invitation to ${repo.name}`,
      message: `@${req.user.username} invited you to join "${repo.name}" as ${invitation.role}.`,
      link: `/${repo.slug}`
    }).save();
    if (req.io) req.io.to(`user:${invitee._id.toString()}`).emit('notification_new', notif);

    res.status(201).json({ invitation, message: `Invitation sent to @${invitee.username}.` });
  } catch (err) {
    console.error('Invitation error:', err);
    res.status(500).json({ error: 'Failed to send invitation.' });
  }
});

router.post('/invitations/:invitationId/respond', authenticateToken, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.invitationId)) {
      return res.status(400).json({ error: 'Invalid invitation ID.' });
    }
    const { action } = req.body || {};
    if (!['accept', 'decline'].includes(action)) {
      return res.status(400).json({ error: 'Action must be "accept" or "decline".' });
    }
    const inv = await ProjectInvitation.findById(req.params.invitationId).populate('repository inviter');
    if (!inv) return res.status(404).json({ error: 'Invitation not found.' });
    if (inv.invitee.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the invited artist can respond.' });
    }
    if (inv.status !== 'pending') {
      return res.status(400).json({ error: `Invitation already ${inv.status}.` });
    }

    inv.status = action === 'accept' ? 'accepted' : 'declined';
    inv.respondedAt = new Date();
    await inv.save();

    if (action === 'accept' && inv.repository) {
      const existing = await RepositoryMember.findOne({ repository: inv.repository._id, user: req.user._id });
      if (!existing) {
        await new RepositoryMember({
          repository: inv.repository._id,
          user: req.user._id,
          role: inv.memberRole || 'contributor',
          instrumentRole: inv.role || 'Collaborator',
          invitedBy: inv.inviter._id
        }).save();
      }
      await new AuditLog({
        repository: inv.repository._id,
        user: req.user._id,
        action: 'INVITATION_ACCEPTED',
        details: `@${req.user.username} accepted invitation as ${inv.role}.`
      }).save();
    }

    const notif = await new Notification({
      recipient: inv.inviter._id,
      sender: req.user._id,
      repository: inv.repository?._id,
      type: action === 'accept' ? 'invitation_accepted' : 'invitation_declined',
      title: `Invitation ${inv.status}: ${inv.repository?.name || 'Project'}`,
      message: `@${req.user.username} ${inv.status} your project invitation.`
    }).save();
    if (req.io) req.io.to(`user:${inv.inviter._id.toString()}`).emit('notification_new', notif);

    res.json({ invitation: inv, message: `Invitation ${inv.status}.` });
  } catch (err) {
    console.error('Respond invitation error:', err);
    res.status(500).json({ error: 'Failed to respond to invitation.' });
  }
});

/* ========================================================================== */
/* SAFETY & COPYRIGHT REPORTS                                                 */
/* ========================================================================== */
router.post('/reports', authenticateToken, async (req, res) => {
  try {
    const { targetType, targetUsername, targetRepoId, reason, details } = req.body || {};
    if (!['user', 'project', 'copyright'].includes(targetType) || !reason || !String(reason).trim()) {
      return res.status(400).json({ error: 'Valid target type and reason are required.' });
    }
    let targetUser = null;
    if (targetUsername) {
      const u = await User.findOne({ username: String(targetUsername).trim().toLowerCase() }).select('_id');
      if (u) targetUser = u._id;
    }
    const targetRepo = targetRepoId && mongoose.Types.ObjectId.isValid(targetRepoId) ? targetRepoId : null;
    const report = await new Report({
      reporter: req.user._id,
      targetType,
      targetUser,
      targetRepo,
      reason: String(reason).trim().slice(0, 120),
      details: String(details || '').trim().slice(0, 1500)
    }).save();

    res.status(201).json({ report, message: 'Report submitted for review.' });
  } catch {
    res.status(500).json({ error: 'Failed to submit report.' });
  }
});

/* ========================================================================== */
/* PROJECT TASKS                                                              */
/* ========================================================================== */
router.get('/repos/:repoId/tasks', authenticateToken, requireRepoRole('viewer'), async (req, res) => {
  try {
    const tasks = await ProjectTask.find({ repository: req.repository._id })
      .populate('assignedTo', 'username displayName avatar primaryRole')
      .populate('createdBy', 'username displayName')
      .populate('comments.author', 'username displayName')
      .sort({ createdAt: -1 });
    res.json({ tasks });
  } catch {
    res.status(500).json({ error: 'Failed to load project tasks.' });
  }
});

router.post('/repos/:repoId/tasks', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    const { title, description, assignedUsername, dueDate, priority, timestampSeconds, versionRef } = req.body || {};
    if (!title || !String(title).trim()) return res.status(400).json({ error: 'Task title is required.' });

    let assignedTo = null;
    if (assignedUsername) {
      const u = await User.findOne({ username: String(assignedUsername).trim().toLowerCase() }).select('_id');
      if (u) assignedTo = u._id;
    }

    const task = await new ProjectTask({
      repository: req.repository._id,
      title: String(title).trim().slice(0, 140),
      description: String(description || '').trim().slice(0, 1000),
      assignedTo,
      createdBy: req.user._id,
      dueDate: dueDate ? new Date(dueDate) : null,
      priority: ['low', 'medium', 'high'].includes(priority) ? priority : 'medium',
      timestampSeconds: timestampSeconds !== undefined && timestampSeconds !== null && timestampSeconds !== '' ? Number(timestampSeconds) : null,
      versionRef: String(versionRef || '').slice(0, 60)
    }).save();

    if (assignedTo && assignedTo.toString() !== req.user._id.toString()) {
      const notif = await new Notification({
        recipient: assignedTo,
        sender: req.user._id,
        repository: req.repository._id,
        type: 'task_assigned',
        title: `Task assigned: ${task.title}`,
        message: `@${req.user.username} assigned you a task on "${req.repository.name}".`
      }).save();
      if (req.io) req.io.to(`user:${assignedTo.toString()}`).emit('notification_new', notif);
    }

    await task.populate('assignedTo', 'username displayName avatar primaryRole');
    await task.populate('createdBy', 'username displayName');
    res.status(201).json({ task });
  } catch (err) {
    console.error('Task create error:', err);
    res.status(500).json({ error: 'Failed to create task.' });
  }
});

router.put('/repos/:repoId/tasks/:taskId', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.taskId)) return res.status(400).json({ error: 'Invalid task ID.' });
    const task = await ProjectTask.findOne({ _id: req.params.taskId, repository: req.repository._id });
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const { status, priority, title, description, comment } = req.body || {};
    if (status && ['todo', 'in_progress', 'in_review', 'completed'].includes(status)) task.status = status;
    if (priority && ['low', 'medium', 'high'].includes(priority)) task.priority = priority;
    if (title !== undefined) task.title = String(title).trim().slice(0, 140);
    if (description !== undefined) task.description = String(description).trim().slice(0, 1000);
    if (comment && String(comment).trim()) {
      task.comments.push({ author: req.user._id, content: String(comment).trim().slice(0, 800) });
    }

    await task.save();
    await task.populate('assignedTo', 'username displayName avatar primaryRole');
    await task.populate('createdBy', 'username displayName');
    await task.populate('comments.author', 'username displayName');
    res.json({ task });
  } catch {
    res.status(500).json({ error: 'Failed to update task.' });
  }
});

router.delete('/repos/:repoId/tasks/:taskId', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.taskId)) return res.status(400).json({ error: 'Invalid task ID.' });
    await ProjectTask.deleteOne({ _id: req.params.taskId, repository: req.repository._id });
    res.json({ deleted: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete task.' });
  }
});

/* ========================================================================== */
/* PROJECT CREDITS & COLLABORATION AGREEMENTS / SPLITS                        */
/* ========================================================================== */
router.get('/repos/:repoId/credits', authenticateToken, requireRepoRole('viewer'), async (req, res) => {
  try {
    const repo = await SongRepository.findById(req.repository._id)
      .populate('credits.user', 'username displayName avatar primaryRole')
      .populate('agreements.splits.user', 'username displayName')
      .populate('agreements.createdBy', 'username displayName')
      .select('credits agreements owner name');
    res.json({ credits: repo.credits || [], agreements: repo.agreements || [] });
  } catch {
    res.status(500).json({ error: 'Failed to load credits.' });
  }
});

router.post('/repos/:repoId/credits', authenticateToken, requireRepoRole('maintainer'), async (req, res) => {
  try {
    const { username, name, role, contribution } = req.body || {};
    if (!role || (!username && !name)) {
      return res.status(400).json({ error: 'Artist name/username and role are required.' });
    }
    const repo = await SongRepository.findById(req.repository._id);
    let userDoc = null;
    if (username) {
      userDoc = await User.findOne({ username: String(username).trim().toLowerCase() });
    }
    repo.credits.push({
      user: userDoc?._id || null,
      name: String(name || userDoc?.displayName || username).trim().slice(0, 80),
      role: String(role).trim().slice(0, 60),
      contribution: String(contribution || '').trim().slice(0, 200),
      confirmed: userDoc ? userDoc._id.toString() === req.user._id.toString() : false
    });
    await repo.save();
    await repo.populate('credits.user', 'username displayName avatar primaryRole');

    if (userDoc && userDoc._id.toString() !== req.user._id.toString()) {
      const notif = await new Notification({
        recipient: userDoc._id,
        sender: req.user._id,
        repository: repo._id,
        type: 'credit_updated',
        title: `Credit added on ${repo.name}`,
        message: `@${req.user.username} credited you as "${role}" on "${repo.name}". Please confirm your credit.`
      }).save();
      if (req.io) req.io.to(`user:${userDoc._id.toString()}`).emit('notification_new', notif);
    }

    res.status(201).json({ credits: repo.credits });
  } catch (err) {
    console.error('Credit error:', err);
    res.status(500).json({ error: 'Failed to add credit.' });
  }
});

router.post('/repos/:repoId/credits/:creditId/confirm', authenticateToken, requireRepoRole('viewer'), async (req, res) => {
  try {
    const repo = await SongRepository.findById(req.repository._id);
    const credit = repo.credits.id(req.params.creditId);
    if (!credit) return res.status(404).json({ error: 'Credit not found.' });
    const isSelf = credit.user && credit.user.toString() === req.user._id.toString();
    if (!isSelf && req.repoRole !== 'owner') {
      return res.status(403).json({ error: 'Only the credited artist or owner can confirm this credit.' });
    }
    credit.confirmed = true;
    credit.confirmedAt = new Date();
    await repo.save();
    res.json({ credit });
  } catch {
    res.status(500).json({ error: 'Failed to confirm credit.' });
  }
});

router.post('/repos/:repoId/agreements', authenticateToken, requireRepoRole('owner'), async (req, res) => {
  try {
    const { title, notes, splits } = req.body || {};
    if (!Array.isArray(splits) || splits.length === 0) {
      return res.status(400).json({ error: 'At least one split entry is required.' });
    }
    const repo = await SongRepository.findById(req.repository._id);
    const totalPct = splits.reduce((s, x) => s + (Number(x.percentage) || 0), 0);
    if (totalPct > 100.01) {
      return res.status(400).json({ error: 'Proposed splits cannot exceed 100%.' });
    }

    const mappedSplits = await Promise.all(splits.map(async (s) => {
      let u = null;
      if (s.username) u = await User.findOne({ username: String(s.username).trim().toLowerCase() }).select('_id displayName');
      return {
        user: u?._id || null,
        name: String(s.name || u?.displayName || s.username || 'Contributor').slice(0, 80),
        role: String(s.role || '').slice(0, 60),
        percentage: Math.max(0, Math.min(100, Number(s.percentage) || 0)),
        accepted: u ? u._id.toString() === req.user._id.toString() : false,
        acceptedAt: u && u._id.toString() === req.user._id.toString() ? new Date() : null
      };
    }));

    repo.agreements.push({
      version: (repo.agreements?.length || 0) + 1,
      title: String(title || 'Collaboration Split Proposal').slice(0, 120),
      notes: String(notes || '').slice(0, 1500),
      splits: mappedSplits,
      createdBy: req.user._id
    });
    await repo.save();
    await repo.populate('agreements.splits.user', 'username displayName');
    res.status(201).json({ agreements: repo.agreements });
  } catch {
    res.status(500).json({ error: 'Failed to create agreement proposal.' });
  }
});

router.post('/repos/:repoId/agreements/:agreementId/accept', authenticateToken, requireRepoRole('viewer'), async (req, res) => {
  try {
    const repo = await SongRepository.findById(req.repository._id);
    const agreement = repo.agreements.id(req.params.agreementId);
    if (!agreement) return res.status(404).json({ error: 'Agreement not found.' });
    const entry = agreement.splits.find(s => s.user && s.user.toString() === req.user._id.toString());
    if (!entry) return res.status(403).json({ error: 'You are not listed on this split proposal.' });
    entry.accepted = true;
    entry.acceptedAt = new Date();
    await repo.save();
    res.json({ agreement });
  } catch {
    res.status(500).json({ error: 'Failed to accept agreement split.' });
  }
});

/* ========================================================================== */
/* PROJECT GROUP CHAT (Strictly members & owner only!)                        */
/* ========================================================================== */
router.get('/repos/:repoId/chat', authenticateToken, requireRepoRole('viewer'), async (req, res) => {
  try {
    const isOwner = req.repository.owner.toString() === req.user._id.toString();
    const member = await RepositoryMember.findOne({ repository: req.repository._id, user: req.user._id });
    if (!isOwner && !member) {
      return res.status(403).json({ error: 'Only project members can access project chat.' });
    }
    const messages = await Message.find({ repository: req.repository._id })
      .populate('sender', 'username displayName avatar primaryRole')
      .sort({ createdAt: 1 })
      .limit(200);
    res.json({ messages });
  } catch {
    res.status(500).json({ error: 'Failed to load project chat.' });
  }
});

router.post('/repos/:repoId/chat', authenticateToken, requireRepoRole('viewer'), async (req, res) => {
  try {
    const isOwner = req.repository.owner.toString() === req.user._id.toString();
    const member = await RepositoryMember.findOne({ repository: req.repository._id, user: req.user._id });
    if (!isOwner && !member) {
      return res.status(403).json({ error: 'Only project members can post in project chat.' });
    }
    const { content, stemRef } = req.body || {};
    if (!content || !String(content).trim()) return res.status(400).json({ error: 'Message cannot be empty.' });

    const msg = await new Message({
      sender: req.user._id,
      recipient: req.repository.owner,
      repository: req.repository._id,
      content: String(content).trim().slice(0, 2000),
      stemRef: String(stemRef || '').trim()
    }).save();
    await msg.populate('sender', 'username displayName avatar primaryRole');

    if (req.io) {
      req.io.to(`repo:${req.repository._id.toString()}`).emit('project_chat_message', {
        repoId: req.repository._id.toString(),
        message: msg
      });
    }
    res.status(201).json({ message: msg });
  } catch {
    res.status(500).json({ error: 'Failed to send chat message.' });
  }
});

/* ========================================================================== */
/* EXPIRING SIGNED AUDIO URLS                                                 */
/* ========================================================================== */
router.post('/signed-audio', authenticateToken, async (req, res) => {
  try {
    const { audioUrl } = req.body || {};
    if (!audioUrl || !String(audioUrl).startsWith('/uploads/audio/')) {
      return res.status(400).json({ error: 'Valid audio URL required.' });
    }
    const filename = String(audioUrl).split('/uploads/audio/')[1].split('?')[0];
    const { exp, sig } = createSignedAudioToken(filename, 3600);
    res.json({ signedUrl: `/uploads/audio/${filename}?exp=${exp}&sig=${sig}`, expiresAt: exp * 1000 });
  } catch {
    res.status(500).json({ error: 'Failed to sign audio URL.' });
  }
});

module.exports = router;
module.exports.createSignedAudioToken = createSignedAudioToken;
