const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { computeLyricsDiff, detectLyricsConflicts, compareTrackAssets } = require('../server/services/diffService');
const { parseWavFile, extractWaveformPeaks, analyzeAudioFile } = require('../server/services/audioService');
const { escapeRegex, isValidAudioMagicBytes } = require('../server/middleware/security');
const { ROLE_HIERARCHY } = require('../server/middleware/auth');
const aiService = require('../server/services/aiService');

test('Scenario 1: Two contributors editing different lyrics lines should auto-merge cleanly without conflict', () => {
  const baseLyrics = `[Verse 1]
Line 1: The winter morning calls
Line 2: Footsteps on the pavement
Line 3: Lost in the fog`;

  const contributorAText = `[Verse 1]
Line 1: The silver morning calls
Line 2: Footsteps on the pavement
Line 3: Lost in the fog`;

  const contributorBText = `[Verse 1]
Line 1: The winter morning calls
Line 2: Footsteps on the pavement
Line 3: Vanished in the deep fog`;

  const mergeResult = detectLyricsConflicts(baseLyrics, contributorAText, contributorBText);
  assert.equal(mergeResult.hasConflicts, false, 'Different lines edited should not trigger conflict');
  assert.ok(mergeResult.mergedPreview.includes('Line 1: The silver morning calls'));
  assert.ok(mergeResult.mergedPreview.includes('Line 3: Vanished in the deep fog'));
});

test('Scenario 2: Two contributors editing the SAME lyrics line triggers explicit conflict resolution', () => {
  const baseLyrics = `[Chorus]\nAdhoori kahani, adhoore se hum`;
  const mayaLyrics = `[Chorus]\nAdhoori kahani, theher gaye hum`;
  const vikashLyrics = `[Chorus]\nAdhoori dastaan, bikhar gaye hum`;

  const conflictResult = detectLyricsConflicts(baseLyrics, mayaLyrics, vikashLyrics);
  assert.equal(conflictResult.hasConflicts, true);
  assert.equal(conflictResult.conflicts.length, 1);
  assert.ok(conflictResult.mergedPreview.includes('<<<<<<< CURRENT'));
  assert.ok(conflictResult.mergedPreview.includes('>>>>>>> INCOMING'));
  assert.ok(conflictResult.mergedPreview.includes('Adhoori kahani, theher gaye hum'));
  assert.ok(conflictResult.mergedPreview.includes('Adhoori dastaan, bikhar gaye hum'));
});

test('Scenario 3: LCS diff accurately inserts a line without shifting unchanged lines into modified', () => {
  const base = `Line A\nLine B\nLine C`;
  const head = `Line A\nLine NEW\nLine B\nLine C`;

  const diff = computeLyricsDiff(base, head);
  const unchanged = diff.filter(d => d.type === 'unchanged');
  const added = diff.filter(d => d.type === 'added');
  const modified = diff.filter(d => d.type === 'modified');

  assert.equal(unchanged.length, 3, 'All 3 original lines must remain unchanged');
  assert.equal(added.length, 1, 'Exactly 1 line should be flagged as added');
  assert.equal(added[0].compareText, 'Line NEW');
  assert.equal(modified.length, 0, 'No lines should be falsely flagged as modified');
});

test('Scenario 4: Audio track comparison detects added, modified, and removed stems', () => {
  const targetTracks = [
    { trackName: 'Acoustic Guitar', activeTakeId: 'take-1', takes: [{ takeId: 'take-1' }] },
    { trackName: 'Bass', activeTakeId: 'take-1', takes: [{ takeId: 'take-1' }] },
    { trackName: 'Old Synth', activeTakeId: 'take-s1', takes: [{ takeId: 'take-s1' }] }
  ];

  const sourceTracks = [
    { trackName: 'Acoustic Guitar', activeTakeId: 'take-2', takes: [{ takeId: 'take-1' }, { takeId: 'take-2' }] },
    { trackName: 'Bass', activeTakeId: 'take-1', takes: [{ takeId: 'take-1' }] },
    { trackName: 'Lead Synth Solo', activeTakeId: 'take-synth-1', takes: [{ takeId: 'take-synth-1' }] }
  ];

  const comp = compareTrackAssets(sourceTracks, targetTracks);
  assert.equal(comp.addedTracks.length, 1);
  assert.equal(comp.addedTracks[0].trackName, 'Lead Synth Solo');
  assert.equal(comp.modifiedTracks.length, 1);
  assert.equal(comp.modifiedTracks[0].trackName, 'Acoustic Guitar');
  assert.equal(comp.removedTracks.length, 1);
  assert.equal(comp.removedTracks[0].trackName, 'Old Synth');
});

test('Scenario 5: Role hierarchy enforces permission boundaries', () => {
  assert.ok(ROLE_HIERARCHY.owner > ROLE_HIERARCHY.maintainer);
  assert.ok(ROLE_HIERARCHY.maintainer > ROLE_HIERARCHY.reviewer);
  assert.ok(ROLE_HIERARCHY.reviewer > ROLE_HIERARCHY.contributor);
  assert.ok(ROLE_HIERARCHY.contributor > ROLE_HIERARCHY.viewer);
});

test('Scenario 6: Public repository visibility filtering & ReDoS regex escaping', () => {
  const sampleUserRepos = [
    { name: 'Song A', visibility: 'public', isArchived: false },
    { name: 'Song B', visibility: 'private', isArchived: false },
    { name: 'Song C', visibility: 'public', isArchived: true },
    { name: 'Song D', visibility: 'public', isArchived: false }
  ];
  const publicPortfolioRepos = sampleUserRepos.filter(r => !r.isArchived && r.visibility === 'public');
  assert.deepEqual(publicPortfolioRepos.map(r => r.name), ['Song A', 'Song D']);

  const escaped = escapeRegex('a(b+c)*?[test]$');
  const rx = new RegExp(escaped);
  assert.equal(rx.test('a(b+c)*?[test]$'), true);
});

test('Scenario 7: Audio magic-byte validation rejects disguised files and accepts real WAV', () => {
  const fakePath = path.join(os.tmpdir(), `friendjam-fake-${Date.now()}.wav`);
  fs.writeFileSync(fakePath, 'NOT_AN_AUDIO_FILE_AT_ALL_123456');
  try {
    assert.equal(isValidAudioMagicBytes(fakePath), false, 'Plain text renamed to .wav must be rejected');
  } finally {
    fs.unlinkSync(fakePath);
  }

  const realWav = path.join(__dirname, '../uploads/audio/adhoori-guitar-take-01.wav');
  if (fs.existsSync(realWav)) {
    assert.equal(isValidAudioMagicBytes(realWav), true, 'Valid PCM WAV must pass magic-byte verification');
    const wavInfo = parseWavFile(realWav, 5);
    assert.ok(wavInfo && wavInfo.duration > 10 && wavInfo.sampleRate === 44100);
    const peaks = extractWaveformPeaks(realWav, 64);
    assert.equal(peaks.length, 64);
    assert.ok(peaks.every(p => p >= 0 && p <= 1));
    const analysis = analyzeAudioFile(realWav);
    assert.equal(analysis.supported, true);
    assert.ok(analysis.keySignature, 'Should detect a musical key signature');
  }
});

test('Scenario 8: AI songwriting local fallbacks return valid rhymes, lyrics, titles, mood & conflict blend', async () => {
  const rhymes = await aiService.suggestRhymes('night');
  assert.ok(Array.isArray(rhymes.rhymes) && rhymes.rhymes.length > 0);

  const lyrics = await aiService.suggestLyrics({ currentLyrics: '[Verse 1]\nWalking down the quiet road', section: 'Chorus' });
  assert.ok(Array.isArray(lyrics.suggestions) && lyrics.suggestions.length >= 2);

  const titles = await aiService.suggestTitles({ lyrics: '[Chorus]\nEchoes on the highway\nShadows drift away' });
  assert.ok(Array.isArray(titles.titles) && titles.titles.length > 0);

  const mood = await aiService.suggestGenreAndMood({ lyrics: 'midnight neon coffee static', bpm: 78 });
  assert.ok(Array.isArray(mood.genres) && mood.genres.length > 0);

  const blend = await aiService.resolveLyricsConflictAssist({
    base: 'Line 1\nLine 2',
    current: 'Line 1 modified A\nLine 2',
    incoming: 'Line 1 modified B\nLine 2'
  });
  assert.ok(blend.resolvedText.includes('Line 1 modified A') && blend.resolvedText.includes('Line 1 modified B'));
});

test('Scenario 9: End-to-end API integration (auth, private repo protection, branches, commits, PR merge, DMs)', async () => {
  const { connectDB, disconnectDB } = require('../server/config/db');
  const { seedInitialData } = require('../server/seeds/seedData');
  const { server } = require('../server/index');

  await connectDB();
  await seedInitialData();

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Login as Vikash
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: 'vikash', password: 'Password123!' })
    });
    assert.equal(loginRes.status, 200);
    const { token: vikashToken } = await loginRes.json();
    assert.ok(vikashToken);

    // 2. Login as Neha (non-member of private repo)
    const nehaLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: 'neha', password: 'Password123!' })
    });
    const { token: nehaToken } = await nehaLogin.json();

    // 3. Private repo access denied to Neha & unauthenticated users
    const privGuest = await fetch(`${baseUrl}/api/repos/by-slug/vikash/unreleased-midnight-vault`);
    assert.equal(privGuest.status, 403);
    const privNeha = await fetch(`${baseUrl}/api/repos/by-slug/vikash/unreleased-midnight-vault`, {
      headers: { Authorization: `Bearer ${nehaToken}` }
    });
    assert.equal(privNeha.status, 403);

    // 4. Global activities must NOT leak private repo entries to guest
    const actRes = await fetch(`${baseUrl}/api/repos/global/activities`);
    assert.equal(actRes.status, 200);
    const { activities } = await actRes.json();
    assert.ok(activities.every(a => a.repository?.visibility !== 'private'));

    // 5. Fetch Adhoori Kahani & verify seeded PR #1 merge WORKS (was crashing with 500!)
    const repoRes = await fetch(`${baseUrl}/api/repos/by-slug/vikash/adhoori-kahani`, {
      headers: { Authorization: `Bearer ${vikashToken}` }
    });
    assert.equal(repoRes.status, 200);
    const { repository: adhoori } = await repoRes.json();

    // 6. Commit graph endpoint returns multi-branch DAG
    const graphRes = await fetch(`${baseUrl}/api/repos/${adhoori._id}/commits/graph`, {
      headers: { Authorization: `Bearer ${vikashToken}` }
    });
    assert.equal(graphRes.status, 200);
    const graphData = await graphRes.json();
    assert.ok(graphData.commits.length >= 4);
    assert.ok(graphData.branches.length >= 3);

    // 7. Merge PR #1 (owner merges Maya's harmony branch into protected main)
    const mergeRes = await fetch(`${baseUrl}/api/repos/${adhoori._id}/pulls/1/merge`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${vikashToken}` }
    });
    assert.equal(mergeRes.status, 200, 'Owner must be able to merge PR #1 into main');
    const mergeData = await mergeRes.json();
    assert.equal(mergeData.pullRequest.status, 'merged');
    assert.ok(mergeData.mergeCommit.commitHash);
    assert.ok(mergeData.mergeCommit.snapshot.tracks.length > 0, 'Merge commit must capture audio tracks snapshot');

    // 8. Verify compare commits endpoint works
    const c1 = graphData.commits[graphData.commits.length - 1].commitHash;
    const c2 = mergeData.mergeCommit.commitHash;
    const cmpRes = await fetch(`${baseUrl}/api/repos/${adhoori._id}/commits/compare?base=${c1}&head=${c2}`, {
      headers: { Authorization: `Bearer ${vikashToken}` }
    });
    assert.equal(cmpRes.status, 200);
    const cmpData = await cmpRes.json();
    assert.ok(cmpData.lyricsDiff.length > 0);

    // 9. Verify real persisted direct messages
    const dmRes = await fetch(`${baseUrl}/api/messages/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${vikashToken}` },
      body: JSON.stringify({ recipientUsername: 'neha', content: 'Integration test message!' })
    });
    assert.equal(dmRes.status, 201);

    const threadsRes = await fetch(`${baseUrl}/api/messages/threads`, {
      headers: { Authorization: `Bearer ${nehaToken}` }
    });
    assert.equal(threadsRes.status, 200);
    const { threads } = await threadsRes.json();
    assert.ok(threads.vikash.messages.some(m => m.text === 'Integration test message!'));

    // 10. Verify analytics endpoint returns live counts
    const analyticsRes = await fetch(`${baseUrl}/api/repos/analytics/overview`, {
      headers: { Authorization: `Bearer ${vikashToken}` }
    });
    assert.equal(analyticsRes.status, 200);
    const analytics = await analyticsRes.json();
    assert.ok(analytics.totalCommits >= 4);
    assert.equal(analytics.mergedPRs, 1);

    // 11. Verify star toggle works
    const starRes = await fetch(`${baseUrl}/api/repos/${adhoori._id}/star`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${vikashToken}` }
    });
    assert.equal(starRes.status, 200);
    assert.equal((await starRes.json()).isStarred, true);

    // 12. Full Song Upload -> List -> Playable Queue -> Rename -> Replace (v2) -> Download -> Soft-Delete
    const sampleWavPath = path.join(__dirname, '../uploads/audio/adhoori-guitar-take-01.wav');
    if (fs.existsSync(sampleWavPath)) {
      const wavBlob = new Blob([fs.readFileSync(sampleWavPath)], { type: 'audio/wav' });
      const uploadForm = new FormData();
      uploadForm.append('audio', wavBlob, 'midnight-demo.wav');
      uploadForm.append('title', 'Midnight Acoustic Demo');
      uploadForm.append('artistName', 'Vikash Sharma');
      uploadForm.append('genre', 'Indie Folk');
      uploadForm.append('description', 'Full rough mix');
      uploadForm.append('branch', 'main');

      const upRes = await fetch(`${baseUrl}/api/repos/${adhoori._id}/songs`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${vikashToken}` },
        body: uploadForm
      });
      assert.equal(upRes.status, 201, 'Uploading a valid WAV song must succeed');
      const { song } = await upRes.json();
      assert.equal(song.title, 'Midnight Acoustic Demo');
      assert.equal(song.artistName, 'Vikash Sharma');
      assert.equal(song.recordType, 'song');

      // List repo songs
      const listRes = await fetch(`${baseUrl}/api/repos/${adhoori._id}/songs?branch=main`, {
        headers: { Authorization: `Bearer ${vikashToken}` }
      });
      assert.equal(listRes.status, 200);
      const { songs } = await listRes.json();
      assert.ok(songs.some(s => s._id === song._id));

      // Global playable queue includes the uploaded song first
      const playRes = await fetch(`${baseUrl}/api/songs/playable`, {
        headers: { Authorization: `Bearer ${vikashToken}` }
      });
      assert.equal(playRes.status, 200);
      const playable = (await playRes.json()).songs;
      assert.equal(playable[0]._id, song._id, 'Newly uploaded full song must lead the playable queue');

      // Rename / edit metadata
      const editRes = await fetch(`${baseUrl}/api/repos/${adhoori._id}/songs/${song._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${vikashToken}` },
        body: JSON.stringify({ title: 'Midnight Acoustic Master', genre: 'Acoustic' })
      });
      assert.equal(editRes.status, 200);
      assert.equal((await editRes.json()).song.title, 'Midnight Acoustic Master');

      // Replace audio non-destructively (creates v2)
      const replaceForm = new FormData();
      replaceForm.append('audio', wavBlob, 'midnight-master-v2.wav');
      const repRes = await fetch(`${baseUrl}/api/repos/${adhoori._id}/songs/${song._id}/replace`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${vikashToken}` },
        body: replaceForm
      });
      assert.equal(repRes.status, 200);
      assert.equal((await repRes.json()).song.versionsCount, 2);

      // Download audio
      const dlRes = await fetch(`${baseUrl}/api/repos/${adhoori._id}/songs/${song._id}/download`, {
        headers: { Authorization: `Bearer ${vikashToken}` }
      });
      assert.equal(dlRes.status, 200);
      const dlBytes = await dlRes.arrayBuffer();
      assert.ok(dlBytes.byteLength > 1000, 'Downloaded audio must contain real audio bytes');

      // Soft-delete song (moves to trash)
      const delRes = await fetch(`${baseUrl}/api/repos/${adhoori._id}/songs/${song._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${vikashToken}` }
      });
      assert.equal(delRes.status, 200);

      // Permanent cleanup of test files created during this test
      const cleanupFormRes = await fetch(`${baseUrl}/api/repos/${adhoori._id}/trash/${song._id}/restore`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${vikashToken}` }
      });
      assert.equal(cleanupFormRes.status, 200);
      await fetch(`${baseUrl}/api/repos/${adhoori._id}/songs/${song._id}?permanent=true`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${vikashToken}` }
      });
    }
  } finally {
    if (server.closeAllConnections) server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await disconnectDB();
  }
});

test('Scenario 10: Full artist collaboration lifecycle (onboarding, follow, invite, tasks, credits, agreements, chat, signed URLs, password reset)', async () => {
  const { connectDB, disconnectDB } = require('../server/config/db');
  const { seedInitialData } = require('../server/seeds/seedData');
  const { server } = require('../server/index');

  await connectDB();
  await seedInitialData();

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Register two brand-new test artists (Vikash2 & Maya2)
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'test_producer_e2e',
        email: 'producer_e2e@friendjam.test',
        password: 'Password123!',
        displayName: 'E2E Producer',
        primaryRole: 'Music Producer'
      })
    });
    assert.equal(regA.status, 201);
    const { token: prodToken, verificationToken } = await regA.json();
    assert.ok(verificationToken);

    // Verify email
    const verRes = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: verificationToken })
    });
    assert.equal(verRes.status, 200);
    assert.equal((await verRes.json()).user.emailVerified, true);

    // Complete multi-role onboarding
    const onboardRes = await fetch(`${baseUrl}/api/auth/onboarding`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${prodToken}` },
      body: JSON.stringify({
        roles: ['Music Producer', 'Composer', 'Mixing Engineer'],
        genres: ['Indie', 'Ambient'],
        languages: ['Hindi', 'English'],
        software: ['Ableton Live'],
        yearsExperience: 4,
        collaborationType: 'revenue_share'
      })
    });
    assert.equal(onboardRes.status, 200);
    const onboarded = (await onboardRes.json()).user;
    assert.equal(onboarded.onboardingCompleted, true);
    assert.equal(onboarded.roles.length, 3);

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'test_vocalist_e2e',
        email: 'vocalist_e2e@friendjam.test',
        password: 'Password123!',
        displayName: 'E2E Vocalist',
        primaryRole: 'Singer'
      })
    });
    assert.equal(regB.status, 201);
    const { token: vocToken } = await regB.json();

    // 2. Producer creates a private project open for vocalist
    const createRes = await fetch(`${baseUrl}/api/repos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${prodToken}` },
      body: JSON.stringify({
        name: 'Monsoon Echoes E2E',
        description: 'Atmospheric nocturnal track',
        genre: 'Ambient',
        language: 'Hindi',
        visibility: 'private',
        collaborationStatus: 'open',
        collaborationType: 'revenue_share',
        downloadPermission: 'members',
        remixPermission: 'members',
        lookingFor: 'Singer, Lyricist'
      })
    });
    assert.equal(createRes.status, 201);
    const { repository: project } = await createRes.json();
    assert.equal(project.language, 'Hindi');
    assert.equal(project.credits.length, 1);

    // 3. Unauthorized vocalist cannot read project chat or private repo
    const denyChat = await fetch(`${baseUrl}/api/collab/repos/${project._id}/chat`, {
      headers: { Authorization: `Bearer ${vocToken}` }
    });
    assert.equal(denyChat.status, 403);

    // 4. Vocalist follows & saves producer
    const followRes = await fetch(`${baseUrl}/api/auth/users/test_producer_e2e/follow`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${vocToken}` }
    });
    assert.equal(followRes.status, 200);
    assert.equal((await followRes.json()).isFollowing, true);

    const saveArtRes = await fetch(`${baseUrl}/api/auth/users/test_producer_e2e/save`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${vocToken}` }
    });
    assert.equal(saveArtRes.status, 200);
    assert.equal((await saveArtRes.json()).isSaved, true);

    // 5. Producer invites vocalist to project -> vocalist accepts
    const invRes = await fetch(`${baseUrl}/api/collab/invitations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${prodToken}` },
      body: JSON.stringify({
        repositoryId: project._id,
        inviteeUsername: 'test_vocalist_e2e',
        role: 'Lead Vocalist',
        memberRole: 'contributor',
        message: 'Would love your vocals on the chorus!',
        collaborationType: 'revenue_share'
      })
    });
    assert.equal(invRes.status, 201);
    const { invitation } = await invRes.json();

    const accRes = await fetch(`${baseUrl}/api/collab/invitations/${invitation._id}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${vocToken}` },
      body: JSON.stringify({ action: 'accept' })
    });
    assert.equal(accRes.status, 200);

    // 6. Now vocalist can access project chat & post a message
    const chatPost = await fetch(`${baseUrl}/api/collab/repos/${project._id}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${vocToken}` },
      body: JSON.stringify({ content: 'Excited to record the chorus!' })
    });
    assert.equal(chatPost.status, 201);

    // 7. Create a task assigned to vocalist & transition status
    const taskRes = await fetch(`${baseUrl}/api/collab/repos/${project._id}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${prodToken}` },
      body: JSON.stringify({
        title: 'Record chorus vocals',
        assignedUsername: 'test_vocalist_e2e',
        priority: 'high',
        timestampSeconds: 42
      })
    });
    assert.equal(taskRes.status, 201);
    const { task } = await taskRes.json();

    const taskUpd = await fetch(`${baseUrl}/api/collab/repos/${project._id}/tasks/${task._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${vocToken}` },
      body: JSON.stringify({ status: 'in_progress' })
    });
    assert.equal(taskUpd.status, 200);
    assert.equal((await taskUpd.json()).task.status, 'in_progress');

    // 8. Add credit for vocalist & vocalist confirms it
    const credRes = await fetch(`${baseUrl}/api/collab/repos/${project._id}/credits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${prodToken}` },
      body: JSON.stringify({ username: 'test_vocalist_e2e', role: 'Lead Vocalist', contribution: 'Chorus & harmonies' })
    });
    assert.equal(credRes.status, 201);
    const credits = (await credRes.json()).credits;
    const vocCredit = credits.find(c => c.role === 'Lead Vocalist');
    assert.ok(vocCredit);

    const confRes = await fetch(`${baseUrl}/api/collab/repos/${project._id}/credits/${vocCredit._id}/confirm`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${vocToken}` }
    });
    assert.equal(confRes.status, 200);
    assert.equal((await confRes.json()).credit.confirmed, true);

    // 9. Propose split agreement & vocalist accepts
    const agRes = await fetch(`${baseUrl}/api/collab/repos/${project._id}/agreements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${prodToken}` },
      body: JSON.stringify({
        title: 'Monsoon Split v1',
        splits: [
          { username: 'test_producer_e2e', percentage: 50, role: 'Producer' },
          { username: 'test_vocalist_e2e', percentage: 50, role: 'Vocalist' }
        ]
      })
    });
    assert.equal(agRes.status, 201);
    const agreement = (await agRes.json()).agreements[0];

    const agAcc = await fetch(`${baseUrl}/api/collab/repos/${project._id}/agreements/${agreement._id}/accept`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${vocToken}` }
    });
    assert.equal(agAcc.status, 200);

    // 10. Timestamp comment post -> edit -> reply
    const cmtRes = await fetch(`${baseUrl}/api/repos/${project._id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${prodToken}` },
      body: JSON.stringify({ resourceType: 'audio_timestamp', timestampSeconds: 24, content: 'Lower guitar slightly' })
    });
    assert.equal(cmtRes.status, 201);
    const { comment } = await cmtRes.json();

    const cmtEdit = await fetch(`${baseUrl}/api/repos/${project._id}/comments/${comment._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${prodToken}` },
      body: JSON.stringify({ content: 'Lower acoustic guitar by 2dB' })
    });
    assert.equal(cmtEdit.status, 200);
    assert.ok((await cmtEdit.json()).comment.editedAt);

    // 11. Signed expiring audio URL generation
    const signRes = await fetch(`${baseUrl}/api/collab/signed-audio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${prodToken}` },
      body: JSON.stringify({ audioUrl: '/uploads/audio/adhoori-guitar-take-01.wav' })
    });
    assert.equal(signRes.status, 200);
    assert.ok((await signRes.json()).signedUrl.includes('sig='));

    // 12. Forgot password & reset password flow
    const fpRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'vocalist_e2e@friendjam.test' })
    });
    assert.equal(fpRes.status, 200);
    const { resetToken } = await fpRes.json();
    assert.ok(resetToken);

    const rpRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: resetToken, newPassword: 'NewPassword456!' })
    });
    assert.equal(rpRes.status, 200);

    const newLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: 'test_vocalist_e2e', password: 'NewPassword456!' })
    });
    assert.equal(newLogin.status, 200);

    // 13. Safety report submission
    const repRes = await fetch(`${baseUrl}/api/collab/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${vocToken}` },
      body: JSON.stringify({ targetType: 'project', targetRepoId: project._id, reason: 'Test report' })
    });
    assert.equal(repRes.status, 201);

    // 14. OAuth config & Google OAuth verification security checks
    const oauthCfgRes = await fetch(`${baseUrl}/api/auth/oauth/config`);
    assert.equal(oauthCfgRes.status, 200);
    const oauthCfg = await oauthCfgRes.json();
    assert.equal(typeof oauthCfg.google?.enabled, 'boolean');
    assert.equal(oauthCfg.github?.clientSecret, undefined, 'GitHub client secret must never be exposed');

    const prevGoogleId = process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_ID;
    const uncfgRes = await fetch(`${baseUrl}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.equal(uncfgRes.status, 501);

    process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
    const missingTokRes = await fetch(`${baseUrl}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.equal(missingTokRes.status, 400);

    const forgedTokRes = await fetch(`${baseUrl}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: 'not.a.valid-jwt' })
    });
    assert.equal(forgedTokRes.status, 401);

    if (prevGoogleId !== undefined) process.env.GOOGLE_CLIENT_ID = prevGoogleId;
    else delete process.env.GOOGLE_CLIENT_ID;
  } finally {
    if (server.closeAllConnections) server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await disconnectDB();
  }
});
