import React, { useState, useEffect } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { api } from '../services/api';

export const LandingPage = ({ onNavigate }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [publicRepos, setPublicRepos] = useState([]);

  useEffect(() => {
    api.discoverPublic()
      .then(data => setPublicRepos(data.repositories || []))
      .catch(() => {});
  }, []);

  const navigateTo = (path) => {
    setMobileMenuOpen(false);
    if (onNavigate) onNavigate(path);
    else window.location.href = path;
  };

  const featuredArtists = [
    { name: 'Arjun Mehta', username: 'arjun-drums', role: 'Drums & Percussion', image: '/images/arjun.jpg' },
    { name: 'Neha Sharma', username: 'neha', role: 'Vocalist & Producer', image: '/images/neha.jpg' },
    { name: 'Rohan Verma', username: 'rohan', role: 'Bass & Arrangement', image: '/images/rohan.jpg' }
  ];

  return (
    <div className="min-h-screen bg-[#f3e9dc] text-[#5c4034] font-sans antialiased selection:bg-[#5c4034] selection:text-[#f3e9dc] pt-4 pb-16">
      {/* Navbar */}
      <div className="max-w-[1160px] mx-auto px-4 sm:px-8">
        <header className="w-full bg-[#5c4034] text-[#f3e9dc] rounded-2xl px-6 py-3.5 flex items-center justify-between shadow-md">
          <button
            onClick={() => navigateTo('/')}
            className="text-lg font-bold tracking-tight text-[#f3e9dc] cursor-pointer"
          >
            FriendJam.
          </button>

          <nav className="hidden md:flex items-center space-x-8 text-sm font-medium">
            <a href="#features" className="text-[#f3e9dc]/85 hover:text-white transition-colors">
              Features
            </a>
            <a href="#artists" className="text-[#f3e9dc]/85 hover:text-white transition-colors">
              Artists
            </a>
            <a href="#projects" className="text-[#f3e9dc]/85 hover:text-white transition-colors">
              Projects
            </a>
          </nav>

          <div className="hidden md:flex items-center space-x-4">
            <button
              onClick={() => navigateTo('/login')}
              className="text-sm font-medium text-[#f3e9dc]/90 hover:text-white transition-colors cursor-pointer"
            >
              Log in
            </button>
            <button
              onClick={() => navigateTo('/signup')}
              className="bg-[#f3e9dc] hover:bg-white text-[#5c4034] font-bold text-sm px-4 py-2 rounded-xl transition-colors cursor-pointer"
            >
              Sign Up
            </button>
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-1 text-[#f3e9dc]"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        {mobileMenuOpen && (
          <div className="md:hidden mt-2 bg-[#5c4034] text-[#f3e9dc] rounded-2xl px-6 py-4 space-y-3 shadow-lg">
            <a href="#features" onClick={() => setMobileMenuOpen(false)} className="block text-sm py-1">Features</a>
            <a href="#artists" onClick={() => setMobileMenuOpen(false)} className="block text-sm py-1">Artists</a>
            <a href="#projects" onClick={() => setMobileMenuOpen(false)} className="block text-sm py-1">Projects</a>
            <div className="pt-2 border-t border-[#f3e9dc]/20 flex space-x-3">
              <button onClick={() => navigateTo('/login')} className="flex-1 py-2 text-xs font-semibold border border-[#f3e9dc]/30 rounded-xl">Log in</button>
              <button onClick={() => navigateTo('/signup')} className="flex-1 py-2 text-xs font-bold bg-[#f3e9dc] text-[#5c4034] rounded-xl">Sign Up</button>
            </div>
          </div>
        )}
      </div>

      {/* Hero with clean studio image (no overlaid icons/text) */}
      <section className="max-w-[1160px] mx-auto px-4 sm:px-8 pt-12 sm:pt-16 pb-14 sm:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-[#5c4034] leading-[1.08]">
              Version control for musicians.
            </h1>

            <p className="text-base sm:text-lg text-[#6e5a4a] leading-relaxed max-w-md">
              Branch songs, collaborate on lyrics in real time, compare takes, and merge stems without losing a single recording.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => navigateTo('/signup')}
                className="bg-[#5c4034] hover:bg-[#4a3329] text-[#f3e9dc] font-bold text-sm px-6 py-3 rounded-xl inline-flex items-center space-x-2 transition-colors shadow-sm cursor-pointer"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => navigateTo('/login')}
                className="border border-[#5c4034] hover:bg-[#5c4034]/10 text-[#5c4034] font-semibold text-sm px-6 py-3 rounded-xl transition-colors cursor-pointer"
              >
                Try Demo
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-3xl overflow-hidden border border-[#dfd3c3] shadow-lg aspect-[16/11] bg-[#e8dcce]">
              <img
                src="/images/hero_studio.jpg"
                alt="Musicians collaborating in recording studio"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="features" className="border-y border-[#5c4034]/15 py-12 bg-[#ebdccb]/40">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="p-5 rounded-2xl bg-white/85 border border-[#dfd3c3] space-y-1.5">
            <h3 className="text-base font-bold text-[#5c4034]">Branch & Merge</h3>
            <p className="text-xs text-[#6e5a4a] leading-relaxed">
              Test vocal harmonies or guitar takes on separate branches and review diffs before merging to main.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-white/85 border border-[#dfd3c3] space-y-1.5">
            <h3 className="text-base font-bold text-[#5c4034]">Multitrack Stems</h3>
            <p className="text-xs text-[#6e5a4a] leading-relaxed">
              Mix stems with mute, solo, stereo pan, A/B take switching, and direct WAV mixdown export.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-white/85 border border-[#dfd3c3] space-y-1.5">
            <h3 className="text-base font-bold text-[#5c4034]">Live Lyrics</h3>
            <p className="text-xs text-[#6e5a4a] leading-relaxed">
              Co-write lyrics simultaneously with presence indicators, autosave, and 3-way conflict resolution.
            </p>
          </div>
        </div>
      </section>

      {/* Featured Artists (clean local photos, no overlaid icons) */}
      <section id="artists" className="max-w-[1160px] mx-auto px-4 sm:px-8 pt-14 pb-6">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#5c4034] mb-6">
          Artists
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {featuredArtists.map(artist => (
            <button
              key={artist.username}
              onClick={() => navigateTo(`/u/${artist.username}`)}
              className="text-left group rounded-2xl overflow-hidden bg-white border border-[#dfd3c3] hover:border-[#5c4034]/50 transition-colors cursor-pointer"
            >
              <div className="aspect-[16/10] overflow-hidden bg-[#e8dcce]">
                <img
                  src={artist.image}
                  alt={artist.name}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-4">
                <h3 className="font-bold text-base text-[#5c4034]">{artist.name}</h3>
                <p className="text-xs text-[#6e5a4a] mt-0.5">{artist.role}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Public Projects from Live Backend */}
      <section id="projects" className="max-w-[1160px] mx-auto px-4 sm:px-8 py-12">
        <div className="flex items-end justify-between gap-4 mb-6">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#5c4034]">
            Public Song Repositories
          </h2>
          <button
            onClick={() => navigateTo('/login')}
            className="text-sm font-bold text-[#5c4034] hover:underline cursor-pointer"
          >
            Open Studio
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {publicRepos.slice(0, 6).map(repo => (
            <button
              key={repo._id}
              onClick={() => navigateTo(`/u/${repo.owner?.username || 'vikash'}`)}
              className="text-left p-5 rounded-2xl bg-white border border-[#dfd3c3] hover:border-[#5c4034]/50 transition-colors space-y-2 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-base text-[#5c4034] truncate">{repo.name}</h3>
                <span className="text-[10px] font-mono text-[#816a5d] shrink-0">{repo.bpm} BPM</span>
              </div>
              {repo.description && (
                <p className="text-xs text-[#6e5a4a] line-clamp-2 leading-relaxed">{repo.description}</p>
              )}
              <div className="text-[11px] font-mono text-[#816a5d] pt-1">
                @{repo.owner?.username} • {repo.genre} • {repo.keySignature}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="max-w-[1160px] mx-auto px-4 sm:px-8 pt-2">
        <div className="w-full bg-[#5c4034] text-[#f3e9dc] rounded-2xl px-6 py-4 flex flex-col sm:flex-row items-center justify-between text-xs">
          <span className="font-bold text-sm">FriendJam.</span>
          <span className="text-[#f3e9dc]/75">© 2026 FriendJam</span>
        </div>
      </footer>
    </div>
  );
};
