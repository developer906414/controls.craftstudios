/**
 * Renders a crisp 1280x720 PNG Minecraft HUD layout preview directly in <canvas>
 * from a .json control file, AND can generate a 512x512 Square Pack Icon!
 */
export async function generateHudPreviewFileFromJson(
  jsonText: string,
  title: string,
  category: string,
  deviceType: string
): Promise<File> {
  const parsed = JSON.parse(jsonText) as Record<string, unknown>;
  const rawButtons: Record<string, unknown>[] = [];

  if (Array.isArray(parsed.mControlDataList)) {
    rawButtons.push(...(parsed.mControlDataList as Record<string, unknown>[]));
  }
  if (Array.isArray(parsed.mDrawerDataList)) {
    rawButtons.push(...(parsed.mDrawerDataList as Record<string, unknown>[]));
  }
  if (rawButtons.length === 0 && Array.isArray(parsed.controls)) {
    rawButtons.push(...(parsed.controls as Record<string, unknown>[]));
  }
  if (rawButtons.length === 0 && Array.isArray(parsed.buttons)) {
    rawButtons.push(...(parsed.buttons as Record<string, unknown>[]));
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d')!;

  // Solid deepslate background
  ctx.fillStyle = '#14161B';
  ctx.fillRect(0, 0, 1280, 720);

  // Sky & horizon voxel silhouette
  ctx.fillStyle = '#1B2029';
  ctx.fillRect(0, 0, 1280, 420);
  ctx.fillStyle = '#202A1E';
  ctx.fillRect(0, 420, 1280, 300);
  ctx.fillStyle = '#3C8527';
  ctx.fillRect(0, 420, 1280, 8);

  // Subtle pixel grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1280; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 720);
    ctx.stroke();
  }
  for (let y = 0; y <= 720; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1280, y);
    ctx.stroke();
  }

  // Crosshair
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(626, 358, 28, 4);
  ctx.fillRect(638, 346, 4, 28);

  // Classic 9-slot Minecraft hotbar
  const hbX = 352;
  const hbY = 644;
  ctx.fillStyle = '#1E2026';
  ctx.fillRect(hbX, hbY, 576, 60);
  ctx.strokeStyle = '#4A5060';
  ctx.lineWidth = 4;
  ctx.strokeRect(hbX, hbY, 576, 60);
  for (let i = 0; i < 9; i++) {
    const sx = hbX + i * 64;
    ctx.strokeStyle = i === 0 ? '#6CC349' : '#353945';
    ctx.lineWidth = i === 0 ? 4 : 2;
    ctx.strokeRect(sx + 4, hbY + 4, 56, 52);
  }

  const parseRatio = (
    dyn: unknown,
    num: unknown,
    maxDim: number,
    fallback: number
  ) => {
    if (typeof dyn === 'string') {
      const m = dyn.match(/([0-9]*\.?[0-9]+)/);
      if (m) {
        const v = parseFloat(m[1]);
        if (!Number.isNaN(v)) return v <= 1.05 ? v : v / maxDim;
      }
    }
    if (typeof num === 'number' && Number.isFinite(num)) {
      if (num <= 1.05) return num;
      if (num <= 100) return num / 100;
      return num / maxDim;
    }
    return fallback;
  };

  rawButtons.slice(0, 40).forEach((btn, idx) => {
    const rx = Math.min(
      0.9,
      Math.max(
        0.03,
        parseRatio(btn.dynamicX, btn.x, 1920, 0.08 + ((idx * 0.17) % 0.8))
      )
    );
    const ry = Math.min(
      0.82,
      Math.max(
        0.12,
        parseRatio(btn.dynamicY, btn.y, 1080, 0.16 + ((idx * 0.21) % 0.65))
      )
    );
    const w = Math.min(180, Math.max(72, Number(btn.width || 88) * 1.15));
    const h = Math.min(140, Math.max(56, Number(btn.height || 64) * 1.15));
    const x = Math.round(rx * (1280 - w));
    const y = Math.round(ry * (720 - h));

    // HUD button boxes
    ctx.fillStyle = '#2B2F3A';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#6CC349';
    ctx.fillRect(x, y, w, 4);
    ctx.strokeStyle = '#52A535';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);

    const label = String(btn.name || btn.label || btn.id || `BTN ${idx + 1}`)
      .replace(/[<>]/g, '')
      .slice(0, 12)
      .toUpperCase();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2);
  });

  // Top header tag
  ctx.fillStyle = '#181A20';
  ctx.fillRect(24, 24, 580, 68);
  ctx.strokeStyle = '#52A535';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 580, 68);

  ctx.fillStyle = '#6CC349';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(
    `CS CONTROLS BROWSER • ${category.toUpperCase()} • ${deviceType.toUpperCase()}`,
    42,
    46
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px Inter, system-ui, sans-serif';
  ctx.fillText((title || 'Minecraft Control Pack').slice(0, 34), 42, 74);

  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) =>
        b ? resolve(b) : reject(new Error('Canvas preview render failed')),
      'image/png',
      0.92
    );
  });

  return new File([blob], 'cs_hud_preview.png', { type: 'image/png' });
}

/**
 * Generates a crisp 512x512 Square CS Controls Browser pack icon (`pack_icon.png`)
 */
export async function generatePackIconFile(
  title: string,
  category: string
): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Solid Deepslate Block Frame
  ctx.fillStyle = '#16181E';
  ctx.fillRect(0, 0, 512, 512);

  // Grass / Emerald Top Cap
  ctx.fillStyle = '#3C8527';
  ctx.fillRect(24, 24, 464, 112);
  ctx.fillStyle = '#6CC349';
  ctx.fillRect(24, 24, 464, 20);

  // Block Body
  ctx.fillStyle = '#252933';
  ctx.fillRect(24, 136, 464, 352);

  // Pixel D-Pad Emblem in center
  ctx.fillStyle = '#13151A';
  ctx.fillRect(196, 172, 120, 200);
  ctx.fillRect(156, 212, 200, 120);

  ctx.fillStyle = '#4AEDD9';
  ctx.fillRect(212, 188, 88, 168);
  ctx.fillRect(172, 228, 168, 88);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(236, 252, 40, 40);

  // Category Ribbon
  ctx.fillStyle = '#111215';
  ctx.fillRect(48, 404, 416, 60);
  ctx.strokeStyle = '#FFAA00';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 404, 416, 60);

  const initials = (title || 'MC')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  ctx.fillStyle = '#FFD147';
  ctx.font = 'bold 26px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${initials} • ${category.toUpperCase()}`, 256, 435);

  // Outer Border
  ctx.strokeStyle = '#464B59';
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 20, 472, 472);

  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Icon render failed'))),
      'image/png',
      0.92
    );
  });

  return new File([blob], 'pack_icon.png', { type: 'image/png' });
}
