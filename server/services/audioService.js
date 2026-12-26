const fs = require('fs');
const crypto = require('crypto');

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// Krumhansl-Schmuckler key profiles
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

/**
 * Parse a PCM WAV file header and return metadata + sample array (mono, normalized -1..1).
 * Returns null if the file is not a standard uncompressed PCM WAV.
 */
function parseWavFile(filePath, maxSecondsToRead = 30) {
  try {
    const stats = fs.statSync(filePath);
    if (stats.size < 44) return null;

    const fd = fs.openSync(filePath, 'r');
    const headerLen = Math.min(stats.size, 4096);
    const header = Buffer.alloc(headerLen);
    fs.readSync(fd, header, 0, headerLen, 0);

    if (header.toString('ascii', 0, 4) !== 'RIFF' || header.toString('ascii', 8, 12) !== 'WAVE') {
      fs.closeSync(fd);
      return null;
    }

    let offset = 12;
    let audioFormat = 1;
    let numChannels = 1;
    let sampleRate = 44100;
    let bitsPerSample = 16;
    let dataOffset = -1;
    let dataSize = 0;

    while (offset + 8 <= headerLen) {
      const chunkId = header.toString('ascii', offset, offset + 4);
      const chunkSize = header.readUInt32LE(offset + 4);
      if (chunkId === 'fmt ') {
        audioFormat = header.readUInt16LE(offset + 8);
        numChannels = header.readUInt16LE(offset + 10);
        sampleRate = header.readUInt32LE(offset + 12);
        bitsPerSample = header.readUInt16LE(offset + 22);
      } else if (chunkId === 'data') {
        dataOffset = offset + 8;
        dataSize = Math.min(chunkSize, stats.size - dataOffset);
        break;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }

    if (dataOffset === -1 || sampleRate <= 0 || numChannels <= 0) {
      fs.closeSync(fd);
      return null;
    }

    const bytesPerSample = Math.max(1, bitsPerSample / 8);
    const totalFrames = Math.floor(dataSize / (bytesPerSample * numChannels));
    const duration = Number((totalFrames / sampleRate).toFixed(2));

    // Read samples up to maxSecondsToRead for analysis/peaks
    const framesToRead = Math.min(totalFrames, Math.floor(sampleRate * maxSecondsToRead));
    const bytesToRead = framesToRead * bytesPerSample * numChannels;
    const pcmBuf = Buffer.alloc(bytesToRead);
    fs.readSync(fd, pcmBuf, 0, bytesToRead, dataOffset);
    fs.closeSync(fd);

    const mono = new Float32Array(framesToRead);
    for (let i = 0; i < framesToRead; i++) {
      let sum = 0;
      for (let c = 0; c < numChannels; c++) {
        const pos = (i * numChannels + c) * bytesPerSample;
        if (audioFormat === 3 && bitsPerSample === 32) {
          sum += pcmBuf.readFloatLE(pos);
        } else if (bitsPerSample === 16) {
          sum += pcmBuf.readInt16LE(pos) / 32768;
        } else if (bitsPerSample === 24) {
          const val = (pcmBuf[pos] | (pcmBuf[pos + 1] << 8) | (pcmBuf[pos + 2] << 16));
          const signed = val & 0x800000 ? val | 0xff000000 : val;
          sum += signed / 8388608;
        } else if (bitsPerSample === 32) {
          sum += pcmBuf.readInt32LE(pos) / 2147483648;
        } else if (bitsPerSample === 8) {
          sum += (pcmBuf[pos] - 128) / 128;
        }
      }
      mono[i] = sum / numChannels;
    }

    return { sampleRate, numChannels, bitsPerSample, duration, totalFrames, mono };
  } catch {
    return null;
  }
}

/**
 * Generate normalized waveform peaks (numPeaks float points between 0.05 and 1.0).
 * Uses real PCM amplitudes for WAV files and byte distribution fallback for compressed formats.
 */
function extractWaveformPeaks(filePath, numPeaks = 100) {
  try {
    const wav = parseWavFile(filePath, 180);
    if (wav && wav.mono.length > 0) {
      const peaks = [];
      const chunkSize = Math.max(1, Math.floor(wav.mono.length / numPeaks));
      let globalMax = 0.001;

      const rawPeaks = [];
      for (let i = 0; i < numPeaks; i++) {
        const start = i * chunkSize;
        const end = Math.min(start + chunkSize, wav.mono.length);
        let max = 0;
        for (let j = start; j < end; j += Math.max(1, Math.floor(chunkSize / 200))) {
          const val = Math.abs(wav.mono[j]);
          if (val > max) max = val;
        }
        rawPeaks.push(max);
        if (max > globalMax) globalMax = max;
      }

      for (const p of rawPeaks) {
        const norm = Math.max(0.08, Math.min(1.0, Number((p / globalMax).toFixed(3))));
        peaks.push(norm);
      }
      return peaks;
    }

    // Fallback for compressed formats (MP3/OGG/FLAC/M4A)
    const stats = fs.statSync(filePath);
    const fd = fs.openSync(filePath, 'r');
    const bufferSize = Math.min(stats.size, 1024 * 1024 * 5);
    const buffer = Buffer.alloc(bufferSize);
    fs.readSync(fd, buffer, 0, bufferSize, 0);
    fs.closeSync(fd);

    const peaks = [];
    const chunkSize = Math.max(1, Math.floor(bufferSize / numPeaks));

    for (let i = 0; i < numPeaks; i++) {
      const start = i * chunkSize;
      const end = Math.min(start + chunkSize, bufferSize);
      let max = 0;
      for (let j = start; j < end; j += 8) {
        const val = Math.abs(buffer[j] - 128) / 128;
        if (val > max) max = val;
      }
      peaks.push(Math.max(0.12, Math.min(1.0, Number((max * 1.15).toFixed(3)))));
    }
    return peaks;
  } catch (err) {
    console.warn('[AudioService] Could not parse waveform, using fallback peaks:', err.message);
    return Array.from({ length: numPeaks }, (_, i) => {
      const t = i / numPeaks;
      const beat = (Math.sin(t * 50) + 1) * 0.3;
      const envelope = Math.sin(t * Math.PI) * 0.4 + 0.2;
      return Number(Math.max(0.15, Math.min(0.95, beat + envelope)).toFixed(3));
    });
  }
}

/**
 * Compute file sha256 checksum using streaming to handle large uploads safely
 */
function getFileChecksum(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

/**
 * Estimate duration from file headers (WAV) or bitrate fallback
 */
function estimateDurationSeconds(fileSizeBytes, mimeType = '', filePath = null) {
  if (filePath) {
    const wav = parseWavFile(filePath, 0.1);
    if (wav && wav.duration > 0) return wav.duration;
  }
  if (mimeType.includes('wav')) {
    return Math.max(1, Math.round(fileSizeBytes / (44100 * 2)));
  }
  if (mimeType.includes('flac')) {
    return Math.max(1, Math.round(fileSizeBytes / 100000));
  }
  return Math.max(1, Math.round(fileSizeBytes / 24000));
}

/**
 * Pure-JS BPM estimation using energy onset envelope + autocorrelation
 */
function detectBpmFromSamples(mono, sampleRate) {
  const hop = Math.floor(sampleRate / 100); // 100 Hz envelope
  const numFrames = Math.floor(mono.length / hop);
  if (numFrames < 200) return null;

  const env = new Float32Array(numFrames);
  for (let i = 0; i < numFrames; i++) {
    let sumSq = 0;
    const base = i * hop;
    for (let j = 0; j < hop; j++) {
      const s = mono[base + j];
      sumSq += s * s;
    }
    env[i] = Math.sqrt(sumSq / hop);
  }

  // Onset strength (half-wave rectified first derivative)
  const onset = new Float32Array(numFrames);
  for (let i = 1; i < numFrames; i++) {
    onset[i] = Math.max(0, env[i] - env[i - 1]);
  }

  const minLag = Math.floor((60 / 180) * 100); // 180 BPM
  const maxLag = Math.floor((60 / 60) * 100);  // 60 BPM
  let bestLag = 0;
  let bestCorr = -Infinity;

  for (let lag = minLag; lag <= maxLag && lag < numFrames / 2; lag++) {
    let corr = 0;
    for (let i = 0; i < numFrames - lag; i++) {
      corr += onset[i] * onset[i + lag];
    }
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }

  if (bestLag === 0 || bestCorr <= 0.0001) return null;
  let bpm = Math.round((60 * 100) / bestLag);
  if (bpm < 70) bpm *= 2;
  if (bpm > 175) bpm = Math.round(bpm / 2);
  return bpm;
}

/**
 * Pure-JS musical key estimation using DFT pitch-class chroma + Krumhansl-Schmuckler profiles
 */
function detectKeyFromSamples(mono, sampleRate) {
  const chroma = new Float64Array(12);
  const windowSize = 4096;
  const maxWindows = Math.min(8, Math.floor(mono.length / windowSize));
  if (maxWindows < 1) return null;

  // Goertzel-like energy across musical pitches C2..B5
  const freqs = [];
  for (let midi = 36; midi <= 83; midi++) {
    freqs.push({ pc: midi % 12, f: 440 * Math.pow(2, (midi - 69) / 12) });
  }

  for (let w = 0; w < maxWindows; w++) {
    const start = w * Math.floor(mono.length / maxWindows);
    const len = Math.min(windowSize, mono.length - start);
    for (const { pc, f } of freqs) {
      const omega = (2 * Math.PI * f) / sampleRate;
      const coeff = 2 * Math.cos(omega);
      let s0 = 0, s1 = 0, s2 = 0;
      for (let i = 0; i < len; i += 2) {
        s0 = mono[start + i] + coeff * s1 - s2;
        s2 = s1;
        s1 = s0;
      }
      const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
      if (power > 0) chroma[pc] += Math.sqrt(power);
    }
  }

  function correlate(profile, shift) {
    let meanC = 0, meanP = 0;
    for (let i = 0; i < 12; i++) {
      meanC += chroma[(i + shift) % 12];
      meanP += profile[i];
    }
    meanC /= 12;
    meanP /= 12;
    let num = 0, dC = 0, dP = 0;
    for (let i = 0; i < 12; i++) {
      const a = chroma[(i + shift) % 12] - meanC;
      const b = profile[i] - meanP;
      num += a * b;
      dC += a * a;
      dP += b * b;
    }
    return num / (Math.sqrt(dC * dP) || 1);
  }

  let bestKey = null;
  let bestScore = -Infinity;
  for (let shift = 0; shift < 12; shift++) {
    const majScore = correlate(MAJOR_PROFILE, shift);
    if (majScore > bestScore) {
      bestScore = majScore;
      bestKey = `${NOTE_NAMES[shift]} Major`;
    }
    const minScore = correlate(MINOR_PROFILE, shift);
    if (minScore > bestScore) {
      bestScore = minScore;
      bestKey = `${NOTE_NAMES[shift]} Minor`;
    }
  }

  return bestKey ? { key: bestKey, confidence: Number(Math.max(0, Math.min(1, (bestScore + 1) / 2)).toFixed(2)) } : null;
}

/**
 * Analyze a WAV file for metadata, BPM, and musical key
 */
function analyzeAudioFile(filePath) {
  const wav = parseWavFile(filePath, 20);
  if (!wav) {
    return {
      supported: false,
      message: 'Deep BPM/key DSP analysis supports uncompressed PCM WAV files.'
    };
  }

  const bpm = detectBpmFromSamples(wav.mono, wav.sampleRate);
  const keyResult = detectKeyFromSamples(wav.mono, wav.sampleRate);

  return {
    supported: true,
    sampleRate: wav.sampleRate,
    channels: wav.numChannels,
    bitsPerSample: wav.bitsPerSample,
    duration: wav.duration,
    bpm: bpm || null,
    keySignature: keyResult?.key || null,
    keyConfidence: keyResult?.confidence || 0
  };
}

module.exports = {
  parseWavFile,
  extractWaveformPeaks,
  getFileChecksum,
  estimateDurationSeconds,
  analyzeAudioFile
};
