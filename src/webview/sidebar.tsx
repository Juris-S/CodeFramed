import { useEffect, useState } from 'react';
import { host, inHost } from './host';
import type { CfState, ConfigSettings, SavedRecent } from '../shared';
import { DEFAULT_CONFIG } from '../shared';

export function SidebarApp(): JSX.Element {
  const [config, setConfig] = useState<ConfigSettings>(DEFAULT_CONFIG);
  const [recents, setRecents] = useState<SavedRecent[]>([]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const m = e.data as CfState;
      if (m?.type === 'cf-state') {
        setConfig(m.config);
        if (m.recents) setRecents(m.recents);
      }
    };
    window.addEventListener('message', onMsg);
    host.postMessage({ type: 'ready' });
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const post = (action: 'capture' | 'copy' | 'save' | 'chooseFolder') =>
    host.postMessage({ type: 'sidebar', action });

  const applyConfig = (c: ConfigSettings) => {
    setConfig(c);
    host.postMessage({ type: 'config', config: c });
  };

  return (
    <div className="sb-root">
      <div className="sb-actions">
        <button className="sb-primary" onClick={() => post('capture')}>Screenshot selection</button>
        <div className="sb-row">
          <button onClick={() => post('copy')}>Copy image</button>
          <button onClick={() => post('save')}>Save image</button>
        </div>
        <button className="sb-ghost" onClick={() => post('chooseFolder')}>Choose save folder...</button>
      </div>

      <h2>Quick settings</h2>
      <label className="cf-row">Format
        <select value={config.format} onChange={(e) => applyConfig({ ...config, format: e.target.value as ConfigSettings['format'] })}>
          <option value="png">PNG</option>
          <option value="svg">SVG</option>
          <option value="gif">GIF</option>
        </select>
      </label>
      <label className="cf-row">Window
        <select value={config.windowStyle} onChange={(e) => applyConfig({ ...config, windowStyle: e.target.value as ConfigSettings['windowStyle'] })}>
          <option value="mac">macOS</option>
          <option value="windows">Windows</option>
          <option value="none">None</option>
        </select>
      </label>
      <label className="cf-row cf-check">
        <input
          type="checkbox"
          checked={config.lineNumbers}
          onChange={(e) => applyConfig({ ...config, lineNumbers: e.target.checked })}
        />
        Line numbers
      </label>

      <h2>Recently saved</h2>
      {recents.length === 0 ? (
        <p className="sb-empty">Nothing saved yet.</p>
      ) : (
        <ul className="sb-recents">
          {recents.map((r) => (
            <li key={r.path}>
              <button
                className="sb-recent"
                title={r.path}
                onClick={() => host.postMessage({ type: 'sidebar', action: 'reveal', path: r.path })}
              >
                {r.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {inHost ? null : <p className="sb-empty">Harness mode: host actions are logged to the console.</p>}
    </div>
  );
}
