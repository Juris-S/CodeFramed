export interface Snapshot {
  type: 'snapshot';
  text: string;
  language: string;
  fileName: string;
  startLine: number;
  tabSize: number;
  forced?: boolean;
}

/** Normalize line endings, expand tabs, trim trailing blank lines, and remove common indentation. */
export function dedentCode(text: string, tabSize = 4): string {
  const indent = ' '.repeat(Math.max(1, tabSize));
  const lines = text.replace(/\r\n?/g, '\n').replace(/\t/g, indent).split('\n');
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
  const widths = lines.filter((l) => l.trim() !== '').map((l) => l.match(/^ */)![0].length);
  const cut = widths.length ? Math.min(...widths) : 0;
  return lines.map((l) => l.slice(cut)).join('\n');
}

export interface BrandTemplate {
  name: string;
  settings: Partial<LookSettings>;
}

/** Look & feel persisted in the host's globalState. */
export interface LookSettings {
  theme: string;
  bgKind: 'gradient' | 'solid' | 'transparent';
  bgId: string;
  solid: string;
  title: string;
  padding: number;
  radius: number;
  shadow: boolean;
  fontSize: number;
  lineHeight: number;
  fontIndex: number;
  scale: number;
  sizeId: string; // '' = auto, otherwise a social size preset id
  handle: string;
  logo: string; // data URL
  focusMode: boolean;
  followSelection: boolean;
  animMode: 'typing' | 'lines';
  templates: BrandTemplate[];
}

/** Settings stored in VS Code's user configuration. */
export interface ConfigSettings {
  format: 'png' | 'svg' | 'gif';
  windowStyle: 'mac' | 'windows' | 'none';
  lineNumbers: boolean;
}

export interface SavedRecent {
  name: string;
  path: string;
}

export const DEFAULT_LOOK: LookSettings = {
  theme: 'github-dark',
  bgKind: 'gradient',
  bgId: 'sunset',
  solid: '#0d1117',
  title: '',
  padding: 48,
  radius: 12,
  shadow: true,
  fontSize: 14,
  lineHeight: 1.6,
  fontIndex: 0,
  scale: 2,
  sizeId: '',
  handle: '',
  logo: '',
  focusMode: false,
  followSelection: true,
  animMode: 'typing',
  templates: [],
};

export const DEFAULT_CONFIG: ConfigSettings = {
  format: 'png',
  windowStyle: 'mac',
  lineNumbers: false,
};

export interface CfState {
  type: 'cf-state';
  settings: LookSettings;
  config: ConfigSettings;
  recents?: SavedRecent[];
}

export type HostToWeb =
  | Snapshot
  | { type: 'do'; action: 'copy' | 'save' }
  | { type: 'result'; action: 'copy' | 'save'; ok: boolean; message?: string }
  | CfState;

export type WebToHost =
  | { type: 'ready' }
  | { type: 'settings'; settings: LookSettings; config: ConfigSettings }
  | { type: 'config'; config: ConfigSettings }
  | { type: 'copy'; kind: 'png' | 'gif'; base64: string }
  | { type: 'copy'; kind: 'svg'; text: string }
  | { type: 'save'; kind: 'png' | 'gif'; base64: string; name: string }
  | { type: 'save'; kind: 'svg'; text: string; name: string }
  | { type: 'sidebar'; action: 'capture' | 'copy' | 'save' | 'chooseFolder' | 'reveal'; path?: string };
