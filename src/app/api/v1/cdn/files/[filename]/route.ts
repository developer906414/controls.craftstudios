import { NextRequest, NextResponse } from 'next/server';
import { sanitizeText } from '@/lib/security';
import { fetchFromOnlyFilesRaw } from '@/lib/storage';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import type { ControlRow } from '@/lib/types';

/**
 * GET /api/v1/cdn/files/ctrl_98234.json
 * Direct Permanent Raw Control JSON CDN Endpoint.
 * Serves pure application/json with global Edge caching (zero HTML wrappers, zero expiry).
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const baseId = sanitizeText(filename.replace(/\.json$/i, ''), 64);

  if (!baseId) {
    return NextResponse.json(
      { status: 'error', message: 'Invalid control filename.' },
      { status: 400 }
    );
  }

  const supabase = createAdminSupabaseClient();
  const { data } = await supabase
    .from('controls')
    .select(
      'id, title, supabase_file_path, onlyfiles_file_id, onlyfiles_file_name'
    )
    .eq('id', baseId)
    .maybeSingle();

  if (!data) {
    return NextResponse.json(
      { status: 'error', message: 'Control file not found.' },
      { status: 404 }
    );
  }

  const row = data as Pick<
    ControlRow,
    | 'id'
    | 'title'
    | 'supabase_file_path'
    | 'onlyfiles_file_id'
    | 'onlyfiles_file_name'
  >;

  let bytes: ArrayBuffer | null = null;

  // 1. Primary fast stream from Supabase Storage mirror (if present)
  if (row.supabase_file_path) {
    const { data: blob } = await supabase.storage
      .from('control-files')
      .download(row.supabase_file_path);
    if (blob) {
      bytes = await blob.arrayBuffer();
    }
  }

  // 2. Permanent Unlimited Fallback / Primary from OnlyFiles (expire=0)
  if (!bytes && row.onlyfiles_file_id) {
    const ofRes = await fetchFromOnlyFilesRaw(
      row.onlyfiles_file_id,
      row.onlyfiles_file_name || `${row.id}.json`
    );
    if (ofRes) {
      bytes = await ofRes.arrayBuffer();
    }
  }

  if (!bytes) {
    return NextResponse.json(
      { status: 'error', message: 'Control JSON payload unavailable.' },
      { status: 502 }
    );
  }

  return new NextResponse(bytes, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${row.id}.json"`,
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      'Access-Control-Allow-Origin': '*',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
