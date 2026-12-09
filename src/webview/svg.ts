import type { ThemedToken } from 'shiki';
import { GRADIENTS } from './presets';
import type { ConfigSettings, LookSettings } from '../shared';
import {
  codeFamilyOf,
  computeGeometry,
  footerColorOf,
  isLightColor,
  mixColor,
  withAlpha,
} from './render';

export interface SvgInput {
  lines: ThemedToken[][];
  bg: string;
  fg: string;
  look: LookSettings;
  config: ConfigSettings;
  fileName: string;
  startLine: number;
  highlights: Set<number>;
}

const BODY_FONT = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildSvg(input: SvgInput): string {
  const { look, config, bg, fg } = input;
  const probe = document.createElement('canvas').getContext('2d')!;
  const g = computeGeometry(input.lines, look, config, !!look.logo, probe, input.startLine);
  probe.font = g.font;
  const family = codeFamilyOf(look);
  const out: string[] = [];

  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${g.canvasW}" height="${g.canvasH}" viewBox="0 0 ${g.canvasW} ${g.canvasH}">`);
  out.push('<defs>');
  const grad = GRADIENTS.find((x) => x.id === look.bgId);
  if (grad) {
    out.push(`<linearGradient id="cfbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${esc(grad.from)}"/><stop offset="1" stop-color="${esc(grad.to)}"/></linearGradient>`);
  }
  if (look.shadow) {
    out.push('<filter id="cfsh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="12" stdDeviation="17" flood-opacity="0.45"/></filter>');
  }
  out.push('</defs>');

  // Backdrop
  if (look.bgKind === 'gradient' && grad) {
    if (g.exactSize) out.push(`<rect width="${g.canvasW}" height="${g.canvasH}" fill="url(#cfbg)"/>`);
    else {
      const bx = g.originX - look.padding;
      const by = g.originY - look.padding;
      out.push(`<rect x="${bx}" y="${by}" width="${g.canvasW - bx * 2}" height="${g.canvasH - by * 2}" rx="${look.radius + 8}" fill="url(#cfbg)"/>`);
    }
  } else if (look.bgKind === 'solid') {
    if (g.exactSize) out.push(`<rect width="${g.canvasW}" height="${g.canvasH}" fill="${esc(look.solid)}"/>`);
    else {
      const bx = g.originX - look.padding;
      const by = g.originY - look.padding;
      out.push(`<rect x="${bx}" y="${by}" width="${g.canvasW - bx * 2}" height="${g.canvasH - by * 2}" rx="${look.radius + 8}" fill="${esc(look.solid)}"/>`);
    }
  }

  // Card group
  out.push(`<g transform="translate(${g.originX} ${g.originY}) scale(${g.cardScale})">`);
  out.push(`<rect width="${g.windowW}" height="${g.windowH}" rx="${Math.min(look.radius, 24)}" fill="${esc(bg)}"${look.shadow ? ' filter="url(#cfsh)"' : ''}/>`);

  const title = look.title.trim() || input.fileName || 'snippet';
  if (g.barH > 0) {
    out.push(`<rect x="1" y="${g.barH - 1}" width="${g.windowW - 2}" height="1" fill="rgba(128,128,128,0.22)"/>`);
    const tSize = Math.round(look.fontSize * 0.86);
    const ty = (g.barH - tSize) / 2 + tSize * 0.82;
    if (config.windowStyle === 'mac') {
      const r = Math.max(3, look.fontSize * 0.3);
      const step = r * 2 + 7;
      (['#ff5f57', '#febc2e', '#28c840'] as const).forEach((c, i) => {
        out.push(`<circle cx="${g.inner * 0.55 + i * step}" cy="${g.barH / 2}" r="${r}" fill="${c}"/>`);
      });
      out.push(`<text x="${g.windowW / 2}" y="${ty}" font-family="${esc(BODY_FONT)}" font-weight="600" font-size="${tSize}" fill="${withAlpha(fg, 0.55)}" text-anchor="middle">${esc(title)}</text>`);
    } else {
      out.push(`<text x="${g.inner * 0.55}" y="${ty}" font-family="${esc(BODY_FONT)}" font-weight="600" font-size="${tSize}" fill="${withAlpha(fg, 0.55)}">${esc(title)}</text>`);
      const bs = Math.max(4, Math.round(look.fontSize * 0.4));
      const step = bs * 2.2;
      const by = g.barH / 2;
      const x0 = g.windowW - g.inner * 0.55;
      const lw = Math.max(1, Math.round(bs * 0.28));
      const col = withAlpha(fg, 0.55);
      // minimize
      out.push(`<rect x="${x0 - 2 * step - bs}" y="${by - bs / 2}" width="${bs}" height="${lw}" fill="${col}"/>`);
      // maximize
      out.push(`<rect x="${x0 - step - bs}" y="${by - bs / 2}" width="${bs}" height="${bs}" fill="none" stroke="${col}" stroke-width="${lw}"/>`);
      // close
      out.push(`<path d="M ${x0 - bs} ${by - bs / 2} L ${x0} ${by + bs / 2} M ${x0} ${by - bs / 2} L ${x0 - bs} ${by + bs / 2}" stroke="${col}" stroke-width="${lw}" fill="none"/>`);
    }
  }

  // Code lines
  const focusDim = look.focusMode && input.highlights.size > 0;
  const light = isLightColor(bg);
  const hlFill = light ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.09)';
  const baselineOffset = look.fontSize * 0.85;

  input.lines.forEach((line, i) => {
    const y = g.codeTop + i * g.lineH;
    const textY = y + baselineOffset;
    const isDimmed = focusDim && !input.highlights.has(i);

    if (input.highlights.has(i)) {
      out.push(`<rect x="2" y="${y}" width="${g.windowW - 4}" height="${g.lineH}" fill="${hlFill}"/>`);
    }
    if (config.lineNumbers) {
      const num = String(input.startLine + i);
      const numFill = isDimmed ? withAlpha(mixColor(fg, bg, 0.7), 0.5) : withAlpha(fg, 0.38);
      out.push(`<text x="${g.codeX - 10}" y="${textY}" font-family="${esc(family)}" font-size="${look.fontSize}" fill="${numFill}" text-anchor="end">${esc(num)}</text>`);
    }
    let cursorX = g.codeX;
    const spans = line
      .filter((t) => t.content)
      .map((t) => {
        const x = cursorX;
        cursorX += probe.measureText(t.content).width;
        const fill = isDimmed ? mixColor(t.color || fg, bg, 0.72) : t.color || fg;
        return `<tspan x="${x}" fill="${esc(fill)}">${esc(t.content)}</tspan>`;
      })
      .join('');
    if (spans) {
      out.push(`<text y="${textY}" font-family="${esc(family)}" font-size="${look.fontSize}" xml:space="preserve">${spans}</text>`);
    }
  });

  // Footer
  if (g.footerH > 0) {
    const fy = g.windowH + 16;
    if (look.logo) {
      out.push(`<image href="${esc(look.logo)}" x="0" y="${fy}" height="30"/>`);
    }
    if (look.handle) {
      const hSize = Math.round(look.fontSize * 0.9);
      const hy = fy + (30 - hSize) / 2 + hSize * 0.82;
      out.push(`<text x="${g.windowW}" y="${hy}" font-family="${esc(BODY_FONT)}" font-weight="600" font-size="${hSize}" fill="${footerColorOf(look, fg)}" text-anchor="end">${esc(look.handle)}</text>`);
    }
  }

  out.push('</g>');
  out.push('</svg>');
  return out.join('\n');
}
