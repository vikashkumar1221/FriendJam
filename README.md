# FriendJam — GitHub for Musicians

> **Every song has a history.**  
> A full-stack music collaboration and version control platform built for songwriters, vocalists, instrumentalists, and mix engineers.

FriendJam brings Git-style branching, visual commit graphs, pull requests, real-time collaborative lyrics editing, 3-way conflict resolution, non-destructive multitrack audio stems, Web Audio mixing & WAV bounce export, and optional AI songwriting assistants into a single warm, modern studio workspace.

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["React 18 + Vite + Tailwind Client"]
    UI["Studio UI (Light & Dark Themes)"]
    Audio["Web Audio API Mixer & WAV Export"]
    Diff["Split Lyrics Diff & SVG Commit Graph"]
    RTClient["Socket.IO Client (Presence & Sync)"]
  end

  subgraph Server["Express 5 + Socket.IO API Server"]
    Sec["Security Headers, Rate Limit, Zod"]
    Auth["JWT Auth & RBAC Middleware"]
    Routes["REST API (/api/auth, /repos, /ai, /messages)"]
    Stream["Protected Audio Range Streamer"]
    DiffSvc["LCS Diff & 3-Way Merge Engine"]
    AudioSvc["WAV Parser, Peaks & BPM/Key DSP"]
    AISvc["AI Co-Writer (Gemini/OpenAI or Local)"]
    IO["Socket.IO Rooms & Live Presence"]
  end

  subgraph Data["Persistence & Storage"]
    DB["MongoDB (or embedded MongoMemoryServer)"]
    Disk["uploads/audio (Magic-Byte Verified)"]
  end

  UI --> Sec
  Audio --> Stream
  Diff --> Routes
  RTClient <--> IO
  Sec --> Auth --> Routes
  Routes --> DiffSvc
  Routes --> AudioSvc
  Routes --> AISvc
  Routes --> DB
  Stream --> Disk
```

---

## Key Features

- **Core Version Control**: Create, edit, archive, and permanently delete song repositories (`public`, `private`, `unlisted`); branch creation and switching; immutable commit snapshots capturing **both** lyrics and audio tracks; interactive SVG commit graph across branches; compare any two commits or branches side-by-side; safe non-destructive revert and restore.
- **Pull Requests & Conflict Resolution**: Open PRs across branches with live ancestor-based 3-way conflict detection, split lyrics diffs, audio stem deltas, peer review (`Approve` / `Request Revision`), conflict resolution modal (with optional AI-assisted blend), and protected branch merge enforcement.
- **Real-Time Lyrics Collaboration**: Live Socket.IO rooms with active collaborator presence badges, cursor line indicators, live draft sync, debounced autosave, line-level critique comments, and optimistic concurrency conflict protection.
- **Advanced Audio Workspace**: Web Audio API multitrack mixer with real stereo panning (`StereoPannerNode`), track volume, mute/solo logic, playback speed (`0.5x–2x`), looping, collaborative playhead sync, A/B take cycling, magic-byte validated uploads up to 150 MB, timestamp-pinned comments, WAV BPM & musical key DSP detection, and client-side stereo WAV mixdown export (`OfflineAudioContext`).
- **Collaboration & Communication**: Invite musicians, edit member roles (`owner`, `maintainer`, `contributor`, `reviewer`, `viewer`), persisted real-time direct messaging (`StudioMessageBox`), live notifications, starred favorites, real studio analytics, and public shareable musician portfolios (`/u/:username`).
- **Intelligent Features**: Lyrics continuation, rhyme finder (English & Romanized Hindi/Urdu), song title generator, genre & mood analyzer, AI-assisted conflict blending, and offline PCM WAV BPM/key detection. Works out-of-the-box with built-in local engines; optionally connect Gemini or OpenAI via environment variables.
- **UI/UX & Themes**: Warm Espresso Cream light mode and Dark Studio mode toggle, global toast notification system, loading skeletons, empty states, and responsive sidebar navigation.

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
cd client && npm install && cd ..
```

### 2. Configure Environment (Optional)
Copy `.env.example` to `.env` and adjust as needed:
```bash
cp .env.example .env
```

| Variable | Required | Description |
| :--- | :--- | :--- |
| `PORT` | No | API server port (default `5055`) |
| `NODE_ENV` | No | Set to `production` to enforce strict CORS & `JWT_SECRET` |
| `MONGODB_URI` | No | Custom MongoDB connection URI (falls back to embedded `MongoMemoryServer`) |
| `JWT_SECRET` | **Prod** | Secret key for signing JWTs |
| `CORS_ORIGIN` | No | Comma-separated allowed origins |
| `MAX_AUDIO_UPLOAD_MB` | No | Max audio take upload size in MB (default `150`) |
| `GEMINI_API_KEY` | No | Optional Google Gemini API key for generative AI features |
| `OPENAI_API_KEY` | No | Optional OpenAI-compatible API key (`OPENAI_BASE_URL`, `OPENAI_MODEL`) |

> Never commit API keys or `.env` files to version control.

### 3. Build & Run
```bash
# Development mode (API on :5055 + Vite HMR on :5173)
npm run dev

# Production build + single-server start on :5055
npm run build && npm start
```

### 4. Run Automated Tests
```bash
npm test
```
Runs unit, DSP, security, AI fallback, and full end-to-end HTTP integration tests against an isolated embedded MongoDB instance.

---

## Pre-Seeded Demo Accounts

Password for all demo accounts: **`Password123!`**

| Username | Name | Role |
| :--- | :--- | :--- |
| `vikash` | Vikash Sharma | Songwriter & Producer (Owner of `Adhoori Kahani` & private `Unreleased Midnight Vault`) |
| `maya-vocals` | Maya Patel | Lead Vocalist & Lyricist (Maintainer) |
| `sid-guitar` | Siddharth Roy | Lead Guitarist (Contributor) |
| `arjun-drums` | Arjun Mehta | Drummer & Percussionist (Contributor) |
| `neha` | Neha Sharma | Vocalist & Producer (Owner of `Raat Ke Safar`) |
| `rohan` | Rohan Verma | Bass & Arrangement (Contributor) |

---

## REST API Overview

| Domain | Endpoints |
| :--- | :--- |
| **Auth & Profile** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/me`, `GET /api/auth/users`, `GET /api/auth/directory` |
| **Repositories** | `GET /api/repos`, `POST /api/repos`, `PUT /api/repos/:id`, `DELETE /api/repos/:id[?permanent=true]`, `POST /api/repos/:id/star`, `GET /api/repos/by-slug/:username/:slug`, `GET /api/repos/user/:username/public`, `GET /api/repos/public/discover`, `GET /api/repos/analytics/overview`, `GET /api/repos/global/activities` |
| **Members & Audit** | `POST /api/repos/:id/members`, `PUT /api/repos/:id/members/:userId`, `DELETE /api/repos/:id/members/:userId`, `GET /api/repos/:id/audit-log`, `GET /api/repos/:id/trash`, `POST /api/repos/:id/trash/:assetId/restore` |
| **Branches** | `GET /api/repos/:repoId/branches`, `POST /api/repos/:repoId/branches`, `GET /api/repos/:repoId/branches/compare`, `DELETE /api/repos/:repoId/branches/:branchName` |
| **Commits** | `GET /api/repos/:repoId/commits`, `GET /api/repos/:repoId/commits/graph`, `GET /api/repos/:repoId/commits/compare`, `GET /api/repos/:repoId/commits/:commitHash`, `POST /api/repos/:repoId/commits`, `POST /api/repos/:repoId/commits/:commitHash/revert`, `POST /api/repos/:repoId/commits/:commitHash/restore` |
| **Audio Tracks** | `GET /api/repos/:repoId/tracks`, `POST /api/repos/:repoId/tracks`, `POST /api/repos/:repoId/tracks/:trackId/takes`, `PUT /api/repos/:repoId/tracks/:trackId/active-take`, `PUT /api/repos/:repoId/tracks/:trackId/mix`, `DELETE /api/repos/:repoId/tracks/:trackId`, `GET /api/repos/:repoId/takes/:takeId/download`, `GET /uploads/audio/:filename` (Range + private access check) |
| **Lyrics** | `GET /api/repos/:repoId/lyrics`, `PUT /api/repos/:repoId/lyrics/draft`, `POST /api/repos/:repoId/lyrics/commit`, `POST /api/repos/:repoId/lyrics/resolve-conflict` |
| **Pull Requests** | `GET /api/repos/:repoId/pulls`, `POST /api/repos/:repoId/pulls`, `GET /api/repos/:repoId/pulls/:prNumber`, `POST /api/repos/:repoId/pulls/:prNumber/review`, `POST /api/repos/:repoId/pulls/:prNumber/resolve`, `POST /api/repos/:repoId/pulls/:prNumber/merge`, `POST /api/repos/:repoId/pulls/:prNumber/close` |
| **Comments** | `GET /api/repos/:repoId/comments`, `POST /api/repos/:repoId/comments`, `PUT /api/repos/:repoId/comments/:commentId/resolve`, `DELETE /api/repos/:repoId/comments/:commentId` |
| **Messages & Notifs** | `GET /api/messages/threads`, `POST /api/messages/send`, `PUT /api/messages/read/:username`, `GET /api/notifications`, `PUT /api/notifications/:id/read`, `PUT /api/notifications/mark-all-read` |
| **Intelligent AI/DSP** | `GET /api/ai/status`, `POST /api/ai/rhymes`, `POST /api/ai/lyrics`, `POST /api/ai/titles`, `POST /api/ai/genre-mood`, `POST /api/ai/resolve-conflict`, `POST /api/ai/analyze-audio/:repoId/:takeId` |
