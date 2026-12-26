const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const SongRepository = require('../models/SongRepository');
const RepositoryMember = require('../models/RepositoryMember');

const JWT_SECRET = process.env.JWT_SECRET || (() => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  console.warn('[Security] JWT_SECRET not set in env; using development fallback secret.');
  return 'friendjam_dev_secret_key_change_in_production_2026';
})();

// Verify Bearer JWT (or query token strictly for audio streaming tags)
function extractToken(req) {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.split(' ')[1];
  }
  if (req.query && typeof req.query.token === 'string' && req.query.token.length > 10) {
    return req.query.token;
  }
  return null;
}

async function authenticateToken(req, res, next) {
  try {
    const token = extractToken(req);

    if (!token) {
      return res.status(401).json({ error: 'Access denied: No authentication token provided.' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-passwordHash');

    if (!user) {
      return res.status(401).json({ error: 'User does not exist or token is invalid.' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

// Optional auth for public repo access
async function optionalAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = await User.findById(decoded.userId).select('-passwordHash');
    }
  } catch {
    // Continue without user
  }
  next();
}

// Role-based authorization for a repository
const ROLE_HIERARCHY = {
  viewer: 1,
  contributor: 2,
  reviewer: 3,
  maintainer: 4,
  owner: 5
};

function requireRepoRole(minimumRole) {
  return async (req, res, next) => {
    try {
      const { repoId, id } = req.params;
      const repositoryId = repoId || id;

      if (!repositoryId) {
        return res.status(400).json({ error: 'Repository ID is required for authorization check.' });
      }

      if (!mongoose.Types.ObjectId.isValid(repositoryId)) {
        return res.status(400).json({ error: 'Invalid repository ID format.' });
      }

      const repository = await SongRepository.findById(repositoryId);
      if (!repository) {
        return res.status(404).json({ error: 'Repository not found.' });
      }

      req.repository = repository;

      // Public read access allowed even without login when minimumRole is viewer
      const isPublicReadable = (repository.visibility === 'public' || repository.visibility === 'unlisted') && minimumRole === 'viewer';

      if (!req.user) {
        if (isPublicReadable) {
          req.repoRole = 'viewer';
          return next();
        }
        return res.status(401).json({ error: 'Authentication required to access this repository.' });
      }

      // Check if user is owner of repo
      if (repository.owner.toString() === req.user._id.toString()) {
        req.repoRole = 'owner';
        return next();
      }

      // Check membership
      const member = await RepositoryMember.findOne({
        repository: repository._id,
        user: req.user._id
      });

      if (!member) {
        if (isPublicReadable) {
          req.repoRole = 'viewer';
          return next();
        }
        return res.status(403).json({ error: 'You are not a member of this repository.' });
      }

      const userRolePower = ROLE_HIERARCHY[member.role] || 0;
      const requiredPower = ROLE_HIERARCHY[minimumRole] || 1;

      if (userRolePower < requiredPower) {
        return res.status(403).json({
          error: `Insufficient permissions: Requires '${minimumRole}', but your role is '${member.role}'.`
        });
      }

      req.repoRole = member.role;
      req.repoMember = member;
      next();
    } catch (err) {
      console.error('Role auth error:', err);
      res.status(500).json({ error: 'Internal authorization error.' });
    }
  };
}

/**
 * Helper: determine whether a given user (nullable) can read a repository
 */
async function canReadRepository(repository, user) {
  if (!repository) return false;
  if (repository.visibility === 'public' || repository.visibility === 'unlisted') return true;
  if (!user) return false;
  if (repository.owner.toString() === user._id.toString()) return true;
  const member = await RepositoryMember.findOne({ repository: repository._id, user: user._id }).select('_id');
  return Boolean(member);
}

/**
 * Helper: return Set/array of repository IDs the user owns or belongs to
 */
async function getAccessibleRepoIds(user) {
  if (!user) return [];
  const [owned, memberships] = await Promise.all([
    SongRepository.find({ owner: user._id }).select('_id'),
    RepositoryMember.find({ user: user._id }).select('repository')
  ]);
  const ids = new Set();
  owned.forEach(r => ids.add(r._id.toString()));
  memberships.forEach(m => { if (m.repository) ids.add(m.repository.toString()); });
  return Array.from(ids);
}

module.exports = {
  authenticateToken,
  optionalAuth,
  requireRepoRole,
  canReadRepository,
  getAccessibleRepoIds,
  extractToken,
  JWT_SECRET,
  ROLE_HIERARCHY
};
