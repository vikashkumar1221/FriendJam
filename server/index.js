const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const morgan = require('morgan');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { Server } = require('socket.io');
const dotenv = require('dotenv');

dotenv.config();

const { connectDB } = require('./config/db');
const { seedInitialData } = require('./seeds/seedData');
const { UPLOADS_DIR } = require('./middleware/upload');
const { securityHeaders, createRateLimiter } = require('./middleware/security');
const { optionalAuth, canReadRepository, JWT_SECRET } = require('./middleware/auth');
const Asset = require('./models/Asset');
const SongRepository = require('./models/SongRepository');
const User = require('./models/User');

// Import routes
const authRoutes = require('./routes/authRoutes');
const repoRoutes = require('./routes/repoRoutes');
const branchRoutes = require('./routes/branchRoutes');
const commitRoutes = require('./routes/commitRoutes');
const audioRoutes = require('./routes/audioRoutes');
const { globalSongsRouter } = audioRoutes;
const lyricsRoutes = require('./routes/lyricsRoutes');
const pullRequestRoutes = require('./routes/pullRequestRoutes');
const commentRoutes = require('./routes/commentRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const messageRoutes = require('./routes/messageRoutes');
const collabRoutes = require('./routes/collabRoutes');
const aiRoutes = require('./routes/aiRoutes');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(s => s.trim())
  : ['http://localhost:5173', 'http://localhost:5055', 'http://127.0.0.1:5173', 'http://127.0.0.1:5055'];

// Setup Socket.IO
const io = new Server(server, {
  cors: {
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
        return cb(null, true);
      }
      return cb(new Error('Origin not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
  }
});

// Core security & parsing middleware
app.set('trust proxy', 1);
app.use(securityHeaders);
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
      return cb(null, true);
    }
    return cb(new Error('Not allowed by CORS'));
  },
  credentials: true
}));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(morgan('dev'));

// Rate limiters
const apiLimiter = createRateLimiter({ windowMs: 60_000, max: 300 });
const authLimiter = createRateLimiter({ windowMs: 15 * 60_000, max: 60, message: 'Too many authentication attempts. Please wait a few minutes.' });

// Attach Socket.io to req BEFORE routes!
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Protected audio file streaming with HTTP Range support (never leaks private repo audio!)
app.get('/uploads/audio/:filename', optionalAuth, async (req, res) => {
  try {
    const safeFilename = path.basename(req.params.filename);
    const fullPath = path.join(UPLOADS_DIR, safeFilename);
    const resolvedDir = path.resolve(UPLOADS_DIR);
    const resolvedFile = path.resolve(fullPath);

    if (!resolvedFile.startsWith(resolvedDir + path.sep) || !fs.existsSync(resolvedFile)) {
      return res.status(404).json({ error: 'Audio file not found.' });
    }

    // Look up owning repositories for access check (handles forked repos sharing audio URLs)
    const audioUrl = `/uploads/audio/${safeFilename}`;
    const assets = await Asset.find({ 'takes.audioUrl': audioUrl }).select('repository');
    if (assets.length > 0) {
      const repoIds = [...new Set(assets.map(a => a.repository).filter(Boolean).map(id => id.toString()))];
      const repos = await SongRepository.find({ _id: { $in: repoIds } }).select('visibility owner');
      let allowed = false;
      for (const repo of repos) {
        if (await canReadRepository(repo, req.user)) {
          allowed = true;
          break;
        }
      }
      if (!allowed) {
        // Allow short-lived HMAC-signed URLs issued by /api/collab/signed-audio
        const exp = Number(req.query.exp);
        const sig = String(req.query.sig || '');
        if (exp && sig && exp > Math.floor(Date.now() / 1000)) {
          const expected = crypto.createHmac('sha256', JWT_SECRET).update(`${safeFilename}:${exp}`).digest('hex');
          if (sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
            allowed = true;
          }
        }
      }
      if (!allowed) {
        return res.status(403).json({ error: 'Access denied: This audio belongs to a private repository.' });
      }
    }

    const stat = fs.statSync(resolvedFile);
    const fileSize = stat.size;
    const ext = path.extname(safeFilename).toLowerCase();
    const mimeMap = {
      '.wav': 'audio/wav',
      '.mp3': 'audio/mpeg',
      '.ogg': 'audio/ogg',
      '.flac': 'audio/flac',
      '.m4a': 'audio/mp4',
      '.aac': 'audio/aac',
      '.webm': 'audio/webm',
      '.aiff': 'audio/aiff',
      '.aif': 'audio/aiff'
    };
    const contentType = mimeMap[ext] || 'application/octet-stream';

    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      if (isNaN(start) || start >= fileSize || end >= fileSize || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
        return res.end();
      }
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': contentType,
        'Cache-Control': 'private, max-age=3600'
      });
      return fs.createReadStream(resolvedFile, { start, end }).pipe(res);
    }

    res.writeHead(200, {
      'Content-Length': fileSize,
      'Accept-Ranges': 'bytes',
      'Content-Type': contentType,
      'Cache-Control': 'private, max-age=3600'
    });
    fs.createReadStream(resolvedFile).pipe(res);
  } catch (err) {
    console.error('Audio stream error:', err);
    res.status(500).json({ error: 'Failed to stream audio file.' });
  }
});

// Mount API Routes
app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/repos', repoRoutes);
app.use('/api/repos', branchRoutes);
app.use('/api/repos', commitRoutes);
app.use('/api/repos', audioRoutes);
app.use('/api/songs', globalSongsRouter);
app.use('/api/repos', lyricsRoutes);
app.use('/api/repos', pullRequestRoutes);
app.use('/api/repos', commentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/collab', collabRoutes);
app.use('/api/ai', aiRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    app: 'FriendJam — GitHub for Musicians',
    timestamp: new Date().toISOString()
  });
});

// Static serving for frontend build if present (placed AFTER API routes!)
const CLIENT_DIST = path.join(__dirname, '../client/dist');
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/uploads') && !req.path.startsWith('/socket.io')) {
      return res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    }
    next();
  });
}

// Global error handler (including Multer upload errors)
app.use((err, req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'Audio file is too large. Maximum allowed size is 150 MB.' });
    }
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }
  if (err && err.message) {
    console.error('[Server Error]', err.message);
    return res.status(err.status || 400).json({ error: err.message });
  }
  res.status(500).json({ error: 'Internal server error.' });
});

// Real-time collaboration presence registry: Map<repoId, Map<socketId, presenceObj>>
const repoPresence = new Map();
const PRESENCE_COLORS = ['#a84c26', '#2563eb', '#059669', '#7c3aed', '#d97706', '#dc2626', '#0d9488'];

function getRoomPresenceList(repoId) {
  const room = repoPresence.get(String(repoId));
  if (!room) return [];
  return Array.from(room.values());
}

// Optional JWT auth on Socket.IO handshake
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
    if (token) {
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await User.findById(decoded.userId).select('username displayName primaryRole');
      if (user) {
        socket.user = {
          id: user._id.toString(),
          username: user.username,
          displayName: user.displayName,
          primaryRole: user.primaryRole
        };
      }
    }
  } catch {
    // Allow unauthenticated sockets for public read rooms only
  }
  next();
});

io.on('connection', (socket) => {
  if (socket.user?.id) {
    socket.join(`user:${socket.user.id}`);
  }

  // Track which repos this socket joined for clean disconnect cleanup
  const joinedRepos = new Set();

  socket.on('join_repo', async (payload) => {
    const repoId = typeof payload === 'string' ? payload : payload?.repoId;
    if (!repoId) return;

    try {
      const repo = await SongRepository.findById(repoId).select('visibility owner');
      const allowed = await canReadRepository(repo, socket.user ? { _id: socket.user.id } : null);
      if (!allowed) return;
    } catch {
      return;
    }

    socket.join(`repo:${repoId}`);
    joinedRepos.add(String(repoId));

    if (socket.user) {
      if (!repoPresence.has(String(repoId))) repoPresence.set(String(repoId), new Map());
      const room = repoPresence.get(String(repoId));
      const colorIdx = socket.user.username.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % PRESENCE_COLORS.length;
      room.set(socket.id, {
        socketId: socket.id,
        username: socket.user.username,
        displayName: socket.user.displayName,
        primaryRole: socket.user.primaryRole,
        color: PRESENCE_COLORS[colorIdx],
        branch: (typeof payload === 'object' && payload?.branch) || 'main',
        tab: (typeof payload === 'object' && payload?.tab) || 'lyrics',
        cursorLine: null,
        cursorCol: null,
        isEditing: false,
        lastActive: Date.now()
      });
      io.to(`repo:${repoId}`).emit('repo_presence_updated', { repoId: String(repoId), collaborators: getRoomPresenceList(repoId) });
    }
  });

  socket.on('leave_repo', (repoId) => {
    if (!repoId) return;
    const key = String(repoId);
    socket.leave(`repo:${key}`);
    joinedRepos.delete(key);
    const room = repoPresence.get(key);
    if (room && room.delete(socket.id)) {
      io.to(`repo:${key}`).emit('repo_presence_updated', { repoId: key, collaborators: getRoomPresenceList(key) });
    }
  });

  // Real-time simultaneous lyrics editing broadcast (requires authenticated collaborator)
  socket.on('lyrics_draft_change', (data) => {
    if (!socket.user || !data?.repoId || !joinedRepos.has(String(data.repoId))) return;
    socket.to(`repo:${data.repoId}`).emit('lyrics_draft_updated', {
      repoId: String(data.repoId),
      branch: data.branch,
      rawText: data.rawText,
      version: data.version,
      user: socket.user,
      cursorLine: data.cursorLine ?? null,
      timestamp: Date.now()
    });
  });

  // Live cursor / editing position indicator
  socket.on('lyrics_cursor_move', (data) => {
    if (!socket.user || !data?.repoId) return;
    const key = String(data.repoId);
    const room = repoPresence.get(key);
    if (room && room.has(socket.id)) {
      const entry = room.get(socket.id);
      entry.branch = data.branch || entry.branch;
      entry.cursorLine = data.line ?? null;
      entry.cursorCol = data.col ?? null;
      entry.isEditing = Boolean(data.isEditing);
      entry.lastActive = Date.now();
      io.to(`repo:${key}`).emit('repo_presence_updated', { repoId: key, collaborators: getRoomPresenceList(key) });
    }
  });

  // Real-time audio playback position sync (collaborative listening)
  socket.on('audio_sync_seek', (data) => {
    if (!data?.repoId || !joinedRepos.has(String(data.repoId))) return;
    socket.to(`repo:${data.repoId}`).emit('audio_sync_seek', {
      ...data,
      user: socket.user?.username || 'listener'
    });
  });

  // New comment posted
  socket.on('new_comment', (data) => {
    if (!socket.user || !data?.repoId || !joinedRepos.has(String(data.repoId))) return;
    socket.to(`repo:${data.repoId}`).emit('comment_added', data.comment);
  });

  socket.on('disconnect', () => {
    for (const key of joinedRepos) {
      const room = repoPresence.get(key);
      if (room && room.delete(socket.id)) {
        io.to(`repo:${key}`).emit('repo_presence_updated', { repoId: key, collaborators: getRoomPresenceList(key) });
        if (room.size === 0) repoPresence.delete(key);
      }
    }
  });
});

const PORT = process.env.PORT || 5055;

async function startServer() {
  try {
    await connectDB();
    await seedInitialData();

    server.listen(PORT, () => {
      console.log(`====================================================`);
      console.log(`🎵 FriendJam API running on http://localhost:${PORT}`);
      console.log(`   Audio uploads directory: ${UPLOADS_DIR}`);
      console.log(`====================================================`);
    });
  } catch (err) {
    console.error('Failed to start FriendJam server:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, server, io };
