/**
 * ImgBB image hosting integration (https://api.imgbb.com).
 * Used for ALL user-uploaded images (avatars, control icons, preview images,
 * HUD screenshots) so they are served from ImgBB's fast CDN and remain
 * visible regardless of the app's own storage/CDN state.
 *
 * Requires `IMGBB_API_KEY` (server-side only, never exposed to the client).
 */

const IMGBB_UPLOAD_URL = 'https://api.imgbb.com/1/upload';

export interface ImgBBUploadResult {
  /** Direct permanent URL of the uploaded image (i.ibb.co). */
  url: string;
  /** ImgBB display URL (same as url for our purposes). */
  displayUrl: string;
  /** Optional thumbnail URL returned by ImgBB. */
  thumbUrl: string | null;
  sizeBytes: number;
}

export async function uploadImageToImgBB(
  buffer: Buffer,
  name: string
): Promise<ImgBBUploadResult> {
  const key = process.env.IMGBB_API_KEY;
  if (!key) {
    throw new Error('IMGBB_API_KEY is not configured');
  }

  const body = new URLSearchParams();
  body.set('key', key);
  body.set('image', buffer.toString('base64'));
  body.set('name', name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 90));

  const res = await fetch(IMGBB_UPLOAD_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    throw new Error(`ImgBB upload HTTP ${res.status}`);
  }

  const payload = (await res.json()) as {
    success?: boolean;
    data?: {
      url?: string;
      display_url?: string;
      thumb?: { url?: string };
    };
    error?: { message?: string };
  };

  const url = payload?.data?.url;
  if (!url) {
    throw new Error(payload?.error?.message || 'ImgBB did not return an image URL');
  }

  return {
    url,
    displayUrl: payload?.data?.display_url || url,
    thumbUrl: payload?.data?.thumb?.url ?? null,
    sizeBytes: buffer.byteLength,
  };
}
