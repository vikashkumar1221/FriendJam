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
      <div className="min-h-screen bg-[#0d0e11] flex items-center justify-center text-white font-mono">
        <div className="flex flex-col items-center space-y-3">
          <Disc3 className="w-8 h-8 text-[#20c9b0] animate-spin" />
          <span className="text-xs tracking-wider text-neutral-400">CONNECTING TO FRIENDJAM STUDIO...</span>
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
        <div className="bg-neutral-900 text-white text-xs py-2 px-6 flex items-center justify-between sticky top-0 z-50 border-b border-neutral-800">
          <span className="font-mono text-neutral-300">Public Landing Page Preview (Logged in as @{user.username})</span>
          <button 
            onClick={() => navigate('/')}
            className="bg-[#20c9b0] hover:bg-[#1bb59e] text-black font-bold px-3 py-1 rounded-full text-xs transition-colors cursor-pointer"
          >
            Back to Studio Workspace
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
    <div className="min-h-screen w-full bg-[#fbf7f2] dark:bg-[#14100e] flex flex-col font-sans antialiased selection:bg-[#5c4034] selection:text-[#f3e9dc] text-[#5c4034] dark:text-[#f3e9dc] transition-colors">
      
      <div className="flex-1 flex min-w-0 w-full">
        
        {/* 1. Left Sidebar in Espresso Brown */}
        <Sidebar 
          activeNav={activeNav}
          setActiveNav={(nav) => {
            setActiveNav(nav);
            setSelectedRepo(null);
          }}
          onOpenRepo={(r) => setSelectedRepo(r)}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          allRepos={allRepos}
        />

        {/* 2. Main Content Area */}
        <div className="flex-1 lg:pl-64 flex flex-col min-w-0 min-h-screen bg-[#fbf7f2] dark:bg-[#14100e] transition-colors">
          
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
        <div className="fixed inset-0 z-50 bg-[#5c4034]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#fbf7f2] max-w-lg w-full p-6 sm:p-8 rounded-3xl shadow-2xl border border-[#dfd3c3] space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#dfd3c3] pb-3">
              <span className="font-bold uppercase tracking-wider text-[#5c4034] font-mono">
                [STUDIO WORKBENCH] CREATE NEW SONG REPOSITORY
              </span>
              <button 
                onClick={() => setShowCreateModal(false)}
                className="text-[#5c4034] hover:text-[#4a3329] font-bold p-1"
              >
                ✕
              </button>
            </div>

            {createError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl font-medium">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateRepo} className="space-y-3.5">
              <div>
                <label className="block font-bold text-xs text-[#5c4034] mb-1">SONG TITLE *</label>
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
                <label className="block font-bold text-xs text-[#5c4034] mb-1">DESCRIPTION</label>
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
                  <label className="block font-bold text-xs text-[#5c4034] mb-1">GENRE</label>
                  <input
                    type="text"
                    value={newRepoData.genre}
                    onChange={e => setNewRepoData({ ...newRepoData, genre: e.target.value })}
                    className="studio-input w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-xs text-[#5c4034] mb-1">KEY SIGNATURE</label>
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
                  <label className="block font-bold text-xs text-[#5c4034] mb-1">TEMPO (BPM)</label>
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
                  <label className="block font-bold text-xs text-[#5c4034] mb-1">TIME SIGNATURE</label>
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
                  <label className="block font-bold text-xs text-[#5c4034] mb-1">VISIBILITY</label>
                  <select
                    value={newRepoData.visibility}
                    onChange={e => setNewRepoData({ ...newRepoData, visibility: e.target.value })}
                    className="studio-input w-full text-xs"
                  >
                    <option value="public">Public (Discoverable & in portfolio)</option>
                    <option value="private">Private (Band & invite-only)</option>
                    <option value="unlisted">Unlisted (Link access only)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-xs text-[#5c4034] mb-1">LOOKING FOR (OPTIONAL)</label>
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
                  className="studio-btn-amber w-full py-3 font-bold text-sm shadow-md"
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
        <div className="fixed inset-0 z-50 bg-[#5c4034]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#fbf7f2] dark:bg-[#1e1714] max-w-md w-full p-6 sm:p-8 rounded-3xl shadow-2xl border border-[#dfd3c3] dark:border-[#3c2d25] space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#dfd3c3] dark:border-[#3c2d25] pb-3">
              <span className="font-bold uppercase tracking-wider text-[#5c4034] dark:text-[#f3e9dc] font-mono">
                [COLLABORATOR ACCESS] INVITE TO SONG
              </span>
              <button onClick={() => setShowInviteModal(false)} className="text-[#5c4034] dark:text-[#f3e9dc] font-bold p-1">✕</button>
            </div>

            <form onSubmit={handleGlobalInvite} className="space-y-3">
              <div>
                <label className="block font-bold mb-1">SELECT SONG REPOSITORY *</label>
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
                <label className="block font-bold mb-1">USERNAME OR EMAIL *</label>
                <input
                  type="text"
                  required
                  value={inviteQuery}
                  onChange={e => setInviteQuery(e.target.value)}
                  placeholder="neha, arjun-drums, or musician@studio.io"
                  className="studio-input w-full text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">ROLE</label>
                  <select value={inviteRole} onChange={e => setInviteRole(e.target.value)} className="studio-input w-full text-xs">
                    <option value="contributor">Contributor (Editor)</option>
                    <option value="maintainer">Maintainer</option>
                    <option value="reviewer">Reviewer</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">INSTRUMENT</label>
                  <input type="text" value={inviteInstrument} onChange={e => setInviteInstrument(e.target.value)} className="studio-input w-full text-xs" />
                </div>
              </div>
              <button type="submit" disabled={invitingGlobal || !allRepos.length} className="studio-btn-amber w-full py-3 font-bold text-sm shadow-md">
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
