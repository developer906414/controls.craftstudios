import crypto from 'crypto';
import type { NextRequest } from 'next/server';
import {
  CONTROL_CATEGORIES,
  DEVICE_TYPES,
  type AdditionalControlInfo,
  type ControlCategory,
  type ControlStatus,
  type DeviceType,
  type HudButtonPreview,
  type LayoutSummary,
} from './types';

export const MAX_JSON_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB for JSON control layouts
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB for previews & screenshots
export const MAX_ICON_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB for icons & avatars

const DANGEROUS_PATTERNS = [
  /<\s*script/i,
  /<\s*\/\s*script/i,
  /<\s*iframe/i,
  /<\s*object/i,
  /<\s*embed/i,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /data\s*:\s*text\/html/i,
  /\bon(?:error|load|click|mouseover|focus|submit)\s*=/i,
  /\beval\s*\(/i,
  /\bnew\s+Function\s*\(/i,
];

const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

/**
 * Sanitizes plain-text user metadata against XSS & control characters while preserving newlines when requested.
 */
export function sanitizeText(
  raw: unknown,
  maxLen: number,
  preserveNewlines = false
): string {
  if (typeof raw !== 'string') return '';
  let clean = raw
    .replace(
      preserveNewlines
        ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
        : /[\u0000-\u001F\u007F]/g,
      preserveNewlines ? '' : ' '
    )
    .replace(/<[^>]*>/g, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();

  if (clean.length > maxLen) {
    clean = clean.slice(0, maxLen).trim();
  }
  return clean;
}

export function normalizeCategory(raw: unknown): ControlCategory {
  if (typeof raw !== 'string') return 'PvP';
  const clean = raw.trim().toLowerCase();
  const found = CONTROL_CATEGORIES.find((c) => c.toLowerCase() === clean);
  return found ?? 'Other';
}

export function normalizeDeviceType(raw: unknown): DeviceType {
  if (typeof raw !== 'string') return 'phone';
  const found = DEVICE_TYPES.find(
    (d) => d.toLowerCase() === raw.trim().toLowerCase()
  );
  return found ?? 'phone';
}

export function normalizeStatus(raw: unknown): ControlStatus {
  if (typeof raw === 'string' && raw.trim().toLowerCase() === 'draft') {
    return 'draft';
  }
  return 'published';
}

export function validateUsername(
  raw: unknown
): { ok: true; username: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Username is required.' };
  }
  const clean = raw.trim();
  if (clean.length < 3 || clean.length > 28) {
    return {
      ok: false,
      error: 'Username must be between 3 and 28 characters.',
    };
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(clean)) {
    return {
      ok: false,
      error:
        'Username may only contain letters, numbers, underscores, dots, and hyphens.',
    };
  }
  return { ok: true, username: clean };
}

export function validateExternalDownloadUrl(
  raw: unknown
): { ok: true; url: string | null } | { ok: false; error: string } {
  if (raw === null || raw === undefined || raw === '') {
    return { ok: true, url: null };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Invalid download link format.' };
  }
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, url: null };
  if (trimmed.length > 500) {
    return { ok: false, error: 'Download URL exceeds 500 characters.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: 'External download link must be a valid HTTPS URL.',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      error: 'External download link must use secure https:// protocol.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    host.endsWith('.local')
  ) {
    return {
      ok: false,
      error: 'Private or local network download URLs are not permitted.',
    };
  }

  return { ok: true, url: parsed.toString() };
}

export function sanitizeVersionsList(raw: unknown): string[] {
  let items: unknown[] = [];
  if (Array.isArray(raw)) {
    items = raw;
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) items = parsed;
      } catch {
        items = trimmed.split(',');
      }
    } else if (trimmed) {
      items = trimmed.split(',');
    }
  }

  const cleaned = items
    .map((v) => sanitizeText(v, 24))
    .filter((v) => v.length >= 2 && /^[a-zA-Z0-9_. +/()-]+$/.test(v));

  const unique = Array.from(new Set(cleaned)).slice(0, 8);
  return unique.length > 0 ? unique : ['1.21.60', '1.21.x'];
}

export function sanitizeAdditionalInfo(raw: unknown): AdditionalControlInfo {
  let obj: Record<string, unknown> = {};
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      } else {
        obj = { notes: raw };
      }
    } catch {
      obj = { notes: raw };
    }
  } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    obj = raw as Record<string, unknown>;
  }

  const info: AdditionalControlInfo = {};
  if (obj.grip_style) info.grip_style = sanitizeText(obj.grip_style, 40);
  if (obj.hud_opacity) info.hud_opacity = sanitizeText(obj.hud_opacity, 20);
  if (obj.recommended_sensitivity) {
    info.recommended_sensitivity = sanitizeText(obj.recommended_sensitivity, 30);
  }
  if (obj.changelog) info.changelog = sanitizeText(obj.changelog, 600, true);
  if (obj.notes) info.notes = sanitizeText(obj.notes, 800, true);
  return info;
}

function inspectJsonNode(
  node: unknown,
  depth = 0,
  counter = { keys: 0 }
): string | null {
  if (depth > 14) {
    return 'Control JSON nesting depth exceeds safe limit (max 14 levels).';
  }

  if (typeof node === 'string') {
    for (const pattern of DANGEROUS_PATTERNS) {
      if (pattern.test(node)) {
        return 'Malicious script or executable expression detected inside JSON.';
      }
    }
    return null;
  }

  if (Array.isArray(node)) {
    if (node.length > 2500) {
      return 'JSON array exceeds maximum allowed control item count (2500).';
    }
    for (const item of node) {
      const err = inspectJsonNode(item, depth + 1, counter);
      if (err) return err;
    }
    return null;
  }

  if (node !== null && typeof node === 'object') {
    const entries = Object.entries(node as Record<string, unknown>);
    counter.keys += entries.length;
    if (counter.keys > 20000) {
      return 'Control JSON has too many object properties.';
    }

    for (const [key, val] of entries) {
      if (FORBIDDEN_KEYS.has(key)) {
        return `Forbidden prototype pollution key "${key}" detected in JSON.`;
      }
      for (const pattern of DANGEROUS_PATTERNS) {
        if (pattern.test(key)) {
          return 'Malicious key detected inside JSON.';
        }
      }
      const err = inspectJsonNode(val, depth + 1, counter);
      if (err) return err;
    }
  }

  return null;
}

function extractLayoutSummary(parsed: Record<string, unknown>): LayoutSummary {
  const rawList: unknown[] = [];

  if (Array.isArray(parsed.mControlDataList)) {
    rawList.push(...parsed.mControlDataList);
  }
  if (Array.isArray(parsed.mDrawerDataList)) {
    rawList.push(...parsed.mDrawerDataList);
  }
  if (rawList.length === 0 && Array.isArray(parsed.controls)) {
    rawList.push(...parsed.controls);
  }
  if (rawList.length === 0 && Array.isArray(parsed.buttons)) {
    rawList.push(...parsed.buttons);
  }

  const buttons: HudButtonPreview[] = [];
  for (const item of rawList.slice(0, 48)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawLabel = sanitizeText(
      obj.name ?? obj.label ?? obj.title ?? obj.id ?? 'BTN',
      14
    );

    const parseCoord = (
      dynVal: unknown,
      numVal: unknown,
      screenRef: number,
      fallback: number
    ): number => {
      if (typeof dynVal === 'string') {
        const match = dynVal.match(/([0-9]*\.?[0-9]+)/);
        if (match) {
          const v = parseFloat(match[1]);
          if (!Number.isNaN(v)) {
            return v <= 1.05
              ? Math.min(94, Math.max(2, v * 100))
              : Math.min(94, Math.max(2, (v / screenRef) * 100));
          }
        }
      }
      if (typeof numVal === 'number' && Number.isFinite(numVal)) {
        if (numVal >= 0 && numVal <= 1.05) {
          return Math.min(94, Math.max(2, numVal * 100));
        }
        if (numVal > 1.05 && numVal <= 100) {
          return Math.min(94, Math.max(2, numVal));
        }
        return Math.min(94, Math.max(2, (numVal / screenRef) * 100));
      }
      return fallback;
    };

    const idx = buttons.length;
    const x = parseCoord(obj.dynamicX, obj.x, 1920, 10 + ((idx * 17) % 78));
    const y = parseCoord(obj.dynamicY, obj.y, 1080, 15 + ((idx * 23) % 70));
    const rawW = typeof obj.width === 'number' ? obj.width : 56;
    const rawH = typeof obj.height === 'number' ? obj.height : 44;
    const w = Math.min(20, Math.max(5, rawW <= 25 ? rawW : (rawW / 960) * 100));
    const h = Math.min(24, Math.max(7, rawH <= 28 ? rawH : (rawH / 540) * 100));

    buttons.push({
      label: rawLabel || 'BTN',
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      w: Math.round(w * 10) / 10,
      h: Math.round(h * 10) / 10,
      isRound: Boolean(obj.isRound ?? obj.cornerRadius === 50),
    });
  }

  const totalButtons =
    rawList.length > 0 ? rawList.length : Object.keys(parsed).length;

  return {
    version:
      typeof parsed.version === 'number' || typeof parsed.version === 'string'
        ? parsed.version
        : 1,
    buttonCount: totalButtons,
    buttons,
  };
}

export function validateControlJsonBuffer(
  buffer: Buffer,
  originalName: string
):
  | {
      ok: true;
      cleanBuffer: Buffer;
      layoutSummary: LayoutSummary;
    }
  | { ok: false; error: string } {
  const lowerName = originalName.trim().toLowerCase();
  if (!lowerName.endsWith('.json')) {
    return {
      ok: false,
      error: 'Invalid control file type. Strictly .json files are accepted.',
    };
  }

  if (buffer.byteLength === 0) {
    return { ok: false, error: 'Control .json file cannot be empty.' };
  }

  if (buffer.byteLength > MAX_JSON_SIZE_BYTES) {
    return {
      ok: false,
      error: 'Control .json file exceeds the strict 2 MB maximum size limit.',
    };
  }

  let text = buffer.toString('utf8');
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return {
      ok: false,
      error: 'Uploaded file is not valid JSON. Syntax parse failed.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Control JSON root must be a valid JSON object.',
    };
  }

  const securityErr = inspectJsonNode(parsed);
  if (securityErr) {
    return { ok: false, error: securityErr };
  }

  const record = parsed as Record<string, unknown>;
  if (Object.keys(record).length === 0) {
    return { ok: false, error: 'Control JSON object cannot be empty ({}).' };
  }

  const layoutSummary = extractLayoutSummary(record);
  const cleanBuffer = Buffer.from(JSON.stringify(record, null, 2), 'utf8');

  return {
    ok: true,
    cleanBuffer,
    layoutSummary,
  };
}

/**
 * Verifies actual binary magic-byte file headers for PNG, JPEG, and WebP.
 */
export function validatePreviewImageBuffer(
  buffer: Buffer,
  originalName: string,
  maxBytes = MAX_IMAGE_SIZE_BYTES
):
  | {
      ok: true;
      ext: 'png' | 'jpg' | 'webp';
      mime: 'image/png' | 'image/jpeg' | 'image/webp';
    }
  | { ok: false; error: string } {
  if (buffer.byteLength === 0) {
    return { ok: false, error: 'Image file cannot be empty.' };
  }

  if (buffer.byteLength > maxBytes) {
    const mb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    return {
      ok: false,
      error: `Image exceeds the ${mb} MB maximum size limit.`,
    };
  }

  const lower = originalName.trim().toLowerCase();
  if (
    !lower.endsWith('.png') &&
    !lower.endsWith('.jpg') &&
    !lower.endsWith('.jpeg') &&
    !lower.endsWith('.webp')
  ) {
    return {
      ok: false,
      error: 'Only .png, .jpg, or .webp images are allowed.',
    };
  }

  if (buffer.byteLength < 12) {
    return { ok: false, error: 'Corrupted or truncated image file.' };
  }

  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;

  if (isPng) {
    return { ok: true, ext: 'png', mime: 'image/png' };
  }

  const isJpeg =
    buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (isJpeg) {
    return { ok: true, ext: 'jpg', mime: 'image/jpeg' };
  }

  const isWebp =
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50;

  if (isWebp) {
    return { ok: true, ext: 'webp', mime: 'image/webp' };
  }

  return {
    ok: false,
    error:
      'Invalid image binary header. File signature must match real PNG, JPG, or WebP.',
  };
}

export function getClientFingerprint(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for') || '';
  const ip =
    forwarded.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown-ip';
  const ua = (req.headers.get('user-agent') || 'launcher').slice(0, 120);
  return crypto
    .createHash('sha256')
    .update(`cs-ctrl-salt:${ip}:${ua}`)
    .digest('hex')
    .slice(0, 32);
}

const burstBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkDdosBurstGuard(
  key: string,
  maxPerMinute = 180
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (burstBuckets.size > 5000) {
    for (const [k, v] of burstBuckets.entries()) {
      if (v.resetAt <= now) burstBuckets.delete(k);
    }
  }
  const existing = burstBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    burstBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return { allowed: true, retryAfterSec: 0 };
  }
  existing.count += 1;
  if (existing.count > maxPerMinute) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function getPublicOrigin(req: NextRequest): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl && envUrl.startsWith('http')) {
    return envUrl.replace(/\/+$/, '');
  }
  const proto =
    req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
  const host =
    req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    req.headers.get('host') ||
    'localhost:3000';
  const scheme =
    host.startsWith('localhost') || host.startsWith('127.0.0.1')
      ? 'http'
      : proto;
  return `${scheme}://${host}`;
}
