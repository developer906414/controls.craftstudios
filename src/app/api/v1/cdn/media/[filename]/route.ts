import { NextRequest, NextResponse } from 'next/server';
import { sanitizeText } from '@/lib/security';
import { fetchFromOnlyFilesRaw } from '@/lib/storage';
import { createAdminSupabaseClient } from '@/lib/supabase/server';

interface MediaAssetRow {
  id: string;
  mime_type: string;
  ext: string;
  supabase_bucket: string | null;
  supabase_path: string | null;
  onlyfiles_id: string | null;
  onlyfiles_name: string | null;
}

/**
 * GET /api/v1/cdn/media/[filename]
 * Streams raw PNG/JPG/WebP bytes for control icons, gallery screenshots, and user avatars
 * backed by permanent Hybrid Storage (Supabase Storage + OnlyFiles expire=0).
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const assetId = sanitizeText(
    filename.replace(/\.(png|jpg|jpeg|webp)$/i, ''),
    64
  );

  if (!assetId) {
    return new NextResponse('Not found', { status: 404 });
  }

  const supabase = createAdminSupabaseClient();
  const { data } = await supabase
    .from('media_assets')
    .select(
      'id, mime_type, ext, supabase_bucket, supabase_path, onlyfiles_id, onlyfiles_name'
    )
    .eq('id', assetId)
    .maybeSingle();

  if (!data) {
    return new NextResponse('Media asset not found', { status: 404 });
  }

  const row = data as MediaAssetRow;
  let bytes: ArrayBuffer | null = null;
  let mime = row.mime_type || 'image/png';

  if (row.supabase_bucket && row.supabase_path) {
    const { data: blob } = await supabase.storage
      .from(row.supabase_bucket)
      .download(row.supabase_path);
    if (blob) {
      bytes = await blob.arrayBuffer();
      if (blob.type) mime = blob.type;
    }
  }

  if (!bytes && row.onlyfiles_id) {
    const ofRes = await fetchFromOnlyFilesRaw(
      row.onlyfiles_id,
      row.onlyfiles_name || `${row.id}.${row.ext || 'png'}`
    );
    if (ofRes) {
      bytes = await ofRes.arrayBuffer();
    }
  }

  if (!bytes) {
    return new NextResponse('Media asset unavailable', { status: 502 });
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
