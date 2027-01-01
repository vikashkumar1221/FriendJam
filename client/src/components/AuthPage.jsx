import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Eye, EyeOff, ArrowLeft, AlertCircle } from 'lucide-react';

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
  const [infoMsg, setInfoMsg] = useState('');
  const [resetToken, setResetToken] = useState('');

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
    setInfoMsg('');
    if (onNavigate && (mode === 'register' || mode === 'login')) {
      onNavigate(mode === 'register' ? '/signup' : '/login');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      if (authMode === 'forgot') {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: formData.email })
        }).then(r => r.json());
        if (res.error) throw new Error(res.error);
        setInfoMsg(res.message + (res.resetToken ? ` (Dev reset token: ${res.resetToken})` : ''));
        if (res.resetToken) setResetToken(res.resetToken);
        setAuthMode('reset');
        return;
      }
      if (authMode === 'reset') {
        const res = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: resetToken, newPassword: formData.password })
        }).then(r => r.json());
        if (res.error) throw new Error(res.error);
        setInfoMsg(res.message || 'Password reset! Please log in.');
        setAuthMode('login');
        return;
      }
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
    <div className="min-h-screen w-full bg-[#0b0f0d] text-[#f4f6f5] flex flex-col lg:flex-row font-sans selection:bg-[#e89a48] selection:text-[#0b0f0d] relative overflow-hidden">

      {/* Shared full-bleed nocturnal campsite background behind both panels */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-[1.01]"
          style={{
            backgroundImage: `url('/images/elixara-bg.jpg'), radial-gradient(circle at 52% 78%, rgba(232, 154, 72, 0.24) 0%, rgba(46, 68, 40, 0.42) 36%, rgba(11, 15, 13, 1) 76%)`
          }}
        />
        <div className="absolute inset-0 elixara-vignette" />
      </div>

      {/* Left Serene Atmospheric Brand Panel */}
      <div className="relative z-10 w-full lg:w-1/2 flex flex-col justify-between p-8 sm:p-14 lg:p-20">
        <div className="relative z-10 flex items-center justify-between">
          {onBackToHome && (
            <button
              onClick={onBackToHome}
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-full elixara-pill text-xs font-medium text-white/80 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          )}
        </div>

        <div className="relative z-10 my-12 lg:my-auto max-w-md space-y-6">
          <div className="space-y-3">
            <div className="font-editorial text-6xl sm:text-7xl tracking-tight text-white leading-none">
              friend<span className="italic text-white/80">jam</span>
            </div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-white/65">
              Version control for songs, stems &amp; lyrics
            </p>
          </div>

          <blockquote className="pt-5 border-t border-white/15 font-editorial italic text-2xl sm:text-3xl leading-snug text-[#f4f6f5]/90">
            &ldquo;Music has a way of finding you, even in the quietest of nights.&rdquo;
          </blockquote>
        </div>

        <div className="relative z-10 text-[11px] font-mono uppercase tracking-[0.2em] text-white/45">
          © 2026 | FriendJam Studio
        </div>
      </div>

      {/* Right Frosted Forest-Glass Auth Form */}
      <div className="relative z-10 w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 lg:p-20">
        <div className="elixara-glass-active rounded-[32px] p-7 sm:p-10 w-full max-w-md space-y-6">
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#e89a48]">
              {authMode === 'register' ? 'Join The Collective' : 'Welcome Back'}
            </p>
            <h2 className="elixara-headline text-3xl sm:text-4xl font-light text-white leading-tight">
              {authMode === 'register' ? 'Create Account' : authMode === 'forgot' ? 'Reset Password' : authMode === 'reset' ? 'New Password' : 'Log In'}
            </h2>
            <p className="text-xs text-[#b5beb9] pt-1">
              {authMode === 'register'
                ? 'Start collaborating on songs and stems.'
                : authMode === 'forgot'
                  ? 'Enter your email to receive a reset token.'
                  : authMode === 'reset'
                    ? 'Enter your reset token and choose a new password.'
                    : 'Enter your serene studio workspace.'}
            </p>
          </div>

          {infoMsg && (
            <div className="p-3 bg-[#101c15]/85 border border-emerald-400/35 rounded-2xl text-emerald-100 text-xs leading-relaxed break-all">
              {infoMsg}
            </div>
          )}

          {error && (
            <div className="p-3 bg-[#1f1810]/80 border border-[#e89a48]/40 rounded-2xl text-amber-100 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#e89a48]" />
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
                  className="studio-input w-full px-4 py-3 text-sm rounded-full"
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
                  className="studio-input w-full px-4 py-3 text-sm rounded-full"
                />
                <input
                  type="text"
                  required
                  value={formData.username}
                  onChange={e => setFormData({ ...formData, username: e.target.value })}
                  placeholder="Username"
                  className="studio-input w-full px-4 py-3 text-sm rounded-full"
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
                className="studio-input w-full px-4 py-3 text-sm rounded-full"
              />
            )}

            {authMode === 'forgot' && (
              <input
                type="email"
                required
                value={formData.email}
                onChange={e => setFormData({ ...formData, email: e.target.value })}
                placeholder="Registered email"
                className="studio-input w-full px-4 py-3 text-sm rounded-full"
              />
            )}

            {authMode === 'reset' && (
              <input
                type="text"
                required
                value={resetToken}
                onChange={e => setResetToken(e.target.value)}
                placeholder="Reset token"
                className="studio-input w-full px-4 py-3 text-sm rounded-full font-mono"
              />
            )}

            {authMode !== 'forgot' && (
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={formData.password}
                onChange={e => setFormData({ ...formData, password: e.target.value })}
                placeholder={authMode === 'reset' ? 'New password (min 6 chars)' : 'Password'}
                className="studio-input w-full pl-4 pr-11 py-3 text-sm rounded-full"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-white/45 hover:text-white cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            )}

            {authMode === 'login' && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={() => toggleAuthMode('forgot')}
                  className="text-[11px] text-white/55 hover:text-[#e89a48] cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              data-cursor="ENTER"
              className="studio-btn-primary w-full py-3 text-xs cursor-pointer"
            >
              {loading ? 'Please wait...' : authMode === 'register' ? 'Sign Up' : authMode === 'forgot' ? 'Send Reset Token' : authMode === 'reset' ? 'Update Password' : 'Log In'}
            </button>
          </form>

          <p className="text-center text-xs text-white/60">
            {authMode === 'register' ? 'Already have an account? ' : "Don't have an account? "}
            <button
              type="button"
              onClick={() => toggleAuthMode(authMode === 'register' ? 'login' : 'register')}
              className="text-white hover:text-[#e89a48] underline font-medium cursor-pointer"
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
                  className="px-3 py-1 rounded-full elixara-pill hover:bg-white hover:text-[#111613] text-[11px] font-mono text-white/80 transition-all cursor-pointer"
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
