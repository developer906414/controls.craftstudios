import type { SupabaseClient } from '@supabase/supabase-js';

/** Convert an arbitrary control title into a URL-safe slug. */
export function slugifyControlTitle(title: string): string {
  const base = title
    .normalize('NFKD')
    // strip combining diacritics
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '');
  return base || 'control';
}

/** Ensure the slug is unique across controls (appending -2, -3… when taken). */
export async function ensureUniqueControlSlug(
  supabase: SupabaseClient,
  desired: string,
  excludeId?: string
): Promise<string> {
  const base = slugifyControlTitle(desired);
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    let query = supabase.from('controls').select('id').eq('slug', candidate);
    if (excludeId) query = query.neq('id', excludeId);
    const { data, error } = await query.limit(1);
    if (error) {
      // On lookup failure, fall back to a unique-enough candidate
      return `${base}-${Date.now().toString(36)}`;
    }
    if (!data || data.length === 0) {
      return candidate;
    }
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** Decide whether a route parameter refers to a legacy ctrl_ id or a slug. */
export function looksLikeControlId(param: string): boolean {
  return /^ctrl_[a-z0-9]{6,12}$/i.test(param.trim());
}
