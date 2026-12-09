import { useRef, useState, type ReactNode } from 'react';
import { FONTS, GRADIENTS, SOCIAL_SIZES } from './presets';
import type { BrandTemplate, ConfigSettings, LookSettings } from '../shared';
import { THEME_IDS, themeLabel } from './highlight';

export interface ControlsProps {
  look: LookSettings;
  config: ConfigSettings;
  onLook: (l: LookSettings) => void;
  onConfig: (c: ConfigSettings) => void;
  hlText: string;
  onHlText: (t: string) => void;
  codeText: string;
  onCode: (t: string) => void;
  edited: boolean;
  onResetCode: () => void;
  onAction: (a: 'copy' | 'save') => void;
  onError: (msg: string) => void;
  progress: number | null;
}

export function Controls(p: ControlsProps): JSX.Element {
  const { look, config, onLook, onConfig } = p;
  const set = <K extends keyof LookSettings>(key: K, value: LookSettings[K]) =>
    onLook({ ...look, [key]: value });
  const setCfg = <K extends keyof ConfigSettings>(key: K, value: ConfigSettings[K]) =>
    onConfig({ ...config, [key]: value });
  const [tplName, setTplName] = useState('');
  const [tplPick, setTplPick] = useState('');
  const logoInput = useRef<HTMLInputElement>(null);

  const applyTemplate = (name: string) => {
    const tpl = look.templates.find((t) => t.name === name);
    if (tpl) onLook({ ...look, ...tpl.settings });
  };

  const saveTemplate = () => {
    const name = tplName.trim();
    if (!name) return;
    const settings: Partial<LookSettings> = {
      theme: look.theme, bgKind: look.bgKind, bgId: look.bgId, solid: look.solid,
      title: look.title, padding: look.padding, radius: look.radius, shadow: look.shadow,
      fontSize: look.fontSize, lineHeight: look.lineHeight, fontIndex: look.fontIndex,
      handle: look.handle, logo: look.logo,
    };
    const tpl: BrandTemplate = { name, settings };
    onLook({ ...look, templates: [tpl, ...look.templates.filter((t) => t.name !== name)].slice(0, 12) });
    setTplName('');
  };

  return (
    <div className="cf-controls">
      <h2>Highlight</h2>
      <Row label="Lines" value="e.g. 3-5, 9">
        <input type="text" value={p.hlText} placeholder="3-5, 9" onChange={(e) => p.onHlText(e.target.value)} />
      </Row>
      <Row label="Focus mode">
        <span className="cf-check">
          <input type="checkbox" checked={look.focusMode} onChange={(e) => set('focusMode', e.target.checked)} />
          Dim lines outside the highlight
        </span>
      </Row>

      <h2>Code</h2>
      <div className={`cf-edithead${p.edited ? ' cf-edited' : ''}`}>
        {p.edited ? 'edited, follow off' : 'follows selection'}
        <button className="cf-mini" onClick={p.onResetCode} disabled={!p.edited}>Reset</button>
      </div>
      <textarea
        className="cf-code"
        spellCheck={false}
        value={p.codeText}
        onChange={(e) => p.onCode(e.target.value)}
      />
      <Row label="Follow selection">
        <span className="cf-check">
          <input type="checkbox" checked={look.followSelection} onChange={(e) => set('followSelection', e.target.checked)} />
          Update when the editor selection changes
        </span>
      </Row>

      <h2>Look</h2>
      <Row label="Theme">
        <select value={look.theme} onChange={(e) => set('theme', e.target.value)}>
          {THEME_IDS.map((id) => (
            <option key={id} value={id}>{themeLabel(id)}</option>
          ))}
        </select>
      </Row>
      <Row label="Background">
        <select
          value={look.bgKind === 'gradient' ? `g:${look.bgId}` : look.bgKind}
          onChange={(e) => {
            const v = e.target.value;
            if (v.startsWith('g:')) onLook({ ...look, bgKind: 'gradient', bgId: v.slice(2) });
            else onLook({ ...look, bgKind: v as LookSettings['bgKind'] });
          }}
        >
          {GRADIENTS.map((g) => (
            <option key={g.id} value={`g:${g.id}`}>{g.label}</option>
          ))}
          <option value="solid">Solid color</option>
          <option value="transparent">Transparent</option>
        </select>
      </Row>
      {look.bgKind === 'solid' && (
        <Row label="Color">
          <input type="color" value={look.solid} onChange={(e) => set('solid', e.target.value)} />
        </Row>
      )}
      <Row label="Window">
        <select value={config.windowStyle} onChange={(e) => setCfg('windowStyle', e.target.value as ConfigSettings['windowStyle'])}>
          <option value="mac">macOS</option>
          <option value="windows">Windows</option>
          <option value="none">None</option>
        </select>
      </Row>
      <Row label="Title">
        <input type="text" value={look.title} placeholder="file name" onChange={(e) => set('title', e.target.value)} />
      </Row>
      <Row label="Line numbers">
        <span className="cf-check">
          <input type="checkbox" checked={config.lineNumbers} onChange={(e) => setCfg('lineNumbers', e.target.checked)} />
          Show
        </span>
      </Row>
      <Row label="Padding" value={`${look.padding}px`}>
        <input type="range" min={16} max={96} step={2} value={look.padding} onChange={(e) => set('padding', Number(e.target.value))} />
      </Row>
      <Row label="Corner radius" value={`${look.radius}px`}>
        <input type="range" min={0} max={24} step={1} value={look.radius} onChange={(e) => set('radius', Number(e.target.value))} />
      </Row>
      <Row label="Shadow">
        <span className="cf-check">
          <input type="checkbox" checked={look.shadow} onChange={(e) => set('shadow', e.target.checked)} />
          Drop
        </span>
      </Row>

      <h2>Brand</h2>
      <Row label="@handle / site">
        <input type="text" value={look.handle} placeholder="@paradigmshifters" onChange={(e) => set('handle', e.target.value)} />
      </Row>
      <Row label="Logo">
        <div className="cf-logo-row">
          <button className="cf-mini" onClick={() => logoInput.current?.click()}>Choose image...</button>
          {look.logo && (
            <>
              <img src={look.logo} alt="logo preview" className="cf-logo-prev" />
              <button className="cf-mini" onClick={() => set('logo', '')}>Remove</button>
            </>
          )}
          <input
            ref={logoInput}
            type="file"
            accept="image/png,image/svg+xml,image/jpeg"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              if (f.size > 256 * 1024) { p.onError('Logo should be under 256 KB.'); return; }
              const r = new FileReader();
              r.onload = () => set('logo', String(r.result));
              r.readAsDataURL(f);
            }}
          />
        </div>
      </Row>
      <Row label="Templates">
        <div className="cf-logo-row">
          <select value={tplPick} onChange={(e) => { setTplPick(e.target.value); applyTemplate(e.target.value); }}>
            <option value="">Apply...</option>
            {look.templates.map((t) => (
              <option key={t.name} value={t.name}>{t.name}</option>
            ))}
          </select>
          {tplPick && (
            <button
              className="cf-mini"
              onClick={() => {
                onLook({ ...look, templates: look.templates.filter((t) => t.name !== tplPick) });
                setTplPick('');
              }}
            >
              Delete
            </button>
          )}
        </div>
      </Row>
      <Row label="Save current as">
        <div className="cf-logo-row">
          <input type="text" value={tplName} placeholder="name" onChange={(e) => setTplName(e.target.value)} />
          <button className="cf-mini" onClick={saveTemplate}>Save</button>
        </div>
      </Row>

      <h2>Type</h2>
      <Row label="Font">
        <select value={look.fontIndex} onChange={(e) => set('fontIndex', Number(e.target.value))}>
          {FONTS.map((f, i) => (
            <option key={f} value={i}>{f === 'ui-monospace' ? 'Editor default mono' : f}</option>
          ))}
        </select>
      </Row>
      <Row label="Font size" value={`${look.fontSize}px`}>
        <input type="range" min={10} max={22} step={1} value={look.fontSize} onChange={(e) => set('fontSize', Number(e.target.value))} />
      </Row>
      <Row label="Line height" value={look.lineHeight.toFixed(1)}>
        <input type="range" min={1.2} max={2.2} step={0.1} value={look.lineHeight} onChange={(e) => set('lineHeight', Number(e.target.value))} />
      </Row>

      <h2>Export</h2>
      <Row label="Format">
        <select value={config.format} onChange={(e) => setCfg('format', e.target.value as ConfigSettings['format'])}>
          <option value="png">PNG image</option>
          <option value="svg">SVG vector (real text)</option>
          <option value="gif">Animated GIF</option>
        </select>
      </Row>
      {config.format === 'gif' && (
        <Row label="Animation">
          <select value={look.animMode} onChange={(e) => set('animMode', e.target.value as LookSettings['animMode'])}>
            <option value="typing">Code types itself</option>
            <option value="lines">Appears line by line</option>
          </select>
        </Row>
      )}
      <Row label="Size">
        <select value={look.sizeId} onChange={(e) => set('sizeId', e.target.value)}>
          {SOCIAL_SIZES.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>
      </Row>
      {look.sizeId === '' && (
        <Row label="Resolution" value={`${look.scale}\u00D7`}>
          <input type="range" min={1} max={4} step={1} value={look.scale} onChange={(e) => set('scale', Number(e.target.value))} />
        </Row>
      )}
    </div>
  );
}

function Row({ label, value, children }: { label: string; value?: string; children: ReactNode }): JSX.Element {
  return (
    <label className="cf-row">
      <span className="cf-head">
        {label}
        {value !== undefined && <b className="cf-val">{value}</b>}
      </span>
      {children}
    </label>
  );
}
