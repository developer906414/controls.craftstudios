import type { SupabaseClient } from '@supabase/supabase-js';
import { looksLikeControlId } from '@/lib/slug';

/**
 * Resolve a public route parameter (legacy `ctrl_…` id or pretty slug) to the
 * canonical numeric-ish control id used by foreign keys (reviews, download logs).
 */
export async function resolveControlIdFromParam(
  admin: SupabaseClient,
  raw: string | undefined | null
): Promise<string | null> {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return null;
  if (looksLikeControlId(clean)) return clean;
  const { data } = await admin
    .from('controls')
    .select('id')
    .eq('slug', clean)
    .maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}
