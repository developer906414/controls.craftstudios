'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import {
  McBlockLogo,
  PlayerAvatar,
  McHouseIcon,
  McCompassIcon,
  McChestIcon,
  McCraftingIcon,
  McKeyIcon,
  McSearchIcon,
} from '@/components/ui/McIcons';

const NAV_ITEMS = [
  { href: '/', label: 'Home', icon: McHouseIcon, match: (p: string) => p === '/' },
  {
    href: '/explore',
    label: 'Explore',
    icon: McCompassIcon,
    match: (p: string) => p.startsWith('/explore') || p.startsWith('/controls'),
  },
  {
    href: '/categories',
    label: 'Categories',
    icon: McChestIcon,
    match: (p: string) => p.startsWith('/categories'),
  },
  {
    href: '/studio',
    label: 'Studio',
    icon: McCraftingIcon,
    match: (p: string) => p.startsWith('/studio'),
  },
] as const;

/** Deterministic cherry-petal configs (no SSR randomness). */
const PETALS = [
  { x: '4%', dur: 15, delay: -2, size: 15, o: 0.85 },
  { x: '12%', dur: 19, delay: -9, size: 12, o: 0.7 },
  { x: '18%', dur: 14, delay: -5, size: 18, o: 0.95 },
  { x: '26%', dur: 22, delay: -13, size: 11, o: 0.6 },
  { x: '33%', dur: 16, delay: -7, size: 16, o: 0.9 },
  { x: '41%', dur: 21, delay: -1, size: 13, o: 0.75 },
  { x: '48%', dur: 14, delay: -11, size: 19, o: 0.95 },
  { x: '55%', dur: 18, delay: -4, size: 12, o: 0.65 },
  { x: '62%', dur: 23, delay: -16, size: 15, o: 0.8 },
  { x: '69%', dur: 15, delay: -6, size: 17, o: 0.9 },
  { x: '76%', dur: 20, delay: -12, size: 12, o: 0.7 },
  { x: '84%', dur: 16, delay: -3, size: 18, o: 0.85 },
  { x: '91%', dur: 22, delay: -14, size: 11, o: 0.6 },
  { x: '97%', dur: 17, delay: -8, size: 14, o: 0.75 },
] as const;

function PetalRain() {
  return (
    <div className="petals" aria-hidden="true">
      {PETALS.map((p, i) => (
        <span
          key={i}
          className="petal"
          style={{
            ['--x' as string]: p.x,
            ['--dur' as string]: `${p.dur}s`,
            ['--delay' as string]: `${p.delay}s`,
            ['--po' as string]: p.o,
          }}
        >
          <svg
            width={p.size}
            height={p.size}
            viewBox="0 0 16 16"
            fill="none"
          >
            <path
              d="M8 1C5.2 3.4 3.5 6.2 4.2 9.4c.5 2.5 2.3 3.7 3.8 4.4 1.5-.7 3.3-1.9 3.8-4.4C12.5 6.2 10.8 3.4 8 1Z"
              fill="#ffc7dd"
              stroke="#ff9ec4"
              strokeWidth="1"
            />
            <path d="M8 3.5v8" stroke="#ff8fb8" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" />
          </svg>
        </span>
      ))}
    </div>
  );
}

export default function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const { user, profile, openAuthModal } = useApp();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  // Scroll-reveal: animate elements tagged with [data-reveal] as they enter the viewport
  useEffect(() => {
    const els = Array.from(document.querySelectorAll('[data-reveal]'));
    if (els.length === 0) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);

  const isStudioMode = pathname.startsWith('/studio');

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    setMobileSearchOpen(false);
    router.push(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore');
  };

  return (
    <div className="relative min-h-screen flex flex-col pb-safe-nav lg:pb-0">
      {/* Fixed animated GIF backdrop + readability scrim (below all content) */}
      <div className="site-bg-layer" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/site-bg.gif" alt="" draggable={false} decoding="async" />
      </div>
      <div className="site-bg-scrim" aria-hidden="true" />
      <PetalRain />
      {/* ── DESKTOP LEFT SIDEBAR (official launcher style) ───────────── */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 z-40 w-[228px] flex-col border-r border-[#26272f] bg-[#171820]/95 backdrop-blur-sm">
        {/* Wordmark */}
        <Link
          href="/"
          className="flex items-center px-5 pt-6 pb-5 group"
          aria-label="CS Control Browser — home"
        >
          <McBlockLogo className="h-14 w-auto shrink-0 drop-shadow-[0_6px_16px_rgba(168,85,247,0.4)] transition-transform duration-300 group-hover:scale-105" />
        </Link>

        {/* Nav */}
        <nav className="flex-1 px-3 space-y-1.5 overflow-y-auto" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            const isStudio = item.href === '/studio';
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex items-center gap-3 h-12 px-3 rounded-xl border text-[13px] font-extrabold uppercase tracking-wider transition-all duration-150 ${
                  active
                    ? 'bg-gradient-to-r from-[#2a3620] to-[#1e2026] text-[#8ee060] border-[#3c8527] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_18px_rgba(60,133,39,0.25)]'
                    : 'text-slate-400 border-transparent hover:text-white hover:bg-[#1e2029] hover:border-[#2c2d36]'
                } ${isStudio && !active ? 'text-[#ffd94a]/90' : ''}`}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 h-7 w-1.5 rounded-r bg-gradient-to-b from-[#8ee060] to-[#3c8527]" />
                )}
                <Icon className="w-5 h-5 shrink-0 nav-icon-wiggle" />
                <span className="truncate">{item.label}</span>
                {isStudio && (
                  <span className="ml-auto px-1.5 py-0.5 text-[9px] font-black bg-[#3c2a05] text-[#ffd94a] border border-[#8a5505] rounded">
                    NEW
                  </span>
                )}
              </Link>
            );
          })}

          <div className="pt-4 pb-1 px-3">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
              Launcher Ecosystem
            </p>
          </div>
          <a
            href="/api/v1/controls"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 h-11 px-3 rounded-xl text-[11px] font-mono text-[#4aedd9]/90 border border-transparent hover:border-[#14312e] hover:bg-[#12181a] transition-colors"
          >
            <span className="w-2 h-2 rounded-none bg-[#4aedd9] animate-pulse" />
            GET /api/v1/controls
          </a>
        </nav>

        {/* Account panel */}
        <div className="p-3 border-t border-[#26272f]">
          {user ? (
            <Link
              href="/profile"
              className="flex items-center gap-3 p-2.5 rounded-xl bg-[#1d1e26] border border-[#2c2d36] hover:border-[#3c8527] transition-colors"
            >
              <PlayerAvatar
                username={profile?.username}
                displayName={profile?.display_name}
                avatarUrl={profile?.avatar_url}
                sizeClass="w-10 h-10"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-extrabold text-white truncate">
                  {profile?.display_name || 'Player'}
                </span>
                <span className="block text-[10px] font-mono text-[#4aedd9] truncate">
                  @{profile?.username || 'user'}
                </span>
              </span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="mc-btn-green mc-shine w-full h-12 text-xs uppercase tracking-wider"
            >
              <McKeyIcon className="w-5 h-5" />
              <span>Sign In to CS Launcher</span>
            </button>
          )}
          <p className="mt-3 text-center text-[9px] uppercase tracking-[0.22em] text-slate-600">
            CS Controls Browser v2
          </p>
        </div>
      </aside>

      {/* ── TOP BAR ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 bg-[#171820]/90 backdrop-blur-md border-b border-[#26272f]">
        <div className="lg:pl-[228px]">
          <div className="max-w-[1400px] mx-auto px-3 sm:px-5 h-14 sm:h-16 flex items-center gap-2 sm:gap-4">
            {/* Mobile wordmark */}
            <Link
              href="/"
              className="lg:hidden flex items-center shrink-0"
              aria-label="CS Control Browser — home"
            >
              <McBlockLogo className="h-10 w-auto" />
            </Link>

            {/* Breadcrumb-ish status (desktop) */}
            <div className="hidden lg:flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 select-none">
              <span className="w-2 h-2 bg-[#6cc349] mc-live-dot" />
              {isStudioMode ? 'Panel B · Developer Studio' : 'Panel A · Controls Marketplace'}
            </div>

            <div className="flex-1" />

            {/* Search (desktop / tablet) */}
            <form onSubmit={handleQuickSearch} className="hidden md:flex items-center">
              <div className="relative">
                <input
                  type="search"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Search control packs…"
                  aria-label="Search control packs"
                  className="mc-slot h-10 w-44 xl:w-64 pl-9 pr-3 text-xs"
                />
                <McSearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </form>

            {/* Mobile search toggle */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label="Toggle search"
              className="md:hidden mc-btn-stone w-10 h-10 !rounded-lg"
            >
              {mobileSearchOpen ? <X className="w-4 h-4" /> : <McSearchIcon className="w-4 h-4" />}
            </button>

            {/* Studio quick action (mobile) */}
            <Link
              href="/studio"
              aria-label="Open Developer Studio"
              className="md:hidden mc-btn-gold w-10 h-10 !rounded-lg"
            >
              <McCraftingIcon className="w-4 h-4" />
            </Link>

            {/* Account (tablet+) */}
            {user ? (
              <Link
                href="/profile"
                className="hidden sm:flex items-center gap-2 h-10 pl-1.5 pr-3 rounded-xl bg-[#1d1e26] border border-[#2c2d36] hover:border-[#3c8527] transition-colors"
              >
                <PlayerAvatar
                  username={profile?.username}
                  displayName={profile?.display_name}
                  avatarUrl={profile?.avatar_url}
                  sizeClass="w-7 h-7"
                />
                <span className="hidden xl:inline text-xs font-extrabold text-white max-w-[120px] truncate">
                  {profile?.display_name || 'Account'}
                </span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="hidden sm:inline-flex mc-btn-green h-10 px-4 text-xs uppercase tracking-wider"
              >
                <McKeyIcon className="w-4 h-4" />
                <span>Sign In</span>
              </button>
            )}
          </div>

          {/* Mobile search drawer */}
          {mobileSearchOpen && (
            <form
              onSubmit={handleQuickSearch}
              className="md:hidden px-3 pb-3 pt-1 bg-[#171820] border-t border-[#26272f] flex gap-2"
            >
              <input
                type="search"
                autoFocus
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Search Minecraft control packs…"
                aria-label="Search Minecraft control packs"
                className="mc-slot flex-1 h-11 px-3 text-sm min-w-0"
              />
              <button type="submit" className="mc-btn-green h-11 px-4 text-xs uppercase shrink-0">
                Find
              </button>
            </form>
          )}
        </div>
      </header>

      {/* ── LAUNCHER TICKER ───────────────────────────────────── */}
      <div className="hidden md:flex h-8 items-stretch border-b border-[#26272f] bg-[#101117]/80 backdrop-blur-md">
        <div className="lg:pl-[228px] w-full flex items-center mc-marquee text-[9.5px] font-black uppercase tracking-[0.22em] text-slate-500 select-none">
          <div className="mc-marquee-track">
            {[0, 1].map((copy) => (
              <span key={copy} aria-hidden={copy === 1}>
                Free downloads <span className="text-[#6cc349]">◆</span> No
                account required to browse{' '}
                <span className="text-[#ffd94a]">◆</span> Publish your own HUD
                in Developer Studio{' '}
                <span className="text-[#4aedd9]">◆</span> Auto-synced with CS
                Launcher <span className="text-[#ff9ec4]">◆</span> Rate &amp;
                review control packs <span className="text-[#6cc349]">◆</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ── MAIN + FOOTER ─────────────────────────────────────── */}
      <div className="flex-1 lg:pl-[228px] flex flex-col">
        <main className="flex-1 w-full">{children}</main>

        <footer className="mt-14 border-t border-[#26272f] bg-[#15161d]/80 backdrop-blur-md">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8 grid grid-cols-2 sm:grid-cols-4 gap-6 text-xs text-slate-400">
            <div className="col-span-2 sm:col-span-1">
              <div className="flex items-center">
                <McBlockLogo className="h-12 w-auto" />
              </div>
              <p className="mt-2 leading-relaxed">
                The Minecraft control-pack marketplace for CS Launcher. Download pro
                layouts, rate packs, and publish your own in Developer Studio.
              </p>
            </div>
            <nav aria-label="Marketplace">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#6cc349] mb-2">
                Marketplace
              </p>
              <ul className="space-y-1.5">
                <li><Link href="/explore" className="hover:text-white">Explore Controls</Link></li>
                <li><Link href="/explore?sort=rating" className="hover:text-white">Highest Rated</Link></li>
                <li><Link href="/categories" className="hover:text-white">Categories</Link></li>
              </ul>
            </nav>
            <nav aria-label="Creators">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ffd94a] mb-2">
                Creators
              </p>
              <ul className="space-y-1.5">
                <li><Link href="/studio" className="hover:text-white">Developer Studio</Link></li>
                <li><Link href="/studio?tab=upload" className="hover:text-white">Upload Control Pack</Link></li>
                <li><Link href="/profile" className="hover:text-white">Profile &amp; Settings</Link></li>
              </ul>
            </nav>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#4aedd9] mb-2">
                Launcher API
              </p>
              <a
                href="/api/v1/controls"
                target="_blank"
                rel="noreferrer"
                className="font-mono text-[#4aedd9] hover:underline break-all"
              >
                GET /api/v1/controls
              </a>
              <p className="mt-2 text-[10px] text-slate-500">
                Synced with CS Launcher &amp; permanent hybrid CDN storage.
              </p>
            </div>
          </div>
          <div className="border-t border-[#1f2028]">
            <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-10 flex items-center justify-between text-[10px] text-slate-600">
              <span>CS Controls Browser — community marketplace &amp; creator portal</span>
              <span className="hidden sm:inline">Not affiliated with Mojang or Microsoft.</span>
            </div>
          </div>
        </footer>
      </div>

      {/* ── MOBILE BOTTOM NAV ───────────────────────────────── */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#15161d]/95 backdrop-blur-md border-t border-[#26272f]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            const isStudio = item.href === '/studio';
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`group flex flex-col items-center justify-center gap-0.5 min-w-0 transition-colors ${
                  active
                    ? isStudio
                      ? 'text-[#ffd94a] bg-[#241f10]'
                      : 'text-[#8ee060] bg-[#1a2314]'
                    : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0 nav-icon-wiggle" />
                <span className="text-[9px] font-black uppercase tracking-wider">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

    </div>
  );
}
