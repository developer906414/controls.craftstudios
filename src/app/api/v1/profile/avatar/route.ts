import { NextRequest, NextResponse } from 'next/server';
import {
  MAX_ICON_SIZE_BYTES,
  getPublicOrigin,
  validatePreviewImageBuffer,
} from '@/lib/security';
import { uploadMediaAssetPermanent } from '@/lib/storage';
import {
  createAdminSupabaseClient,
  getAuthenticatedUser,
} from '@/lib/supabase/server';

/**
 * POST /api/v1/profile/avatar
 * Uploads and sets the authenticated user's profile picture permanently.
 */
export async function POST(req: NextRequest) {
  const { user } = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json(
      { status: 'error', message: 'Authentication required.' },
      { status: 401 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { status: 'error', message: 'Invalid multipart upload.' },
      { status: 400 }
    );
  }

  const avatarFile = formData.get('avatar');
  if (!(avatarFile instanceof File) || avatarFile.size === 0) {
    return NextResponse.json(
      { status: 'error', message: 'Choose a .png, .jpg, or .webp image.' },
      { status: 400 }
    );
  }

  const buf = Buffer.from(await avatarFile.arrayBuffer());
  const val = validatePreviewImageBuffer(
    buf,
    avatarFile.name,
    MAX_ICON_SIZE_BYTES
  );
  if (!val.ok) {
    return NextResponse.json(
      { status: 'error', message: val.error },
      { status: 400 }
    );
  }

  const origin = getPublicOrigin(req);

  try {
    const uploaded = await uploadMediaAssetPermanent({
      userId: user.id,
      kind: 'avatar',
      buffer: buf,
      ext: val.ext,
      mime: val.mime,
      origin,
    });

    const admin = createAdminSupabaseClient();
    const { data: updated, error } = await admin
      .from('profiles')
      .update({ avatar_url: uploaded.url })
      .eq('id', user.id)
      .select('*')
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { status: 'error', message: error?.message || 'Avatar update failed.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      status: 'success',
      data: {
        avatar_url: uploaded.url,
        profile: updated,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: 'error',
        message:
          err instanceof Error ? err.message : 'Avatar storage upload failed.',
      },
      { status: 502 }
    );
  }
}
