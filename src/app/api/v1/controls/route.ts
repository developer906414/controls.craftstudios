import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { enrichControlRowsWithProfiles } from '@/lib/marketplace';
import {
  MAX_ICON_SIZE_BYTES,
  MAX_IMAGE_SIZE_BYTES,
  checkDdosBurstGuard,
  getClientFingerprint,
  getPublicOrigin,
  normalizeCategory,
  normalizeDeviceType,
  normalizeStatus,
  sanitizeAdditionalInfo,
  sanitizeText,
  validateControlJsonBuffer,
  validateExternalDownloadUrl,
  validatePreviewImageBuffer,
} from '@/lib/security';
import {
  uploadControlAssetsHybrid,
  uploadMediaAssetPermanent,
} from '@/lib/storage';
import { ensureUniqueControlSlug } from '@/lib/slug';
import {
  createAdminSupabaseClient,
  createUserScopedSupabaseClient,
  getAuthenticatedUser,
} from '@/lib/supabase/server';
import type { ControlRow, DownloadSourceType, LayoutSummary } from '@/lib/types';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

/**
 * GET /api/v1/controls
 * Public Launcher + Marketplace Discovery Endpoint.
 * Supports: ?q=, ?tag=/category=, ?device=, ?version=, ?featured=1, ?sort=popular|trending|downloads|rating|newest,
 * ?mine=1, ?status=published|draft|all, ?user_id=, ?page=, ?limit=
 */
export async function GET(req: NextRequest) {
  const fp = getClientFingerprint(req);
  const burst = checkDdosBurstGuard(`list:${fp}`, 240);
  if (!burst.allowed) {
    return NextResponse.json(
      {
        status: 'error',
        message: 'Too many requests. Please slow down briefly.',
        data: [],
      },
      {
        status: 429,
        headers: { 'Retry-After': String(burst.retryAfterSec) },
      }
    );
  }

  const { searchParams } = new URL(req.url);
  const rawQuery = sanitizeText(searchParams.get('q') || '', 64);
  const rawTag = sanitizeText(
    searchParams.get('tag') || searchParams.get('category') || '',
    32
  );
  const rawDevice = sanitizeText(
    searchParams.get('device') || '',
    20
  ).toLowerCase();
  const sort = (searchParams.get('sort') || 'popular').toLowerCase();
  const featuredOnly = searchParams.get('featured') === '1';
  const mine = searchParams.get('mine') === '1';
  const filterUserId = sanitizeText(searchParams.get('user_id') || '', 64);
  const statusParam = (searchParams.get('status') || 'published').toLowerCase();

  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, parseInt(searchParams.get('limit') || '20', 10) || 20)
  );
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const supabase = createAdminSupabaseClient();
  let query = supabase.from('controls').select('*', { count: 'exact' });

  if (mine) {
    const { user } = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json(
        { status: 'error', message: 'Authentication required.', data: [] },
        { status: 401 }
      );
    }
    query = query.eq('user_id', user.id);
    if (statusParam === 'published' || statusParam === 'draft') {
      query = query.eq('status', statusParam);
    }
  } else {
    // Public marketplace & Launcher only ever see published controls (unless admin explicitly moderates)
    let canSeeAll = false;
    if (statusParam === 'all' || statusParam === 'draft') {
      const { user } = await getAuthenticatedUser(req);
      if (user) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle();
        if (prof?.role === 'admin') {
          canSeeAll = true;
        }
      }
    }
    if (!canSeeAll) {
      query = query.eq('status', 'published');
    } else if (statusParam === 'draft') {
      query = query.eq('status', 'draft');
    }

    if (filterUserId) {
      query = query.eq('user_id', filterUserId);
    }
  }

  if (featuredOnly) {
    query = query.eq('is_featured', true);
  }

  if (rawTag && rawTag.toLowerCase() !== 'all') {
    query = query.ilike('category', rawTag.replace(/[%_]/g, ''));
  }

  if (rawDevice && ['phone', 'tablet', 'universal'].includes(rawDevice)) {
    query = query.eq('device_type', rawDevice);
  }

  if (rawQuery) {
    const safeTerm = rawQuery.replace(/[%_,()."'\\]/g, ' ').trim();
    if (safeTerm) {
      query = query.or(
        `title.ilike.%${safeTerm}%,short_description.ilike.%${safeTerm}%,description.ilike.%${safeTerm}%,author.ilike.%${safeTerm}%`
      );
    }
  }

  if (sort === 'newest' || sort === 'recent' || sort === 'latest') {
    query = query.order('created_at', { ascending: false });
  } else if (sort === 'rating' || sort === 'ratings' || sort === 'top_rated') {
    query = query
      .order('rating_avg', { ascending: false })
      .order('rating_count', { ascending: false })
      .order('downloads', { ascending: false });
  } else if (sort === 'trending') {
    query = query
      .order('is_featured', { ascending: false })
      .order('downloads', { ascending: false })
      .order('created_at', { ascending: false });
  } else {
    query = query
      .order('downloads', { ascending: false })
      .order('created_at', { ascending: false });
  }

  const { data, error, count } = await query.range(from, to);

  if (error) {
    return NextResponse.json(
      {
        status: 'error',
        message: 'Failed to load control layouts.',
        data: [],
      },
      { status: 500 }
    );
  }

  const origin = getPublicOrigin(req);
  const items = await enrichControlRowsWithProfiles(
    (data || []) as ControlRow[],
    origin,
    true
  );
  const total = count ?? items.length;

  return NextResponse.json(
    {
      status: 'success',
      data: items,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(1, Math.ceil(total / limit)),
      },
    },
    {
      headers: mine
        ? { 'Cache-Control': 'private, no-store' }
        : {
            'Cache-Control':
              'public, s-maxage=30, stale-while-revalidate=120',
          },
    }
  );
}

/**
 * POST /api/v1/controls
 * Developer Studio Complete Control Upload Endpoint (also backward-compatible with 4-field uploads).
 * Supports unlimited uploads, Draft vs Publish, Icons, Gallery Screenshots, Versions, and File or HTTPS Link.
 */
export async function POST(req: NextRequest) {
  const { user, accessToken } = await getAuthenticatedUser(req);
  if (!user || !accessToken) {
    return NextResponse.json(
      {
        status: 'error',
        message: 'Please sign in to upload controls in Developer Studio.',
      },
      { status: 401 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      {
        status: 'error',
        message: 'Invalid multipart/form-data upload payload.',
      },
      { status: 400 }
    );
  }

  const title = sanitizeText(formData.get('title'), 80);
  const rawShort = sanitizeText(formData.get('short_description'), 180);
  const rawFull = sanitizeText(
    formData.get('full_description') || formData.get('description'),
    5500,
    true
  );
  const shortDescription =
    rawShort || rawFull.slice(0, 160) || `${title} — Minecraft Control Pack`;
  const fullDescription = rawFull || shortDescription;
  const legacyDescription = fullDescription.slice(0, 5800);

  const category = normalizeCategory(formData.get('category'));
  const deviceType = normalizeDeviceType(formData.get('device_type'));
  const status = normalizeStatus(formData.get('status'));
  const additionalInfo = sanitizeAdditionalInfo(
    formData.get('additional_info')
  );

  if (title.length < 3) {
    return NextResponse.json(
      {
        status: 'error',
        message: 'Control Name must be between 3 and 80 characters.',
      },
      { status: 400 }
    );
  }

  const extUrlCheck = validateExternalDownloadUrl(
    formData.get('external_download_url')
  );
  if (!extUrlCheck.ok) {
    return NextResponse.json(
      { status: 'error', message: extUrlCheck.error },
      { status: 400 }
    );
  }

  const controlFile = formData.get('control_file');
  const hasControlFile = controlFile instanceof File && controlFile.size > 0;
  const externalDownloadUrl = extUrlCheck.url;

  if (!hasControlFile && !externalDownloadUrl) {
    return NextResponse.json(
      {
        status: 'error',
        message:
          'Provide either a Control .json File or a valid HTTPS Download Link.',
      },
      { status: 400 }
    );
  }

  const previewFile = formData.get('preview_image');
  if (!(previewFile instanceof File) || previewFile.size === 0) {
    return NextResponse.json(
      {
        status: 'error',
        message: 'A Preview Image (.png, .jpg, or .webp) is required.',
      },
      { status: 400 }
    );
  }

  let cleanJsonBuffer: Buffer | null = null;
  let layoutSummary: LayoutSummary = {
    version: 1,
    buttonCount: 0,
    buttons: [],
  };

  if (hasControlFile) {
    const jsonRawBuffer = Buffer.from(await controlFile.arrayBuffer());
    const jsonValidation = validateControlJsonBuffer(
      jsonRawBuffer,
      controlFile.name
    );
    if (!jsonValidation.ok) {
      return NextResponse.json(
        { status: 'error', message: jsonValidation.error },
        { status: 400 }
      );
    }
    cleanJsonBuffer = jsonValidation.cleanBuffer;
    layoutSummary = jsonValidation.layoutSummary;
  }

  const previewRawBuffer = Buffer.from(await previewFile.arrayBuffer());
  const previewValidation = validatePreviewImageBuffer(
    previewRawBuffer,
    previewFile.name,
    MAX_IMAGE_SIZE_BYTES
  );
  if (!previewValidation.ok) {
    return NextResponse.json(
      { status: 'error', message: previewValidation.error },
      { status: 400 }
    );
  }

  // Optional Main Icon / Thumbnail
  const iconFile = formData.get('icon_image');
  let validatedIcon: {
    buffer: Buffer;
    ext: 'png' | 'jpg' | 'webp';
    mime: 'image/png' | 'image/jpeg' | 'image/webp';
  } | null = null;

  if (iconFile instanceof File && iconFile.size > 0) {
    const iconBuf = Buffer.from(await iconFile.arrayBuffer());
    const iconCheck = validatePreviewImageBuffer(
      iconBuf,
      iconFile.name,
      MAX_ICON_SIZE_BYTES
    );
    if (!iconCheck.ok) {
      return NextResponse.json(
        { status: 'error', message: `Main Icon error: ${iconCheck.error}` },
        { status: 400 }
      );
    }
    validatedIcon = {
      buffer: iconBuf,
      ext: iconCheck.ext,
      mime: iconCheck.mime,
    };
  }

  // Optional Gallery Screenshots (up to 4)
  const screenshotEntries = formData.getAll('screenshots');
  const validatedScreenshots: {
    buffer: Buffer;
    ext: 'png' | 'jpg' | 'webp';
    mime: 'image/png' | 'image/jpeg' | 'image/webp';
  }[] = [];

  for (const entry of screenshotEntries.slice(0, 4)) {
    if (entry instanceof File && entry.size > 0) {
      const sBuf = Buffer.from(await entry.arrayBuffer());
      const sCheck = validatePreviewImageBuffer(
        sBuf,
        entry.name,
        MAX_IMAGE_SIZE_BYTES
      );
      if (!sCheck.ok) {
        return NextResponse.json(
          { status: 'error', message: `Screenshot error: ${sCheck.error}` },
          { status: 400 }
        );
      }
      validatedScreenshots.push({
        buffer: sBuf,
        ext: sCheck.ext,
        mime: sCheck.mime,
      });
    }
  }

  const userClient = createUserScopedSupabaseClient(accessToken);
  const adminClient = createAdminSupabaseClient();

  const { data: profileRow } = await adminClient
    .from('profiles')
    .select('display_name, username, role')
    .eq('id', user.id)
    .maybeSingle();

  const rawAuthor =
    profileRow?.display_name ||
    profileRow?.username ||
    user.user_metadata?.display_name ||
    user.user_metadata?.username ||
    user.user_metadata?.full_name ||
    user.email?.split('@')[0] ||
    'Creator';
  const author = sanitizeText(rawAuthor, 50) || 'Creator';

  // Auto-upgrade regular user to 'creator' upon publishing/saving in Developer Studio
  if (profileRow && profileRow.role === 'user') {
    await adminClient
      .from('profiles')
      .update({ role: 'creator' })
      .eq('id', user.id);
  }

  const shortId = `ctrl_${crypto.randomBytes(4).toString('hex')}`;
  const origin = getPublicOrigin(req);
  const slug = await ensureUniqueControlSlug(adminClient, title);

  let storageRes;
  let iconUrl: string | null = null;
  const screenshotUrls: string[] = [];

  try {
    storageRes = await uploadControlAssetsHybrid({
      userId: user.id,
      controlShortId: shortId,
      jsonBuffer: cleanJsonBuffer,
      previewBuffer: previewRawBuffer,
      previewExt: previewValidation.ext,
      previewMime: previewValidation.mime,
    });

    if (validatedIcon) {
      const uploadedIcon = await uploadMediaAssetPermanent({
        userId: user.id,
        kind: 'icon',
        buffer: validatedIcon.buffer,
        ext: validatedIcon.ext,
        mime: validatedIcon.mime,
        origin,
      });
      iconUrl = uploadedIcon.url;
    }

    if (validatedScreenshots.length > 0) {
      const uploadedScreens = await Promise.all(
        validatedScreenshots.map((sc) =>
          uploadMediaAssetPermanent({
            userId: user.id,
            kind: 'screenshot',
            buffer: sc.buffer,
            ext: sc.ext,
            mime: sc.mime,
            origin,
          })
        )
      );
      for (const u of uploadedScreens) {
        screenshotUrls.push(u.url);
      }
    }
  } catch (err) {
    return NextResponse.json(
      {
        status: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Permanent storage upload failed.',
      },
      { status: 502 }
    );
  }

  const previewUrl =
    storageRes.imgbbPreviewUrl ??
    `${origin}/api/v1/cdn/previews/${shortId}.${previewValidation.ext}`;
  const cdnDownloadUrl = cleanJsonBuffer
    ? `${origin}/api/v1/cdn/files/${shortId}.json`
    : externalDownloadUrl!;

  let downloadSourceType: DownloadSourceType = 'file';
  if (cleanJsonBuffer && externalDownloadUrl) {
    downloadSourceType = 'both';
  } else if (!cleanJsonBuffer && externalDownloadUrl) {
    downloadSourceType = 'link';
  }

  const allScreenshots = [previewUrl, ...screenshotUrls];

  const { data: inserted, error: insertError } = await userClient
    .from('controls')
    .insert({
      id: shortId,
      slug,
      user_id: user.id,
      author,
      title,
      description: legacyDescription,
      short_description: shortDescription,
      full_description: fullDescription,
      device_type: deviceType,
      category,
      file_size_bytes: cleanJsonBuffer ? cleanJsonBuffer.byteLength : 0,
      preview_size_bytes: previewRawBuffer.byteLength,
      button_count: layoutSummary.buttonCount,
      layout_summary: layoutSummary,
      storage_provider: storageRes.storageProvider,
      onlyfiles_file_id: storageRes.onlyfilesFileId,
      onlyfiles_file_name: storageRes.onlyfilesFileName,
      onlyfiles_preview_id: storageRes.onlyfilesPreviewId,
      onlyfiles_preview_name: storageRes.onlyfilesPreviewName,
      supabase_file_path: storageRes.supabaseFilePath,
      supabase_preview_path: storageRes.supabasePreviewPath,
      preview_url: previewUrl,
      icon_url: iconUrl || previewUrl,
      screenshots: allScreenshots,
      download_url: cdnDownloadUrl,
      external_download_url: externalDownloadUrl,
      download_source_type: downloadSourceType,
      additional_info: additionalInfo,
      status,
    })
    .select('*')
    .single();

  if (insertError || !inserted) {
    return NextResponse.json(
      {
        status: 'error',
        message: insertError?.message || 'Database insert rejected by RLS.',
      },
      { status: 400 }
    );
  }

  const [formatted] = await enrichControlRowsWithProfiles(
    [inserted as ControlRow],
    origin,
    true
  );

  return NextResponse.json(
    {
      status: 'success',
      data: formatted,
      storage: {
        provider: storageRes.storageProvider,
        permanent: true,
        onlyfiles_id: storageRes.onlyfilesFileId,
      },
    },
    { status: 201 }
  );
}
