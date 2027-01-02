const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const User = require('../models/User');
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
const { extractWaveformPeaks } = require('../services/audioService');
const { UPLOADS_DIR } = require('../middleware/upload');

/**
 * Generate a valid 44.1kHz 16-bit PCM WAV file buffer
 */
function createWavBuffer(durationSec, generatorFn) {
  const sampleRate = 44100;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataByteSize = numSamples * 2; // 16-bit = 2 bytes per sample
  const buffer = Buffer.alloc(44 + dataByteSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataByteSize, 4);
  buffer.write('WAVE', 8);

  // 'fmt ' chunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // subchunk size
  buffer.writeUInt16LE(1, 20);  // PCM format
  buffer.writeUInt16LE(1, 22);  // mono (1 channel)
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // byte rate (sampleRate * numChannels * bitsPerSample/8)
  buffer.writeUInt16LE(2, 32);  // block align
  buffer.writeUInt16LE(16, 34); // bits per sample

  // 'data' chunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataByteSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const sample = Math.max(-1, Math.min(1, generatorFn(t)));
    const int16 = Math.floor(sample * 32767);
    buffer.writeInt16LE(int16, 44 + i * 2);
  }

  return buffer;
}

// Generate sample stems on disk
function generateSampleStemFiles() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  const duration = 16; // 16 seconds loopable music demo

  // 1. Acoustic / Lead Guitar stem (Arpeggiated Em - C - G - D)
  const guitarPath = path.join(UPLOADS_DIR, 'adhoori-guitar-take-01.wav');
  if (!fs.existsSync(guitarPath)) {
    const guitarBuf = createWavBuffer(duration, (t) => {
      const chords = [164.81, 130.81, 196.00, 146.83]; // E3, C3, G3, D3
      const chord = chords[Math.floor((t * 2) % 4)];
      const pluck = Math.exp(-((t * 4) % 1) * 6);
      return (Math.sin(2 * Math.PI * chord * t) * 0.4 +
              Math.sin(2 * Math.PI * (chord * 1.5) * t) * 0.2 +
              Math.sin(2 * Math.PI * (chord * 2) * t) * 0.1) * pluck * 0.7;
    });
    fs.writeFileSync(guitarPath, guitarBuf);
  }

  // 2. Bass stem (Warm low 808-style bassline)
  const bassPath = path.join(UPLOADS_DIR, 'adhoori-bass-take-01.wav');
  if (!fs.existsSync(bassPath)) {
    const bassBuf = createWavBuffer(duration, (t) => {
      const notes = [41.20, 32.70, 49.00, 36.71]; // E1, C1, G1, D1
      const note = notes[Math.floor((t * 2) % 4)];
      const env = Math.exp(-((t * 2) % 1) * 3);
      return (Math.sin(2 * Math.PI * note * t) * 0.6 +
              Math.sin(2 * Math.PI * note * 2 * t) * 0.2) * env * 0.8;
    });
    fs.writeFileSync(bassPath, bassBuf);
  }

  // 3. Drums / Percussion stem (Tight acoustic kick & rim-click)
  const drumsPath = path.join(UPLOADS_DIR, 'adhoori-drums-take-01.wav');
  if (!fs.existsSync(drumsPath)) {
    const drumBuf = createWavBuffer(duration, (t) => {
      const beat = (t * 2) % 1;
      let sound = 0;
      // Kick on 1 and 3
      if (Math.floor(t * 2) % 2 === 0) {
        const kickFreq = 120 * Math.exp(-beat * 20);
        sound += Math.sin(2 * Math.PI * kickFreq * beat) * Math.exp(-beat * 10);
      } else {
        // Snare / rim on 2 and 4
        sound += (Math.random() * 2 - 1) * Math.exp(-beat * 14) * 0.4;
      }
      return sound * 0.7;
    });
    fs.writeFileSync(drumsPath, drumBuf);
  }

  // 4. Vocals stem (Lush vocal harmony melody)
  const vocalsPath = path.join(UPLOADS_DIR, 'adhoori-vocals-take-01.wav');
  if (!fs.existsSync(vocalsPath)) {
    const vocalBuf = createWavBuffer(duration, (t) => {
      const notes = [329.63, 392.00, 440.00, 493.88]; // E4, G4, A4, B4
      const note = notes[Math.floor((t * 1) % 4)];
      const vibrato = 1 + 0.015 * Math.sin(2 * Math.PI * 5.5 * t);
      const breath = (Math.random() - 0.5) * 0.03;
      return (Math.sin(2 * Math.PI * (note * vibrato) * t) * 0.5 +
              Math.sin(2 * Math.PI * (note * 2 * vibrato) * t) * 0.15 + breath) * 0.65;
    });
    fs.writeFileSync(vocalsPath, vocalBuf);
  }
}

// Helper: deterministic pseudo-random noise for drums/crackle
function seededNoise(i) {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

// Generate distinct musically tailored preview WAVs for each seeded repository
function generateRepoDemoSongFiles() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  const writeIfMissing = (filename, durationSec, generatorFn) => {
    const filePath = path.join(UPLOADS_DIR, filename);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, createWavBuffer(durationSec, generatorFn));
    }
    return filePath;
  };

  // 1. Adhoori Kahani — 96 BPM, E Minor, 4/4, Indie Folk / Rock
  writeIfMissing('adhoori-kahani-demo.wav', 20, (t) => {
    const beatDur = 60 / 96;
    const bar = Math.floor(t / (beatDur * 4)) % 4;
    const chords = [
      [164.81, 196.00, 246.94, 329.63], // Em
      [130.81, 196.00, 261.63, 329.63], // C
      [196.00, 246.94, 293.66, 392.00], // G
      [146.83, 220.00, 293.66, 369.99]  // D
    ];
    const bassNotes = [82.41, 65.41, 98.00, 73.42];
    const chord = chords[bar];
    const step = Math.floor((t / (beatDur / 2)) % 8);
    const arpNote = chord[[0, 2, 1, 3, 2, 1, 3, 2][step]];
    const arpEnv = Math.exp(-(((t % (beatDur / 2)) / (beatDur / 2)) * 3.8));
    const guitar = (Math.sin(2 * Math.PI * arpNote * t) * 0.55 + Math.sin(4 * Math.PI * arpNote * t) * 0.16) * arpEnv * 0.36;
    const bassEnv = Math.exp(-((t % (beatDur * 2)) / (beatDur * 2)) * 2.6);
    const bass = Math.sin(2 * Math.PI * bassNotes[bar] * t) * bassEnv * 0.28;
    const beatPhase = (t % beatDur) / beatDur;
    const beatNum = Math.floor(t / beatDur) % 4;
    const kick = (beatNum === 0 || beatNum === 2) ? Math.sin(2 * Math.PI * (105 * Math.exp(-beatPhase * 16) + 42) * beatPhase * beatDur) * Math.exp(-beatPhase * 9) * 0.32 : 0;
    const rim = (beatNum === 1 || beatNum === 3) ? seededNoise(Math.floor(t * 44100)) * Math.exp(-beatPhase * 22) * 0.14 : 0;
    const melodyNotes = [329.63, 392.00, 493.88, 440.00, 392.00, 329.63, 293.66, 329.63];
    const melIdx = Math.floor(t / (beatDur * 2)) % melodyNotes.length;
    const melEnv = Math.sin(Math.min(1, (t % (beatDur * 2)) / (beatDur * 2)) * Math.PI);
    const vibrato = 1 + 0.006 * Math.sin(2 * Math.PI * 5.2 * t);
    const lead = Math.sin(2 * Math.PI * melodyNotes[melIdx] * vibrato * t) * melEnv * 0.16;
    return (guitar + bass + kick + rim + lead) * Math.min(1, t / 0.25) * Math.min(1, (20 - t) / 1.2);
  });

  // 2. Laal Dhun — 128 BPM, A Minor, 4/4, Alternative / Indie (fuzz rock)
  writeIfMissing('laal-dhun-demo.wav', 16, (t) => {
    const beatDur = 60 / 128;
    const bar = Math.floor(t / (beatDur * 4)) % 4;
    const roots = [110.00, 87.31, 130.81, 98.00]; // A2, F2, C3, G2
    const root = roots[bar];
    const eighth = (t % (beatDur / 2)) / (beatDur / 2);
    const palmEnv = Math.exp(-eighth * 4.2) * 0.8 + 0.2;
    const rawRiff = Math.sin(2 * Math.PI * root * t) + 0.7 * Math.sin(2 * Math.PI * root * 1.498 * t) + 0.45 * Math.sin(2 * Math.PI * root * 2 * t);
    const fuzzGuitar = Math.tanh(rawRiff * 2.2) * palmEnv * 0.26;
    const bass = Math.tanh(Math.sin(2 * Math.PI * (root / 2) * t) * 1.5) * palmEnv * 0.26;
    const beatPhase = (t % beatDur) / beatDur;
    const beatNum = Math.floor(t / beatDur) % 4;
    const kick = (beatNum === 0 || beatNum === 2) ? Math.sin(2 * Math.PI * (120 * Math.exp(-beatPhase * 18) + 46) * beatPhase * beatDur) * Math.exp(-beatPhase * 10) * 0.36 : 0;
    const snare = (beatNum === 1 || beatNum === 3) ? (seededNoise(Math.floor(t * 44100)) * 0.7 + Math.sin(2 * Math.PI * 190 * beatPhase * beatDur) * 0.3) * Math.exp(-beatPhase * 14) * 0.24 : 0;
    const hat = seededNoise(Math.floor(t * 44100) + 17) * Math.exp(-eighth * 24) * 0.07;
    const hookNotes = [440, 523.25, 493.88, 392, 440, 329.63, 392, 440];
    const hookNote = hookNotes[Math.floor(t / beatDur) % hookNotes.length];
    const hook = Math.tanh(Math.sin(2 * Math.PI * hookNote * t) * 1.6) * Math.exp(-beatPhase * 2.4) * 0.14;
    return (fuzzGuitar + bass + kick + snare + hat + hook) * Math.min(1, t / 0.15) * Math.min(1, (16 - t) / 1.0);
  });

  // 3. Unreleased Midnight Vault — 92 BPM, F# Minor, 4/4, Ambient / Experimental
  writeIfMissing('midnight-vault-demo.wav', 20, (t) => {
    const barDur = (60 / 92) * 4;
    const bar = Math.floor(t / barDur) % 4;
    const chords = [
      [185.00, 220.00, 277.18, 329.63], // F#m7
      [146.83, 220.00, 277.18, 369.99], // Dmaj7
      [123.47, 185.00, 220.00, 293.66], // Bm7
      [138.59, 207.65, 246.94, 329.63]  // C#m7
    ];
    const chord = chords[bar];
    const barPos = (t % barDur) / barDur;
    const swell = Math.sin(barPos * Math.PI) * 0.85 + 0.15;
    let pad = 0;
    for (let i = 0; i < chord.length; i++) {
      const f = chord[i];
      pad += (Math.sin(2 * Math.PI * f * t) + Math.sin(2 * Math.PI * f * 1.004 * t)) * 0.06;
    }
    pad *= swell;
    const sub = Math.sin(2 * Math.PI * (chord[0] / 2) * t) * swell * 0.22;
    const bellStep = (t % (barDur / 2)) / (barDur / 2);
    const bellNote = chord[Math.floor(t / (barDur / 2)) % chord.length] * 2;
    const bell = Math.sin(2 * Math.PI * bellNote * t) * Math.exp(-bellStep * 4.5) * 0.14;
    return (pad + sub + bell) * Math.min(1, t / 0.8) * Math.min(1, (20 - t) / 1.8);
  });

  // 4. Nayi Subah — 114 BPM, D Major, 4/4, Pop / Hindi
  writeIfMissing('nayi-subah-demo.wav', 18, (t) => {
    const beatDur = 60 / 114;
    const bar = Math.floor(t / (beatDur * 4)) % 4;
    const chords = [
      [293.66, 369.99, 440.00, 587.33], // D
      [220.00, 277.18, 329.63, 440.00], // A
      [246.94, 293.66, 369.99, 493.88], // Bm
      [196.00, 246.94, 293.66, 392.00]  // G
    ];
    const bassNotes = [73.42, 55.00, 61.74, 49.00];
    const chord = chords[bar];
    const subStep = Math.floor((t / (beatDur / 2)) % 8);
    const arpFreq = chord[[0, 1, 2, 3, 2, 1, 2, 3][subStep]];
    const arpEnv = Math.exp(-(((t % (beatDur / 2)) / (beatDur / 2)) * 4.0));
    const synth = (Math.sin(2 * Math.PI * arpFreq * t) * 0.65 + Math.sin(4 * Math.PI * arpFreq * t) * 0.2) * arpEnv * 0.24;
    const beatPhase = (t % beatDur) / beatDur;
    const beatNum = Math.floor(t / beatDur) % 4;
    const bass = Math.sin(2 * Math.PI * bassNotes[bar] * 2 * t) * Math.exp(-beatPhase * 2.5) * 0.24;
    const kick = Math.sin(2 * Math.PI * (128 * Math.exp(-beatPhase * 20) + 48) * beatPhase * beatDur) * Math.exp(-beatPhase * 11) * 0.30;
    const clap = (beatNum === 1 || beatNum === 3) ? seededNoise(Math.floor(t * 44100) + 99) * Math.exp(-beatPhase * 18) * 0.14 : 0;
    const chordPad = (Math.sin(2 * Math.PI * chord[0] * t) + Math.sin(2 * Math.PI * chord[1] * t) + Math.sin(2 * Math.PI * chord[2] * t)) * 0.055;
    return (synth + bass + kick + clap + chordPad) * Math.min(1, t / 0.2) * Math.min(1, (18 - t) / 1.2);
  });

  // 5. Raat Ke Safar — 78 BPM, D Minor, 4/4, Lo-fi / Ambient
  writeIfMissing('raat-ke-safar-demo.wav', 20, (t) => {
    const beatDur = 60 / 78;
    const barDur = beatDur * 4;
    const bar = Math.floor(t / barDur) % 4;
    const chords = [
      [146.83, 174.61, 220.00, 261.63], // Dm7
      [196.00, 233.08, 293.66, 349.23], // Gm7
      [130.81, 164.81, 196.00, 246.94], // Cmaj7
      [110.00, 164.81, 196.00, 277.18]  // A7
    ];
    const chord = chords[bar];
    const wobble = 1 + 0.0025 * Math.sin(2 * Math.PI * 1.4 * t);
    const barEnv = Math.exp(-((t % barDur) / barDur) * 1.3);
    let rhodes = 0;
    for (let i = 0; i < chord.length; i++) {
      rhodes += (Math.sin(2 * Math.PI * chord[i] * wobble * t) * 0.8 + Math.sin(4 * Math.PI * chord[i] * wobble * t) * 0.12) * 0.11;
    }
    rhodes *= barEnv;
    const sub = Math.sin(2 * Math.PI * (chord[0] / 2) * t) * barEnv * 0.22;
    const beatPhase = (t % beatDur) / beatDur;
    const beatNum = Math.floor(t / beatDur) % 4;
    const kick = (beatNum === 0 || beatNum === 2) ? Math.sin(2 * Math.PI * (90 * Math.exp(-beatPhase * 15) + 40) * beatPhase * beatDur) * Math.exp(-beatPhase * 9) * 0.30 : 0;
    const snare = (beatNum === 1 || beatNum === 3) ? seededNoise(Math.floor(t * 44100) + 5) * Math.exp(-beatPhase * 18) * 0.13 : 0;
    const crackle = Math.abs(seededNoise(Math.floor(t * 1600))) > 0.992 ? seededNoise(Math.floor(t * 44100)) * 0.08 : 0;
    const hornNotes = [293.66, 349.23, 329.63, 261.63];
    const horn = Math.sin(2 * Math.PI * hornNotes[bar] * wobble * t) * Math.sin(((t % (beatDur * 2)) / (beatDur * 2)) * Math.PI) * 0.10;
    return (rhodes + sub + kick + snare + crackle + horn) * Math.min(1, t / 0.4) * Math.min(1, (20 - t) / 1.5);
  });

  // 6. Sheher Se Door — 88 BPM, G Major, 3/4, Acoustic / Chill waltz
  writeIfMissing('sheher-se-door-demo.wav', 18, (t) => {
    const beatDur = 60 / 88;
    const barDur = beatDur * 3; // 3/4 waltz
    const bar = Math.floor(t / barDur) % 4;
    const chords = [
      [196.00, 246.94, 293.66, 392.00], // G
      [164.81, 196.00, 246.94, 329.63], // Em
      [130.81, 196.00, 261.63, 329.63], // C
      [146.83, 220.00, 293.66, 369.99]  // D
    ];
    const chord = chords[bar];
    const waltzBeat = Math.floor((t % barDur) / beatDur);
    const beatPhase = (t % beatDur) / beatDur;
    const pluckEnv = Math.exp(-beatPhase * 4.5);
    let acoustic = 0;
    if (waltzBeat === 0) {
      acoustic = (Math.sin(2 * Math.PI * (chord[0] / 2) * t) * 0.7 + Math.sin(2 * Math.PI * chord[0] * t) * 0.35) * pluckEnv * 0.34;
    } else {
      const f1 = chord[waltzBeat];
      const f2 = chord[3];
      acoustic = (Math.sin(2 * Math.PI * f1 * t) * 0.4 + Math.sin(2 * Math.PI * f2 * t) * 0.35 + Math.sin(4 * Math.PI * f1 * t) * 0.1) * pluckEnv * 0.28;
    }
    const warmMelody = [392.00, 493.88, 523.25, 440.00];
    const melEnv = Math.sin(((t % barDur) / barDur) * Math.PI);
    const topLine = Math.sin(2 * Math.PI * warmMelody[bar] * t) * melEnv * 0.12;
    return (acoustic + topLine) * Math.min(1, t / 0.35) * Math.min(1, (18 - t) / 1.4);
  });
}

async function seedInitialData() {
  const userCount = await User.countDocuments();
  if (userCount > 0) {
    console.log('[Seed] Database already contains records. Skipping seed.');
    return;
  }

  console.log('[Seed] Generating music stems and seeding demo repository "Adhoori-Kahani"...');
  generateSampleStemFiles();
  generateRepoDemoSongFiles();

  // Create demo users
  const defaultPassword = 'Password123!';
  const pwHash = await User.hashPassword(defaultPassword);

  const vikash = await new User({
    username: 'vikash',
    email: 'vikash@musiccollab.io',
    passwordHash: pwHash,
    displayName: 'Vikash Sharma',
    primaryRole: 'Songwriter & Producer',
    instruments: ['Acoustic Guitar', 'Vocals', 'Piano'],
    bio: 'Songwriter and indie producer. Building honest songs one stem at a time.'
  }).save();

  const maya = await new User({
    username: 'maya-vocals',
    email: 'maya@musiccollab.io',
    passwordHash: pwHash,
    displayName: 'Maya Patel',
    primaryRole: 'Lead Vocalist & Lyricist',
    instruments: ['Lead Vocals', 'Harmonies'],
    bio: 'Classical Hindustani meets contemporary soul.'
  }).save();

  const arjun = await new User({
    username: 'arjun-drums',
    email: 'arjun@musiccollab.io',
    passwordHash: pwHash,
    displayName: 'Arjun Mehta',
    primaryRole: 'Drummer & Percussionist',
    instruments: ['Acoustic Kit', 'Cajon', 'Glockenspiel'],
    bio: 'Pocket drummer, timekeeper.'
  }).save();

  const sid = await new User({
    username: 'sid-guitar',
    email: 'sid@musiccollab.io',
    passwordHash: pwHash,
    displayName: 'Siddharth Roy',
    primaryRole: 'Lead Guitarist',
    instruments: ['Electric Guitar', 'Pedalboard FX'],
    bio: 'Ambient textures and crisp solos.'
  }).save();

  const neha = await new User({
    username: 'neha',
    email: 'neha@musiccollab.io',
    passwordHash: pwHash,
    displayName: 'Neha Sharma',
    primaryRole: 'Vocalist & Producer',
    instruments: ['Vocals', 'Synths'],
    bio: 'Lo-fi beats, ambient dream pop, warm vocals.'
  }).save();

  const rohan = await new User({
    username: 'rohan',
    email: 'rohan@musiccollab.io',
    passwordHash: pwHash,
    displayName: 'Rohan Verma',
    primaryRole: 'Bass & Arrangement',
    instruments: ['Bass', 'Keys'],
    bio: 'Groove-first basslines and arrangements.'
  }).save();

  await new User({
    username: 'kabir-synth',
    email: 'kabir@musiccollab.io',
    passwordHash: pwHash,
    displayName: 'Kabir Nair',
    primaryRole: 'Synth & Electronic',
    instruments: ['Analog Synth', 'Drum Machine', 'Ableton'],
    bio: 'Analog synth head turning dusty arpeggios and midnight drum machines into hypnotic electronic cuts.',
    location: 'Mumbai, IN'
  }).save();

  await new User({
    username: 'ananya-keys',
    email: 'ananya@musiccollab.io',
    passwordHash: pwHash,
    displayName: 'Ananya Iyer',
    primaryRole: 'Keys & Composer',
    instruments: ['Piano', 'Rhodes', 'Composition'],
    bio: 'Classically trained pianist weaving warm upright voicings and cinematic chord progressions.',
    location: 'Chennai, IN'
  }).save();

  await new User({
    username: 'dev-mix',
    email: 'dev@musiccollab.io',
    passwordHash: pwHash,
    displayName: 'Dev Malhotra',
    primaryRole: 'Mixing & Mastering',
    instruments: ['Mixing', 'Mastering', 'Sound Design'],
    bio: 'Dynamic mix engineer focused on wide stereo imaging and preserving raw acoustic emotion.',
    location: 'Delhi, IN'
  }).save();

  await new User({
    username: 'tara-strings',
    email: 'tara@musiccollab.io',
    passwordHash: pwHash,
    displayName: 'Tara Menon',
    primaryRole: 'Strings & Violin',
    instruments: ['Violin', 'Cello', 'Arrangement'],
    bio: 'Acoustic string arranger adding intimate violin swells and warm organic textures to indie tracks.',
    location: 'Kochi, IN'
  }).save();

  // Create the flagship repository: "Adhoori Kahani"
  const repo = new SongRepository({
    name: 'Adhoori Kahani',
    slug: 'adhoori-kahani',
    description: 'An acoustic indie-rock ballad about unresolved memories, unfinished letters, and quiet highway drives.',
    genre: 'Indie Folk / Rock',
    bpm: 96,
    keySignature: 'E Minor',
    timeSignature: '4/4',
    status: 'Tracking',
    visibility: 'public',
    isPinned: true,
    collaborationStatus: 'open',
    lookingFor: ['Vocal Harmonies', 'Ambient Guitar', 'Mixing'],
    owner: vikash._id,
    defaultBranch: 'main',
    protectedBranches: ['main']
  });
  await repo.save();

  // Add members with roles
  await new RepositoryMember({
    repository: repo._id,
    user: maya._id,
    role: 'maintainer',
    instrumentRole: 'Lead Vocals & Lyricist',
    invitedBy: vikash._id
  }).save();

  await new RepositoryMember({
    repository: repo._id,
    user: arjun._id,
    role: 'contributor',
    instrumentRole: 'Drums / Percussion',
    invitedBy: vikash._id
  }).save();

  await new RepositoryMember({
    repository: repo._id,
    user: sid._id,
    role: 'contributor',
    instrumentRole: 'Lead & Ambient Guitar',
    invitedBy: vikash._id
  }).save();

  // Create branches: main, vocals/maya-v2, guitar/ambient-take
  const initialCommitHash = 'a47b192';
  const initialCommit = new Commit({
    repository: repo._id,
    branch: 'main',
    commitHash: initialCommitHash,
    message: 'Initial song setup: chords, arrangement notes & intro verse lyrics',
    author: vikash._id,
    snapshot: {
      lyrics: {
        content: `[Intro]
(Soft acoustic picking in E minor)

[Verse 1]
Khidki pe bachi hai dhoop thodi si
Dhoondhe tujhe ye raahein khoi si
Kagaz pe jo likhi thi baatein
Woh raat mein hi reh gayi

[Chorus]
Adhoori kahani, adhoore se hum
Chalte rahe be-irada kadam
Na manzil ka pata, na lautne ka gham
Adhoori kahani, adhoore se hum

[Verse 2]
Khaamoshiyon mein dabi ek sada
Poochhe hawaon se tera pata

[Bridge]
Kash yeh lamha yahin theher jaye
Raste naye koi mod le jaye

[Outro]
Adhoore se hum...
Adhoori kahani...`,
        sections: [
          { id: 'sec-intro', label: 'Intro', lines: ['(Soft acoustic picking in E minor)'] },
          { id: 'sec-v1', label: 'Verse 1', lines: ['Khidki pe bachi hai dhoop thodi si', 'Dhoondhe tujhe ye raahein khoi si', 'Kagaz pe jo likhi thi baatein', 'Woh raat mein hi reh gayi'] },
          { id: 'sec-chorus', label: 'Chorus', lines: ['Adhoori kahani, adhoore se hum', 'Chalte rahe be-irada kadam', 'Na manzil ka pata, na lautne ka gham', 'Adhoori kahani, adhoore se hum'] },
          { id: 'sec-v2', label: 'Verse 2', lines: ['Khaamoshiyon mein dabi ek sada', 'Poochhe hawaon se tera pata'] },
          { id: 'sec-bridge', label: 'Bridge', lines: ['Kash yeh lamha yahin theher jaye', 'Raste naye koi mod le jaye'] },
          { id: 'sec-outro', label: 'Outro', lines: ['Adhoore se hum...', 'Adhoori kahani...'] }
        ],
        version: 1
      },
      tracks: []
    },
    changes: {
      lyricsChanged: true
    }
  });
  await initialCommit.save();

  const mainBranch = new Branch({
    repository: repo._id,
    name: 'main',
    headCommit: initialCommit._id,
    isProtected: true,
    createdBy: vikash._id
  });
  await mainBranch.save();

  // Create contributor branch: vocals/maya-harmonies with REAL divergent lyrics & commit!
  const vocalsLyricsText = `[Intro]
(Soft acoustic picking in E minor)

[Verse 1]
Khidki pe bachi hai dhoop thodi si
Dhoondhe tujhe ye raahein khoi si
Kagaz pe jo likhi thi baatein
Woh raat mein hi reh gayi

[Chorus]
Adhoori kahani, adhoore se hum
Chalte rahe be-irada kadam
Na manzil ka pata, na lautne ka gham
Adhoori kahani, adhoore se hum
(Ooh, higher octave harmony enters here)

[Verse 2]
Khaamoshiyon mein dabi ek sada
Poochhe hawaon se tera pata

[Bridge]
Kash yeh lamha yahin theher jaye
Raste naye koi mod le jaye

[Outro]
Adhoore se hum...
Adhoori kahani...
(Soft vocal fade into E minor pad)`;

  const mayaCommit = new Commit({
    repository: repo._id,
    branch: 'vocals/maya-harmonies',
    commitHash: 'c91f4a2',
    parentCommits: [initialCommit._id],
    message: 'Add chorus higher-octave harmony cues and outro vocal fade notes',
    author: maya._id,
    snapshot: {
      lyrics: { content: vocalsLyricsText, sections: [], version: 2 },
      tracks: [
        { trackName: 'Acoustic Guitar', category: 'guitar', takeId: 'take-gt-01', takeNumber: 1, label: 'Take 01 (Fingerpicked Martin D-28)', audioUrl: '/uploads/audio/adhoori-guitar-take-01.wav', duration: 16 },
        { trackName: 'Lead Vocals', category: 'vocals', takeId: 'take-vc-02', takeNumber: 2, label: 'Take 02 (Higher Octave Harmony)', audioUrl: '/uploads/audio/adhoori-vocals-take-01.wav', duration: 16 }
      ]
    },
    changes: {
      lyricsChanged: true,
      addedTakes: [{ trackName: 'Lead Vocals', takeNumber: 2, label: 'Take 02 (Higher Octave Harmony)' }]
    },
    createdAt: new Date(Date.now() - 3600000 * 5)
  });
  await mayaCommit.save();

  const vocalsBranch = new Branch({
    repository: repo._id,
    name: 'vocals/maya-harmonies',
    createdFromBranch: 'main',
    headCommit: mayaCommit._id,
    isProtected: false,
    createdBy: maya._id
  });
  await vocalsBranch.save();

  // Seed LyricsDocument & Assets for vocals/maya-harmonies so PR diff works!
  await new LyricsDocument({
    repository: repo._id,
    branch: 'vocals/maya-harmonies',
    title: 'Adhoori Kahani - Maya Harmonies',
    rawText: vocalsLyricsText,
    sections: [
      { sectionId: 's-chorus', label: 'Chorus', lines: [
        { lineId: 'l-5', text: 'Adhoori kahani, adhoore se hum', contributor: maya._id, contributorName: maya.displayName },
        { lineId: 'l-8b', text: '(Ooh, higher octave harmony enters here)', contributor: maya._id, contributorName: maya.displayName }
      ]}
    ],
    version: 2,
    draft: { rawText: vocalsLyricsText, lastEditedBy: maya._id, lastSavedAt: new Date(Date.now() - 3600000 * 5) },
    publishedCommitId: mayaCommit._id
  }).save();

  // Create contributor branch: guitar/ambient-textures
  const guitarCommit = new Commit({
    repository: repo._id,
    branch: 'guitar/ambient-textures',
    commitHash: 'd44e7b8',
    parentCommits: [initialCommit._id],
    message: 'Add ambient shimmer guitar swell notes for Bridge transition',
    author: sid._id,
    snapshot: {
      lyrics: { content: initialCommit.snapshot.lyrics.content, sections: [], version: 1 },
      tracks: [
        { trackName: 'Acoustic Guitar', category: 'guitar', takeId: 'take-gt-01', takeNumber: 1, label: 'Take 01 (Fingerpicked Martin D-28)', audioUrl: '/uploads/audio/adhoori-guitar-take-01.wav', duration: 16 },
        { trackName: 'Ambient Swells', category: 'guitar', takeId: 'take-amb-01', takeNumber: 1, label: 'Take 01 (Shimmer Delay)', audioUrl: '/uploads/audio/adhoori-guitar-take-01.wav', duration: 16 }
      ]
    },
    changes: {
      lyricsChanged: false,
      addedTakes: [{ trackName: 'Ambient Swells', takeNumber: 1, label: 'Take 01 (Shimmer Delay)' }]
    },
    createdAt: new Date(Date.now() - 3600000 * 3)
  });
  await guitarCommit.save();

  const guitarBranch = new Branch({
    repository: repo._id,
    name: 'guitar/ambient-textures',
    createdFromBranch: 'main',
    headCommit: guitarCommit._id,
    isProtected: false,
    createdBy: sid._id
  });
  await guitarBranch.save();

  await new LyricsDocument({
    repository: repo._id,
    branch: 'guitar/ambient-textures',
    title: 'Adhoori Kahani - Ambient Guitar',
    rawText: initialCommit.snapshot.lyrics.content,
    sections: [],
    version: 1,
    draft: { rawText: initialCommit.snapshot.lyrics.content, lastEditedBy: sid._id, lastSavedAt: new Date(Date.now() - 3600000 * 3) },
    publishedCommitId: guitarCommit._id
  }).save();

  // Create LyricsDocument for main
  const mainLyrics = new LyricsDocument({
    repository: repo._id,
    branch: 'main',
    title: 'Adhoori Kahani - Official Lyrics',
    rawText: `[Intro]
(Soft acoustic picking in E minor)

[Verse 1]
Khidki pe bachi hai dhoop thodi si
Dhoondhe tujhe ye raahein khoi si
Kagaz pe jo likhi thi baatein
Woh raat mein hi reh gayi

[Chorus]
Adhoori kahani, adhoore se hum
Chalte rahe be-irada kadam
Na manzil ka pata, na lautne ka gham
Adhoori kahani, adhoore se hum

[Verse 2]
Khaamoshiyon mein dabi ek sada
Poochhe hawaon se tera pata

[Bridge]
Kash yeh lamha yahin theher jaye
Raste naye koi mod le jaye

[Outro]
Adhoore se hum...
Adhoori kahani...`,
    sections: [
      { sectionId: 's-intro', label: 'Intro', lines: [{ lineId: 'l-0', text: '(Soft acoustic picking in E minor)', contributor: vikash._id, contributorName: vikash.displayName }] },
      { sectionId: 's-v1', label: 'Verse 1', lines: [
        { lineId: 'l-1', text: 'Khidki pe bachi hai dhoop thodi si', contributor: vikash._id, contributorName: vikash.displayName },
        { lineId: 'l-2', text: 'Dhoondhe tujhe ye raahein khoi si', contributor: vikash._id, contributorName: vikash.displayName },
        { lineId: 'l-3', text: 'Kagaz pe jo likhi thi baatein', contributor: vikash._id, contributorName: vikash.displayName },
        { lineId: 'l-4', text: 'Woh raat mein hi reh gayi', contributor: vikash._id, contributorName: vikash.displayName }
      ]},
      { sectionId: 's-chorus', label: 'Chorus', lines: [
        { lineId: 'l-5', text: 'Adhoori kahani, adhoore se hum', contributor: maya._id, contributorName: maya.displayName },
        { lineId: 'l-6', text: 'Chalte rahe be-irada kadam', contributor: maya._id, contributorName: maya.displayName },
        { lineId: 'l-7', text: 'Na manzil ka pata, na lautne ka gham', contributor: maya._id, contributorName: maya.displayName },
        { lineId: 'l-8', text: 'Adhoori kahani, adhoore se hum', contributor: maya._id, contributorName: maya.displayName }
      ]},
      { sectionId: 's-v2', label: 'Verse 2', lines: [
        { lineId: 'l-9', text: 'Khaamoshiyon mein dabi ek sada', contributor: vikash._id, contributorName: vikash.displayName },
        { lineId: 'l-10', text: 'Poochhe hawaon se tera pata', contributor: vikash._id, contributorName: vikash.displayName }
      ]},
      { sectionId: 's-bridge', label: 'Bridge', lines: [
        { lineId: 'l-11', text: 'Kash yeh lamha yahin theher jaye', contributor: vikash._id, contributorName: vikash.displayName },
        { lineId: 'l-12', text: 'Raste naye koi mod le jaye', contributor: vikash._id, contributorName: vikash.displayName }
      ]},
      { sectionId: 's-outro', label: 'Outro', lines: [
        { lineId: 'l-13', text: 'Adhoore se hum...', contributor: maya._id, contributorName: maya.displayName },
        { lineId: 'l-14', text: 'Adhoori kahani...', contributor: maya._id, contributorName: maya.displayName }
      ]}
    ],
    version: 1,
    draft: {
      rawText: `[Intro]
(Soft acoustic picking in E minor)

[Verse 1]
Khidki pe bachi hai dhoop thodi si
Dhoondhe tujhe ye raahein khoi si
Kagaz pe jo likhi thi baatein
Woh raat mein hi reh gayi

[Chorus]
Adhoori kahani, adhoore se hum
Chalte rahe be-irada kadam
Na manzil ka pata, na lautne ka gham
Adhoori kahani, adhoore se hum

[Verse 2]
Khaamoshiyon mein dabi ek sada
Poochhe hawaon se tera pata

[Bridge]
Kash yeh lamha yahin theher jaye
Raste naye koi mod le jaye

[Outro]
Adhoore se hum...
Adhoori kahani...`,
      lastEditedBy: vikash._id,
      lastSavedAt: new Date()
    },
    publishedCommitId: initialCommit._id
  });
  await mainLyrics.save();

  // Add tracks on main branch
  const guitarPath = path.join(UPLOADS_DIR, 'adhoori-guitar-take-01.wav');
  const bassPath = path.join(UPLOADS_DIR, 'adhoori-bass-take-01.wav');
  const drumsPath = path.join(UPLOADS_DIR, 'adhoori-drums-take-01.wav');
  const vocalsPath = path.join(UPLOADS_DIR, 'adhoori-vocals-take-01.wav');

  const guitarTrack = new Asset({
    repository: repo._id,
    branch: 'main',
    trackName: 'Acoustic Guitar',
    category: 'guitar',
    activeTakeId: 'take-gt-01',
    volume: 78,
    pan: -15,
    takes: [{
      takeId: 'take-gt-01',
      takeNumber: 1,
      label: 'Take 01 (Fingerpicked Martin D-28)',
      audioUrl: '/uploads/audio/adhoori-guitar-take-01.wav',
      originalFileName: 'adhoori-guitar-take-01.wav',
      duration: 16,
      sampleRate: 44100,
      fileSize: fs.existsSync(guitarPath) ? fs.statSync(guitarPath).size : 1411244,
      waveformData: extractWaveformPeaks(guitarPath, 100),
      uploadedBy: vikash._id,
      notes: 'Recorded with dual stereo condenser mics. Clean take.',
      createdAt: new Date(Date.now() - 3600000 * 24)
    }]
  });
  await guitarTrack.save();

  const bassTrack = new Asset({
    repository: repo._id,
    branch: 'main',
    trackName: 'Sub Bass & Warm 808',
    category: 'bass',
    activeTakeId: 'take-bs-01',
    volume: 82,
    pan: 0,
    takes: [{
      takeId: 'take-bs-01',
      takeNumber: 1,
      label: 'Take 01 (Fender Precision DI)',
      audioUrl: '/uploads/audio/adhoori-bass-take-01.wav',
      originalFileName: 'adhoori-bass-take-01.wav',
      duration: 16,
      sampleRate: 44100,
      fileSize: fs.existsSync(bassPath) ? fs.statSync(bassPath).size : 1411244,
      waveformData: extractWaveformPeaks(bassPath, 100),
      uploadedBy: vikash._id,
      notes: 'Warm low end foundation for the chorus drop.',
      createdAt: new Date(Date.now() - 3600000 * 18)
    }]
  });
  await bassTrack.save();

  const drumsTrack = new Asset({
    repository: repo._id,
    branch: 'main',
    trackName: 'Acoustic Drums',
    category: 'drums',
    activeTakeId: 'take-dr-01',
    volume: 72,
    pan: 0,
    takes: [{
      takeId: 'take-dr-01',
      takeNumber: 1,
      label: 'Take 01 (Rim-click & Kick groove)',
      audioUrl: '/uploads/audio/adhoori-drums-take-01.wav',
      originalFileName: 'adhoori-drums-take-01.wav',
      duration: 16,
      sampleRate: 44100,
      fileSize: fs.existsSync(drumsPath) ? fs.statSync(drumsPath).size : 1411244,
      waveformData: extractWaveformPeaks(drumsPath, 100),
      uploadedBy: arjun._id,
      notes: 'Subtle acoustic pocket drums with brushes.',
      createdAt: new Date(Date.now() - 3600000 * 12)
    }]
  });
  await drumsTrack.save();

  const vocalsTrack = new Asset({
    repository: repo._id,
    branch: 'main',
    trackName: 'Lead Vocals',
    category: 'vocals',
    activeTakeId: 'take-vc-01',
    volume: 88,
    pan: 0,
    takes: [{
      takeId: 'take-vc-01',
      takeNumber: 1,
      label: 'Take 01 (Dry Verse & Chorus Guide)',
      audioUrl: '/uploads/audio/adhoori-vocals-take-01.wav',
      originalFileName: 'adhoori-vocals-take-01.wav',
      duration: 16,
      sampleRate: 44100,
      fileSize: fs.existsSync(vocalsPath) ? fs.statSync(vocalsPath).size : 1411244,
      waveformData: extractWaveformPeaks(vocalsPath, 100),
      uploadedBy: maya._id,
      notes: 'Main vocal line sung in Neumann U87 clone. Slightly dry for reverb tweaking.',
      createdAt: new Date(Date.now() - 3600000 * 6)
    }]
  });
  await vocalsTrack.save();

  // Mirror tracks into feature branches so branch comparisons & PR merges have rich diffs
  await new Asset({
    repository: repo._id,
    branch: 'vocals/maya-harmonies',
    trackName: 'Acoustic Guitar',
    category: 'guitar',
    activeTakeId: 'take-gt-01',
    volume: 78,
    pan: -15,
    takes: guitarTrack.takes
  }).save();

  await new Asset({
    repository: repo._id,
    branch: 'vocals/maya-harmonies',
    trackName: 'Lead Vocals',
    category: 'vocals',
    activeTakeId: 'take-vc-02',
    volume: 88,
    pan: 0,
    takes: [
      ...vocalsTrack.takes,
      {
        takeId: 'take-vc-02',
        takeNumber: 2,
        label: 'Take 02 (Higher Octave Harmony)',
        audioUrl: '/uploads/audio/adhoori-vocals-take-01.wav',
        originalFileName: 'adhoori-vocals-harmony-take-02.wav',
        duration: 16,
        sampleRate: 44100,
        fileSize: fs.existsSync(vocalsPath) ? fs.statSync(vocalsPath).size : 1411244,
        waveformData: extractWaveformPeaks(vocalsPath, 100),
        uploadedBy: maya._id,
        notes: '3-part harmony layer for the chorus.',
        createdAt: new Date(Date.now() - 3600000 * 5)
      }
    ]
  }).save();

  await new Asset({
    repository: repo._id,
    branch: 'guitar/ambient-textures',
    trackName: 'Ambient Swells',
    category: 'guitar',
    activeTakeId: 'take-amb-01',
    volume: 68,
    pan: 25,
    takes: [{
      takeId: 'take-amb-01',
      takeNumber: 1,
      label: 'Take 01 (Shimmer Reverb Swells)',
      audioUrl: '/uploads/audio/adhoori-guitar-take-01.wav',
      originalFileName: 'adhoori-ambient-swells-01.wav',
      duration: 16,
      sampleRate: 44100,
      fileSize: fs.existsSync(guitarPath) ? fs.statSync(guitarPath).size : 1411244,
      waveformData: extractWaveformPeaks(guitarPath, 100),
      uploadedBy: sid._id,
      notes: 'Strymon BigSky bloom swell into bridge.',
      createdAt: new Date(Date.now() - 3600000 * 3)
    }]
  }).save();

  // Create commit 2: Stems added
  const commit2Hash = 'b82e910';
  const commit2 = new Commit({
    repository: repo._id,
    branch: 'main',
    commitHash: commit2Hash,
    parentCommits: [initialCommit._id],
    message: 'Added foundational rhythm stems: Acoustic Guitar, Sub Bass & Pocket Drums',
    author: vikash._id,
    snapshot: {
      lyrics: {
        content: mainLyrics.rawText,
        sections: mainLyrics.sections.map(s => ({ id: s.sectionId, label: s.label, lines: s.lines.map(l => l.text) })),
        version: 1
      },
      tracks: [
        { trackName: 'Acoustic Guitar', category: 'guitar', takeId: 'take-gt-01', takeNumber: 1, label: 'Take 01 (Fingerpicked Martin D-28)', audioUrl: '/uploads/audio/adhoori-guitar-take-01.wav', duration: 16 },
        { trackName: 'Sub Bass & Warm 808', category: 'bass', takeId: 'take-bs-01', takeNumber: 1, label: 'Take 01 (Fender Precision DI)', audioUrl: '/uploads/audio/adhoori-bass-take-01.wav', duration: 16 },
        { trackName: 'Acoustic Drums', category: 'drums', takeId: 'take-dr-01', takeNumber: 1, label: 'Take 01 (Rim-click & Kick groove)', audioUrl: '/uploads/audio/adhoori-drums-take-01.wav', duration: 16 }
      ]
    },
    changes: {
      lyricsChanged: false,
      addedTakes: [
        { trackName: 'Acoustic Guitar', takeNumber: 1, label: 'Take 01' },
        { trackName: 'Sub Bass & Warm 808', takeNumber: 1, label: 'Take 01' },
        { trackName: 'Acoustic Drums', takeNumber: 1, label: 'Take 01' }
      ]
    },
    createdAt: new Date(Date.now() - 3600000 * 12)
  });
  await commit2.save();

  mainBranch.headCommit = commit2._id;
  await mainBranch.save();

  // Create an open Pull Request from Maya for review
  const pr1 = new PullRequest({
    repository: repo._id,
    prNumber: 1,
    title: 'Add higher octave vocal harmonies to Chorus section',
    description: 'Recorded 3-part vocal harmonies on the chorus "Adhoori kahani, adhoore se hum". Cleaned up breaths and aligned timings with the acoustic guitar transients. Please listen and approve!',
    sourceBranch: 'vocals/maya-harmonies',
    targetBranch: 'main',
    status: 'open',
    author: maya._id,
    reviewers: [
      {
        user: vikash._id,
        status: 'pending',
        note: ''
      }
    ],
    diffSummary: {
      lyricsChanged: false,
      addedTakesCount: 1,
      hasConflicts: false,
      conflicts: []
    }
  });
  await pr1.save();

  // Create Song 2: "Raat Ke Safar" (Lo-fi • Ambient)
  const repo2 = new SongRepository({
    name: 'Raat Ke Safar',
    slug: 'raat-ke-safar',
    description: 'Late-night lo-fi chillhop track with rain textures, Rhodes chords and muted trumpet.',
    genre: 'Lo-fi / Ambient',
    bpm: 78,
    keySignature: 'D Minor',
    timeSignature: '4/4',
    status: 'Mixing',
    visibility: 'public',
    owner: neha._id,
    defaultBranch: 'main',
    protectedBranches: ['main'],
    updatedAt: new Date(Date.now() - 3600000 * 24 * 5)
  });
  await repo2.save();
  await new RepositoryMember({ repository: repo2._id, user: vikash._id, role: 'maintainer', instrumentRole: 'Mix & Master' }).save();
  await new RepositoryMember({ repository: repo2._id, user: arjun._id, role: 'contributor', instrumentRole: 'Lo-fi Drum Beats' }).save();

  // Create Song 3: "Laal Dhun" (Alternative • Indie)
  const repo3 = new SongRepository({
    name: 'Laal Dhun',
    slug: 'laal-dhun',
    description: 'Punchy alternative indie rock with fuzz bass, driving rhythm and soaring vocals.',
    genre: 'Alternative / Indie',
    bpm: 128,
    keySignature: 'A Minor',
    timeSignature: '4/4',
    status: 'Tracking',
    visibility: 'public',
    isPinned: true,
    collaborationStatus: 'open',
    lookingFor: ['Drums', 'Fuzz Bass', 'Lead Vocals'],
    owner: vikash._id,
    defaultBranch: 'main',
    protectedBranches: ['main'],
    updatedAt: new Date(Date.now() - 3600000 * 24 * 7)
  });
  await repo3.save();
  await new RepositoryMember({ repository: repo3._id, user: sid._id, role: 'contributor', instrumentRole: 'Fuzz Guitar' }).save();
  await new RepositoryMember({ repository: repo3._id, user: rohan._id, role: 'contributor', instrumentRole: 'Bass' }).save();

  // Create Song 4: "Sheher Se Door" (Acoustic • Chill)
  const repo4 = new SongRepository({
    name: 'Sheher Se Door',
    slug: 'sheher-se-door',
    description: 'Gentle fingerstyle acoustic ballad capturing sunset over the hills.',
    genre: 'Acoustic / Chill',
    bpm: 88,
    keySignature: 'G Major',
    timeSignature: '3/4',
    status: 'Arrangement',
    visibility: 'public',
    owner: arjun._id,
    defaultBranch: 'main',
    protectedBranches: ['main'],
    updatedAt: new Date(Date.now() - 3600000 * 24 * 8)
  });
  await repo4.save();
  await new RepositoryMember({ repository: repo4._id, user: vikash._id, role: 'contributor', instrumentRole: 'Acoustic Guitar' }).save();
  await new RepositoryMember({ repository: repo4._id, user: neha._id, role: 'contributor', instrumentRole: 'Backing Vocals' }).save();

  // Create Song 5: "Nayi Subah" (Pop • Hindi)
  const repo5 = new SongRepository({
    name: 'Nayi Subah',
    slug: 'nayi-subah',
    description: 'Upbeat Hindi indie-pop with uplifting synth hooks, acoustic strumming, and crisp percussion.',
    genre: 'Pop / Hindi',
    bpm: 114,
    keySignature: 'D Major',
    timeSignature: '4/4',
    status: 'Tracking',
    visibility: 'public',
    isPinned: false,
    collaborationStatus: 'open',
    lookingFor: ['Synths', 'Percussion', 'Mastering'],
    owner: vikash._id,
    defaultBranch: 'main',
    protectedBranches: ['main'],
    updatedAt: new Date(Date.now() - 3600000 * 24 * 14)
  });
  await repo5.save();
  await new RepositoryMember({ repository: repo5._id, user: maya._id, role: 'contributor', instrumentRole: 'Lead Vocals' }).save();
  await new RepositoryMember({ repository: repo5._id, user: sid._id, role: 'contributor', instrumentRole: 'Electric Guitar' }).save();
  await new RepositoryMember({ repository: repo5._id, user: rohan._id, role: 'contributor', instrumentRole: 'Bass' }).save();

  // Helper to seed main branch, initial commit, lyrics doc, and sample stems for secondary repos
  const secondaryRepos = [
    { doc: repo2, owner: neha, lyrics: '[Intro]\n(Rain on window, soft Rhodes chords)\n\n[Verse 1]\nNeon reflections on the wet asphalt\nCity slowing down as the midnight halts\n\n[Chorus]\nRaat ke safar mein kho jaayein hum\nSaath hai ye dhun, bhool jaayein gham' },
    { doc: repo3, owner: vikash, lyrics: '[Intro]\n(Overdriven fuzz guitar riff)\n\n[Verse 1]\nTurning up the static till the speakers shake\nEvery single chord is a vow we break\n\n[Chorus]\nLaal dhun mein jalti hai raat\nChalti hai dhadkan apni hi baat' },
    { doc: repo4, owner: arjun, lyrics: '[Intro]\n(3/4 fingerstyle acoustic waltz)\n\n[Verse 1]\nSheher se door, pahadon ki chhaon\nDheere chalti hai waqt ki naav\n\n[Chorus]\nKhule aasmaan ke neeche\nSaare shor reh gaye peeche' },
    { doc: repo5, owner: vikash, lyrics: '[Intro]\n(Bright synth arpeggio in D major)\n\n[Verse 1]\nGolden morning spilling through the blinds\nLeaving all the heavy yesterdays behind\n\n[Chorus]\nNayi subah hai, nayi hai sada\nAaj hawaon mein khushi ki wafa' }
  ];

  for (const item of secondaryRepos) {
    const h = crypto.randomBytes(4).toString('hex');
    const c = await new Commit({
      repository: item.doc._id,
      branch: 'main',
      commitHash: h,
      message: `Initial demo arrangement & lyrics for "${item.doc.name}"`,
      author: item.owner._id,
      snapshot: { lyrics: { content: item.lyrics, sections: [], version: 1 }, tracks: [] },
      changes: { lyricsChanged: true }
    }).save();

    await new Branch({
      repository: item.doc._id,
      name: 'main',
      headCommit: c._id,
      isProtected: true,
      createdBy: item.owner._id
    }).save();

    await new LyricsDocument({
      repository: item.doc._id,
      branch: 'main',
      title: `${item.doc.name} - Lyrics`,
      rawText: item.lyrics,
      sections: [],
      version: 1,
      draft: { rawText: item.lyrics, lastEditedBy: item.owner._id, lastSavedAt: new Date() },
      publishedCommitId: c._id
    }).save();
  }

  // Create Song 6: Private demo repo to verify private access controls
  const privateRepo = await new SongRepository({
    name: 'Unreleased Midnight Vault',
    slug: 'unreleased-midnight-vault',
    description: 'Private demo sketches and voice memos reserved for band members only.',
    genre: 'Ambient / Experimental',
    bpm: 92,
    keySignature: 'F# Minor',
    timeSignature: '4/4',
    status: 'Idea / Jam',
    visibility: 'private',
    owner: vikash._id,
    defaultBranch: 'main',
    protectedBranches: ['main']
  }).save();

  const privHash = crypto.randomBytes(4).toString('hex');
  const privCommit = await new Commit({
    repository: privateRepo._id,
    branch: 'main',
    commitHash: privHash,
    message: 'Private initial sketch',
    author: vikash._id,
    snapshot: { lyrics: { content: '[Verse 1]\nKeeping this melody quiet until release day...', sections: [], version: 1 }, tracks: [] },
    changes: { lyricsChanged: true }
  }).save();
  await new Branch({ repository: privateRepo._id, name: 'main', headCommit: privCommit._id, isProtected: true, createdBy: vikash._id }).save();
  await new LyricsDocument({
    repository: privateRepo._id,
    branch: 'main',
    title: 'Unreleased Midnight Vault - Draft',
    rawText: '[Verse 1]\nKeeping this melody quiet until release day...',
    version: 1,
    draft: { rawText: '[Verse 1]\nKeeping this melody quiet until release day...', lastEditedBy: vikash._id, lastSavedAt: new Date() },
    publishedCommitId: privCommit._id
  }).save();

  // Seed distinct playable demo songs (recordType: 'song') for every repository
  // Uses older timestamps so any newly uploaded user song always leads the playable queue.
  const demoSongSpecs = [
    { doc: repo, owner: vikash, filename: 'adhoori-kahani-demo.wav', duration: 20, offsetHours: 48, note: '96 BPM E Minor acoustic indie-folk studio demo preview.' },
    { doc: repo3, owner: vikash, filename: 'laal-dhun-demo.wav', duration: 16, offsetHours: 52, note: '128 BPM A Minor alt-indie fuzz rock studio demo preview.' },
    { doc: privateRepo, owner: vikash, filename: 'midnight-vault-demo.wav', duration: 20, offsetHours: 54, note: '92 BPM F# Minor private ambient sketch preview.' },
    { doc: repo5, owner: vikash, filename: 'nayi-subah-demo.wav', duration: 18, offsetHours: 56, note: '114 BPM D Major indie-pop studio demo preview.' },
    { doc: repo2, owner: neha, filename: 'raat-ke-safar-demo.wav', duration: 20, offsetHours: 60, note: '78 BPM D Minor lo-fi chillhop studio demo preview.' },
    { doc: repo4, owner: arjun, filename: 'sheher-se-door-demo.wav', duration: 18, offsetHours: 64, note: '88 BPM G Major 3/4 acoustic waltz studio demo preview.' }
  ];

  for (const spec of demoSongSpecs) {
    const filePath = path.join(UPLOADS_DIR, spec.filename);
    const takeId = `take-song-${crypto.randomBytes(4).toString('hex')}`;
    const ts = new Date(Date.now() - 3600000 * spec.offsetHours);
    const size = fs.existsSync(filePath) ? fs.statSync(filePath).size : 1411244;
    await new Asset({
      repository: spec.doc._id,
      branch: 'main',
      trackName: spec.doc.name,
      category: 'song',
      recordType: 'song',
      artistName: spec.owner.displayName,
      genre: spec.doc.genre,
      description: spec.note,
      uploadedBy: spec.owner._id,
      activeTakeId: takeId,
      takes: [{
        takeId,
        takeNumber: 1,
        label: 'Studio Demo Preview',
        audioUrl: `/uploads/audio/${spec.filename}`,
        originalFileName: spec.filename,
        duration: spec.duration,
        sampleRate: 44100,
        fileSize: size,
        mimeType: 'audio/wav',
        waveformData: extractWaveformPeaks(filePath, 120),
        uploadedBy: spec.owner._id,
        notes: spec.note,
        createdAt: ts
      }],
      createdAt: ts,
      updatedAt: ts
    }).save();
  }

  // Seed initial direct messages in MongoDB for StudioMessageBox
  const Message = require('../models/Message');
  await Message.insertMany([
    { sender: maya._id, recipient: vikash._id, content: 'Hey Vikash! Just uploaded the higher-octave vocal harmony cues on vocals/maya-harmonies.', stemRef: 'adhoori-vocals-harmony-take-02.wav', repository: repo._id, isRead: false, createdAt: new Date(Date.now() - 3600000 * 2) },
    { sender: vikash._id, recipient: maya._id, content: 'Super clean Maya! Checking PR #1 diff and aligning with the Martin D-28 track now.', repository: repo._id, isRead: true, createdAt: new Date(Date.now() - 3600000 * 1.5) },
    { sender: neha._id, recipient: vikash._id, content: 'Added Rhodes chords idea on Raat Ke Safar. Locked at 78 BPM in D Minor!', repository: repo2._id, isRead: false, createdAt: new Date(Date.now() - 3600000 * 24) },
    { sender: sid._id, recipient: vikash._id, content: 'Pushed ambient shimmer swells on guitar/ambient-textures. Give it a listen!', repository: repo._id, isRead: true, createdAt: new Date(Date.now() - 3600000 * 6) }
  ]);

  // Add realistic comments:
  // 1. Timestamp comment on audio waveform
  await new Comment({
    repository: repo._id,
    resourceType: 'audio_timestamp',
    trackId: guitarTrack._id,
    timestampSeconds: 4.2,
    author: sid._id,
    content: 'Love this fingerpicked transition between Em and C! Gives immense room for reverb.'
  }).save();

  await new Comment({
    repository: repo._id,
    resourceType: 'audio_timestamp',
    trackId: vocalsTrack._id,
    timestampSeconds: 8.5,
    author: vikash._id,
    content: 'The vocal dynamics here are perfect. Let us keep this take untouched in master.'
  }).save();

  // 2. Line comment on lyrics
  await new Comment({
    repository: repo._id,
    resourceType: 'lyrics_line',
    lineId: 'l-5',
    author: maya._id,
    content: 'Should we repeat the chorus twice during the final outro?'
  }).save();

  // 3. PR comment
  await new Comment({
    repository: repo._id,
    resourceType: 'pull_request',
    resourceId: '1',
    author: vikash._id,
    content: 'Reviewing the harmony takes now. Waveform alignment looks spot on with the kick.'
  }).save();

  // Add notifications
  await new Notification({
    recipient: vikash._id,
    sender: maya._id,
    repository: repo._id,
    type: 'pr_opened',
    title: 'Pull Request #1 Opened',
    message: '@maya-vocals opened PR #1: "Add higher octave vocal harmonies to Chorus section"',
    link: '/adhoori-kahani/pulls/1'
  }).save();

  // Add Audit logs
  await new AuditLog({
    repository: repo._id,
    user: vikash._id,
    action: 'REPO_INIT',
    details: 'Initialized song repository "Adhoori Kahani".'
  }).save();

  await new AuditLog({
    repository: repo._id,
    user: vikash._id,
    action: 'TAKE_UPLOADED',
    details: 'Uploaded Acoustic Guitar Take 01.'
  }).save();

  await new AuditLog({
    repository: repo._id,
    user: maya._id,
    action: 'PR_OPENED',
    details: 'Opened Pull Request #1: "Add higher octave vocal harmonies to Chorus section".'
  }).save();

  // Activities matching landing dashboard
  await new AuditLog({
    repository: repo2._id,
    user: neha._id,
    action: 'TAKE_UPLOADED',
    details: 'added a new vocal take on Raat Ke Safar',
    createdAt: new Date(Date.now() - 3600000 * 2)
  }).save();

  await new AuditLog({
    repository: repo._id,
    user: arjun._id,
    action: 'COMMENT_POSTED',
    details: 'commented on Adhoori Kahani: "This chorus sounds amazing!"',
    createdAt: new Date(Date.now() - 3600000 * 4)
  }).save();

  await new AuditLog({
    repository: repo3._id,
    user: vikash._id,
    action: 'COMMIT_PUSHED',
    details: 'pushed changes to Laal Dhun',
    createdAt: new Date(Date.now() - 3600000 * 6)
  }).save();

  await new AuditLog({
    repository: repo3._id,
    user: rohan._id,
    action: 'MEMBER_JOINED',
    details: 'joined the collaboration on Laal Dhun',
    createdAt: new Date(Date.now() - 3600000 * 24)
  }).save();

  await new AuditLog({
    repository: repo2._id,
    user: neha._id,
    action: 'PR_MERGED',
    details: 'merged a pull request on Raat Ke Safar',
    createdAt: new Date(Date.now() - 3600000 * 26)
  }).save();

  console.log('[Seed] Demo data seeding completed successfully! Demo accounts available:');
  console.log('       vikash / Password123!');
  console.log('       neha / Password123!');
  console.log('       maya-vocals / Password123!');
  console.log('       sid-guitar / Password123!');
  console.log('       arjun-drums / Password123!');
  console.log('       rohan / Password123!');
}

module.exports = { seedInitialData };
