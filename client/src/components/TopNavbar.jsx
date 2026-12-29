import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { getSocket } from '../services/socket';
import { 
  Search, 
  Bell, 
  MessageSquare,
  ChevronDown, 
  Menu, 
  LogOut, 
  CheckCircle2,
  Share2
} from 'lucide-react';

export const TopNavbar = ({ 
  onToggleSidebar, 
  onSearch, 
  searchQuery, 
  activeNav = 'dashboard', 
  setActiveNav, 
  onToggleMessages,
  onViewProfile 
}) => {
  const { user, logout, switchDemoAccount } = useAuth();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    if (user) {
      loadNotifications();
      const socket = getSocket();
      const onNewNotif = (notif) => {
        setNotifications(prev => [notif, ...prev.slice(0, 49)]);
        setUnreadCount(c => c + 1);
        toast.info(notif.title || 'New studio notification');
      };
      socket.on('notification_new', onNewNotif);
      const interval = setInterval(loadNotifications, 25000);
      return () => {
        socket.off('notification_new', onNewNotif);
        clearInterval(interval);
      };
    }
  }, [user]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        const searchInput = document.getElementById('studio-search-input');
        if (searchInput) searchInput.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const loadNotifications = async () => {
    try {
      const data = await api.getNotifications();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    await api.markAllNotificationsRead();
    setUnreadCount(0);
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
  };

  const handleSwitchAccount = async (username) => {
    setSwitching(true);
    try {
      await switchDemoAccount(username);
      setShowUserMenu(false);
      toast.success(`Switched persona to @${username}`);
    } catch (err) {
      toast.error('Error switching account: ' + err.message);
    } finally {
      setSwitching(false);
    }
  };

  const personas = [
    { u: 'vikash', name: 'Vikash Sharma', role: 'Songwriter & Producer' },
    { u: 'neha', name: 'Neha Sharma', role: 'Vocalist & Producer' },
    { u: 'maya-vocals', name: 'Maya Patel', role: 'Lead Vocalist & Lyricist' },
    { u: 'sid-guitar', name: 'Siddharth Roy', role: 'Lead Guitarist' },
    { u: 'arjun-drums', name: 'Arjun Mehta', role: 'Drummer & Percussionist' },
    { u: 'rohan', name: 'Rohan Verma', role: 'Bass & Arrangement' },
  ];

  const navLabels = {
    dashboard: 'Dashboard',
    repositories: 'Repositories',
    collaborations: 'Collaborators',
    projects: 'Discover',
    liked: 'Favorites',
    'recently-played': 'Favorites',
    templates: 'Templates',
    shared: 'Shared with Me',
    analytics: 'Analytics',
    settings: 'Settings',
    help: 'Help',
    radio: 'Repositories'
  };

  return (
    <header className="sticky top-0 z-30 bg-[#0b0907]/55 backdrop-blur-2xl border-b border-white/[0.06] px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
      
      {/* Left: Mobile menu + clean breadcrumb + spacious liquid search */}
      <div className="flex items-center gap-4 flex-1 min-w-0">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-full liquid-pill text-white/80 hover:text-white flex-shrink-0 cursor-pointer"
          title="Toggle Navigation Menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* Subtle current-section pill instead of duplicate nav links */}
        <span className="hidden md:inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-white/45 whitespace-nowrap flex-shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[#e09132]" />
          <span className="text-white/80">{navLabels[activeNav] || 'Studio'}</span>
        </span>

        {/* Spacious Liquid-Glass Global Search Bar */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-white/40 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="studio-search-input"
            type="text"
            value={searchQuery}
            onChange={e => onSearch && onSearch(e.target.value)}
            placeholder="Search songs, genres, artists..."
            className="w-full pl-10 pr-14 py-2 liquid-pill rounded-full text-xs text-white placeholder-white/35 focus:outline-none focus:border-[#e09132]/60 focus:bg-white/[0.07] transition-all"
          />
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[9px] font-mono text-white/40 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
            ⌘K
          </kbd>
        </div>
      </div>

      {/* Right: Liquid Glass Action Controls & User Pill */}
      <div className="flex items-center space-x-2.5 flex-shrink-0">

        {/* Messages Button */}
        <button
          onClick={onToggleMessages}
          className="w-9 h-9 rounded-full liquid-pill flex items-center justify-center hover:border-[#e09132]/60 hover:text-[#e09132] text-white/75 transition-all cursor-pointer"
          title="Messages"
        >
          <MessageSquare className="w-4 h-4" />
        </button>

        {/* Notifications Icon with Badge */}
        <div className="relative">
          <button
            onClick={() => setShowNotifs(!showNotifs)}
            className="w-9 h-9 rounded-full liquid-pill flex items-center justify-center hover:border-[#e09132]/60 hover:text-[#e09132] text-white/75 transition-all relative cursor-pointer"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#e09132] border-2 border-[#0e0c0a]" />
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 mt-3 w-80 liquid-glass bg-[#130f0d]/85 rounded-3xl z-50 p-4 text-xs text-white">
              <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2 px-1">
                <span className="font-bold font-mono uppercase tracking-[0.16em] text-[10px] text-[#e09132]">
                  Activity [{unreadCount} unread]
                </span>
                {unreadCount > 0 && (
                  <button 
                    onClick={handleMarkAllRead}
                    className="text-[10px] font-mono text-white/60 underline hover:text-white cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-64 overflow-y-auto space-y-1.5">
                {notifications.length === 0 ? (
                  <div className="p-4 text-center text-white/40 text-xs font-mono">
                    No new notifications.
                  </div>
                ) : (
                  notifications.map(n => (
                    <div 
                      key={n._id}
                      className={`p-2.5 rounded-xl border text-[11px] ${
                        n.isRead ? 'bg-[#0e0c0a]/60 border-white/10' : 'bg-[#26160b] border-[#e09132]/35'
                      }`}
                    >
                      <div className="font-bold flex items-center justify-between text-white">
                        <span>{n.title}</span>
                        <span className="text-[9px] font-mono text-white/45">
                          {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-white/65 mt-0.5">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Pill */}
        <div className="relative">
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center space-x-2.5 p-1 pl-1.5 pr-3.5 rounded-full liquid-pill hover:border-[#e09132]/50 transition-all cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#7d4018] to-[#e09132] text-white font-display text-sm flex items-center justify-center">
              {user?.username?.[0]?.toUpperCase() || 'V'}
            </div>

            <div className="text-left hidden md:block">
              <div className="font-bold text-xs leading-none text-white">
                {user?.displayName || 'Vikash'}
              </div>
            </div>

            <ChevronDown className="w-3.5 h-3.5 text-white/50" />
          </button>

          {/* User Persona Switcher & Logout Dropdown */}
          {showUserMenu && (
            <div className="absolute right-0 mt-3 w-80 liquid-glass bg-[#130f0d]/90 rounded-3xl z-50 p-3.5 text-xs space-y-2.5 text-white">
              
              {/* Public Portfolio Header Action */}
              <div className="p-3 bg-gradient-to-br from-[#26160b] to-[#14110e] rounded-xl border border-[#e09132]/30 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-white text-xs leading-none">
                      {user?.displayName || 'Vikash'}
                    </p>
                    <p className="text-[10px] font-mono text-[#e09132] mt-1">
                      @{user?.username} · {user?.primaryRole || 'Musician'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2 pt-1">
                  <button
                    onClick={() => {
                      setShowUserMenu(false);
                      if (onViewProfile) onViewProfile(user?.username);
                    }}
                    className="flex-1 bg-[#f3ede3] text-[#0e0c0a] hover:bg-[#e09132] hover:text-white py-1.5 px-3 rounded-full font-bold text-[10px] font-mono uppercase tracking-[0.1em] text-center transition-colors cursor-pointer"
                  >
                    View Portfolio
                  </button>
                  <button
                    onClick={() => {
                      const url = `${window.location.origin}/u/${user?.username}`;
                      navigator.clipboard.writeText(url);
                      toast.success('Public portfolio link copied!');
                    }}
                    className="p-1.5 rounded-full bg-white/10 border border-white/15 text-white hover:border-[#e09132] transition-colors cursor-pointer"
                    title="Copy Shareable Link"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="px-3 py-1.5 border-b border-white/10">
                <p className="font-bold font-mono uppercase tracking-[0.18em] text-[10px] text-[#e09132]">
                  Switch Persona
                </p>
                <p className="text-white/45 text-[10px] mt-0.5">
                  Test multi-track permissions &amp; takes:
                </p>
              </div>

              <div className="space-y-1 max-h-56 overflow-y-auto">
                {personas.map(p => (
                  <button
                    key={p.u}
                    onClick={() => handleSwitchAccount(p.u)}
                    disabled={switching}
                    className={`w-full text-left px-3 py-2 rounded-xl border flex items-center justify-between transition-colors cursor-pointer ${
                      user?.username === p.u 
                        ? 'bg-[#e09132]/15 border-[#e09132]/50 text-white font-bold' 
                        : 'bg-transparent border-transparent hover:bg-white/5 text-white/80'
                    }`}
                  >
                    <div>
                      <div className="font-bold font-mono text-[11px]">@{p.u}</div>
                      <div className="text-[10px] text-white/45">{p.role}</div>
                    </div>
                    {user?.username === p.u && <CheckCircle2 className="w-4 h-4 text-[#e09132]" />}
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-white/10 flex justify-between px-2">
                <button
                  onClick={() => {
                    setShowUserMenu(false);
                    if (onViewProfile) onViewProfile(user?.username);
                  }}
                  className="text-[10px] font-mono text-[#e09132] hover:underline cursor-pointer"
                >
                  My Portfolio →
                </button>
                <button
                  onClick={logout}
                  className="text-rose-400 hover:text-rose-300 font-bold flex items-center space-x-1 cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          )}
        </div>

      </div>

    </header>
  );
};
