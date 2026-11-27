import { NextRequest, NextResponse } from 'next/server';
import { sanitizeText } from '@/lib/security';
import { fetchFromOnlyFilesRaw } from '@/lib/storage';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import type { ControlRow } from '@/lib/types';

function detectMimeFromExt(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return 'image/png';
}

/**
 * GET /api/v1/cdn/previews/ctrl_98234.webp
 * Direct Permanent Raw Preview Screenshot CDN Endpoint.
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const baseId = sanitizeText(
    filename.replace(/\.(png|jpg|jpeg|webp)$/i, ''),
    64
  );

  if (!baseId) {
    return new NextResponse('Not found', { status: 404 });
  }

  const supabase = createAdminSupabaseClient();
  const { data } = await supabase
    .from('controls')
    .select(
      'id, supabase_preview_path, onlyfiles_preview_id, onlyfiles_preview_name'
    )
    .eq('id', baseId)
    .maybeSingle();

  if (!data) {
    return new NextResponse('Preview not found', { status: 404 });
  }

  const row = data as Pick<
    ControlRow,
    | 'id'
    | 'supabase_preview_path'
    | 'onlyfiles_preview_id'
    | 'onlyfiles_preview_name'
  >;

  let bytes: ArrayBuffer | null = null;
  let mime = detectMimeFromExt(
    row.onlyfiles_preview_name || row.supabase_preview_path || filename
  );

  // 1. Primary fast stream from Supabase Storage mirror
  if (row.supabase_preview_path) {
    const { data: blob } = await supabase.storage
      .from('control-previews')
      .download(row.supabase_preview_path);
    if (blob) {
      bytes = await blob.arrayBuffer();
      if (blob.type) mime = blob.type;
    }
  }

  // 2. Permanent Unlimited Fallback / Primary from OnlyFiles (expire=0)
  if (!bytes && row.onlyfiles_preview_id) {
    const ofRes = await fetchFromOnlyFilesRaw(
      row.onlyfiles_preview_id,
      row.onlyfiles_preview_name || `${row.id}.png`
    );
    if (ofRes) {
      bytes = await ofRes.arrayBuffer();
    }
  }

  if (!bytes) {
    return new NextResponse('Preview unavailable', { status: 502 });
  }

  return new NextResponse(bytes, {
    status: 200,
    headers: {
      'Content-Type': mime,
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      'Access-Control-Allow-Origin': '*',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
