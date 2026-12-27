const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const User = require('../models/User');
const SongRepository = require('../models/SongRepository');
const RepositoryMember = require('../models/RepositoryMember');
const { authenticateToken, JWT_SECRET } = require('../middleware/auth');
const { escapeRegex, validateBody, registerSchema, loginSchema } = require('../middleware/security');

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  primaryRole: z.string().trim().max(60).optional(),
  instruments: z.array(z.string().trim().max(40)).max(15).optional(),
  bio: z.string().trim().max(300).optional(),
  openToCollaborate: z.boolean().optional(),
  location: z.string().trim().max(80).optional(),
  avatar: z.string().trim().max(500).optional()
});

function serializeUser(u, includeEmail = false) {
  const base = {
    id: u._id,
    _id: u._id,
    username: u.username,
    displayName: u.displayName,
    primaryRole: u.primaryRole,
    instruments: u.instruments || [],
    bio: u.bio || '',
    openToCollaborate: u.openToCollaborate !== false,
    location: u.location || '',
    avatar: u.avatar || '',
    createdAt: u.createdAt
  };
  if (includeEmail) base.email = u.email;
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
    const user = new User({
      username: cleanUsername,
      email: cleanEmail,
      passwordHash,
      displayName: displayName.trim(),
      primaryRole: primaryRole || 'Musician',
      instruments: instruments || ['Songwriting']
    });

    await user.save();

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, {
      expiresIn: '7d'
    });

    res.status(201).json({
      token,
      user: serializeUser(user, true)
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

// Current user profile
router.get('/me', authenticateToken, async (req, res) => {
  res.json({
    user: serializeUser(req.user, true)
  });
});

// Update current user profile
router.put('/me', authenticateToken, validateBody(updateProfileSchema), async (req, res) => {
  try {
    const { displayName, primaryRole, instruments, bio, openToCollaborate, location, avatar } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (displayName !== undefined) user.displayName = displayName;
    if (primaryRole !== undefined) user.primaryRole = primaryRole;
    if (instruments !== undefined) user.instruments = instruments;
    if (bio !== undefined) user.bio = bio;
    if (openToCollaborate !== undefined) user.openToCollaborate = openToCollaborate;
    if (location !== undefined) user.location = location;
    if (avatar !== undefined) user.avatar = avatar;

    await user.save();
    res.json({ message: 'Profile updated successfully.', user: serializeUser(user, true) });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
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
          { email: query.toLowerCase() } // exact email lookup only, never regex dump
        ]
      };
    }

    const users = await User.find(filter)
      .limit(20)
      .select('username displayName primaryRole instruments bio avatar');

    res.json({ users: users.map(u => serializeUser(u, false)) });
  } catch {
    res.status(500).json({ error: 'Error searching users.' });
  }
});

// Musicians directory with real repository counts & matching filters
router.get('/directory', async (req, res) => {
  try {
    const q = req.query.q ? req.query.q.trim() : '';
    const instrument = req.query.instrument ? req.query.instrument.trim() : '';
    const role = req.query.role ? req.query.role.trim() : '';
    const genre = req.query.genre ? req.query.genre.trim() : '';
    const openToCollaborate = req.query.openToCollaborate;

    const filter = {};
    const andClauses = [];

    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      andClauses.push({ $or: [{ username: rx }, { displayName: rx }, { primaryRole: rx }, { bio: rx }, { instruments: rx }] });
    }
    if (instrument && instrument.toLowerCase() !== 'all') {
      const rx = new RegExp(escapeRegex(instrument), 'i');
      andClauses.push({ $or: [{ instruments: rx }, { primaryRole: rx }] });
    }
    if (role && role.toLowerCase() !== 'all') {
      andClauses.push({ primaryRole: new RegExp(escapeRegex(role), 'i') });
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
      .select('username displayName primaryRole instruments bio openToCollaborate location avatar createdAt');

    const enriched = await Promise.all(users.map(async (u) => {
      const [publicReposList, collabCount] = await Promise.all([
        SongRepository.find({ owner: u._id, visibility: 'public', isArchived: false }).select('genre bpm keySignature'),
        RepositoryMember.countDocuments({ user: u._id })
      ]);
      const genres = [...new Set(publicReposList.map(r => r.genre).filter(Boolean))];
      return {
        ...serializeUser(u, false),
        publicReposCount: publicReposList.length,
        collaborationsCount: collabCount,
        genres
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
