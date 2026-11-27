'use client';

/**
 * CS Controls Browser — minimal UI chime engine.
 * Real, freely-licensed audio (CC0), used ONLY for toast notifications:
 *   - Lokif — "GUI Sound Effects" (CC0) — positive/negative interface blips
 * Files were transcoded to compact mono PCM WAV and are decoded once, lazily,
 * on the first user gesture. No Mojang/Minecraft audio is used or redistributed.
 * If fetch/decode fails, a tiny synthesized fallback keeps feedback audible.
 */

let ctx: AudioContext | null = null;
const bufferCache = new Map<string, AudioBuffer>();
const loadingCache = new Map<string, Promise<AudioBuffer | null>>();

const SFX_FILES = {
  success: '/sfx/ui-success.wav',
  error: '/sfx/ui-error.wav',
} as const;

type SfxName = keyof typeof SFX_FILES;

async function loadBuffer(
  c: AudioContext,
  name: SfxName
): Promise<AudioBuffer | null> {
  const cached = bufferCache.get(name);
  if (cached) return cached;
  let pending = loadingCache.get(name);
  if (!pending) {
    pending = (async () => {
      try {
        const res = await fetch(SFX_FILES[name]);
        if (!res.ok) return null;
        const raw = await res.arrayBuffer();
        const buf = await c.decodeAudioData(raw);
        bufferCache.set(name, buf);
        return buf;
      } catch {
        return null;
      } finally {
        loadingCache.delete(name);
      }
    })();
    loadingCache.set(name, pending);
  }
  return pending;
}

/** Fire a decoded buffer; returns false when file-based playback is unavailable. */
function playBuffer(
  name: SfxName,
  { gain = 0.5 }: { gain?: number } = {}
): boolean {
  const c = getCtx();
  if (!c) return false;
  const buf = bufferCache.get(name);
  if (!buf) {
    // kick off async load so the NEXT trigger has audio ready
    void loadBuffer(c, name);
    return false;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(g);
  g.connect(c.destination);
  src.start(c.currentTime);
  return true;
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  return ctx;
}

interface ToneOpts {
  freq: number;
  to?: number;
  type?: OscillatorType;
  dur?: number;
  vol?: number;
  delay?: number;
}

function tone({
  freq,
  to,
  type = 'square',
  dur = 0.09,
  vol = 0.14,
  delay = 0,
}: ToneOpts): void {
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to && to > 0) {
    osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

/** Bright "objective complete" chime — success toasts (CC0 file, synth fallback). */
export function playSuccessSound(): void {
  if (typeof window === 'undefined') return;
  if (!playBuffer('success', { gain: 0.45 })) {
    tone({ freq: 523.25, type: 'triangle', dur: 0.14, vol: 0.1 });
    tone({ freq: 659.25, type: 'triangle', dur: 0.14, vol: 0.1, delay: 0.07 });
    tone({ freq: 783.99, type: 'triangle', dur: 0.22, vol: 0.12, delay: 0.14 });
  }
}

/** Dull low "blocked" buzz — error toasts (CC0 file, synth fallback). */
export function playErrorSound(): void {
  if (typeof window === 'undefined') return;
  if (!playBuffer('error', { gain: 0.4 })) {
    tone({ freq: 220, to: 138.59, type: 'square', dur: 0.18, vol: 0.12 });
    tone({ freq: 110, to: 92.5, type: 'sawtooth', dur: 0.2, vol: 0.08, delay: 0.06 });
  }
}
