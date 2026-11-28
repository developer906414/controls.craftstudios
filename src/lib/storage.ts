import crypto from 'crypto';
import { createAdminSupabaseClient } from './supabase/server';
import { uploadImageToImgBB } from './imgbb';

const ONLYFILES_UPLOAD_URL =
  process.env.ONLYFILES_API_URL || 'https://api.onlyfiles.com/v1/upload';

const SAFE_OF_ID_RE = /^[a-zA-Z0-9_-]{6,32}$/;
const SAFE_FILENAME_RE = /[^a-zA-Z0-9_.-]/g;

export interface OnlyFilesUploadResult {
  id: string;
  name: string;
  fullUrl: string;
}

/**
 * Uploads a validated buffer permanently to OnlyFiles (`expire=0` = NEVER EXPIRES, Unlimited Storage).
 */
export async function uploadToOnlyFilesPermanent(
  buffer: Buffer,
  filename: string,
  mimeType: string
): Promise<OnlyFilesUploadResult> {
  const safeName = filename.replace(SAFE_FILENAME_RE, '_');
  const form = new FormData();
  const uint8 = new Uint8Array(buffer);
  const blob = new Blob([uint8], { type: mimeType });
  form.append('file', blob, safeName);
  form.append('expire', '0');

  const res = await fetch(ONLYFILES_UPLOAD_URL, {
    method: 'POST',
    body: form,
  });

  if (!res.ok) {
    throw new Error(`OnlyFiles upload HTTP ${res.status}`);
  }

  const payload = (await res.json()) as {
    status?: boolean;
    data?: {
      file?: {
        url?: { full?: string };
        metadata?: { id?: string; name?: string };
      };
    };
    error?: { message?: string };
  };

  const fileId = payload?.data?.file?.metadata?.id || '';
  const storedName = payload?.data?.file?.metadata?.name || safeName;
  if (!payload?.status || !SAFE_OF_ID_RE.test(fileId)) {
    throw new Error(
      payload?.error?.message || 'OnlyFiles did not return a valid file ID'
    );
  }

  return {
    id: fileId,
    name: storedName.replace(SAFE_FILENAME_RE, '_'),
    fullUrl: `https://onlyfiles.com/${fileId}/${storedName.replace(SAFE_FILENAME_RE, '_')}`,
  };
}

/**
 * Resolves OnlyFiles' fresh HMAC-signed `/dl/{timestamp}.{sig}/{id}/{name}` raw binary stream
 * server-side so browsers & launchers receive pure raw JSON/WebP/PNG bytes with ZERO HTML/ads!
 */
export async function fetchFromOnlyFilesRaw(
  onlyfilesId: string,
  filename: string
): Promise<Response | null> {
  if (!SAFE_OF_ID_RE.test(onlyfilesId)) return null;
  const safeName = filename.replace(SAFE_FILENAME_RE, '_');
  const pageUrl = `https://onlyfiles.com/${encodeURIComponent(onlyfilesId)}/${encodeURIComponent(safeName)}`;

  const pageRes = await fetch(pageUrl, {
    headers: {
      'User-Agent': 'CSLauncher-CDN-Resolver/1.0',
      Accept: 'text/html',
    },
    cache: 'no-store',
  });

  if (!pageRes.ok) return null;
  const html = await pageRes.text();

  const dlMatch = html.match(
    /https:\/\/onlyfiles\.com\/dl\/[0-9]+\.[a-f0-9]+\/[a-zA-Z0-9_-]+\/[^"'\s<>]+/i
  );
  if (!dlMatch) return null;

  const rawRes = await fetch(dlMatch[0], {
    headers: {
      'User-Agent': 'CSLauncher-CDN-Resolver/1.0',
    },
    cache: 'no-store',
  });

  if (!rawRes.ok) return null;
  return rawRes;
}

export interface HybridStorageUploadResult {
  storageProvider: 'hybrid' | 'onlyfiles' | 'supabase' | 'external';
  onlyfilesFileId: string | null;
  onlyfilesFileName: string | null;
  onlyfilesPreviewId: string | null;
  onlyfilesPreviewName: string | null;
  supabaseFilePath: string | null;
  supabasePreviewPath: string | null;
  /** Permanent ImgBB CDN URL for the preview image; null when ImgBB is unavailable. */
  imgbbPreviewUrl: string | null;
}

/**
 * Dual-redundant permanent upload for main preview screenshot + optional JSON control file.
 */
export async function uploadControlAssetsHybrid(params: {
  userId: string;
  controlShortId: string;
  jsonBuffer: Buffer | null;
  previewBuffer: Buffer;
  previewExt: 'png' | 'jpg' | 'webp';
  previewMime: 'image/png' | 'image/jpeg' | 'image/webp';
}): Promise<HybridStorageUploadResult> {
  const {
    userId,
    controlShortId,
    jsonBuffer,
    previewBuffer,
    previewExt,
    previewMime,
  } = params;

  const jsonFilename = `${controlShortId}.json`;
  const previewFilename = `${controlShortId}.${previewExt}`;
  const sbJsonPath = `${userId}/${jsonFilename}`;
  const sbPreviewPath = `${userId}/${previewFilename}`;

  const admin = createAdminSupabaseClient();

  const [ofPreviewSettled, sbPreviewSettled, ofJsonSettled, sbJsonSettled, imgbbPreviewSettled] =
    await Promise.allSettled([
      uploadToOnlyFilesPermanent(previewBuffer, previewFilename, previewMime),
      admin.storage.from('control-previews').upload(sbPreviewPath, previewBuffer, {
        contentType: previewMime,
        upsert: true,
      }),
      jsonBuffer
        ? uploadToOnlyFilesPermanent(jsonBuffer, jsonFilename, 'application/json')
        : Promise.resolve(null),
      jsonBuffer
        ? admin.storage.from('control-files').upload(sbJsonPath, jsonBuffer, {
            contentType: 'application/json',
            upsert: true,
          })
        : Promise.resolve(null),
      uploadImageToImgBB(previewBuffer, previewFilename),
    ]);

  const imgbbPreview =
    imgbbPreviewSettled.status === 'fulfilled' ? imgbbPreviewSettled.value : null;

  const ofPreview =
    ofPreviewSettled.status === 'fulfilled' ? ofPreviewSettled.value : null;
  const sbPreviewOk =
    sbPreviewSettled.status === 'fulfilled' &&
    sbPreviewSettled.value !== null &&
    !sbPreviewSettled.value.error;

  const ofJson =
    ofJsonSettled.status === 'fulfilled' ? ofJsonSettled.value : null;
  const sbJsonOk =
    sbJsonSettled.status === 'fulfilled' &&
    sbJsonSettled.value !== null &&
    !sbJsonSettled.value.error;

  const hasPreview = Boolean(ofPreview || sbPreviewOk || imgbbPreview);
  const hasJson = jsonBuffer ? Boolean(ofJson || sbJsonOk) : true;

  if (!hasPreview || !hasJson) {
    throw new Error(
      'Permanent storage upload failed on both OnlyFiles and Supabase Storage.'
    );
  }

  let storageProvider: 'hybrid' | 'onlyfiles' | 'supabase' | 'external' =
    'hybrid';
  if (!jsonBuffer) {
    storageProvider = ofPreview && sbPreviewOk ? 'hybrid' : 'external';
  } else if (ofJson && ofPreview && sbJsonOk && sbPreviewOk) {
    storageProvider = 'hybrid';
  } else if (ofJson && ofPreview) {
    storageProvider = 'onlyfiles';
  } else {
    storageProvider = 'supabase';
  }

  return {
    storageProvider,
    onlyfilesFileId: ofJson?.id ?? null,
    onlyfilesFileName: ofJson?.name ?? null,
    onlyfilesPreviewId: ofPreview?.id ?? null,
    onlyfilesPreviewName: ofPreview?.name ?? null,
    supabaseFilePath: jsonBuffer && sbJsonOk ? sbJsonPath : null,
    supabasePreviewPath: sbPreviewOk ? sbPreviewPath : null,
    imgbbPreviewUrl: imgbbPreview?.url ?? null,
  };
}

/**
 * Permanently uploads an icon, screenshot, or avatar to OnlyFiles (expire=0) + Supabase Storage
 * and registers it in `public.media_assets` for raw Edge streaming via `/api/v1/cdn/media/[filename]`.
 */
export async function uploadMediaAssetPermanent(params: {
  userId: string;
  kind: 'icon' | 'screenshot' | 'avatar';
  buffer: Buffer;
  ext: 'png' | 'jpg' | 'webp';
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
  origin: string;
}): Promise<{ assetId: string; url: string }> {
  const { userId, kind, buffer, ext, mime, origin } = params;
  const prefix = kind === 'avatar' ? 'avt' : kind === 'icon' ? 'ico' : 'scr';
  const assetId = `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
  const filename = `${assetId}.${ext}`;

  // Primary path: ImgBB CDN — fast, permanent, works everywhere.
  // Falls through to the hybrid Supabase/OnlyFiles path on any ImgBB failure.
  try {
    const imgbb = await uploadImageToImgBB(buffer, filename);
    return { assetId, url: imgbb.url };
  } catch {
    // fall through to hybrid storage below
  }

  const bucket = kind === 'avatar' ? 'avatars' : 'control-media';
  const sbPath = `${userId}/${filename}`;

  const admin = createAdminSupabaseClient();

  const [ofSettled, sbSettled] = await Promise.allSettled([
    uploadToOnlyFilesPermanent(buffer, filename, mime),
    admin.storage.from(bucket).upload(sbPath, buffer, {
      contentType: mime,
      upsert: true,
    }),
  ]);

  const ofRes = ofSettled.status === 'fulfilled' ? ofSettled.value : null;
  const sbOk =
    sbSettled.status === 'fulfilled' && !sbSettled.value.error;

  if (!ofRes && !sbOk) {
    throw new Error(`Failed to store ${kind} image permanently.`);
  }

  const { error } = await admin.from('media_assets').insert({
    id: assetId,
    user_id: userId,
    kind,
    mime_type: mime,
    ext,
    size_bytes: buffer.byteLength,
    supabase_bucket: sbOk ? bucket : null,
    supabase_path: sbOk ? sbPath : null,
    onlyfiles_id: ofRes?.id ?? null,
    onlyfiles_name: ofRes?.name ?? null,
  });

  if (error) {
    throw new Error(`Failed to register media asset: ${error.message}`);
  }

  return {
    assetId,
    url: `${origin}/api/v1/cdn/media/${assetId}.${ext}`,
  };
}
