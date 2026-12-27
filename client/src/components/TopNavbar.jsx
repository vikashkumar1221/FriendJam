import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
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
  Share2,
  Sun,
  Moon
} from 'lucide-react';

export const TopNavbar = ({ 
  onOpenNewRepoModal, 
  onToggleSidebar, 
  onSearch, 
  searchQuery, 
  activeNav = 'dashboard', 
  setActiveNav, 
  onToggleMessages,
  onViewProfile 
}) => {
  const { user, logout, switchDemoAccount } = useAuth();
  const { isDark, toggleTheme } = useTheme();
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

  return (
    <header className="sticky top-0 z-30 bg-[#fbf7f2]/95 dark:bg-[#1b1512]/95 backdrop-blur-md border-b border-[#dfd3c3] dark:border-[#3c2d25] px-4 sm:px-6 h-16 flex items-center justify-between gap-4 transition-colors">
      
      {/* Left: Mobile hamburger + Navigation links */}
      <div className="flex items-center space-x-3 flex-1 max-w-2xl min-w-0">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-xl border border-[#dfd3c3] bg-white text-[#5c4034] shadow-sm flex-shrink-0"
          title="Toggle Navigation Menu"
        >
          <Menu className="w-4 h-4 text-[#5c4034]" />
        </button>

        {/* Top Navigation Links */}
        <nav className="hidden md:flex items-center space-x-1.5 text-xs flex-shrink-0">
          <button
            onClick={() => setActiveNav && setActiveNav('dashboard')}
            className={`px-3.5 py-1.5 rounded-xl font-medium transition-colors ${
              activeNav === 'dashboard'
                ? 'bg-[#5c4034] text-[#f3e9dc] font-bold shadow-sm'
                : 'text-[#6e5a4a] hover:text-[#5c4034] hover:bg-[#ebdccb]/60'
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setActiveNav && setActiveNav('repositories')}
            className={`px-3.5 py-1.5 rounded-xl font-medium transition-colors ${
              activeNav === 'repositories'
                ? 'bg-[#5c4034] text-[#f3e9dc] font-bold shadow-sm'
                : 'text-[#6e5a4a] hover:text-[#5c4034] hover:bg-[#ebdccb]/60'
            }`}
          >
            Repositories
          </button>
          <button
            onClick={() => setActiveNav && setActiveNav('collaborations')}
            className={`px-3.5 py-1.5 rounded-xl font-medium transition-colors ${
              activeNav === 'collaborations'
                ? 'bg-[#5c4034] text-[#f3e9dc] font-bold shadow-sm'
                : 'text-[#6e5a4a] hover:text-[#5c4034] hover:bg-[#ebdccb]/60'
            }`}
          >
            Collaborations
          </button>
          <button
            onClick={() => setActiveNav && setActiveNav('projects')}
            className={`px-3.5 py-1.5 rounded-xl font-medium transition-colors ${
              activeNav === 'projects'
                ? 'bg-[#5c4034] text-[#f3e9dc] font-bold shadow-sm'
                : 'text-[#6e5a4a] hover:text-[#5c4034] hover:bg-[#ebdccb]/60'
            }`}
          >
            Discover
          </button>
        </nav>

        {/* Global Search Bar */}
        <div className="relative w-full max-w-md ml-1">
          <Search className="w-3.5 h-3.5 text-[#816a5d] absolute left-3.5 top-2.5" />
          <input
            id="studio-search-input"
            type="text"
            value={searchQuery}
            onChange={e => onSearch && onSearch(e.target.value)}
            placeholder="Search songs or genres..."
            className="w-full pl-9 pr-4 py-2 bg-[#f3e9dc] dark:bg-[#261d19] rounded-xl text-xs text-[#5c4034] dark:text-[#f3e9dc] placeholder-[#816a5d] focus:outline-none focus:bg-white dark:focus:bg-[#16110f] border border-transparent focus:border-[#dfd3c3] dark:focus:border-[#5c4034] transition-all"
          />
        </div>
      </div>

      {/* Right: Theme Toggle, Messages, Notifications & User Profile */}
      <div className="flex items-center space-x-2.5 flex-shrink-0">

        {/* Dark / Light Mode Toggle */}
        <button
          onClick={toggleTheme}
          className="w-9 h-9 rounded-xl border border-[#dfd3c3] dark:border-[#3c2d25] bg-white dark:bg-[#261d19] flex items-center justify-center hover:bg-[#f3e9dc] dark:hover:bg-[#332721] transition-colors shadow-sm"
          title={isDark ? 'Switch to Warm Cream Light Theme' : 'Switch to Dark Studio Theme'}
          aria-label="Toggle theme"
        >
          {isDark ? <Sun className="w-4 h-4 text-[#f5be57]" /> : <Moon className="w-4 h-4 text-[#5c4034]" />}
        </button>

        {/* Messages Button */}
        <button
          onClick={onToggleMessages}
          className="w-9 h-9 rounded-xl border border-[#dfd3c3] dark:border-[#3c2d25] bg-white dark:bg-[#261d19] flex items-center justify-center hover:bg-[#f3e9dc] dark:hover:bg-[#332721] transition-colors shadow-sm"
          title="Messages"
        >
          <MessageSquare className="w-4 h-4 text-[#5c4034] dark:text-[#f3e9dc]" />
        </button>

        {/* Notifications Icon with Badge */}
        <div className="relative">
          <button
            onClick={() => setShowNotifs(!showNotifs)}
            className="w-9 h-9 rounded-xl border border-[#dfd3c3] bg-white flex items-center justify-center hover:bg-[#f3e9dc] transition-colors relative shadow-sm"
            title="Notifications"
          >
            <Bell className="w-4 h-4 text-[#5c4034]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#a67c52] border-2 border-white" />
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-[#dfd3c3] z-50 p-3 text-xs">
              <div className="flex items-center justify-between border-b border-[#dfd3c3] pb-2 mb-2 px-1">
                <span className="font-bold uppercase tracking-wider text-[11px] text-[#5c4034]">
                  Activity Feed [{unreadCount} unread]
                </span>
                {unreadCount > 0 && (
                  <button 
                    onClick={handleMarkAllRead}
                    className="text-[10px] text-[#5c4034] underline hover:text-[#4a3329]"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-64 overflow-y-auto space-y-1.5">
                {notifications.length === 0 ? (
                  <div className="p-3 text-center text-neutral-500 text-xs">
                    No new notifications.
                  </div>
                ) : (
                  notifications.map(n => (
                    <div 
                      key={n._id}
                      className={`p-2.5 rounded-xl border text-[11px] ${
                        n.isRead ? 'bg-[#fbfaf8] border-[#ebe6de]' : 'bg-[#fff7ed] border-[#fed7aa]'
                      }`}
                    >
                      <div className="font-bold flex items-center justify-between text-[#1c1e21]">
                        <span>{n.title}</span>
                        <span className="text-[9px] text-[#8c9099]">
                          {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-neutral-600 mt-0.5">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Pill matching Dribbble circle avatar */}
        <div className="relative">
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center space-x-2 p-1 pl-1.5 pr-2.5 rounded-full border border-[#e4dfd6] bg-white hover:bg-[#f5f2ec] transition-all shadow-sm"
          >
            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#a84c26] to-[#e5a83b] text-white font-bold text-xs flex items-center justify-center shadow-sm">
              {user?.username?.[0]?.toUpperCase() || 'V'}
            </div>

            <div className="text-left hidden md:block">
              <div className="font-bold text-xs leading-none text-[#1c1e21]">
                {user?.displayName || 'Vikash'}
              </div>
            </div>

            <ChevronDown className="w-3.5 h-3.5 text-[#8c9099]" />
          </button>

          {/* User Persona Switcher & Logout Dropdown */}
          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-[#dfd3c3] z-50 p-3 text-xs space-y-2">
              
              {/* Public Portfolio Header Action */}
              <div className="p-3 bg-[#f3e9dc] rounded-xl border border-[#dfd3c3] space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-[#5c4034] text-xs leading-none">
                      {user?.displayName || 'Vikash'}
                    </p>
                    <p className="text-[10px] font-mono text-[#a67c52] mt-0.5">
                      @{user?.username} • {user?.primaryRole || 'Musician'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2 pt-1">
                  <button
                    onClick={() => {
                      setShowUserMenu(false);
                      if (onViewProfile) onViewProfile(user?.username);
                    }}
                    className="flex-1 bg-[#5c4034] text-[#f3e9dc] hover:bg-[#4a3329] py-1.5 px-3 rounded-lg font-bold text-[11px] font-mono text-center transition-colors shadow-sm cursor-pointer"
                  >
                    View Public Portfolio
                  </button>
                  <button
                    onClick={() => {
                      const url = `${window.location.origin}/u/${user?.username}`;
                      navigator.clipboard.writeText(url);
                      toast.success('Public portfolio link copied to clipboard!');
                    }}
                    className="p-1.5 rounded-lg bg-white border border-[#dfd3c3] text-[#5c4034] hover:bg-neutral-100 transition-colors"
                    title="Copy Shareable Link"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="px-3 py-1.5 border-b border-[#dfd3c3] bg-[#fbf7f2] rounded-xl">
                <p className="font-bold uppercase tracking-wider text-[10px] text-[#816a5d]">
                  Switch Collaborator Persona
                </p>
                <p className="text-[#6e5a4a] text-[10px] mt-0.5">
                  Test multi-track permissions & takes:
                </p>
              </div>

              <div className="space-y-1 max-h-56 overflow-y-auto">
                {personas.map(p => (
                  <button
                    key={p.u}
                    onClick={() => handleSwitchAccount(p.u)}
                    disabled={switching}
                    className={`w-full text-left px-3 py-2 rounded-xl border flex items-center justify-between transition-colors ${
                      user?.username === p.u 
                        ? 'bg-[#f3e9dc] border-[#dfd3c3] text-[#5c4034] font-bold' 
                        : 'bg-white border-transparent hover:bg-[#fbf7f2] text-[#5c4034]'
                    }`}
                  >
                    <div>
                      <div className="font-bold">@{p.u}</div>
                      <div className="text-[10px] text-[#816a5d]">{p.role}</div>
                    </div>
                    {user?.username === p.u && <CheckCircle2 className="w-4 h-4 text-[#5c4034]" />}
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-[#dfd3c3] flex justify-between px-2">
                <button
                  onClick={() => {
                    setShowUserMenu(false);
                    if (onViewProfile) onViewProfile(user?.username);
                  }}
                  className="text-[10px] text-[#5c4034] font-bold underline hover:text-[#4a3329]"
                >
                  My Repositories Page
                </button>
                <button
                  onClick={logout}
                  className="text-red-700 hover:text-red-900 font-bold flex items-center space-x-1"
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
