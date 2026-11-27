import { notFound, permanentRedirect } from 'next/navigation';
import { getSiteOrigin } from '@/lib/site';
import ControlDetailView from '@/components/pages/ControlDetailView';
import { enrichControlRowsWithProfiles } from '@/lib/marketplace';
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from '@/lib/supabase/server';
import type { ControlRow } from '@/lib/types';
import { looksLikeControlId } from '@/lib/slug';

export const dynamic = 'force-dynamic';

export default async function ControlDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cleanId = decodeURIComponent(id).trim().toLowerCase();
  const isLegacyId = looksLikeControlId(cleanId);

  const origin = getSiteOrigin();

  const admin = createAdminSupabaseClient();
  const { data: rowData } = await admin
    .from('controls')
    .select('*')
    .eq(isLegacyId ? 'id' : 'slug', cleanId)
    .maybeSingle();

  if (!rowData) {
    notFound();
  }

  const row = rowData as ControlRow;

  if (isLegacyId && row.slug) {
    permanentRedirect(`/controls/${row.slug}`);
  }

  // Enforce Draft privacy server-side
  if (row.status === 'draft') {
    const ssrClient = await createServerSupabaseClient();
    const {
      data: { user },
    } = await ssrClient.auth.getUser();
    if (!user) {
      notFound();
    }
    if (user.id !== row.user_id) {
      const { data: prof } = await admin
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();
      if (prof?.role !== 'admin') {
        notFound();
      }
    }
  }

  const [formatted] = await enrichControlRowsWithProfiles([row], origin, true);

  const { data: relatedRaw } = await admin
    .from('controls')
    .select('*')
    .eq('status', 'published')
    .eq('category', row.category)
    .neq('id', row.id)
    .order('downloads', { ascending: false })
    .limit(4);

  const relatedControls = await enrichControlRowsWithProfiles(
    (relatedRaw || []) as ControlRow[],
    origin,
    false
  );

  return (
    <ControlDetailView
      initialControl={formatted}
      relatedControls={relatedControls}
    />
  );
}
