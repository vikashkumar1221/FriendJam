import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Menu,
  X,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Search,
  Globe,
  GitBranch,
  Disc3,
  FileText,
  GitPullRequest,
  Plus,
  Heart,
  GitFork,
  Music2
} from 'lucide-react';
import { api, getAudioStreamUrl } from '../services/api';

const ARTISTS_SHOWCASE = [
  {
    name: 'ARJUN',
    fullName: 'Arjun Mehta',
    username: 'arjun-drums',
    role: 'Drums & Percussion',
    origin: 'Mumbai, IN',
    image: '/images/arjun.jpg',
    cropBottom: true,
    bio: 'Pocket drummer and acoustic timekeeper shaping organic grooves, rim-click rhythms, and live kit dynamics across indie and folk stems.',
    funFact: 'Recorded an entire EP percussion track using a vintage suitcase kick and two condenser mics in a stairwell.'
  },
  {
    name: 'NEHA',
    fullName: 'Neha Sharma',
    username: 'neha',
    role: 'Vocalist & Producer',
    origin: 'Delhi, IN',
    image: '/images/neha.jpg',
    cropBottom: true,
    bio: 'Late-night lo-fi architect blending warm Rhodes chords, ambient dream pop textures, and airy layered vocal harmonies.',
    funFact: 'Always samples actual rain outside her studio window before laying down the first drum pattern.'
  },
  {
    name: 'ROHAN',
    fullName: 'Rohan Verma',
    username: 'rohan',
    role: 'Bass & Arrangement',
    origin: 'Bengaluru, IN',
    image: '/images/rohan.jpg',
    cropBottom: true,
    bio: 'Groove-first bassist and arranger gluing raw demos together with warm DI low-end, tight chord voicings, and structural pacing.',
    funFact: 'Once re-harmonized an entire chorus in 15 minutes during a power cut using just an acoustic bass.'
  },
  {
    name: 'VIKASH',
    fullName: 'Vikash Sharma',
    username: 'vikash',
    role: 'Songwriter & Producer',
    origin: 'India',
    image: '/images/vikash.jpg',
    bio: 'Independent songwriter crafting honest indie-rock ballads and building version-controlled musical sessions stem by stem.',
    funFact: 'Built FriendJam so bands stop losing their best midnight voice memos inside random chat threads.'
  },
  {
    name: 'MAYA',
    fullName: 'Maya Patel',
    username: 'maya-vocals',
    role: 'Lead Vocalist & Lyricist',
    origin: 'Ahmedabad, IN',
    image: '/images/maya.jpg',
    bio: 'Fusing classical Hindustani phrasing with contemporary soul — writing poetic bridges and soaring 3-part chorus harmonies.',
    funFact: 'Compares at least 4 dry vocal takes inside FriendJam A/B mode before committing a single chorus line.'
  },
  {
    name: 'SID',
    fullName: 'Siddharth Roy',
    username: 'sid-guitar',
    role: 'Lead Guitarist',
    origin: 'Kolkata, IN',
    image: '/images/sid.jpg',
    bio: 'Ambient sound designer and lead guitarist living for shimmer reverb swells, crisp fingerpicking, and soaring fuzz textures.',
    funFact: 'Keeps a separate branch purely for wild pedalboard experiments that only occasionally make it to main.'
  },
  {
    name: 'KABIR',
    fullName: 'Kabir Nair',
    username: 'kabir-synth',
    role: 'Synth & Electronic',
    origin: 'Mumbai, IN',
    image: '/images/kabir.jpg',
    bio: 'Analog synth head turning dusty arpeggios, vocoder hooks, and midnight drum machines into hypnotic electronic cuts.',
    funFact: 'Has never finished a song without sneaking at least one vintage cassette tape hiss layer underneath.'
  },
  {
    name: 'ANANYA',
    fullName: 'Ananya Iyer',
    username: 'ananya-keys',
    role: 'Keys & Composer',
    origin: 'Chennai, IN',
    image: '/images/ananya.jpg',
    bio: 'Classically trained pianist weaving warm upright voicings, cinematic chord progressions, and minimalist piano sketches.',
    funFact: 'Starts every collaboration by recording a single uninterrupted late-night improvisation take.'
  },
  {
    name: 'DEV',
    fullName: 'Dev Malhotra',
    username: 'dev-mix',
    role: 'Mixing & Mastering',
    origin: 'Delhi, IN',
    image: '/images/dev.jpg',
    bio: 'Dynamic mix engineer focused on wide stereo imaging, punchy low-end clarity, and preserving raw acoustic emotion.',
    funFact: 'Always checks final WAV mixdowns on old wired earbuds before approving a pull request to main.'
  },
  {
    name: 'TARA',
    fullName: 'Tara Menon',
    username: 'tara-strings',
    role: 'Strings & Violin',
    origin: 'Kochi, IN',
    image: '/images/tara.jpg',
    bio: 'Acoustic string arranger adding intimate violin swells, cello counter-melodies, and rich organic warmth to indie tracks.',
    funFact: 'Loves recording double-tracked pizzicato textures as subtle percussion on acoustic ballads.'
  }
];

const FriendJamEmblem = ({ className = 'w-5 h-5' }) => (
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

export const LandingPage = ({ onNavigate }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [soundOn, setSoundOn] = useState(false);
  const [heroAudioUrl, setHeroAudioUrl] = useState('/uploads/audio/adhoori-guitar-take-01.wav');

  // Public repositories & discovery filters
  const [publicRepos, setPublicRepos] = useState([]);
  const [facets, setFacets] = useState({ genres: [], keys: [], instruments: [] });
  const [filterGenre, setFilterGenre] = useState('all');
  const [filterKey, setFilterKey] = useState('all');
  const [filterInst, setFilterInst] = useState('all');
  const [filterQ, setFilterQ] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [playingRepoId, setPlayingRepoId] = useState(null);

  // Santos Bravos Arc Scroll Carousel + Bell-Curve Ruler
  const carouselRef = useRef(null);
  const [activeArtistIdx, setActiveArtistIdx] = useState(1); // start with 2nd card centered so left + center + right show cleanly
  const [scrollPos, setScrollPos] = useState(1); // continuous float position for smooth arc math
  const dragState = useRef({ active: false, startX: 0, startPos: 1, moved: false });

  // Interactive Crimson Artist Modal
  const [modalArtistIdx, setModalArtistIdx] = useState(null);
  const [modalTab, setModalTab] = useState('about'); // 'about' | 'repos' | 'funfact'
  const [modalProfile, setModalProfile] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalPlayingId, setModalPlayingId] = useState(null);

  const heroAudioRef = useRef(null);
  const previewAudioRef = useRef(null);

  const navigateTo = (path) => {
    setMenuOpen(false);
    setModalArtistIdx(null);
    if (onNavigate) onNavigate(path);
    else window.location.href = path;
  };

  // Fetch public discovery repos + pick a real playable hero track
  useEffect(() => {
    const timer = setTimeout(() => {
      api.discoverPublic({
        q: filterQ,
        genre: filterGenre,
        key: filterKey,
        instrument: filterInst,
        openToCollaborate: openOnly ? 'true' : ''
      })
        .then(data => {
          const repos = data.repositories || [];
          setPublicRepos(repos);
          if (data.facets) setFacets(data.facets);
          const withAudio = repos.find(r => r.previewAudioUrl);
          if (withAudio?.previewAudioUrl && !filterQ && filterGenre === 'all') {
            setHeroAudioUrl(withAudio.previewAudioUrl);
          }
        })
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [filterQ, filterGenre, filterKey, filterInst, openOnly]);

  // Intersection Observer for smooth scroll reveals (works fullscreen & inside MacBook screen)
  useEffect(() => {
    const els = document.querySelectorAll('.reveal-section');
    const macRoot = document.querySelector('[data-macbook-viewport="true"]');
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            if (entry.target.id) setActiveSection(entry.target.id);
          }
        });
      },
      { root: macRoot || null, threshold: 0.08 }
    );
    els.forEach(el => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  // Load real artist profile when modal opens or switches
  useEffect(() => {
    if (modalArtistIdx === null) return;
    const artist = ARTISTS_SHOWCASE[modalArtistIdx];
    setModalTab('about');
    setModalLoading(true);
    setModalProfile(null);
    api.getPublicProfile(artist.username)
      .then(data => setModalProfile(data))
      .catch(() => setModalProfile(null))
      .finally(() => setModalLoading(false));
  }, [modalArtistIdx]);

  // Escape closes overlays
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setModalArtistIdx(null);
      } else if (modalArtistIdx !== null) {
        if (e.key === 'ArrowRight') {
          setModalArtistIdx(i => (i + 1) % ARTISTS_SHOWCASE.length);
        } else if (e.key === 'ArrowLeft') {
          setModalArtistIdx(i => (i - 1 + ARTISTS_SHOWCASE.length) % ARTISTS_SHOWCASE.length);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalArtistIdx]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (heroAudioRef.current) heroAudioRef.current.pause();
      if (previewAudioRef.current) previewAudioRef.current.pause();
    };
  }, []);

  const toggleHeroSound = () => {
    if (!heroAudioRef.current) return;
    if (soundOn) {
      heroAudioRef.current.pause();
      setSoundOn(false);
    } else {
      if (previewAudioRef.current) previewAudioRef.current.pause();
      setPlayingRepoId(null);
      setModalPlayingId(null);
      heroAudioRef.current.src = getAudioStreamUrl(heroAudioUrl);
      heroAudioRef.current.loop = true;
      heroAudioRef.current.volume = 0.4;
      heroAudioRef.current.play().then(() => setSoundOn(true)).catch(() => setSoundOn(false));
    }
  };

  const togglePreviewAudio = (e, id, url) => {
    if (e) e.stopPropagation();
    if (!url || !previewAudioRef.current) return;
    if (playingRepoId === id || modalPlayingId === id) {
      previewAudioRef.current.pause();
      setPlayingRepoId(null);
      setModalPlayingId(null);
    } else {
      if (heroAudioRef.current) {
        heroAudioRef.current.pause();
        setSoundOn(false);
      }
      previewAudioRef.current.src = getAudioStreamUrl(url);
      previewAudioRef.current.play().catch(() => {
        setPlayingRepoId(null);
        setModalPlayingId(null);
      });
      if (modalArtistIdx !== null) {
        setModalPlayingId(id);
        setPlayingRepoId(null);
      } else {
        setPlayingRepoId(id);
        setModalPlayingId(null);
      }
    }
  };

  const scrollToSection = (id) => {
    setMenuOpen(false);
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const clampPos = (val) => Math.max(0, Math.min(ARTISTS_SHOWCASE.length - 1, val));

  const goToArtistSlide = (idx) => {
    const clamped = clampPos(idx);
    setActiveArtistIdx(clamped);
    setScrollPos(clamped);
  };

  const handleScrubberClick = (ratio) => {
    const targetIdx = Math.round(ratio * (ARTISTS_SHOWCASE.length - 1));
    goToArtistSlide(targetIdx);
  };

  const onDragStart = (e) => {
    dragState.current = { active: true, startX: e.clientX, startPos: scrollPos, moved: false };
  };

  const onDragMove = (e) => {
    if (!dragState.current.active) return;
    const dx = e.clientX - dragState.current.startX;
    if (Math.abs(dx) > 6) dragState.current.moved = true;
    const nextPos = clampPos(dragState.current.startPos - dx / 320);
    setScrollPos(nextPos);
  };

  const onDragEnd = () => {
    if (!dragState.current.active) return;
    dragState.current.active = false;
    const snapped = clampPos(Math.round(scrollPos));
    setActiveArtistIdx(snapped);
    setScrollPos(snapped);
  };

  const handleStageWheel = (e) => {
    // Allow horizontal trackpad swipe to smoothly slide the arc carousel
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 4) {
      e.preventDefault();
      const next = clampPos(scrollPos + e.deltaX / 260);
      setScrollPos(next);
      setActiveArtistIdx(Math.round(next));
    }
  };

  const activeArtist = modalArtistIdx !== null ? ARTISTS_SHOWCASE[modalArtistIdx] : null;
  const ticks = Array.from({ length: 28 }, (_, i) => i);

  return (
    <div className="min-h-screen bg-[#0e0c0a] text-[#f5f2ed] font-sans antialiased overflow-x-hidden selection:bg-[#e09132] selection:text-white">

      {/* ==================================================================== */}
      {/* 1. FULL-BLEED CINEMATIC HERO                                         */}
      {/* ==================================================================== */}
      <section id="home" className="relative min-h-screen w-full flex flex-col justify-between overflow-hidden bg-[#0e0c0a]">
        {/* Ambient adaptive crimson glow behind studio photo */}
        <div className="absolute -inset-24 bg-[radial-gradient(circle_at_25%_30%,rgba(186, 108, 36,0.45),transparent_52%),radial-gradient(circle_at_80%_70%,rgba(72, 110, 102,0.32),transparent_48%),radial-gradient(circle_at_55%_10%,rgba(92,64,52,0.4),transparent_50%)] blur-3xl animate-ambient-shift pointer-events-none" />

        {/* Full-bleed background photography with slow Ken Burns zoom */}
        <div className="absolute inset-0 overflow-hidden">
          <img
            src="/images/hero_studio.jpg"
            alt="Musicians collaborating in dark recording studio"
            className="w-full h-full object-cover animate-ken-burns opacity-55 contrast-115 saturate-90"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0e0c0a]/80 via-[#0e0c0a]/35 to-[#0e0c0a]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#2e160a]/45 via-transparent to-[#0e0c0a]/60" />
          <div className="absolute inset-0 editorial-grain opacity-60 pointer-events-none" />
        </div>

        {/* Persistent Top Chrome */}
        <header className="relative z-20 w-full px-5 sm:px-10 pt-6 flex items-center justify-between gap-4">
          {/* Top-Left: Sound Toggle */}
          <button
            onClick={toggleHeroSound}
            data-cursor={soundOn ? 'MUTE' : 'PLAY'}
            className="inline-flex items-center gap-2.5 text-[11px] font-mono uppercase tracking-[0.2em] text-white/90 hover:text-white transition-colors cursor-pointer"
          >
            {soundOn ? (
              <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
                <span className="w-[2px] h-full bg-[#e09132] eq-bar" style={{ animationDelay: '0s' }} />
                <span className="w-[2px] h-full bg-[#e09132] eq-bar" style={{ animationDelay: '0.18s' }} />
                <span className="w-[2px] h-full bg-[#e09132] eq-bar" style={{ animationDelay: '0.36s' }} />
              </span>
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-white/70" />
            )}
            <span className="hidden sm:inline">SOUND — {soundOn ? 'ON' : 'OFF'}</span>
          </button>

          {/* Top-Center: Condensed Brand Wordmark */}
          <button
            onClick={() => scrollToSection('home')}
            className="inline-flex items-center gap-2 text-white hover:opacity-85 transition-opacity cursor-pointer"
          >
            <span className="font-display text-xl sm:text-2xl tracking-[0.12em] uppercase">FRIEND</span>
            <FriendJamEmblem className="w-7 h-5 text-[#e09132]" />
            <span className="font-display text-xl sm:text-2xl tracking-[0.12em] uppercase">JAM</span>
          </button>

          {/* Top-Right: Minimal Auth Actions */}
          <div className="flex items-center gap-4 text-[11px] font-mono uppercase tracking-[0.16em]">
            <button
              onClick={() => navigateTo('/login')}
              className="text-white/80 hover:text-white transition-colors hidden sm:inline cursor-pointer"
            >
              Log in
            </button>
            <button
              onClick={() => navigateTo('/signup')}
              data-cursor="JOIN"
              className="px-4 py-1.5 rounded-full bg-white text-black hover:bg-[#e09132] hover:text-white font-bold transition-colors cursor-pointer"
            >
              Sign Up
            </button>
          </div>
        </header>

        {/* Bottom-Centered Stacked Hero Headline */}
        <div className="relative z-20 px-5 sm:px-10 pt-24 pb-28 sm:pb-32 text-center max-w-5xl mx-auto space-y-5 animate-editorial-reveal">
          <p className="font-editorial italic text-xl sm:text-2xl text-white/80 tracking-wide">
            Git-powered music collaboration
          </p>

          <h1 className="font-display uppercase text-[clamp(3.6rem,11vw,9.2rem)] leading-[0.86] tracking-[-0.02em] text-white drop-shadow-[0_12px_40px_rgba(0,0,0,0.65)]">
            <span className="block">MUSIC,</span>
            <span className="block text-transparent bg-clip-text bg-gradient-to-b from-white via-[#f3ede3] to-[#d9b99b]">
              VERSIONED.
            </span>
          </h1>

          <p className="max-w-lg mx-auto text-xs sm:text-sm text-white/70 leading-relaxed font-sans">
            Branch songs, co-write lyrics in real time, compare vocal takes, and merge stems without losing a single recording.
          </p>

          <div className="pt-3 flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={() => navigateTo('/signup')}
              data-cursor="ENTER"
              className="group inline-flex items-center gap-3 text-xs sm:text-sm font-mono uppercase tracking-[0.22em] text-white hover:text-[#e09132] transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4 text-[#e09132] group-hover:translate-x-1 transition-transform" />
              <span className="border-b border-white/40 group-hover:border-[#e09132] pb-0.5 font-bold">
                Enter The Studio
              </span>
              <ArrowLeft className="w-4 h-4 text-[#e09132] group-hover:-translate-x-1 transition-transform" />
            </button>
          </div>
        </div>

        {/* Bottom Utility Row */}
        <div className="relative z-20 px-5 sm:px-10 pb-7 flex items-end justify-between text-[10px] font-mono uppercase tracking-[0.18em] text-white/55">
          <div className="hidden sm:flex items-center gap-4">
            <button onClick={() => scrollToSection('artists')} className="hover:text-white transition-colors">Artists</button>
            <button onClick={() => scrollToSection('universe')} className="hover:text-white transition-colors">Universe</button>
            <button onClick={() => scrollToSection('projects')} className="hover:text-white transition-colors">Repos</button>
          </div>
          <div className="sm:ml-auto">© 2026 | FRIENDJAM STUDIO</div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 2. KINETIC EDITORIAL QUOTE BAND                                      */}
      {/* ==================================================================== */}
      <section className="relative py-20 sm:py-28 px-5 sm:px-10 bg-[#0e0c0a] overflow-hidden reveal-section">
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[240px] rounded-full bg-[#944f1c]/25 blur-[95px] pointer-events-none" />
        <div className="relative max-w-4xl mx-auto text-center space-y-5">
          <div className="w-12 h-px bg-[#e09132] mx-auto" />
          <blockquote className="font-editorial italic text-3xl sm:text-5xl lg:text-[58px] leading-[1.12] text-[#f3ede3] tracking-[-0.01em]">
            &ldquo;Music has a way of finding you, even in the darkest of places.&rdquo;
          </blockquote>
          <div className="w-12 h-px bg-[#e09132] mx-auto" />
        </div>
      </section>

      {/* Infinite Condensed Marquee Divider */}
      <div className="border-y border-white/10 bg-[#150e0a] py-3 overflow-hidden select-none">
        <div className="animate-marquee-slow items-center gap-10 font-display uppercase text-lg sm:text-2xl tracking-[0.1em] text-white/80">
          {[...Array(2)].map((_, loopIdx) => (
            <div key={loopIdx} className="flex items-center gap-10 pr-10 shrink-0">
              <span>Branch Songs</span>
              <span className="text-[#e09132]">✦</span>
              <span>Compare Vocal Takes</span>
              <span className="text-[#e09132]">✦</span>
              <span>Co-Write Lyrics Live</span>
              <span className="text-[#e09132]">✦</span>
              <span>Merge Stems</span>
              <span className="text-[#e09132]">✦</span>
              <span>Fork Public Repos</span>
              <span className="text-[#e09132]">✦</span>
              <span>Open To Collaborate</span>
              <span className="text-[#e09132]">✦</span>
            </div>
          ))}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 3. SANTOS BRAVOS ARC POLAROID CAROUSEL + BELL-CURVE TICK RULER       */}
      {/* ==================================================================== */}
      <section id="artists" className="relative py-24 sm:py-32 bg-[#0e0c0a] overflow-hidden reveal-section">
        {/* Giant subtle watermark emblem */}
        <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.035]">
          <span className="font-display text-[30vw] leading-none tracking-tight text-white">FJ</span>
        </div>

        {/* Minimal Section Heading */}
        <div className="relative max-w-[1360px] mx-auto px-5 sm:px-10 mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-[#e09132] mb-2">
              01 / The Collective
            </p>
            <h2 className="font-display uppercase text-4xl sm:text-6xl leading-[0.9] text-white">
              Artists
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goToArtistSlide(activeArtistIdx - 1)}
              disabled={activeArtistIdx === 0}
              className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-white/80 hover:border-[#e09132] hover:text-white disabled:opacity-30 transition-colors cursor-pointer"
              aria-label="Previous artist"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => goToArtistSlide(activeArtistIdx + 1)}
              disabled={activeArtistIdx === ARTISTS_SHOWCASE.length - 1}
              className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-white/80 hover:border-[#e09132] hover:text-white disabled:opacity-30 transition-colors cursor-pointer"
              aria-label="Next artist"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Curved Arc Polaroid Stage (Center Straight, Sides Arc Outward like Santos Bravos) */}
        <div
          ref={carouselRef}
          onMouseDown={onDragStart}
          onMouseMove={onDragMove}
          onMouseUp={onDragEnd}
          onMouseLeave={onDragEnd}
          onWheel={handleStageWheel}
          data-cursor="DRAG"
          className="relative w-full h-[460px] sm:h-[520px] flex items-center justify-center select-none cursor-grab active:cursor-grabbing overflow-hidden"
        >
          {ARTISTS_SHOWCASE.map((artist, idx) => {
            const offset = idx - scrollPos;
            const absOffset = Math.abs(offset);
            if (absOffset > 2.6) return null;

            // Smooth circular arc matching Santos Bravos reference
            const spacingX = 365; // desktop spread so 3 cards dominate & edge cards peek in
            const translateX = offset * spacingX;
            const translateY = offset * offset * 34; // graceful parabolic curve
            const rotateDeg = offset * 8.5; // center = 0deg straight!
            const scale = Math.max(0.84, 1.03 - absOffset * 0.08);
            const opacity = Math.max(0.28, 1 - Math.max(0, absOffset - 1) * 0.6);
            const isCenter = Math.abs(idx - activeArtistIdx) < 0.5;
            const zIndex = 30 - Math.round(absOffset * 10);

            return (
              <button
                key={artist.username}
                type="button"
                onClick={() => {
                  if (dragState.current.moved) return;
                  if (isCenter) setModalArtistIdx(idx);
                  else goToArtistSlide(idx);
                }}
                data-cursor={isCenter ? 'VIEW' : 'CENTER'}
                style={{
                  transform: `translate3d(${translateX}px, ${translateY}px, 0) rotate(${rotateDeg}deg) scale(${scale})`,
                  opacity,
                  zIndex,
                  transition: dragState.current.active
                    ? 'none'
                    : 'transform 0.62s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.45s ease'
                }}
                className="polaroid-card group absolute w-[250px] sm:w-[295px] p-3 pb-5 rounded-[2px] text-center cursor-pointer focus:outline-none will-change-transform"
              >
                {/* Portrait Window */}
                <div className="relative aspect-[4/4.6] w-full overflow-hidden bg-[radial-gradient(circle_at_45%_28%,#7d4018_0%,#361b0d_60%,#120905_100%)]">
                  <img
                    src={artist.image}
                    alt={artist.fullName}
                    className={`w-full h-full object-cover contrast-105 transition-transform duration-500 ${
                      artist.cropBottom
                        ? 'object-[50%_10%] scale-[1.3] group-hover:scale-[1.34]'
                        : 'object-center group-hover:scale-105'
                    }`}
                    draggable="false"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#180c06]/65 via-transparent to-transparent pointer-events-none" />
                  {artist.cropBottom && (
                    <div className="absolute inset-x-0 bottom-0 h-[34%] bg-gradient-to-t from-[#120905] via-[#120905]/95 to-transparent pointer-events-none" />
                  )}
                </div>

                {/* Minimal Santos Bravos Polaroid Label: NAME + */}
                <div className="pt-4 pb-1 flex items-center justify-center gap-2 text-[#111113]">
                  <span className="font-display uppercase text-2xl tracking-[0.04em] leading-none">
                    {artist.name}
                  </span>
                  <Plus className="w-4 h-4 stroke-[2.6] text-[#111113] group-hover:text-[#e09132] group-hover:rotate-90 transition-all duration-300" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Authentic Santos Bravos Bell-Curve Vertical Tick Ruler */}
        <div className="max-w-xs sm:max-w-sm mx-auto px-6 pt-2 pb-10">
          <div className="flex items-center justify-between gap-[5px] h-10">
            {ticks.map((t) => {
              const ratio = t / (ticks.length - 1);
              const activeRatio = scrollPos / Math.max(1, ARTISTS_SHOWCASE.length - 1);
              const dist = Math.abs(ratio - activeRatio);
              // Smooth Gaussian bell curve peaking directly beneath active center card
              const bell = Math.exp(-(dist * dist) / 0.022);
              const heightPx = Math.round(7 + bell * 26);
              const opacity = 0.2 + bell * 0.8;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleScrubberClick(ratio)}
                  aria-label={`Jump to artist position ${t + 1}`}
                  className="flex-1 flex items-center justify-center h-full cursor-pointer group"
                >
                  <span
                    style={{ height: `${heightPx}px`, opacity }}
                    className="w-[1.5px] rounded-full bg-white transition-all duration-300 group-hover:bg-[#e09132] group-hover:!opacity-100"
                  />
                </button>
              );
            })}
          </div>
          <div className="flex justify-between font-mono text-[9px] uppercase tracking-[0.2em] text-white/40 mt-2">
            <span>{String(activeArtistIdx + 1).padStart(2, '0')}</span>
            <span>Drag · Click Center to Open</span>
            <span>{String(ARTISTS_SHOWCASE.length).padStart(2, '0')}</span>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 4. UNIVERSO / EDITORIAL STUDIO COLLAGE                               */}
      {/* ==================================================================== */}
      <section id="universe" className="relative py-24 sm:py-32 bg-[#14110e] border-t border-white/10 overflow-hidden reveal-section">
        <div className="absolute -right-32 top-10 w-[440px] h-[440px] crimson-liquid-blob opacity-25 blur-xl animate-float-slow pointer-events-none" />

        <div className="relative max-w-[1280px] mx-auto px-5 sm:px-10 space-y-14">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-[#e09132] mb-2">
                02 / Workflow
              </p>
              <h2 className="font-display uppercase text-5xl sm:text-7xl lg:text-8xl leading-[0.88] text-white">
                Studio Universe
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-white/65 max-w-sm leading-relaxed">
              Every branch, stem take, lyric revision, and pull request stays organized inside one version-controlled creative universe.
            </p>
          </div>

          {/* Asymmetrical Editorial Collage Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
            {/* Large Hero Collage Card */}
            <div className="md:col-span-7 relative rounded-2xl overflow-hidden min-h-[340px] border border-white/10 group">
              <img
                src="/images/hero_studio.jpg"
                alt="FriendJam Studio Collaboration"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 space-y-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#e09132]">
                  <GitBranch className="w-3.5 h-3.5" /> Non-Destructive Version Control
                </span>
                <h3 className="font-display uppercase text-3xl sm:text-5xl text-white leading-[0.95]">
                  Branch &amp; Merge Every Take
                </h3>
                <p className="text-xs text-white/75 max-w-md">
                  Spin up harmony or solo branches without overwriting the approved mix on main. Review audio &amp; lyric diffs before merging.
                </p>
              </div>
            </div>

            {/* Right Stacked Editorial Feature Tiles */}
            <div className="md:col-span-5 grid grid-cols-1 gap-5">
              <div className="rounded-2xl p-6 bg-gradient-to-br from-[#26140b] via-[#18100c] to-[#0f0c0a] border border-[#e09132]/25 flex flex-col justify-between space-y-4">
                <Disc3 className="w-6 h-6 text-[#e09132]" />
                <div>
                  <h3 className="font-display uppercase text-2xl sm:text-3xl text-white tracking-wide">
                    Multitrack Stems &amp; A/B
                  </h3>
                  <p className="text-xs text-white/70 mt-1.5 leading-relaxed">
                    Mute, solo, stereo pan, A/B take switching, and direct stereo WAV mixdown export right in the browser.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-5">
                <div className="rounded-2xl p-5 bg-[#f3ede3] text-[#111113] flex flex-col justify-between space-y-4">
                  <FileText className="w-5 h-5 text-[#7d4018]" />
                  <div>
                    <h3 className="font-display uppercase text-xl leading-tight">Live Lyrics</h3>
                    <p className="text-[11px] text-[#444] mt-1 leading-snug">
                      Presence cursors, autosave &amp; 3-way conflict resolution.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl p-5 bg-[#1c1713] border border-white/10 text-white flex flex-col justify-between space-y-4">
                  <GitPullRequest className="w-5 h-5 text-[#e09132]" />
                  <div>
                    <h3 className="font-display uppercase text-xl leading-tight">Pull Requests</h3>
                    <p className="text-[11px] text-white/65 mt-1 leading-snug">
                      Review diffs, request collabs, and fork public repos.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 5. PUBLIC SONG REPOSITORIES & DISCOVERY                              */}
      {/* ==================================================================== */}
      <section id="projects" className="relative py-24 sm:py-32 bg-[#0e0c0a] border-t border-white/10 reveal-section">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-10 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-[#e09132] mb-2">
                03 / Open Catalog
              </p>
              <h2 className="font-display uppercase text-5xl sm:text-7xl leading-[0.88] text-white">
                Public Repos
              </h2>
            </div>
            <button
              onClick={() => navigateTo('/login')}
              className="text-xs font-mono uppercase tracking-[0.2em] text-white/80 hover:text-[#e09132] inline-flex items-center gap-2 transition-colors cursor-pointer self-start sm:self-auto"
            >
              <span>Open Full Studio</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Sleek Dark Matching Filter Bar */}
          <div className="flex flex-wrap items-center gap-2.5 bg-[#181411] p-3 rounded-2xl border border-white/10 text-xs">
            <div className="relative flex-1 min-w-[190px]">
              <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filterQ}
                onChange={e => setFilterQ(e.target.value)}
                placeholder="Search songs, artists, instruments..."
                className="w-full pl-9 pr-3 py-2 bg-[#0e0c0a] border border-white/10 focus:border-[#e09132] rounded-xl text-white placeholder-white/40 outline-none"
              />
            </div>

            <select
              value={filterInst}
              onChange={e => setFilterInst(e.target.value)}
              className="px-3 py-2 bg-[#0e0c0a] border border-white/10 rounded-xl font-mono text-[11px] text-white/85 outline-none"
            >
              <option value="all">All Instruments</option>
              {facets.instruments.map(i => <option key={i} value={i}>{i}</option>)}
            </select>

            <select
              value={filterGenre}
              onChange={e => setFilterGenre(e.target.value)}
              className="px-3 py-2 bg-[#0e0c0a] border border-white/10 rounded-xl font-mono text-[11px] text-white/85 outline-none"
            >
              <option value="all">All Genres</option>
              {facets.genres.map(g => <option key={g} value={g}>{g}</option>)}
            </select>

            <select
              value={filterKey}
              onChange={e => setFilterKey(e.target.value)}
              className="px-3 py-2 bg-[#0e0c0a] border border-white/10 rounded-xl font-mono text-[11px] text-white/85 outline-none"
            >
              <option value="all">All Keys</option>
              {facets.keys.map(k => <option key={k} value={k}>{k}</option>)}
            </select>

            <label className="inline-flex items-center gap-2 px-2 cursor-pointer select-none font-mono text-[11px] text-white/80">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={e => setOpenOnly(e.target.checked)}
                className="accent-[#e09132]"
              />
              <span>Open to Collab</span>
            </label>
          </div>

          {/* Repository Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {publicRepos.slice(0, 6).map(repo => {
              const isPlaying = playingRepoId === repo._id;
              return (
                <article
                  key={repo._id}
                  onClick={() => navigateTo(`/u/${repo.owner?.username || 'vikash'}`)}
                  data-cursor="OPEN"
                  className="group p-5 rounded-2xl bg-[#171310] border border-white/10 hover:border-[#e09132]/60 transition-all flex flex-col justify-between space-y-4 cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-display uppercase text-xl tracking-wide text-white leading-tight group-hover:text-[#f3ede3]">
                          {repo.name}
                        </h3>
                        <p className="font-mono text-[11px] text-[#e09132] mt-0.5">
                          @{repo.owner?.username} • View Musician Repos
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => togglePreviewAudio(e, repo._id, repo.previewAudioUrl)}
                        disabled={!repo.previewAudioUrl}
                        data-cursor={repo.previewAudioUrl ? (isPlaying ? 'PAUSE' : 'PLAY') : ''}
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all ${
                          !repo.previewAudioUrl
                            ? 'bg-white/5 text-white/25 cursor-not-allowed'
                            : isPlaying
                              ? 'bg-[#e09132] text-white shadow-[0_0_24px_rgba(224, 145, 50,0.65)]'
                              : 'bg-white text-black hover:bg-[#e09132] hover:text-white'
                        }`}
                        title={repo.previewAudioUrl ? 'Play demo preview' : 'No demo audio uploaded'}
                      >
                        {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                      </button>
                    </div>

                    {repo.description && (
                      <p className="text-xs text-white/60 line-clamp-2 leading-relaxed">
                        {repo.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-white/55">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <Globe className="w-3 h-3" /> Public
                      </span>
                      <span>·</span>
                      <span>{repo.bpm} BPM</span>
                      <span>·</span>
                      <span>{repo.keySignature}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1"><Heart className="w-3 h-3" />{repo.starCount || 0}</span>
                      <span className="inline-flex items-center gap-1"><GitFork className="w-3 h-3" />{repo.forkCount || 0}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#0e0c0a] py-10 pb-28 px-5 sm:px-10">
        <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] font-mono uppercase tracking-[0.18em] text-white/50">
          <div className="flex items-center gap-2 text-white">
            <span className="font-display text-lg tracking-[0.12em]">FRIEND</span>
            <FriendJamEmblem className="w-6 h-4 text-[#e09132]" />
            <span className="font-display text-lg tracking-[0.12em]">JAM</span>
          </div>
          <span>© 2026 | Version Control For Musicians</span>
        </div>
      </footer>

      {/* ==================================================================== */}
      {/* FLOATING BOTTOM-CENTER CIRCULAR MENU BUTTON (Santos Bravos Icon)     */}
      {/* ==================================================================== */}
      <button
        type="button"
        onClick={() => setMenuOpen(o => !o)}
        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        data-cursor={menuOpen ? 'CLOSE' : 'MENU'}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] w-14 h-14 rounded-full bg-[#f5f2ed] text-[#0f0c0a] hover:bg-[#e09132] hover:text-white shadow-[0_14px_40px_rgba(0,0,0,0.6)] flex items-center justify-center transition-all duration-300 hover:scale-105 cursor-pointer"
      >
        {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* ==================================================================== */}
      {/* FULL-SCREEN BLURRED NAVIGATION OVERLAY                               */}
      {/* ==================================================================== */}
      {menuOpen && (
        <div className="fixed inset-0 z-[80] bg-[#0e0c0a]/92 backdrop-blur-2xl flex flex-col items-center justify-center p-6 animate-editorial-reveal">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(224, 145, 50,0.18),transparent_55%)] pointer-events-none" />

          <nav className="relative z-10 flex flex-col items-center space-y-2 sm:space-y-3 text-center">
            {[
              { id: 'home', label: 'HOME', action: () => scrollToSection('home') },
              { id: 'artists', label: 'ARTISTS', action: () => scrollToSection('artists') },
              { id: 'universe', label: 'UNIVERSE', action: () => scrollToSection('universe') },
              { id: 'projects', label: 'REPOS', action: () => scrollToSection('projects') },
              { id: 'studio', label: 'ENTER STUDIO', action: () => navigateTo('/login') }
            ].map(item => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={item.action}
                  data-cursor="GO"
                  className={`font-display uppercase text-5xl sm:text-7xl lg:text-[84px] leading-[0.95] tracking-[0.02em] inline-flex items-center gap-4 transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'text-[#e09132] scale-105'
                      : 'text-white/90 hover:text-[#e09132] hover:scale-105'
                  }`}
                >
                  {isActive && <FriendJamEmblem className="w-8 h-6 text-[#e09132]" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="relative z-10 mt-10 flex flex-wrap items-center justify-center gap-4 font-mono text-[11px] uppercase tracking-[0.2em]">
            <button
              onClick={toggleHeroSound}
              className="px-4 py-2 rounded-full border border-white/20 text-white/80 hover:border-[#e09132] hover:text-white inline-flex items-center gap-2 cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-3.5 h-3.5 text-[#e09132]" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>Sound {soundOn ? 'On' : 'Off'}</span>
            </button>
            <button
              onClick={() => navigateTo('/signup')}
              className="px-5 py-2 rounded-full bg-[#e09132] text-white font-bold hover:bg-[#f0a648] cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* FULL-SCREEN CRIMSON ARTIST DETAIL MODAL                              */}
      {/* ==================================================================== */}
      {activeArtist && (
        <div className="fixed inset-0 z-[100] bg-[radial-gradient(circle_at_70%_30%,#5c2e13_0%,#2b150a_48%,#0f0805_100%)] text-white flex flex-col overflow-y-auto overflow-x-hidden animate-editorial-reveal">
          {/* Glossy liquid-metal crimson blob backdrop */}
          <div className="fixed right-[-80px] top-1/2 -translate-y-1/2 w-[380px] h-[380px] sm:w-[540px] sm:h-[540px] crimson-liquid-blob opacity-65 animate-float-slow pointer-events-none" />

          {/* Modal Top Bar */}
          <div className="relative z-10 px-5 sm:px-10 py-5 flex items-center justify-between border-b border-white/15 font-mono text-xs uppercase tracking-[0.2em]">
            <span className="font-bold text-white/95">{activeArtist.fullName}</span>
            <span className="text-white/70">
              {modalArtistIdx + 1} / {ARTISTS_SHOWCASE.length}
            </span>
            <button
              onClick={() => setModalArtistIdx(null)}
              data-cursor="CLOSE"
              className="inline-flex items-center gap-1.5 text-white hover:text-[#f3ede3] font-bold cursor-pointer"
            >
              <span>Close</span>
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Modal Body */}
          <div className="relative z-10 flex-1 max-w-[1320px] w-full mx-auto px-5 sm:px-10 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Vertical Thumbnail Rail */}
            <div className="lg:col-span-1 flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
              {ARTISTS_SHOWCASE.map((a, idx) => (
                <button
                  key={a.username}
                  type="button"
                  onClick={() => setModalArtistIdx(idx)}
                  className={`shrink-0 w-12 h-14 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                    idx === modalArtistIdx
                      ? 'border-white scale-105 shadow-[0_0_20px_rgba(255,255,255,0.35)]'
                      : 'border-white/20 opacity-50 hover:opacity-100'
                  }`}
                  title={a.fullName}
                >
                  <img src={a.image} alt={a.name} className={`w-full h-full object-cover ${a.cropBottom ? 'object-[50%_10%] scale-[1.25]' : 'object-center'}`} />
                </button>
              ))}
            </div>

            {/* Portrait Column */}
            <div className="lg:col-span-4">
              <div className="polaroid-card p-3 pb-4 rounded-[3px] max-w-sm mx-auto">
                <div className="aspect-[3/4] overflow-hidden bg-[radial-gradient(circle_at_40%_25%,#7d4018_0%,#2b150a_65%,#0f0805_100%)] relative">
                  <img
                    src={activeArtist.image}
                    alt={activeArtist.fullName}
                    className={`w-full h-full object-cover ${
                      activeArtist.cropBottom ? 'object-[50%_12%] scale-[1.28]' : 'object-center'
                    }`}
                  />
                  {activeArtist.cropBottom && (
                    <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#190d07] via-[#190d07]/90 to-transparent pointer-events-none" />
                  )}
                </div>
                <div className="pt-3 flex items-center justify-between text-[#111113] font-mono text-[10px] uppercase tracking-[0.16em]">
                  <span className="font-bold">@{activeArtist.username}</span>
                  <span>{activeArtist.origin}</span>
                </div>
              </div>
            </div>

            {/* Right Bio / Repos / Fun Fact Column */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.22em] text-white/75 mb-1">
                  {activeArtist.role}
                </p>
                <h2 className="font-display uppercase text-6xl sm:text-8xl lg:text-[108px] leading-[0.86] text-white tracking-[-0.02em]">
                  {activeArtist.name}
                </h2>
              </div>

              {/* Tabs: ( About ) | Repos | Fun fact */}
              <div className="flex flex-wrap items-center gap-5 font-mono text-xs uppercase tracking-[0.18em]">
                {[
                  { id: 'about', label: 'About' },
                  { id: 'repos', label: `Repos (${modalProfile?.repositories?.length ?? 0})` },
                  { id: 'funfact', label: 'Fun Fact' }
                ].map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setModalTab(t.id)}
                    className={`transition-colors cursor-pointer ${
                      modalTab === t.id ? 'text-white font-bold' : 'text-white/50 hover:text-white/85'
                    }`}
                  >
                    {modalTab === t.id ? `( ${t.label} )` : t.label}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div className="min-h-[130px] max-w-xl">
                {modalTab === 'about' && (
                  <p className="text-sm sm:text-base text-white/90 leading-relaxed">
                    {modalProfile?.user?.bio || activeArtist.bio}
                  </p>
                )}

                {modalTab === 'funfact' && (
                  <p className="font-editorial italic text-2xl sm:text-3xl text-[#f3ede3] leading-snug">
                    &ldquo;{activeArtist.funFact}&rdquo;
                  </p>
                )}

                {modalTab === 'repos' && (
                  <div className="space-y-2.5">
                    {modalLoading ? (
                      <p className="font-mono text-xs text-white/60">Loading public repositories...</p>
                    ) : (modalProfile?.repositories || []).length === 0 ? (
                      <p className="font-mono text-xs text-white/60">No public repositories published yet.</p>
                    ) : (
                      modalProfile.repositories.slice(0, 4).map(r => (
                        <div
                          key={r._id}
                          className="p-3 rounded-xl bg-black/30 border border-white/15 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-white truncate">{r.name}</div>
                            <div className="font-mono text-[10px] text-white/65">
                              {r.genre} · {r.bpm} BPM · {r.keySignature}
                            </div>
                          </div>
                          {r.previewAudioUrl && (
                            <button
                              type="button"
                              onClick={(e) => togglePreviewAudio(e, r._id, r.previewAudioUrl)}
                              className="w-8 h-8 rounded-full bg-white text-[#2b150a] hover:bg-[#f3ede3] flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              {modalPlayingId === r._id ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => navigateTo(`/u/${activeArtist.username}`)}
                  data-cursor="OPEN"
                  className="px-6 py-3 rounded-full bg-[#f3ede3] text-[#111113] hover:bg-white font-mono text-xs uppercase tracking-[0.18em] font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Music2 className="w-4 h-4" />
                  <span>View Full Portfolio</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setModalArtistIdx((modalArtistIdx + 1) % ARTISTS_SHOWCASE.length)}
                  className="px-5 py-3 rounded-full border border-white/25 text-white hover:bg-white/10 font-mono text-xs uppercase tracking-[0.18em] cursor-pointer"
                >
                  Next Artist →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hidden Real Audio Elements */}
      <audio ref={heroAudioRef} preload="none" />
      <audio
        ref={previewAudioRef}
        preload="none"
        onEnded={() => {
          setPlayingRepoId(null);
          setModalPlayingId(null);
        }}
      />
    </div>
  );
};
