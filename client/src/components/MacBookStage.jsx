import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowRight, Search, Lock } from 'lucide-react';

const SESSION_KEY = 'fj_macbook_fullscreen';
const SCREEN_VIRTUAL_W = 1280;
const SCREEN_VIRTUAL_H = 800; // 16:10 MacBook Pro aspect ratio
const SEARCH_TEXT = 'friendjam.studio';

const KEY_ROWS = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.3],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.7],
  [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.1],
  [1.8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.9],
  [2.3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.5],
  [1, 1, 1, 1.3, 5.4, 1.3, 1, 1, 1, 1]
];

export const MacBookStage = ({ children }) => {
  const shouldSkipIntroOnLoad = () => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('intro') === '1' || params.get('demo') === 'macbook') {
        return false;
      }
      if (window.location.hash.includes('oauth_token') || window.location.hash.includes('oauth_error')) {
        return true;
      }
      if (localStorage.getItem('musiccollab_token')) return true;
      const path = window.location.pathname || '/';
      if (path !== '/' && path !== '/home' && path !== '/landing') return true;
      return false;
    } catch {
      return false;
    }
  };

  // 'closed' -> 'opening' -> 'searching' -> 'loading-site' -> 'scrolling' -> 'signup-preview' -> 'zooming' -> 'fullscreen'
  const [stage, setStage] = useState(() => (shouldSkipIntroOnLoad() ? 'fullscreen' : 'closed'));
  const [typedUrl, setTypedUrl] = useState('');
  const [searchSubmitted, setSearchSubmitted] = useState(false);
  const [screenSwitching, setScreenSwitching] = useState(false);
  const [stageScale, setStageScale] = useState(1);

  const viewportRef = useRef(null);
  const scrollContentRef = useRef(null);
  const progressBarRef = useRef(null);
  const timersRef = useRef([]);
  const rafRef = useRef(null);

  const clearAll = () => {
    timersRef.current.forEach(t => clearTimeout(t));
    timersRef.current = [];
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const resetScrollTransform = () => {
    if (scrollContentRef.current) {
      scrollContentRef.current.style.transform = 'translate3d(0, 0, 0)';
    }
    if (viewportRef.current) {
      viewportRef.current.scrollTop = 0;
    }
  };

  const navigateInsideApp = useCallback((path) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
    resetScrollTransform();
  }, []);

  const zoomOutToFullscreen = useCallback((ensureSignup = true) => {
    clearAll();
    resetScrollTransform();
    if (ensureSignup && !localStorage.getItem('musiccollab_token')) {
      navigateInsideApp('/signup');
    }
    setScreenSwitching(false);
    setStage('zooming');
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {}
    const tDone = setTimeout(() => {
      setStage('fullscreen');
    }, 680);
    timersRef.current.push(tDone);
  }, [navigateInsideApp]);

  const startShortScrollThenSignup = useCallback(() => {
    setStage('scrolling');
    if (progressBarRef.current) progressBarRef.current.style.transform = 'scaleX(0)';
    resetScrollTransform();

    // Brief hold on hero so user registers the landing page, then pure GPU translate3d scroll!
    const tHold = setTimeout(() => {
      const contentEl = scrollContentRef.current;
      const vpEl = viewportRef.current;
      if (!contentEl || !vpEl) {
        zoomOutToFullscreen(true);
        return;
      }

      const maxScroll = Math.max(0, contentEl.scrollHeight - vpEl.clientHeight);
      const targetScroll = Math.min(maxScroll, Math.max(950, maxScroll * 0.42));
      const startTime = performance.now();
      const durationMs = 2900;

      // Pure compositor-thread translate3d animation — ZERO layout, ZERO repaint, locked 60/120fps!
      const step = (now) => {
        const el = scrollContentRef.current;
        if (!el) return;

        const rawT = Math.min(1, (now - startTime) / durationMs);
        const eased = -(Math.cos(Math.PI * rawT) - 1) / 2; // easeInOutSine
        const offset = eased * targetScroll;

        el.style.transform = `translate3d(0, -${offset.toFixed(1)}px, 0)`;
        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${rawT.toFixed(4)})`;
        }

        if (rawT < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          // Smooth cross-fade into Signup page inside the MacBook, then remove laptop cleanly!
          const tToSignup = setTimeout(() => {
            setScreenSwitching(true);
            const tSwap = setTimeout(() => {
              const loggedIn = Boolean(localStorage.getItem('musiccollab_token'));
              if (!loggedIn) {
                navigateInsideApp('/signup');
              } else {
                resetScrollTransform();
              }
              setScreenSwitching(false);
              setStage('signup-preview');
              const tZoom = setTimeout(() => {
                zoomOutToFullscreen(false);
              }, 820);
              timersRef.current.push(tZoom);
            }, 300);
            timersRef.current.push(tSwap);
          }, 260);
          timersRef.current.push(tToSignup);
        }
      };

      rafRef.current = requestAnimationFrame(step);
    }, 480);

    timersRef.current.push(tHold);
  }, [navigateInsideApp, zoomOutToFullscreen]);

  const startTypingSearch = useCallback(() => {
    setStage('searching');
    setTypedUrl('');
    setSearchSubmitted(false);

    let i = 0;
    const typeNext = () => {
      i += 1;
      setTypedUrl(SEARCH_TEXT.slice(0, i));
      if (i < SEARCH_TEXT.length) {
        timersRef.current.push(setTimeout(typeNext, 48));
      } else {
        const tEnter = setTimeout(() => {
          setSearchSubmitted(true);
          setStage('loading-site');
          const tLoaded = setTimeout(() => {
            startShortScrollThenSignup();
          }, 520);
          timersRef.current.push(tLoaded);
        }, 260);
        timersRef.current.push(tEnter);
      }
    };

    timersRef.current.push(setTimeout(typeNext, 220));
  }, [startShortScrollThenSignup]);

  useEffect(() => {
    if (stage !== 'closed') return clearAll;

    const params = new URLSearchParams(window.location.search);
    const forced = params.get('intro') === '1' || params.get('demo') === 'macbook';
    if (forced) {
      params.delete('intro');
      params.delete('demo');
      const qs = params.toString();
      window.history.replaceState({}, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
    }

    if (!localStorage.getItem('musiccollab_token') && window.location.pathname !== '/') {
      navigateInsideApp('/');
    }

    // 1. Open lid
    const tOpen = setTimeout(() => {
      setStage('opening');
    }, 180);

    // 2. Search friendjam.studio
    const tSearch = setTimeout(() => {
      startTypingSearch();
    }, 1350);

    timersRef.current = [tOpen, tSearch];
    return clearAll;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const updateScale = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scaleW = (vw * 0.84) / 820;
      const scaleH = (vh * 0.72) / 580;
      setStageScale(Math.max(0.34, Math.min(1.06, Math.min(scaleW, scaleH))));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const isFullscreen = stage === 'fullscreen';
  const isZooming = stage === 'zooming';
  const isClosed = stage === 'closed';
  const isOpening = stage === 'opening';
  const isSearching = stage === 'searching';
  const isLoadingSite = stage === 'loading-site';
  const isScrolling = stage === 'scrolling';
  const isSignupPreview = stage === 'signup-preview';

  const showBrowserOverlay = isClosed || isOpening || isSearching || isLoadingSite;
  const showLiveWebsite = isScrolling || isSignupPreview || isZooming;
  // Use flat GPU layer once open/scrolling/zooming so Chrome stops 3D software clipping & runs at 60/120fps!
  const needs3D = isClosed || isOpening;

  const rigTransform = (() => {
    if (isClosed) {
      return `scale(${stageScale * 0.88}) rotateX(-14deg) rotateY(-20deg) rotateZ(1.5deg) translate3d(0, 28px, 0)`;
    }
    if (isOpening) {
      return `scale(${stageScale * 0.96}) rotateX(-3deg) rotateY(-8deg) rotateZ(0.4deg) translate3d(0, 4px, 0)`;
    }
    if (isZooming) {
      return `scale(${Math.max(stageScale * 2.15, 1.95)}) translate3d(0, 0, 0)`;
    }
    return `scale(${stageScale}) translate3d(0, 0, 0)`;
  })();

  const lidTransform = isClosed ? 'rotateX(-92deg)' : 'rotateX(0deg)';

  const lidW = 780;
  const lidH = 496;
  const screenW = 752;
  const screenH = 470;
  const contentScale = screenW / SCREEN_VIRTUAL_W;

  const statusLabel = isClosed || isOpening
    ? 'Opening studio…'
    : isSearching || isLoadingSite
      ? 'Opening friendjam.studio…'
      : isScrolling
        ? 'Exploring FriendJam…'
        : isSignupPreview
          ? (localStorage.getItem('musiccollab_token') ? 'Entering Studio…' : 'Taking you to Sign Up…')
          : '';

  // Fully unwrap all MacBook wrappers once done so the app runs natively at 100% performance
  if (isFullscreen) {
    return (
      <div className="relative min-h-screen w-full">
        {children}
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-[100] overflow-hidden select-none flex flex-col items-center justify-center ${
        isZooming ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        transition: 'opacity 0.62s cubic-bezier(0.22, 1, 0.36, 1)',
        background:
          'linear-gradient(180deg, #02050c 0%, #05162f 28%, #0c3568 58%, #3c79a6 84%, #7db4ce 100%)'
      }}
    >
      {/* Subtle studio glow (static gradient — zero GPU blur cost) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 62% 44% at 50% 48%, rgba(125, 180, 206, 0.16) 0%, rgba(12, 53, 104, 0.06) 52%, transparent 78%)'
        }}
        aria-hidden="true"
      />

      {/* Minimal Top Bar */}
      <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between px-6 sm:px-10 py-5 pointer-events-none">
        <div
          className="text-2xl sm:text-[28px] tracking-[-0.02em] text-[#f3ebdc]/90 leading-none"
          style={{ fontFamily: '"Cormorant Garamond", "Instrument Serif", Georgia, serif' }}
        >
          <span className="font-medium">friend</span>
          <span className="italic font-normal">jam</span>
        </div>

        <button
          type="button"
          onClick={() => zoomOutToFullscreen(true)}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#091525]/70 hover:bg-white/15 px-4 py-1.5 text-xs font-medium text-white/90 transition-colors cursor-pointer"
        >
          <span>Skip to Sign Up</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3D Perspective Viewport */}
      <div
        className="relative flex items-center justify-center w-full flex-1 pt-12 pb-2"
        style={{ perspective: needs3D ? '2200px' : 'none' }}
      >
        <div
          className="relative will-change-transform"
          style={{
            width: `${lidW}px`,
            height: `${lidH + 86}px`,
            transformStyle: needs3D ? 'preserve-3d' : 'flat',
            transform: rigTransform,
            transition: isZooming
              ? 'transform 0.68s cubic-bezier(0.22, 1, 0.36, 1)'
              : 'transform 1.15s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
        >
          {/* ======================== LID / DISPLAY ======================== */}
          <div
            className="relative mx-auto will-change-transform"
            style={{
              width: `${lidW}px`,
              height: `${lidH}px`,
              transformOrigin: '50% 100%',
              transformStyle: needs3D ? 'preserve-3d' : 'flat',
              transform: lidTransform,
              transition: 'transform 1.15s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            {/* Outer Aluminum Back (only needed while closing/opening) */}
            <div
              className="absolute inset-0 rounded-t-[20px] rounded-b-[6px] flex items-center justify-center overflow-hidden"
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'rotateY(180deg) translateZ(3px)',
                background: 'linear-gradient(145deg, #2d3138 0%, #16181c 45%, #0c0d10 100%)',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                boxShadow: 'inset 0 2px 3px rgba(255,255,255,0.14), 0 24px 48px rgba(0,0,0,0.6)'
              }}
            >
              <div className="flex flex-col items-center gap-2 opacity-60">
                <svg viewBox="0 0 36 24" fill="none" className="w-12 h-8 text-white/80">
                  <path
                    d="M2 12C5 4 9 4 12 12C15 20 19 20 22 12C25 4 29 4 34 12"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <circle cx="18" cy="12" r="2" fill="currentColor" />
                </svg>
                <span className="text-sm tracking-[0.22em] uppercase text-white/50 font-mono">
                  friendjam
                </span>
              </div>
            </div>

            {/* Front Display Bezel & Screen */}
            <div
              className="absolute inset-0 rounded-t-[20px] rounded-b-[6px] p-[14px] flex items-center justify-center"
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: needs3D ? 'translateZ(2px)' : 'none',
                background: 'linear-gradient(180deg, #0b0d10 0%, #050608 100%)',
                border: '1px solid rgba(255, 255, 255, 0.18)',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 24px 55px -16px rgba(0, 0, 0, 0.8)'
              }}
            >
              <div
                className="relative overflow-hidden rounded-[8px] bg-[#0b0e12]"
                style={{
                  width: `${screenW}px`,
                  height: `${screenH}px`,
                  contain: 'layout paint size'
                }}
              >
                {/* Live Scaled FriendJam App — hidden from painting while browser types! */}
                <div
                  ref={viewportRef}
                  data-macbook-viewport="true"
                  data-macbook-perf="true"
                  className={`absolute top-0 left-0 origin-top-left overflow-hidden ${
                    showLiveWebsite && !screenSwitching ? 'opacity-100 visible' : 'opacity-0 invisible pointer-events-none'
                  }`}
                  style={{
                    width: `${SCREEN_VIRTUAL_W}px`,
                    height: `${SCREEN_VIRTUAL_H}px`,
                    transform: `scale(${contentScale}) translateZ(0)`,
                    transition: 'opacity 0.35s ease-out'
                  }}
                >
                  {/* Pure GPU translate3d scrolling container — locked 60/120fps! */}
                  <div
                    ref={scrollContentRef}
                    className="relative w-full will-change-transform"
                    style={{ transform: 'translate3d(0, 0, 0)' }}
                  >
                    {children}
                  </div>
                </div>

                {/* macOS Browser Search Screen */}
                {showBrowserOverlay && (
                  <div
                    className={`absolute inset-0 z-20 flex flex-col transition-opacity duration-300 ${
                      isLoadingSite ? 'opacity-95' : 'opacity-100'
                    }`}
                    style={{
                      background:
                        'radial-gradient(circle at 50% 40%, #1c2430 0%, #10141a 55%, #090b0f 100%)'
                    }}
                  >
                    <div className="h-9 px-4 flex items-center gap-3 border-b border-white/[0.08] bg-black/35">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]/90" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]/90" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]/90" />
                      </div>
                      <div className="flex-1 max-w-[340px] mx-auto h-5 rounded-full bg-white/[0.07] border border-white/[0.1] px-3 flex items-center justify-center gap-1.5 text-[10px] text-white/60 font-mono">
                        <Lock className="w-2.5 h-2.5 text-emerald-400/80" />
                        <span>{typedUrl || 'New Tab'}</span>
                      </div>
                      <div className="w-10" />
                    </div>

                    <div className="h-[2px] w-full bg-transparent overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#e89a48] via-[#f2e8d6] to-[#b4f41d] origin-left transition-transform duration-500 ease-out"
                        style={{ transform: `scaleX(${isLoadingSite ? 1 : 0})` }}
                      />
                    </div>

                    <div className="flex-1 flex flex-col items-center justify-center px-10 gap-7">
                      <div className="flex flex-col items-center gap-2">
                        <div
                          className="text-5xl tracking-[-0.02em] text-[#f3ebdc]/95 leading-none"
                          style={{ fontFamily: '"Cormorant Garamond", "Instrument Serif", Georgia, serif' }}
                        >
                          <span className="font-medium">friend</span>
                          <span className="italic font-normal">jam</span>
                        </div>
                        <span className="text-[10px] font-mono uppercase tracking-[0.26em] text-white/45">
                          GitHub for Musicians
                        </span>
                      </div>

                      <div
                        className={`w-full max-w-[440px] h-12 rounded-full px-5 flex items-center gap-3 border transition-all duration-250 ${
                          searchSubmitted
                            ? 'bg-white/15 border-[#e89a48]/70 scale-[1.02]'
                            : 'bg-white/[0.08] border-white/20'
                        }`}
                      >
                        <Search className="w-4 h-4 text-white/60 shrink-0" />
                        <div className="flex-1 text-[15px] font-sans text-white tracking-wide flex items-center">
                          <span>{typedUrl}</span>
                          {!searchSubmitted && (
                            <span className="inline-block w-[2px] h-5 bg-[#e89a48] ml-0.5 animate-pulse" />
                          )}
                        </div>
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors duration-200 ${
                            searchSubmitted ? 'bg-[#e89a48] text-[#0b0f0d]' : 'bg-white/10 text-white/50'
                          }`}
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </div>
                      </div>

                      <p className="text-[11px] font-mono text-white/40 tracking-wide h-4">
                        {isLoadingSite ? 'Loading friendjam.studio…' : isSearching ? 'Searching…' : ''}
                      </p>
                    </div>
                  </div>
                )}

                {/* Webcam Notch */}
                <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 z-30 h-[15px] w-[112px] rounded-b-[9px] bg-[#050608] flex items-center justify-center">
                  <div className="w-[5px] h-[5px] rounded-full bg-[#111926] ring-1 ring-white/10" />
                </div>

                {/* Subtle glass sheen */}
                <div
                  className="pointer-events-none absolute inset-0 z-30 opacity-[0.05]"
                  style={{
                    background:
                      'linear-gradient(125deg, rgba(255,255,255,0.85) 0%, transparent 32%, transparent 100%)'
                  }}
                />
              </div>
            </div>
          </div>

          {/* Seamless Hinge */}
          <div
            className="mx-auto relative z-20"
            style={{
              width: `${lidW - 44}px`,
              height: '14px',
              marginTop: '-6px',
              background: 'linear-gradient(180deg, #060709 0%, #262a31 45%, #121418 78%, #040507 100%)',
              borderRadius: '4px'
            }}
          />

          {/* ======================== LIGHTWEIGHT BASE / KEYBOARD DECK ======================== */}
          <div
            className="absolute left-0 right-0 z-10"
            style={{
              top: `${lidH - 2}px`,
              height: '280px',
              transformOrigin: '50% 0%',
              transformStyle: 'preserve-3d',
              transform: 'rotateX(77deg)'
            }}
          >
            <div
              className="absolute inset-0 rounded-b-[26px] rounded-t-[8px] px-10 pt-5 pb-4 flex flex-col justify-between"
              style={{
                background: 'linear-gradient(180deg, #272b31 0%, #1d2025 55%, #16181c 100%)',
                border: '1px solid rgba(255,255,255,0.16)'
              }}
            >
              <div className="flex items-stretch gap-3.5 h-[142px]">
                <div
                  className="w-8 rounded-md opacity-40"
                  style={{
                    backgroundImage: 'radial-gradient(circle, #060708 0.9px, transparent 1px)',
                    backgroundSize: '4px 4px'
                  }}
                />
                {/* Fast border-based keycaps (identical visual look, zero box-shadow GPU bloat!) */}
                <div className="flex-1 rounded-[8px] bg-[#090a0c] p-2 flex flex-col justify-between gap-[3px]">
                  {KEY_ROWS.map((row, ri) => (
                    <div key={ri} className="flex gap-[3px] flex-1">
                      {row.map((span, ki) => (
                        <div
                          key={ki}
                          className="rounded-[2.5px] bg-[#181b20] border-t border-white/[0.1]"
                          style={{ flex: span }}
                        />
                      ))}
                    </div>
                  ))}
                </div>
                <div
                  className="w-8 rounded-md opacity-40"
                  style={{
                    backgroundImage: 'radial-gradient(circle, #060708 0.9px, transparent 1px)',
                    backgroundSize: '4px 4px'
                  }}
                />
              </div>

              <div
                className="mx-auto w-[280px] h-[94px] rounded-[10px] border border-white/[0.08]"
                style={{ background: 'linear-gradient(180deg, #1b1e23 0%, #17191d 100%)' }}
              />
            </div>

            {/* Front Lip + Thumb Notch */}
            <div
              className="absolute left-[10px] right-[10px] bottom-0 h-[16px] rounded-b-[12px] flex items-start justify-center"
              style={{
                transformOrigin: '50% 100%',
                transform: 'rotateX(-90deg) translateY(16px)',
                background: 'linear-gradient(180deg, #3c4149 0%, #202328 45%, #0e1013 100%)',
                borderTop: '1px solid rgba(255,255,255,0.28)'
              }}
            >
              <div className="w-[104px] h-[7px] rounded-b-[5px] bg-[#0b0d10]" />
            </div>

            {needs3D && (
              <>
                <div
                  className="absolute top-[8px] left-0 bottom-[16px] w-[14px] flex flex-col justify-start pt-6 gap-3 items-center rounded-l-md"
                  style={{
                    transformOrigin: '0% 50%',
                    transform: 'rotateY(-90deg)',
                    background: 'linear-gradient(90deg, #0f1114 0%, #343940 60%, #1b1e22 100%)'
                  }}
                >
                  <div className="w-[4px] h-[14px] rounded-full bg-[#050608]" />
                  <div className="w-[3px] h-[9px] rounded-full bg-[#050608]" />
                  <div className="w-[3px] h-[9px] rounded-full bg-[#050608]" />
                </div>
                <div
                  className="absolute top-[8px] right-0 bottom-[16px] w-[14px] flex flex-col justify-start pt-6 gap-3 items-center rounded-r-md"
                  style={{
                    transformOrigin: '100% 50%',
                    transform: 'rotateY(90deg)',
                    background: 'linear-gradient(270deg, #0f1114 0%, #343940 60%, #1b1e22 100%)'
                  }}
                >
                  <div className="w-[3px] h-[20px] rounded-full bg-[#050608]" />
                  <div className="w-[3px] h-[9px] rounded-full bg-[#050608]" />
                  <div className="w-[4px] h-[13px] rounded-full bg-[#050608]" />
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Status Pill (solid translucent, zero backdrop-blur repaint overhead!) */}
      <div className="relative z-30 pb-6 pt-1 px-4 flex items-center justify-center">
        {statusLabel && (
          <div className="inline-flex items-center gap-3 rounded-full border border-white/20 bg-[#091525]/75 px-4 py-2 text-xs text-white/90">
            <span className="w-2 h-2 rounded-full bg-[#e89a48] animate-pulse shrink-0" />
            <span className="font-medium tracking-wide">{statusLabel}</span>
            {isScrolling && (
              <span className="w-20 h-1.5 rounded-full bg-white/15 overflow-hidden">
                <span
                  ref={progressBarRef}
                  className="block h-full bg-[#e89a48] rounded-full origin-left will-change-transform"
                  style={{ transform: 'scaleX(0)' }}
                />
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
