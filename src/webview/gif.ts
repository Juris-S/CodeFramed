import { GIFEncoder, applyPalette, quantize } from 'gifenc';

export interface GifFrame {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  delay: number;
}

export async function encodeGif(
  frames: GifFrame[],
  onProgress?: (ratio: number) => void,
): Promise<Uint8Array> {
  const gif = GIFEncoder();
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const palette = quantize(f.data, 256);
    const index = applyPalette(f.data, palette);
    gif.writeFrame(index, f.width, f.height, { palette, delay: f.delay });
    onProgress?.((i + 1) / frames.length);
    if (i % 2 === 1 || i === frames.length - 1) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  gif.finish();
  return gif.bytes();
}

export interface Reveal {
  lines: number;
  chars: number;
}

/** Frame plan for the typing animation, capped so huge snippets stay sane. */
export function typingPlan(lineLengths: number[]): Reveal[] {
  const reveals: Reveal[] = [];
  for (let i = 0; i < lineLengths.length; i++) {
    const len = lineLengths[i];
    if (len === 0) {
      reveals.push({ lines: i + 1, chars: 0 });
      continue;
    }
    const steps = Math.min(4, Math.max(1, Math.ceil(len / 14)));
    for (let s = 1; s <= steps; s++) {
      reveals.push({ lines: i + 1, chars: Math.ceil((len * s) / steps) });
    }
  }
  return cap(reveals, 150);
}

/** Frame plan for the line-by-line animation. */
export function linePlan(lineCount: number): Reveal[] {
  const reveals: Reveal[] = [];
  for (let i = 1; i <= lineCount; i++) reveals.push({ lines: i, chars: Infinity });
  return cap(reveals, 150);
}

function cap(reveals: Reveal[], max: number): Reveal[] {
  if (reveals.length <= max) return reveals;
  const step = reveals.length / max;
  const out: Reveal[] = [];
  for (let i = 0; i < max; i++) out.push(reveals[Math.floor(i * step)]);
  out[out.length - 1] = reveals[reveals.length - 1];
  return out;
}
