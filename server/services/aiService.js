/**
 * Intelligent Songwriting & Collaboration Assistant Service
 *
 * Supports optional external LLM APIs via environment variables (NEVER hardcoded):
 *   - GEMINI_API_KEY (+ optional GEMINI_MODEL)
 *   - OPENAI_API_KEY (+ optional OPENAI_MODEL, OPENAI_BASE_URL)
 *
 * When no external API key is configured, falls back seamlessly to deterministic,
 * music-theory & phonetic local helpers so every feature works out-of-the-box.
 */

const RHYME_BANK = {
  // Common English & Hindi-Romanized poetic endings
  'hum': ['gham', 'kadam', 'kam', 'sanam', 'kasam', 'sitam', 'bharam', 'shabnam', 'dum', 'num', 'drum', 'some'],
  'gham': ['hum', 'kadam', 'kam', 'sanam', 'kasam', 'sitam', 'bharam', 'shabnam', 'nam'],
  'kadam': ['hum', 'gham', 'sanam', 'kasam', 'sitam', 'bharam', 'dam', 'kam'],
  'raat': ['baat', 'saath', 'haath', 'jazbaat', 'mulaqaat', 'barsaat', 'kaaynaat', 'din-raat'],
  'baat': ['raat', 'saath', 'haath', 'jazbaat', 'mulaqaat', 'barsaat', 'saughaat'],
  'saath': ['raat', 'baat', 'haath', 'jazbaat', 'mulaqaat', 'barsaat', 'naath'],
  'jaye': ['aaye', 'paaye', 'gaaye', 'chhaye', 'muskuraye', 'bhoole', 'le-jaye', 'sajaye'],
  'aaye': ['jaye', 'paaye', 'gaaye', 'chhaye', 'bhulaye', 'sataaye', 'bulaye'],
  'sada': ['pata', 'wafa', 'jafa', 'khuda', 'juda', 'hawa', 'dawa', 'ada', 'nasha'],
  'pata': ['sada', 'khata', 'wafa', 'juda', 'hawa', 'dawa', 'ata', 'lata'],
  'si': ['thi', 'bhi', 'rahi', 'kahi', 'gayi', 'nayi', 'zindagi', 'khushi', 'roshni'],
  'gayi': ['nayi', 'rahi', 'kahi', 'bhi', 'sahi', 'sadi', 'khamoshi', 'roshni'],
  'dil': ['mil', 'manzil', 'mushkil', 'mehfil', 'saahil', 'kaabil', 'still', 'fill'],
  'manzil': ['dil', 'mushkil', 'mehfil', 'saahil', 'mil', 'haasil', 'kaabil'],
  'light': ['night', 'bright', 'flight', 'sight', 'white', 'right', 'tight', 'height', 'tonight', 'ignite'],
  'night': ['light', 'bright', 'flight', 'sight', 'right', 'fight', 'quiet', 'midnight', 'starlight'],
  'heart': ['part', 'start', 'apart', 'art', 'chart', 'spark', 'dark'],
  'love': ['above', 'dove', 'enough', 'touch', 'crush', 'rush', 'stars above'],
  'away': ['stay', 'day', 'say', 'play', 'fade', 'grey', 'sway', 'today', 'yesterday'],
  'stay': ['away', 'day', 'say', 'play', 'pray', 'way', 'today', 'grey'],
  'rain': ['pain', 'train', 'name', 'same', 'again', 'chain', 'remain', 'vein'],
  'pain': ['rain', 'again', 'remain', 'chain', 'vain', 'strain', 'lane', 'sane'],
  'fire': ['higher', 'desire', 'wire', 'choir', 'tire', 'inspire', 'lighter'],
  'sky': ['fly', 'high', 'cry', 'try', 'why', 'goodbye', 'sigh', 'by', 'lullaby'],
  'time': ['rhyme', 'climb', 'shine', 'mine', 'line', 'fine', 'sign', 'sublime'],
  'dream': ['stream', 'gleam', 'seem', 'beam', 'theme', 'cream', 'unseen'],
  'home': ['roam', 'alone', 'stone', 'tone', 'bone', 'known', 'shown', 'zone'],
  'road': ['load', 'home', 'cold', 'gold', 'hold', 'told', 'fold', 'bold'],
  'cold': ['hold', 'gold', 'told', 'old', 'bold', 'fold', 'sold', 'unfold'],
  'eyes': ['skies', 'lies', 'rise', 'cries', 'sighs', 'wise', 'tries', 'paradise'],
  'fall': ['call', 'all', 'wall', 'tall', 'small', 'recall', 'install'],
  'fade': ['made', 'shade', 'played', 'stayed', 'afraid', 'arcade', 'blade'],
  'soul': ['whole', 'role', 'goal', 'roll', 'toll', 'control', 'glow'],
  'song': ['long', 'strong', 'along', 'wrong', 'belong', 'dawn'],
  'sound': ['found', 'ground', 'around', 'bound', 'round', 'drowned', 'profound'],
  'stars': ['scars', 'cars', 'far', 'bars', 'are', 'guitar', 'mars'],
  'fire': ['desire', 'higher', 'wire', 'inspire', 'choir', 'retire']
};

const GENRE_KEYWORDS = [
  { genre: 'Indie Folk / Rock', mood: 'Melancholic & Reflective', keywords: ['khidki', 'dhoop', 'raat', 'kahani', 'acoustic', 'highway', 'road', 'rain', 'autumn', 'quiet', 'memory', 'ghost', 'fog', 'letter', 'pahad', 'sheher'] },
  { genre: 'Lo-Fi / Ambient', mood: 'Chill & Nocturnal', keywords: ['midnight', 'neon', 'coffee', 'sleep', 'drift', 'clouds', 'static', 'vinyl', 'slow', 'safar', 'khamoshi', 'raat', 'moon', 'dream', 'blur'] },
  { genre: 'Pop / Synth-Pop', mood: 'Uplifting & Energetic', keywords: ['dance', 'lights', 'party', 'summer', 'smile', 'electric', 'tonight', 'subah', 'nayi', 'fly', 'shine', 'heart', 'groove', 'sun'] },
  { genre: 'Alternative / Rock', mood: 'Passionate & Driving', keywords: ['fire', 'burn', 'break', 'scream', 'storm', 'shadow', 'scar', 'laal', 'dhun', 'crash', 'thunder', 'wild', 'free', 'edge'] },
  { genre: 'R&B / Soul', mood: 'Warm & Intimate', keywords: ['velvet', 'touch', 'close', 'slow', 'whisper', 'silk', 'breath', 'honey', 'body', 'soul', 'stay', 'hold', 'ishq', 'pyaar'] },
  { genre: 'Hip-Hop / Rap', mood: 'Confident & Rhythmic', keywords: ['street', 'city', 'crown', 'grind', 'flow', 'beat', 'mic', 'real', 'rise', ' hustle', 'game', 'money', 'bars'] }
];

function getProviderConfig() {
  if (process.env.GEMINI_API_KEY) {
    return {
      provider: 'gemini',
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL || 'gemini-2.0-flash'
    };
  }
  if (process.env.OPENAI_API_KEY) {
    return {
      provider: 'openai',
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      baseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')
    };
  }
  return { provider: 'local' };
}

async function callLLM(systemPrompt, userPrompt) {
  const cfg = getProviderConfig();
  if (cfg.provider === 'local') return null;

  try {
    if (cfg.provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 600 }
        }),
        signal: AbortSignal.timeout(15000)
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
    }

    if (cfg.provider === 'openai') {
      const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${cfg.apiKey}`
        },
        body: JSON.stringify({
          model: cfg.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.7,
          max_tokens: 600
        }),
        signal: AbortSignal.timeout(15000)
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data?.choices?.[0]?.message?.content || null;
    }
  } catch (err) {
    console.warn(`[AI Service] External provider (${cfg.provider}) failed, using local fallback:`, err.message);
    return null;
  }
  return null;
}

/**
 * Rhyme suggestions (local phonetic suffix + bank, augmented by LLM if configured)
 */
async function suggestRhymes(word, context = '') {
  const cleanWord = String(word || '').trim().toLowerCase().replace(/[^a-z']/g, '');
  if (!cleanWord) return { source: 'local', word: '', rhymes: [], nearRhymes: [] };

  const llmText = await callLLM(
    'You are a songwriting assistant. Return ONLY a JSON object with keys "rhymes" (array of 8 strong rhymes) and "nearRhymes" (array of 6 slant rhymes). Match language (English or Romanized Hindi/Urdu) of the word.',
    `Word: "${cleanWord}". Context line: "${context}"`
  );

  if (llmText) {
    try {
      const match = llmText.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (Array.isArray(parsed.rhymes)) {
          return {
            source: getProviderConfig().provider,
            word: cleanWord,
            rhymes: parsed.rhymes.slice(0, 10),
            nearRhymes: (parsed.nearRhymes || []).slice(0, 8)
          };
        }
      }
    } catch { /* fall through to local */ }
  }

  // Local dictionary + suffix matching
  const direct = RHYME_BANK[cleanWord] || [];
  const suffixMatches = new Set(direct);
  const nearMatches = new Set();
  const tail3 = cleanWord.slice(-3);
  const tail2 = cleanWord.slice(-2);

  for (const [key, vals] of Object.entries(RHYME_BANK)) {
    if (key === cleanWord) continue;
    if (tail3.length >= 3 && key.endsWith(tail3)) suffixMatches.add(key);
    else if (tail2.length >= 2 && key.endsWith(tail2)) nearMatches.add(key);
    for (const v of vals) {
      if (v !== cleanWord && tail3.length >= 3 && v.endsWith(tail3)) suffixMatches.add(v);
      else if (v !== cleanWord && tail2.length >= 2 && v.endsWith(tail2) && !suffixMatches.has(v)) nearMatches.add(v);
    }
  }

  // Remove original word
  suffixMatches.delete(cleanWord);
  nearMatches.delete(cleanWord);

  // If still sparse, synthesize gentle vowel-ending rhymes
  const rhymes = Array.from(suffixMatches).slice(0, 10);
  const nearRhymes = Array.from(nearMatches).slice(0, 8);

  return {
    source: 'local',
    word: cleanWord,
    rhymes,
    nearRhymes,
    note: rhymes.length === 0 ? 'Add GEMINI_API_KEY or OPENAI_API_KEY in .env for unlimited multilingual rhymes.' : undefined
  };
}

/**
 * Lyric line / section continuation suggestions
 */
async function suggestLyrics({ currentLyrics = '', section = 'Chorus', mood = '', genre = '', language = 'auto' }) {
  const llmText = await callLLM(
    'You are an acclaimed songwriter. Suggest 4 original, singable lyric lines continuing the song. Match the language, rhythm, and rhyme scheme of the existing lyrics. Return ONLY the 4 lines, one per line, no numbering or commentary.',
    `Genre: ${genre || 'Indie'}\nMood: ${mood || 'Reflective'}\nTarget section: [${section}]\nLanguage hint: ${language}\nExisting lyrics:\n${currentLyrics.slice(-1200)}`
  );

  if (llmText) {
    const lines = llmText
      .split('\n')
      .map(l => l.replace(/^\s*[-*\d.)]+\s*/, '').replace(/^["']|["']$/g, '').trim())
      .filter(Boolean)
      .slice(0, 4);
    if (lines.length > 0) {
      return { source: getProviderConfig().provider, section, suggestions: lines };
    }
  }

  // Local context-aware songwriting prompt suggestions
  const isHinglish = /\b(hai|hum|tera|meri|raat|dil|khidki|saath|kahani|lamha|hawa)\b/i.test(currentLyrics);
  const bySection = isHinglish ? {
    'Verse 1': [
      'Khamoshiyon ke darmiyaan ek naam baaki hai',
      'Thandi hawa mein aaj bhi woh shaam baaki hai',
      'Palat ke dekha jab tujhe toh waqt ruk gaya',
      'Aankhon ke kone mein chhupa paighaam baaki hai'
    ],
    'Chorus': [
      'Toote hue taaron se hum khwaab bunenge phir se',
      'Raahon mein chahe dhoop ho, hum chalenge phir se',
      'Adhoore lafzon mein bhi ek geet chhupa hai',
      'Sadiyon ke baad aaj yeh dil muskura hai'
    ],
    'Bridge': [
      'Chhod de saare darr ab is pal mein jee le',
      'Jo bhi adhoora reh gaya, use phir se see le',
      'Aasmaan se gir rahi hai halki si roshni',
      'Bas itna yaad rakhna, yeh raat hai apni'
    ],
    'Outro': [
      'Dheere dheere dhal gayi yeh shaam...',
      'Saanson mein reh gaya bas tera naam...',
      'Khidki ke paar ab subah aane ko hai...',
      'Adhoori si yeh dhun poori hone ko hai...'
    ]
  } : {
    'Verse 1': [
      'Fading amber streetlights paint the dashboard gold',
      'Half-remembered melodies from winters long ago',
      'Footsteps echo softly down the empty stairwell floor',
      'Holding on to static while the thunder shakes the door'
    ],
    'Chorus': [
      'We are running through the echoes till the morning breaks the grey',
      'Every heartbeat writes a promise that the wind can’t blow away',
      'Turn the dial up to eleven, let the broken chords ring true',
      'Even lost between the verses, every road leads back to you'
    ],
    'Bridge': [
      'Maybe silence isn’t empty, maybe quiet is the key',
      'Let the feedback fade to nothing till we finally breathe',
      'All the pages left unwritten are the brightest ones ahead',
      'Sing it softer than a whisper, leave the hardest words unsaid'
    ],
    'Outro': [
      'Hold the last note till it settles in the air...',
      'Let the strings decay into the midnight quiet...',
      'Nothing left to chase beyond the fading chords...',
      'We made it through the night, still humming softly...'
    ]
  };

  return {
    source: 'local',
    section,
    suggestions: bySection[section] || bySection['Chorus'],
    note: 'Using built-in songwriter template pack. Configure GEMINI_API_KEY or OPENAI_API_KEY in .env for custom AI-generated verses.'
  };
}

/**
 * Song title suggestions based on lyrics and genre/mood
 */
async function suggestTitles({ lyrics = '', genre = '', mood = '' }) {
  const llmText = await callLLM(
    'Suggest 6 evocative, original song titles based on the lyrics and genre. Return ONLY a JSON array of strings.',
    `Genre: ${genre}\nMood: ${mood}\nLyrics:\n${lyrics.slice(0, 1200)}`
  );

  if (llmText) {
    try {
      const match = llmText.match(/\[[\s\S]*\]/);
      if (match) {
        const arr = JSON.parse(match[0]);
        if (Array.isArray(arr) && arr.length > 0) {
          return { source: getProviderConfig().provider, titles: arr.slice(0, 8) };
        }
      }
    } catch { /* fall through */ }
  }

  // Extract memorable 2-4 word phrases from lyrics
  const lines = lyrics
    .split('\n')
    .map(l => l.trim())
    .filter(l => l && !/^\[.*\]$/.test(l) && !/^\(.*\)$/.test(l));

  const candidates = new Set();
  lines.slice(0, 12).forEach(line => {
    const cleaned = line.replace(/[.,!?;"'()]/g, '').trim();
    const words = cleaned.split(/\s+/).filter(Boolean);
    if (words.length >= 2 && words.length <= 4) {
      candidates.add(words.map(w => w[0].toUpperCase() + w.slice(1)).join(' '));
    } else if (words.length > 4) {
      candidates.add(words.slice(0, 3).map(w => w[0].toUpperCase() + w.slice(1)).join(' '));
    }
  });

  const fallbacks = ['After the Quiet', 'Echoes on Vinyl', 'Letters to Midnight', 'Fading Frequencies', 'Open Roads & Static', 'Paper Lanterns'];
  for (const f of fallbacks) {
    if (candidates.size >= 6) break;
    candidates.add(f);
  }

  return { source: 'local', titles: Array.from(candidates).slice(0, 6) };
}

/**
 * Genre and mood suggestions from lyrics & song metadata
 */
async function suggestGenreAndMood({ lyrics = '', description = '', bpm = null }) {
  const llmText = await callLLM(
    'Analyze the song lyrics, description, and BPM. Return ONLY a JSON object with keys: "genres" (array of 3 strings), "moods" (array of 3 strings), "suggestedBpmRange" (string e.g. "85-100 BPM"), "productionTip" (one short sentence).',
    `BPM: ${bpm || 'unknown'}\nDescription: ${description}\nLyrics:\n${lyrics.slice(0, 1200)}`
  );

  if (llmText) {
    try {
      const match = llmText.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        return { source: getProviderConfig().provider, ...parsed };
      }
    } catch { /* fall through */ }
  }

  const haystack = `${lyrics} ${description}`.toLowerCase();
  const scored = GENRE_KEYWORDS.map(item => ({
    ...item,
    score: item.keywords.reduce((acc, kw) => acc + (haystack.includes(kw.trim()) ? 1 : 0), 0)
  })).sort((a, b) => b.score - a.score);

  const genres = scored.slice(0, 3).map(s => s.genre);
  const moods = scored.slice(0, 3).map(s => s.mood);

  let suggestedBpmRange = '90-115 BPM';
  if (bpm && bpm < 85) suggestedBpmRange = `${Math.max(60, bpm - 5)}-${bpm + 10} BPM (Downtempo)`;
  else if (bpm && bpm > 120) suggestedBpmRange = `${bpm - 8}-${bpm + 8} BPM (Upbeat)`;

  return {
    source: 'local',
    genres,
    moods,
    suggestedBpmRange,
    productionTip: bpm && bpm < 95
      ? 'Leave spacious reverb tails on vocals and acoustic transients to preserve the intimate pulse.'
      : 'Tighten the kick-bass pocket with subtle sidechain compression to keep the chorus driving.'
  };
}

/**
 * AI-assisted conflict resolution between two competing lyrics versions
 */
async function resolveLyricsConflictAssist({ base = '', current = '', incoming = '' }) {
  const llmText = await callLLM(
    'You are a careful songwriting editor. Blend the CURRENT and INCOMING lyric lines harmoniously while preserving imagery and rhyme/meter from both collaborators. Return ONLY the resolved text (no conflict markers, no explanation).',
    `BASE:\n${base}\n\nCURRENT:\n${current}\n\nINCOMING:\n${incoming}`
  );

  if (llmText) {
    return {
      source: getProviderConfig().provider,
      resolvedText: llmText.replace(/^```[\w]*\n?|\n?```$/g, '').trim(),
      strategy: 'ai-blend'
    };
  }

  // Deterministic smart blend: preserve unique lines from both sides without conflict markers
  const cLines = String(current || '').split('\n');
  const iLines = String(incoming || '').split('\n');
  const bLines = String(base || '').split('\n');
  const maxLen = Math.max(cLines.length, iLines.length, bLines.length);
  const merged = [];

  for (let i = 0; i < maxLen; i++) {
    const c = cLines[i];
    const inc = iLines[i];
    const b = bLines[i];

    if (c === inc) {
      if (c !== undefined) merged.push(c);
    } else if (inc === b && c !== undefined) {
      merged.push(c);
    } else if (c === b && inc !== undefined) {
      merged.push(inc);
    } else if (c && inc) {
      // Keep the longer/richer version first, and preserve alternate as an inline comment so nothing is lost
      merged.push(c.length >= inc.length ? c : inc);
      merged.push(`(${c.length >= inc.length ? 'Alt' : 'Alt'}: ${c.length >= inc.length ? inc : c})`);
    } else {
      merged.push(c || inc || '');
    }
  }

  return {
    source: 'local',
    resolvedText: merged.join('\n'),
    strategy: 'safe-dual-preserve',
    note: 'Kept primary phrasing and preserved alternate phrasing in parentheses. Configure GEMINI_API_KEY or OPENAI_API_KEY for seamless semantic blending.'
  };
}

function getAiStatus() {
  const cfg = getProviderConfig();
  return {
    configured: cfg.provider !== 'local',
    provider: cfg.provider,
    model: cfg.model || 'local-music-theory-engine',
    features: {
      lyricsSuggestions: true,
      rhymeSuggestions: true,
      titleSuggestions: true,
      genreMoodSuggestions: true,
      conflictResolution: true,
      bpmKeyDetection: true
    }
  };
}

module.exports = {
  suggestRhymes,
  suggestLyrics,
  suggestTitles,
  suggestGenreAndMood,
  resolveLyricsConflictAssist,
  getAiStatus
};
