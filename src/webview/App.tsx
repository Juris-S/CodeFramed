import { useEffect, useRef, useState } from 'react';
import { host, inHost } from './host';
import type { CfState, ConfigSettings, HostToWeb, LookSettings, Snapshot } from '../shared';
import { DEFAULT_CONFIG, DEFAULT_LOOK, dedentCode } from '../shared';
import { highlight, type HighlightResult } from './highlight';
import { Controls } from './controls';
import { renderFramed, type RenderLayout } from './render';
import { buildSvg } from './svg';
import { encodeGif, linePlan, typingPlan, type Reveal } from './gif';
import { SOCIAL_SIZES } from './presets';

declare global {
  interface Window {
    __cf?: { layout: RenderLayout | null; dims: { w: number; h: number } | null };
  }
}

const SAMPLE: Snapshot = {
  type: 'snapshot',
  fileName: 'welcome.ts',
  language: 'typescript',
  startLine: 1,
  tabSize: 2,
  text: [
    'type Shot = { code: string; look: Look };',
    '',
    'export function frame(selection: Shot): Image {',
    '  const look = pickTheme(selection.look);',
    '  const cards = themes.map((t) => t.as(look));',
    '  return cards.find((c) => c.code === selection.code) ?? blank();',
    '}',
    '',
    '// Select code in the editor - Code Framed follows along.',
  ].join('\n'),
};

function toBase64(bytes: Uint8Array | Uint8ClampedArray): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function suggestedName(ext: string): string {
  const t = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `codeframed-${t.getFullYear()}${p(t.getMonth() + 1)}${p(t.getDate())}-${p(t.getHours())}${p(t.getMinutes())}${p(t.getSeconds())}.${ext}`;
}

/** "3-5, 9" -> {2,3,4,8} (0-based) */
function parseRanges(text: string, lineCount: number): Set<number> {
  const set = new Set<number>();
  for (const part of text.split(',')) {
    const m = /^(\d+)\s*(?:-\s*(\d+))?$/.exec(part.trim());
    if (!m) continue;
    const a = Number(m[1]);
    const b = m[2] !== undefined ? Number(m[2]) : a;
    for (let n = Math.min(a, b); n <= Math.max(a, b); n++) {
      if (n >= 1 && n <= lineCount) set.add(n - 1);
    }
  }
  return set;
}

function rangesToString(set: Set<number>): string {
  const lines = [...set].sort((a, b) => a - b);
  const parts: string[] = [];
  let i = 0;
  while (i < lines.length) {
    let j = i;
    while (j + 1 < lines.length && lines[j + 1] === lines[j] + 1) j++;
    parts.push(i === j ? `${lines[i] + 1}` : `${lines[i] + 1}-${lines[j] + 1}`);
    i = j + 1;
  }
  return parts.join(', ');
}

interface PanelState {
  look: LookSettings;
  config: ConfigSettings;
}

export function App(): JSX.Element {
  const [snap, setSnap] = useState<Snapshot | null>(inHost ? null : SAMPLE);
  const [state, setState] = useState<PanelState>(() => {
    const saved = inHost ? undefined : (host.getState<PanelState>() ?? undefined);
    return {
      look: { ...DEFAULT_LOOK, ...(saved?.look ?? {}) },
      config: { ...DEFAULT_CONFIG, ...(saved?.config ?? {}) },
    };
  });
  const [hl, setHl] = useState<HighlightResult | null>(null);
  const [highlights, setHighlights] = useState<Set<number>>(new Set());
  const [hlText, setHlText] = useState('');
  const [editedText, setEditedText] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [layout, setLayout] = useState<RenderLayout | null>(null);
  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const { look, config } = state;
  const sourceText = editedText ?? snap?.text ?? '';
  const setLook = (l: LookSettings) => setState((s) => ({ ...s, look: l }));
  const setConfig = (c: ConfigSettings) => setState((s) => ({ ...s, config: c }));

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const anchorRef = useRef<number | null>(null);
  const hydrated = useRef(!inHost);
  const skipNextSync = useRef(false);
  const lookRef = useRef(look);
  lookRef.current = look;

  // Host messages
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const m = e.data as HostToWeb;
      if (m?.type === 'snapshot') {
        if (inHost && !m.forced && !lookRef.current.followSelection) return;
        setSnap(m);
        setEditedText(null);
        setHighlights(new Set());
        setHlText('');
        anchorRef.current = null;
      } else if (m?.type === 'cf-state') {
        const st = m as CfState;
        skipNextSync.current = true;
        setState((s) => ({
          look: { ...DEFAULT_LOOK, ...st.settings, templates: st.settings.templates ?? s.look.templates },
          config: st.config,
        }));
        hydrated.current = true;
      } else if (m?.type === 'do') {
        actionRef.current(m.action);
      } else if (m?.type === 'result') {
        setToast({ msg: m.ok ? m.message ?? 'Done' : `Failed: ${m.message ?? 'unknown error'}`, err: !m.ok });
      }
    };
    window.addEventListener('message', onMsg);
    host.postMessage({ type: 'ready' });
    return () => window.removeEventListener('message', onMsg);
  }, []);

  // Persist + notify host of every settings change (after hydration)
  useEffect(() => {
    if (!hydrated.current) return;
    if (skipNextSync.current) {
      skipNextSync.current = false;
      return;
    }
    host.setState(state);
    if (inHost) {
      host.postMessage({ type: 'settings', settings: look, config });
    }
  }, [state]);

  // Logo preload
  useEffect(() => {
    if (!look.logo) {
      setLogoImg(null);
      return;
    }
    const img = new Image();
    img.onload = () => setLogoImg(img);
    img.onerror = () => setLogoImg(null);
    img.src = look.logo;
  }, [look.logo]);

  // Toast auto-clear
  useEffect(() => {
    if (toast === null) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Highlighting
  useEffect(() => {
    if (!snap && editedText === null) {
      setHl(null);
      return;
    }
    let alive = true;
    highlight(dedentCode(sourceText, snap?.tabSize ?? 4), snap?.language ?? 'text', look.theme)
      .then((r) => { if (alive) setHl(r); })
      .catch((e) => { console.error('[codeframed] highlight failed', e); if (alive) setHl(null); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceText, snap?.language, snap?.tabSize, look.theme]);

  // Render
  useEffect(() => {
    if (!hl || !canvasRef.current || hl.lines.length === 0) {
      setDims(null);
      setLayout(null);
      return;
    }
    const d = renderFramed(canvasRef.current, {
      lines: hl.lines, bg: hl.bg, fg: hl.fg, look, config,
      fileName: snap?.fileName ?? 'snippet', startLine: snap?.startLine ?? 1,
      highlights, logo: logoImg,
    });
    setDims({ w: d.w, h: d.h });
    setLayout(d.layout);
    window.__cf = { layout: d.layout, dims: { w: d.w, h: d.h } };
  }, [hl, look, config, highlights, logoImg, snap?.fileName, snap?.startLine]);

  // Export actions
  const exportInput = () => ({
    lines: hl!.lines, bg: hl!.bg, fg: hl!.fg, look, config,
    fileName: snap?.fileName ?? 'snippet', startLine: snap?.startLine ?? 1,
    highlights, logo: logoImg,
  });

  const exportPng = (action: 'copy' | 'save') => {
    const canvas = canvasRef.current!;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      host.postMessage({ type: action, kind: 'png', base64: toBase64(bytes), name: suggestedName('png') });
      if (!inHost) setToast({ msg: `Harness: would ${action === 'copy' ? 'copy the PNG' : 'save the PNG'}` });
    }, 'image/png');
  };

  const exportSvg = (action: 'copy' | 'save') => {
    const svg = buildSvg(exportInput());
    host.postMessage({ type: action, kind: 'svg', text: svg, name: suggestedName('svg') });
    if (!inHost) setToast({ msg: `Harness: would ${action === 'copy' ? 'copy the SVG markup' : 'save the SVG'}` });
  };

  const exportGif = async () => {
    if (!canvasRef.current || !hl || progress !== null) return;
    const canvas = canvasRef.current;
    const input = exportInput();
    const ctx = canvas.getContext('2d')!;
    const lineLens = hl.lines.map((l) => l.reduce((w, t) => w + t.content.length, 0));
    const reveals: Reveal[] =
      look.animMode === 'lines' ? linePlan(hl.lines.length) : typingPlan(lineLens);
    const delay = look.animMode === 'lines' ? 160 : 110;
    setProgress(0);
    try {
      const frames = [];
      for (let i = 0; i < reveals.length; i++) {
        renderFramed(canvas, { ...input, reveal: reveals[i] });
        const frameDelay = i === reveals.length - 1 ? 1600 : delay;
        frames.push({ data: ctx.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height, delay: frameDelay });
      }
      const bytes = await encodeGif(frames, setProgress);
      host.postMessage({ type: 'save', kind: 'gif', base64: toBase64(bytes), name: suggestedName('gif') });
      if (!inHost) setToast({ msg: 'Harness: would save the GIF' });
    } catch (e) {
      setToast({ msg: `GIF failed: ${e instanceof Error ? e.message : String(e)}`, err: true });
    } finally {
      setProgress(null);
      renderFramed(canvas, input);
    }
  };

  const runAction = (action: 'copy' | 'save') => {
    if (!canvasRef.current || !hl) return;
    if (config.format === 'svg') return exportSvg(action);
    if (config.format === 'gif') {
      if (action === 'copy') {
        setToast({ msg: 'GIF export uses Save (animated clipboard GIF is unreliable)' });
        return;
      }
      void exportGif();
      return;
    }
    exportPng(action);
  };
  const actionRef = useRef(runAction);
  actionRef.current = runAction;

  // Canvas click -> line highlight
  const canvasPoint = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !layout || !dims || !hl) return null;
    const rect = canvas.getBoundingClientRect();
    const fx = dims.w / rect.width;
    const x = (e.clientX - rect.left) * fx;
    const y = (e.clientY - rect.top) * fx;
    const lx = (x - layout.originX) / layout.cardScale;
    const ly = (y - layout.originY) / layout.cardScale;
    if (lx < 0 || lx > layout.windowW || ly < layout.codeTop) return null;
    const line = Math.floor((ly - layout.codeTop) / layout.lineH);
    if (line < 0 || line >= hl.lines.length) return null;
    return line;
  };

  const onCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const line = canvasPoint(e);
    if (line === null) return;
    const next = new Set(highlights);
    if (e.shiftKey && anchorRef.current !== null) {
      const [a, b] = [Math.min(anchorRef.current, line), Math.max(anchorRef.current, line)];
      for (let i = a; i <= b; i++) next.add(i);
    } else {
      anchorRef.current = line;
      next.has(line) ? next.delete(line) : next.add(line);
    }
    setHighlights(next);
    setHlText(rangesToString(next));
  };

  // Keyboard: Ctrl/Cmd+S saves, Ctrl/Cmd+C copies; arrows enter the controls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && t.closest('input, select, textarea, [contenteditable]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        actionRef.current('save');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && !window.getSelection()?.toString()) {
        e.preventDefault();
        actionRef.current('copy');
      } else if (e.key === 'ArrowDown') {
        const first = document.querySelector<HTMLElement>('.cf-side .cf-controls select, .cf-side .cf-controls input');
        first?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onHlText = (text: string) => {
    setHlText(text);
    if (!hl) return;
    const parsed = parseRanges(text, hl.lines.length);
    if (text.trim() === '' || parsed.size > 0) setHighlights(parsed);
  };

  const onCode = (text: string) => {
    setEditedText(text);
    if (look.followSelection) setLook({ ...look, followSelection: false });
  };

  const size = look.sizeId ? SOCIAL_SIZES.find((s) => s.id === look.sizeId) : undefined;

  return (
    <div className="cf-root">
      <main className="cf-main">
        {toast && <div className={`cf-toast${toast.err ? ' cf-toast-err' : ''}`} role="status">{toast.msg}</div>}
        {progress !== null && (
          <div className="cf-progress-wrap" role="status">
            <progress className="cf-progress" value={progress} max={1} />
            <span>Encoding GIF... {Math.round(progress * 100)}%</span>
          </div>
        )}
        {hl && hl.lines.length > 0 ? (
          <canvas
            ref={canvasRef}
            className="cf-canvas"
            style={dims ? { width: dims.w } : undefined}
            tabIndex={0}
            role="img"
            aria-label={`Preview of ${snap?.fileName ?? 'code'}. Click a line to highlight it.`}
            onClick={onCanvasClick}
          />
        ) : (
          <div className="cf-empty">
            Select some code and run <b>Code Framed: Capture Selection</b> and the preview will appear here.
          </div>
        )}
        {snap && (
          <div className="cf-hint">
            {snap.fileName} | {snap.language} | {config.format.toUpperCase()}
            {size ? ` | ${size.w}\u00D7${size.h}` : dims ? ` | ${dims.w}\u00D7${dims.h} @ ${look.scale}\u00D7` : ''} | click a line to highlight, Shift+click for a range
          </div>
        )}
      </main>
      <aside className="cf-side" aria-label="Code Framed settings">
        <Controls
          look={look}
          config={config}
          onLook={setLook}
          onConfig={setConfig}
          hlText={hlText}
          onHlText={onHlText}
          codeText={sourceText}
          onCode={onCode}
          edited={editedText !== null}
          onResetCode={() => { setEditedText(null); setLook({ ...look, followSelection: true }); }}
          onAction={runAction}
          onError={(msg) => setToast({ msg, err: true })}
          progress={progress}
        />
        <div className="cf-actions">
          <button onClick={() => runAction('copy')}>Copy {config.format.toUpperCase()}</button>
          <button className="cf-secondary" onClick={() => runAction('save')}>Save {config.format.toUpperCase()}</button>
        </div>
      </aside>
    </div>
  );
}
