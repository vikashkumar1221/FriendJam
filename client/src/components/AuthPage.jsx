import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchOAuthConfig, requestGoogleAccessToken, requestAppleIdToken } from '../services/oauth';
import {
  Eye,
  EyeOff,
  AlertCircle,
  Mail,
  User,
  AtSign,
  Lock,
  ArrowRight,
  Users,
  Layers,
  AudioLines,
  Loader2
} from 'lucide-react';

const SERIF_STYLE = { fontFamily: '"Cormorant Garamond", "Instrument Serif", Georgia, serif' };

const GoogleIcon = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

const AppleIcon = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
  </svg>
);

const GitHubIcon = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
  </svg>
);

const AuthInput = ({ icon: Icon, rightSlot, className = '', ...props }) => (
  <div className="relative group">
    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[#F0E6D5]/90 group-focus-within:text-[#FAF3E6] transition-colors">
      <Icon className="w-[17px] h-[17px]" strokeWidth={1.65} />
    </div>
    <input
      {...props}
      className={`w-full rounded-full border border-[#ECE1CE]/35 bg-[#121613]/30 pl-11 ${rightSlot ? 'pr-11' : 'pr-4'} py-3 text-[13.5px] text-[#F7F0E2] placeholder:text-[#DED5C6]/80 outline-none backdrop-blur-sm transition-all duration-200 hover:border-[#ECE1CE]/50 focus:border-[#F3E9D8]/80 focus:bg-[#121613]/45 focus:ring-2 focus:ring-[#E8DEC9]/18 ${className}`}
    />
    {rightSlot && (
      <div className="absolute inset-y-0 right-0 flex items-center pr-3.5">
        {rightSlot}
      </div>
    )}
  </div>
);

export const AuthPage = ({ initialMode = 'register', onBackToHome, onNavigate }) => {
  const { login, register, loginWithGoogle, loginWithApple, switchDemoAccount } = useAuth();
  const [authMode, setAuthMode] = useState(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState('');
  const [oauthConfig, setOauthConfig] = useState(null);
  const [demoLoading, setDemoLoading] = useState('');
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [resetToken, setResetToken] = useState('');

  useEffect(() => {
    let active = true;
    fetchOAuthConfig()
      .then(cfg => {
        if (active) setOauthConfig(cfg);
      })
      .catch(() => {
        // Leave null; button handler will surface a clear error
      });

    const hash = window.location.hash || '';
    const errMatch = hash.match(/oauth_error=([^&]+)/);
    if (errMatch) {
      setError(decodeURIComponent(errMatch[1]));
      window.history.replaceState({}, '', window.location.pathname + window.location.search);
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setAuthMode(initialMode);
    setError('');
    setInfoMsg('');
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

  const handleGoHome = () => {
    if (onBackToHome) onBackToHome();
    else if (onNavigate) onNavigate('/');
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

  const handleSocialClick = async (provider) => {
    setError('');
    setInfoMsg('');
    if (oauthLoading) return;

    try {
      const cfg = oauthConfig || await fetchOAuthConfig().then(c => {
        setOauthConfig(c);
        return c;
      });

      if (provider === 'Google') {
        const googleClientId = cfg?.google?.clientId || (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
        if (!googleClientId) {
          setInfoMsg('Google Sign-In requires a real GOOGLE_CLIENT_ID from Google Cloud Console in .env (Authorized JS origin: http://localhost:5173), then restart the server.');
          return;
        }
        setOauthLoading('Google');
        const accessToken = await requestGoogleAccessToken(googleClientId);
        await loginWithGoogle({ accessToken });
        return;
      }

      if (provider === 'Apple') {
        if (!cfg?.apple?.enabled || !cfg?.apple?.clientId) {
          setInfoMsg('Apple Sign-In setup baaki hai: .env mein APPLE_CLIENT_ID (Services ID) add karke server restart karein.');
          return;
        }
        setOauthLoading('Apple');
        const { idToken, user } = await requestAppleIdToken(cfg.apple.clientId, cfg.apple.redirectUri);
        await loginWithApple({ idToken, user });
        return;
      }

      if (provider === 'GitHub') {
        if (!cfg?.github?.enabled) {
          setInfoMsg('GitHub Sign-In setup baaki hai: .env mein GITHUB_CLIENT_ID aur GITHUB_CLIENT_SECRET add karke server restart karein.');
          return;
        }
        setOauthLoading('GitHub');
        window.location.href = '/api/auth/github/start';
      }
    } catch (err) {
      setError(err.message || `${provider} authentication failed.`);
    } finally {
      if (provider !== 'GitHub') {
        setOauthLoading('');
      }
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
  const navLinks = [
    { label: 'Home', action: handleGoHome },
    { label: 'Collaborate', action: handleGoHome },
    { label: 'Explore', action: handleGoHome },
    { label: 'About', action: handleGoHome }
  ];

  const isRegister = authMode === 'register';
  const isLogin = authMode === 'login';

  return (
    <div className="min-h-screen w-full bg-[#121614] text-[#F2E9D9] font-sans relative overflow-x-hidden flex flex-col selection:bg-[#E8DEC9] selection:text-[#181B18]">
      {/* Full-bleed twilight lakeside campfire background */}
      <div className="fixed inset-0 pointer-events-none z-0" aria-hidden="true">
        <div
          className="absolute inset-0 bg-cover bg-no-repeat"
          style={{
            backgroundImage: `url('/images/elixara-bg.jpg')`,
            backgroundPosition: '56% bottom',
            filter: 'brightness(1.22) contrast(0.98) saturate(0.96)'
          }}
        />
        {/* Subtle atmospheric grading matching the warm-dark dusk mood */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(20, 26, 24, 0.34) 0%, rgba(20, 26, 24, 0.14) 40%, rgba(16, 20, 18, 0.08) 76%, rgba(10, 12, 10, 0.28) 100%), radial-gradient(circle at 20% 48%, rgba(16, 22, 20, 0.28) 0%, transparent 55%)'
          }}
        />
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-20 w-full">
        <div className="max-w-[1280px] mx-auto px-6 sm:px-10 lg:px-12 h-20 flex items-center justify-between">
          <button
            type="button"
            onClick={handleGoHome}
            className="text-[30px] sm:text-[34px] leading-none tracking-[-0.02em] text-[#F3EBDC] hover:text-white transition-colors cursor-pointer select-none"
            style={SERIF_STYLE}
          >
            <span className="font-medium">friend</span>
            <span className="italic font-normal">jam</span>
          </button>

          <nav className="hidden md:flex items-center gap-9 lg:gap-11" aria-label="Primary navigation">
            {navLinks.map(link => (
              <button
                key={link.label}
                type="button"
                onClick={link.action}
                className="text-[13.5px] font-normal tracking-[0.01em] text-[#EAE1D2]/85 hover:text-[#F8F1E4] transition-colors cursor-pointer"
              >
                {link.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => toggleAuthMode(isRegister ? 'login' : 'register')}
            className="rounded-full border border-[#EDE3D2]/60 px-6 py-2 text-[13px] font-medium text-[#F5ECDC] hover:bg-[#F5ECDC]/12 hover:border-[#F5ECDC] transition-all backdrop-blur-sm cursor-pointer"
          >
            {isRegister ? 'Log In' : 'Sign Up'}
          </button>
        </div>
      </header>

      {/* Main Split Content */}
      <main className="relative z-10 flex-1 flex items-center">
        <div className="w-full max-w-[1280px] mx-auto px-6 sm:px-10 lg:px-12 py-8 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left Hero Section */}
          <section className="lg:col-span-6 space-y-6 lg:space-y-7 max-w-[490px] lg:pl-6">
            <div className="flex items-center gap-5">
              <span className="text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.26em] text-[#E2D9C9]/85 whitespace-nowrap">
                Music Collaboration Platform
              </span>
              <span className="h-[1px] w-16 sm:w-24 bg-[#E2D9C9]/40" aria-hidden="true" />
            </div>

            <h1
              className="italic font-normal text-[#F2E8D6] text-[52px] sm:text-[68px] lg:text-[78px] leading-[0.96] tracking-[-0.01em] drop-shadow-[0_4px_24px_rgba(0,0,0,0.35)]"
              style={SERIF_STYLE}
            >
              Create Music
              <br />
              Together
            </h1>

            <p className="text-[15px] sm:text-[16px] leading-[1.6] text-[#DFD7C9]/88 font-light max-w-[390px] drop-shadow-[0_2px_12px_rgba(0,0,0,0.35)]">
              Collaborate on songs, manage stems, write lyrics, and build your sound with fellow creators.
            </p>

            <div className="pt-3 flex items-center gap-7 sm:gap-11">
              <div className="flex flex-col items-center gap-2.5 text-center">
                <Users className="w-6 h-6 text-[#EFE5D4]" strokeWidth={1.5} />
                <span className="text-[12.5px] sm:text-[13px] font-normal text-[#EAE1D2]/90 tracking-[0.01em]">
                  Collaborate
                </span>
              </div>
              <div className="flex flex-col items-center gap-2.5 text-center">
                <Layers className="w-6 h-6 text-[#EFE5D4]" strokeWidth={1.5} />
                <span className="text-[12.5px] sm:text-[13px] font-normal text-[#EAE1D2]/90 tracking-[0.01em]">
                  Version Control
                </span>
              </div>
              <div className="flex flex-col items-center gap-2.5 text-center">
                <AudioLines className="w-6 h-6 text-[#EFE5D4]" strokeWidth={1.5} />
                <span className="text-[12.5px] sm:text-[13px] font-normal text-[#EAE1D2]/90 tracking-[0.01em]">
                  Stems &amp; Lyrics
                </span>
              </div>
            </div>
          </section>

          {/* Right Glassmorphic Signup / Auth Card */}
          <section className="lg:col-span-6 flex justify-center lg:justify-end lg:pr-6 lg:-mt-8">
            <div
              className="w-full max-w-[432px] rounded-[34px] px-7 py-8 sm:px-10 sm:py-9 relative overflow-hidden"
              style={{
                background:
                  'linear-gradient(160deg, rgba(48, 54, 48, 0.52) 0%, rgba(30, 34, 29, 0.56) 55%, rgba(48, 36, 26, 0.54) 100%)',
                backdropFilter: 'blur(18px) saturate(122%)',
                WebkitBackdropFilter: 'blur(18px) saturate(122%)',
                border: '1px solid rgba(238, 228, 210, 0.34)',
                boxShadow:
                  'inset 0 1px 0 rgba(255, 248, 236, 0.24), inset 0 -1px 0 rgba(232, 165, 92, 0.16), 0 32px 72px -20px rgba(0, 0, 0, 0.62)'
              }}
            >
              {/* Subtle warm campfire glow inside bottom edge of glass card */}
              <div
                className="pointer-events-none absolute -bottom-16 -left-8 w-56 h-40 rounded-full opacity-25 blur-3xl"
                style={{ background: 'radial-gradient(circle, rgba(232,162,82,0.55) 0%, transparent 72%)' }}
                aria-hidden="true"
              />

              <div className="relative z-10 space-y-6">
                {/* Card Header */}
                <div className="text-center space-y-1.5">
                  <p className="text-[10.5px] font-medium uppercase tracking-[0.26em] text-[#D8BE92]">
                    {isRegister ? 'Join The Collective' : isLogin ? 'Welcome Back' : 'Account Recovery'}
                  </p>
                  <h2
                    className="text-[38px] sm:text-[42px] font-medium leading-[1.06] tracking-[0.005em] text-[#F3EBDC]"
                    style={SERIF_STYLE}
                  >
                    {isRegister
                      ? 'Create Account'
                      : authMode === 'forgot'
                        ? 'Reset Password'
                        : authMode === 'reset'
                          ? 'New Password'
                          : 'Log In'}
                  </h2>
                  <p className="text-[13px] font-light text-[#DDD5C7]/85 pt-0.5">
                    {isRegister
                      ? 'Start collaborating on songs and stems.'
                      : authMode === 'forgot'
                        ? 'Enter your email to receive a reset token.'
                        : authMode === 'reset'
                          ? 'Enter your reset token and choose a new password.'
                          : 'Return to your studio sessions and stems.'}
                  </p>
                </div>

                {infoMsg && (
                  <div className="px-4 py-2.5 bg-[#1b241d]/75 border border-[#D8BE92]/35 rounded-2xl text-[#EFE5D4] text-xs leading-relaxed break-words">
                    {infoMsg}
                  </div>
                )}

                {error && (
                  <div className="px-4 py-2.5 bg-[#2a1d14]/80 border border-[#e89a48]/45 rounded-2xl text-amber-100 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-[#e89a48]" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  {isRegister && (
                    <>
                      <AuthInput
                        icon={Mail}
                        type="email"
                        required
                        autoComplete="email"
                        value={formData.email}
                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                        placeholder="Email"
                      />
                      <AuthInput
                        icon={User}
                        type="text"
                        required
                        autoComplete="name"
                        value={formData.displayName}
                        onChange={e => {
                          const val = e.target.value;
                          setFormData(prev => ({
                            ...prev,
                            displayName: val,
                            username:
                              prev.username ||
                              val.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '')
                          }));
                        }}
                        placeholder="Full name"
                      />
                      <AuthInput
                        icon={AtSign}
                        type="text"
                        required
                        autoComplete="username"
                        value={formData.username}
                        onChange={e => setFormData({ ...formData, username: e.target.value })}
                        placeholder="Username"
                      />
                    </>
                  )}

                  {isLogin && (
                    <AuthInput
                      icon={Mail}
                      type="text"
                      required
                      autoComplete="username"
                      value={formData.login}
                      onChange={e => setFormData({ ...formData, login: e.target.value })}
                      placeholder="Email or username"
                    />
                  )}

                  {authMode === 'forgot' && (
                    <AuthInput
                      icon={Mail}
                      type="email"
                      required
                      autoComplete="email"
                      value={formData.email}
                      onChange={e => setFormData({ ...formData, email: e.target.value })}
                      placeholder="Registered email"
                    />
                  )}

                  {authMode === 'reset' && (
                    <AuthInput
                      icon={AtSign}
                      type="text"
                      required
                      value={resetToken}
                      onChange={e => setResetToken(e.target.value)}
                      placeholder="Reset token"
                      className="font-mono"
                    />
                  )}

                  {authMode !== 'forgot' && (
                    <AuthInput
                      icon={Lock}
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={isRegister ? 'new-password' : 'current-password'}
                      value={formData.password}
                      onChange={e => setFormData({ ...formData, password: e.target.value })}
                      placeholder={authMode === 'reset' ? 'New password (min 6 chars)' : 'Password'}
                      rightSlot={
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="text-[#EAE0CE]/65 hover:text-[#F4ECDC] transition-colors p-1 cursor-pointer"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <Eye className="w-[17px] h-[17px]" strokeWidth={1.6} /> : <EyeOff className="w-[17px] h-[17px]" strokeWidth={1.6} />}
                        </button>
                      }
                    />
                  )}

                  {isLogin && (
                    <div className="text-right -mt-1 pr-1">
                      <button
                        type="button"
                        onClick={() => toggleAuthMode('forgot')}
                        className="text-[11.5px] text-[#DDD5C7]/75 hover:text-[#E8C99B] transition-colors cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}

                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={loading}
                      data-cursor="ENTER"
                      className="w-full rounded-full bg-[#E8DEC9] hover:bg-[#F1E8D5] active:scale-[0.99] disabled:opacity-70 text-[#191B18] py-3.5 px-6 text-[14px] font-semibold tracking-[0.01em] flex items-center justify-center gap-2 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.45)] transition-all cursor-pointer"
                    >
                      <span>
                        {loading
                          ? 'Please wait...'
                          : isRegister
                            ? 'Sign Up'
                            : authMode === 'forgot'
                              ? 'Send Reset Token'
                              : authMode === 'reset'
                                ? 'Update Password'
                                : 'Log In'}
                      </span>
                      {!loading && <ArrowRight className="w-4 h-4" strokeWidth={2} />}
                    </button>
                  </div>
                </form>

                {/* OR CONTINUE WITH divider + social auth */}
                {(isRegister || isLogin) && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3.5">
                      <span className="h-[1px] flex-1 bg-[#E8DCC8]/25" />
                      <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#DFD6C7]/75 whitespace-nowrap">
                        Or Continue With
                      </span>
                      <span className="h-[1px] flex-1 bg-[#E8DCC8]/25" />
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <button
                        type="button"
                        onClick={() => handleSocialClick('Google')}
                        disabled={Boolean(oauthLoading)}
                        aria-label="Continue with Google"
                        title={oauthConfig?.google?.enabled ? 'Continue with Google' : 'Requires GOOGLE_CLIENT_ID in .env'}
                        className="h-11 rounded-full border border-[#E8DCC8]/30 bg-[#141815]/30 hover:bg-[#E8DCC8]/12 hover:border-[#E8DCC8]/55 disabled:opacity-60 transition-all flex items-center justify-center cursor-pointer"
                      >
                        {oauthLoading === 'Google' ? <Loader2 className="w-[18px] h-[18px] animate-spin text-[#F3EBDC]" /> : <GoogleIcon />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSocialClick('Apple')}
                        disabled={Boolean(oauthLoading)}
                        aria-label="Continue with Apple"
                        title={oauthConfig?.apple?.enabled ? 'Continue with Apple' : 'Requires APPLE_CLIENT_ID in .env'}
                        className="h-11 rounded-full border border-[#E8DCC8]/30 bg-[#141815]/30 hover:bg-[#E8DCC8]/12 hover:border-[#E8DCC8]/55 disabled:opacity-60 transition-all flex items-center justify-center text-[#F3EBDC] cursor-pointer"
                      >
                        {oauthLoading === 'Apple' ? <Loader2 className="w-[18px] h-[18px] animate-spin text-[#F3EBDC]" /> : <AppleIcon />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSocialClick('GitHub')}
                        disabled={Boolean(oauthLoading)}
                        aria-label="Continue with GitHub"
                        title={oauthConfig?.github?.enabled ? 'Continue with GitHub' : 'Requires GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET in .env'}
                        className="h-11 rounded-full border border-[#E8DCC8]/30 bg-[#141815]/30 hover:bg-[#E8DCC8]/12 hover:border-[#E8DCC8]/55 disabled:opacity-60 transition-all flex items-center justify-center text-[#F3EBDC] cursor-pointer"
                      >
                        {oauthLoading === 'GitHub' ? <Loader2 className="w-[18px] h-[18px] animate-spin text-[#F3EBDC]" /> : <GitHubIcon />}
                      </button>
                    </div>
                  </div>
                )}

                {/* Bottom switcher */}
                <p className="text-center text-[13px] text-[#DDD5C7]/85 pt-0.5">
                  {isRegister ? 'Already have an account? ' : "Don't have an account? "}
                  <button
                    type="button"
                    onClick={() => toggleAuthMode(isRegister ? 'login' : 'register')}
                    className="text-[#F6EFE2] hover:text-[#E8C99B] underline underline-offset-4 font-semibold transition-colors cursor-pointer"
                  >
                    {isRegister ? 'Log In' : 'Sign Up'}
                  </button>
                </p>

                {/* Subtle quick demo access on Login mode only so Signup stays spotless */}
                {isLogin && (
                  <div className="pt-4 border-t border-[#E8DCC8]/15 space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.16em] text-[#DDD5C7]/55">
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
                          className="px-2.5 py-1 rounded-full border border-[#E8DCC8]/25 bg-[#141815]/30 hover:bg-[#E8DEC9] hover:text-[#191B18] text-[11px] font-mono text-[#EAE1D2]/85 transition-all cursor-pointer"
                        >
                          @{u}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
