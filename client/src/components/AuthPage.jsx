import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Eye, 
  EyeOff, 
  ArrowRight, 
  ArrowLeft,
  AlertCircle,
  Lock,
  Mail,
  User,
  AtSign
} from 'lucide-react';

export const AuthPage = ({ initialMode = 'register', onBackToHome, onNavigate }) => {
  const { login, register, switchDemoAccount } = useAuth();
  const [authMode, setAuthMode] = useState(initialMode); // 'register' or 'login'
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
    password: '',
    agreeTerms: true,
  });

  const toggleAuthMode = (mode) => {
    setAuthMode(mode);
    setError('');
    if (onNavigate) {
      onNavigate(mode === 'register' ? '/signup' : '/login');
    }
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
        if (!formData.agreeTerms) {
          throw new Error('Please accept the Terms of Service to continue.');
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
      setError(err.message || 'Authentication failed. Please check your credentials.');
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

  const demoMusicians = [
    { username: 'vikash', name: 'Vikash', role: 'Songwriter & Producer' },
    { username: 'neha', name: 'Neha', role: 'Vocalist & Producer' },
    { username: 'maya-vocals', name: 'Maya', role: 'Lead Vocalist' },
    { username: 'sid-guitar', name: 'Sid', role: 'Guitarist' },
    { username: 'arjun-drums', name: 'Arjun', role: 'Drummer' },
  ];

  return (
    <div className="min-h-screen w-full bg-[#f3e9dc] text-[#5c4034] flex flex-col lg:flex-row font-sans selection:bg-[#5c4034] selection:text-[#f3e9dc]">
      
      {/* ========================================================================= */}
      {/* LEFT HALF: Hero Visual in Espresso Brown with Warm Typography             */}
      {/* ========================================================================= */}
      <div className="relative w-full lg:w-1/2 min-h-[420px] lg:min-h-screen flex flex-col justify-between p-8 sm:p-14 lg:p-20 overflow-hidden bg-[#5c4034] text-[#f3e9dc]">
        
        {/* Background atmospheric studio image with warm tones */}
        <div 
          className="absolute inset-0 z-0 bg-cover bg-center opacity-25 mix-blend-luminosity scale-105"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=1600&auto=format&fit=crop')`
          }}
        />
        <div className="absolute inset-0 z-0 bg-gradient-to-t from-[#5c4034] via-[#5c4034]/70 to-[#5c4034]/90" />

        {/* Top: Return to Home Link */}
        <div className="relative z-10 flex items-center justify-between">
          {onBackToHome && (
            <button
              onClick={onBackToHome}
              className="inline-flex items-center space-x-2 text-xs font-mono tracking-wider text-[#f3e9dc] hover:text-white transition-colors cursor-pointer group px-4 py-2 rounded-xl bg-[#4a3329] border border-[#f3e9dc]/20 shadow-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
              <span>RETURN TO HOME</span>
            </button>
          )}
        </div>

        {/* Center: Typography matching screenshot */}
        <div className="relative z-10 max-w-lg my-auto space-y-3.5 py-8">
          <p className="text-xs sm:text-sm font-mono font-bold tracking-widest text-[#a67c52] uppercase">
            SIMPLE. MODERN. TIMELESS.
          </p>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-[#f3e9dc] leading-[1.06]">
            Build something <br />
            beautiful.
          </h1>

          <p className="text-base sm:text-lg text-[#f3e9dc]/85 font-normal leading-relaxed pt-1">
            A warm, minimal design with a premium feel. Collaborate on multitrack stems, branch takes, and find collaborators.
          </p>
        </div>

        {/* Bottom subtle note */}
        <div className="relative z-10 text-[11px] font-mono text-[#f3e9dc]/60">
          FriendJam. • Simple. Modern. Timeless.
        </div>

      </div>

      {/* ========================================================================= */}
      {/* RIGHT HALF: Warm Cream Auth Form                                          */}
      {/* ========================================================================= */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 lg:p-20 bg-[#f3e9dc]">
        
        <div className="w-full max-w-md space-y-6">
          
          {/* Header */}
          <div className="space-y-1 text-center lg:text-left">
            <h2 className="text-3xl font-extrabold tracking-tight text-[#5c4034] font-sans">
              {authMode === 'register' ? 'Create your account' : 'Welcome back'}
            </h2>
            <p className="text-sm text-[#6e5a4a]">
              {authMode === 'register' ? 'Join the FriendJam musician community' : 'Log in to your FriendJam studio'}
            </p>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-800 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4 text-sm">
            
            {/* If Register: Email */}
            {authMode === 'register' && (
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#816a5d]">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  placeholder="Email"
                  className="w-full pl-10 pr-4 py-3 bg-white border border-[#dfd3c3] focus:border-[#5c4034] focus:ring-1 focus:ring-[#5c4034] rounded-xl text-[#5c4034] placeholder-[#816a5d]/70 outline-none transition-all text-sm shadow-sm"
                />
              </div>
            )}

            {/* If Register: Full Name */}
            {authMode === 'register' && (
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#816a5d]">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={formData.displayName}
                  onChange={e => {
                    const val = e.target.value;
                    setFormData(prev => ({
                      ...prev,
                      displayName: val,
                      username: prev.username ? prev.username : val.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '')
                    }));
                  }}
                  placeholder="Full name"
                  className="w-full pl-10 pr-4 py-3 bg-white border border-[#dfd3c3] focus:border-[#5c4034] focus:ring-1 focus:ring-[#5c4034] rounded-xl text-[#5c4034] placeholder-[#816a5d]/70 outline-none transition-all text-sm shadow-sm"
                />
              </div>
            )}

            {/* If Register: Username */}
            {authMode === 'register' && (
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#816a5d]">
                  <AtSign className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={formData.username}
                  onChange={e => setFormData({ ...formData, username: e.target.value })}
                  placeholder="Username"
                  className="w-full pl-10 pr-4 py-3 bg-white border border-[#dfd3c3] focus:border-[#5c4034] focus:ring-1 focus:ring-[#5c4034] rounded-xl text-[#5c4034] placeholder-[#816a5d]/70 outline-none transition-all text-sm shadow-sm"
                />
              </div>
            )}

            {/* If Login: Username or Email */}
            {authMode === 'login' && (
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#816a5d]">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={formData.login}
                  onChange={e => setFormData({ ...formData, login: e.target.value })}
                  placeholder="Email or username"
                  className="w-full pl-10 pr-4 py-3 bg-white border border-[#dfd3c3] focus:border-[#5c4034] focus:ring-1 focus:ring-[#5c4034] rounded-xl text-[#5c4034] placeholder-[#816a5d]/70 outline-none transition-all text-sm shadow-sm"
                />
              </div>
            )}

            {/* Password Field */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#816a5d]">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={formData.password}
                onChange={e => setFormData({ ...formData, password: e.target.value })}
                placeholder="Password"
                className="w-full pl-10 pr-11 py-3 bg-white border border-[#dfd3c3] focus:border-[#5c4034] focus:ring-1 focus:ring-[#5c4034] rounded-xl text-[#5c4034] placeholder-[#816a5d]/70 outline-none transition-all text-sm shadow-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#816a5d] hover:text-[#5c4034] transition-colors cursor-pointer"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* Checkbox */}
            {authMode === 'register' && (
              <div className="pt-1">
                <label className="flex items-center space-x-2.5 cursor-pointer text-xs text-[#6e5a4a] select-none">
                  <input
                    type="checkbox"
                    checked={formData.agreeTerms}
                    onChange={e => setFormData({ ...formData, agreeTerms: e.target.checked })}
                    className="w-4 h-4 rounded bg-white border-[#dfd3c3] accent-[#5c4034] cursor-pointer"
                  />
                  <span>
                    I agree to the <a href="#" className="underline text-[#5c4034] font-bold">Terms of Service</a> and <a href="#" className="underline text-[#5c4034] font-bold">Privacy Policy</a>.
                  </span>
                </label>
              </div>
            )}

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-xl bg-[#5c4034] hover:bg-[#4a3329] active:scale-[0.99] text-[#f3e9dc] font-bold text-sm transition-all shadow-md flex items-center justify-center space-x-2 cursor-pointer"
              >
                <span>{loading ? 'Please wait...' : 'Continue'}</span>
                {!loading && <ArrowRight className="w-4 h-4 stroke-[2.5]" />}
              </button>
            </div>

          </form>

          {/* Switch between Sign Up and Log In */}
          <div className="text-center text-xs text-[#6e5a4a] pt-1">
            {authMode === 'register' ? (
              <p>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => toggleAuthMode('login')}
                  className="text-[#5c4034] underline font-bold hover:text-[#4a3329] transition-colors cursor-pointer"
                >
                  Log in
                </button>
              </p>
            ) : (
              <p>
                Don't have an account yet?{' '}
                <button
                  type="button"
                  onClick={() => toggleAuthMode('register')}
                  className="text-[#5c4034] underline font-bold hover:text-[#4a3329] transition-colors cursor-pointer"
                >
                  Sign up
                </button>
              </p>
            )}
          </div>

          {/* Quick Demo Musician Login Section */}
          <div className="pt-4 border-t border-[#dfd3c3] space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase text-[#816a5d]">
              <span>Quick 1-Click Demo Logins</span>
              <span>Password123!</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {demoMusicians.map(p => (
                <button
                  key={p.username}
                  type="button"
                  onClick={() => handleDemoLogin(p.username)}
                  disabled={demoLoading === p.username}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#5c4034] hover:text-[#f3e9dc] border border-[#dfd3c3] text-[11px] font-mono text-[#5c4034] transition-colors flex items-center space-x-1 cursor-pointer group shadow-sm"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5c4034] group-hover:bg-[#f3e9dc]" />
                  <span>@{p.username}</span>
                  {demoLoading === p.username && <span className="animate-spin text-[9px]">●</span>}
                </button>
              ))}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
