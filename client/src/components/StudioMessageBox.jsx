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
  'from-[#2e4a36] to-[#4d6b3c]',
  'from-[#264246] to-[#3f6b70]',
  'from-[#3d4d2c] to-[#5e7a43]',
  'from-[#473d2c] to-[#8c7044]',
  'from-[#25382c] to-[#486e58]'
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
      <div className="fixed bottom-5 right-5 sm:bottom-7 sm:right-7 z-40">
        <button
          onClick={() => {
            if (!isOpen) onOpen();
            setMinimized(false);
          }}
          className="elixara-pill hover:border-white/35 hover:bg-white/[0.12] text-white px-4 py-2.5 rounded-full flex items-center space-x-2.5 transition-all duration-200 hover:scale-105 cursor-pointer text-xs font-medium"
        >
          <div className="relative">
            <MessageSquare className="w-4 h-4 text-white/80" />
            {totalUnread > 0 && <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#e89a48]" />}
          </div>
          <span>
            Messages {totalUnread > 0 && <span className="bg-white text-[#111613] text-[10px] font-semibold px-1.5 py-0.5 rounded-full ml-1">{totalUnread}</span>}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-5 right-5 sm:bottom-7 sm:right-7 z-50 w-[calc(100%-2.5rem)] max-w-[390px] elixara-glass-active text-[#f4f6f5] rounded-[28px] overflow-hidden flex flex-col h-[520px] font-sans animate-editorial-reveal">
      <div className="bg-white/[0.04] border-b border-white/[0.1] px-4 py-3.5 flex items-center justify-between">
        <div className="flex items-center space-x-2.5 min-w-0">
          {selectedPartner ? (
            <>
              <button onClick={() => setSelectedPartner(null)} className="p-1 -ml-1 text-white/50 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className={`w-8 h-8 rounded-full bg-gradient-to-tr ${getAvatarColor(selectedPartner)} flex items-center justify-center text-white text-xs font-semibold border border-white/15`}>
                {(currentChat?.user?.displayName || selectedPartner)[0]?.toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-xs truncate text-white">{currentChat?.user?.displayName || selectedPartner}</div>
                <div className="text-[10px] text-[#e89a48] truncate font-mono">{currentChat?.user?.primaryRole || 'Collaborator'}</div>
              </div>
            </>
          ) : (
            <div className="flex items-center space-x-2.5">
              <div className="w-7 h-7 rounded-full bg-white text-[#111613] flex items-center justify-center">
                <MessageSquare className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="font-medium text-sm block leading-none text-white">Studio Messages</span>
                <span className="text-[9px] font-mono text-[#e89a48] uppercase tracking-[0.14em] block mt-0.5">Live · Persisted</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-1">
          <button onClick={() => setMinimized(true)} className="p-1.5 text-white/50 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"><Minus className="w-3.5 h-3.5" /></button>
          <button onClick={onClose} className="p-1.5 text-white/50 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      {!selectedPartner ? (
        <div className="flex-1 overflow-y-auto flex flex-col">
          <div className="p-3 border-b border-white/10">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search collaborator..."
                className="w-full pl-9 pr-3 py-2 elixara-pill rounded-full text-xs text-white placeholder-white/40 outline-none focus:border-white/35"
              />
            </div>
          </div>
          <div className="divide-y divide-white/[0.08] flex-1 overflow-y-auto no-scrollbar">
            {loading ? (
              <div className="p-6 text-center text-xs text-white/40 font-mono">Loading conversations...</div>
            ) : filteredList.length === 0 ? (
              <div className="p-6 text-center text-xs text-white/40 font-mono">No collaborators found.</div>
            ) : (
              filteredList.map(username => {
                const item = conversations[username];
                const lastMsg = item.messages?.[item.messages.length - 1];
                return (
                  <div
                    key={username}
                    onClick={() => { setSelectedPartner(username); markRead(username); }}
                    className="p-3.5 hover:bg-white/[0.06] cursor-pointer flex items-center space-x-3 transition-colors"
                  >
                    <div className={`w-10 h-10 rounded-full bg-gradient-to-tr ${getAvatarColor(username)} flex items-center justify-center font-semibold text-sm text-white shrink-0 border border-white/15`}>
                      {(item.user?.displayName || username)[0]?.toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-semibold text-xs truncate text-white">{item.user?.displayName || username}</span>
                        <span className="text-[10px] font-mono text-white/40">{lastMsg ? formatTime(lastMsg.createdAt) : ''}</span>
                      </div>
                      <p className="text-[11px] text-white/55 truncate">
                        {lastMsg ? lastMsg.text : item.user?.primaryRole || `@${username}`}
                      </p>
                    </div>
                    {item.unread > 0 && (
                      <span className="w-4 h-4 rounded-full bg-white text-[#111613] text-[9px] font-bold flex items-center justify-center shrink-0 font-mono">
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
        <div className="flex-1 overflow-y-auto flex flex-col p-4 space-y-3 bg-black/15">
          <div className="space-y-3 flex-1 overflow-y-auto pr-1 no-scrollbar">
            {!currentChat?.messages?.length ? (
              <div className="text-center py-8 text-xs text-white/45 font-mono">
                Start a conversation with @{selectedPartner}.
              </div>
            ) : (
              currentChat.messages.map((m) => {
                const isMe = m.sender === user?.username;
                return (
                  <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isMe ? 'bg-white text-[#111613] font-medium rounded-tr-none' : 'bg-white/[0.08] text-white/90 border border-white/15 rounded-tl-none'
                    }`}>
                      <p>{m.text}</p>
                      {m.stemRef && (
                        <div className={`mt-1.5 pt-1 border-t flex items-center space-x-1 text-[10px] font-mono ${isMe ? 'border-black/15 text-black/75' : 'border-white/15 text-[#e89a48]'}`}>
                          <Music className="w-3 h-3" />
                          <span className="truncate">{m.stemRef}</span>
                        </div>
                      )}
                    </div>
                    <span className="text-[9px] font-mono text-white/40 mt-1 px-1">{formatTime(m.createdAt)}</span>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSendMessage} className="pt-2 border-t border-white/10 flex items-center space-x-2">
            <input
              type="text"
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              placeholder={`Message @${selectedPartner}...`}
              className="flex-1 px-3.5 py-2 elixara-pill rounded-full text-xs text-white placeholder-white/40 outline-none focus:border-white/35"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || sending}
              className="p-2.5 rounded-full bg-white text-[#111613] hover:bg-white/90 disabled:opacity-40 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
