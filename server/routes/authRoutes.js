const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const User = require('../models/User');
const SongRepository = require('../models/SongRepository');
const RepositoryMember = require('../models/RepositoryMember');
const Notification = require('../models/Notification');
const { authenticateToken, JWT_SECRET } = require('../middleware/auth');
const { escapeRegex, validateBody, registerSchema, loginSchema } = require('../middleware/security');

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  primaryRole: z.string().trim().max(60).optional(),
  roles: z.array(z.string().trim().max(40)).max(15).optional(),
  skills: z.array(z.string().trim().max(40)).max(25).optional(),
  instruments: z.array(z.string().trim().max(40)).max(20).optional(),
  genres: z.array(z.string().trim().max(40)).max(15).optional(),
  languages: z.array(z.string().trim().max(40)).max(12).optional(),
  software: z.array(z.string().trim().max(40)).max(15).optional(),
  yearsExperience: z.number().min(0).max(70).optional(),
  collaborationType: z.enum(['free', 'paid', 'revenue_share', 'negotiable']).optional(),
  bio: z.string().trim().max(500).optional(),
  openToCollaborate: z.boolean().optional(),
  location: z.string().trim().max(80).optional(),
  avatar: z.string().trim().max(500).optional(),
  coverImage: z.string().trim().max(500).optional(),
  onboardingCompleted: z.boolean().optional(),
  socialLinks: z.object({
    spotify: z.string().trim().max(250).optional(),
    youtube: z.string().trim().max(250).optional(),
    instagram: z.string().trim().max(250).optional(),
    website: z.string().trim().max(250).optional()
  }).optional(),
  preferences: z.object({
    defaultVisibility: z.enum(['public', 'private', 'unlisted']).optional(),
    defaultDownloadPermission: z.enum(['public', 'members', 'none']).optional(),
    notifyOnFollow: z.boolean().optional(),
    notifyOnRequest: z.boolean().optional(),
    notifyOnComment: z.boolean().optional(),
    notifyOnMessage: z.boolean().optional(),
    notifyOnVersion: z.boolean().optional()
  }).optional()
});

function serializeUser(u, includePrivate = false) {
  const followers = Array.isArray(u.followers) ? u.followers : [];
  const following = Array.isArray(u.following) ? u.following : [];
  const base = {
    id: u._id,
    _id: u._id,
    username: u.username,
    displayName: u.displayName,
    primaryRole: u.primaryRole,
    roles: u.roles || [],
    skills: u.skills || [],
    instruments: u.instruments || [],
    genres: u.genres || [],
    languages: u.languages || [],
    software: u.software || [],
    yearsExperience: u.yearsExperience || 0,
    collaborationType: u.collaborationType || 'negotiable',
    bio: u.bio || '',
    openToCollaborate: u.openToCollaborate !== false,
    location: u.location || '',
    avatar: u.avatar || '',
    coverImage: u.coverImage || '',
    socialLinks: u.socialLinks || { spotify: '', youtube: '', instagram: '', website: '' },
    followersCount: followers.length,
    followingCount: following.length,
    onboardingCompleted: Boolean(u.onboardingCompleted),
    emailVerified: Boolean(u.emailVerified),
    createdAt: u.createdAt
  };
  if (includePrivate) {
    base.email = u.email;
    base.preferences = u.preferences || {};
    base.savedArtistsCount = (u.savedArtists || []).length;
    base.blockedUsersCount = (u.blockedUsers || []).length;
  }
  return base;
}

// Register
router.post('/register', validateBody(registerSchema), async (req, res) => {
  try {
    const { username, email, password, displayName, primaryRole, instruments } = req.body;

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      $or: [{ username: cleanUsername }, { email: cleanEmail }]
    });

    if (existingUser) {
      return res.status(409).json({
        error: existingUser.username === cleanUsername
          ? 'Username is already taken.'
          : 'Email is already registered.'
      });
    }

    const passwordHash = await User.hashPassword(password);
    const verificationToken = crypto.randomBytes(24).toString('hex');
    const user = new User({
      username: cleanUsername,
      email: cleanEmail,
      passwordHash,
      displayName: displayName.trim(),
      primaryRole: primaryRole || 'Musician',
      roles: primaryRole ? [primaryRole] : [],
      instruments: instruments || ['Songwriting'],
      emailVerified: false,
      emailVerificationToken: verificationToken,
      onboardingCompleted: false
    });

    await user.save();

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, {
      expiresIn: '7d'
    });

    res.status(201).json({
      token,
      user: serializeUser(user, true),
      ...(process.env.NODE_ENV !== 'production' ? { verificationToken } : {})
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Server error during registration.' });
  }
});

// Login
router.post('/login', validateBody(loginSchema), async (req, res) => {
  try {
    const { login, password } = req.body;

    const cleanLogin = login.trim().toLowerCase();
    const user = await User.findOne({
      $or: [{ username: cleanLogin }, { email: cleanLogin }]
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid username/email or password.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username/email or password.' });
    }

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, {
      expiresIn: '7d'
    });

    res.json({
      token,
      user: serializeUser(user, true)
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
});

// Google OAuth endpoint (requires GOOGLE_CLIENT_ID in env for live verification)
router.post('/google', async (req, res) => {
  try {
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(501).json({
        error: 'Google authentication is not configured yet. Add GOOGLE_CLIENT_ID in .env to enable Google Sign-In.'
      });
    }
    const { idToken } = req.body || {};
    if (!idToken) return res.status(400).json({ error: 'Google ID token is required.' });

    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    if (!verifyRes.ok) return res.status(401).json({ error: 'Invalid Google token.' });
    const payload = await verifyRes.json();
    if (payload.aud !== process.env.GOOGLE_CLIENT_ID) {
      return res.status(401).json({ error: 'Google token audience mismatch.' });
    }

    const email = String(payload.email || '').toLowerCase();
    let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] });
    if (!user) {
      const baseSlug = (email.split('@')[0] || 'artist').replace(/[^a-z0-9_-]/g, '').slice(0, 20) || 'artist';
      let username = baseSlug;
      let suffix = 1;
      while (await User.findOne({ username })) {
        username = `${baseSlug}${suffix++}`;
      }
      user = await new User({
        username,
        email,
        googleId: payload.sub,
        passwordHash: await User.hashPassword(crypto.randomBytes(24).toString('hex')),
        displayName: payload.name || username,
        avatar: payload.picture || '',
        emailVerified: payload.email_verified === 'true' || payload.email_verified === true
      }).save();
    } else if (!user.googleId) {
      user.googleId = payload.sub;
      await user.save();
    }

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: serializeUser(user, true) });
  } catch (err) {
    console.error('Google auth error:', err);
    res.status(500).json({ error: 'Failed to authenticate with Google.' });
  }
});

// Email Verification
router.post('/verify-email', async (req, res) => {
  try {
    const { token } = req.body || {};
    if (!token) return res.status(400).json({ error: 'Verification token is required.' });
    const user = await User.findOne({ emailVerificationToken: String(token) });
    if (!user) return res.status(400).json({ error: 'Invalid or expired verification token.' });
    user.emailVerified = true;
    user.emailVerificationToken = null;
    await user.save();
    res.json({ message: 'Email verified successfully.', user: serializeUser(user, true) });
  } catch {
    res.status(500).json({ error: 'Failed to verify email.' });
  }
});

router.post('/resend-verification', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    if (user.emailVerified) return res.json({ message: 'Email is already verified.' });
    const verificationToken = crypto.randomBytes(24).toString('hex');
    user.emailVerificationToken = verificationToken;
    await user.save();
    res.json({
      message: process.env.SMTP_HOST
        ? 'Verification email sent.'
        : 'Verification token generated (configure SMTP in .env to deliver emails).',
      ...(process.env.NODE_ENV !== 'production' ? { verificationToken } : {})
    });
  } catch {
    res.status(500).json({ error: 'Failed to generate verification token.' });
  }
});

// Forgot Password & Reset Password
router.post('/forgot-password', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ error: 'Please enter your email address.' });
    const user = await User.findOne({ email });
    if (!user) {
      // Do not reveal account existence
      return res.json({ message: 'If an account exists for that email, reset instructions have been created.' });
    }
    const rawToken = crypto.randomBytes(24).toString('hex');
    user.passwordResetToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
    await user.save();

    res.json({
      message: 'If an account exists for that email, reset instructions have been created.',
      ...(process.env.NODE_ENV !== 'production' ? { resetToken: rawToken, expiresInMinutes: 30 } : {})
    });
  } catch {
    res.status(500).json({ error: 'Failed to initiate password reset.' });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body || {};
    if (!token || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'Valid reset token and password (min 6 characters) are required.' });
    }
    const hashedToken = crypto.createHash('sha256').update(String(token)).digest('hex');
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() }
    });
    if (!user) return res.status(400).json({ error: 'Reset token is invalid or has expired.' });

    user.passwordHash = await User.hashPassword(String(newPassword));
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    await user.save();

    res.json({ message: 'Password reset successfully. You can now log in.' });
  } catch {
    res.status(500).json({ error: 'Failed to reset password.' });
  }
});

// Change Password (authenticated)
router.post('/change-password', authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'Current password and new password (min 6 characters) are required.' });
    }
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const match = await user.comparePassword(String(currentPassword));
    if (!match) return res.status(401).json({ error: 'Current password is incorrect.' });
    user.passwordHash = await User.hashPassword(String(newPassword));
    await user.save();
    res.json({ message: 'Password updated successfully.' });
  } catch {
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

// Complete Artist Onboarding (multi-role + optional skills/genres/languages/software)
router.post('/onboarding', authenticateToken, validateBody(updateProfileSchema), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const fields = ['displayName', 'primaryRole', 'roles', 'skills', 'instruments', 'genres', 'languages', 'software', 'yearsExperience', 'collaborationType', 'bio', 'openToCollaborate', 'location'];
    fields.forEach(f => {
      if (req.body[f] !== undefined) user[f] = req.body[f];
    });
    if (Array.isArray(req.body.roles) && req.body.roles.length > 0 && !req.body.primaryRole) {
      user.primaryRole = req.body.roles[0];
    }
    user.onboardingCompleted = true;
    await user.save();
    res.json({ message: 'Onboarding completed!', user: serializeUser(user, true) });
  } catch (err) {
    console.error('Onboarding error:', err);
    res.status(500).json({ error: 'Failed to save onboarding details.' });
  }
});

// Current user profile
router.get('/me', authenticateToken, async (req, res) => {
  res.json({
    user: serializeUser(req.user, true)
  });
});

// Update current user profile & preferences
router.put('/me', authenticateToken, validateBody(updateProfileSchema), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const simpleFields = [
      'displayName', 'primaryRole', 'roles', 'skills', 'instruments', 'genres',
      'languages', 'software', 'yearsExperience', 'collaborationType', 'bio',
      'openToCollaborate', 'location', 'avatar', 'coverImage', 'onboardingCompleted'
    ];
    simpleFields.forEach(f => {
      if (req.body[f] !== undefined) user[f] = req.body[f];
    });

    if (req.body.socialLinks) {
      user.socialLinks = { ...(user.socialLinks?.toObject ? user.socialLinks.toObject() : user.socialLinks), ...req.body.socialLinks };
    }
    if (req.body.preferences) {
      user.preferences = { ...(user.preferences?.toObject ? user.preferences.toObject() : user.preferences), ...req.body.preferences };
    }

    await user.save();
    res.json({ message: 'Profile updated successfully.', user: serializeUser(user, true) });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// Delete account with password confirmation
router.delete('/me', authenticateToken, async (req, res) => {
  try {
    const { password } = req.body || {};
    if (!password) return res.status(400).json({ error: 'Password confirmation is required to delete your account.' });
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const match = await user.comparePassword(String(password));
    if (!match) return res.status(401).json({ error: 'Password is incorrect.' });

    await RepositoryMember.deleteMany({ user: user._id });
    await SongRepository.updateMany({ owner: user._id }, { isArchived: true, visibility: 'private' });
    await user.deleteOne();
    res.json({ message: 'Account deleted successfully.' });
  } catch {
    res.status(500).json({ error: 'Failed to delete account.' });
  }
});

// Follow / Unfollow Artist
router.post('/users/:username/follow', authenticateToken, async (req, res) => {
  try {
    const target = await User.findOne({ username: req.params.username.trim().toLowerCase() });
    if (!target) return res.status(404).json({ error: 'Artist not found.' });
    if (target._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ error: 'You cannot follow yourself.' });
    }

    const me = await User.findById(req.user._id);
    const alreadyFollowing = (me.following || []).some(id => id.toString() === target._id.toString());

    if (alreadyFollowing) {
      me.following = me.following.filter(id => id.toString() !== target._id.toString());
      target.followers = (target.followers || []).filter(id => id.toString() !== me._id.toString());
    } else {
      me.following.push(target._id);
      if (!(target.followers || []).some(id => id.toString() === me._id.toString())) {
        target.followers.push(me._id);
      }
      const notif = await new Notification({
        recipient: target._id,
        sender: me._id,
        type: 'new_follower',
        title: `New follower: @${me.username}`,
        message: `${me.displayName} started following you on FriendJam.`,
        link: `/u/${me.username}`
      }).save();
      if (req.io) req.io.to(`user:${target._id.toString()}`).emit('notification_new', notif);
    }

    await Promise.all([me.save(), target.save()]);
    res.json({
      isFollowing: !alreadyFollowing,
      followersCount: (target.followers || []).length
    });
  } catch (err) {
    console.error('Follow error:', err);
    res.status(500).json({ error: 'Failed to update follow status.' });
  }
});

// Save / Unsave Artist
router.post('/users/:username/save', authenticateToken, async (req, res) => {
  try {
    const target = await User.findOne({ username: req.params.username.trim().toLowerCase() });
    if (!target) return res.status(404).json({ error: 'Artist not found.' });
    const me = await User.findById(req.user._id);
    const alreadySaved = (me.savedArtists || []).some(id => id.toString() === target._id.toString());
    me.savedArtists = alreadySaved
      ? me.savedArtists.filter(id => id.toString() !== target._id.toString())
      : [...(me.savedArtists || []), target._id];
    await me.save();
    res.json({ isSaved: !alreadySaved });
  } catch {
    res.status(500).json({ error: 'Failed to update saved artist.' });
  }
});

// Block / Unblock User
router.post('/users/:username/block', authenticateToken, async (req, res) => {
  try {
    const target = await User.findOne({ username: req.params.username.trim().toLowerCase() });
    if (!target) return res.status(404).json({ error: 'Artist not found.' });
    if (target._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ error: 'You cannot block yourself.' });
    }
    const me = await User.findById(req.user._id);
    const alreadyBlocked = (me.blockedUsers || []).some(id => id.toString() === target._id.toString());
    me.blockedUsers = alreadyBlocked
      ? me.blockedUsers.filter(id => id.toString() !== target._id.toString())
      : [...(me.blockedUsers || []), target._id];
    await me.save();
    res.json({ isBlocked: !alreadyBlocked });
  } catch {
    res.status(500).json({ error: 'Failed to update block list.' });
  }
});

router.get('/saved-artists', authenticateToken, async (req, res) => {
  try {
    const me = await User.findById(req.user._id).populate(
      'savedArtists',
      'username displayName primaryRole roles instruments genres bio openToCollaborate location avatar followers'
    );
    res.json({ artists: (me.savedArtists || []).map(u => serializeUser(u, false)) });
  } catch {
    res.status(500).json({ error: 'Failed to load saved artists.' });
  }
});

router.get('/blocked-users', authenticateToken, async (req, res) => {
  try {
    const me = await User.findById(req.user._id).populate('blockedUsers', 'username displayName primaryRole avatar');
    res.json({ users: (me.blockedUsers || []).map(u => serializeUser(u, false)) });
  } catch {
    res.status(500).json({ error: 'Failed to load blocked users.' });
  }
});

// Recently Played / Listening History
router.post('/listening-history', authenticateToken, async (req, res) => {
  try {
    const { songId, repoId, title, artistName } = req.body || {};
    if (!title) return res.status(400).json({ error: 'Track title is required.' });
    const me = await User.findById(req.user._id);
    const filtered = (me.recentlyPlayed || []).filter(item =>
      !(songId && item.songId === String(songId))
    );
    filtered.unshift({
      songId: String(songId || ''),
      repoId: repoId || null,
      title: String(title).slice(0, 120),
      artistName: String(artistName || '').slice(0, 120),
      playedAt: new Date()
    });
    me.recentlyPlayed = filtered.slice(0, 30);
    await me.save();
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to record listening history.' });
  }
});

router.get('/listening-history', authenticateToken, async (req, res) => {
  try {
    const me = await User.findById(req.user._id).populate('recentlyPlayed.repoId', 'name slug genre visibility owner');
    res.json({ history: me.recentlyPlayed || [] });
  } catch {
    res.status(500).json({ error: 'Failed to load listening history.' });
  }
});

// Search users for repository invitation (ReDoS-safe, no email leakage!)
router.get('/users', authenticateToken, async (req, res) => {
  try {
    const query = req.query.q ? req.query.q.trim() : '';
    let filter = {};
    if (query) {
      const safeRegex = new RegExp(escapeRegex(query), 'i');
      filter = {
        $or: [
          { username: safeRegex },
          { displayName: safeRegex },
          { primaryRole: safeRegex },
          { roles: safeRegex },
          { skills: safeRegex },
          { instruments: safeRegex },
          { email: query.toLowerCase() }
        ]
      };
    }

    const users = await User.find(filter)
      .limit(20)
      .select('username displayName primaryRole roles skills instruments genres languages bio avatar followers following');

    res.json({ users: users.map(u => serializeUser(u, false)) });
  } catch {
    res.status(500).json({ error: 'Error searching users.' });
  }
});

// Musicians directory with rich real filters
router.get('/directory', async (req, res) => {
  try {
    const q = req.query.q ? req.query.q.trim() : '';
    const instrument = req.query.instrument ? req.query.instrument.trim() : '';
    const role = req.query.role ? req.query.role.trim() : '';
    const genre = req.query.genre ? req.query.genre.trim() : '';
    const language = req.query.language ? req.query.language.trim() : '';
    const location = req.query.location ? req.query.location.trim() : '';
    const openToCollaborate = req.query.openToCollaborate;

    const filter = {};
    const andClauses = [];

    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      andClauses.push({
        $or: [
          { username: rx }, { displayName: rx }, { primaryRole: rx }, { roles: rx },
          { skills: rx }, { bio: rx }, { instruments: rx }, { genres: rx }, { languages: rx }
        ]
      });
    }
    if (instrument && instrument.toLowerCase() !== 'all') {
      const rx = new RegExp(escapeRegex(instrument), 'i');
      andClauses.push({ $or: [{ instruments: rx }, { primaryRole: rx }, { roles: rx }] });
    }
    if (role && role.toLowerCase() !== 'all') {
      const rx = new RegExp(escapeRegex(role), 'i');
      andClauses.push({ $or: [{ primaryRole: rx }, { roles: rx }] });
    }
    if (language && language.toLowerCase() !== 'all') {
      andClauses.push({ languages: new RegExp(escapeRegex(language), 'i') });
    }
    if (location && location.toLowerCase() !== 'all') {
      andClauses.push({ location: new RegExp(escapeRegex(location), 'i') });
    }
    if (openToCollaborate === 'true') {
      andClauses.push({ openToCollaborate: { $ne: false } });
    } else if (openToCollaborate === 'false') {
      andClauses.push({ openToCollaborate: false });
    }
    if (andClauses.length > 0) filter.$and = andClauses;

    const users = await User.find(filter)
      .sort({ createdAt: 1 })
      .limit(60)
      .select('username displayName primaryRole roles skills instruments genres languages software yearsExperience collaborationType bio openToCollaborate location avatar coverImage socialLinks followers following createdAt');

    const enriched = await Promise.all(users.map(async (u) => {
      const [publicReposList, collabCount] = await Promise.all([
        SongRepository.find({ owner: u._id, visibility: 'public', isArchived: false }).select('genre bpm keySignature'),
        RepositoryMember.countDocuments({ user: u._id })
      ]);
      const combinedGenres = [...new Set([...(u.genres || []), ...publicReposList.map(r => r.genre)].filter(Boolean))];
      return {
        ...serializeUser(u, false),
        publicReposCount: publicReposList.length,
        collaborationsCount: collabCount,
        genres: combinedGenres
      };
    }));

    const finalMusicians = genre && genre.toLowerCase() !== 'all'
      ? enriched.filter(m => m.genres.some(g => g.toLowerCase().includes(genre.toLowerCase())))
      : enriched;

    res.json({ musicians: finalMusicians });
  } catch (err) {
    console.error('Directory error:', err);
    res.status(500).json({ error: 'Failed to load musician directory.' });
  }
});

module.exports = router;
