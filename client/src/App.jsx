import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { PlayerProvider } from './context/PlayerContext';
import { AuthPage } from './components/AuthPage';
import { LandingPage } from './components/LandingPage';
import { Sidebar } from './components/Sidebar';
import { TopNavbar } from './components/TopNavbar';
import { StudioDashboard } from './components/StudioDashboard';
import { StudioMessageBox } from './components/StudioMessageBox';
import { RepositoryView } from './components/RepositoryView';
import { 
  SongsRepositoryView,
  CollaborationsView,
  ArtistsDirectoryView,
  LikedSongsView,
  TemplatesView,
  SharedWithMeView,
  StudioAnalyticsView,
  StudioSettingsView,
  StudioHelpView
} from './components/StudioViews';
import { MusicianProfileView } from './components/MusicianProfileView';
import { api } from './services/api';
import { Disc3 } from 'lucide-react';

const MainApp = () => {
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const [allRepos, setAllRepos] = useState([]);
  const [selectedRepo, setSelectedRepo] = useState(null);
  const [viewingMusician, setViewingMusician] = useState(null);
  const [activeNav, setActiveNav] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Public vs Auth URL routing
  const [currentRoute, setCurrentRoute] = useState(() => {
    return window.location.pathname || '/';
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeNav, selectedRepo?._id, viewingMusician]);

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname || '/';
      setCurrentRoute(path);
      if (path.startsWith('/u/') || path.startsWith('/user/')) {
        const u = path.replace(/^\/(u|user)\//, '').split('/')[0];
        setViewingMusician(u);
        setSelectedRepo(null);
      } else {
        setViewingMusician(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (currentRoute.startsWith('/u/') || currentRoute.startsWith('/user/')) {
      const u = currentRoute.replace(/^\/(u|user)\//, '').split('/')[0];
      setViewingMusician(u);
      setSelectedRepo(null);
    }
  }, [currentRoute]);

  const navigate = (path) => {
    window.history.pushState({}, '', path);
    setCurrentRoute(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (path.startsWith('/u/') || path.startsWith('/user/')) {
      const u = path.replace(/^\/(u|user)\//, '').split('/')[0];
      setViewingMusician(u);
      setSelectedRepo(null);
    } else if (path === '/') {
      setViewingMusician(null);
    }
  };
  
  // Messaging state
  const [isMessagesOpen, setIsMessagesOpen] = useState(false);
  const [activeCollaboratorChat, setActiveCollaboratorChat] = useState(null);
  
  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteTargetRepoId, setInviteTargetRepoId] = useState('');
  const [inviteQuery, setInviteQuery] = useState('');
  const [inviteRole, setInviteRole] = useState('contributor');
  const [inviteInstrument, setInviteInstrument] = useState('Musician');
  const [invitingGlobal, setInvitingGlobal] = useState(false);
  const [selectedTemplateTracks, setSelectedTemplateTracks] = useState([]);
  const [newRepoData, setNewRepoData] = useState({
    name: '',
    description: '',
    genre: 'Indie Rock',
    bpm: 120,
    keySignature: 'C Major',
    timeSignature: '4/4',
    visibility: 'public',
    collaborationStatus: 'open',
    lookingFor: ''
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const openNewRepoModal = (template = null) => {
    if (template) {
      setNewRepoData({
        name: '',
        description: template.desc || '',
        genre: template.genre || 'Indie Rock',
        bpm: template.bpm || 120,
        keySignature: template.keySignature || 'C Major',
        timeSignature: '4/4',
        visibility: 'public'
      });
      setSelectedTemplateTracks(template.tracks || []);
    } else {
      setSelectedTemplateTracks([]);
    }
    setCreateError('');
    setShowCreateModal(true);
  };

  const handleGlobalInvite = async (e) => {
    e.preventDefault();
    const repoId = inviteTargetRepoId || allRepos[0]?._id;
    if (!repoId || !inviteQuery.trim()) return;
    setInvitingGlobal(true);
    try {
      await api.inviteMember(repoId, {
        usernameOrEmail: inviteQuery.trim(),
        role: inviteRole,
        instrumentRole: inviteInstrument.trim() || 'Musician'
      });
      toast.success(`Invited ${inviteQuery.trim()} successfully!`);
      setInviteQuery('');
      setShowInviteModal(false);
      await loadRepositories();
    } catch (err) {
      toast.error('Invite failed: ' + err.message);
    } finally {
      setInvitingGlobal(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadRepositories();
      if (currentRoute === '/login' || currentRoute === '/signup' || currentRoute === '/register') {
        window.history.replaceState({}, '', '/');
        setCurrentRoute('/');
      }
    }
  }, [user]);

  const loadRepositories = async () => {
    try {
      const data = await api.getRepos();
      setAllRepos(data.repositories || []);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0e0c0a] flex items-center justify-center text-white font-mono">
        <div className="flex flex-col items-center space-y-3">
          <Disc3 className="w-8 h-8 text-[#e09132] animate-spin" />
          <span className="text-[11px] uppercase tracking-[0.24em] text-white/60">Connecting to FriendJam Studio...</span>
        </div>
      </div>
    );
  }

  // If not logged in: Separate Public Landing Page at root (/), or AuthPage for /login and /signup
  if (!user) {
    if (currentRoute === '/signup' || currentRoute === '/register') {
      return (
        <AuthPage 
          initialMode="register" 
          onBackToHome={() => navigate('/')} 
          onNavigate={navigate} 
        />
      );
    }
    if (currentRoute === '/login') {
      return (
        <AuthPage 
          initialMode="login" 
          onBackToHome={() => navigate('/')} 
          onNavigate={navigate} 
        />
      );
    }
    // Public Musician Portfolio Route (Accessible without logging in!)
    if (currentRoute.startsWith('/u/') || currentRoute.startsWith('/user/')) {
      const publicUsername = currentRoute.replace(/^\/(u|user)\//, '').split('/')[0];
      return (
        <MusicianProfileView 
          targetUsername={publicUsername}
          isPublicGuest={true}
          onNavigate={navigate}
          onBack={() => navigate('/')}
          onOpenRepo={() => navigate('/signup')}
        />
      );
    }
    // Default initial public landing page route
    return <LandingPage onNavigate={navigate} />;
  }

  // Optional preview of public landing page for authenticated user
  if (currentRoute === '/landing' || currentRoute === '/home') {
    return (
      <div className="relative">
        <div className="bg-[#14110e] text-white text-xs py-2 px-6 flex items-center justify-between sticky top-0 z-50 border-b border-white/10">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">Public Landing Preview · <span className="text-[#e09132]">@{user.username}</span></span>
          <button 
            onClick={() => navigate('/')}
            className="bg-[#e09132] hover:bg-[#f0a648] text-[#0e0c0a] font-mono uppercase tracking-[0.1em] font-bold px-4 py-1 rounded-full text-[11px] transition-colors cursor-pointer"
          >
            Back to Studio
          </button>
        </div>
        <LandingPage onNavigate={navigate} />
      </div>
    );
  }

  const handleCreateRepo = async (e) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);

    try {
      const payload = selectedTemplateTracks.length > 0
        ? { ...newRepoData, templateTracks: selectedTemplateTracks }
        : newRepoData;
      const res = await api.createRepo(payload);
      setShowCreateModal(false);
      setSelectedTemplateTracks([]);
      setNewRepoData({
        name: '',
        description: '',
        genre: 'Indie Rock',
        bpm: 120,
        keySignature: 'C Major',
        timeSignature: '4/4',
        visibility: 'public'
      });
      toast.success(`Created repository "${res.repository.name}"!`);
      await loadRepositories();
      setSelectedRepo(res.repository);
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen w-full editorial-shell-bg flex flex-col font-sans antialiased selection:bg-[#e09132] selection:text-white text-[#f5f2ed] relative overflow-x-clip">
      
      {/* Flowing Liquid Ambient Orbs behind frosted glass surfaces */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
        <div className="absolute -top-32 right-[4%] w-[520px] h-[520px] liquid-orb-a" />
        <div className="absolute bottom-[-140px] left-[18%] w-[560px] h-[560px] liquid-orb-b" />
        <div className="absolute top-[38%] left-[48%] w-[440px] h-[440px] liquid-orb-c" />
        <div className="absolute inset-0 editorial-grain opacity-30" />
      </div>
      
      <div className="relative z-10 flex-1 flex min-w-0 w-full">
        
        {/* 1. Left Sidebar in Dark Editorial Obsidian */}
        <Sidebar 
          activeNav={activeNav}
          setActiveNav={(nav) => {
            setActiveNav(nav);
            setSelectedRepo(null);
            setViewingMusician(null);
          }}
          onOpenRepo={(r) => setSelectedRepo(r)}
          onOpenLanding={() => navigate('/landing')}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          allRepos={allRepos}
        />

        {/* 2. Main Content Area */}
        <div className="flex-1 lg:pl-64 flex flex-col min-w-0 min-h-screen">
          
          {/* Top Navbar flush at top */}
          <TopNavbar 
            onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
            searchQuery={searchQuery}
            onSearch={(q) => setSearchQuery(q)}
            activeNav={activeNav}
            setActiveNav={(nav) => {
              setActiveNav(nav);
              setSelectedRepo(null);
              setViewingMusician(null);
            }}
            onToggleMessages={() => setIsMessagesOpen(!isMessagesOpen)}
            onViewProfile={(u) => navigate('/u/' + u)}
          />

          {/* Content view */}
          <main className="flex-1 overflow-x-hidden">
            {viewingMusician ? (
              <MusicianProfileView 
                targetUsername={viewingMusician}
                onBack={() => {
                  setViewingMusician(null);
                  navigate('/');
                }}
                onOpenRepo={(r) => {
                  setViewingMusician(null);
                  setSelectedRepo(r);
                }}
                onOpenMessage={(username) => {
                  setActiveCollaboratorChat(username);
                  setIsMessagesOpen(true);
                }}
                onInviteModal={() => setShowInviteModal(true)}
                onEditProfile={() => {
                  setViewingMusician(null);
                  setActiveNav('settings');
                  navigate('/');
                }}
                onNavigate={navigate}
              />
            ) : selectedRepo ? (
              <RepositoryView 
                repo={selectedRepo}
                onBackToDashboard={() => {
                  setSelectedRepo(null);
                  loadRepositories();
                }}
                onOpenRepo={(r) => {
                  loadRepositories();
                  setSelectedRepo(r);
                }}
                onRepoDeleted={() => {
                  setSelectedRepo(null);
                  loadRepositories();
                }}
                onViewProfile={(u) => navigate('/u/' + u)}
              />
            ) : activeNav === 'repositories' || activeNav === 'radio' ? (
              <SongsRepositoryView 
                allRepos={allRepos}
                onOpenRepo={(r) => setSelectedRepo(r)}
                onOpenNewRepoModal={() => openNewRepoModal(null)}
                onRefreshRepos={loadRepositories}
              />
            ) : activeNav === 'collaborations' ? (
              <CollaborationsView 
                allRepos={allRepos}
                onOpenRepo={(r) => setSelectedRepo(r)}
                onInviteModal={() => setShowInviteModal(true)}
                onViewProfile={(u) => navigate('/u/' + u)}
              />
            ) : activeNav === 'projects' ? (
              <ArtistsDirectoryView 
                allRepos={allRepos}
                onOpenRepo={(r) => setSelectedRepo(r)}
                onViewProfile={(u) => navigate('/u/' + u)}
                onRefreshRepos={loadRepositories}
              />
            ) : activeNav === 'recently-played' || activeNav === 'liked' ? (
              <LikedSongsView 
                allRepos={allRepos}
                onOpenRepo={(r) => setSelectedRepo(r)}
              />
            ) : activeNav === 'templates' ? (
              <TemplatesView 
                onOpenNewRepoModal={(tpl) => openNewRepoModal(tpl)}
              />
            ) : activeNav === 'shared' ? (
              <SharedWithMeView 
                allRepos={allRepos}
                onOpenRepo={(r) => setSelectedRepo(r)}
              />
            ) : activeNav === 'analytics' ? (
              <StudioAnalyticsView />
            ) : activeNav === 'settings' ? (
              <StudioSettingsView />
            ) : activeNav === 'help' ? (
              <StudioHelpView />
            ) : (
              <StudioDashboard 
                allRepos={allRepos}
                onOpenRepo={(repo) => setSelectedRepo(repo)}
                onOpenNewRepoModal={() => setShowCreateModal(true)}
                onInviteModal={() => setShowInviteModal(true)}
                searchQuery={searchQuery}
                onSearch={(q) => setSearchQuery(q)}
                onRefreshRepos={loadRepositories}
                onOpenMessage={(username) => {
                  setActiveCollaboratorChat(username);
                  setIsMessagesOpen(true);
                }}
                onViewProfile={(u) => navigate('/u/' + u)}
              />
            )}
          </main>

        </div>

      </div>

      {/* New Repository Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-lg flex items-center justify-center p-4">
          <div className="liquid-glass bg-[#130f0d]/88 max-w-lg w-full p-6 sm:p-8 rounded-3xl space-y-5 text-xs text-white animate-editorial-reveal">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div>
                <p className="editorial-eyebrow mb-1">Studio Workbench</p>
                <h3 className="font-display uppercase text-3xl tracking-wide text-white leading-none">
                  New Song Repository
                </h3>
              </div>
              <button 
                onClick={() => setShowCreateModal(false)}
                className="text-white/50 hover:text-white font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {createError && (
              <div className="p-3 bg-[#26160b] border border-[#e09132]/40 text-[#f6d29f] rounded-xl font-medium">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateRepo} className="space-y-3.5">
              <div>
                <label className="block font-mono uppercase tracking-[0.16em] text-[10px] text-white/60 mb-1.5">Song Title *</label>
                <input
                  type="text"
                  required
                  value={newRepoData.name}
                  onChange={e => setNewRepoData({ ...newRepoData, name: e.target.value })}
                  placeholder="e.g. Midnight Horizon"
                  className="studio-input w-full text-xs"
                />
              </div>

              <div>
                <label className="block font-mono uppercase tracking-[0.16em] text-[10px] text-white/60 mb-1.5">Description</label>
                <textarea
                  rows={2}
                  value={newRepoData.description}
                  onChange={e => setNewRepoData({ ...newRepoData, description: e.target.value })}
                  placeholder="Acoustic chords, warm bass and vocal harmonies..."
                  className="studio-input w-full text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono uppercase tracking-[0.16em] text-[10px] text-white/60 mb-1.5">Genre</label>
                  <input
                    type="text"
                    value={newRepoData.genre}
                    onChange={e => setNewRepoData({ ...newRepoData, genre: e.target.value })}
                    className="studio-input w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono uppercase tracking-[0.16em] text-[10px] text-white/60 mb-1.5">Key Signature</label>
                  <input
                    type="text"
                    value={newRepoData.keySignature}
                    onChange={e => setNewRepoData({ ...newRepoData, keySignature: e.target.value })}
                    className="studio-input w-full text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono uppercase tracking-[0.16em] text-[10px] text-white/60 mb-1.5">Tempo (BPM)</label>
                  <input
                    type="number"
                    min={40}
                    max={260}
                    value={newRepoData.bpm}
                    onChange={e => setNewRepoData({ ...newRepoData, bpm: Number(e.target.value) })}
                    className="studio-input w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono uppercase tracking-[0.16em] text-[10px] text-white/60 mb-1.5">Time Signature</label>
                  <input
                    type="text"
                    value={newRepoData.timeSignature}
                    onChange={e => setNewRepoData({ ...newRepoData, timeSignature: e.target.value })}
                    className="studio-input w-full text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono uppercase tracking-[0.16em] text-[10px] text-white/60 mb-1.5">Visibility</label>
                  <select
                    value={newRepoData.visibility}
                    onChange={e => setNewRepoData({ ...newRepoData, visibility: e.target.value })}
                    className="studio-input w-full text-xs"
                  >
                    <option value="public">Public (Discoverable &amp; in portfolio)</option>
                    <option value="private">Private (Band &amp; invite-only)</option>
                    <option value="unlisted">Unlisted (Link access only)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono uppercase tracking-[0.16em] text-[10px] text-white/60 mb-1.5">Looking For (Optional)</label>
                  <input
                    type="text"
                    value={newRepoData.lookingFor || ''}
                    onChange={e => setNewRepoData({ ...newRepoData, lookingFor: e.target.value })}
                    placeholder="Vocals, Drums, Mixing"
                    className="studio-input w-full text-xs"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={creating}
                  className="studio-btn-amber w-full py-3 font-bold text-xs cursor-pointer"
                >
                  {creating ? 'INITIALIZING MAIN BRANCH...' : 'INITIALIZE SONG REPOSITORY'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Global Quick Invite Modal (REAL Backend API) */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-lg flex items-center justify-center p-4">
          <div className="liquid-glass bg-[#130f0d]/88 max-w-md w-full p-6 sm:p-8 rounded-3xl space-y-5 text-xs text-white animate-editorial-reveal">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div>
                <p className="editorial-eyebrow mb-1">Collaborator Access</p>
                <h3 className="font-display uppercase text-3xl tracking-wide text-white leading-none">
                  Invite to Song
                </h3>
              </div>
              <button onClick={() => setShowInviteModal(false)} className="text-white/50 hover:text-white font-bold p-1 cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleGlobalInvite} className="space-y-3.5">
              <div>
                <label className="block font-mono uppercase tracking-[0.16em] text-[10px] text-white/60 mb-1.5">Select Song Repository *</label>
                <select
                  value={inviteTargetRepoId || allRepos[0]?._id || ''}
                  onChange={e => setInviteTargetRepoId(e.target.value)}
                  className="studio-input w-full text-xs"
                >
                  {allRepos.filter(r => ['owner', 'maintainer'].includes(r.myRole)).map(r => (
                    <option key={r._id} value={r._id}>{r.name} ({r.visibility})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-mono uppercase tracking-[0.16em] text-[10px] text-white/60 mb-1.5">Username or Email *</label>
                <input
                  type="text"
                  required
                  value={inviteQuery}
                  onChange={e => setInviteQuery(e.target.value)}
                  placeholder="neha, arjun-drums, or musician@studio.io"
                  className="studio-input w-full text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono uppercase tracking-[0.16em] text-[10px] text-white/60 mb-1.5">Role</label>
                  <select value={inviteRole} onChange={e => setInviteRole(e.target.value)} className="studio-input w-full text-xs">
                    <option value="contributor">Contributor (Editor)</option>
                    <option value="maintainer">Maintainer</option>
                    <option value="reviewer">Reviewer</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono uppercase tracking-[0.16em] text-[10px] text-white/60 mb-1.5">Instrument</label>
                  <input type="text" value={inviteInstrument} onChange={e => setInviteInstrument(e.target.value)} className="studio-input w-full text-xs" />
                </div>
              </div>
              <button type="submit" disabled={invitingGlobal || !allRepos.length} className="studio-btn-amber w-full py-3 font-bold text-xs cursor-pointer">
                {invitingGlobal ? 'INVITING...' : 'SEND COLLABORATION INVITE'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Floating Interactive Studio Message Box */}
      <StudioMessageBox 
        isOpen={isMessagesOpen}
        onOpen={() => setIsMessagesOpen(true)}
        onClose={() => setIsMessagesOpen(false)}
        activeCollaborator={activeCollaboratorChat}
        onSelectCollaborator={(u) => setActiveCollaboratorChat(u)}
      />

    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <PlayerProvider>
            <MainApp />
          </PlayerProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
