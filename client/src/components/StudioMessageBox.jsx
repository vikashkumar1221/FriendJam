import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { getSocket } from '../services/socket';
import {
  MessageSquare,
  Send,
  X,
  Minus,
  ChevronLeft,
  Search,
  Music
} from 'lucide-react';

const COLORS = [
  'from-[#d97706] to-[#b45309]',
  'from-[#7c3aed] to-[#5b21b6]',
  'from-[#2563eb] to-[#1d4ed8]',
  'from-[#059669] to-[#047857]',
  'from-[#a84c26] to-[#6e2b13]'
];

function getAvatarColor(username = '') {
  const sum = username.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return COLORS[sum % COLORS.length];
}

export const StudioMessageBox = ({ isOpen, onOpen, onClose, activeCollaborator }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [minimized, setMinimized] = useState(false);
  const [selectedPartner, setSelectedPartner] = useState(activeCollaborator || null);
  const [inputText, setInputText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [conversations, setConversations] = useState({});
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (user) {
      loadThreads();
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    const onDm = (msg) => {
      const partnerKey = msg.sender === user.username ? msg.recipient : msg.sender;
      setConversations(prev => {
        const existing = prev[partnerKey] || {
          user: {
            username: partnerKey,
            displayName: msg.senderDisplayName || partnerKey,
            primaryRole: msg.senderRole || 'Collaborator'
          },
          unread: 0,
          messages: []
        };
        if (existing.messages.some(m => m.id === msg.id)) return prev;
        return {
          ...prev,
          [partnerKey]: {
            ...existing,
            unread: selectedPartner === partnerKey && isOpen && !minimized ? 0 : (existing.unread || 0) + 1,
            messages: [...existing.messages, msg]
          }
        };
      });
      if (!isOpen || selectedPartner !== partnerKey) {
        toast.info(`New message from @${msg.sender}`);
      }
    };
    socket.on('dm_received', onDm);
    return () => socket.off('dm_received', onDm);
  }, [user, selectedPartner, isOpen, minimized]);

  useEffect(() => {
    if (activeCollaborator) {
      setSelectedPartner(activeCollaborator);
      setMinimized(false);
      markRead(activeCollaborator);
    }
  }, [activeCollaborator]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedPartner, conversations]);

  const loadThreads = async () => {
    setLoading(true);
    try {
      const res = await api.getMessageThreads();
      setConversations(res.threads || {});
    } catch {
      // ignore if unauthenticated
    } finally {
      setLoading(false);
    }
  };

  const markRead = async (username) => {
    setConversations(prev => {
      if (!prev[username]) return prev;
      return { ...prev, [username]: { ...prev[username], unread: 0 } };
    });
    api.markThreadRead(username).catch(() => {});
  };

  const handleSendMessage = async (e) => {
    e?.preventDefault();
    if (!inputText.trim() || !selectedPartner || sending) return;
    setSending(true);
    try {
      const res = await api.sendMessage(selectedPartner, inputText.trim());
      const newMsg = res.message;
      setConversations(prev => {
        const existing = prev[selectedPartner] || {
          user: { username: selectedPartner, displayName: selectedPartner, primaryRole: 'Collaborator' },
          unread: 0,
          messages: []
        };
        return {
          ...prev,
          [selectedPartner]: {
            ...existing,
            messages: [...existing.messages, newMsg]
          }
        };
      });
      setInputText('');
    } catch (err) {
      toast.error('Failed to send message: ' + err.message);
    } finally {
      setSending(false);
    }
  };

  const formatTime = (dateVal) => {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? String(dateVal) : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const currentChat = selectedPartner ? conversations[selectedPartner] : null;
  const totalUnread = Object.values(conversations).reduce((sum, c) => sum + (c.unread || 0), 0);

  const filteredList = Object.keys(conversations).filter(key => {
    const c = conversations[key];
    const q = searchQuery.toLowerCase();
    return (c.user?.displayName || '').toLowerCase().includes(q) ||
      (c.user?.username || '').toLowerCase().includes(q) ||
      (c.user?.primaryRole || '').toLowerCase().includes(q);
  });

  if (!isOpen || minimized) {
    return (
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40">
        <button
          onClick={() => {
            if (!isOpen) onOpen();
            setMinimized(false);
          }}
          className="bg-[#1c1e24] hover:bg-[#252830] text-white border border-[#363944] px-4 py-2.5 rounded-full shadow-2xl flex items-center space-x-2.5 transition-all hover:scale-105"
        >
          <div className="relative">
            <MessageSquare className="w-4 h-4 text-[#20c9b0]" />
            {totalUnread > 0 && <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#a84c26]" />}
          </div>
          <span className="text-xs font-bold">
            Messages {totalUnread > 0 && <span className="bg-[#a84c26] text-white text-[10px] px-1.5 py-0.5 rounded-full ml-1 font-mono">{totalUnread}</span>}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-[calc(100%-2rem)] max-w-[390px] bg-[#14161b] text-white rounded-3xl shadow-2xl border border-[#2b2e38] overflow-hidden flex flex-col h-[500px] font-sans">
      <div className="bg-[#1b1e25] border-b border-[#282b35] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-2.5 min-w-0">
          {selectedPartner ? (
            <>
              <button onClick={() => setSelectedPartner(null)} className="p-1 -ml-1 text-neutral-400 hover:text-white rounded-lg hover:bg-white/10">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className={`w-8 h-8 rounded-full bg-gradient-to-tr ${getAvatarColor(selectedPartner)} flex items-center justify-center text-white text-xs font-bold`}>
                {(currentChat?.user?.displayName || selectedPartner)[0]?.toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-xs truncate">{currentChat?.user?.displayName || selectedPartner}</div>
                <div className="text-[10px] text-neutral-400 truncate font-mono">{currentChat?.user?.primaryRole || 'Collaborator'}</div>
              </div>
            </>
          ) : (
            <div className="flex items-center space-x-2">
              <div className="w-7 h-7 rounded-lg bg-[#a84c26] flex items-center justify-center">
                <MessageSquare className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="font-bold text-xs block leading-tight">Studio Messages</span>
                <span className="text-[9px] font-mono text-[#20c9b0] uppercase block">Persisted • Real-Time</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-1">
          <button onClick={() => setMinimized(true)} className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-white/10"><Minus className="w-3.5 h-3.5" /></button>
          <button onClick={onClose} className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-white/10"><X className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      {!selectedPartner ? (
        <div className="flex-1 overflow-y-auto flex flex-col">
          <div className="p-3 border-b border-[#232630]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search collaborator..."
                className="w-full pl-8 pr-3 py-1.5 bg-[#0f1114] border border-[#2b2e38] rounded-xl text-xs text-white placeholder-neutral-500 outline-none focus:border-[#20c9b0]"
              />
            </div>
          </div>
          <div className="divide-y divide-[#20222a] flex-1 overflow-y-auto">
            {loading ? (
              <div className="p-6 text-center text-xs text-neutral-500 font-mono">Loading conversations...</div>
            ) : filteredList.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-500">No collaborators found.</div>
            ) : (
              filteredList.map(username => {
                const item = conversations[username];
                const lastMsg = item.messages?.[item.messages.length - 1];
                return (
                  <div
                    key={username}
                    onClick={() => { setSelectedPartner(username); markRead(username); }}
                    className="p-3.5 hover:bg-[#1b1e25] cursor-pointer flex items-center space-x-3"
                  >
                    <div className={`w-10 h-10 rounded-full bg-gradient-to-tr ${getAvatarColor(username)} flex items-center justify-center font-bold text-sm shrink-0`}>
                      {(item.user?.displayName || username)[0]?.toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-bold text-xs truncate">{item.user?.displayName || username}</span>
                        <span className="text-[10px] font-mono text-neutral-500">{lastMsg ? formatTime(lastMsg.createdAt) : ''}</span>
                      </div>
                      <p className="text-[11px] text-neutral-400 truncate">
                        {lastMsg ? lastMsg.text : item.user?.primaryRole || `@${username}`}
                      </p>
                    </div>
                    {item.unread > 0 && (
                      <span className="w-4 h-4 rounded-full bg-[#a84c26] text-white text-[9px] font-bold flex items-center justify-center shrink-0">
                        {item.unread}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto flex flex-col p-4 space-y-3 bg-[#0d0e12]">
          <div className="space-y-3 flex-1 overflow-y-auto pr-1">
            {!currentChat?.messages?.length ? (
              <div className="text-center py-8 text-xs text-neutral-500">
                Start a conversation with @{selectedPartner}. Messages sync live and persist in MongoDB.
              </div>
            ) : (
              currentChat.messages.map((m) => {
                const isMe = m.sender === user?.username;
                return (
                  <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isMe ? 'bg-[#a84c26] text-white rounded-tr-none' : 'bg-[#1e2129] text-neutral-200 border border-[#2d303b] rounded-tl-none'
                    }`}>
                      <p>{m.text}</p>
                      {m.stemRef && (
                        <div className="mt-1.5 pt-1 border-t border-white/15 flex items-center space-x-1 text-[10px] font-mono text-[#f5be57]">
                          <Music className="w-3 h-3" />
                          <span className="truncate">{m.stemRef}</span>
                        </div>
                      )}
                    </div>
                    <span className="text-[9px] font-mono text-neutral-500 mt-1 px-1">{formatTime(m.createdAt)}</span>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSendMessage} className="pt-2 border-t border-[#232630] flex items-center space-x-2">
            <input
              type="text"
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              placeholder={`Message @${selectedPartner}...`}
              className="flex-1 px-3.5 py-2 bg-[#171920] border border-[#2d303b] focus:border-[#20c9b0] rounded-xl text-xs text-white placeholder-neutral-500 outline-none"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || sending}
              className="p-2.5 rounded-xl bg-[#20c9b0] text-[#0a1f1b] hover:bg-[#1bb59e] disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
