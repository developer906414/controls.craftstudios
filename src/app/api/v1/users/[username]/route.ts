import { NextRequest, NextResponse } from 'next/server';
import { formatControlRow } from '@/lib/marketplace';
import { getPublicOrigin, sanitizeText } from '@/lib/security';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import type { ControlRow, UserProfile } from '@/lib/types';

function rewriteAvatar(url: string | null | undefined, origin: string): string | null {
  if (!url) return null;
  const idx = url.indexOf('/api/v1/cdn/');
  if (idx !== -1) return `${origin}${url.slice(idx)}`;
  return url;
}

/**
 * GET /api/v1/users/:username
 * Resolves a public user/creator profile by @username, user UUID, or display_name fallback.
 * Returns profile info, join date, total uploaded controls, total downloads received,
 * total ratings & average rating, and all published controls.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  const { username } = await context.params;
  const lookup = sanitizeText(decodeURIComponent(username), 64).replace(/^@/, '');

  if (!lookup) {
    return NextResponse.json(
      { status: 'error', message: 'Username is required.' },
      { status: 400 }
    );
  }

  const supabase = createAdminSupabaseClient();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      lookup
    );

  let profileData: UserProfile | null = null;

  if (isUuid) {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', lookup)
      .maybeSingle();
    profileData = (data as UserProfile) || null;
  }

  if (!profileData) {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .ilike('username', lookup)
      .maybeSingle();
    profileData = (data as UserProfile) || null;
  }

  if (!profileData) {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .ilike('display_name', lookup)
      .limit(1)
      .maybeSingle();
    profileData = (data as UserProfile) || null;
  }

  if (!profileData) {
    return NextResponse.json(
      { status: 'error', message: 'Creator profile not found.' },
      { status: 404 }
    );
  }

  const origin = getPublicOrigin(req);

  const { data: controlRows } = await supabase
    .from('controls')
    .select('*')
    .eq('user_id', profileData.id)
    .eq('status', 'published')
    .order('downloads', { ascending: false })
    .order('created_at', { ascending: false });

  const rawControls = (controlRows || []) as ControlRow[];
  const publishedControls = rawControls.map((r) =>
    formatControlRow(r, origin, profileData, false)
  );

  let totalDownloads = 0;
  let totalRatings = 0;
  let weightedRatingSum = 0;

  for (const c of publishedControls) {
    totalDownloads += c.downloads;
    totalRatings += c.rating_count;
    weightedRatingSum += c.rating_avg * c.rating_count;
  }

  const avgRating =
    totalRatings > 0
      ? Math.round((weightedRatingSum / totalRatings) * 100) / 100
      : 0;

  return NextResponse.json({
    status: 'success',
    data: {
      profile: {
        id: profileData.id,
        username: profileData.username,
        display_name: profileData.display_name,
        avatar_url: rewriteAvatar(profileData.avatar_url, origin),
        bio: profileData.bio || '',
        role: profileData.role || 'user',
        created_at: profileData.created_at,
      },
      stats: {
        total_controls: publishedControls.length,
        total_downloads: totalDownloads,
        total_ratings: totalRatings,
        avg_rating: avgRating,
      },
      controls: publishedControls,
    },
  });
}
