import { NextRequest, NextResponse } from 'next/server';
import {
  getPublicOrigin,
  sanitizeText,
  validateUsername,
} from '@/lib/security';
import {
  createAdminSupabaseClient,
  getAuthenticatedUser,
} from '@/lib/supabase/server';
import type { CreatorStats, UserProfile } from '@/lib/types';

function rewriteAvatar(url: string | null | undefined, origin: string): string | null {
  if (!url) return null;
  const idx = url.indexOf('/api/v1/cdn/');
  if (idx !== -1) return `${origin}${url.slice(idx)}`;
  return url;
}

export async function GET(req: NextRequest) {
  const { user } = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json(
      { status: 'error', message: 'Authentication required.' },
      { status: 401 }
    );
  }

  const admin = createAdminSupabaseClient();
  const origin = getPublicOrigin(req);

  let { data: profile } = await admin
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile) {
    // Auto-heal profile if missing
    const baseName =
      sanitizeText(
        user.user_metadata?.display_name ||
          user.user_metadata?.username ||
          user.email?.split('@')[0] ||
          'player',
        22
      ).replace(/[^a-zA-Z0-9_.-]/g, '') || 'player';
    const fallbackUsername = `${baseName.toLowerCase()}_${user.id.slice(0, 5)}`;

    const { data: created } = await admin
      .from('profiles')
      .insert({
        id: user.id,
        username: fallbackUsername,
        display_name: baseName,
        role: 'user',
      })
      .select('*')
      .single();
    profile = created;
  }

  const { data: userControls } = await admin
    .from('controls')
    .select('status, downloads, rating_avg, rating_count')
    .eq('user_id', user.id);

  const controlsList = userControls || [];
  let publishedControls = 0;
  let draftControls = 0;
  let totalDownloads = 0;
  let totalRatings = 0;
  let weightedRatingSum = 0;

  for (const c of controlsList) {
    if (c.status === 'draft') draftControls += 1;
    else publishedControls += 1;
    totalDownloads += Number(c.downloads ?? 0);
    const rc = Number(c.rating_count ?? 0);
    totalRatings += rc;
    weightedRatingSum += Number(c.rating_avg ?? 0) * rc;
  }

  const stats: CreatorStats = {
    published_controls: publishedControls,
    draft_controls: draftControls,
    total_downloads: totalDownloads,
    total_ratings: totalRatings,
    avg_rating:
      totalRatings > 0
        ? Math.round((weightedRatingSum / totalRatings) * 100) / 100
        : 0,
  };

  const formattedProfile: UserProfile = {
    id: profile.id,
    username: profile.username,
    display_name: profile.display_name,
    avatar_url: rewriteAvatar(profile.avatar_url, origin),
    bio: profile.bio || '',
    role: profile.role || 'user',
    created_at: profile.created_at,
    updated_at: profile.updated_at,
  };

  return NextResponse.json({
    status: 'success',
    data: {
      profile: formattedProfile,
      email: user.email || '',
      stats,
    },
  });
}

/**
 * PATCH /api/v1/profile
 * Updates username (uniqueness verified), display_name, bio, or activates creator studio mode.
 */
export async function PATCH(req: NextRequest) {
  const { user } = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json(
      { status: 'error', message: 'Authentication required.' },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { status: 'error', message: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  const updates: Record<string, unknown> = {};

  if (body.username !== undefined) {
    const uCheck = validateUsername(body.username);
    if (!uCheck.ok) {
      return NextResponse.json(
        { status: 'error', message: uCheck.error },
        { status: 400 }
      );
    }

    const { data: conflict } = await admin
      .from('profiles')
      .select('id')
      .ilike('username', uCheck.username)
      .neq('id', user.id)
      .maybeSingle();

    if (conflict) {
      return NextResponse.json(
        {
          status: 'error',
          message: `Username @${uCheck.username} is already taken. Choose another unique username.`,
        },
        { status: 409 }
      );
    }
    updates.username = uCheck.username;
  }

  if (body.display_name !== undefined) {
    const dn = sanitizeText(body.display_name, 50);
    if (dn.length < 2) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Display name must be between 2 and 50 characters.',
        },
        { status: 400 }
      );
    }
    updates.display_name = dn;
  }

  if (body.bio !== undefined) {
    updates.bio = sanitizeText(body.bio, 400, true);
  }

  if (body.activate_creator === true) {
    const { data: curr } = await admin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();
    if (curr && curr.role === 'user') {
      updates.role = 'creator';
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { status: 'error', message: 'No profile changes submitted.' },
      { status: 400 }
    );
  }

  const { data: updated, error } = await admin
    .from('profiles')
    .update(updates)
    .eq('id', user.id)
    .select('*')
    .single();

  if (error || !updated) {
    return NextResponse.json(
      {
        status: 'error',
        message: error?.message || 'Failed to update profile.',
      },
      { status: 400 }
    );
  }

  // Keep denormalized `author` field on user's controls synced with their latest display_name
  if (typeof updates.display_name === 'string') {
    await admin
      .from('controls')
      .update({ author: updates.display_name })
      .eq('user_id', user.id);
  }

  const origin = getPublicOrigin(req);
  return NextResponse.json({
    status: 'success',
    data: {
      ...updated,
      avatar_url: rewriteAvatar(updated.avatar_url, origin),
    },
  });
}
