import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { getSocket } from '../services/socket';
import {
  GitCommit,
  MessageSquare,
  AlertTriangle,
  Sparkles,
  Users,
  Wand2,
  BookOpen,
  Type,
  Tags,
  Wifi
} from 'lucide-react';

export const LyricsWorkspace = ({ repo, currentBranch, userRole }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [lyrics, setLyrics] = useState(null);
  const [rawText, setRawText] = useState('');
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState('ALL SAVED');
  const [lastSavedTime, setLastSavedTime] = useState(null);
  const [liveCollaborators, setLiveCollaborators] = useState([]);
  const [lastRemoteEditor, setLastRemoteEditor] = useState(null);

  // Commit modal
  const [showCommitModal, setShowCommitModal] = useState(false);
  const [commitMessage, setCommitMessage] = useState('');
  const [committing, setCommitting] = useState(false);

  // Line comments drawer
  const [comments, setComments] = useState([]);
  const [selectedLineId, setSelectedLineId] = useState(null);
  const [commentInput, setCommentInput] = useState('');

  // Conflict Resolution state
  const [conflictData, setConflictData] = useState(null);
  const [showConflictModal, setShowConflictModal] = useState(false);
  const [manualResolutionText, setManualResolutionText] = useState('');
  const [aiBlending, setAiBlending] = useState(false);

  // Intelligent Songwriting Assistant drawer
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiTab, setAiTab] = useState('lyrics'); // 'lyrics' | 'rhymes' | 'titles' | 'mood'
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSection, setAiSection] = useState('Chorus');
  const [aiSuggestions, setAiSuggestions] = useState([]);
  const [rhymeWord, setRhymeWord] = useState('');
  const [rhymeResult, setRhymeResult] = useState(null);
  const [titleResults, setTitleResults] = useState([]);
  const [genreMoodResult, setGenreMoodResult] = useState(null);
  const [aiProviderLabel, setAiProviderLabel] = useState('');

  const debounceTimer = useRef(null);
  const socketEmitTimer = useRef(null);
  const textareaRef = useRef(null);
  const canEdit = ['contributor', 'maintainer', 'owner'].includes(userRole);

  useEffect(() => {
    loadLyrics();
    loadComments();
  }, [repo._id, currentBranch]);

  // Real-time Socket.IO room presence + simultaneous lyrics sync
  useEffect(() => {
    const socket = getSocket();
    socket.emit('join_repo', { repoId: repo._id, branch: currentBranch, tab: 'lyrics' });

    const onPresence = (data) => {
      if (data.repoId === String(repo._id)) {
        setLiveCollaborators(data.collaborators || []);
      }
    };

    const onRemoteDraft = (data) => {
      if (data.repoId !== String(repo._id) || data.branch !== currentBranch) return;
      if (data.user?.username === user?.username) return;
      setRawText(data.rawText);
      setLastRemoteEditor(data.user?.displayName || data.user?.username);
      setSaveStatus('SYNCED LIVE');
      setLastSavedTime(new Date());
    };

    const onCommitted = (data) => {
      if (data.branch !== currentBranch) return;
      if (data.user?.username !== user?.username) {
        toast.info(`@${data.user.username} committed lyrics [${data.commitHash}]`);
        loadLyrics();
      }
    };

    const onCommentAdded = (comment) => {
      if (comment?.resourceType === 'lyrics_line') {
        setComments(prev => prev.some(c => c._id === comment._id) ? prev : [...prev, comment]);
      }
    };

    socket.on('repo_presence_updated', onPresence);
    socket.on('lyrics_draft_updated', onRemoteDraft);
    socket.on('lyrics_committed', onCommitted);
    socket.on('comment_added', onCommentAdded);

    return () => {
      socket.off('repo_presence_updated', onPresence);
      socket.off('lyrics_draft_updated', onRemoteDraft);
      socket.off('lyrics_committed', onCommitted);
      socket.off('comment_added', onCommentAdded);
      socket.emit('leave_repo', repo._id);
    };
  }, [repo._id, currentBranch, user?.username]);

  const loadLyrics = async () => {
    setLoading(true);
    try {
      const data = await api.getLyrics(repo._id, currentBranch);
      setLyrics(data.lyrics);
      const text = data.lyrics?.draft?.rawText ?? data.lyrics?.rawText ?? '';
      setRawText(text);
      setLastSavedTime(data.lyrics?.draft?.lastSavedAt || null);
      setSaveStatus('ALL SAVED');
    } catch (err) {
      toast.error('Failed to load lyrics: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadComments = async () => {
    try {
      const data = await api.getComments(repo._id, { resourceType: 'lyrics_line' });
      setComments(data.comments || []);
    } catch {
      // ignore
    }
  };

  const scheduleAutosave = (newText) => {
    if (!canEdit) return;
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(async () => {
      setSaveStatus('SAVING...');
      try {
        const result = await api.autosaveDraft(repo._id, currentBranch, newText, lyrics?.version);
        if (result.isConflict) {
          setSaveStatus('CONFLICT DETECTED');
          setConflictData(result.data);
          setManualResolutionText(result.data.mergedPreview || newText);
          setShowConflictModal(true);
          toast.warning('Simultaneous edit conflict detected! Review both versions.');
        } else {
          setSaveStatus('ALL SAVED');
          setLastSavedTime(new Date());
        }
      } catch {
        setSaveStatus('AUTOSAVE PAUSED');
      }
    }, 900);
  };

  const broadcastDraftAndCursor = (newText, targetEl) => {
    if (!canEdit) return;
    const pos = targetEl?.selectionStart ?? 0;
    const before = newText.slice(0, pos);
    const lines = before.split('\n');
    const cursorLine = lines.length;
    const cursorCol = lines[lines.length - 1].length + 1;

    if (socketEmitTimer.current) clearTimeout(socketEmitTimer.current);
    socketEmitTimer.current = setTimeout(() => {
      const socket = getSocket();
      socket.emit('lyrics_draft_change', {
        repoId: repo._id,
        branch: currentBranch,
        rawText: newText,
        version: lyrics?.version,
        cursorLine
      });
      socket.emit('lyrics_cursor_move', {
        repoId: repo._id,
        branch: currentBranch,
        line: cursorLine,
        col: cursorCol,
        isEditing: true
      });
    }, 120);
  };

  const handleTextChange = (e) => {
    if (!canEdit) return;
    const newText = e.target.value;
    setRawText(newText);
    setSaveStatus('UNSAVED CHANGES');
    broadcastDraftAndCursor(newText, e.target);
    scheduleAutosave(newText);
  };

  const handleCursorMove = (e) => {
    const pos = e.target.selectionStart ?? 0;
    const before = e.target.value.slice(0, pos);
    const lines = before.split('\n');
    getSocket().emit('lyrics_cursor_move', {
      repoId: repo._id,
      branch: currentBranch,
      line: lines.length,
      col: lines[lines.length - 1].length + 1,
      isEditing: false
    });
  };

  const handleCommitLyrics = async (e) => {
    e.preventDefault();
    if (!commitMessage.trim()) return;
    setCommitting(true);

    try {
      await api.commitLyrics(repo._id, currentBranch, commitMessage.trim(), rawText);
      setShowCommitModal(false);
      setCommitMessage('');
      await loadLyrics();
      toast.success('Lyrics committed to branch history!');
    } catch (err) {
      toast.error('Commit failed: ' + err.message);
    } finally {
      setCommitting(false);
    }
  };

  const handleResolveConflict = async () => {
    try {
      await api.resolveLyricsConflict(
        repo._id,
        currentBranch,
        manualResolutionText,
        `Resolve lyrics edit conflict between collaborators`
      );
      setShowConflictModal(false);
      setConflictData(null);
      await loadLyrics();
      toast.success('Conflict resolved and committed safely!');
    } catch (err) {
      toast.error('Failed to resolve: ' + err.message);
    }
  };

  const handleAiAssistConflict = async () => {
    if (!conflictData) return;
    setAiBlending(true);
    try {
      const res = await api.aiResolveConflict({
        base: conflictData.serverText || '',
        current: conflictData.serverText || '',
        incoming: rawText
      });
      setManualResolutionText(res.resolvedText);
      toast.success(`Conflict blended (${res.source}). Review before committing.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAiBlending(false);
    }
  };

  const insertSectionTag = (tag) => {
    if (!canEdit) return;
    const insertion = `\n\n[${tag}]\n`;
    const next = rawText + insertion;
    setRawText(next);
    setSaveStatus('UNSAVED CHANGES');
    scheduleAutosave(next);
    broadcastDraftAndCursor(next, textareaRef.current);
  };

  const appendLineToEditor = (line) => {
    if (!canEdit) return;
    const next = rawText + (rawText.endsWith('\n') ? '' : '\n') + line;
    setRawText(next);
    setSaveStatus('UNSAVED CHANGES');
    scheduleAutosave(next);
    toast.success('Inserted line into lyrics editor.');
  };

  const handlePostLineComment = async (e) => {
    e.preventDefault();
    if (!commentInput.trim() || !selectedLineId) return;

    try {
      const res = await api.postComment(repo._id, {
        resourceType: 'lyrics_line',
        lineId: selectedLineId,
        content: commentInput.trim()
      });
      setComments(prev => prev.some(c => c._id === res.comment._id) ? prev : [...prev, res.comment]);
      setCommentInput('');
      toast.success('Line critique posted.');
    } catch (err) {
      toast.error('Failed to post line comment: ' + err.message);
    }
  };

  // Intelligent Assistant actions
  const runLyricsSuggestions = async () => {
    setAiLoading(true);
    try {
      const res = await api.suggestLyrics({
        currentLyrics: rawText,
        section: aiSection,
        genre: repo.genre,
        mood: repo.mood || ''
      });
      setAiSuggestions(res.suggestions || []);
      setAiProviderLabel(res.source === 'local' ? 'Built-in Songwriter Engine' : `AI (${res.source})`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAiLoading(false);
    }
  };

  const runRhymeLookup = async (e) => {
    e?.preventDefault();
    if (!rhymeWord.trim()) return;
    setAiLoading(true);
    try {
      const res = await api.suggestRhymes(rhymeWord.trim(), rawText.split('\n').pop() || '');
      setRhymeResult(res);
      setAiProviderLabel(res.source === 'local' ? 'Built-in Phonetic Engine' : `AI (${res.source})`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAiLoading(false);
    }
  };

  const runTitleSuggestions = async () => {
    setAiLoading(true);
    try {
      const res = await api.suggestTitles({ lyrics: rawText, genre: repo.genre, mood: repo.mood });
      setTitleResults(res.titles || []);
      setAiProviderLabel(res.source === 'local' ? 'Local Lyric Analyzer' : `AI (${res.source})`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAiLoading(false);
    }
  };

  const runGenreMood = async () => {
    setAiLoading(true);
    try {
      const res = await api.suggestGenreMood({ lyrics: rawText, description: repo.description, bpm: repo.bpm });
      setGenreMoodResult(res);
      setAiProviderLabel(res.source === 'local' ? 'Local Keyword & Tempo Engine' : `AI (${res.source})`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAiLoading(false);
    }
  };

  const otherCollaborators = liveCollaborators.filter(c => c.username !== user?.username);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="bg-white dark:bg-[#1e1714] p-4 sm:p-5 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] shadow-soft flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center space-x-2">
            <span className={`w-2.5 h-2.5 rounded-full ${
              saveStatus === 'ALL SAVED' || saveStatus === 'SYNCED LIVE' ? 'bg-emerald-500' :
              saveStatus === 'SAVING...' ? 'bg-[#e5a83b] animate-pulse' :
              saveStatus === 'CONFLICT DETECTED' ? 'bg-red-500 animate-pulse' : 'bg-[#ea580c]'
            }`} />
            <span className="font-semibold text-[#1c1e21] dark:text-[#f3e9dc]">{saveStatus}</span>
          </div>

          {lastSavedTime && (
            <span className="text-[#8c9099] text-[11px] font-mono hidden sm:inline">
              rev #{lyrics?.version || 1} • {new Date(lastSavedTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}

          {/* Live Presence Badges */}
          <div className="flex items-center space-x-1.5 bg-[#f5f2ec] dark:bg-[#2a201b] px-2.5 py-1 rounded-full border border-[#e2ded5] dark:border-[#3c2d25]">
            <Wifi className="w-3 h-3 text-emerald-500" />
            <span className="text-[10px] font-mono text-[#5c4034] dark:text-[#d8c7b8]">
              {liveCollaborators.length || 1} live
            </span>
            {otherCollaborators.slice(0, 3).map(c => (
              <span
                key={c.socketId}
                className="px-1.5 py-0.5 rounded-full text-[9px] font-bold text-white"
                style={{ backgroundColor: c.color }}
                title={`${c.displayName} ${c.cursorLine ? `(editing L${c.cursorLine})` : '(viewing)'}`}
              >
                @{c.username}{c.cursorLine ? `:L${c.cursorLine}` : ''}
              </span>
            ))}
          </div>

          {lastRemoteEditor && (
            <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
              Updated by {lastRemoteEditor}
            </span>
          )}
        </div>

        {/* Quick Inserts + AI Assistant + Commit */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {canEdit && ['Intro', 'Verse 1', 'Chorus', 'Bridge', 'Outro'].map(sec => (
            <button
              key={sec}
              onClick={() => insertSectionTag(sec)}
              className="bg-[#f5f2ec] dark:bg-[#2a201b] hover:bg-[#ede8dc] dark:hover:bg-[#3a2c24] text-[#3a3d44] dark:text-[#e6d7c8] px-2.5 py-1 rounded-full font-medium text-[11px] transition-colors"
            >
              +[{sec}]
            </button>
          ))}

          <button
            onClick={() => setShowAiPanel(v => !v)}
            className={`px-3 py-1.5 rounded-full font-bold flex items-center space-x-1.5 border transition-all ${
              showAiPanel
                ? 'bg-[#5c4034] text-[#f3e9dc] border-[#5c4034]'
                : 'bg-[#fff7ed] dark:bg-[#2d211b] text-[#9a3412] dark:text-[#f5be57] border-[#fed7aa] dark:border-[#5c4034]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Co-Writer</span>
          </button>

          {canEdit && (
            <button
              onClick={() => {
                setCommitMessage(`Update lyrics for ${currentBranch}`);
                setShowCommitModal(true);
              }}
              className="studio-btn-amber px-4 py-1.5 font-bold flex items-center space-x-1.5 shadow-sm"
            >
              <GitCommit className="w-3.5 h-3.5" />
              <span>Commit</span>
            </button>
          )}
        </div>
      </div>

      {/* Optional AI Songwriting Assistant Drawer */}
      {showAiPanel && (
        <div className="bg-white dark:bg-[#1e1714] p-5 rounded-3xl border border-[#fed7aa] dark:border-[#5c4034] shadow-soft space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ece8e1] dark:border-[#3c2d25] pb-3">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-[#a84c26]" />
              <span className="font-bold font-mono uppercase text-[#1c1e21] dark:text-[#f3e9dc]">Songwriting Assistant</span>
              {aiProviderLabel && (
                <span className="px-2 py-0.5 rounded-full bg-[#f3e9dc] dark:bg-[#2d211b] text-[#5c4034] dark:text-[#d8c7b8] text-[10px] font-mono">
                  {aiProviderLabel}
                </span>
              )}
            </div>
            <div className="flex items-center space-x-1">
              {[
                { id: 'lyrics', label: 'Lyrics', icon: Wand2 },
                { id: 'rhymes', label: 'Rhymes', icon: BookOpen },
                { id: 'titles', label: 'Titles', icon: Type },
                { id: 'mood', label: 'Genre & Mood', icon: Tags }
              ].map(t => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setAiTab(t.id)}
                    className={`px-3 py-1 rounded-full font-bold inline-flex items-center space-x-1 transition-colors ${
                      aiTab === t.id ? 'bg-[#5c4034] text-[#f3e9dc]' : 'bg-[#f5f2ec] dark:bg-[#2a201b] text-[#6e5a4a] dark:text-[#c9b8aa]'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {aiTab === 'lyrics' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <select value={aiSection} onChange={e => setAiSection(e.target.value)} className="studio-input py-1.5 text-xs">
                  {['Verse 1', 'Chorus', 'Bridge', 'Outro'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <button onClick={runLyricsSuggestions} disabled={aiLoading} className="studio-btn-amber px-4 py-1.5 font-bold">
                  {aiLoading ? 'Generating...' : `Suggest [${aiSection}] Lines`}
                </button>
              </div>
              {aiSuggestions.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {aiSuggestions.map((line, i) => (
                    <button
                      key={i}
                      onClick={() => appendLineToEditor(line)}
                      className="text-left p-3 rounded-xl bg-[#fbf7f2] dark:bg-[#261d19] border border-[#dfd3c3] dark:border-[#3c2d25] hover:border-[#a84c26] transition-colors"
                    >
                      <span className="font-mono text-[10px] text-[#a67c52] block mb-0.5">+ Click to insert</span>
                      <span className="text-[#1c1e21] dark:text-[#f3e9dc]">{line}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {aiTab === 'rhymes' && (
            <div className="space-y-3">
              <form onSubmit={runRhymeLookup} className="flex gap-2 max-w-md">
                <input
                  type="text"
                  value={rhymeWord}
                  onChange={e => setRhymeWord(e.target.value)}
                  placeholder="Enter a word (e.g. night, raat, hum, heart)..."
                  className="studio-input flex-1 text-xs"
                />
                <button type="submit" disabled={aiLoading} className="studio-btn-amber px-4 py-1.5 font-bold">
                  {aiLoading ? '...' : 'Find Rhymes'}
                </button>
              </form>
              {rhymeResult && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(rhymeResult.rhymes || []).map(w => (
                      <button key={w} onClick={() => appendLineToEditor(w)} className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 font-mono text-[11px]">
                        {w}
                      </button>
                    ))}
                    {(rhymeResult.nearRhymes || []).map(w => (
                      <button key={w} onClick={() => appendLineToEditor(w)} className="px-2.5 py-1 rounded-full bg-[#f5f2ec] dark:bg-[#2a201b] text-[#5c4034] dark:text-[#d8c7b8] border border-[#dfd3c3] dark:border-[#3c2d25] font-mono text-[11px]">
                        ~{w}
                      </button>
                    ))}
                  </div>
                  {rhymeResult.note && <p className="text-[10px] text-[#8c9099]">{rhymeResult.note}</p>}
                </div>
              )}
            </div>
          )}

          {aiTab === 'titles' && (
            <div className="space-y-3">
              <button onClick={runTitleSuggestions} disabled={aiLoading} className="studio-btn-amber px-4 py-1.5 font-bold">
                {aiLoading ? 'Brainstorming...' : 'Suggest Song Titles'}
              </button>
              <div className="flex flex-wrap gap-2">
                {titleResults.map((t, i) => (
                  <span key={i} className="px-3 py-1.5 rounded-xl bg-[#fbf7f2] dark:bg-[#261d19] border border-[#dfd3c3] dark:border-[#3c2d25] font-bold text-[#5c4034] dark:text-[#f3e9dc]">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {aiTab === 'mood' && (
            <div className="space-y-3">
              <button onClick={runGenreMood} disabled={aiLoading} className="studio-btn-amber px-4 py-1.5 font-bold">
                {aiLoading ? 'Analyzing...' : 'Analyze Genre, Mood & Tempo Fit'}
              </button>
              {genreMoodResult && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-[#fbf7f2] dark:bg-[#261d19] border border-[#dfd3c3] dark:border-[#3c2d25]">
                    <span className="font-mono text-[10px] text-[#a67c52] block font-bold mb-1">SUGGESTED GENRES</span>
                    {(genreMoodResult.genres || []).map((g, i) => <div key={i} className="font-bold text-[#1c1e21] dark:text-[#f3e9dc]">{g}</div>)}
                  </div>
                  <div className="p-3 rounded-xl bg-[#fbf7f2] dark:bg-[#261d19] border border-[#dfd3c3] dark:border-[#3c2d25]">
                    <span className="font-mono text-[10px] text-[#a67c52] block font-bold mb-1">MOOD PALETTE</span>
                    {(genreMoodResult.moods || []).map((m, i) => <div key={i} className="font-bold text-[#1c1e21] dark:text-[#f3e9dc]">{m}</div>)}
                  </div>
                  <div className="p-3 rounded-xl bg-[#fbf7f2] dark:bg-[#261d19] border border-[#dfd3c3] dark:border-[#3c2d25]">
                    <span className="font-mono text-[10px] text-[#a67c52] block font-bold mb-1">TEMPO & MIX TIP</span>
                    <div className="font-mono font-bold text-[#1c1e21] dark:text-[#f3e9dc]">{genreMoodResult.suggestedBpmRange}</div>
                    <p className="text-[11px] text-[#6e5a4a] dark:text-[#c9b8aa] mt-1">{genreMoodResult.productionTip}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Editor & Section Map Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white dark:bg-[#1e1714] p-6 sm:p-7 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] shadow-soft space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#ece8e1] dark:border-[#3c2d25] pb-3 text-xs">
              <span className="font-bold uppercase tracking-wider text-[#1c1e21] dark:text-[#f3e9dc] font-mono">
                LYRICS REVISION STACK — {currentBranch}
              </span>
              <span className="text-[11px] text-[#8c9099]">
                {canEdit ? 'Real-time sync enabled' : 'Read-only viewer access'}
              </span>
            </div>

            {loading ? (
              <div className="h-[420px] rounded-2xl bg-[#f3e9dc]/50 dark:bg-[#261d19] animate-pulse" />
            ) : (
              <textarea
                ref={textareaRef}
                rows={18}
                readOnly={!canEdit}
                value={rawText}
                onChange={handleTextChange}
                onClick={handleCursorMove}
                onKeyUp={handleCursorMove}
                placeholder="Write song lyrics here using [Intro], [Verse 1], [Chorus], [Bridge], [Outro]..."
                className="w-full font-mono text-sm leading-relaxed border border-[#e4dfd6] dark:border-[#3c2d25] rounded-2xl p-4 bg-[#fbfaf8] dark:bg-[#16110f] focus:bg-white dark:focus:bg-[#120e0c] focus:outline-none focus:ring-2 focus:ring-[#a84c26]/25 resize-y min-h-[420px] text-[#1c1e21] dark:text-[#f3e9dc]"
              />
            )}

            <div className="flex flex-wrap justify-between items-center text-[10px] font-mono text-[#8c9099] pt-1 gap-2">
              <span>LINES: {rawText ? rawText.split('\n').length : 0}</span>
              <span>WORDS: {rawText.trim() ? rawText.trim().split(/\s+/).length : 0}</span>
              <span>CHARS: {rawText.length}</span>
              <span>AUTOSAVE + SOCKET.IO SYNC</span>
            </div>
          </div>
        </div>

        {/* Right Sidebar: Collaborator Attribution & Line Comments */}
        <div className="lg:col-span-4 space-y-5">
          {otherCollaborators.length > 0 && (
            <div className="bg-white dark:bg-[#1e1714] p-4 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] shadow-soft space-y-2 text-xs">
              <div className="flex items-center space-x-2 font-mono font-bold text-[#1c1e21] dark:text-[#f3e9dc]">
                <Users className="w-3.5 h-3.5 text-emerald-500" />
                <span>ACTIVE COLLABORATORS</span>
              </div>
              {otherCollaborators.map(c => (
                <div key={c.socketId} className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                    <span className="font-bold text-[#1c1e21] dark:text-[#f3e9dc]">{c.displayName}</span>
                  </div>
                  <span className="font-mono text-[#8c9099]">
                    {c.cursorLine ? `Line ${c.cursorLine}` : c.branch}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="bg-white dark:bg-[#1e1714] p-5 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] shadow-soft space-y-3 text-xs">
            <div className="border-b border-[#ece8e1] dark:border-[#3c2d25] pb-2 font-bold uppercase tracking-wider text-[#1c1e21] dark:text-[#f3e9dc] font-mono">
              SECTIONS & ATTRIBUTIONS
            </div>
            <div className="space-y-2.5 max-h-[320px] overflow-y-auto">
              {lyrics?.sections?.length > 0 ? (
                lyrics.sections.map(sec => (
                  <div key={sec.sectionId} className="border border-[#e8e4dc] dark:border-[#3c2d25] rounded-2xl p-3 bg-[#f8f6f2] dark:bg-[#241b17]">
                    <div className="flex items-center justify-between font-bold text-[#1c1e21] dark:text-[#f3e9dc] border-b border-[#ece8e1] dark:border-[#3c2d25] pb-1.5 mb-1.5">
                      <span>[{sec.label}]</span>
                      <span className="text-[10px] text-[#8c9099] font-mono">{sec.lines?.length || 0} lines</span>
                    </div>
                    <div className="space-y-1">
                      {(sec.lines || []).map((l, lIdx) => (
                        <div
                          key={l.lineId || lIdx}
                          onClick={() => setSelectedLineId(l.lineId)}
                          className={`p-1.5 rounded-lg text-[11px] truncate cursor-pointer transition-colors ${
                            selectedLineId === l.lineId
                              ? 'bg-[#fff7ed] dark:bg-[#3a281f] text-[#9a3412] dark:text-[#f5be57] font-semibold border border-[#fed7aa] dark:border-[#6e4a38]'
                              : 'hover:bg-[#ede8dc] dark:hover:bg-[#30241e] text-[#4b4f57] dark:text-[#c9b8aa]'
                          }`}
                        >
                          <span className="text-[#a0a4ad] mr-1.5 font-mono">L{lIdx + 1}:</span>
                          <span>{l.text || '(empty line)'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-[#7a7e85] text-xs italic">
                  Commit your lyrics with [Section] tags to populate line-level attributions.
                </div>
              )}
            </div>
          </div>

          {/* Line Comments Drawer */}
          <div className="bg-white dark:bg-[#1e1714] p-5 rounded-3xl border border-[#e8e4dc] dark:border-[#3c2d25] shadow-soft space-y-3 text-xs">
            <div className="border-b border-[#ece8e1] dark:border-[#3c2d25] pb-2 font-bold uppercase tracking-wider text-[#1c1e21] dark:text-[#f3e9dc] font-mono flex items-center justify-between">
              <span>LINE CRITIQUE</span>
              <MessageSquare className="w-4 h-4 text-[#a84c26]" />
            </div>

            {selectedLineId ? (
              <div className="space-y-3">
                <div className="text-[11px] bg-[#f5f2ec] dark:bg-[#2a201b] p-2 rounded-xl text-[#4a4d54] dark:text-[#d8c7b8] font-mono">
                  ACTIVE LINE: <strong>{selectedLineId}</strong>
                </div>

                <div className="space-y-2 max-h-36 overflow-y-auto">
                  {comments.filter(c => c.lineId === selectedLineId).length === 0 ? (
                    <p className="text-[#8c9099] text-[11px]">No comments on this line yet.</p>
                  ) : (
                    comments.filter(c => c.lineId === selectedLineId).map(c => (
                      <div key={c._id} className="p-2.5 rounded-xl border border-[#e8e4dc] dark:border-[#3c2d25] bg-[#fbfaf8] dark:bg-[#241b17] text-[11px]">
                        <div className="font-bold text-[#1c1e21] dark:text-[#f3e9dc] flex justify-between">
                          <span>@{c.author?.username}</span>
                          <span className="text-[#8c9099] font-mono text-[10px]">
                            {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-[#4b4f57] dark:text-[#c9b8aa] mt-1">{c.content}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handlePostLineComment} className="space-y-2">
                  <input
                    type="text"
                    value={commentInput}
                    onChange={e => setCommentInput(e.target.value)}
                    placeholder="Suggest alternate rhyme or phrasing..."
                    className="studio-input text-xs w-full py-2"
                  />
                  <button type="submit" className="studio-btn-amber w-full py-2 font-bold text-xs">
                    Post Line Critique
                  </button>
                </form>
              </div>
            ) : (
              <p className="text-[#7a7e85] text-xs">
                Click any line above to review or leave line-level lyric feedback.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Commit Lyrics Modal */}
      {showCommitModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e1714] max-w-md w-full p-6 sm:p-8 rounded-3xl shadow-player border border-[#e2ded5] dark:border-[#3c2d25] space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#ece8e1] dark:border-[#3c2d25] pb-3">
              <span className="font-bold uppercase tracking-wider text-[#1c1e21] dark:text-[#f3e9dc] font-mono">
                RECORD LYRICS VERSION
              </span>
              <button onClick={() => setShowCommitModal(false)} className="text-neutral-500 hover:text-black dark:hover:text-white font-bold p-1">✕</button>
            </div>

            <form onSubmit={handleCommitLyrics} className="space-y-3.5">
              <div>
                <label className="block font-bold mb-1 text-[#1c1e21] dark:text-[#f3e9dc]">COMMIT MESSAGE *</label>
                <input
                  type="text"
                  required
                  value={commitMessage}
                  onChange={e => setCommitMessage(e.target.value)}
                  placeholder="e.g. Refined chorus rhyme scheme & bridge hook"
                  className="studio-input w-full"
                />
              </div>

              <div className="bg-[#f8f5ee] dark:bg-[#261d19] p-3 rounded-2xl border border-[#ece8e1] dark:border-[#3c2d25] text-[11px] space-y-1 font-mono text-[#5c4034] dark:text-[#d8c7b8]">
                <div>BRANCH: <strong>{currentBranch}</strong></div>
                <div>AUTHOR: <strong>@{user?.username}</strong></div>
                <div className="text-[#8c9099]">Captures both lyrics AND active audio stem snapshot.</div>
              </div>

              <button type="submit" disabled={committing} className="studio-btn-amber w-full py-2.5 font-bold text-sm">
                {committing ? 'GENERATING COMMIT HASH...' : 'COMMIT LYRICS NOW'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Simultaneous Conflict Resolution Modal */}
      {showConflictModal && conflictData && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1e1714] max-w-2xl w-full p-6 sm:p-8 rounded-3xl shadow-player border border-[#e2ded5] dark:border-[#3c2d25] space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-3 rounded-2xl">
              <div className="flex items-center space-x-2 text-red-900 dark:text-red-200 font-bold">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                <span>SIMULTANEOUS EDIT CONFLICT DETECTED</span>
              </div>
              <button
                type="button"
                onClick={handleAiAssistConflict}
                disabled={aiBlending}
                className="px-3 py-1.5 rounded-full bg-[#5c4034] text-[#f3e9dc] font-bold text-[11px] inline-flex items-center space-x-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{aiBlending ? 'Blending...' : 'AI-Assisted Blend'}</span>
              </button>
            </div>

            <p className="text-[#4b4f57] dark:text-[#c9b8aa] leading-relaxed">
              Another collaborator updated this branch while you were editing. Review and edit the final merged text below — nothing is silently discarded.
            </p>

            <textarea
              rows={10}
              value={manualResolutionText}
              onChange={e => setManualResolutionText(e.target.value)}
              className="studio-input w-full font-mono text-xs leading-relaxed"
            />

            <div className="flex justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConflictModal(false)}
                className="px-4 py-2 rounded-full border border-[#e2ded5] dark:border-[#3c2d25] text-[#555962] dark:text-[#c9b8aa]"
              >
                Cancel
              </button>
              <button type="button" onClick={handleResolveConflict} className="studio-btn-amber px-5 py-2 font-bold">
                Confirm Resolution & Commit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
