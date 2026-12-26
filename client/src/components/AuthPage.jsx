import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Eye, EyeOff, ArrowLeft, AlertCircle } from 'lucide-react';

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
    <div className="min-h-screen w-full bg-[#f3e9dc] text-[#5c4034] flex flex-col lg:flex-row font-sans">
      {/* Left Brand Panel with subtle local studio image */}
      <div className="relative w-full lg:w-1/2 flex flex-col justify-between p-8 sm:p-14 lg:p-20 overflow-hidden bg-[#5c4034] text-[#f3e9dc]">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25"
          style={{ backgroundImage: `url('/images/hero_studio.jpg')` }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#5c4034] via-[#5c4034]/75 to-[#5c4034]/85" />

        <div className="relative z-10">
          {onBackToHome && (
            <button
              onClick={onBackToHome}
              className="inline-flex items-center space-x-2 text-xs font-medium text-[#f3e9dc]/85 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          )}
        </div>

        <div className="relative z-10 my-12 lg:my-auto max-w-md space-y-3">
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#f3e9dc] leading-tight">
            FriendJam.
          </h1>
          <p className="text-base text-[#f3e9dc]/80 leading-relaxed">
            Version control for songs, stems, and lyrics.
          </p>
        </div>

        <div className="relative z-10 text-xs text-[#f3e9dc]/60">© 2026 FriendJam</div>
      </div>

      {/* Right Auth Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 lg:p-20 bg-[#f3e9dc]">
        <div className="w-full max-w-sm space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#5c4034]">
              {authMode === 'register' ? 'Create account' : 'Log in'}
            </h2>
            <p className="text-sm text-[#6e5a4a]">
              {authMode === 'register' ? 'Start collaborating on songs.' : 'Access your studio workspace.'}
            </p>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-800 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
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
                  className="w-full px-4 py-3 bg-white border border-[#dfd3c3] focus:border-[#5c4034] rounded-xl text-[#5c4034] placeholder-[#816a5d]/70 outline-none"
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
                  className="w-full px-4 py-3 bg-white border border-[#dfd3c3] focus:border-[#5c4034] rounded-xl text-[#5c4034] placeholder-[#816a5d]/70 outline-none"
                />
                <input
                  type="text"
                  required
                  value={formData.username}
                  onChange={e => setFormData({ ...formData, username: e.target.value })}
                  placeholder="Username"
                  className="w-full px-4 py-3 bg-white border border-[#dfd3c3] focus:border-[#5c4034] rounded-xl text-[#5c4034] placeholder-[#816a5d]/70 outline-none"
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
                className="w-full px-4 py-3 bg-white border border-[#dfd3c3] focus:border-[#5c4034] rounded-xl text-[#5c4034] placeholder-[#816a5d]/70 outline-none"
              />
            )}

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={formData.password}
                onChange={e => setFormData({ ...formData, password: e.target.value })}
                placeholder="Password"
                className="w-full pl-4 pr-11 py-3 bg-white border border-[#dfd3c3] focus:border-[#5c4034] rounded-xl text-[#5c4034] placeholder-[#816a5d]/70 outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#816a5d] hover:text-[#5c4034] cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#5c4034] hover:bg-[#4a3329] text-[#f3e9dc] font-bold text-sm transition-colors cursor-pointer"
            >
              {loading ? 'Please wait...' : authMode === 'register' ? 'Sign up' : 'Log in'}
            </button>
          </form>

          <p className="text-center text-xs text-[#6e5a4a]">
            {authMode === 'register' ? 'Already have an account? ' : "Don't have an account? "}
            <button
              type="button"
              onClick={() => toggleAuthMode(authMode === 'register' ? 'login' : 'register')}
              className="text-[#5c4034] underline font-bold cursor-pointer"
            >
              {authMode === 'register' ? 'Log in' : 'Sign up'}
            </button>
          </p>

          <div className="pt-4 border-t border-[#dfd3c3] space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#816a5d]">
              <span>Demo accounts</span>
              <span>Password123!</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {demoMusicians.map(u => (
                <button
                  key={u}
                  type="button"
                  onClick={() => handleDemoLogin(u)}
                  disabled={demoLoading === u}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#5c4034] hover:text-[#f3e9dc] border border-[#dfd3c3] text-[11px] font-mono text-[#5c4034] transition-colors cursor-pointer"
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
