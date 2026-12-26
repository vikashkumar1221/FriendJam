const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const mongoose = require('mongoose');
const SongRepository = require('../models/SongRepository');
const RepositoryMember = require('../models/RepositoryMember');
const Branch = require('../models/Branch');
const Commit = require('../models/Commit');
const Asset = require('../models/Asset');
const LyricsDocument = require('../models/LyricsDocument');
const PullRequest = require('../models/PullRequest');
const Comment = require('../models/Comment');
const AuditLog = require('../models/AuditLog');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { authenticateToken, requireRepoRole, optionalAuth, getAccessibleRepoIds } = require('../middleware/auth');
const { escapeRegex } = require('../middleware/security');

// List repositories for current user (owned + member + optional search/genre/pagination)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const q = req.query.q ? req.query.q.trim() : '';
    const genre = req.query.genre ? req.query.genre.trim() : '';

    const ownedRepos = await SongRepository.find({ owner: req.user._id, isArchived: false })
      .populate('owner', 'username displayName primaryRole avatar')
      .sort({ updatedAt: -1 });

    const memberships = await RepositoryMember.find({ user: req.user._id })
      .populate({
        path: 'repository',
        populate: { path: 'owner', select: 'username displayName primaryRole avatar' }
      });

    const memberRepos = memberships
      .map(m => {
        const repo = m.repository;
        if (!repo || repo.isArchived) return null;
        return {
          ...repo.toObject(),
          myRole: m.role,
          myInstrument: m.instrumentRole
        };
      })
      .filter(Boolean);

    const map = new Map();
    ownedRepos.forEach(r => {
      map.set(r._id.toString(), { ...r.toObject(), myRole: 'owner' });
    });
    memberRepos.forEach(r => {
      if (!map.has(r._id.toString())) {
        map.set(r._id.toString(), r);
      }
    });

    let allRepos = Array.from(map.values());

    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      allRepos = allRepos.filter(r => rx.test(r.name) || rx.test(r.slug) || rx.test(r.description || '') || rx.test(r.genre || ''));
    }
    if (genre && genre.toLowerCase() !== 'all') {
      const rx = new RegExp(escapeRegex(genre), 'i');
      allRepos = allRepos.filter(r => rx.test(r.genre || ''));
    }

    // Attach lightweight counts and starred flag
    const myId = req.user._id.toString();
    const enriched = await Promise.all(allRepos.map(async (r) => {
      const [branchCount, commitCount, stemCount, openPRCount, memberCount] = await Promise.all([
        Branch.countDocuments({ repository: r._id }),
        Commit.countDocuments({ repository: r._id }),
        Asset.countDocuments({ repository: r._id, isDeleted: false, branch: r.defaultBranch || 'main' }),
        PullRequest.countDocuments({ repository: r._id, status: 'open' }),
        RepositoryMember.countDocuments({ repository: r._id })
      ]);
      const starredBy = (r.starredBy || []).map(id => id.toString());
      return {
        ...r,
        branchCount,
        commitCount,
        stemCount,
        openPRCount,
        memberCount: memberCount + 1,
        starCount: starredBy.length,
        isStarred: starredBy.includes(myId)
      };
    }));

    res.json({ repositories: enriched });
  } catch (err) {
    console.error('Error fetching repos:', err);
    res.status(500).json({ error: 'Failed to fetch repositories.' });
  }
});

// Public discovery endpoint for landing page & search
router.get('/public/discover', async (req, res) => {
  try {
    const q = req.query.q ? req.query.q.trim() : '';
    const filter = { visibility: 'public', isArchived: false };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { genre: rx }, { description: rx }];
    }

    const repos = await SongRepository.find(filter)
      .populate('owner', 'username displayName primaryRole avatar')
      .sort({ updatedAt: -1 })
      .limit(12);

    const musicians = await User.find(q ? {
      $or: [{ username: new RegExp(escapeRegex(q), 'i') }, { displayName: new RegExp(escapeRegex(q), 'i') }, { primaryRole: new RegExp(escapeRegex(q), 'i') }]
    } : {})
      .select('username displayName primaryRole instruments bio avatar')
      .limit(6);

    res.json({ repositories: repos, musicians });
  } catch {
    res.status(500).json({ error: 'Failed to fetch public catalog.' });
  }
});

// Real Studio Analytics overview for the current user's accessible repositories
router.get('/analytics/overview', authenticateToken, async (req, res) => {
  try {
    const repoIds = await getAccessibleRepoIds(req.user);
    const objectIds = repoIds.map(id => new mongoose.Types.ObjectId(id));

    const [totalRepos, totalCommits, totalPRs, mergedPRs, totalBranches, assets, recentCommits] = await Promise.all([
      SongRepository.countDocuments({ _id: { $in: objectIds }, isArchived: false }),
      Commit.countDocuments({ repository: { $in: objectIds } }),
      PullRequest.countDocuments({ repository: { $in: objectIds } }),
      PullRequest.countDocuments({ repository: { $in: objectIds }, status: 'merged' }),
      Branch.countDocuments({ repository: { $in: objectIds } }),
      Asset.find({ repository: { $in: objectIds }, isDeleted: false }).select('takes.fileSize takes.createdAt trackName'),
      Commit.find({ repository: { $in: objectIds }, createdAt: { $gte: new Date(Date.now() - 7 * 86400000) } }).select('createdAt')
    ]);

    let totalTakes = 0;
    let totalBytes = 0;
    assets.forEach(a => {
      (a.takes || []).forEach(t => {
        if (!t.isDeleted) {
          totalTakes += 1;
          totalBytes += t.fileSize || 0;
        }
      });
    });

    // Weekly commit velocity buckets (Mon..Sun or last 7 days)
    const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const buckets = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      buckets.push({
        day: dayLabels[d.getDay()],
        dateKey: d.toISOString().slice(0, 10),
        commits: 0
      });
    }
    recentCommits.forEach(c => {
      const key = new Date(c.createdAt).toISOString().slice(0, 10);
      const b = buckets.find(x => x.dateKey === key);
      if (b) b.commits += 1;
    });

    res.json({
      totalRepos,
      totalCommits,
      totalPRs,
      mergedPRs,
      mergeSuccessRate: totalPRs > 0 ? Math.round((mergedPRs / totalPRs) * 100) : 100,
      totalBranches,
      totalTracks: assets.length,
      totalTakes,
      storageBytes: totalBytes,
      weeklyVelocity: buckets
    });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ error: 'Failed to compute studio analytics.' });
  }
});

// Global recent activity (SECURITY FIX: never leak private repository audit logs!)
router.get('/global/activities', optionalAuth, async (req, res) => {
  try {
    const publicRepos = await SongRepository.find({ visibility: 'public', isArchived: false }).select('_id');
    const allowedIds = new Set(publicRepos.map(r => r._id.toString()));

    if (req.user) {
      const myRepoIds = await getAccessibleRepoIds(req.user);
      myRepoIds.forEach(id => allowedIds.add(id));
    }

    const activities = await AuditLog.find({
      repository: { $in: Array.from(allowedIds).map(id => new mongoose.Types.ObjectId(id)) }
    })
      .populate('user', 'username displayName avatar')
      .populate('repository', 'name slug visibility')
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({ activities });
  } catch {
    res.status(500).json({ error: 'Failed to fetch activities.' });
  }
});

// Create a new song repository (supports optional starter template tracks!)
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { name, description, genre, bpm, keySignature, timeSignature, visibility, mood, templateTracks } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Song name is required.' });
    }

    const baseSlug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    let slug = baseSlug || 'untitled-song';

    let existing = await SongRepository.findOne({ owner: req.user._id, slug });
    let counter = 1;
    while (existing) {
      slug = `${baseSlug}-${counter}`;
      existing = await SongRepository.findOne({ owner: req.user._id, slug });
      counter++;
    }

    const cleanBpm = Math.max(20, Math.min(300, Number(bpm) || 120));
    const cleanVisibility = ['public', 'private', 'unlisted'].includes(visibility) ? visibility : 'public';

    const repo = new SongRepository({
      name: name.trim().slice(0, 100),
      slug,
      description: (description || '').trim().slice(0, 1000),
      genre: (genre || 'Alternative Rock').trim().slice(0, 60),
      bpm: cleanBpm,
      keySignature: (keySignature || 'C Major').trim().slice(0, 30),
      timeSignature: (timeSignature || '4/4').trim().slice(0, 10),
      mood: (mood || '').trim().slice(0, 60),
      visibility: cleanVisibility,
      owner: req.user._id,
      defaultBranch: 'main',
      protectedBranches: ['main']
    });

    await repo.save();

    const defaultLyrics = '[Intro]\n\n[Verse 1]\n\n[Chorus]\n\n[Outro]';
    const initialHash = crypto.randomBytes(4).toString('hex');
    const initialCommit = new Commit({
      repository: repo._id,
      branch: 'main',
      commitHash: initialHash,
      message: 'Initial song repository initialization',
      author: req.user._id,
      snapshot: {
        lyrics: {
          content: defaultLyrics,
          sections: [
            { id: 'sec-intro', label: 'Intro', lines: [''] },
            { id: 'sec-v1', label: 'Verse 1', lines: [''] },
            { id: 'sec-chorus', label: 'Chorus', lines: [''] },
            { id: 'sec-outro', label: 'Outro', lines: [''] }
          ],
          version: 1
        },
        tracks: []
      },
      changes: {
        lyricsChanged: true,
        addedTakes: []
      }
    });
    await initialCommit.save();

    const mainBranch = new Branch({
      repository: repo._id,
      name: 'main',
      headCommit: initialCommit._id,
      isProtected: true,
      createdBy: req.user._id
    });
    await mainBranch.save();

    await new LyricsDocument({
      repository: repo._id,
      branch: 'main',
      title: `${repo.name} - Lyrics`,
      rawText: defaultLyrics,
      sections: [
        { sectionId: 'sec-intro', label: 'Intro', lines: [{ lineId: 'l-1', text: '' }] },
        { sectionId: 'sec-v1', label: 'Verse 1', lines: [{ lineId: 'l-2', text: '' }] },
        { sectionId: 'sec-chorus', label: 'Chorus', lines: [{ lineId: 'l-3', text: '' }] },
        { sectionId: 'sec-outro', label: 'Outro', lines: [{ lineId: 'l-4', text: '' }] }
      ],
      version: 1,
      draft: {
        rawText: defaultLyrics,
        lastEditedBy: req.user._id,
        lastSavedAt: new Date()
      },
      publishedCommitId: initialCommit._id
    }).save();

    // Optional starter template tracks
    if (Array.isArray(templateTracks) && templateTracks.length > 0) {
      for (const tpl of templateTracks.slice(0, 8)) {
        if (!tpl || !tpl.trackName) continue;
        await new Asset({
          repository: repo._id,
          branch: 'main',
          trackName: String(tpl.trackName).trim().slice(0, 80),
          category: ['vocals', 'guitar', 'bass', 'drums', 'keys', 'instruments', 'master', 'other'].includes(tpl.category) ? tpl.category : 'other',
          volume: 80,
          pan: 0,
          takes: []
        }).save();
      }
    }

    await new AuditLog({
      repository: repo._id,
      user: req.user._id,
      action: 'REPO_INIT',
      details: `Created new song repository "${repo.name}" (${repo.visibility}) with default main branch.`
    }).save();

    await repo.populate('owner', 'username displayName primaryRole avatar');

    res.status(201).json({
      repository: { ...repo.toObject(), myRole: 'owner', starCount: 0, isStarred: false },
      branch: mainBranch
    });
  } catch (err) {
    console.error('Error creating repository:', err);
    res.status(500).json({ error: 'Failed to create song repository.' });
  }
});

// Get a musician's public portfolio & all their public song repositories
router.get('/user/:username/public', optionalAuth, async (req, res) => {
  try {
    const username = req.params.username.toLowerCase();
    const targetUser = await User.findOne({ username }).select('username displayName primaryRole instruments bio avatar createdAt');
    if (!targetUser) {
      return res.status(404).json({ error: `Musician @${username} not found.` });
    }

    const isSelf = req.user && req.user._id.toString() === targetUser._id.toString();

    const repoQuery = { owner: targetUser._id, isArchived: false };
    if (!isSelf) repoQuery.visibility = 'public';

    const repos = await SongRepository.find(repoQuery)
      .populate('owner', 'username displayName primaryRole avatar')
      .sort({ updatedAt: -1 });

    const reposWithStats = await Promise.all(repos.map(async (r) => {
      const [branchCount, commitCount, memberCount, stemCount] = await Promise.all([
        Branch.countDocuments({ repository: r._id }),
        Commit.countDocuments({ repository: r._id }),
        RepositoryMember.countDocuments({ repository: r._id }),
        Asset.countDocuments({ repository: r._id, isDeleted: false, branch: r.defaultBranch || 'main' })
      ]);
      return {
        ...r.toObject(),
        branchCount,
        commitCount,
        memberCount: memberCount + 1,
        stemCount
      };
    }));

    const memberships = await RepositoryMember.find({ user: targetUser._id })
      .populate({
        path: 'repository',
        match: { isArchived: false, visibility: 'public' },
        populate: { path: 'owner', select: 'username displayName avatar' }
      });

    const contributedRepos = memberships
      .map(m => m.repository)
      .filter(r => r && r.owner && r.owner._id.toString() !== targetUser._id.toString());

    // Fetch real public takes uploaded by this musician
    const publicRepoIds = reposWithStats.filter(r => r.visibility === 'public').map(r => r._id);
    const tracksWithTakes = await Asset.find({
      repository: { $in: isSelf ? reposWithStats.map(r => r._id) : publicRepoIds },
      isDeleted: false,
      'takes.uploadedBy': targetUser._id
    })
      .populate('repository', 'name slug genre bpm keySignature visibility')
      .sort({ updatedAt: -1 })
      .limit(8);

    const sampleTakes = [];
    for (const track of tracksWithTakes) {
      const userTakes = (track.takes || []).filter(t => !t.isDeleted && t.uploadedBy?.toString() === targetUser._id.toString());
      for (const take of userTakes.slice(-1)) {
        sampleTakes.push({
          takeId: take.takeId,
          label: take.label,
          trackName: track.trackName,
          category: track.category,
          audioUrl: take.audioUrl,
          duration: take.duration,
          sampleRate: take.sampleRate,
          waveformData: take.waveformData,
          repository: track.repository
        });
      }
    }

    const genresSet = new Set();
    reposWithStats.forEach(r => { if (r.genre) genresSet.add(r.genre); });

    const totalStemsRecorded = await Asset.countDocuments({
      repository: { $in: isSelf ? reposWithStats.map(r => r._id) : publicRepoIds },
      isDeleted: false,
      'takes.uploadedBy': targetUser._id
    });

    res.json({
      user: targetUser,
      repositories: reposWithStats,
      contributions: contributedRepos,
      sampleTakes,
      stats: {
        totalSongs: reposWithStats.length,
        totalCollaborations: contributedRepos.length,
        totalStemsRecorded,
        genres: Array.from(genresSet)
      }
    });
  } catch (err) {
    console.error('Error fetching public musician profile:', err);
    res.status(500).json({ error: 'Failed to fetch musician portfolio.' });
  }
});

// Get single repository by owner username and slug
router.get('/by-slug/:username/:slug', optionalAuth, async (req, res) => {
  try {
    const ownerUser = await User.findOne({ username: req.params.username.toLowerCase() });
    if (!ownerUser) {
      return res.status(404).json({ error: 'Owner not found.' });
    }

    const repo = await SongRepository.findOne({ owner: ownerUser._id, slug: req.params.slug.toLowerCase(), isArchived: false })
      .populate('owner', 'username displayName primaryRole instruments avatar');

    if (!repo) {
      return res.status(404).json({ error: 'Song repository not found.' });
    }

    let userRole = 'viewer';
    let isMember = false;

    if (req.user) {
      if (repo.owner._id.toString() === req.user._id.toString()) {
        userRole = 'owner';
        isMember = true;
      } else {
        const member = await RepositoryMember.findOne({ repository: repo._id, user: req.user._id });
        if (member) {
          userRole = member.role;
          isMember = true;
        }
      }
    }

    if (repo.visibility === 'private' && !isMember) {
      return res.status(403).json({ error: 'This repository is private.' });
    }

    const [members, branches] = await Promise.all([
      RepositoryMember.find({ repository: repo._id }).populate('user', 'username displayName primaryRole instruments avatar'),
      Branch.find({ repository: repo._id }).sort({ name: 1 })
    ]);

    const starredBy = (repo.starredBy || []).map(id => id.toString());
    res.json({
      repository: {
        ...repo.toObject(),
        starCount: starredBy.length,
        isStarred: req.user ? starredBy.includes(req.user._id.toString()) : false
      },
      userRole,
      members,
      branches
    });
  } catch (err) {
    console.error('Error fetching repository:', err);
    res.status(500).json({ error: 'Error loading repository.' });
  }
});

// Update repository settings (requires maintainer or owner; visibility & protectedBranches are owner-only)
router.put('/:id', authenticateToken, requireRepoRole('maintainer'), async (req, res) => {
  try {
    const { name, description, genre, bpm, keySignature, timeSignature, status, visibility, protectedBranches, mood } = req.body;
    const repo = req.repository;

    const allowedStatuses = ['Idea / Jam', 'Tracking', 'Arrangement', 'Mixing', 'Mastering', 'Released'];
    const allowedVisibilities = ['public', 'private', 'unlisted'];

    if (name && name.trim()) repo.name = name.trim().slice(0, 100);
    if (description !== undefined) repo.description = String(description).trim().slice(0, 1000);
    if (genre && genre.trim()) repo.genre = genre.trim().slice(0, 60);
    if (mood !== undefined) repo.mood = String(mood).trim().slice(0, 60);
    if (bpm !== undefined && Number.isFinite(Number(bpm))) {
      repo.bpm = Math.max(20, Math.min(300, Number(bpm)));
    }
    if (keySignature && keySignature.trim()) repo.keySignature = keySignature.trim().slice(0, 30);
    if (timeSignature && timeSignature.trim()) repo.timeSignature = timeSignature.trim().slice(0, 10);
    if (status && allowedStatuses.includes(status)) repo.status = status;

    if (visibility && allowedVisibilities.includes(visibility)) {
      if (req.repoRole !== 'owner' && visibility !== repo.visibility) {
        return res.status(403).json({ error: 'Only the repository owner can change visibility.' });
      }
      repo.visibility = visibility;
    }

    if (protectedBranches && Array.isArray(protectedBranches)) {
      if (req.repoRole !== 'owner') {
        return res.status(403).json({ error: 'Only the repository owner can change branch protection rules.' });
      }
      repo.protectedBranches = protectedBranches.map(b => String(b).trim()).filter(Boolean);
    }

    await repo.save();
    await repo.populate('owner', 'username displayName primaryRole instruments avatar');

    await new AuditLog({
      repository: repo._id,
      user: req.user._id,
      action: 'REPO_SETTINGS_UPDATE',
      details: `Updated repository metadata and configuration.`
    }).save();

    res.json({ repository: repo });
  } catch (err) {
    console.error('Error updating repository:', err);
    res.status(500).json({ error: 'Failed to update repository settings.' });
  }
});

// Delete or archive repository (OWNER ONLY)
router.delete('/:id', authenticateToken, requireRepoRole('owner'), async (req, res) => {
  try {
    const repo = req.repository;
    const permanent = req.query.permanent === 'true';

    if (permanent) {
      await Promise.all([
        Branch.deleteMany({ repository: repo._id }),
        Commit.deleteMany({ repository: repo._id }),
        Asset.deleteMany({ repository: repo._id }),
        LyricsDocument.deleteMany({ repository: repo._id }),
        PullRequest.deleteMany({ repository: repo._id }),
        Comment.deleteMany({ repository: repo._id }),
        RepositoryMember.deleteMany({ repository: repo._id }),
        AuditLog.deleteMany({ repository: repo._id }),
        Notification.deleteMany({ repository: repo._id })
      ]);
      await repo.deleteOne();
      return res.json({ message: `Repository "${repo.name}" permanently deleted.`, deleted: true });
    }

    repo.isArchived = true;
    await repo.save();

    await new AuditLog({
      repository: repo._id,
      user: req.user._id,
      action: 'REPO_ARCHIVED',
      details: `Archived repository "${repo.name}".`
    }).save();

    res.json({ message: `Repository "${repo.name}" archived safely.`, archived: true });
  } catch (err) {
    console.error('Error deleting repository:', err);
    res.status(500).json({ error: 'Failed to delete repository.' });
  }
});

// Toggle star/favorite on a repository
router.post('/:id/star', authenticateToken, requireRepoRole('viewer'), async (req, res) => {
  try {
    const repo = req.repository;
    const myId = req.user._id.toString();
    const list = (repo.starredBy || []).map(id => id.toString());
    const idx = list.indexOf(myId);
    let isStarred;
    if (idx >= 0) {
      repo.starredBy.splice(idx, 1);
      isStarred = false;
    } else {
      repo.starredBy.push(req.user._id);
      isStarred = true;
    }
    await repo.save();
    res.json({ isStarred, starCount: repo.starredBy.length });
  } catch {
    res.status(500).json({ error: 'Failed to toggle star.' });
  }
});

// Member Management: Invite collaborator
router.post('/:id/members', authenticateToken, requireRepoRole('maintainer'), async (req, res) => {
  try {
    const { usernameOrEmail, role, instrumentRole } = req.body;
    const cleanSearch = (usernameOrEmail || '').trim().toLowerCase().replace(/^@/, '');

    if (!cleanSearch) {
      return res.status(400).json({ error: 'Username or email is required.' });
    }

    const allowedRoles = ['maintainer', 'contributor', 'reviewer', 'viewer'];
    const cleanRole = allowedRoles.includes(role) ? role : 'contributor';

    const targetUser = await User.findOne({
      $or: [{ username: cleanSearch }, { email: cleanSearch }]
    });

    if (!targetUser) {
      return res.status(404).json({ error: `User "${usernameOrEmail}" was not found.` });
    }

    if (targetUser._id.toString() === req.repository.owner.toString()) {
      return res.status(400).json({ error: 'Owner is already in the repository.' });
    }

    let member = await RepositoryMember.findOne({
      repository: req.repository._id,
      user: targetUser._id
    });

    if (member) {
      return res.status(409).json({ error: 'User is already a collaborator on this project.' });
    }

    member = new RepositoryMember({
      repository: req.repository._id,
      user: targetUser._id,
      role: cleanRole,
      instrumentRole: (instrumentRole || targetUser.primaryRole || 'Musician').trim().slice(0, 60),
      invitedBy: req.user._id
    });

    await member.save();
    await member.populate('user', 'username displayName primaryRole instruments avatar');

    const notif = await new Notification({
      recipient: targetUser._id,
      sender: req.user._id,
      repository: req.repository._id,
      type: 'member_invited',
      title: `Invited to ${req.repository.name}`,
      message: `@${req.user.username} added you as ${member.role} (${member.instrumentRole}).`,
      link: `/${req.repository.slug}`
    }).save();

    if (req.io) {
      req.io.to(`user:${targetUser._id.toString()}`).emit('notification_new', notif);
    }

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'MEMBER_INVITED',
      details: `Invited @${targetUser.username} as ${member.role} (${member.instrumentRole}).`
    }).save();

    res.status(201).json({ member });
  } catch (err) {
    console.error('Error inviting member:', err);
    res.status(500).json({ error: 'Failed to invite collaborator.' });
  }
});

// Member Management: Update member role (prevents privilege escalation to 'owner')
router.put('/:id/members/:userId', authenticateToken, requireRepoRole('maintainer'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.userId)) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }

    const { role, instrumentRole } = req.body;
    const allowedRoles = ['maintainer', 'contributor', 'reviewer', 'viewer'];
    if (role && !allowedRoles.includes(role)) {
      return res.status(400).json({ error: `Invalid role. Allowed roles: ${allowedRoles.join(', ')}.` });
    }

    const member = await RepositoryMember.findOne({
      repository: req.repository._id,
      user: req.params.userId
    });

    if (!member) {
      return res.status(404).json({ error: 'Collaborator not found.' });
    }

    if (role) member.role = role;
    if (instrumentRole) member.instrumentRole = String(instrumentRole).trim().slice(0, 60);

    await member.save();
    await member.populate('user', 'username displayName primaryRole instruments avatar');

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'MEMBER_ROLE_CHANGE',
      details: `Updated role for @${member.user.username} to ${member.role} (${member.instrumentRole}).`
    }).save();

    res.json({ member });
  } catch {
    res.status(500).json({ error: 'Failed to update member role.' });
  }
});

// Member Management: Remove member
router.delete('/:id/members/:userId', authenticateToken, requireRepoRole('maintainer'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.userId)) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }

    const member = await RepositoryMember.findOneAndDelete({
      repository: req.repository._id,
      user: req.params.userId
    });

    if (!member) {
      return res.status(404).json({ error: 'Collaborator not found.' });
    }

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'MEMBER_REMOVED',
      details: `Removed collaborator from repository.`
    }).save();

    res.json({ message: 'Member successfully removed.' });
  } catch {
    res.status(500).json({ error: 'Failed to remove collaborator.' });
  }
});

// Get Audit Logs with pagination
router.get('/:id/audit-log', optionalAuth, requireRepoRole('viewer'), async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));

    const [logs, total] = await Promise.all([
      AuditLog.find({ repository: req.repository._id })
        .populate('user', 'username displayName')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      AuditLog.countDocuments({ repository: req.repository._id })
    ]);

    res.json({ logs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch {
    res.status(500).json({ error: 'Failed to load audit logs.' });
  }
});

// Trash bin retrieval
router.get('/:id/trash', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    const deletedTracks = await Asset.find({
      repository: req.repository._id,
      isDeleted: true
    }).populate('deletedBy', 'username displayName');

    res.json({ trash: deletedTracks });
  } catch {
    res.status(500).json({ error: 'Failed to load trash bin.' });
  }
});

// Restore from trash bin
router.post('/:id/trash/:assetId/restore', authenticateToken, requireRepoRole('contributor'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.assetId)) {
      return res.status(400).json({ error: 'Invalid asset ID.' });
    }
    const asset = await Asset.findOne({
      _id: req.params.assetId,
      repository: req.repository._id,
      isDeleted: true
    });

    if (!asset) {
      return res.status(404).json({ error: 'Deleted asset not found in trash.' });
    }

    asset.isDeleted = false;
    asset.deletedAt = null;
    asset.deletedBy = null;
    await asset.save();

    await new AuditLog({
      repository: req.repository._id,
      user: req.user._id,
      action: 'ASSET_RESTORED',
      details: `Restored track "${asset.trackName}" from trash bin.`
    }).save();

    res.json({ message: `Track "${asset.trackName}" restored successfully.`, asset });
  } catch {
    res.status(500).json({ error: 'Failed to restore asset.' });
  }
});

module.exports = router;
