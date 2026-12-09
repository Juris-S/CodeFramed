import { bundledThemes, createHighlighter, type Highlighter, type ThemedToken } from 'shiki';

export interface HighlightResult {
  lines: ThemedToken[][];
  bg: string;
  fg: string;
}

/** Pseudo-theme that follows the editor's live background/foreground colors. */
export const EDITOR_THEME = '__editor';

let hl: Highlighter | undefined;
const loadedThemes = new Set<string>();
const loadedLangs = new Set<string>();

async function get(): Promise<Highlighter> {
  if (!hl) {
    hl = await createHighlighter({ themes: ['github-dark'], langs: ['typescript'] });
    loadedThemes.add('github-dark');
    loadedLangs.add('typescript');
  }
  return hl;
}

function isDarkColor(c: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim()) || /^#?([0-9a-f]{3})$/i.exec(c.trim());
  if (!m) return true;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  const n = parseInt(h, 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 <= 0.5;
}

export async function highlight(code: string, language: string, theme: string): Promise<HighlightResult> {
  const h = await get();

  // The editor pseudo-theme colors the base with live VS Code CSS vars and
  // borrows dark-plus / light-plus tokens for syntax approximation.
  let inner = theme;
  let bgOverride: string | undefined;
  let fgOverride: string | undefined;
  if (theme === EDITOR_THEME) {
    const cs = getComputedStyle(document.documentElement);
    const vbg =
      cs.getPropertyValue('--vscode-editor-background').trim() ||
      cs.getPropertyValue('--jb-editor-background').trim() ||
      cs.getPropertyValue('--cf-bg').trim();
    const vfg =
      cs.getPropertyValue('--vscode-editor-foreground').trim() ||
      cs.getPropertyValue('--jb-editor-foreground').trim() ||
      cs.getPropertyValue('--cf-fg').trim();
    inner = vbg && isDarkColor(vbg) ? 'dark-plus' : 'light-plus';
    bgOverride = vbg || undefined;
    fgOverride = vfg || undefined;
  }

  if (!loadedThemes.has(inner)) {
    await h.loadTheme(inner as never);
    loadedThemes.add(inner);
  }
  let lang = language;
  if (!loadedLangs.has(lang)) {
    try {
      await h.loadLanguage(lang as never);
      loadedLangs.add(lang);
    } catch {
      lang = 'text';
      if (!loadedLangs.has('text')) {
        try {
          await h.loadLanguage('text' as never);
          loadedLangs.add('text');
        } catch {
          /* unreachable: 'text' is always bundled */
        }
      }
    }
  }
  const { tokens } = h.codeToTokens(code, { lang: lang as never, theme: inner as never });
  const t = h.getTheme(inner as never);
  return {
    lines: tokens,
    bg: bgOverride ?? t.bg ?? '#1e1e1e',
    fg: fgOverride ?? t.fg ?? '#d4d4d4',
  };
}

export const THEME_IDS: string[] = [EDITOR_THEME, ...Object.keys(bundledThemes).sort()];

export function themeLabel(id: string): string {
  if (id === EDITOR_THEME) return 'Match editor';
  return id.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}
