/**
 * Diff service for comparing lyrics, detecting conflicts,
 * and generating 3-way merges without data loss.
 * Uses Longest Common Subsequence (LCS) for accurate git-style line diffs.
 */

function parseLines(text) {
  if (text === null || text === undefined || text === '') return [];
  return String(text).replace(/\r\n/g, '\n').split('\n');
}

/**
 * Compute LCS-based line-by-line diff between baseText and compareText.
 * Preserves backward-compatible shape: { type, lineIndex, baseLineNo, compareLineNo, baseText, compareText }
 * plus detects pure modifications where a removed line is immediately followed by an added line.
 */
function computeLyricsDiff(baseText, compareText) {
  const a = parseLines(baseText);
  const b = parseLines(compareText);
  const m = a.length;
  const n = b.length;

  // Guard for very large texts: fall back to index diff if m*n > 250k
  if (m * n > 250000) {
    const diff = [];
    const maxLen = Math.max(m, n);
    for (let i = 0; i < maxLen; i++) {
      if (a[i] === undefined) {
        diff.push({ type: 'added', lineIndex: i, baseLineNo: null, compareLineNo: i + 1, baseText: null, compareText: b[i] });
      } else if (b[i] === undefined) {
        diff.push({ type: 'removed', lineIndex: i, baseLineNo: i + 1, compareLineNo: null, baseText: a[i], compareText: null });
      } else if (a[i] !== b[i]) {
        diff.push({ type: 'modified', lineIndex: i, baseLineNo: i + 1, compareLineNo: i + 1, baseText: a[i], compareText: b[i] });
      } else {
        diff.push({ type: 'unchanged', lineIndex: i, baseLineNo: i + 1, compareLineNo: i + 1, baseText: a[i], compareText: b[i] });
      }
    }
    return diff;
  }

  // Build LCS DP table
  const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  // Backtrack into raw operations
  const raw = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ type: 'unchanged', baseLineNo: i + 1, compareLineNo: j + 1, baseText: a[i], compareText: b[j] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: 'removed', baseLineNo: i + 1, compareLineNo: null, baseText: a[i], compareText: null });
      i++;
    } else {
      raw.push({ type: 'added', baseLineNo: null, compareLineNo: j + 1, baseText: null, compareText: b[j] });
      j++;
    }
  }
  while (i < m) {
    raw.push({ type: 'removed', baseLineNo: i + 1, compareLineNo: null, baseText: a[i], compareText: null });
    i++;
  }
  while (j < n) {
    raw.push({ type: 'added', baseLineNo: null, compareLineNo: j + 1, baseText: null, compareText: b[j] });
    j++;
  }

  // Collapse adjacent 1:1 removed + added pairs into 'modified' for clean side-by-side display
  const diff = [];
  let k = 0;
  while (k < raw.length) {
    if (raw[k].type === 'removed' && k + 1 < raw.length && raw[k + 1].type === 'added') {
      diff.push({
        type: 'modified',
        lineIndex: diff.length,
        baseLineNo: raw[k].baseLineNo,
        compareLineNo: raw[k + 1].compareLineNo,
        baseText: raw[k].baseText,
        compareText: raw[k + 1].compareText
      });
      k += 2;
    } else {
      diff.push({
        ...raw[k],
        lineIndex: diff.length
      });
      k += 1;
    }
  }

  return diff;
}

/**
 * 3-way merge conflict detector between base, current (target) and incoming (source)
 */
function detectLyricsConflicts(baseText, currentText, incomingText) {
  const base = parseLines(baseText);
  const current = parseLines(currentText);
  const incoming = parseLines(incomingText);

  const maxLen = Math.max(base.length, current.length, incoming.length);
  const conflicts = [];
  const mergedLines = [];

  for (let i = 0; i < maxLen; i++) {
    const b = base[i] !== undefined ? base[i] : null;
    const c = current[i] !== undefined ? current[i] : null;
    const inc = incoming[i] !== undefined ? incoming[i] : null;

    // Both identical
    if (c === inc) {
      if (c !== null) mergedLines.push(c);
      continue;
    }

    // Current changed it, incoming matches base
    if (inc === b && c !== b) {
      if (c !== null) mergedLines.push(c);
      continue;
    }

    // Incoming changed it, current matches base
    if (c === b && inc !== b) {
      if (inc !== null) mergedLines.push(inc);
      continue;
    }

    // Both changed the same line differently -> CONFLICT
    if (c !== inc && c !== b && inc !== b) {
      conflicts.push({
        lineIndex: i,
        base: b,
        current: c,
        incoming: inc,
        conflictMarker: `<<<<<<< CURRENT (Branch)\n${c ?? ''}\n=======\n${inc ?? ''}\n>>>>>>> INCOMING (PR)`
      });
      mergedLines.push(`<<<<<<< CURRENT (${c ?? 'EMPTY'})\n=======\n${inc ?? 'EMPTY'}\n>>>>>>> INCOMING`);
    } else {
      mergedLines.push(inc ?? c ?? '');
    }
  }

  return {
    hasConflicts: conflicts.length > 0,
    conflicts,
    mergedPreview: mergedLines.join('\n')
  };
}

/**
 * Compare audio assets between two branches or commit snapshots
 */
function compareTrackAssets(sourceTracks = [], targetTracks = []) {
  const targetMap = new Map(targetTracks.map(t => [t.trackName, t]));
  const sourceMap = new Map(sourceTracks.map(t => [t.trackName, t]));

  const addedTracks = [];
  const removedTracks = [];
  const modifiedTracks = [];
  const conflicts = [];

  for (const [name, sourceTrack] of sourceMap.entries()) {
    if (!targetMap.has(name)) {
      addedTracks.push({
        trackName: sourceTrack.trackName,
        category: sourceTrack.category,
        activeTakeId: sourceTrack.activeTakeId || sourceTrack.takeId,
        takesCount: (sourceTrack.takes || []).length || 1
      });
    } else {
      const targetTrack = targetMap.get(name);
      const sourceTakeCount = (sourceTrack.takes || []).length;
      const targetTakeCount = (targetTrack.takes || []).length;
      const sActive = sourceTrack.activeTakeId || sourceTrack.takeId;
      const tActive = targetTrack.activeTakeId || targetTrack.takeId;

      if (sActive !== tActive || sourceTakeCount !== targetTakeCount) {
        modifiedTracks.push({
          trackName: name,
          category: sourceTrack.category || targetTrack.category,
          sourceActiveTake: sActive,
          targetActiveTake: tActive,
          sourceTakesCount: sourceTakeCount,
          targetTakesCount: targetTakeCount
        });
      }
    }
  }

  for (const [name, targetTrack] of targetMap.entries()) {
    if (!sourceMap.has(name)) {
      removedTracks.push({
        trackName: targetTrack.trackName,
        category: targetTrack.category
      });
    }
  }

  return {
    addedTracks,
    removedTracks,
    modifiedTracks,
    conflicts
  };
}

module.exports = {
  computeLyricsDiff,
  detectLyricsConflicts,
  compareTrackAssets
};
