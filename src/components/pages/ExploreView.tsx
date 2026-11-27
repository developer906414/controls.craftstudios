'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ControlCard, SkeletonCard } from '@/components/marketplace/ControlCard';
import { CategoryPixelIcon } from '@/components/ui/McIcons';
import {
  CATEGORY_METADATA,
  type CategoryMeta,
  type PublicControlItem,
} from '@/lib/types';

const SORT_OPTIONS = [
  { id: 'trending', label: 'Trending / Popular' },
  { id: 'downloads', label: 'Most Downloads' },
  { id: 'rating', label: 'Highest Rated' },
  { id: 'newest', label: 'Latest Uploads' },
] as const;

export default function ExploreView({
  initialControls,
  initialTotal,
  initialQuery = '',
  initialCategory = 'all',
  initialDevice = 'all',
  initialSort = 'trending',
  initialFeatured = false,
  lockedCategoryMeta,
}: {
  initialControls: PublicControlItem[];
  initialTotal: number;
  initialQuery?: string;
  initialCategory?: string;
  initialDevice?: string;
  initialSort?: string;
  initialFeatured?: boolean;
  lockedCategoryMeta?: CategoryMeta;
}) {
  const [controls, setControls] = useState<PublicControlItem[]>(initialControls);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(
    Math.max(1, Math.ceil(initialTotal / 12))
  );

  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(
    lockedCategoryMeta ? lockedCategoryMeta.id : initialCategory
  );
  const [device, setDevice] = useState(initialDevice);
  const [sort, setSort] = useState(initialSort);
  const [featuredOnly, setFeaturedOnly] = useState(initialFeatured);

  const [loading, setLoading] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);

  const fetchFiltered = useCallback(
    async (targetPage: number) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set('page', String(targetPage));
        params.set('limit', '12');
        params.set('sort', sort);
        if (query.trim()) params.set('q', query.trim());
        const effCat = lockedCategoryMeta ? lockedCategoryMeta.id : category;
        if (effCat && effCat !== 'all') params.set('tag', effCat);
        if (device && device !== 'all') params.set('device', device);
        if (featuredOnly) params.set('featured', '1');

        const res = await fetch(`/api/v1/controls?${params.toString()}`);
        const json = await res.json();
        if (json.status === 'success') {
          setControls(json.data || []);
          setTotal(json.pagination?.total ?? 0);
          setTotalPages(json.pagination?.total_pages ?? 1);
          setPage(targetPage);
        }
      } catch {
        // Keep previous controls on transient error
      } finally {
        setLoading(false);
      }
    },
    [category, device, featuredOnly, lockedCategoryMeta, query, sort]
  );

  useEffect(() => {
    if (!hasMounted) {
      setHasMounted(true);
      return;
    }
    const timer = setTimeout(() => {
      fetchFiltered(1);
    }, 220);
    return () => clearTimeout(timer);
  }, [
    query,
    category,
    device,
    sort,
    featuredOnly,
    fetchFiltered,
    hasMounted,
  ]);

  const resetFilters = () => {
    setQuery('');
    if (!lockedCategoryMeta) setCategory('all');
    setDevice('all');
    setSort('trending');
    setFeaturedOnly(false);
  };

  const activeFilterCount =
    (device !== 'all' ? 1 : 0) +
    (featuredOnly ? 1 : 0) +
    (!lockedCategoryMeta && category !== 'all' ? 1 : 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
      {/* Header Banner */}
      {lockedCategoryMeta ? (
        <div
          className="mc-panel p-5 sm:p-7 mb-6"
          style={{ borderTopColor: lockedCategoryMeta.accentHex }}
        >
          <Link
            href="/categories"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-400 hover:text-white mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Categories</span>
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div
              className="w-14 h-14 flex items-center justify-center border-2 shrink-0 "
              style={{
                backgroundColor: lockedCategoryMeta.badgeBg,
                borderColor: lockedCategoryMeta.accentHex,
              }}
            >
              <CategoryPixelIcon
                iconKey={lockedCategoryMeta.iconKey}
                className="w-8 h-8"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-3xl font-black text-white mc-heading">
                  {lockedCategoryMeta.title}
                </h1>
                <span className="px-2.5 py-0.5 text-xs font-mono font-bold bg-[#17181f] text-[#7ED959] border border-[#353945]">
                  {total} Controls
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-3xl leading-relaxed">
                {lockedCategoryMeta.description}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mb-6">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#7ED959]">
            CS Controls Browser
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white mc-heading mt-0.5">
            Explore Control Configurations
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Search, filter, and download community HUD packs for phones & tablets.
          </p>
        </div>
      )}

      {/* Search + Mobile Filter Trigger + Sort Bar */}
      <div className="mc-panel p-3.5 sm:p-4 mb-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lockedCategoryMeta
                  ? `Search inside ${lockedCategoryMeta.title}...`
                  : 'Search controls by name, creator, or style...'
              }
              className="mc-slot w-full h-12 pl-10 pr-4 text-sm"
            />
          </div>

          <div className="flex gap-2">
            {/* Sort Select */}
            <select
              aria-label="Sort controls"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="mc-slot h-12 px-3 text-xs font-extrabold uppercase tracking-wider flex-1 sm:w-48 cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#181A20]">
                  {opt.label}
                </option>
              ))}
            </select>

            {/* Mobile Filters Sheet Button */}
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="md:hidden mc-btn-stone h-12 px-3.5 text-xs uppercase shrink-0"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#7ED959]" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] bg-[#3C8527] text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Horizontal Category Chips (when not locked to a single category page) */}
        {!lockedCategoryMeta && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`h-9 px-3.5 text-xs font-extrabold uppercase tracking-wider shrink-0 border-2 transition-colors ${
                category === 'all'
                  ? 'bg-[#3C8527] text-white border-[#7ED959]'
                  : 'bg-[#1a1b23] text-slate-300 border-[#2D313D] hover:text-white'
              }`}
            >
              All Packs
            </button>
            {CATEGORY_METADATA.map((c) => {
              const active = category.toLowerCase() === c.id.toLowerCase();
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`h-9 px-3 text-xs font-extrabold uppercase tracking-wider shrink-0 border-2 inline-flex items-center gap-1.5 transition-colors ${
                    active
                      ? 'bg-[#2B313F] text-white border-[#7ED959]'
                      : 'bg-[#1a1b23] text-slate-300 border-[#2D313D] hover:text-white'
                  }`}
                >
                  <CategoryPixelIcon iconKey={c.iconKey} className="w-3.5 h-3.5" />
                  <span>{c.id}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Desktop Secondary Filters Row */}
        <div className="hidden md:flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#2D313D]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Device:
            </span>
            {(['all', 'phone', 'tablet', 'universal'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDevice(d)}
                className={`h-8 px-3 text-xs font-bold uppercase border ${
                  device === d
                    ? 'bg-[#283824] text-[#7ED959] border-[#52A535]'
                    : 'bg-[#17181f] text-slate-300 border-[#2E323E]'
                }`}
              >
                {d === 'all' ? 'All Devices' : d}
              </button>
            ))}


            <button
              type="button"
              onClick={() => setFeaturedOnly((f) => !f)}
              className={`h-8 px-3 text-xs font-bold uppercase border ${
                featuredOnly
                  ? 'bg-[#3D2808] text-[#FFD147] border-[#FFAA00]'
                  : 'bg-[#17181f] text-slate-300 border-[#2E323E]'
              }`}
            >
              ★ Featured Only
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 font-semibold">
              Showing <strong className="text-white">{controls.length}</strong>{' '}
              of <strong className="text-white">{total}</strong>
            </span>
            {(activeFilterCount > 0 || query.trim() !== '') && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#4AEDD9] hover:underline"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <SkeletonCard key={idx} />
          ))}
        </div>
      ) : controls.length === 0 ? (
        <div className="mc-panel p-8 sm:p-12 text-center">
          <p className="text-base sm:text-lg font-extrabold text-white">
            No Controls Matched Your Filters
          </p>
          <p className="text-xs sm:text-sm text-slate-400 mt-1.5 max-w-md mx-auto">
            Try clearing active filters, searching a broader keyword, or upload
            the very first pack for this setup in Developer Studio!
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={resetFilters}
              className="mc-btn-stone h-11 px-4 text-xs uppercase tracking-wider"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Clear Filters</span>
            </button>
            <Link
              href="/studio?tab=upload"
              className="mc-btn-green h-11 px-4 text-xs uppercase tracking-wider"
            >
              <span>Upload Control Pack</span>
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {controls.map((ctrl) => (
              <ControlCard key={ctrl.id} control={ctrl} />
            ))}
          </div>

          {/* Pagination Bar */}
          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => fetchFiltered(page - 1)}
                className="mc-btn-stone h-11 px-4 text-xs uppercase"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prev</span>
              </button>
              <span className="px-4 h-11 inline-flex items-center bg-[#1a1b23] border border-[#2f3038] text-xs font-extrabold text-white">
                Page {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => fetchFiltered(page + 1)}
                className="mc-btn-stone h-11 px-4 text-xs uppercase"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}

      {/* Mobile Bottom-Sheet Filter Dialog */}
      {mobileFilterOpen && (
        <div
          className="fixed inset-0 z-[75] bg-black/80 flex items-end justify-center md:hidden"
          onClick={() => setMobileFilterOpen(false)}
        >
          <div
            className="mc-panel mc-animate-in w-full max-h-[86vh] overflow-y-auto p-5 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#2f3038]">
              <h3 className="text-base font-extrabold text-white uppercase tracking-wider">
                Filter Controls
              </h3>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="mc-btn-stone w-9 h-9"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-2">
                Device Form Factor
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['all', 'phone', 'tablet', 'universal'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDevice(d)}
                    className={`h-11 text-xs font-extrabold uppercase ${
                      device === d ? 'mc-btn-green' : 'mc-btn-stone'
                    }`}
                  >
                    {d === 'all' ? 'All Devices' : d}
                  </button>
                ))}
              </div>
            </div>


            <div>
              <button
                type="button"
                onClick={() => setFeaturedOnly((f) => !f)}
                className={`w-full h-12 text-xs uppercase tracking-wider ${
                  featuredOnly ? 'mc-btn-gold' : 'mc-btn-stone'
                }`}
              >
                ★ Show Featured Controls Only
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#2f3038]">
              <button
                type="button"
                onClick={resetFilters}
                className="mc-btn-stone h-12 text-xs uppercase"
              >
                Reset All
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="mc-btn-green h-12 text-xs uppercase"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
