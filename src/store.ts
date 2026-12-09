import * as vscode from 'vscode';
import { DEFAULT_CONFIG, DEFAULT_LOOK, type ConfigSettings, type LookSettings, type SavedRecent } from './shared';

const LOOK_KEY = 'cf.look';
const RECENTS_KEY = 'cf.recents';

export function readLook(ctx: vscode.ExtensionContext): LookSettings {
  const stored = ctx.globalState.get<Partial<LookSettings>>(LOOK_KEY);
  return { ...DEFAULT_LOOK, ...(stored ?? {}) };
}

export async function saveLook(ctx: vscode.ExtensionContext, look: LookSettings): Promise<void> {
  await ctx.globalState.update(LOOK_KEY, look);
}

export function readRecents(ctx: vscode.ExtensionContext): SavedRecent[] {
  return ctx.globalState.get<SavedRecent[]>(RECENTS_KEY) ?? [];
}

export async function pushRecent(ctx: vscode.ExtensionContext, item: SavedRecent): Promise<void> {
  const items = [item, ...readRecents(ctx).filter((r) => r.path !== item.path)].slice(0, 12);
  await ctx.globalState.update(RECENTS_KEY, items);
}

export function readConfig(): ConfigSettings {
  const cfg = vscode.workspace.getConfiguration('codeframed');
  return {
    format: cfg.get<ConfigSettings['format']>('format', 'png'),
    windowStyle: cfg.get<ConfigSettings['windowStyle']>('windowStyle', 'mac'),
    lineNumbers: cfg.get<boolean>('lineNumbers', false),
  };
}

export async function saveConfig(c: ConfigSettings): Promise<void> {
  const cfg = vscode.workspace.getConfiguration('codeframed');
  await cfg.update('format', c.format, vscode.ConfigurationTarget.Global);
  await cfg.update('windowStyle', c.windowStyle, vscode.ConfigurationTarget.Global);
  await cfg.update('lineNumbers', c.lineNumbers, vscode.ConfigurationTarget.Global);
}
