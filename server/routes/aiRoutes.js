const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const Asset = require('../models/Asset');
const { authenticateToken, optionalAuth, requireRepoRole } = require('../middleware/auth');
const { UPLOADS_DIR } = require('../middleware/upload');
const { analyzeAudioFile } = require('../services/audioService');
const {
  suggestRhymes,
  suggestLyrics,
  suggestTitles,
  suggestGenreAndMood,
  resolveLyricsConflictAssist,
  getAiStatus
} = require('../services/aiService');

// Status of configured AI provider (never exposes API keys)
router.get('/status', (req, res) => {
  res.json(getAiStatus());
});

// Rhyme suggestions
router.post('/rhymes', authenticateToken, async (req, res) => {
  try {
    const { word, context } = req.body;
    if (!word || !String(word).trim()) {
      return res.status(400).json({ error: 'Please provide a word to rhyme.' });
    }
    const result = await suggestRhymes(word, context);
    res.json(result);
  } catch (err) {
    console.error('Rhyme error:', err);
    res.status(500).json({ error: 'Failed to generate rhyme suggestions.' });
  }
});

// Lyrics suggestions
router.post('/lyrics', authenticateToken, async (req, res) => {
  try {
    const { currentLyrics, section, mood, genre, language } = req.body;
    const result = await suggestLyrics({ currentLyrics, section, mood, genre, language });
    res.json(result);
  } catch (err) {
    console.error('Lyrics AI error:', err);
    res.status(500).json({ error: 'Failed to generate lyrics suggestions.' });
  }
});

// Song title suggestions
router.post('/titles', authenticateToken, async (req, res) => {
  try {
    const { lyrics, genre, mood } = req.body;
    const result = await suggestTitles({ lyrics, genre, mood });
    res.json(result);
  } catch (err) {
    console.error('Titles AI error:', err);
    res.status(500).json({ error: 'Failed to generate title suggestions.' });
  }
});

// Genre & mood suggestions
router.post('/genre-mood', authenticateToken, async (req, res) => {
  try {
    const { lyrics, description, bpm } = req.body;
    const result = await suggestGenreAndMood({ lyrics, description, bpm: bpm ? Number(bpm) : null });
    res.json(result);
  } catch (err) {
    console.error('Genre/mood AI error:', err);
    res.status(500).json({ error: 'Failed to analyze genre and mood.' });
  }
});

// AI-assisted conflict resolution
router.post('/resolve-conflict', authenticateToken, async (req, res) => {
  try {
    const { base, current, incoming } = req.body;
    const result = await resolveLyricsConflictAssist({ base, current, incoming });
    res.json(result);
  } catch (err) {
    console.error('Conflict assist error:', err);
    res.status(500).json({ error: 'Failed to assist conflict resolution.' });
  }
});

// BPM & Musical Key detection for an audio take inside a repository
router.post('/analyze-audio/:repoId/:takeId', optionalAuth, requireRepoRole('viewer'), async (req, res) => {
  try {
    const track = await Asset.findOne({
      repository: req.repository._id,
      'takes.takeId': req.params.takeId
    });

    if (!track) return res.status(404).json({ error: 'Audio take not found.' });
    const take = track.takes.find(t => t.takeId === req.params.takeId);
    if (!take) return res.status(404).json({ error: 'Audio take not found.' });

    const filename = path.basename(take.audioUrl);
    const fullPath = path.join(UPLOADS_DIR, filename);
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'Audio file not found on disk.' });
    }

    const analysis = analyzeAudioFile(fullPath);
    res.json({
      takeId: take.takeId,
      trackName: track.trackName,
      ...analysis
    });
  } catch (err) {
    console.error('Audio analysis error:', err);
    res.status(500).json({ error: 'Failed to analyze audio file.' });
  }
});

module.exports = router;
