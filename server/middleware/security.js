const fs = require('fs');
const { z } = require('zod');

/**
 * Basic security HTTP headers (lightweight Helmet-equivalent)
 */
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Permissions-Policy', 'microphone=(self), camera=()');
  next();
}

/**
 * Lightweight in-memory sliding-window rate limiter per IP + bucket
 */
function createRateLimiter({ windowMs = 60_000, max = 120, message = 'Too many requests, please try again shortly.' } = {}) {
  const hits = new Map();

  // Periodic cleanup to avoid unbounded memory growth
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (now > entry.resetAt) hits.delete(key);
    }
  }, windowMs);
  if (cleanup.unref) cleanup.unref();

  return (req, res, next) => {
    const ip = req.ip || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
    const key = String(ip);
    const now = Date.now();

    let entry = hits.get(key);
    if (!entry || now > entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - entry.count)));

    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({ error: message, retryAfter });
    }
    next();
  };
}

/**
 * Escape arbitrary user input before constructing a Mongo/JS RegExp (prevents ReDoS)
 */
function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Express middleware wrapper for Zod schemas (works with Zod v3 & v4)
 */
function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issues = result.error.issues || result.error.errors || [];
      const firstMessage = issues[0]?.message || 'Invalid request payload.';
      return res.status(400).json({
        error: firstMessage,
        details: issues.map(i => ({ path: (i.path || []).join('.'), message: i.message }))
      });
    }
    req.body = result.data;
    next();
  };
}

/**
 * Validate uploaded audio file magic bytes so non-audio files renamed to .wav/.mp3 are rejected.
 */
function isValidAudioMagicBytes(filePath) {
  let fd;
  try {
    const stat = fs.statSync(filePath);
    if (stat.size < 12) return false;
    const header = Buffer.alloc(16);
    fd = fs.openSync(filePath, 'r');
    fs.readSync(fd, header, 0, 16, 0);

    // WAV: "RIFF"...."WAVE"
    if (header.toString('ascii', 0, 4) === 'RIFF' && header.toString('ascii', 8, 12) === 'WAVE') return true;
    // FLAC: "fLaC"
    if (header.toString('ascii', 0, 4) === 'fLaC') return true;
    // OGG: "OggS"
    if (header.toString('ascii', 0, 4) === 'OggS') return true;
    // MP3 with ID3 tag: "ID3"
    if (header.toString('ascii', 0, 3) === 'ID3') return true;
    // MP3 / AAC frame sync (0xFF followed by 0xE0..0xFF)
    if (header[0] === 0xff && (header[1] & 0xe0) === 0xe0) return true;
    // MP4 / M4A: "ftyp" at offset 4
    if (header.toString('ascii', 4, 8) === 'ftyp') return true;
    // WebM / Matroska EBML header: 1A 45 DF A3
    if (header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3) return true;
    // AIFF: "FORM"...."AIFF"
    if (header.toString('ascii', 0, 4) === 'FORM' && header.toString('ascii', 8, 12) === 'AIFF') return true;

    return false;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch {}
    }
  }
}

const registerSchema = z.object({
  username: z.string().trim().min(3, 'Username must be at least 3 characters.').max(30, 'Username must be at most 30 characters.')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Username may only contain letters, numbers, hyphens, and underscores.'),
  email: z.string().trim().email('Please provide a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  displayName: z.string().trim().min(1, 'Display name is required.').max(60),
  primaryRole: z.string().trim().max(60).optional(),
  instruments: z.array(z.string().trim().max(40)).max(15).optional()
});

const loginSchema = z.object({
  login: z.string().trim().min(1, 'Please provide username or email.'),
  password: z.string().min(1, 'Password is required.')
});

module.exports = {
  securityHeaders,
  createRateLimiter,
  escapeRegex,
  validateBody,
  isValidAudioMagicBytes,
  registerSchema,
  loginSchema
};
