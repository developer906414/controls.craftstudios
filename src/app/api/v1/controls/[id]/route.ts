import { NextRequest, NextResponse } from 'next/server';
import {
  enrichControlRowsWithProfiles,
} from '@/lib/marketplace';
import { ensureUniqueControlSlug, looksLikeControlId } from '@/lib/slug';
import {
  MAX_ICON_SIZE_BYTES,
  MAX_IMAGE_SIZE_BYTES,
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
  uploadMediaAssetPermanent,
  uploadToOnlyFilesPermanent,
} from '@/lib/storage';
import { uploadImageToImgBB } from '@/lib/imgbb';
import {
  createAdminSupabaseClient,
  getAuthenticatedUser,
} from '@/lib/supabase/server';
import type { ControlRow, DownloadSourceType } from '@/lib/types';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

/** Resolve a route parameter that may be either a legacy ctrl_ id or a public slug. */
function resolveControlParam(raw: string) {
  const clean = sanitizeText(raw, 120).toLowerCase();
  return looksLikeControlId(clean)
    ? { column: 'id' as const, value: clean }
    : { column: 'slug' as const, value: clean };
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const target = resolveControlParam(id);

  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from('controls')
    .select('*')
    .eq(target.column, target.value)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { status: 'error', message: 'Control layout not found.' },
      { status: 404 }
    );
  }

  const row = data as ControlRow;

  // Enforce Draft privacy: only the control owner or an admin can inspect an unpublished draft
  if (row.status === 'draft') {
    const { user } = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json(
        { status: 'error', message: 'Control layout not found.' },
        { status: 404 }
      );
    }
    if (user.id !== row.user_id) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();
      if (prof?.role !== 'admin') {
        return NextResponse.json(
          { status: 'error', message: 'Control layout not found.' },
          { status: 404 }
        );
      }
    }
  }

  const origin = getPublicOrigin(req);
  const [formatted] = await enrichControlRowsWithProfiles([row], origin, true);

  // Also fetch up to 4 related published controls in same category
  const { data: relatedRaw } = await supabase
    .from('controls')
    .select('*')
    .eq('status', 'published')
    .eq('category', row.category)
    .neq('id', row.id)
    .order('downloads', { ascending: false })
    .limit(4);

  const related = await enrichControlRowsWithProfiles(
    (relatedRaw || []) as ControlRow[],
    origin,
    false
  );

  return NextResponse.json({
    status: 'success',
    data: formatted,
    related,
  });
}

/**
 * PATCH /api/v1/controls/:id
 * Owner or Admin update. Supports both JSON and multipart/form-data (for replacing preview, icon, screenshots, or JSON file).
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const target = resolveControlParam(id);

  const { user } = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json(
      { status: 'error', message: 'Authentication required.' },
      { status: 401 }
    );
  }

  const admin = createAdminSupabaseClient();
  const [{ data: existing }, { data: callerProfile }] = await Promise.all([
    admin.from('controls').select('*').eq(target.column, target.value).maybeSingle(),
    admin.from('profiles').select('role').eq('id', user.id).maybeSingle(),
  ]);

  if (!existing) {
    return NextResponse.json(
      { status: 'error', message: 'Control not found.' },
      { status: 404 }
    );
  }

  const row = existing as ControlRow;
  const isAdmin = callerProfile?.role === 'admin';
  const isOwner = row.user_id === user.id;

  if (!isOwner && !isAdmin) {
    return NextResponse.json(
      {
        status: 'error',
        message: 'You do not have permission to modify someone else’s control.',
      },
      { status: 403 }
    );
  }

  const contentType = req.headers.get('content-type') || '';
  const updates: Record<string, unknown> = {};
  const origin = getPublicOrigin(req);

  if (contentType.includes('multipart/form-data')) {
    const formData = await req.formData();

    if (formData.has('title')) {
      const t = sanitizeText(formData.get('title'), 80);
      if (t.length < 3) {
        return NextResponse.json(
          { status: 'error', message: 'Title must be 3–80 characters.' },
          { status: 400 }
        );
      }
      updates.title = t;
    }

    if (formData.has('short_description')) {
      updates.short_description = sanitizeText(
        formData.get('short_description'),
        180
      );
    }

    if (formData.has('full_description') || formData.has('description')) {
      const full = sanitizeText(
        formData.get('full_description') || formData.get('description'),
        5500,
        true
      );
      updates.full_description = full;
      updates.description = full.slice(0, 5800);
    }

    if (formData.has('category')) {
      updates.category = normalizeCategory(formData.get('category'));
    }
    if (formData.has('device_type')) {
      updates.device_type = normalizeDeviceType(formData.get('device_type'));
    }
    if (formData.has('status')) {
      updates.status = normalizeStatus(formData.get('status'));
    }
    if (formData.has('additional_info')) {
      updates.additional_info = sanitizeAdditionalInfo(
        formData.get('additional_info')
      );
    }
    if (isAdmin && formData.has('is_featured')) {
      updates.is_featured = formData.get('is_featured') === 'true';
    }

    if (formData.has('external_download_url')) {
      const urlCheck = validateExternalDownloadUrl(
        formData.get('external_download_url')
      );
      if (!urlCheck.ok) {
        return NextResponse.json(
          { status: 'error', message: urlCheck.error },
          { status: 400 }
        );
      }
      updates.external_download_url = urlCheck.url;
      const hasStoredJson = Boolean(row.supabase_file_path || row.onlyfiles_file_id);
      let dst: DownloadSourceType = 'file';
      if (hasStoredJson && urlCheck.url) dst = 'both';
      else if (!hasStoredJson && urlCheck.url) dst = 'link';
      updates.download_source_type = dst;
      if (!hasStoredJson && urlCheck.url) {
        updates.download_url = urlCheck.url;
      }
    }

    // Optional replacement preview image
    const previewFile = formData.get('preview_image');
    if (previewFile instanceof File && previewFile.size > 0) {
      const pBuf = Buffer.from(await previewFile.arrayBuffer());
      const pVal = validatePreviewImageBuffer(
        pBuf,
        previewFile.name,
        MAX_IMAGE_SIZE_BYTES
      );
      if (!pVal.ok) {
        return NextResponse.json(
          { status: 'error', message: pVal.error },
          { status: 400 }
        );
      }
      const ownerId = row.user_id || user.id;
      const previewFilename = `${row.id}.${pVal.ext}`;
      const sbPreviewPath = `${ownerId}/${previewFilename}`;
      const [ofP, sbP, imgbbP] = await Promise.allSettled([
        uploadToOnlyFilesPermanent(pBuf, previewFilename, pVal.mime),
        admin.storage.from('control-previews').upload(sbPreviewPath, pBuf, {
          contentType: pVal.mime,
          upsert: true,
        }),
        uploadImageToImgBB(pBuf, previewFilename),
      ]);
      if (ofP.status === 'fulfilled') {
        updates.onlyfiles_preview_id = ofP.value.id;
        updates.onlyfiles_preview_name = ofP.value.name;
      }
      if (sbP.status === 'fulfilled' && !sbP.value.error) {
        updates.supabase_preview_path = sbPreviewPath;
      }
      updates.preview_size_bytes = pBuf.byteLength;
      updates.preview_url =
        imgbbP.status === 'fulfilled'
          ? imgbbP.value.url
          : `${origin}/api/v1/cdn/previews/${row.id}.${pVal.ext}`;
    }

    // Optional replacement icon
    const iconFile = formData.get('icon_image');
    if (iconFile instanceof File && iconFile.size > 0) {
      const iBuf = Buffer.from(await iconFile.arrayBuffer());
      const iVal = validatePreviewImageBuffer(
        iBuf,
        iconFile.name,
        MAX_ICON_SIZE_BYTES
      );
      if (!iVal.ok) {
        return NextResponse.json(
          { status: 'error', message: iVal.error },
          { status: 400 }
        );
      }
      const uploadedIcon = await uploadMediaAssetPermanent({
        userId: row.user_id || user.id,
        kind: 'icon',
        buffer: iBuf,
        ext: iVal.ext,
        mime: iVal.mime,
        origin,
      });
      updates.icon_url = uploadedIcon.url;
    }

    // Optional replacement control JSON file
    const controlFile = formData.get('control_file');
    if (controlFile instanceof File && controlFile.size > 0) {
      const cBuf = Buffer.from(await controlFile.arrayBuffer());
      const cVal = validateControlJsonBuffer(cBuf, controlFile.name);
      if (!cVal.ok) {
        return NextResponse.json(
          { status: 'error', message: cVal.error },
          { status: 400 }
        );
      }
      const ownerId = row.user_id || user.id;
      const jsonName = `${row.id}.json`;
      const sbJsonPath = `${ownerId}/${jsonName}`;
      const [ofJ, sbJ] = await Promise.allSettled([
        uploadToOnlyFilesPermanent(
          cVal.cleanBuffer,
          jsonName,
          'application/json'
        ),
        admin.storage
          .from('control-files')
          .upload(sbJsonPath, cVal.cleanBuffer, {
            contentType: 'application/json',
            upsert: true,
          }),
      ]);
      if (ofJ.status === 'fulfilled') {
        updates.onlyfiles_file_id = ofJ.value.id;
        updates.onlyfiles_file_name = ofJ.value.name;
      }
      if (sbJ.status === 'fulfilled' && !sbJ.value.error) {
        updates.supabase_file_path = sbJsonPath;
      }
      updates.file_size_bytes = cVal.cleanBuffer.byteLength;
      updates.button_count = cVal.layoutSummary.buttonCount;
      updates.layout_summary = cVal.layoutSummary;
      updates.download_url = `${origin}/api/v1/cdn/files/${row.id}.json`;
      updates.download_source_type =
        updates.external_download_url || row.external_download_url
          ? 'both'
          : 'file';
    }

    // Optional additional screenshots
    const newScreenFiles = formData
      .getAll('screenshots')
      .filter((f): f is File => f instanceof File && f.size > 0);
    if (newScreenFiles.length > 0) {
      const uploadedUrls: string[] = [];
      for (const sf of newScreenFiles.slice(0, 4)) {
        const sBuf = Buffer.from(await sf.arrayBuffer());
        const sVal = validatePreviewImageBuffer(
          sBuf,
          sf.name,
          MAX_IMAGE_SIZE_BYTES
        );
        if (!sVal.ok) {
          return NextResponse.json(
            { status: 'error', message: sVal.error },
            { status: 400 }
          );
        }
        const up = await uploadMediaAssetPermanent({
          userId: row.user_id || user.id,
          kind: 'screenshot',
          buffer: sBuf,
          ext: sVal.ext,
          mime: sVal.mime,
          origin,
        });
        uploadedUrls.push(up.url);
      }
      const pUrl = (updates.preview_url as string) || row.preview_url;
      updates.screenshots = [pUrl, ...uploadedUrls];
    }
  } else {
    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { status: 'error', message: 'Invalid JSON request body.' },
        { status: 400 }
      );
    }

    if (typeof body.title === 'string') {
      const cleanTitle = sanitizeText(body.title, 80);
      if (cleanTitle.length < 3) {
        return NextResponse.json(
          { status: 'error', message: 'Title must be 3–80 characters.' },
          { status: 400 }
        );
      }
      updates.title = cleanTitle;
    }
    if (typeof body.short_description === 'string') {
      updates.short_description = sanitizeText(body.short_description, 180);
    }
    if (
      typeof body.full_description === 'string' ||
      typeof body.description === 'string'
    ) {
      const full = sanitizeText(
        body.full_description ?? body.description,
        5500,
        true
      );
      updates.full_description = full;
      updates.description = full.slice(0, 5800);
    }
    if (typeof body.category === 'string') {
      updates.category = normalizeCategory(body.category);
    }
    if (typeof body.device_type === 'string') {
      updates.device_type = normalizeDeviceType(body.device_type);
    }
    if (typeof body.status === 'string') {
      updates.status = normalizeStatus(body.status);
    }
    if (body.additional_info !== undefined) {
      updates.additional_info = sanitizeAdditionalInfo(body.additional_info);
    }
    if (body.external_download_url !== undefined) {
      const uCheck = validateExternalDownloadUrl(body.external_download_url);
      if (!uCheck.ok) {
        return NextResponse.json(
          { status: 'error', message: uCheck.error },
          { status: 400 }
        );
      }
      updates.external_download_url = uCheck.url;
      const hasStoredJson = Boolean(
        row.supabase_file_path || row.onlyfiles_file_id
      );
      if (!hasStoredJson && !uCheck.url) {
        return NextResponse.json(
          {
            status: 'error',
            message:
              'Cannot remove external download link when no control JSON file is uploaded.',
          },
          { status: 400 }
        );
      }
      updates.download_source_type =
        hasStoredJson && uCheck.url
          ? 'both'
          : !hasStoredJson && uCheck.url
            ? 'link'
            : 'file';
      if (!hasStoredJson && uCheck.url) {
        updates.download_url = uCheck.url;
      }
    }
    if (typeof body.is_featured === 'boolean') {
      if (!isAdmin) {
        return NextResponse.json(
          {
            status: 'error',
            message: 'Only administrators can toggle featured controls.',
          },
          { status: 403 }
        );
      }
      updates.is_featured = body.is_featured;
    }
  }

  // Keep the public URL slug derived from the control name.
  if (typeof updates.title === 'string' && updates.title !== row.title) {
    updates.slug = await ensureUniqueControlSlug(admin, String(updates.title), row.id);
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { status: 'error', message: 'No editable fields provided.' },
      { status: 400 }
    );
  }

  const { data: updated, error: updateErr } = await admin
    .from('controls')
    .update(updates)
    .eq('id', row.id)
    .select('*')
    .single();

  if (updateErr || !updated) {
    return NextResponse.json(
      {
        status: 'error',
        message: updateErr?.message || 'Failed to update control.',
      },
      { status: 400 }
    );
  }

  const [formatted] = await enrichControlRowsWithProfiles(
    [updated as ControlRow],
    origin,
    true
  );

  return NextResponse.json({ status: 'success', data: formatted });
}

/**
 * DELETE /api/v1/controls/:id
 * Owner or Admin delete with storage cleanup.
 */
export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const target = resolveControlParam(id);

  const { user } = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json(
      { status: 'error', message: 'Authentication required.' },
      { status: 401 }
    );
  }

  const admin = createAdminSupabaseClient();
  const [{ data: existing }, { data: callerProfile }] = await Promise.all([
    admin
      .from('controls')
      .select('id, user_id, supabase_file_path, supabase_preview_path')
      .eq(target.column, target.value)
      .maybeSingle(),
    admin.from('profiles').select('role').eq('id', user.id).maybeSingle(),
  ]);

  if (!existing) {
    return NextResponse.json(
      { status: 'error', message: 'Control not found.' },
      { status: 404 }
    );
  }

  const isAdmin = callerProfile?.role === 'admin';
  const isOwner = existing.user_id === user.id;

  if (!isOwner && !isAdmin) {
    return NextResponse.json(
      { status: 'error', message: 'You do not own this control upload.' },
      { status: 403 }
    );
  }

  const { error: delErr } = await admin
    .from('controls')
    .delete()
    .eq('id', existing.id);

  if (delErr) {
    return NextResponse.json(
      { status: 'error', message: delErr.message },
      { status: 400 }
    );
  }

  if (existing.supabase_file_path) {
    await admin.storage
      .from('control-files')
      .remove([existing.supabase_file_path]);
  }
  if (existing.supabase_preview_path) {
    await admin.storage
      .from('control-previews')
      .remove([existing.supabase_preview_path]);
  }

  return NextResponse.json({
    status: 'success',
    message: 'Control layout permanently deleted.',
    id: existing.id,
  });
}
