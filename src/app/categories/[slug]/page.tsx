import { notFound } from 'next/navigation';
import { getSiteOrigin } from '@/lib/site';
import ExploreView from '@/components/pages/ExploreView';
import { enrichControlRowsWithProfiles } from '@/lib/marketplace';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { getCategoryBySlug, type ControlRow } from '@/lib/types';

export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

export default async function CategoryDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const catMeta = getCategoryBySlug(slug);

  if (!catMeta) {
    notFound();
  }

  const origin = getSiteOrigin();

  const supabase = createAdminSupabaseClient();
  const { data, count } = await supabase
    .from('controls')
    .select('*', { count: 'exact' })
    .eq('status', 'published')
    .ilike('category', catMeta.id)
    .order('downloads', { ascending: false })
    .order('created_at', { ascending: false })
    .range(0, 11);

  const initialControls = await enrichControlRowsWithProfiles(
    (data || []) as ControlRow[],
    origin,
    true
  );

  return (
    <ExploreView
      initialControls={initialControls}
      initialTotal={count ?? initialControls.length}
      lockedCategoryMeta={catMeta}
    />
  );
}
