import { NextRequest, NextResponse } from 'next/server';
import {
  checkDdosBurstGuard,
  getClientFingerprint,
  getPublicOrigin,
  sanitizeText,
} from '@/lib/security';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { resolveControlIdFromParam } from '@/lib/control-lookup';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

/**
 * POST /api/v1/controls/:id/download
 * Atomically increments download counter and returns the control's configured download source
 * (either permanent CDN .json file URL or creator's verified HTTPS download link).
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const cleanId = sanitizeText(id, 64);
  if (!cleanId) {
    return NextResponse.json(
      { status: 'error', message: 'Control ID is required.' },
      { status: 400 }
    );
  }

  const fingerprint = getClientFingerprint(req);
  const burst = checkDdosBurstGuard(`dl:${fingerprint}`, 60);
  if (!burst.allowed) {
    return NextResponse.json(
      {
        status: 'error',
        message: 'Rate limit exceeded on download counter.',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(burst.retryAfterSec) },
      }
    );
  }

  const supabase = createAdminSupabaseClient();
  const resolvedId = await resolveControlIdFromParam(supabase, cleanId);
  if (!resolvedId) {
    return NextResponse.json(
      { status: 'error', message: 'Control layout not found.' },
      { status: 404 }
    );
  }
  const { data, error } = await supabase.rpc('increment_control_download', {
    p_control_id: resolvedId,
    p_fingerprint: fingerprint,
  });

  if (error) {
    return NextResponse.json(
      { status: 'error', message: 'Failed to record download.' },
      { status: 500 }
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    return NextResponse.json(
      { status: 'error', message: 'Control layout not found.' },
      { status: 404 }
    );
  }

  const origin = getPublicOrigin(req);
  const rawReturnedUrl = String(row.download_url || '');
  const isInternalCdn = rawReturnedUrl.includes('/api/v1/cdn/files/');
  const resolvedUrl =
    isInternalCdn || !rawReturnedUrl.startsWith('http')
      ? `${origin}/api/v1/cdn/files/${row.control_id}.json`
      : rawReturnedUrl;

  return NextResponse.json({
    status: 'success',
    data: {
      id: row.control_id,
      downloads: Number(row.downloads ?? 0),
      incremented: Boolean(row.incremented),
      download_url: resolvedUrl,
      is_external: !isInternalCdn && rawReturnedUrl.startsWith('http'),
    },
  });
}
