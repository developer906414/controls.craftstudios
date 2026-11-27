import ExploreView from '@/components/pages/ExploreView';
import { getSiteOrigin } from '@/lib/site';
import { enrichControlRowsWithProfiles } from '@/lib/marketplace';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import type { ControlRow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.trim() : '';
  const tag =
    typeof sp.tag === 'string'
      ? sp.tag
      : typeof sp.category === 'string'
        ? sp.category
        : 'all';
  const device = typeof sp.device === 'string' ? sp.device : 'all';
  const sort = typeof sp.sort === 'string' ? sp.sort : 'trending';
  const featured = sp.featured === '1';

  const origin = getSiteOrigin();

  const supabase = createAdminSupabaseClient();
  let query = supabase
    .from('controls')
    .select('*', { count: 'exact' })
    .eq('status', 'published');

  if (featured) query = query.eq('is_featured', true);
  if (tag && tag !== 'all') query = query.ilike('category', tag);
  if (device && ['phone', 'tablet', 'universal'].includes(device)) {
    query = query.eq('device_type', device);
  }
  if (q) {
    const safe = q.replace(/[%_,()."'\\]/g, ' ').trim();
    if (safe) {
      query = query.or(
        `title.ilike.%${safe}%,short_description.ilike.%${safe}%,description.ilike.%${safe}%,author.ilike.%${safe}%`
      );
    }
  }

  if (sort === 'newest') {
    query = query.order('created_at', { ascending: false });
  } else if (sort === 'rating') {
    query = query
      .order('rating_avg', { ascending: false })
      .order('rating_count', { ascending: false })
      .order('downloads', { ascending: false });
  } else {
    query = query
      .order('downloads', { ascending: false })
      .order('created_at', { ascending: false });
  }

  const { data, count } = await query.range(0, 11);
  const initialControls = await enrichControlRowsWithProfiles(
    (data || []) as ControlRow[],
    origin,
    true
  );

  return (
    <ExploreView
      initialControls={initialControls}
      initialTotal={count ?? initialControls.length}
      initialQuery={q}
      initialCategory={tag}
      initialDevice={device}
      initialSort={sort}
      initialFeatured={featured}
    />
  );
}
