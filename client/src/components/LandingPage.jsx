import React, { useState } from 'react';
import { 
  ArrowRight, 
  ArrowUpRight, 
  Users, 
  Music, 
  Layers, 
  Search, 
  Menu, 
  X 
} from 'lucide-react';

export const LandingPage = ({ onNavigate }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const navigateTo = (path) => {
    setMobileMenuOpen(false);
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.href = path;
    }
  };

  const communityAvatars = [
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&h=120&q=80',
    'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=120&h=120&q=80',
    'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=120&h=120&q=80',
  ];

  const featuredArtists = [
    {
      name: 'Arjun Mehta',
      role: 'Producer • Guitarist',
      genre: 'Indie Folk / Rock',
      image: '/images/arjun.jpg',
      fallbackImage: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80'
    },
    {
      name: 'Neha Sharma',
      role: 'Vocalist • Songwriter',
      genre: 'Pop / Soul',
      image: '/images/neha.jpg',
      fallbackImage: 'https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=800&q=80'
    },
    {
      name: 'Rohan Verma',
      role: 'Beatmaker • Producer',
      genre: 'Synthwave / Lo-Fi',
      image: '/images/rohan.jpg',
      fallbackImage: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=800&q=80'
    }
  ];

  const filteredArtists = featuredArtists.filter(artist =>
    artist.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    artist.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
    artist.genre.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#f3e9dc] text-[#5c4034] font-sans antialiased selection:bg-[#5c4034] selection:text-[#f3e9dc] pt-3 sm:pt-5 pb-16">
      
      {/* ========================================================================= */}
      {/* 1. FLOATING PILL NAVBAR (Exact match to reference screenshot)             */}
      {/* ========================================================================= */}
      <div className="max-w-[1240px] mx-auto px-4 sm:px-8">
        <header className="w-full bg-[#5c4034] text-[#f3e9dc] rounded-2xl sm:rounded-2xl px-5 sm:px-7 py-3.5 sm:py-4 flex items-center justify-between shadow-lg">
          
          {/* Left: yourbrand. style */}
          <button 
            onClick={() => navigateTo('/')}
            className="flex items-center space-x-2 text-left cursor-pointer group"
          >
            <span className="text-lg sm:text-xl font-bold tracking-tight text-[#f3e9dc] font-sans">
              FriendJam.
            </span>
          </button>

          {/* Center/Right Navigation Links */}
          <nav className="hidden md:flex items-center space-x-8 text-sm font-medium">
            <a 
              href="#how-it-works" 
              className="text-[#f3e9dc]/90 hover:text-white transition-colors"
            >
              Home
            </a>
            <a 
              href="#how-it-works" 
              className="text-[#f3e9dc]/90 hover:text-white transition-colors"
            >
              About
            </a>
            <a 
              href="#featured-artists" 
              className="text-[#f3e9dc]/90 hover:text-white transition-colors"
            >
              Projects
            </a>
            <button
              onClick={() => setSearchModalOpen(true)}
              className="text-[#f3e9dc]/90 hover:text-white transition-colors cursor-pointer flex items-center space-x-1"
            >
              <Search className="w-4 h-4 stroke-[2]" />
            </button>
          </nav>

          {/* Right Controls */}
          <div className="hidden md:flex items-center space-x-4">
            <button
              onClick={() => navigateTo('/login')}
              className="text-xs sm:text-sm font-medium text-[#f3e9dc]/90 hover:text-white transition-colors cursor-pointer"
            >
              Log in
            </button>

            <button
              onClick={() => navigateTo('/signup')}
              className="bg-[#f3e9dc] hover:bg-[#ffffff] text-[#5c4034] font-bold text-xs sm:text-sm px-4 sm:px-5 py-2 rounded-xl transition-all cursor-pointer shadow-sm"
            >
              Sign Up
            </button>
          </div>

          {/* Mobile menu toggle */}
          <div className="flex md:hidden items-center space-x-3">
            <button
              onClick={() => setSearchModalOpen(true)}
              className="p-1 text-[#f3e9dc]"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-1 text-[#f3e9dc]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

        </header>

        {/* Mobile dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-2 bg-[#5c4034] text-[#f3e9dc] rounded-2xl px-6 py-4 space-y-3 shadow-xl">
            <a 
              href="#how-it-works" 
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm text-[#f3e9dc] font-medium py-1"
            >
              Home
            </a>
            <a 
              href="#how-it-works" 
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm text-[#f3e9dc] font-medium py-1"
            >
              About
            </a>
            <a 
              href="#featured-artists" 
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm text-[#f3e9dc] font-medium py-1"
            >
              Projects
            </a>
            <div className="pt-2 border-t border-[#f3e9dc]/20 flex items-center space-x-3">
              <button
                onClick={() => navigateTo('/login')}
                className="flex-1 py-2 text-center text-xs font-semibold border border-[#f3e9dc]/30 rounded-xl text-[#f3e9dc]"
              >
                Log in
              </button>
              <button
                onClick={() => navigateTo('/signup')}
                className="flex-1 py-2 text-center text-xs font-bold bg-[#f3e9dc] text-[#5c4034] rounded-xl"
              >
                Sign Up
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 2. HERO SECTION (Exact Typography & Buttons from screenshot)              */}
      {/* ========================================================================= */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-8 pt-12 sm:pt-16 pb-12 sm:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* Left Hero Column */}
          <div className="lg:col-span-6 space-y-4">
            
            {/* Overline tag from screenshot: SIMPLE. MODERN. TIMELESS. */}
            <p className="text-xs sm:text-sm font-mono font-bold tracking-widest text-[#a67c52] uppercase">
              SIMPLE. MODERN. TIMELESS.
            </p>

            {/* Headline from screenshot: Build something beautiful. */}
            <h1 className="text-4xl sm:text-5xl lg:text-[58px] font-extrabold tracking-tight text-[#5c4034] leading-[1.08]">
              Build something <br />
              beautiful.
            </h1>

            {/* Subheading from screenshot: A warm, minimal design with a premium feel. */}
            <p className="text-base sm:text-lg text-[#6e5a4a] leading-relaxed max-w-[440px] font-normal pt-1">
              A warm, minimal design with a premium feel. Find musicians, compose stems, and bring your ideas to life.
            </p>

            {/* CTA Buttons: [Get Started ->] and [Explore] */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                onClick={() => navigateTo('/signup')}
                className="bg-[#5c4034] hover:bg-[#4a3329] active:scale-[0.98] text-[#f3e9dc] font-bold text-sm px-6 py-3 rounded-xl flex items-center space-x-2 transition-all shadow-md cursor-pointer"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </button>

              <a
                href="#featured-artists"
                className="border border-[#5c4034] hover:bg-[#5c4034]/10 bg-transparent text-[#5c4034] font-medium text-sm px-6 py-3 rounded-xl transition-all cursor-pointer"
              >
                Explore
              </a>
            </div>

            {/* Avatars Stack & Community Text */}
            <div className="flex items-center space-x-3 pt-4">
              <div className="flex -space-x-1.5 overflow-hidden">
                {communityAvatars.map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt="Musician"
                    className="inline-block h-8 w-8 rounded-full ring-2 ring-[#f3e9dc] object-cover"
                  />
                ))}
              </div>
              <p className="text-xs text-[#816a5d] font-normal leading-snug">
                Join a growing community <br />
                of artists, producers and songwriters.
              </p>
            </div>

          </div>

          {/* Right Hero Column */}
          <div className="lg:col-span-6">
            <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-[#5c4034]/10 border-2 border-[#5c4034]/20 shadow-xl aspect-[16/11] w-full">
              <img
                src="/images/hero_studio.jpg"
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=1600&q=80';
                }}
                alt="Musicians collaborating in music recording studio"
                className="w-full h-full object-cover filter contrast-[1.03] sepia-[0.1]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#5c4034]/40 via-transparent to-transparent pointer-events-none" />
            </div>
          </div>

        </div>
      </section>

      {/* ========================================================================= */}
      {/* 3. THREE-COLUMN FEATURE STRIP                                             */}
      {/* ========================================================================= */}
      <section id="how-it-works" className="border-y border-[#5c4034]/15 py-10 sm:py-12 bg-[#ebdccb]/40">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            {/* Title on the left */}
            <div className="lg:col-span-4 space-y-1">
              <p className="text-xs font-mono font-bold tracking-wider text-[#a67c52] uppercase">
                WHY FRIENDJAM
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#5c4034] leading-snug">
                Everything you need to create together.
              </h2>
            </div>

            {/* 3 Feature Items */}
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-5">
              
              {/* Feature 1 */}
              <div className="p-4 rounded-2xl bg-[#ffffff]/80 border border-[#dfd3c3] space-y-2 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-[#5c4034] text-[#f3e9dc] flex items-center justify-center">
                  <Users className="w-5 h-5 stroke-[2]" />
                </div>
                <h3 className="text-base font-bold text-[#5c4034]">Find Collaborators</h3>
                <p className="text-xs text-[#6e5a4a] leading-relaxed">
                  Connect with vocalists, producers, and multi-instrumentalists.
                </p>
              </div>

              {/* Feature 2 */}
              <div className="p-4 rounded-2xl bg-[#ffffff]/80 border border-[#dfd3c3] space-y-2 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-[#5c4034] text-[#f3e9dc] flex items-center justify-center">
                  <Music className="w-5 h-5 stroke-[2]" />
                </div>
                <h3 className="text-base font-bold text-[#5c4034]">Share Tracks</h3>
                <p className="text-xs text-[#6e5a4a] leading-relaxed">
                  Upload audio takes, get feedback, and audition multitrack stems.
                </p>
              </div>

              {/* Feature 3 */}
              <div className="p-4 rounded-2xl bg-[#ffffff]/80 border border-[#dfd3c3] space-y-2 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-[#5c4034] text-[#f3e9dc] flex items-center justify-center">
                  <Layers className="w-5 h-5 stroke-[2]" />
                </div>
                <h3 className="text-base font-bold text-[#5c4034]">Build Together</h3>
                <p className="text-xs text-[#6e5a4a] leading-relaxed">
                  Version-controlled branching with zero overwrite conflicts.
                </p>
              </div>

            </div>

          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 4. FEATURED ARTISTS & PROJECTS                                            */}
      {/* ========================================================================= */}
      <section id="featured-artists" className="max-w-[1240px] mx-auto px-4 sm:px-8 py-12 sm:py-16">
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono font-bold tracking-wider text-[#a67c52] uppercase">
                FEATURED WORKSPACES
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#5c4034] tracking-tight">
                Featured Creators on FriendJam
              </h2>
            </div>
            <button
              onClick={() => setSearchModalOpen(true)}
              className="text-sm font-bold text-[#5c4034] hover:text-[#4a3329] underline flex items-center space-x-1"
            >
              <span>Explore all projects</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {featuredArtists.map((artist, i) => (
              <div
                key={i}
                onClick={() => navigateTo('/signup')}
                className="group rounded-2xl overflow-hidden bg-white border border-[#dfd3c3] shadow-sm hover:shadow-md transition-all cursor-pointer"
              >
                <div className="aspect-[16/10] overflow-hidden relative">
                  <img
                    src={artist.image}
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = artist.fallbackImage;
                    }}
                    alt={artist.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#5c4034] text-[#f3e9dc] flex items-center justify-center opacity-90 group-hover:opacity-100 transition-opacity">
                    <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
                  </div>
                </div>
                <div className="p-4 space-y-1">
                  <h4 className="text-base font-bold text-[#5c4034]">
                    {artist.name}
                  </h4>
                  <p className="text-xs text-[#816a5d] font-medium">
                    {artist.role} • {artist.genre}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 5. FOOTER (Warm Espresso Pill)                                            */}
      {/* ========================================================================= */}
      <footer className="max-w-[1240px] mx-auto px-4 sm:px-8 pt-4">
        <div className="w-full bg-[#5c4034] text-[#f3e9dc] rounded-2xl px-6 py-5 flex flex-col sm:flex-row items-center justify-between text-xs space-y-2 sm:space-y-0 shadow-md">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-sm">FriendJam.</span>
            <span>•</span>
            <span className="text-[#f3e9dc]/80">Simple. Modern. Timeless.</span>
          </div>
          <div className="text-[#f3e9dc]/70">
            © 2026 FriendJam. All rights reserved.
          </div>
        </div>
      </footer>

      {/* ========================================================================= */}
      {/* 6. DISCOVER SEARCH MODAL                                                  */}
      {/* ========================================================================= */}
      {searchModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#5c4034]/60 backdrop-blur-sm flex items-start justify-center pt-24 px-4">
          <div className="bg-[#fbf7f2] rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-[#dfd3c3] space-y-4">
            
            <div className="flex items-center justify-between border-b border-[#dfd3c3] pb-3">
              <span className="text-sm font-bold text-[#5c4034]">Discover Creators & Stems</span>
              <button
                onClick={() => setSearchModalOpen(false)}
                className="text-[#5c4034] hover:text-[#4a3329] font-bold p-1"
              >
                ✕
              </button>
            </div>

            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, instrument, or genre..."
              className="studio-input w-full text-xs sm:text-sm"
            />

            <div className="max-h-60 overflow-y-auto space-y-2">
              {filteredArtists.length === 0 ? (
                <p className="text-xs text-[#816a5d] text-center py-4">No artists found</p>
              ) : (
                filteredArtists.map((artist, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      setSearchModalOpen(false);
                      navigateTo('/signup');
                    }}
                    className="flex items-center justify-between p-3 rounded-xl hover:bg-[#f3e9dc] cursor-pointer transition-all border border-transparent hover:border-[#dfd3c3]"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#5c4034]">{artist.name}</p>
                      <p className="text-[11px] text-[#816a5d]">{artist.role} • {artist.genre}</p>
                    </div>
                    <span className="text-xs font-bold text-[#5c4034]">Connect ➔</span>
                  </div>
                ))
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
