import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Eye, EyeOff, ArrowLeft, AlertCircle } from 'lucide-react';
import { EditorialCursor } from './EditorialCursor';

const FriendJamEmblem = ({ className = 'w-6 h-4' }) => (
  <svg viewBox="0 0 36 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M2 12C5 4 9 4 12 12C15 20 19 20 22 12C25 4 29 4 34 12"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <circle cx="18" cy="12" r="2.2" fill="currentColor" />
  </svg>
);

export const AuthPage = ({ initialMode = 'register', onBackToHome, onNavigate }) => {
  const { login, register, switchDemoAccount } = useAuth();
  const [authMode, setAuthMode] = useState(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setAuthMode(initialMode);
    setError('');
  }, [initialMode]);

  const [formData, setFormData] = useState({
    login: '',
    username: '',
    email: '',
    displayName: '',
    password: ''
  });

  const toggleAuthMode = (mode) => {
    setAuthMode(mode);
    setError('');
    if (onNavigate) onNavigate(mode === 'register' ? '/signup' : '/login');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (authMode === 'login') {
        if (!formData.login || !formData.password) {
          throw new Error('Please enter both username/email and password.');
        }
        await login(formData.login, formData.password);
      } else {
        if (!formData.email || !formData.password || !formData.username || !formData.displayName) {
          throw new Error('Please fill in all required fields.');
        }
        await register({
          username: formData.username,
          email: formData.email,
          password: formData.password,
          displayName: formData.displayName,
          primaryRole: 'Songwriter / Producer'
        });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (username) => {
    setError('');
    setDemoLoading(username);
    try {
      await switchDemoAccount(username);
    } catch (err) {
      setError('Demo login failed: ' + err.message);
    } finally {
      setDemoLoading('');
    }
  };

  const demoMusicians = ['vikash', 'neha', 'maya-vocals', 'sid-guitar', 'arjun-drums'];

  return (
    <div className="min-h-screen w-full bg-[#0e0c0a] text-[#f5f2ed] flex flex-col lg:flex-row font-sans selection:bg-[#e09132] selection:text-white">
      <EditorialCursor />

      {/* Left Cinematic Crimson Brand Panel */}
      <div className="relative w-full lg:w-1/2 flex flex-col justify-between p-8 sm:p-14 lg:p-20 overflow-hidden bg-[#120905]">
        <img
          src="/images/hero_studio.jpg"
          alt="FriendJam Studio"
          className="absolute inset-0 w-full h-full object-cover opacity-35 animate-ken-burns"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0e0c0a] via-[#3b1f0e]/65 to-[#0e0c0a]/85" />
        <div className="absolute -right-24 bottom-12 w-80 h-80 crimson-liquid-blob opacity-55 animate-float-slow pointer-events-none" />
        <div className="absolute inset-0 editorial-grain opacity-50 pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between">
          {onBackToHome && (
            <button
              onClick={onBackToHome}
              className="inline-flex items-center space-x-2 text-xs font-mono uppercase tracking-[0.2em] text-white/75 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#e09132]" />
              <span>Back</span>
            </button>
          )}
        </div>

        <div className="relative z-10 my-12 lg:my-auto max-w-md space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-white">
              <span className="font-display text-5xl sm:text-6xl tracking-[0.06em] uppercase leading-none">FRIEND</span>
              <FriendJamEmblem className="w-9 h-6 text-[#e09132]" />
              <span className="font-display text-5xl sm:text-6xl tracking-[0.06em] uppercase leading-none">JAM</span>
            </div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-white/70">
              Version control for songs, stems &amp; lyrics
            </p>
          </div>

          <blockquote className="pt-5 border-t border-white/20 font-editorial italic text-2xl sm:text-3xl leading-snug text-[#f3ede3]">
            &ldquo;Music has a way of finding you, even in the darkest of places.&rdquo;
          </blockquote>
        </div>

        <div className="relative z-10 text-[11px] font-mono uppercase tracking-[0.2em] text-white/45">
          © 2026 | FriendJam Studio
        </div>
      </div>

      {/* Right Dark Auth Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 lg:p-20 bg-[#0e0c0a] relative">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(224, 145, 50,0.1),transparent_45%)] pointer-events-none" />

        <div className="relative z-10 w-full max-w-sm space-y-6">
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#e09132]">
              {authMode === 'register' ? 'Join The Collective' : 'Welcome Back'}
            </p>
            <h2 className="font-display uppercase text-4xl sm:text-5xl tracking-wide text-white leading-none">
              {authMode === 'register' ? 'Create Account' : 'Log In'}
            </h2>
            <p className="text-xs text-white/60 pt-1">
              {authMode === 'register' ? 'Start collaborating on songs and stems.' : 'Enter your darkroom studio workspace.'}
            </p>
          </div>

          {error && (
            <div className="p-3 bg-[#26160b] border border-[#e09132]/40 rounded-xl text-[#f6d29f] text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#e09132]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
            {authMode === 'register' && (
              <>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  placeholder="Email"
                  className="w-full px-4 py-3 bg-[#181411] border border-white/15 focus:border-[#e09132] rounded-xl text-white placeholder-white/40 outline-none transition-colors"
                />
                <input
                  type="text"
                  required
                  value={formData.displayName}
                  onChange={e => {
                    const val = e.target.value;
                    setFormData(prev => ({
                      ...prev,
                      displayName: val,
                      username: prev.username || val.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '')
                    }));
                  }}
                  placeholder="Full name"
                  className="w-full px-4 py-3 bg-[#181411] border border-white/15 focus:border-[#e09132] rounded-xl text-white placeholder-white/40 outline-none transition-colors"
                />
                <input
                  type="text"
                  required
                  value={formData.username}
                  onChange={e => setFormData({ ...formData, username: e.target.value })}
                  placeholder="Username"
                  className="w-full px-4 py-3 bg-[#181411] border border-white/15 focus:border-[#e09132] rounded-xl text-white placeholder-white/40 outline-none transition-colors"
                />
              </>
            )}

            {authMode === 'login' && (
              <input
                type="text"
                required
                value={formData.login}
                onChange={e => setFormData({ ...formData, login: e.target.value })}
                placeholder="Email or username"
                className="w-full px-4 py-3 bg-[#181411] border border-white/15 focus:border-[#e09132] rounded-xl text-white placeholder-white/40 outline-none transition-colors"
              />
            )}

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={formData.password}
                onChange={e => setFormData({ ...formData, password: e.target.value })}
                placeholder="Password"
                className="w-full pl-4 pr-11 py-3 bg-[#181411] border border-white/15 focus:border-[#e09132] rounded-xl text-white placeholder-white/40 outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-white/45 hover:text-white cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              data-cursor="ENTER"
              className="w-full py-3 rounded-xl bg-[#f3ede3] hover:bg-[#e09132] text-[#0f0c0a] hover:text-white font-mono uppercase tracking-[0.18em] font-bold text-xs transition-colors cursor-pointer"
            >
              {loading ? 'Please wait...' : authMode === 'register' ? 'Sign Up' : 'Log In'}
            </button>
          </form>

          <p className="text-center text-xs text-white/55">
            {authMode === 'register' ? 'Already have an account? ' : "Don't have an account? "}
            <button
              type="button"
              onClick={() => toggleAuthMode(authMode === 'register' ? 'login' : 'register')}
              className="text-white hover:text-[#e09132] underline font-bold cursor-pointer"
            >
              {authMode === 'register' ? 'Log in' : 'Sign up'}
            </button>
          </p>

          <div className="pt-5 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.16em] text-white/45">
              <span>Quick Demo Access</span>
              <span>Password123!</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {demoMusicians.map(u => (
                <button
                  key={u}
                  type="button"
                  onClick={() => handleDemoLogin(u)}
                  disabled={demoLoading === u}
                  className="px-2.5 py-1 rounded-lg bg-[#1c1713] hover:bg-[#e09132] hover:border-[#e09132] border border-white/15 text-[11px] font-mono text-white/80 hover:text-white transition-colors cursor-pointer"
                >
                  @{u}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
