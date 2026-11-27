'use client';

import React from 'react';
import Link from 'next/link';
import { Download, Smartphone, Tablet, Monitor } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import {
  CategoryPixelIcon,
  McStar,
  PlayerAvatar,
} from '@/components/ui/McIcons';
import { CATEGORY_METADATA, type PublicControlItem } from '@/lib/types';

export function formatCompactNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function DeviceChip({ device }: { device: string }) {
  const lower = device.toLowerCase();
  if (lower === 'tablet') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase bg-[#1A2230] text-[#7CC4FF] border border-[#2E486B]">
        <Tablet className="w-3 h-3" />
        Tablet
      </span>
    );
  }
  if (lower === 'universal') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase bg-[#1B2B28] text-[#4AEDD9] border border-[#2A5953]">
        <Monitor className="w-3 h-3" />
        Universal
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase bg-[#222630] text-slate-300 border border-[#383E4E]">
      <Smartphone className="w-3 h-3" />
      Phone
    </span>
  );
}

export function ControlCard({ control }: { control: PublicControlItem }) {
  const { openProfilePopup } = useApp();

  const catMeta =
    CATEGORY_METADATA.find((c) => c.id === control.category) ||
    CATEGORY_METADATA[0];

  const href = `/controls/${control.slug || control.id}`;

  return (
    <article className="mc-card flex flex-col overflow-hidden group h-full">
      {/* Clickable Thumbnail Banner -> Dedicated Control Detail Page */}
      <Link
        href={href}
        className="relative block aspect-[16/9] w-full bg-[#17181f] overflow-hidden border-b border-[#2f3038]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={control.preview_url}
          alt={control.title}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />

        {/* Top Badges */}
        <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-2 pointer-events-none">
          <span
            className="inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider border-2 "
            style={{
              backgroundColor: catMeta.badgeBg,
              borderColor: catMeta.accentHex,
              color: '#FFFFFF',
            }}
          >
            <CategoryPixelIcon iconKey={catMeta.iconKey} className="w-3.5 h-3.5" />
            {control.category}
          </span>

          <div className="flex items-center gap-1.5">
            {control.is_featured && (
              <span className="px-2 py-1 text-[10px] font-black uppercase tracking-wider bg-[#3D2808] text-[#FFD147] border-2 border-[#FFAA00] ">
                ★ Featured
              </span>
            )}
          </div>
        </div>
      </Link>

      {/* Card Body */}
      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-start gap-3">
            <Link
              href={href}
              className="w-11 h-11 shrink-0 bg-[#17181f] border border-[#3a3b47] rounded-xl  overflow-hidden"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={control.icon_url || control.preview_url}
                alt=""
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </Link>
            <div className="min-w-0 flex-1">
              <Link
                href={href}
                className="block text-sm sm:text-base font-extrabold text-white group-hover:text-[#7ED959] transition-colors line-clamp-1"
              >
                {control.title}
              </Link>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  openProfilePopup(
                    control.author_username ||
                      control.user_id ||
                      control.author
                  );
                }}
                className="mt-1 inline-flex items-center gap-1.5 text-left max-w-full group/author"
              >
                <PlayerAvatar
                  username={control.author_username || control.author}
                  displayName={control.author}
                  avatarUrl={control.author_avatar_url}
                  sizeClass="w-4 h-4"
                />
                <span className="text-xs font-bold text-slate-300 group-hover/author:text-[#4AEDD9] truncate">
                  {control.author}
                </span>
              </button>
            </div>
          </div>

          <Link href={href} className="block mt-2.5">
            <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
              {control.short_description || control.description}
            </p>
          </Link>
        </div>

        {/* Footer Metrics Bar */}
        <div className="pt-2.5 border-t border-[#2f3038] flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#FFD147]">
              <McStar className="w-3.5 h-3.5" />
              {control.rating_count > 0
                ? control.rating_avg.toFixed(1)
                : 'New'}
              {control.rating_count > 0 && (
                <span className="text-[11px] text-slate-400 font-semibold">
                  ({control.rating_count})
                </span>
              )}
            </span>

            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-200">
              <Download className="w-3.5 h-3.5 text-[#6CC349]" />
              {formatCompactNumber(control.downloads)}
            </span>
          </div>

          <DeviceChip device={control.device_type} />
        </div>
      </div>
    </article>
  );
}

export function SkeletonCard() {
  return (
    <div className="mc-panel overflow-hidden flex flex-col">
      <div className="aspect-[16/9] w-full mc-skeleton border-0 border-b border-[#2f3038]" />
      <div className="p-4 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 mc-skeleton shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-3/4 mc-skeleton" />
            <div className="h-3 w-1/2 mc-skeleton" />
          </div>
        </div>
        <div className="h-3 w-full mc-skeleton" />
        <div className="h-3 w-4/5 mc-skeleton" />
        <div className="pt-2 flex justify-between">
          <div className="h-4 w-24 mc-skeleton" />
          <div className="h-4 w-16 mc-skeleton" />
        </div>
      </div>
    </div>
  );
}
