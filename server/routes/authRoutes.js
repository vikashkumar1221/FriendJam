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

// --- Shared OAuth helpers ---
let appleJwksCache = { keys: [], fetchedAt: 0 };
let googleJwksCache = { keys: [], fetchedAt: 0 };

async function getJwksPublicKey(cacheRef, url, kid, label) {
  const now = Date.now();
  if (!cacheRef.keys.length || now - cacheRef.fetchedAt > 60 * 60 * 1000) {
    const jwksRes = await fetch(url);
    if (!jwksRes.ok) throw new Error(`Unable to fetch ${label} signing keys.`);
    const jwks = await jwksRes.json();
    cacheRef.keys = Array.isArray(jwks.keys) ? jwks.keys : [];
    cacheRef.fetchedAt = now;
  }
  let jwk = cacheRef.keys.find(k => k.kid === kid);
  if (!jwk) {
    // Key may have rotated — force one refresh
    const jwksRes = await fetch(url);
    if (!jwksRes.ok) throw new Error(`Unable to refresh ${label} signing keys.`);
    const jwks = await jwksRes.json();
    cacheRef.keys = Array.isArray(jwks.keys) ? jwks.keys : [];
    cacheRef.fetchedAt = Date.now();
    jwk = cacheRef.keys.find(k => k.kid === kid);
  }
  if (!jwk) throw new Error(`Matching ${label} signing key not found.`);
  return crypto.createPublicKey({ key: jwk, format: 'jwk' }).export({ type: 'spki', format: 'pem' });
}

const getApplePublicKey = (kid) =>
  getJwksPublicKey(appleJwksCache, 'https://appleid.apple.com/auth/keys', kid, 'Apple');

const getGooglePublicKey = (kid) =>
  getJwksPublicKey(googleJwksCache, 'https://www.googleapis.com/oauth2/v3/certs', kid, 'Google');

async function generateUniqueUsername(seed) {
  const baseSlug = String(seed || 'artist')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 22) || 'artist';
  const padded = baseSlug.length < 3 ? `${baseSlug}jam` : baseSlug;
  let username = padded;
  let suffix = 1;
  while (await User.findOne({ username })) {
    username = `${padded.slice(0, 24)}${suffix++}`;
  }
  return username;
}

async function findOrCreateOAuthUser({ providerField, providerId, email, displayName, avatar, emailVerified }) {
  const normalizedEmail = email ? String(email).trim().toLowerCase() : '';
  const query = normalizedEmail
    ? { $or: [{ [providerField]: providerId }, { email: normalizedEmail }] }
    : { [providerField]: providerId };

  let user = await User.findOne(query);
  if (!user) {
    const emailToUse = normalizedEmail || `${providerField.replace('Id', '')}_${providerId}@users.friendjam.local`;
    const username = await generateUniqueUsername(displayName || normalizedEmail.split('@')[0] || 'artist');
    user = await new User({
      username,
      email: emailToUse,
      [providerField]: providerId,
      passwordHash: await User.hashPassword(crypto.randomBytes(24).toString('hex')),
      displayName: (displayName && String(displayName).trim()) || username,
      avatar: avatar || '',
      emailVerified: Boolean(emailVerified)
    }).save();
  } else {
    let changed = false;
    if (!user[providerField]) {
      user[providerField] = providerId;
      changed = true;
    }
    if (!user.avatar && avatar) {
      user.avatar = avatar;
      changed = true;
    }
    if (!user.emailVerified && emailVerified) {
      user.emailVerified = true;
      changed = true;
    }
    if (changed) await user.save();
  }
  return user;
}

function getClientRedirectBase(req) {
  if (process.env.CLIENT_URL) return process.env.CLIENT_URL.replace(/\/+$/, '');
  const ref = req.get('referer');
  if (ref) {
    try {
      const origin = new URL(ref).origin;
      if (origin && origin !== 'null') return origin;
    } catch {}
  }
  const origins = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(s => s.trim()).filter(Boolean) : [];
  if (origins.length > 0) return origins[0].replace(/\/+$/, '');
  if (process.env.NODE_ENV !== 'production') return 'http://localhost:5173';
  return `${req.protocol}://${req.get('host')}`;
}

function signOAuthState(provider) {
  return jwt.sign(
    { provider, nonce: crypto.randomBytes(16).toString('hex') },
    JWT_SECRET,
    { expiresIn: '10m' }
  );
}

// Public OAuth capability config (only exposes public client IDs, never secrets!)
router.get('/oauth/config', (req, res) => {
  const clientBase = getClientRedirectBase(req);
  const googleClientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const appleClientId = (process.env.APPLE_CLIENT_ID || '').trim();
  const appleRedirectUri = (process.env.APPLE_REDIRECT_URI || `${clientBase}/signup`).trim();
  const githubClientId = (process.env.GITHUB_CLIENT_ID || '').trim();
  const githubClientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();

  res.json({
    google: {
      enabled: Boolean(googleClientId),
      clientId: googleClientId || null
    },
    apple: {
      enabled: Boolean(appleClientId),
      clientId: appleClientId || null,
      redirectUri: appleRedirectUri
    },
    github: {
      enabled: Boolean(githubClientId && githubClientSecret),
      clientId: githubClientId || null
    }
  });
});

// Google OAuth endpoint (cryptographic RS256 JWKS verification for ID tokens + verified access token flow)
router.post('/google', async (req, res) => {
  try {
    const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
    if (!clientId) {
      return res.status(501).json({
        error: 'Google authentication is not configured yet. Add GOOGLE_CLIENT_ID in .env to enable Google Sign-In.'
      });
    }

    const { idToken, accessToken } = req.body || {};
    let profile = null;

    if (typeof idToken === 'string' && idToken.trim()) {
      const decodedHeader = jwt.decode(idToken.trim(), { complete: true });
      if (!decodedHeader?.header?.kid || decodedHeader.header.alg !== 'RS256') {
        return res.status(401).json({ error: 'Invalid Google ID token header.' });
      }
      const publicKeyPem = await getGooglePublicKey(decodedHeader.header.kid);
      const payload = jwt.verify(idToken.trim(), publicKeyPem, {
        algorithms: ['RS256'],
        issuer: ['accounts.google.com', 'https://accounts.google.com'],
        audience: clientId
      });
      profile = {
        sub: payload.sub,
        email: payload.email,
        name: payload.name,
        picture: payload.picture,
        emailVerified: payload.email_verified === true || payload.email_verified === 'true'
      };
    } else if (typeof accessToken === 'string' && accessToken.trim()) {
      const tokenStr = accessToken.trim();
      const tokenInfoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(tokenStr)}`);
      if (!tokenInfoRes.ok) return res.status(401).json({ error: 'Invalid Google access token.' });
      const tokenInfo = await tokenInfoRes.json();
      if (tokenInfo.aud !== clientId && tokenInfo.azp !== clientId) {
        return res.status(401).json({ error: 'Google access token audience mismatch.' });
      }
      if (!Number(tokenInfo.expires_in) || Number(tokenInfo.expires_in) <= 0) {
        return res.status(401).json({ error: 'Google access token has expired.' });
      }
      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenStr}` }
      });
      if (!userInfoRes.ok) return res.status(401).json({ error: 'Failed to fetch Google user profile.' });
      const payload = await userInfoRes.json();
      profile = {
        sub: payload.sub,
        email: payload.email,
        name: payload.name,
        picture: payload.picture,
        emailVerified: payload.email_verified === true || payload.email_verified === 'true'
      };
    } else {
      return res.status(400).json({ error: 'Google ID token or access token is required.' });
    }

    if (!profile?.sub || !profile?.email) {
      return res.status(401).json({ error: 'Google account did not return a valid identity.' });
    }
    if (!profile.emailVerified) {
      return res.status(401).json({ error: 'Your Google email address must be verified to sign in.' });
    }

    const user = await findOrCreateOAuthUser({
      providerField: 'googleId',
      providerId: String(profile.sub),
      email: profile.email,
      displayName: profile.name,
      avatar: profile.picture || '',
      emailVerified: true
    });

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: serializeUser(user, true) });
  } catch (err) {
    console.error('Google auth error:', err);
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError' || err.message?.includes('signing key')) {
      return res.status(401).json({ error: 'Invalid or expired Google ID token.' });
    }
    res.status(500).json({ error: 'Failed to authenticate with Google.' });
  }
});

// Apple Sign-In endpoint (verifies RS256 ID token against Apple's live JWKS)
router.post('/apple', async (req, res) => {
  try {
    const clientId = (process.env.APPLE_CLIENT_ID || '').trim();
    if (!clientId) {
      return res.status(501).json({
        error: 'Apple Sign-In is not configured yet. Add APPLE_CLIENT_ID in .env to enable Sign in with Apple.'
      });
    }

    const { idToken, user: appleUserMeta } = req.body || {};
    if (!idToken || typeof idToken !== 'string') {
      return res.status(400).json({ error: 'Apple ID token is required.' });
    }

    const decodedHeader = jwt.decode(idToken, { complete: true });
    if (!decodedHeader?.header?.kid || decodedHeader.header.alg !== 'RS256') {
      return res.status(401).json({ error: 'Invalid Apple token header.' });
    }

    const publicKeyPem = await getApplePublicKey(decodedHeader.header.kid);
    const payload = jwt.verify(idToken, publicKeyPem, {
      algorithms: ['RS256'],
      issuer: 'https://appleid.apple.com',
      audience: clientId
    });

    if (!payload?.sub) {
      return res.status(401).json({ error: 'Apple token missing subject identifier.' });
    }

    let displayName = '';
    if (appleUserMeta?.name) {
      displayName = [appleUserMeta.name.firstName, appleUserMeta.name.lastName].filter(Boolean).join(' ').trim();
    }

    const user = await findOrCreateOAuthUser({
      providerField: 'appleId',
      providerId: String(payload.sub),
      email: payload.email || appleUserMeta?.email || '',
      displayName,
      avatar: '',
      emailVerified: payload.email_verified === true || payload.email_verified === 'true'
    });

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: serializeUser(user, true) });
  } catch (err) {
    console.error('Apple auth error:', err);
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Invalid or expired Apple ID token.' });
    }
    res.status(500).json({ error: 'Failed to authenticate with Apple.' });
  }
});

// GitHub OAuth 2.0 Authorization Code Flow
router.get('/github/start', (req, res) => {
  const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
  const clientBase = getClientRedirectBase(req);

  if (!clientId || !clientSecret) {
    return res.redirect(`${clientBase}/signup#oauth_error=${encodeURIComponent('GitHub OAuth is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in .env.')}`);
  }

  const state = signOAuthState('github');
  res.cookie('fj_oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 10 * 60 * 1000
  });

  const redirectUri = (process.env.GITHUB_REDIRECT_URI || `${req.protocol}://${req.get('host')}/api/auth/github/callback`).trim();
  const authorizeUrl = new URL('https://github.com/login/oauth/authorize');
  authorizeUrl.searchParams.set('client_id', clientId);
  authorizeUrl.searchParams.set('redirect_uri', redirectUri);
  authorizeUrl.searchParams.set('scope', 'read:user user:email');
  authorizeUrl.searchParams.set('state', state);

  res.redirect(authorizeUrl.toString());
});

router.get('/github/callback', async (req, res) => {
  const clientBase = getClientRedirectBase(req);
  const redirectWithError = (msg) => res.redirect(`${clientBase}/signup#oauth_error=${encodeURIComponent(msg)}`);

  try {
    const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
    const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
    if (!clientId || !clientSecret) {
      return redirectWithError('GitHub OAuth is not configured.');
    }

    const { code, state } = req.query || {};
    if (!code || !state) {
      return redirectWithError('Missing GitHub authorization code or state.');
    }

    // Verify CSRF cookie + signed JWT state
    const cookieHeader = String(req.headers.cookie || '');
    const cookieMatch = cookieHeader.match(/(?:^|;\s*)fj_oauth_state=([^;]+)/);
    const cookieState = cookieMatch ? decodeURIComponent(cookieMatch[1]) : '';
    if (!cookieState || cookieState !== String(state)) {
      return redirectWithError('Invalid OAuth state. Please try again.');
    }
    res.clearCookie('fj_oauth_state');

    const decodedState = jwt.verify(String(state), JWT_SECRET);
    if (decodedState.provider !== 'github') {
      return redirectWithError('OAuth state provider mismatch.');
    }

    const redirectUri = (process.env.GITHUB_REDIRECT_URI || `${req.protocol}://${req.get('host')}/api/auth/github/callback`).trim();
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code: String(code),
        redirect_uri: redirectUri
      })
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return redirectWithError(tokenData.error_description || 'GitHub token exchange failed.');
    }

    const ghHeaders = {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'FriendJam-App'
    };

    const userRes = await fetch('https://api.github.com/user', { headers: ghHeaders });
    if (!userRes.ok) return redirectWithError('Failed to fetch GitHub profile.');
    const ghUser = await userRes.json();

    let email = ghUser.email || '';
    let emailVerified = false;
    if (!email) {
      const emailsRes = await fetch('https://api.github.com/user/emails', { headers: ghHeaders });
      if (emailsRes.ok) {
        const emails = await emailsRes.json();
        const primaryVerified = Array.isArray(emails) && emails.find(e => e.primary && e.verified);
        const anyVerified = Array.isArray(emails) && emails.find(e => e.verified);
        const chosen = primaryVerified || anyVerified || (Array.isArray(emails) && emails[0]);
        if (chosen?.email) {
          email = chosen.email;
          emailVerified = Boolean(chosen.verified);
        }
      }
    } else {
      emailVerified = true;
    }

    const user = await findOrCreateOAuthUser({
      providerField: 'githubId',
      providerId: String(ghUser.id),
      email,
      displayName: ghUser.name || ghUser.login,
      avatar: ghUser.avatar_url || '',
      emailVerified
    });

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
    // Pass token in URL fragment (#) so it is never sent to server access logs
    res.redirect(`${clientBase}/login#oauth_token=${encodeURIComponent(token)}`);
  } catch (err) {
    console.error('GitHub auth error:', err);
    return redirectWithError('GitHub authentication failed. Please try again.');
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
