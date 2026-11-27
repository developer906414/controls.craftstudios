import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, Download, Layers } from 'lucide-react';
import { ControlCard } from '@/components/marketplace/ControlCard';
import { McStar, PlayerAvatar, RoleBadge } from '@/components/ui/McIcons';
import { formatControlRow } from '@/lib/marketplace';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import type { ControlRow, UserProfile } from '@/lib/types';
import { getSiteOrigin } from '@/lib/site';

export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

export default async function PublicUserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const cleanLookup = decodeURIComponent(username).trim().replace(/^@/, '');

  const supabase = createAdminSupabaseClient();

  let { data: prof } = await supabase
    .from('profiles')
    .select('*')
    .ilike('username', cleanLookup)
    .maybeSingle();

  if (!prof) {
    const fallback = await supabase
      .from('profiles')
      .select('*')
      .ilike('display_name', cleanLookup)
      .limit(1)
      .maybeSingle();
    prof = fallback.data;
  }

  if (!prof) {
    notFound();
  }

  const profile = prof as UserProfile;

  const origin = getSiteOrigin();

  const { data: controlRows } = await supabase
    .from('controls')
    .select('*')
    .eq('user_id', profile.id)
    .eq('status', 'published')
    .order('downloads', { ascending: false })
    .order('created_at', { ascending: false });

  const publishedControls = ((controlRows || []) as ControlRow[]).map((r) =>
    formatControlRow(r, origin, profile, false)
  );

  let totalDownloads = 0;
  let totalRatings = 0;
  let weightedSum = 0;

  for (const c of publishedControls) {
    totalDownloads += c.downloads;
    totalRatings += c.rating_count;
    weightedSum += c.rating_avg * c.rating_count;
  }

  const avgRating =
    totalRatings > 0
      ? Math.round((weightedSum / totalRatings) * 100) / 100
      : 0;

  const avatarUrl = profile.avatar_url?.includes('/api/v1/cdn/')
    ? `${origin}${profile.avatar_url.slice(profile.avatar_url.indexOf('/api/v1/cdn/'))}`
    : profile.avatar_url;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
      <Link
        href="/explore"
        className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-400 hover:text-white"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Marketplace</span>
      </Link>

      {/* Creator Showcase Header */}
      <div className="mc-panel p-5 sm:p-8 border-t-4 border-t-[#52A535]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
            <PlayerAvatar
              username={profile.username}
              displayName={profile.display_name}
              avatarUrl={avatarUrl}
              sizeClass="w-20 h-20 sm:w-24 sm:h-24"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-black text-white mc-heading truncate">
                  {profile.display_name}
                </h1>
                <RoleBadge role={profile.role} />
              </div>
              <p className="text-xs sm:text-sm font-mono text-[#4AEDD9] mt-0.5">
                @{profile.username}
              </p>
              <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>
                  Joined{' '}
                  {new Date(profile.created_at).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </span>
              </div>
              {profile.bio && (
                <p className="text-xs sm:text-sm text-slate-200 mt-3 max-w-2xl leading-relaxed">
                  {profile.bio}
                </p>
              )}
            </div>
          </div>

          {/* Creator Totals */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
            <div className="bg-[#1a1b23] border border-[#2f3038] rounded-xl p-3.5 text-center min-w-[92px]">
              <p className="text-lg sm:text-2xl font-black text-[#7ED959] inline-flex items-center justify-center gap-1">
                <Layers className="w-4 h-4" />
                {publishedControls.length}
              </p>
              <p className="text-[10px] uppercase font-bold text-slate-400">
                Controls
              </p>
            </div>
            <div className="bg-[#1a1b23] border border-[#2f3038] rounded-xl p-3.5 text-center min-w-[92px]">
              <p className="text-lg sm:text-2xl font-black text-[#4AEDD9] inline-flex items-center justify-center gap-1">
                <Download className="w-4 h-4" />
                {totalDownloads.toLocaleString()}
              </p>
              <p className="text-[10px] uppercase font-bold text-slate-400">
                Downloads
              </p>
            </div>
            <div className="bg-[#1a1b23] border border-[#2f3038] rounded-xl p-3.5 text-center min-w-[92px]">
              <p className="text-lg sm:text-2xl font-black text-[#FFD147] inline-flex items-center justify-center gap-1">
                <McStar className="w-4 h-4" />
                {avgRating > 0 ? avgRating.toFixed(1) : '—'}
              </p>
              <p className="text-[10px] uppercase font-bold text-slate-400">
                {totalRatings} Ratings
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Published Controls Grid */}
      <section>
        <h2 className="text-lg sm:text-2xl font-black text-white mc-heading mb-4">
          Published Controls by {profile.display_name} ({publishedControls.length}
          )
        </h2>

        {publishedControls.length === 0 ? (
          <div className="mc-panel p-10 text-center">
            <p className="text-sm font-extrabold text-white">
              No Published Controls Yet
            </p>
            <p className="text-xs text-slate-400 mt-1">
              This creator has not published any public controls yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {publishedControls.map((ctrl) => (
              <ControlCard key={ctrl.id} control={ctrl} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
