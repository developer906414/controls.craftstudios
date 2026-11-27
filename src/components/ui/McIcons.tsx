'use client';

import React from 'react';
import type { CategoryMeta, UserRole } from '@/lib/types';

/**
 * CS Controls Browser logo mark — real brand artwork supplied by the author.
 * Transparent PNG (globe/cat/CS monogram). Rendered with object-contain so it
 * letterboxes cleanly in square or wide slots.
 */
export function McBlockLogo({ className = 'w-9 h-9' }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src="/images/logo-cs-control-browser.png"
      alt="CS Control Browser logo"
      width={1024}
      height={683}
      draggable={false}
      className={`${className} object-contain select-none`}
    />
  );
}

export function CategoryPixelIcon({
  iconKey,
  className = 'w-6 h-6',
}: {
  iconKey: CategoryMeta['iconKey'];
  className?: string;
}) {
  switch (iconKey) {
    case 'sword':
      // Downloaded CC0 pixel sword — Shade ("16x16 Assorted RPG Icons")
      // eslint-disable-next-line @next/next/no-img-element
      return (
        <img
          src="/assets/items/sword.png"
          alt=""
          aria-hidden="true"
          width={16}
          height={16}
          draggable={false}
          className={`${className} select-none`}
          style={{ imageRendering: 'pixelated' }}
        />
      );
    case 'bucket':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
          <rect x="4" y="3" width="8" height="2" fill="#9BA3B0" />
          <rect x="3" y="5" width="10" height="6" fill="#C4CCD8" />
          <rect x="4" y="5" width="8" height="4" fill="#2E8BFF" />
          <rect x="5" y="6" width="3" height="1" fill="#7CC4FF" />
          <rect x="4" y="11" width="8" height="2" fill="#8D96A5" />
          <rect x="5" y="13" width="6" height="1" fill="#636B78" />
        </svg>
      );
    case 'blocks':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
          <rect x="2" y="3" width="6" height="6" fill="#8B5A2B" />
          <rect x="2" y="3" width="6" height="2" fill="#52A535" />
          <rect x="8" y="6" width="6" height="6" fill="#8B5A2B" />
          <rect x="8" y="6" width="6" height="2" fill="#6CC349" />
          <rect x="4" y="9" width="5" height="5" fill="#6B4423" />
        </svg>
      );
    case 'bed':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
          <rect x="2" y="7" width="4" height="4" fill="#F1F5F9" />
          <rect x="6" y="7" width="8" height="4" fill="#E04646" />
          <rect x="2" y="11" width="12" height="2" fill="#8B5A2B" />
          <rect x="2" y="13" width="2" height="2" fill="#5C3A1B" />
          <rect x="12" y="13" width="2" height="2" fill="#5C3A1B" />
        </svg>
      );
    case 'crystal':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
          <rect x="6" y="2" width="4" height="2" fill="#E879F9" />
          <rect x="4" y="4" width="8" height="6" fill="#B36BFF" />
          <rect x="6" y="5" width="4" height="4" fill="#F5D0FE" />
          <rect x="6" y="10" width="4" height="2" fill="#9333EA" />
          <rect x="3" y="12" width="10" height="2" fill="#2E323D" />
        </svg>
      );
    case 'pickaxe':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
          <rect x="4" y="2" width="7" height="2" fill="#6CC349" />
          <rect x="10" y="3" width="3" height="4" fill="#52A535" />
          <rect x="9" y="5" width="2" height="2" fill="#8B5A2B" />
          <rect x="7" y="7" width="2" height="2" fill="#8B5A2B" />
          <rect x="5" y="9" width="2" height="2" fill="#8B5A2B" />
          <rect x="3" y="11" width="2" height="2" fill="#6B4423" />
        </svg>
      );
    case 'timer':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
          <rect x="5" y="2" width="6" height="2" fill="#FFAA00" />
          <rect x="3" y="4" width="10" height="8" fill="#FFD147" />
          <rect x="5" y="5" width="6" height="6" fill="#181B22" />
          <rect x="7" y="6" width="2" height="3" fill="#4AEDD9" />
          <rect x="8" y="8" width="2" height="1" fill="#4AEDD9" />
          <rect x="5" y="12" width="6" height="2" fill="#C7800C" />
        </svg>
      );
    case 'feather':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
          <rect x="9" y="2" width="4" height="3" fill="#4AEDD9" />
          <rect x="7" y="4" width="5" height="4" fill="#A5F3FC" />
          <rect x="5" y="7" width="5" height="4" fill="#E2E8F0" />
          <rect x="3" y="11" width="3" height="3" fill="#94A3B8" />
        </svg>
      );
    case 'redstone':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
          <rect x="6" y="3" width="4" height="2" fill="#FF5555" />
          <rect x="4" y="5" width="8" height="5" fill="#D92626" />
          <rect x="6" y="6" width="4" height="3" fill="#FF9999" />
          <rect x="5" y="10" width="6" height="3" fill="#991B1B" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
          <rect x="4" y="3" width="8" height="10" fill="#464B59" />
          <rect x="3" y="4" width="10" height="8" fill="#646B7D" />
          <rect x="6" y="6" width="4" height="4" fill="#181B22" />
          <rect x="7" y="5" width="2" height="3" fill="#E04646" />
          <rect x="7" y="8" width="2" height="3" fill="#F1F5F9" />
        </svg>
      );
  }
}

export function McStar({
  filled = true,
  className = 'w-4 h-4',
}: {
  filled?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
      <path
        d="M7 1h2v4h5v2h-3v3h1v4h-2v-2H6v2H4v-4h1V7H2V5h5V1z"
        fill={filled ? '#FFAA00' : '#353945'}
      />
      {filled && <rect x="7" y="3" width="2" height="3" fill="#FFE07D" />}
    </svg>
  );
}

export function RoleBadge({ role }: { role?: UserRole }) {
  if (role === 'admin') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider bg-[#2D1B42] text-[#D8B4FE] border border-[#9333EA]">
        ADMIN
      </span>
    );
  }
  if (role === 'creator') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider bg-[#16302B] text-[#4AEDD9] border border-[#2AB3A6]">
        CREATOR
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-[#232731] text-[#9BA3B0] border border-[#3A3F4E]">
      PLAYER
    </span>
  );
}

const SKIN_PALETTES = [
  { bg: '#3C8527', face: '#6CC349', eyes: '#111215' }, // Creeper
  { bg: '#1F3A52', face: '#3AB3DA', eyes: '#FFFFFF' }, // Diamond Steve
  { bg: '#3B234A', face: '#B36BFF', eyes: '#F5D0FE' }, // Enderman
  { bg: '#4A2B18', face: '#D99B66', eyes: '#235116' }, // Alex
  { bg: '#3D1919', face: '#E04646', eyes: '#FFD147' }, // Redstone
];

/**
 * Renders either the user's real uploaded avatar_url or a crisp Minecraft 8x8 Pixel Head
 */
export function PlayerAvatar({
  username,
  displayName,
  avatarUrl,
  sizeClass = 'w-9 h-9',
}: {
  username?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  sizeClass?: string;
}) {
  const seed = (username || displayName || 'player').toLowerCase();
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const pal = SKIN_PALETTES[hash % SKIN_PALETTES.length];

  if (avatarUrl) {
    return (
      <div
        className={`${sizeClass} shrink-0 overflow-hidden bg-[#17181f] border border-[#3a3b47] rounded-xl `}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarUrl}
          alt={displayName || username || 'Player avatar'}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} shrink-0 overflow-hidden border border-[#3a3b47] rounded-xl  flex items-center justify-center`}
      style={{ backgroundColor: pal.bg }}
      aria-label={displayName || username || 'Player'}
    >
      <svg viewBox="0 0 8 8" className="w-full h-full" shapeRendering="crispEdges">
        <rect x="0" y="0" width="8" height="8" fill={pal.face} />
        <rect x="0" y="0" width="8" height="2" fill={pal.bg} />
        <rect x="1" y="3" width="2" height="2" fill={pal.eyes} />
        <rect x="5" y="3" width="2" height="2" fill={pal.eyes} />
        <rect x="2" y="6" width="4" height="1" fill="#181A20" />
      </svg>
    </div>
  );
}

/* ── Item-style button icons (original pixel art, Minecraft-item inspired) ── */

/** Pixel house — HOME */
export function McHouseIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="7" y="1" width="2" height="1" fill="#FF6B4A" />
      <rect x="6" y="2" width="4" height="1" fill="#FF6B4A" />
      <rect x="5" y="3" width="6" height="1" fill="#E04646" />
      <rect x="4" y="4" width="8" height="1" fill="#E04646" />
      <rect x="3" y="5" width="10" height="1" fill="#D92626" />
      <rect x="2" y="6" width="12" height="1" fill="#B52B2B" />
      <rect x="3" y="7" width="10" height="7" fill="#8B5A2B" />
      <rect x="3" y="7" width="10" height="1" fill="#A97B4F" />
      <rect x="6" y="9" width="4" height="5" fill="#33200F" />
      <rect x="9" y="11" width="1" height="1" fill="#FFD147" />
    </svg>
  );
}

/** Downloaded CC0 pixel compass — hasumashi ("Pixel art compass") */
export function McCompassIcon({ className = 'w-5 h-5' }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src="/assets/items/compass.png"
      alt=""
      aria-hidden="true"
      width={32}
      height={32}
      draggable={false}
      className={`${className} select-none`}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

/** Downloaded CC0 pixel chest — Shade ("16x16 Assorted RPG Icons") */
export function McChestIcon({ className = 'w-5 h-5' }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src="/assets/items/chest.png"
      alt=""
      aria-hidden="true"
      width={16}
      height={16}
      draggable={false}
      className={`${className} select-none`}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

/** Pixel workbench — DEVELOPER STUDIO */
export function McCraftingIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="2" width="12" height="3" fill="#A97B4F" />
      <rect x="2" y="2" width="12" height="1" fill="#C9A06C" />
      <rect x="4" y="3" width="2" height="1" fill="#54371F" />
      <rect x="7" y="3" width="2" height="1" fill="#54371F" />
      <rect x="10" y="3" width="2" height="1" fill="#54371F" />
      <rect x="2" y="5" width="12" height="8" fill="#8B5A2B" />
      <rect x="2" y="5" width="1" height="8" fill="#6B4423" />
      <rect x="13" y="5" width="1" height="8" fill="#6B4423" />
      <rect x="4" y="7" width="3" height="2" fill="#4A2F18" />
      <rect x="9" y="7" width="3" height="2" fill="#4A2F18" />
      <rect x="4" y="10" width="3" height="2" fill="#4A2F18" />
      <rect x="9" y="10" width="3" height="2" fill="#4A2F18" />
      <rect x="2" y="13" width="12" height="1" fill="#54371F" />
    </svg>
  );
}

/** Downloaded CC0 pixel sword — Shade ("16x16 Assorted RPG Icons") */
export function McSwordIcon({ className = 'w-5 h-5' }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src="/assets/items/sword.png"
      alt=""
      aria-hidden="true"
      width={16}
      height={16}
      draggable={false}
      className={`${className} select-none`}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

/** Pixel golden key — SIGN IN */
export function McKeyIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="5" width="5" height="5" fill="#FFAA00" />
      <rect x="2" y="5" width="5" height="1" fill="#FFE07D" />
      <rect x="3" y="6" width="3" height="3" fill="#171820" />
      <rect x="4" y="7" width="1" height="1" fill="#FFD147" />
      <rect x="7" y="6" width="7" height="3" fill="#FFAA00" />
      <rect x="7" y="6" width="7" height="1" fill="#FFE07D" />
      <rect x="12" y="9" width="2" height="2" fill="#FFAA00" />
      <rect x="9" y="9" width="2" height="2" fill="#C7800C" />
    </svg>
  );
}

/** Pixel magnifier — SEARCH */
export function McSearchIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="5" y="1" width="5" height="1" fill="#E2E8F0" />
      <rect x="3" y="2" width="2" height="1" fill="#E2E8F0" />
      <rect x="10" y="2" width="2" height="1" fill="#E2E8F0" />
      <rect x="2" y="3" width="1" height="5" fill="#E2E8F0" />
      <rect x="12" y="3" width="1" height="5" fill="#E2E8F0" />
      <rect x="3" y="8" width="2" height="1" fill="#E2E8F0" />
      <rect x="10" y="8" width="2" height="1" fill="#E2E8F0" />
      <rect x="5" y="9" width="5" height="1" fill="#E2E8F0" />
      <rect x="4" y="4" width="7" height="3" fill="#183246" />
      <rect x="5" y="3" width="5" height="5" fill="#183246" />
      <rect x="5" y="4" width="2" height="2" fill="#3AB3DA" opacity="0.55" />
      <rect x="10" y="9" width="2" height="2" fill="#FFAA00" />
      <rect x="12" y="11" width="2" height="2" fill="#C7800C" />
    </svg>
  );
}
