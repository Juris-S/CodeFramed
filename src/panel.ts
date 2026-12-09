import * as vscode from 'vscode';
import { readFileSync } from 'fs';
import { dirname } from 'path';
import { copyPng } from './clipboard';
import { pushRecent, readConfig, readLook, readRecents, saveConfig, saveLook } from './store';
import type { CfState, ConfigSettings, LookSettings, Snapshot, WebToHost } from './shared';

export function webviewHtml(ctx: vscode.ExtensionContext, webview: vscode.Webview, entry: 'index.html' | 'sidebar.html'): string {
  let html: string;
  try {
    html = readFileSync(vscode.Uri.joinPath(ctx.extensionUri, 'dist', 'webview', entry).fsPath, 'utf8');
  } catch {
    return `<html><body><h3>Code Framed webview build is missing. Run "npm run build" in the extension folder.</h3></body></html>`;
  }
  const script = entry === 'index.html' ? 'main.js' : 'sidebar.js';
  const dir = vscode.Uri.joinPath(ctx.extensionUri, 'dist', 'webview');
  const base = webview.asWebviewUri(vscode.Uri.joinPath(dir, script)).toString().replace(/[^/]*$/, '');
  const csp = webview.cspSource;
  const inject =
    `<base href="${base}">` +
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${csp} data: blob:; script-src ${csp} 'wasm-unsafe-eval'; style-src ${csp} 'unsafe-inline'; font-src ${csp} data:;">`;
  return html.replace(/<head[^>]*>/i, (m) => m + inject);
}

export async function handleSettings(
  ctx: vscode.ExtensionContext,
  look: LookSettings,
  config: ConfigSettings,
): Promise<void> {
  await saveLook(ctx, look);
  await saveConfig(config);
}

export function cfState(ctx: vscode.ExtensionContext, withRecents: boolean): CfState {
  return {
    type: 'cf-state',
    settings: readLook(ctx),
    config: readConfig(),
    ...(withRecents ? { recents: readRecents(ctx) } : {}),
  };
}

export async function handleSave(
  ctx: vscode.ExtensionContext,
  m: Extract<WebToHost, { type: 'save' }>,
  reply: (ok: boolean, message?: string) => void,
  onStateChange?: () => void,
): Promise<void> {
  const ext = m.kind === 'svg' ? 'svg' : m.kind === 'gif' ? 'gif' : 'png';
  const cfg = vscode.workspace.getConfiguration('codeframed');
  const folder = cfg.get<string>('saveFolder', '');
  const allFilters: Record<string, string[]> = {
    png: ['PNG image', 'png'],
    svg: ['SVG image', 'svg'],
    gif: ['GIF image', 'gif'],
  };
  const order = [ext, ...(['png', 'svg', 'gif'] as const).filter((k) => k !== ext)];
  const filters: Record<string, string[]> = {};
  for (const k of order) {
    const [label, extension] = allFilters[k];
    filters[label] = [extension];
  }
  const target = await vscode.window.showSaveDialog({
    defaultUri: folder ? vscode.Uri.joinPath(vscode.Uri.file(folder), m.name) : vscode.Uri.file(m.name),
    filters,
    title: `Save ${ext.toUpperCase()}`,
  });
  if (!target) return;
  const bytes =
    m.kind === 'svg'
      ? Buffer.from(m.text, 'utf8')
      : Buffer.from(m.base64, 'base64');
  await vscode.workspace.fs.writeFile(target, bytes);
  await cfg.update('saveFolder', dirname(target.fsPath), vscode.ConfigurationTarget.Global);
  await pushRecent(ctx, { name: m.name, path: target.fsPath });
  onStateChange?.();
  reply(true, `Saved ${target.fsPath}`);
}

export async function handleCopy(
  m: Extract<WebToHost, { type: 'copy' }>,
  reply: (ok: boolean, message?: string) => void,
): Promise<void> {
  if (m.kind === 'svg') {
    await vscode.env.clipboard.writeText(m.text);
    reply(true, 'SVG markup copied to clipboard');
    return;
  }
  await copyPng(Buffer.from(m.base64, 'base64'));
  reply(true, 'Copied to clipboard');
}

export class FramedPanel {
  static current: FramedPanel | undefined;
  static onStateChange: (() => void) | undefined;

  readonly panel: vscode.WebviewPanel;
  private pending: Snapshot | null = null;

  static show(ctx: vscode.ExtensionContext, snap: Snapshot | null): FramedPanel {
    if (FramedPanel.current) {
      FramedPanel.current.update(snap);
      FramedPanel.current.panel.reveal();
      return FramedPanel.current;
    }
    const panel = vscode.window.createWebviewPanel(
      'codeframed.panel',
      'Code Framed',
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: false },
      { enableScripts: true, retainContextWhenHidden: false, localResourceRoots: [vscode.Uri.joinPath(ctx.extensionUri, 'dist')] },
    );
    panel.iconPath = vscode.Uri.joinPath(ctx.extensionUri, 'media', 'icon.svg');
    return new FramedPanel(ctx, panel, snap);
  }

  private constructor(ctx: vscode.ExtensionContext, panel: vscode.WebviewPanel, snap: Snapshot | null) {
    this.panel = panel;
    this.pending = snap;
    FramedPanel.current = this;

    panel.onDidDispose(() => { FramedPanel.current = undefined; }, this, ctx.subscriptions);
    panel.webview.onDidReceiveMessage((m) => void this.onMessage(ctx, m as WebToHost), this, ctx.subscriptions);
    panel.webview.html = webviewHtml(ctx, panel.webview, 'index.html');
  }

  update(snap: Snapshot | null): void {
    this.pending = snap;
    if (snap && this.panel.visible) this.panel.webview.postMessage(snap);
  }

  request(action: 'copy' | 'save'): void {
    this.panel.webview.postMessage({ type: 'do', action });
  }

  private async onMessage(ctx: vscode.ExtensionContext, m: WebToHost): Promise<void> {
    const reply = (ok: boolean, message?: string) =>
      this.panel.webview.postMessage({ type: 'result', action: m.type === 'copy' ? 'copy' : 'save', ok, message });
    try {
      if (m.type === 'ready') {
        this.panel.webview.postMessage(cfState(ctx, false));
        if (this.pending) this.panel.webview.postMessage(this.pending);
        return;
      }
      if (m.type === 'settings') {
        await handleSettings(ctx, m.settings, m.config);
        FramedPanel.onStateChange?.();
        return;
      }
      if (m.type === 'copy') return void (await handleCopy(m, reply));
      if (m.type === 'save') return void (await handleSave(ctx, m, reply, FramedPanel.onStateChange));
    } catch (e) {
      reply(false, e instanceof Error ? e.message : String(e));
    }
  }
}
