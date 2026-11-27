'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Clock,
  Crown,
  Download,
  Flame,
  Layers,
  Sparkles,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import {
  ControlCard,
  formatCompactNumber,
} from '@/components/marketplace/ControlCard';
import {
  CategoryPixelIcon,
  McStar,
  PlayerAvatar,
  RoleBadge,
  McCraftingIcon,
  McSearchIcon,
} from '@/components/ui/McIcons';
import type { MarketplaceHomePayload } from '@/lib/marketplace';
import { CATEGORY_METADATA } from '@/lib/types';

/** Animated count-up number, starts when scrolled into view. */
function CountUp({
  value,
  format,
}: {
  value: number;
  format: (n: number) => string;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = React.useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? value
      : 0
  );

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(value);
      return undefined;
    }
    let raf = 0;
    const duration = 1200;
    const start = { t: 0 };
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        io.disconnect();
        const tick = (t: number) => {
          if (!start.t) start.t = t;
          const p = Math.min(1, (t - start.t) / duration);
          const eased = 1 - Math.pow(2, -10 * p);
          setDisplay(Math.round(value * (p === 1 ? 1 : eased)));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);

  return <span ref={ref}>{format(display)}</span>;
}

export default function HomeView({ data }: { data: MarketplaceHomePayload }) {
  const router = useRouter();
  const { openProfilePopup } = useApp();
  const [searchTerm, setSearchTerm] = useState('');

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    if (q) {
      router.push(`/explore?q=${encodeURIComponent(q)}`);
    } else {
      router.push('/explore');
    }
  };

  return (
    <div className="w-full">
      {/* ── LAUNCHER-STYLE HERO (original key art, CSS-layered) ─ */}
      <section className="relative overflow-hidden border-b border-[#1c1d26] bg-transparent">
        {/* Original key art backdrop */}
        <div
          aria-hidden="true"
          className="absolute -inset-[8%] bg-cover bg-center sm:bg-[position:68%_center] mc-kenburns"
          style={{ backgroundImage: "url('/images/banner-cs-control-browser.jpg')" }}
        />
        {/* Readability gradients — deepest behind the wordmark, opening to the artwork on the right */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(13,13,20,0.97) 0%, rgba(13,13,20,0.92) 28%, rgba(13,13,20,0.62) 52%, rgba(13,13,20,0.12) 78%, rgba(13,13,20,0.0) 100%), linear-gradient(0deg, rgba(13,13,20,0.92) 0%, rgba(13,13,20,0.25) 30%, rgba(13,13,20,0.0) 55%)',
          }}
        />
        {/* Extra scrim on phones — the banner art is centered, so text needs more darkening */}
        <div
          aria-hidden="true"
          className="absolute inset-0 sm:hidden"
          style={{ background: 'rgba(13,13,20,0.55)' }}
        />
        {/* Twinkling stars, only over the darker left sky */}
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
          {[
            { top: '10%', left: '6%', delay: '0s', size: 3 },
            { top: '18%', left: '17%', delay: '0.8s', size: 2 },
            { top: '7%', left: '27%', delay: '1.6s', size: 2 },
            { top: '26%', left: '34%', delay: '0.4s', size: 3 },
            { top: '13%', left: '44%', delay: '2.1s', size: 2 },
            { top: '22%', left: '11%', delay: '1.2s', size: 2 },
          ].map((star, i) => (
            <span
              key={i}
              className="absolute bg-white mc-twinkle"
              style={{
                top: star.top,
                left: star.left,
                width: star.size,
                height: star.size,
                animationDelay: star.delay,
                boxShadow: '0 0 6px rgba(255,255,255,0.85)',
              }}
            />
          ))}
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 sm:pt-14 sm:pb-20">
          <div className="grid lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            <div className="lg:col-span-8">
              <div className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-md bg-[#15240f]/80 border border-[#3c8527] backdrop-blur-sm mb-5 mc-bob">
                <span className="w-2.5 h-2.5 bg-[#6cc349] animate-pulse" />
                <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-[0.16em] text-[#8ee060]">
                  CS Launcher Ecosystem
                </span>
              </div>

              <h1 className="sr-only">
                CS Control Browser — Minecraft Controls Marketplace & Studio
              </h1>

              <p className="mt-4 sm:mt-5 text-sm sm:text-base text-slate-200/95 leading-relaxed max-w-xl">
                The Minecraft control-pack marketplace. Grab pro PvP claws,
                clutch hotbars and tablet setups — or publish your own HUD
                layouts in Developer Studio and sync them straight into
                CS Launcher.
              </p>

              {/* Hero Search Bar */}
              <form
                onSubmit={handleHeroSearch}
                className="mt-6 flex flex-col sm:flex-row gap-2.5 max-w-xl"
              >
                <div className="relative flex-1 min-w-0">
                  <McSearchIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search PvP claw, water clutch, Bedwars..."
                    aria-label="Search control packs"
                    className="mc-slot w-full h-12 sm:h-[52px] pl-10 pr-4 text-sm rounded-xl"
                  />
                </div>
                <button
                  type="submit"
                  className="mc-btn-stone h-12 sm:h-[52px] px-6 text-xs sm:text-sm uppercase tracking-wider shrink-0"
                >
                  <McSearchIcon className="w-4 h-4" />
                  <span>Search</span>
                </button>
              </form>

              {/* Launcher PLAY-style actions */}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  href="/explore"
                  className="mc-btn-green mc-shine mc-play-btn h-14 sm:h-16 px-8 sm:px-10 text-base sm:text-xl uppercase tracking-widest"
                >
                  <Download className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.5} />
                  <span>Download</span>
                </Link>
                <Link
                  href="/studio"
                  className="mc-btn-gold h-14 sm:h-16 px-6 sm:px-8 text-xs sm:text-sm uppercase tracking-wider"
                >
                  <McCraftingIcon className="w-6 h-6" />
                  <span>Developer Studio</span>
                </Link>
              </div>

              <p className="mt-4 text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.2em] text-slate-500">
                Free downloads · No account required to browse
              </p>
            </div>

          </div>

          {/* Live Marketplace Telemetry Strip — 3 cards with real CC0 pixel-art icons */}
          <div className="mt-10 grid grid-cols-1 min-[430px]:grid-cols-3 gap-2.5 sm:gap-3.5 max-w-3xl">
            {[
              {
                label: 'Published Controls',
                value: data.stats.totalControls,
                format: (n: number) => n.toLocaleString(),
                icon: '/assets/items/book.png',
                tint: 'text-[#8ee060]',
              },
              {
                label: 'Total Downloads',
                value: data.stats.totalDownloads,
                format: (n: number) => formatCompactNumber(n),
                icon: '/assets/items/chest.png',
                tint: 'text-[#4aedd9]',
              },
              {
                label: 'Player Ratings',
                value: data.stats.totalReviews,
                format: (n: number) => n.toLocaleString(),
                icon: '/assets/items/gem.png',
                tint: 'text-[#ffd94a]',
              },
            ].map((stat, i) => (
              <div
                key={stat.label}
                data-reveal
                className="mc-panel p-3 sm:p-4 flex items-center gap-3 reveal"
                style={{ ['--reveal-delay' as string]: `${i * 120}ms` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={stat.icon}
                  alt=""
                  aria-hidden="true"
                  width={16}
                  height={16}
                  draggable={false}
                  className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 select-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
                  style={{ imageRendering: 'pixelated' }}
                />
                <span className="min-w-0">
                  <span className="block text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    {stat.label}
                  </span>
                  <span
                    className={`block text-lg sm:text-2xl font-black mt-0.5 ${stat.tint}`}
                  >
                    <CountUp value={stat.value} format={stat.format} />
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12 sm:space-y-16 pt-8 sm:pt-12">
        {/* Empty marketplace — invite the first creator */}
        {data.stats.totalControls === 0 && (
          <section className="mc-panel p-6 sm:p-8 text-center">
            <p className="mc-font-pixel text-xl sm:text-2xl text-[#8ee060]">
              THE SHELVES ARE EMPTY
            </p>
            <p className="mt-2 text-sm text-slate-300 max-w-md mx-auto">
              No control packs have been published yet. Be the first creator
              to stock the CS Controls Browser marketplace.
            </p>
            <Link
              href="/studio"
              className="mc-btn-green mc-shine h-12 px-6 text-xs sm:text-sm uppercase tracking-wider mt-5 inline-flex"
            >
              <McCraftingIcon className="w-5 h-5" />
              <span>Publish the First Pack</span>
            </Link>
          </section>
        )}

        {/* 1. FEATURED CONTROLS */}
        {data.featured.length > 0 && (
          <section data-reveal className="reveal">
            <div className="flex items-end justify-between gap-3 mb-4 sm:mb-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFD147]">
                  <Sparkles className="w-4 h-4" />
                  <span>Handpicked Showcase</span>
                </div>
                <h2 className="text-lg sm:text-2xl font-black text-white mc-heading mt-0.5">
                  Featured Controls
                </h2>
              </div>
              <Link
                href="/explore?featured=1"
                className="mc-btn-stone h-9 px-3 text-xs uppercase tracking-wider shrink-0"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.featured.slice(0, 3).map((ctrl) => (
                <ControlCard key={ctrl.id} control={ctrl} />
              ))}
            </div>
          </section>
        )}

        {/* 2. POPULAR CATEGORIES */}
        <section data-reveal className="reveal" style={{ ['--reveal-delay' as string]: '80ms' }}>
          <div className="flex items-end justify-between gap-3 mb-4 sm:mb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#7ED959]">
                <Layers className="w-4 h-4" />
                <span>Browse By Playstyle</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white mc-heading mt-0.5">
                Popular Categories
              </h2>
            </div>
            <Link
              href="/categories"
              className="mc-btn-stone h-9 px-3 text-xs uppercase tracking-wider shrink-0"
            >
              <span>All Categories</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {CATEGORY_METADATA.slice(0, 10).map((cat) => {
              const count = data.categoryCounts[cat.id] || 0;
              return (
                <Link
                  key={cat.id}
                  href={`/categories/${cat.slug}`}
                  className="mc-card p-3.5 flex flex-col justify-between gap-2.5 min-w-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="w-10 h-10 flex items-center justify-center border-2 shrink-0"
                      style={{
                        backgroundColor: cat.badgeBg,
                        borderColor: cat.accentHex,
                      }}
                    >
                      <CategoryPixelIcon
                        iconKey={cat.iconKey}
                        className="w-6 h-6"
                      />
                    </div>
                    <span className="px-2 py-0.5 text-[11px] font-mono font-bold bg-[#1a1b23] text-slate-300 border border-[#323643]">
                      {count}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-extrabold text-white truncate">
                      {cat.title}
                    </h3>
                    <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                      {cat.tagline}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 3. TRENDING CONTROLS */}
        <section data-reveal className="reveal" style={{ ['--reveal-delay' as string]: '140ms' }}>
          <div className="flex items-end justify-between gap-3 mb-4 sm:mb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFAA00]">
                <Flame className="w-4 h-4" />
                <span>Hot This Week</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white mc-heading mt-0.5">
                Trending Controls
              </h2>
            </div>
            <Link
              href="/explore?sort=trending"
              className="mc-btn-stone h-9 px-3 text-xs uppercase tracking-wider shrink-0"
            >
              <span>More</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.trending.slice(0, 6).map((ctrl) => (
              <ControlCard key={ctrl.id} control={ctrl} />
            ))}
          </div>
        </section>

        {/* 4. MOST DOWNLOADED */}
        <section>
          <div className="flex items-end justify-between gap-3 mb-4 sm:mb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#4AEDD9]">
                <Download className="w-4 h-4" />
                <span>All-Time Hall of Fame</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white mc-heading mt-0.5">
                Most Downloaded
              </h2>
            </div>
            <Link
              href="/explore?sort=downloads"
              className="mc-btn-stone h-9 px-3 text-xs uppercase tracking-wider shrink-0"
            >
              <span>Leaderboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.mostDownloaded.slice(0, 3).map((ctrl) => (
              <ControlCard key={ctrl.id} control={ctrl} />
            ))}
          </div>
        </section>

        {/* 5. RECENTLY UPLOADED */}
        <section>
          <div className="flex items-end justify-between gap-3 mb-4 sm:mb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#7ED959]">
                <Clock className="w-4 h-4" />
                <span>Fresh From Developer Studio</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white mc-heading mt-0.5">
                Recently Uploaded
              </h2>
            </div>
            <Link
              href="/explore?sort=newest"
              className="mc-btn-stone h-9 px-3 text-xs uppercase tracking-wider shrink-0"
            >
              <span>Latest</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.recentlyUploaded.slice(0, 3).map((ctrl) => (
              <ControlCard key={ctrl.id} control={ctrl} />
            ))}
          </div>
        </section>

        {/* 6. TOP CREATORS */}
        {data.topCreators.length > 0 && (
          <section>
            <div className="flex items-end justify-between gap-3 mb-4 sm:mb-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFD147]">
                  <Crown className="w-4 h-4" />
                  <span>Community Builders</span>
                </div>
                <h2 className="text-lg sm:text-2xl font-black text-white mc-heading mt-0.5">
                  Top Creators
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {data.topCreators.map((creator, idx) => (
                <button
                  key={creator.id}
                  type="button"
                  onClick={() => openProfilePopup(creator.username)}
                  className="mc-card p-4 text-left flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="relative">
                      <PlayerAvatar
                        username={creator.username}
                        displayName={creator.display_name}
                        avatarUrl={creator.avatar_url}
                        sizeClass="w-12 h-12"
                      />
                      <span className="absolute -top-1.5 -left-1.5 w-5 h-5 bg-[#FFAA00] text-[#111215] font-black text-[11px] flex items-center justify-center border border-[#111215]">
                        #{idx + 1}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-extrabold text-white truncate">
                          {creator.display_name}
                        </span>
                        <RoleBadge role={creator.role} />
                      </div>
                      <p className="text-xs font-mono text-[#4AEDD9] truncate mt-0.5">
                        @{creator.username}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[#2f3038] grid grid-cols-3 gap-2 text-center">
                    <div>
                      <p className="text-xs font-black text-white">
                        {creator.total_controls}
                      </p>
                      <p className="text-[10px] uppercase text-slate-400 font-bold">
                        Packs
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-black text-[#7ED959]">
                        {formatCompactNumber(creator.total_downloads)}
                      </p>
                      <p className="text-[10px] uppercase text-slate-400 font-bold">
                        DLs
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-black text-[#FFD147] inline-flex items-center justify-center gap-0.5">
                        <McStar className="w-3 h-3" />
                        {creator.avg_rating > 0
                          ? creator.avg_rating.toFixed(1)
                          : '—'}
                      </p>
                      <p className="text-[10px] uppercase text-slate-400 font-bold">
                        Rating
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 7. EXPLORE ALL & DEVELOPER STUDIO CTA BANNER */}
        <section className="mc-panel p-5 sm:p-8 relative overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#7ED959]">
                Ready To Play Or Build?
              </span>
              <h2 className="text-xl sm:text-3xl font-black text-white mc-heading mt-1">
                Explore All Controls Or Launch Developer Studio
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed max-w-2xl">
                Filter by device form-factor, playstyle category, or
                star rating — or head into Developer Studio to
                upload your own HUD layouts, manage media, and track
                player downloads in real time.
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-2.5">
              <Link
                href="/explore"
                className="mc-btn-green h-12 px-5 text-xs sm:text-sm uppercase tracking-wider w-full"
              >
                <span>Explore All Controls</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/studio"
                className="mc-btn-gold h-12 px-5 text-xs sm:text-sm uppercase tracking-wider w-full"
              >
                <McCraftingIcon className="w-5 h-5" />
                <span>Open Developer Studio</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
