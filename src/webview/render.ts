import type { ThemedToken } from 'shiki';
import { FONTS, GRADIENTS, SOCIAL_SIZES } from './presets';
import type { ConfigSettings, LookSettings } from '../shared';

export interface RenderInput {
  lines: ThemedToken[][];
  bg: string;
  fg: string;
  look: LookSettings;
  config: ConfigSettings;
  fileName: string;
  startLine: number;
  /** 0-based indexes of highlighted lines */
  highlights: Set<number>;
  logo: HTMLImageElement | null;
  /** GIF frame masking: draw only the first `lines` lines and `chars` of the last one */
  reveal?: { lines: number; chars: number };
}

export interface RenderLayout {
  canvasW: number;
  canvasH: number;
  originX: number;
  originY: number;
  cardScale: number;
  windowW: number;
  windowH: number;
  footerH: number;
  barH: number;
  inner: number;
  gutter: number;
  lineH: number;
  codeTop: number;
  codeX: number;
  font: string;
  exactSize: boolean;
}

const BODY_FONT = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';

export function codeFontOf(look: LookSettings): string {
  const family =
    look.fontIndex === 0
      ? 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace'
      : `"${FONTS[look.fontIndex]}", ui-monospace, Menlo, Consolas, monospace`;
  return `${look.fontSize}px ${family}`;
}

export function codeFamilyOf(look: LookSettings): string {
  return look.fontIndex === 0
    ? 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace'
    : `"${FONTS[look.fontIndex]}", ui-monospace, Menlo, Consolas, monospace`;
}

export function parseColor(c: string): [number, number, number] | null {
  const s = (c || '').trim();
  let m = /^#([0-9a-f]{6})$/i.exec(s);
  if (m) {
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  m = /^#([0-9a-f]{3})$/i.exec(s);
  if (m) {
    const n = parseInt(m[1].split('').map((x) => x + x).join(''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  m = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(s);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return null;
}

export function isLightColor(c: string): boolean {
  const rgb = parseColor(c);
  if (!rgb) return false;
  return (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255 > 0.5;
}

export function mixColor(a: string, b: string, t: number): string {
  const ca = parseColor(a) ?? [200, 200, 200];
  const cb = parseColor(b) ?? [30, 30, 30];
  const f = (i: number) => Math.round(ca[i] + (cb[i] - ca[i]) * t);
  return `rgb(${f(0)}, ${f(1)}, ${f(2)})`;
}

export function withAlpha(color: string, alpha: number): string {
  const rgb = parseColor(color);
  if (!rgb) return `rgba(200, 200, 200, ${alpha})`;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

export function footerColorOf(look: LookSettings, fg: string): string {
  if (look.bgKind === 'solid') {
    return isLightColor(look.solid) ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.82)';
  }
  if (look.bgKind === 'gradient') {
    const grad = GRADIENTS.find((x) => x.id === look.bgId);
    if (grad) {
      const mid = mixColor(grad.from, grad.to, 0.5);
      return isLightColor(mid) ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.85)';
    }
  }
  return withAlpha(fg, 0.75);
}

export function computeGeometry(
  lines: ThemedToken[][],
  look: LookSettings,
  config: ConfigSettings,
  hasLogo: boolean,
  probe: CanvasRenderingContext2D,
  startLine = 1,
): RenderLayout {
  const font = codeFontOf(look);
  probe.font = font;
  const lineH = Math.round(look.fontSize * look.lineHeight);
  const lineWidths = lines.map((line) => line.reduce((w, t) => w + probe.measureText(t.content).width, 0));
  const maxLineNumber = Math.max(1, startLine + Math.max(0, lines.length - 1));
  const digits = String(maxLineNumber).length;
  const gutter = config.lineNumbers ? digits * probe.measureText('0').width + 16 : 0;
  const codeW = Math.max(120, ...lineWidths, 0);
  const inner = Math.round(look.fontSize * 1.4);
  const barH = config.windowStyle === 'none' ? 0 : Math.round(look.fontSize * 2.4);
  const windowW = Math.round(gutter + codeW + inner * 2);
  const windowH = barH + lines.length * lineH + inner * 2;
  const footerH = look.handle || hasLogo ? 48 : 0;
  const size = look.sizeId ? SOCIAL_SIZES.find((s) => s.id === look.sizeId) : undefined;

  if (size) {
    const cardScale = Math.min((size.w * 0.84) / windowW, (size.h * 0.84) / (windowH + footerH));
    const tw = windowW * cardScale;
    const th = (windowH + footerH) * cardScale;
    return {
      canvasW: size.w, canvasH: size.h,
      originX: (size.w - tw) / 2, originY: (size.h - th) / 2,
      cardScale, windowW, windowH, footerH, barH, inner, gutter, lineH,
      codeTop: barH + inner, codeX: inner + gutter, font, exactSize: true,
    };
  }

  const margin = look.bgKind === 'transparent' ? (look.shadow ? 56 : 6) : 0;
  const pad = look.padding;
  return {
    canvasW: margin * 2 + pad * 2 + windowW,
    canvasH: margin * 2 + pad * 2 + windowH + footerH,
    originX: margin + pad, originY: margin + pad,
    cardScale: 1, windowW, windowH, footerH, barH, inner, gutter, lineH,
    codeTop: barH + inner, codeX: inner + gutter, font, exactSize: false,
  };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function renderFramed(canvas: HTMLCanvasElement, input: RenderInput): { w: number; h: number; layout: RenderLayout } {
  const { look, config, bg, fg } = input;
  const lines = input.lines;
  const probe = document.createElement('canvas').getContext('2d')!;
  const g = computeGeometry(lines, look, config, !!input.logo, probe, input.startLine);
  const effScale = g.exactSize ? 1 : look.scale;

  canvas.width = Math.round(g.canvasW * effScale);
  canvas.height = Math.round(g.canvasH * effScale);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(effScale, 0, 0, effScale, 0, 0);
  ctx.clearRect(0, 0, g.canvasW, g.canvasH);
  ctx.textBaseline = 'top';

  // Backdrop
  if (look.bgKind === 'gradient') {
    const grad = GRADIENTS.find((x) => x.id === look.bgId);
    if (grad) {
      const g2 = ctx.createLinearGradient(0, 0, g.canvasW, g.canvasH);
      g2.addColorStop(0, grad.from);
      g2.addColorStop(1, grad.to);
      ctx.fillStyle = g2;
      if (g.exactSize) ctx.fillRect(0, 0, g.canvasW, g.canvasH);
      else {
        roundRect(ctx, g.originX - look.padding, g.originY - look.padding,
          g.canvasW - (g.originX - look.padding) * 2,
          g.canvasH - (g.originY - look.padding) * 2, look.radius + 8);
        ctx.fill();
      }
    }
  } else if (look.bgKind === 'solid') {
    ctx.fillStyle = look.solid;
    if (g.exactSize) ctx.fillRect(0, 0, g.canvasW, g.canvasH);
    else {
      roundRect(ctx, g.originX - look.padding, g.originY - look.padding,
        g.canvasW - (g.originX - look.padding) * 2, g.canvasH - (g.originY - look.padding) * 2, look.radius + 8);
      ctx.fill();
    }
  }

  // Card group
  ctx.save();
  ctx.translate(g.originX, g.originY);
  ctx.scale(g.cardScale, g.cardScale);

  if (look.shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 12;
  }
  ctx.fillStyle = bg;
  roundRect(ctx, 0, 0, g.windowW, g.windowH, Math.min(look.radius, 24));
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Title bar
  const title = look.title.trim() || input.fileName || 'snippet';
  if (g.barH > 0) {
    ctx.fillStyle = 'rgba(128, 128, 128, 0.22)';
    ctx.fillRect(1, g.barH - 1, g.windowW - 2, 1);
    const tSize = Math.round(look.fontSize * 0.86);
    ctx.font = `600 ${tSize}px ${BODY_FONT}`;
    ctx.fillStyle = withAlpha(fg, 0.55);
    const ty = (g.barH - tSize) / 2 - 1;
    if (config.windowStyle === 'mac') {
      const r = Math.max(3, look.fontSize * 0.3);
      const step = r * 2 + 7;
      (['#ff5f57', '#febc2e', '#28c840'] as const).forEach((c, i) => {
        ctx.beginPath();
        ctx.fillStyle = c;
        ctx.arc(g.inner * 0.55 + i * step, g.barH / 2, r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = withAlpha(fg, 0.55);
      ctx.textAlign = 'center';
      ctx.fillText(title, g.windowW / 2, ty);
      ctx.textAlign = 'left';
    } else {
      ctx.fillText(title, g.inner * 0.55, ty);
      // Windows controls drawn as shapes, no glyph text
      const bs = Math.max(4, Math.round(look.fontSize * 0.4));
      const step = bs * 2.2;
      const by = g.barH / 2;
      const x0 = g.windowW - g.inner * 0.55;
      const lw = Math.max(1, Math.round(bs * 0.28));
      const col = withAlpha(fg, 0.55);
      ctx.fillStyle = col;
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      // minimize
      ctx.fillRect(x0 - 2 * step - bs, by - bs / 2, bs, lw);
      // maximize
      ctx.strokeRect(x0 - step - bs, by - bs / 2, bs, bs);
      // close
      ctx.beginPath();
      ctx.moveTo(x0 - bs, by - bs / 2);
      ctx.lineTo(x0, by + bs / 2);
      ctx.moveTo(x0, by - bs / 2);
      ctx.lineTo(x0 - bs, by + bs / 2);
      ctx.stroke();
    }
  }

  // Code
  ctx.font = g.font;
  const focusDim = look.focusMode && input.highlights.size > 0;
  const light = isLightColor(bg);
  const hlFill = light ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.09)';
  const maxLine = input.reveal ? Math.min(input.reveal.lines, lines.length) : lines.length;

  lines.forEach((line, i) => {
    if (i >= maxLine) return;
    const y = g.codeTop + i * g.lineH;

    if (input.highlights.has(i)) {
      ctx.fillStyle = hlFill;
      ctx.fillRect(2, y, g.windowW - 4, g.lineH);
    }

    if (config.lineNumbers) {
      const num = String(input.startLine + i);
      ctx.fillStyle = focusDim && !input.highlights.has(i) ? withAlpha(mixColor(fg, bg, 0.7), 0.5) : withAlpha(fg, 0.38);
      ctx.fillText(num, g.codeX - 10 - probe.measureText(num).width, y);
    }

    let x = g.codeX;
    let budget = input.reveal && i === maxLine - 1 ? input.reveal.chars : Infinity;
    for (const t of line) {
      if (!t.content) continue;
      const dim = focusDim && !input.highlights.has(i);
      ctx.fillStyle = dim ? mixColor(t.color || fg, bg, 0.72) : t.color || fg;
      if (budget !== Infinity) {
        if (budget <= 0) break;
        const slice = t.content.slice(0, budget);
        ctx.fillText(slice, x, y);
        budget -= slice.length;
        if (budget <= 0) break;
        x += probe.measureText(slice).width;
      } else {
        ctx.fillText(t.content, x, y);
        x += probe.measureText(t.content).width;
      }
    }
  });

  // Footer: logo + handle
  if (g.footerH > 0) {
    const fy = g.windowH + 16;
    if (input.logo) {
      const h = 30;
      const w = h * (input.logo.naturalWidth / Math.max(1, input.logo.naturalHeight));
      try { ctx.drawImage(input.logo, 0, fy, w, h); } catch { /* broken data URL */ }
    }
    if (look.handle) {
      const hSize = Math.round(look.fontSize * 0.9);
      ctx.font = `600 ${hSize}px ${BODY_FONT}`;
      ctx.fillStyle = footerColorOf(look, fg);
      ctx.textAlign = 'right';
      ctx.fillText(look.handle, g.windowW, fy + (30 - hSize) / 2);
      ctx.textAlign = 'left';
    }
  }

  ctx.restore();
  return { w: g.canvasW, h: g.canvasH, layout: g };
}
