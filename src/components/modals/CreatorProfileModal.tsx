'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { X, Calendar, Download, Layers, ExternalLink } from 'lucide-react';
import { McStar, PlayerAvatar, RoleBadge } from '@/components/ui/McIcons';
import type { PublicControlItem, UserProfile } from '@/lib/types';

interface PublicCreatorPayload {
  profile: UserProfile;
  stats: {
    total_controls: number;
    total_downloads: number;
    total_ratings: number;
    avg_rating: number;
  };
  controls: PublicControlItem[];
}

export default function CreatorProfileModal({
  usernameOrId,
  onClose,
}: {
  usernameOrId: string;
  onClose: () => void;
}) {
  const [data, setData] = useState<PublicCreatorPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetch(`/api/v1/users/${encodeURIComponent(usernameOrId)}`)
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json.status === 'success' && json.data) {
          setData(json.data as PublicCreatorPayload);
        } else {
          setError(json.message || 'Creator profile not found.');
        }
      })
      .catch(() => {
        if (active) setError('Could not load creator profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [usernameOrId]);

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="mc-panel mc-animate-in w-full sm:max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#2f3038]">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#6CC349]">
            Creator Profile Card
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile card"
            className="mc-btn-stone w-9 h-9"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading && (
          <div className="py-8 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 mc-skeleton" />
              <div className="flex-1 space-y-2">
                <div className="h-5 w-40 mc-skeleton" />
                <div className="h-4 w-28 mc-skeleton" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="h-16 mc-skeleton" />
              <div className="h-16 mc-skeleton" />
              <div className="h-16 mc-skeleton" />
            </div>
          </div>
        )}

        {!loading && error && (
          <div className="py-8 text-center">
            <p className="text-sm text-red-300 font-bold">{error}</p>
          </div>
        )}

        {!loading && data && (
          <div className="mt-4 space-y-4">
            {/* Header Info */}
            <div className="flex items-start gap-4">
              <PlayerAvatar
                username={data.profile.username}
                displayName={data.profile.display_name}
                avatarUrl={data.profile.avatar_url}
                sizeClass="w-16 h-16"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-extrabold text-white mc-heading truncate">
                    {data.profile.display_name}
                  </h3>
                  <RoleBadge role={data.profile.role} />
                </div>
                <p className="text-xs font-mono text-[#4AEDD9] truncate mt-0.5">
                  @{data.profile.username}
                </p>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-1.5">
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Joined{' '}
                    {new Date(data.profile.created_at).toLocaleDateString(
                      undefined,
                      {
                        month: 'short',
                        year: 'numeric',
                      }
                    )}
                  </span>
                </div>
              </div>
            </div>

            {data.profile.bio && (
              <div className="mc-slot p-3 text-xs text-slate-200 leading-relaxed">
                {data.profile.bio}
              </div>
            )}

            {/* Stats Grid */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-[#1a1b23] border border-[#2f3038] p-3 text-center">
                <div className="flex items-center justify-center gap-1 text-[#6CC349] text-base sm:text-lg font-black">
                  <Layers className="w-4 h-4" />
                  <span>{data.stats.total_controls}</span>
                </div>
                <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400 mt-0.5">
                  Controls
                </p>
              </div>
              <div className="bg-[#1a1b23] border border-[#2f3038] p-3 text-center">
                <div className="flex items-center justify-center gap-1 text-[#3AB3DA] text-base sm:text-lg font-black">
                  <Download className="w-4 h-4" />
                  <span>{data.stats.total_downloads.toLocaleString()}</span>
                </div>
                <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400 mt-0.5">
                  Downloads
                </p>
              </div>
              <div className="bg-[#1a1b23] border border-[#2f3038] p-3 text-center">
                <div className="flex items-center justify-center gap-1 text-[#FFAA00] text-base sm:text-lg font-black">
                  <McStar className="w-4 h-4" />
                  <span>
                    {data.stats.avg_rating > 0
                      ? data.stats.avg_rating.toFixed(1)
                      : '—'}
                  </span>
                </div>
                <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400 mt-0.5">
                  {data.stats.total_ratings} Ratings
                </p>
              </div>
            </div>

            {/* Published Controls Preview */}
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-2">
                Published Controls ({data.controls.length})
              </h4>
              {data.controls.length === 0 ? (
                <p className="text-xs text-slate-400 bg-[#15171C] p-3 border border-[#2B2F3A]">
                  No published controls yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {data.controls.slice(0, 4).map((ctrl) => (
                    <Link
                      key={ctrl.id}
                      href={`/controls/${ctrl.slug || ctrl.id}`}
                      onClick={onClose}
                      className="flex items-center gap-3 p-2.5 bg-[#171920] hover:bg-[#222631] border border-[#2f3038] rounded-xl transition-colors"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ctrl.icon_url || ctrl.preview_url}
                        alt={ctrl.title}
                        className="w-11 h-11 object-cover border border-[#3E4352] shrink-0 bg-[#111215]"
                        loading="lazy"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-white truncate">
                          {ctrl.title}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {ctrl.category} • {ctrl.downloads.toLocaleString()} DLs
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#FFAA00] shrink-0 flex items-center gap-1">
                        <McStar className="w-3.5 h-3.5" />
                        {ctrl.rating_count > 0
                          ? ctrl.rating_avg.toFixed(1)
                          : 'New'}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <Link
              href={`/users/${encodeURIComponent(data.profile.username)}`}
              onClick={onClose}
              className="mc-btn-green w-full h-11 text-xs uppercase tracking-wider"
            >
              <span>Open Full Creator Page</span>
              <ExternalLink className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
