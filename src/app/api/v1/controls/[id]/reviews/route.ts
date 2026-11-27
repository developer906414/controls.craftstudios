import { NextRequest, NextResponse } from 'next/server';
import { getPublicOrigin, sanitizeText } from '@/lib/security';
import {
  createAdminSupabaseClient,
  createUserScopedSupabaseClient,
  getAuthenticatedUser,
} from '@/lib/supabase/server';
import type { ControlReviewItem, UserRole } from '@/lib/types';
import { resolveControlIdFromParam } from '@/lib/control-lookup';

function rewriteAvatar(url: string | null | undefined, origin: string): string | null {
  if (!url) return null;
  const idx = url.indexOf('/api/v1/cdn/');
  if (idx !== -1) return `${origin}${url.slice(idx)}`;
  return url;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

/**
 * GET /api/v1/controls/:id/reviews
 * Returns all reviews with reviewer profiles, 1-5 star breakdown, and the caller's existing review if authenticated.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = createAdminSupabaseClient();
  const controlId = await resolveControlIdFromParam(supabase, id);
  if (!controlId) {
    return NextResponse.json(
      { status: 'error', message: 'Control not found.' },
      { status: 404 }
    );
  }
  const { data: rows, error } = await supabase
    .from('control_reviews')
    .select('*')
    .eq('control_id', controlId)
    .order('updated_at', { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json(
      { status: 'error', message: 'Failed to load reviews.' },
      { status: 500 }
    );
  }

  const rawReviews = rows || [];
  const userIds = Array.from(
    new Set(rawReviews.map((r) => String(r.user_id)).filter(Boolean))
  );

  const profileMap = new Map<
    string,
    { username: string; display_name: string; avatar_url: string | null; role: UserRole }
  >();

  if (userIds.length > 0) {
    const { data: profs } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, role')
      .in('id', userIds);

    for (const p of profs || []) {
      profileMap.set(p.id, {
        username: p.username,
        display_name: p.display_name,
        avatar_url: p.avatar_url,
        role: (p.role as UserRole) || 'user',
      });
    }
  }

  const origin = getPublicOrigin(req);
  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  const items: ControlReviewItem[] = rawReviews.map((r) => {
    const stars = Math.min(5, Math.max(1, Number(r.rating) || 5));
    distribution[stars] = (distribution[stars] || 0) + 1;
    const p = profileMap.get(r.user_id);
    return {
      id: r.id,
      control_id: r.control_id,
      user_id: r.user_id,
      rating: stars,
      review_text: r.review_text || '',
      created_at: r.created_at,
      updated_at: r.updated_at,
      reviewer: {
        id: r.user_id,
        username: p?.username || 'player',
        display_name: p?.display_name || 'Minecraft Player',
        avatar_url: rewriteAvatar(p?.avatar_url, origin),
        role: p?.role || 'user',
      },
    };
  });

  const { data: ctrlStats } = await supabase
    .from('controls')
    .select('rating_avg, rating_count')
    .eq('id', controlId)
    .maybeSingle();

  return NextResponse.json({
    status: 'success',
    data: items,
    summary: {
      rating_avg: Number(ctrlStats?.rating_avg ?? 0),
      rating_count: Number(ctrlStats?.rating_count ?? items.length),
      distribution,
    },
  });
}

/**
 * POST /api/v1/controls/:id/reviews
 * Submit or update authenticated user's 1-5 star rating & written review.
 * Duplicate ratings from the same account are prevented by UNIQUE (control_id, user_id)
 * and handled via UPSERT so users can update their existing rating at any time.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const { user, accessToken } = await getAuthenticatedUser(req);
  if (!user || !accessToken) {
    return NextResponse.json(
      { status: 'error', message: 'Sign in to rate and review controls.' },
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

  const rawRating = Number(body.rating);
  if (!Number.isInteger(rawRating) || rawRating < 1 || rawRating > 5) {
    return NextResponse.json(
      { status: 'error', message: 'Star rating must be an integer from 1 to 5.' },
      { status: 400 }
    );
  }

  const reviewText = sanitizeText(body.review_text ?? '', 1200, true);

  const admin = createAdminSupabaseClient();
  const controlId = await resolveControlIdFromParam(admin, id);
  if (!controlId) {
    return NextResponse.json(
      { status: 'error', message: 'Control not found.' },
      { status: 404 }
    );
  }
  const { data: ctrl } = await admin
    .from('controls')
    .select('id, status')
    .eq('id', controlId)
    .maybeSingle();

  if (!ctrl || ctrl.status !== 'published') {
    return NextResponse.json(
      { status: 'error', message: 'Published control not found.' },
      { status: 404 }
    );
  }

  const userClient = createUserScopedSupabaseClient(accessToken);
  const { data: upserted, error: upsertErr } = await userClient
    .from('control_reviews')
    .upsert(
      {
        control_id: controlId,
        user_id: user.id,
        rating: rawRating,
        review_text: reviewText,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'control_id,user_id' }
    )
    .select('*')
    .single();

  if (upsertErr || !upserted) {
    return NextResponse.json(
      {
        status: 'error',
        message: upsertErr?.message || 'Failed to save rating.',
      },
      { status: 400 }
    );
  }

  const { data: updatedCtrl } = await admin
    .from('controls')
    .select('rating_avg, rating_count')
    .eq('id', controlId)
    .maybeSingle();

  return NextResponse.json({
    status: 'success',
    data: upserted,
    summary: {
      rating_avg: Number(updatedCtrl?.rating_avg ?? rawRating),
      rating_count: Number(updatedCtrl?.rating_count ?? 1),
    },
  });
}

/**
 * DELETE /api/v1/controls/:id/reviews
 * Removes caller's own review (or ?review_id= when caller is an administrator).
 */
export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const { user } = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json(
      { status: 'error', message: 'Authentication required.' },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const targetReviewId = sanitizeText(searchParams.get('review_id') || '', 64);

  const admin = createAdminSupabaseClient();
  const controlId = await resolveControlIdFromParam(admin, id);
  if (!controlId) {
    return NextResponse.json(
      { status: 'error', message: 'Control not found.' },
      { status: 404 }
    );
  }
  const { data: callerProf } = await admin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  const isAdmin = callerProf?.role === 'admin';

  if (targetReviewId && isAdmin) {
    const { error } = await admin
      .from('control_reviews')
      .delete()
      .eq('id', targetReviewId)
      .eq('control_id', controlId);

    if (error) {
      return NextResponse.json(
        { status: 'error', message: error.message },
        { status: 400 }
      );
    }
  } else {
    const { error } = await admin
      .from('control_reviews')
      .delete()
      .eq('control_id', controlId)
      .eq('user_id', user.id);

    if (error) {
      return NextResponse.json(
        { status: 'error', message: error.message },
        { status: 400 }
      );
    }
  }

  const { data: updatedCtrl } = await admin
    .from('controls')
    .select('rating_avg, rating_count')
    .eq('id', controlId)
    .maybeSingle();

  return NextResponse.json({
    status: 'success',
    summary: {
      rating_avg: Number(updatedCtrl?.rating_avg ?? 0),
      rating_count: Number(updatedCtrl?.rating_count ?? 0),
    },
  });
}
