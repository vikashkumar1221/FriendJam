import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  CheckSquare,
  Plus,
  Trash2,
  Award,
  CheckCircle2,
  Send,
  MessageSquare,
  Clock,
  FileText
} from 'lucide-react';

const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  completed: 'Completed'
};

const PRIORITY_STYLES = {
  low: 'bg-white/10 text-white/70 border-white/15',
  medium: 'bg-[#e89a48]/15 text-[#f6d8ad] border-[#e89a48]/35',
  high: 'bg-rose-500/15 text-rose-200 border-rose-400/35'
};

/* ========================================================================== */
/* 1. PROJECT TASKS PANEL                                                     */
/* ========================================================================== */
export const ProjectTasksPanel = ({ repoId, userRole }) => {
  const { toast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    assignedUsername: '',
    dueDate: '',
    priority: 'medium',
    timestampSeconds: ''
  });

  const canEdit = ['contributor', 'reviewer', 'maintainer', 'owner'].includes(userRole);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const res = await api.getProjectTasks(repoId);
      setTasks(res.tasks || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadTasks(); }, [repoId]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await api.createProjectTask(repoId, form);
      setTasks(prev => [res.task, ...prev]);
      setForm({ title: '', description: '', assignedUsername: '', dueDate: '', priority: 'medium', timestampSeconds: '' });
      setShowForm(false);
      toast.success('Task created!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleStatusChange = async (taskId, status) => {
    try {
      const res = await api.updateProjectTask(repoId, taskId, { status });
      setTasks(prev => prev.map(t => (t._id === taskId ? res.task : t)));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (taskId) => {
    try {
      await api.deleteProjectTask(repoId, taskId);
      setTasks(prev => prev.filter(t => t._id !== taskId));
      toast.success('Task removed.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="editorial-eyebrow">Workflow</p>
          <h3 className="elixara-headline text-2xl font-light text-white flex items-center gap-2 mt-0.5">
            <CheckSquare className="w-5 h-5 text-[#e89a48]" />
            <span>Project Tasks</span>
          </h3>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowForm(v => !v)}
            className="studio-btn-amber px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showForm ? 'Close' : 'New Task'}</span>
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="studio-card p-5 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Record chorus harmonies *"
              className="studio-input"
            />
            <input
              type="text"
              value={form.assignedUsername}
              onChange={e => setForm({ ...form, assignedUsername: e.target.value })}
              placeholder="Assign @username (optional)"
              className="studio-input"
            />
          </div>
          <textarea
            rows={2}
            value={form.description}
            onChange={e => setForm({ ...form, description: e.target.value })}
            placeholder="Details, reference take, or notes..."
            className="studio-input w-full"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })} className="studio-input">
              <option value="low">Low Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="high">High Priority</option>
            </select>
            <input
              type="date"
              value={form.dueDate}
              onChange={e => setForm({ ...form, dueDate: e.target.value })}
              className="studio-input"
            />
            <input
              type="number"
              min="0"
              step="1"
              value={form.timestampSeconds}
              onChange={e => setForm({ ...form, timestampSeconds: e.target.value })}
              placeholder="Audio sec (e.g. 42)"
              className="studio-input"
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="studio-btn-primary px-5 py-2 text-xs cursor-pointer">
              Save Task
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="studio-card p-10 text-center text-xs font-mono text-white/45">Loading tasks...</div>
      ) : tasks.length === 0 ? (
        <div className="studio-card p-10 text-center text-xs font-mono text-white/45">
          No tasks yet. Break down vocals, guitars, mixing, or lyrics tasks here.
        </div>
      ) : (
        <div className="space-y-3">
          {tasks.map(task => (
            <div key={task._id} className="studio-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`font-medium text-sm ${task.status === 'completed' ? 'line-through text-white/45' : 'text-white'}`}>
                    {task.title}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono uppercase border ${PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.medium}`}>
                    {task.priority}
                  </span>
                  {task.timestampSeconds !== null && task.timestampSeconds !== undefined && (
                    <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/75 text-[10px] font-mono inline-flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5" />
                      <span>{Math.floor(task.timestampSeconds / 60)}:{String(Math.floor(task.timestampSeconds % 60)).padStart(2, '0')}</span>
                    </span>
                  )}
                </div>
                {task.description && <p className="text-xs text-[#b5beb9]">{task.description}</p>}
                <div className="text-[10px] font-mono text-white/45 flex flex-wrap items-center gap-3">
                  {task.assignedTo && <span>Assigned: @{task.assignedTo.username}</span>}
                  {task.dueDate && <span>Due: {new Date(task.dueDate).toLocaleDateString()}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={task.status}
                  disabled={!canEdit}
                  onChange={e => handleStatusChange(task._id, e.target.value)}
                  className="studio-input py-1.5 px-3 text-[11px] rounded-full"
                >
                  {Object.entries(STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => handleDelete(task._id)}
                    className="p-2 rounded-full liquid-pill text-white/50 hover:text-rose-300 cursor-pointer"
                    title="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ========================================================================== */
/* 2. PROJECT CREDITS & SPLIT AGREEMENTS PANEL                                */
/* ========================================================================== */
export const ProjectCreditsPanel = ({ repoId, userRole }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [credits, setCredits] = useState([]);
  const [agreements, setAgreements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creditForm, setCreditForm] = useState({ username: '', name: '', role: '', contribution: '' });
  const [splitForm, setSplitForm] = useState({ title: 'Collaboration Split Proposal', notes: '', rawSplits: '' });

  const canManage = ['maintainer', 'owner'].includes(userRole);
  const isOwner = userRole === 'owner';

  const loadCredits = async () => {
    setLoading(true);
    try {
      const res = await api.getProjectCredits(repoId);
      setCredits(res.credits || []);
      setAgreements(res.agreements || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadCredits(); }, [repoId]);

  const handleAddCredit = async (e) => {
    e.preventDefault();
    try {
      const res = await api.addProjectCredit(repoId, creditForm);
      setCredits(res.credits || []);
      setCreditForm({ username: '', name: '', role: '', contribution: '' });
      toast.success('Credit added!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleConfirmCredit = async (creditId) => {
    try {
      await api.confirmProjectCredit(repoId, creditId);
      await loadCredits();
      toast.success('Credit confirmed!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleProposeAgreement = async (e) => {
    e.preventDefault();
    try {
      // Parse lines like: "vikash: 60: Production"
      const splits = splitForm.rawSplits
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean)
        .map(line => {
          const [u, pct, role] = line.split(':').map(s => s.trim());
          return { username: u.replace(/^@/, ''), name: u, percentage: Number(pct) || 0, role: role || '' };
        });
      const res = await api.createAgreement(repoId, {
        title: splitForm.title,
        notes: splitForm.notes,
        splits
      });
      setAgreements(res.agreements || []);
      setSplitForm({ title: 'Collaboration Split Proposal', notes: '', rawSplits: '' });
      toast.success('Split agreement proposal saved!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAcceptAgreement = async (agreementId) => {
    try {
      await api.acceptAgreement(repoId, agreementId);
      await loadCredits();
      toast.success('Split proposal accepted!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) {
    return <div className="studio-card p-10 text-center text-xs font-mono text-white/45">Loading credits &amp; agreements...</div>;
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <p className="editorial-eyebrow">Attribution</p>
          <h3 className="elixara-headline text-2xl font-light text-white flex items-center gap-2 mt-0.5">
            <Award className="w-5 h-5 text-[#e89a48]" />
            <span>Project Credits</span>
          </h3>
          <p className="text-[11px] text-white/45 mt-1">
            Upload timestamps record project history inside FriendJam and do not by themselves establish legal copyright ownership.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {credits.length === 0 ? (
            <div className="studio-card p-6 text-xs text-white/45 font-mono md:col-span-2">No credits added yet.</div>
          ) : (
            credits.map(c => {
              const isMine = c.user && (c.user._id === user?._id || c.user.username === user?.username);
              return (
                <div key={c._id} className="studio-card p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">
                      {c.name} {c.user?.username && <span className="text-xs font-mono text-[#e89a48]">@{c.user.username}</span>}
                    </div>
                    <div className="text-xs text-[#b5beb9]">{c.role}{c.contribution ? ` · ${c.contribution}` : ''}</div>
                  </div>
                  {c.confirmed ? (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[10px] font-mono inline-flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Confirmed</span>
                    </span>
                  ) : (isMine || isOwner) ? (
                    <button
                      type="button"
                      onClick={() => handleConfirmCredit(c._id)}
                      className="studio-btn-copper px-3 py-1 text-[10px] cursor-pointer shrink-0"
                    >
                      Confirm
                    </button>
                  ) : (
                    <span className="text-[10px] font-mono text-white/40 shrink-0">Pending</span>
                  )}
                </div>
              );
            })
          )}
        </div>

        {canManage && (
          <form onSubmit={handleAddCredit} className="studio-card p-5 space-y-3 text-xs">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#e89a48]">Add Artist Credit</p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input value={creditForm.username} onChange={e => setCreditForm({ ...creditForm, username: e.target.value })} placeholder="@username" className="studio-input" />
              <input value={creditForm.name} onChange={e => setCreditForm({ ...creditForm, name: e.target.value })} placeholder="Display Name" className="studio-input" />
              <input required value={creditForm.role} onChange={e => setCreditForm({ ...creditForm, role: e.target.value })} placeholder="Role (Vocalist, Mixing...)" className="studio-input" />
              <input value={creditForm.contribution} onChange={e => setCreditForm({ ...creditForm, contribution: e.target.value })} placeholder="Contribution note" className="studio-input" />
            </div>
            <button type="submit" className="studio-btn-primary px-5 py-2 text-xs cursor-pointer">Add Credit</button>
          </form>
        )}
      </div>

      {/* Optional Split Agreement Records */}
      <div className="space-y-4">
        <div>
          <p className="editorial-eyebrow">Records Only — No Payouts</p>
          <h3 className="elixara-headline text-2xl font-light text-white flex items-center gap-2 mt-0.5">
            <FileText className="w-5 h-5 text-[#e89a48]" />
            <span>Collaboration Split Proposals</span>
          </h3>
        </div>

        {agreements.map(ag => (
          <div key={ag._id} className="studio-card p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium text-white text-sm">{ag.title} (v{ag.version})</span>
              <span className="text-[10px] font-mono text-white/45">{new Date(ag.createdAt).toLocaleDateString()}</span>
            </div>
            {ag.notes && <p className="text-[#b5beb9]">{ag.notes}</p>}
            <div className="space-y-1.5">
              {(ag.splits || []).map((s, idx) => (
                <div key={idx} className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10">
                  <span>{s.name} {s.role && <span className="text-white/45">({s.role})</span>}</span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-[#e89a48]">{s.percentage}%</span>
                    {s.accepted ? (
                      <span className="text-[10px] font-mono text-emerald-300">Accepted</span>
                    ) : (
                      s.user && (s.user._id === user?._id || s.user.username === user?.username) ? (
                        <button type="button" onClick={() => handleAcceptAgreement(ag._id)} className="studio-btn-primary px-3 py-0.5 text-[10px] cursor-pointer">Accept</button>
                      ) : <span className="text-[10px] font-mono text-white/40">Pending</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

        {isOwner && (
          <form onSubmit={handleProposeAgreement} className="studio-card p-5 space-y-3 text-xs">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#e89a48]">Propose Split Record (Optional)</p>
            <input value={splitForm.title} onChange={e => setSplitForm({ ...splitForm, title: e.target.value })} placeholder="Agreement title" className="studio-input w-full" />
            <textarea
              rows={3}
              required
              value={splitForm.rawSplits}
              onChange={e => setSplitForm({ ...splitForm, rawSplits: e.target.value })}
              placeholder={"One per line as username: percentage: role\ne.g.\nvikash: 50: Producer\nmaya-vocals: 50: Vocals"}
              className="studio-input w-full font-mono"
            />
            <button type="submit" className="studio-btn-copper px-5 py-2 text-xs cursor-pointer">Save Split Proposal</button>
          </form>
        )}
      </div>
    </div>
  );
};

/* ========================================================================== */
/* 3. MEMBER-ONLY PROJECT GROUP CHAT PANEL                                    */
/* ========================================================================== */
export const ProjectChatPanel = ({ repoId }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const endRef = useRef(null);

  useEffect(() => {
    setLoading(true);
    setError('');
    api.getProjectChat(repoId)
      .then(res => setMessages(res.messages || []))
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));

    const socket = getSocket();
    socket.emit('join_repo', { repoId });
    const onMsg = (payload) => {
      if (String(payload?.repoId) === String(repoId) && payload.message) {
        setMessages(prev => prev.some(m => m._id === payload.message._id) ? prev : [...prev, payload.message]);
      }
    };
    socket.on('project_chat_message', onMsg);
    return () => {
      socket.off('project_chat_message', onMsg);
      socket.emit('leave_repo', repoId);
    };
  }, [repoId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      const res = await api.sendProjectChatMessage(repoId, text.trim());
      setMessages(prev => prev.some(m => m._id === res.message._id) ? prev : [...prev, res.message]);
      setText('');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (error) {
    return (
      <div className="studio-card p-10 text-center space-y-2 text-xs text-white/60">
        <MessageSquare className="w-6 h-6 mx-auto text-[#e89a48]/70" />
        <p className="font-medium text-white">Members-Only Project Chat</p>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="studio-card flex flex-col h-[500px] overflow-hidden">
      <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
        <div>
          <p className="editorial-eyebrow">Private Band Room</p>
          <h3 className="text-sm font-medium text-white">Project Chat</h3>
        </div>
        <span className="text-[10px] font-mono text-emerald-300">Live · Members Only</span>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-3 no-scrollbar">
        {loading ? (
          <p className="text-center text-xs font-mono text-white/45 py-8">Loading chat...</p>
        ) : messages.length === 0 ? (
          <p className="text-center text-xs font-mono text-white/45 py-8">No messages yet. Kick off the session!</p>
        ) : (
          messages.map(m => {
            const isMe = m.sender?.username === user?.username;
            return (
              <div key={m._id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                <span className="text-[10px] font-mono text-white/45 mb-1 px-1">
                  {m.sender?.displayName || m.sender?.username}
                </span>
                <div className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                  isMe ? 'bg-white text-[#111613] font-medium rounded-tr-none' : 'bg-white/[0.08] text-white/90 border border-white/15 rounded-tl-none'
                }`}>
                  {m.content}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={handleSend} className="p-3.5 border-t border-white/10 flex items-center gap-2">
        <input
          type="text"
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Message project collaborators..."
          className="studio-input flex-1 rounded-full py-2.5 px-4 text-xs"
        />
        <button type="submit" disabled={!text.trim()} className="p-2.5 rounded-full bg-white text-[#111613] disabled:opacity-40 cursor-pointer">
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
