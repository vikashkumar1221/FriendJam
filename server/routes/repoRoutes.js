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
const CollabRequest = require('../models/CollabRequest');
const User = require('../models/User');
const { authenticateToken, requireRepoRole, optionalAuth, getAccessibleRepoIds } = require('../middleware/auth');
const { escapeRegex } = require('../middleware/security');

async function attachRepoPortfolioMeta(repos, currentUserId = null) {
  return Promise.all(repos.map(async (repoDoc) => {
    const r = repoDoc.toObject ? repoDoc.toObject() : repoDoc;
    const defaultBranch = r.defaultBranch || 'main';
    const [branchCount, commitCount, memberCount, assets] = await Promise.all([
      Branch.countDocuments({ repository: r._id }),
      Commit.countDocuments({ repository: r._id }),
      RepositoryMember.countDocuments({ repository: r._id }),
      Asset.find({ repository: r._id, isDeleted: false, branch: defaultBranch })
        .select('trackName category recordType activeTakeId takes.takeId takes.label takes.audioUrl takes.duration takes.isDeleted takes.waveformData')
        .sort({ updatedAt: -1 })
        .limit(8)
    ]);

    let previewAudioUrl = '';
    let previewLabel = '';
    let previewDuration = 0;
    let previewWaveform = [];

    // Prefer full 'song' record, else any track with a valid non-deleted take
    const sortedAssets = [...assets].sort((a, b) => (a.recordType === 'song' ? -1 : b.recordType === 'song' ? 1 : 0));
    for (const a of sortedAssets) {
      const validTakes = (a.takes || []).filter(t => !t.isDeleted && t.audioUrl);
      const chosen = validTakes.find(t => t.takeId === a.activeTakeId) || validTakes[validTakes.length - 1];
      if (chosen) {
        previewAudioUrl = chosen.audioUrl;
        previewLabel = `${a.trackName}${chosen.label ? ` — ${chosen.label}` : ''}`;
        previewDuration = chosen.duration || 0;
        previewWaveform = chosen.waveformData || [];
        break;
      }
    }

    const starredBy = (r.starredBy || []).map(id => id.toString());
    return {
      ...r,
      branchCount,
      commitCount,
      memberCount: memberCount + 1,
      stemCount: assets.length,
      starCount: starredBy.length,
      isStarred: currentUserId ? starredBy.includes(currentUserId.toString()) : false,
      forkCount: r.forkCount || 0,
      previewAudioUrl,
      previewLabel,
      previewDuration,
      previewWaveform
    };
  }));
}

// List repositories for current user (owned + member + optional search/genre/pagination)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const q = req.query.q ? req.query.q.trim() : '';
    const genre = req.query.genre ? req.query.genre.trim() : '';

    const ownedRepos = await SongRepository.find({ owner: req.user._id, isArchived: false })
      .populate('owner', 'username displayName primaryRole avatar')
      .populate({ path: 'forkedFrom', select: 'name slug owner', populate: { path: 'owner', select: 'username' } })
      .sort({ isPinned: -1, updatedAt: -1 });

    const memberships = await RepositoryMember.find({ user: req.user._id })
      .populate({
        path: 'repository',
        populate: [
          { path: 'owner', select: 'username displayName primaryRole avatar' },
          { path: 'forkedFrom', select: 'name slug owner', populate: { path: 'owner', select: 'username' } }
        ]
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

// Public discovery endpoint with rich matching filters (instrument, genre, key, BPM, openToCollaborate, sort)
router.get('/public/discover', optionalAuth, async (req, res) => {
  try {
    const q = req.query.q ? req.query.q.trim() : '';
    const genre = req.query.genre ? req.query.genre.trim() : '';
    const key = req.query.key ? req.query.key.trim() : '';
    const instrument = req.query.instrument ? req.query.instrument.trim() : '';
    const minBpm = req.query.minBpm !== undefined && req.query.minBpm !== '' ? Number(req.query.minBpm) : null;
    const maxBpm = req.query.maxBpm !== undefined && req.query.maxBpm !== '' ? Number(req.query.maxBpm) : null;
    const openToCollaborate = req.query.openToCollaborate;
    const sort = req.query.sort || 'recent';

    const baseFilter = { visibility: 'public', isArchived: false };
    const andClauses = [];

    if (genre && genre.toLowerCase() !== 'all') {
      andClauses.push({ genre: new RegExp(escapeRegex(genre), 'i') });
    }
    if (key && key.toLowerCase() !== 'all') {
      andClauses.push({ keySignature: new RegExp(`^${escapeRegex(key)}$`, 'i') });
    }
    if (minBpm !== null && Number.isFinite(minBpm)) {
      andClauses.push({ bpm: { $gte: minBpm } });
    }
    if (maxBpm !== null && Number.isFinite(maxBpm)) {
      andClauses.push({ bpm: { $lte: maxBpm } });
    }
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      const matchingOwners = await User.find({
        $or: [{ username: rx }, { displayName: rx }, { primaryRole: rx }, { instruments: rx }]
      }).select('_id');
      andClauses.push({
        $or: [
          { name: rx },
          { genre: rx },
          { description: rx },
          { keySignature: rx },
          { tags: rx },
          { lookingFor: rx },
          { owner: { $in: matchingOwners.map(o => o._id) } }
        ]
      });
    }

    if (andClauses.length > 0) baseFilter.$and = andClauses;

    const allPublicReposForFacets = await SongRepository.find({ visibility: 'public', isArchived: false })
      .populate('owner', 'username displayName primaryRole instruments openToCollaborate')
      .select('genre keySignature bpm lookingFor owner');

    const facetGenres = [...new Set(allPublicReposForFacets.map(r => r.genre).filter(Boolean))].sort();
    const facetKeys = [...new Set(allPublicReposForFacets.map(r => r.keySignature).filter(Boolean))].sort();
    const facetInstruments = [...new Set(
      allPublicReposForFacets.flatMap(r => [
        ...(r.lookingFor || []),
        ...((r.owner && r.owner.instruments) || [])
      ]).filter(Boolean)
    )].sort();

    let repos = await SongRepository.find(baseFilter)
      .populate('owner', 'username displayName primaryRole instruments openToCollaborate location avatar')
      .populate({
        path: 'forkedFrom',
        select: 'name slug owner',
        populate: { path: 'owner', select: 'username' }
      })
      .sort({ updatedAt: -1 })
      .limit(60);

    // Filter on owner availability and instrument/role matching
    if (openToCollaborate === 'true') {
      repos = repos.filter(r => r.collaborationStatus !== 'closed' && (!r.owner || r.owner.openToCollaborate !== false));
    }
    if (instrument && instrument.toLowerCase() !== 'all') {
      const rx = new RegExp(escapeRegex(instrument), 'i');
      repos = repos.filter(r =>
        (r.lookingFor || []).some(lf => rx.test(lf)) ||
        (r.owner?.instruments || []).some(i => rx.test(i)) ||
        rx.test(r.owner?.primaryRole || '')
      );
    }

    let enriched = await attachRepoPortfolioMeta(repos, req.user?._id || null);

    if (sort === 'stars') enriched.sort((a, b) => (b.starCount || 0) - (a.starCount || 0));
    else if (sort === 'forks') enriched.sort((a, b) => (b.forkCount || 0) - (a.forkCount || 0));
    else if (sort === 'bpm_asc') enriched.sort((a, b) => (a.bpm || 0) - (b.bpm || 0));
    else if (sort === 'bpm_desc') enriched.sort((a, b) => (b.bpm || 0) - (a.bpm || 0));

    const musicianFilter = {};
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      musicianFilter.$or = [{ username: rx }, { displayName: rx }, { primaryRole: rx }, { instruments: rx }];
    }
    if (openToCollaborate === 'true') {
      musicianFilter.openToCollaborate = { $ne: false };
    }
    const musicians = await User.find(musicianFilter)
      .select('username displayName primaryRole instruments bio openToCollaborate location avatar')
      .limit(12);

    res.json({
      repositories: enriched,
      musicians,
      facets: {
        genres: facetGenres,
        keys: facetKeys,
        instruments: facetInstruments
      }
    });
  } catch (err) {
    console.error('Discover error:', err);
    res.status(500).json({ error: 'Failed to fetch public catalog.' });
  }
});

// Collaboration requests inbox (incoming for my repos & outgoing sent by me)
router.get('/collab-requests/mine', authenticateToken, async (req, res) => {
  try {
    const [incoming, outgoing] = await Promise.all([
      CollabRequest.find({ recipient: req.user._id })
        .populate('repository', 'name slug genre bpm keySignature visibility')
        .populate('requester', 'username displayName primaryRole instruments avatar')
        .sort({ createdAt: -1 })
        .limit(50),
      CollabRequest.find({ requester: req.user._id })
        .populate('repository', 'name slug genre bpm keySignature visibility')
        .populate('recipient', 'username displayName primaryRole avatar')
        .sort({ createdAt: -1 })
        .limit(50)
    ]);
    res.json({ incoming, outgoing });
  } catch {
    res.status(500).json({ error: 'Failed to load collaboration requests.' });
  }
});

// Respond to an incoming collaboration request (accept / decline)
router.post('/collab-requests/:requestId/respond', authenticateToken, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.requestId)) {
      return res.status(400).json({ error: 'Invalid request ID.' });
    }
    const { action, memberRole } = req.body;
    if (!['accept', 'decline'].includes(action)) {
      return res.status(400).json({ error: 'Action must be "accept" or "decline".' });
    }

    const collabReq = await CollabRequest.findById(req.params.requestId).populate('repository requester');
    if (!collabReq) {
      return res.status(404).json({ error: 'Collaboration request not found.' });
    }
    if (collabReq.recipient.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the repository owner can respond to this request.' });
    }
    if (collabReq.status !== 'pending') {
      return res.status(400).json({ error: `This request has already been ${collabReq.status}.` });
    }

    collabReq.status = action === 'accept' ? 'accepted' : 'declined';
    collabReq.respondedAt = new Date();
    await collabReq.save();

    if (action === 'accept' && collabReq.repository) {
      const allowedRoles = ['maintainer', 'contributor', 'reviewer', 'viewer'];
      const cleanRole = allowedRoles.includes(memberRole) ? memberRole : 'contributor';
      const existingMember = await RepositoryMember.findOne({
        repository: collabReq.repository._id,
        user: collabReq.requester._id
      });
      if (!existingMember) {
        await new RepositoryMember({
          repository: collabReq.repository._id,
          user: collabReq.requester._id,
          role: cleanRole,
          instrumentRole: collabReq.roleRequested || collabReq.requester.primaryRole || 'Collaborator',
          invitedBy: req.user._id
        }).save();
      }

      await new AuditLog({
        repository: collabReq.repository._id,
        user: req.user._id,
        action: 'COLLAB_REQUEST_ACCEPTED',
        details: `Accepted collaboration request from @${collabReq.requester.username} as ${cleanRole} (${collabReq.roleRequested}).`
      }).save();
    }

    const notif = await new Notification({
      recipient: collabReq.requester._id,
      sender: req.user._id,
      repository: collabReq.repository?._id,
      type: action === 'accept' ? 'collab_accepted' : 'collab_declined',
      title: action === 'accept'
        ? `Collab accepted: ${collabReq.repository?.name}`
        : `Collab declined: ${collabReq.repository?.name}`,
      message: action === 'accept'
        ? `@${req.user.username} accepted your request to join as ${collabReq.roleRequested}.`
        : `@${req.user.username} declined your collaboration request on ${collabReq.repository?.name}.`,
      link: collabReq.repository ? `/${collabReq.repository.slug}` : ''
    }).save();

    if (req.io) {
      req.io.to(`user:${collabReq.requester._id.toString()}`).emit('notification_new', notif);
    }

    res.json({ request: collabReq, message: `Request ${collabReq.status}.` });
  } catch (err) {
    console.error('Respond collab request error:', err);
    res.status(500).json({ error: 'Failed to respond to collaboration request.' });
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

// Create a new song repository (supports optional starter template tracks & full project metadata!)
router.post('/', authenticateToken, async (req, res) => {
  try {
    const {
      name, description, genre, bpm, keySignature, timeSignature, visibility, mood,
      templateTracks, collaborationStatus, collaborationType, collaborationDescription,
      collaborationDeadline, language, downloadPermission, remixPermission, isDraft,
      tags, lookingFor
    } = req.body;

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

    const cleanBpm = bpm !== undefined && bpm !== '' && bpm !== null
      ? Math.max(20, Math.min(300, Number(bpm) || 120))
      : null;
    const cleanVisibility = ['public', 'private', 'unlisted'].includes(visibility) ? visibility : 'public';
    const cleanCollabStatus = ['open', 'invite_only', 'closed', 'completed'].includes(collaborationStatus) ? collaborationStatus : 'open';
    const cleanCollabType = ['free', 'paid', 'revenue_share', 'negotiable'].includes(collaborationType) ? collaborationType : 'free';
    const cleanDownload = ['public', 'members', 'none'].includes(downloadPermission) ? downloadPermission : 'members';
    const cleanRemix = ['public', 'members', 'none'].includes(remixPermission) ? remixPermission : 'public';

    const cleanLookingFor = Array.isArray(lookingFor)
      ? lookingFor.map(s => String(s).trim().slice(0, 40)).filter(Boolean).slice(0, 10)
      : (typeof lookingFor === 'string' ? lookingFor.split(',').map(s => s.trim()).filter(Boolean).slice(0, 10) : []);

    const cleanTags = Array.isArray(tags)
      ? tags.map(s => String(s).trim().slice(0, 30)).filter(Boolean).slice(0, 12)
      : (typeof tags === 'string' ? tags.split(',').map(s => s.trim()).filter(Boolean).slice(0, 12) : []);

    const repo = new SongRepository({
      name: name.trim().slice(0, 100),
      slug,
      description: (description || '').trim().slice(0, 1000),
      genre: (genre || 'Alternative Rock').trim().slice(0, 60),
      language: (language || '').trim().slice(0, 40),
      bpm: cleanBpm,
      keySignature: (keySignature || '').trim().slice(0, 30),
      timeSignature: (timeSignature || '4/4').trim().slice(0, 10),
      mood: (mood || '').trim().slice(0, 60),
      tags: cleanTags,
      visibility: cleanVisibility,
      isDraft: Boolean(isDraft),
      collaborationStatus: cleanCollabStatus,
      collaborationType: cleanCollabType,
      collaborationDescription: (collaborationDescription || '').trim().slice(0, 1000),
      collaborationDeadline: collaborationDeadline ? new Date(collaborationDeadline) : null,
      downloadPermission: cleanDownload,
      remixPermission: cleanRemix,
      lookingFor: cleanLookingFor,
      credits: [{
        user: req.user._id,
        name: req.user.displayName || req.user.username,
        role: 'Original Creator',
        contribution: 'Project initialized',
        confirmed: true,
        confirmedAt: new Date()
      }],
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
    const targetUser = await User.findOne({ username }).select(
      'username displayName primaryRole roles skills instruments genres languages software yearsExperience collaborationType bio openToCollaborate location avatar coverImage socialLinks followers following createdAt'
    );
    if (!targetUser) {
      return res.status(404).json({ error: `Musician @${username} not found.` });
    }

    let isFollowing = false;
    let isSaved = false;
    if (req.user) {
      const me = await User.findById(req.user._id).select('following savedArtists');
      isFollowing = (me?.following || []).some(id => id.toString() === targetUser._id.toString());
      isSaved = (me?.savedArtists || []).some(id => id.toString() === targetUser._id.toString());
    }

    const isSelf = req.user && req.user._id.toString() === targetUser._id.toString();

    const repoQuery = { owner: targetUser._id, isArchived: false };
    if (!isSelf) repoQuery.visibility = 'public';

    const repos = await SongRepository.find(repoQuery)
      .populate('owner', 'username displayName primaryRole instruments openToCollaborate location avatar')
      .populate({
        path: 'forkedFrom',
        select: 'name slug owner',
        populate: { path: 'owner', select: 'username' }
      })
      .sort({ isPinned: -1, updatedAt: -1 });

    const reposWithStats = await attachRepoPortfolioMeta(repos, req.user?._id || null);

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
      .limit(10);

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
    const keysSet = new Set();
    reposWithStats.forEach(r => {
      if (r.genre) genresSet.add(r.genre);
      if (r.keySignature) keysSet.add(r.keySignature);
    });

    const totalStemsRecorded = await Asset.countDocuments({
      repository: { $in: isSelf ? reposWithStats.map(r => r._id) : publicRepoIds },
      isDeleted: false,
      'takes.uploadedBy': targetUser._id
    });

    res.json({
      user: {
        ...targetUser.toObject(),
        openToCollaborate: targetUser.openToCollaborate !== false,
        followersCount: (targetUser.followers || []).length,
        followingCount: (targetUser.following || []).length,
        isFollowing,
        isSaved
      },
      repositories: reposWithStats,
      contributions: contributedRepos,
      sampleTakes,
      stats: {
        totalSongs: reposWithStats.length,
        totalCollaborations: contributedRepos.length,
        totalStemsRecorded,
        genres: Array.from(genresSet),
        keys: Array.from(keysSet)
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
      .populate('owner', 'username displayName primaryRole instruments openToCollaborate avatar')
      .populate({
        path: 'forkedFrom',
        select: 'name slug owner',
        populate: { path: 'owner', select: 'username displayName' }
      });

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

// Update repository settings (requires maintainer or owner; visibility, isPinned & protectedBranches are owner-only)
router.put('/:id', authenticateToken, requireRepoRole('maintainer'), async (req, res) => {
  try {
    const {
      name,
      description,
      genre,
      bpm,
      keySignature,
      timeSignature,
      status,
      visibility,
      isPinned,
      collaborationStatus,
      lookingFor,
      protectedBranches,
      mood
    } = req.body;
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

    if (collaborationStatus && ['open', 'invite_only', 'closed', 'completed'].includes(collaborationStatus)) {
      repo.collaborationStatus = collaborationStatus;
    }
    if (req.body.collaborationType && ['free', 'paid', 'revenue_share', 'negotiable'].includes(req.body.collaborationType)) {
      repo.collaborationType = req.body.collaborationType;
    }
    if (req.body.downloadPermission && ['public', 'members', 'none'].includes(req.body.downloadPermission)) {
      repo.downloadPermission = req.body.downloadPermission;
    }
    if (req.body.remixPermission && ['public', 'members', 'none'].includes(req.body.remixPermission)) {
      repo.remixPermission = req.body.remixPermission;
    }
    if (req.body.language !== undefined) {
      repo.language = String(req.body.language).trim().slice(0, 40);
    }
    if (req.body.isDraft !== undefined) {
      repo.isDraft = Boolean(req.body.isDraft);
    }
    if (Array.isArray(lookingFor)) {
      repo.lookingFor = lookingFor.map(s => String(s).trim().slice(0, 40)).filter(Boolean).slice(0, 10);
    }

    if (isPinned !== undefined) {
      if (req.repoRole !== 'owner') {
        return res.status(403).json({ error: 'Only the repository owner can pin or unpin repositories.' });
      }
      if (Boolean(isPinned) && !repo.isPinned) {
        const pinnedCount = await SongRepository.countDocuments({ owner: repo.owner, isPinned: true, isArchived: false });
        if (pinnedCount >= 6) {
          return res.status(400).json({ error: 'You can pin up to 6 repositories on your profile.' });
        }
      }
      repo.isPinned = Boolean(isPinned);
    }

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

// Fork a public song repository into the current user's account
router.post('/:id/fork', authenticateToken, requireRepoRole('viewer'), async (req, res) => {
  try {
    const sourceRepo = req.repository;
    const baseSlug = `${sourceRepo.slug}-fork`.replace(/[^a-z0-9-]+/g, '-').replace(/(^-|-$)/g, '');
    let slug = baseSlug || 'forked-song';
    let counter = 1;
    while (await SongRepository.findOne({ owner: req.user._id, slug })) {
      slug = `${baseSlug}-${counter++}`;
    }

    const forkedRepo = new SongRepository({
      name: sourceRepo.name,
      slug,
      description: sourceRepo.description,
      genre: sourceRepo.genre,
      bpm: sourceRepo.bpm,
      keySignature: sourceRepo.keySignature,
      timeSignature: sourceRepo.timeSignature,
      mood: sourceRepo.mood,
      tags: [...(sourceRepo.tags || [])],
      lookingFor: [...(sourceRepo.lookingFor || [])],
      status: sourceRepo.status,
      visibility: 'public',
      collaborationStatus: 'open',
      owner: req.user._id,
      defaultBranch: 'main',
      protectedBranches: ['main'],
      forkedFrom: sourceRepo._id
    });
    await forkedRepo.save();

    const defaultBranch = sourceRepo.defaultBranch || 'main';
    const [sourceLyrics, sourceAssets] = await Promise.all([
      LyricsDocument.findOne({ repository: sourceRepo._id, branch: defaultBranch }),
      Asset.find({ repository: sourceRepo._id, branch: defaultBranch, isDeleted: false })
    ]);

    const rawText = sourceLyrics?.rawText || '[Intro]\n\n[Verse 1]\n\n[Chorus]\n\n[Outro]';
    const snapshotTracks = [];

    for (const asset of sourceAssets) {
      const clonedTakes = (asset.takes || []).filter(t => !t.isDeleted).map(t => ({
        takeId: t.takeId,
        takeNumber: t.takeNumber,
        label: t.label,
        audioUrl: t.audioUrl,
        originalFileName: t.originalFileName,
        fileHash: t.fileHash,
        duration: t.duration,
        sampleRate: t.sampleRate,
        fileSize: t.fileSize,
        mimeType: t.mimeType,
        waveformData: t.waveformData,
        uploadedBy: t.uploadedBy,
        notes: t.notes,
        isDeleted: false,
        createdAt: t.createdAt
      }));

      await new Asset({
        repository: forkedRepo._id,
        branch: 'main',
        trackName: asset.trackName,
        category: asset.category,
        recordType: asset.recordType,
        artistName: asset.artistName,
        genre: asset.genre,
        description: asset.description,
        activeTakeId: asset.activeTakeId,
        volume: asset.volume,
        pan: asset.pan,
        takes: clonedTakes
      }).save();

      const activeTake = clonedTakes.find(t => t.takeId === asset.activeTakeId) || clonedTakes[clonedTakes.length - 1];
      if (activeTake) {
        snapshotTracks.push({
          trackName: asset.trackName,
          category: asset.category,
          takeId: activeTake.takeId,
          takeNumber: activeTake.takeNumber,
          label: activeTake.label,
          audioUrl: activeTake.audioUrl,
          duration: activeTake.duration
        });
      }
    }

    const forkCommit = await new Commit({
      repository: forkedRepo._id,
      branch: 'main',
      commitHash: crypto.randomBytes(4).toString('hex'),
      message: `Forked from ${sourceRepo.name} (${defaultBranch})`,
      author: req.user._id,
      snapshot: {
        lyrics: {
          content: rawText,
          sections: (sourceLyrics?.sections || []).map(s => ({
            id: s.sectionId,
            label: s.label,
            lines: (s.lines || []).map(l => l.text)
          })),
          version: 1
        },
        tracks: snapshotTracks
      },
      changes: { lyricsChanged: true, addedTakes: [] }
    }).save();

    await new Branch({
      repository: forkedRepo._id,
      name: 'main',
      headCommit: forkCommit._id,
      isProtected: true,
      createdBy: req.user._id
    }).save();

    await new LyricsDocument({
      repository: forkedRepo._id,
      branch: 'main',
      title: `${forkedRepo.name} - Lyrics`,
      rawText,
      sections: sourceLyrics?.sections || [],
      version: 1,
      draft: {
        rawText,
        lastEditedBy: req.user._id,
        lastSavedAt: new Date()
      },
      publishedCommitId: forkCommit._id
    }).save();

    // Update fork count on source repo
    sourceRepo.forkCount = (sourceRepo.forkCount || 0) + 1;
    await sourceRepo.save();

    await new AuditLog({
      repository: forkedRepo._id,
      user: req.user._id,
      action: 'REPO_FORKED',
      details: `Forked "${sourceRepo.name}" from original repository.`
    }).save();

    if (sourceRepo.owner.toString() !== req.user._id.toString()) {
      const notif = await new Notification({
        recipient: sourceRepo.owner,
        sender: req.user._id,
        repository: sourceRepo._id,
        type: 'repo_forked',
        title: `${sourceRepo.name} was forked`,
        message: `@${req.user.username} forked your song repository "${sourceRepo.name}".`,
        link: `/${forkedRepo.slug}`
      }).save();
      if (req.io) {
        req.io.to(`user:${sourceRepo.owner.toString()}`).emit('notification_new', notif);
      }
    }

    await forkedRepo.populate('owner', 'username displayName primaryRole avatar');
    await forkedRepo.populate({
      path: 'forkedFrom',
      select: 'name slug owner',
      populate: { path: 'owner', select: 'username' }
    });

    res.status(201).json({
      repository: {
        ...forkedRepo.toObject(),
        myRole: 'owner',
        starCount: 0,
        isStarred: false
      },
      message: `Forked "${sourceRepo.name}" to your studio!`
    });
  } catch (err) {
    console.error('Fork repo error:', err);
    res.status(500).json({ error: 'Failed to fork repository.' });
  }
});

// Request to collaborate on a public song repository
router.post('/:id/collab-requests', authenticateToken, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid repository ID.' });
    }
    const repo = await SongRepository.findById(req.params.id);
    if (!repo || repo.isArchived) {
      return res.status(404).json({ error: 'Song repository not found.' });
    }
    if (repo.visibility === 'private') {
      return res.status(403).json({ error: 'Cannot request collaboration on a private repository.' });
    }
    if (repo.owner.toString() === req.user._id.toString()) {
      return res.status(400).json({ error: 'You already own this repository.' });
    }

    const existingMember = await RepositoryMember.findOne({ repository: repo._id, user: req.user._id });
    if (existingMember) {
      return res.status(409).json({ error: 'You are already a collaborator on this repository.' });
    }

    const existingPending = await CollabRequest.findOne({
      repository: repo._id,
      requester: req.user._id,
      status: 'pending'
    });
    if (existingPending) {
      return res.status(409).json({ error: 'You already have a pending collaboration request for this song.' });
    }

    const roleRequested = String(req.body.roleRequested || req.user.primaryRole || 'Collaborator').trim().slice(0, 60);
    const message = String(req.body.message || '').trim().slice(0, 500);

    const collabReq = await new CollabRequest({
      repository: repo._id,
      recipient: repo.owner,
      requester: req.user._id,
      roleRequested,
      message,
      status: 'pending'
    }).save();

    const notif = await new Notification({
      recipient: repo.owner,
      sender: req.user._id,
      repository: repo._id,
      type: 'collab_request',
      title: `Collab request: ${repo.name}`,
      message: `@${req.user.username} wants to contribute as ${roleRequested}${message ? ` — "${message.slice(0, 90)}"` : ''}.`,
      link: `/${repo.slug}`
    }).save();

    if (req.io) {
      req.io.to(`user:${repo.owner.toString()}`).emit('notification_new', notif);
    }

    await new AuditLog({
      repository: repo._id,
      user: req.user._id,
      action: 'COLLAB_REQUEST_SENT',
      details: `@${req.user.username} requested to collaborate as ${roleRequested}.`
    }).save();

    res.status(201).json({ request: collabReq, message: 'Collaboration request sent!' });
  } catch (err) {
    console.error('Collab request error:', err);
    res.status(500).json({ error: 'Failed to submit collaboration request.' });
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
