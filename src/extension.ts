import * as vscode from 'vscode';
import { FramedPanel, cfState, handleSettings, webviewHtml } from './panel';
import { saveConfig } from './store';
import { isFrameableEditor, snapshotOf } from './selection';
import { dedentCode, type WebToHost } from './shared';

class SidebarProvider implements vscode.WebviewViewProvider {
  private view: vscode.WebviewView | undefined;

  constructor(private readonly ctx: vscode.ExtensionContext) {}

  sync(): void {
    this.view?.webview.postMessage(cfState(this.ctx, true));
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.onDidDispose(() => {
      if (this.view === view) this.view = undefined;
    }, this, this.ctx.subscriptions);
    view.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(this.ctx.extensionUri, 'dist')] };
    view.webview.html = webviewHtml(this.ctx, view.webview, 'sidebar.html');
    view.webview.onDidReceiveMessage((raw) => void this.onMessage(view, raw as WebToHost), this, this.ctx.subscriptions);
  }

  private async onMessage(view: vscode.WebviewView, m: WebToHost): Promise<void> {
    try {
      if (m.type === 'ready') {
        view.webview.postMessage(cfState(this.ctx, true));
        return;
      }
      if (m.type === 'settings') {
        await handleSettings(this.ctx, m.settings, m.config);
        FramedPanel.current?.panel.webview.postMessage(cfState(this.ctx, false));
        view.webview.postMessage(cfState(this.ctx, true));
        return;
      }
      if (m.type === 'config') {
        await saveConfig(m.config);
        FramedPanel.current?.panel.webview.postMessage(cfState(this.ctx, false));
        view.webview.postMessage(cfState(this.ctx, true));
        return;
      }
      if (m.type === 'sidebar') {
        switch (m.action) {
          case 'capture':
            await vscode.commands.executeCommand('codeframed.capture');
            break;
          case 'copy':
            await vscode.commands.executeCommand('codeframed.copy');
            break;
          case 'save':
            await vscode.commands.executeCommand('codeframed.save');
            break;
          case 'chooseFolder':
            await vscode.commands.executeCommand('codeframed.chooseSaveFolder');
            break;
          case 'reveal':
            if (m.path) {
              try {
                await vscode.commands.executeCommand('revealInExplorer', vscode.Uri.file(m.path));
              } catch {
                await vscode.window.showTextDocument(vscode.Uri.file(m.path), { preview: true });
              }
            }
            break;
        }
      }
    } catch (e) {
      vscode.window.showErrorMessage(`Code Framed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}

export function activate(ctx: vscode.ExtensionContext): void {
  const sidebar = new SidebarProvider(ctx);
  FramedPanel.onStateChange = () => sidebar.sync();

  let lastEditor: vscode.TextEditor | undefined = isFrameableEditor(vscode.window.activeTextEditor)
    ? vscode.window.activeTextEditor
    : undefined;

  const currentEditor = (): vscode.TextEditor | undefined => {
    if (isFrameableEditor(vscode.window.activeTextEditor)) {
      lastEditor = vscode.window.activeTextEditor;
      return lastEditor;
    }
    if (lastEditor && !lastEditor.document.isClosed && isFrameableEditor(lastEditor)) {
      return lastEditor;
    }
    return undefined;
  };

  const capture = () => {
    const ed = currentEditor();
    if (!ed) {
      vscode.window.showInformationMessage('Open a file and select some code to frame.');
      return;
    }
    FramedPanel.show(ctx, snapshotOf(ed, true));
  };

  const open = () => {
    const ed = currentEditor();
    FramedPanel.show(ctx, ed && !ed.selection.isEmpty ? snapshotOf(ed, true) : null);
  };

  const copyMarkdown = async () => {
    const ed = currentEditor();
    if (!ed) {
      vscode.window.showInformationMessage('Open a file and select some code first.');
      return;
    }
    const doc = ed.document;
    let text: string;
    let start: number;
    let end: number;
    if (ed.selection.isEmpty) {
      text = doc.getText(new vscode.Range(0, 0, doc.lineCount, 0));
      start = 1;
      end = doc.lineCount;
    } else {
      const last = ed.selection.end.character === 0 ? ed.selection.end.line - 1 : ed.selection.end.line;
      const range = new vscode.Range(ed.selection.start.line, 0, last, doc.lineAt(last).text.length);
      text = doc.getText(range);
      start = range.start.line + 1;
      end = last + 1;
    }
    const fileName = doc.isUntitled ? 'untitled' : doc.fileName.split(/[\\/]/).pop() || 'snippet';
    const tabSize = typeof ed.options.tabSize === 'number' ? ed.options.tabSize : 4;
    const snippet = `\`\`\`${doc.languageId} ${fileName}:${start}-${end}\n${dedentCode(text, tabSize)}\n\`\`\``;
    await vscode.env.clipboard.writeText(snippet);
    vscode.window.showInformationMessage(`Markdown snippet copied (${fileName}:${start}-${end}).`);
  };

  ctx.subscriptions.push(
    vscode.commands.registerCommand('codeframed.capture', capture),
    vscode.commands.registerCommand('codeframed.open', open),
    vscode.commands.registerCommand('codeframed.copy', () => FramedPanel.current?.request('copy')),
    vscode.commands.registerCommand('codeframed.save', () => FramedPanel.current?.request('save')),
    vscode.commands.registerCommand('codeframed.copyMarkdown', copyMarkdown),
    vscode.commands.registerCommand('codeframed.chooseSaveFolder', async () => {
      const pick = await vscode.window.showOpenDialog({
        canSelectFiles: false,
        canSelectFolders: true,
        canSelectMany: false,
        openLabel: 'Save images here',
      });
      if (pick?.[0]) {
        await vscode.workspace.getConfiguration('codeframed').update('saveFolder', pick[0].fsPath, vscode.ConfigurationTarget.Global);
      }
    }),
    vscode.window.registerWebviewViewProvider('codeframed.sidebar', sidebar),
  );

  // Status bar camera
  const bar = vscode.window.createStatusBarItem('codeframed.camera', vscode.StatusBarAlignment.Right, 99);
  bar.name = 'Code Framed';
  bar.text = '$(device-camera)';
  bar.tooltip = 'Code Framed: capture the selection';
  bar.command = 'codeframed.capture';
  const syncBar = () => {
    if (isFrameableEditor(vscode.window.activeTextEditor)) {
      lastEditor = vscode.window.activeTextEditor;
    }
    const show =
      vscode.workspace.getConfiguration('codeframed').get('showStatusBarButton', true) &&
      isFrameableEditor(vscode.window.activeTextEditor);
    show ? bar.show() : bar.hide();
  };
  syncBar();
  ctx.subscriptions.push(
    bar,
    vscode.window.onDidChangeActiveTextEditor(syncBar),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('codeframed.showStatusBarButton')) syncBar();
      if (e.affectsConfiguration('codeframed.format') || e.affectsConfiguration('codeframed.windowStyle') || e.affectsConfiguration('codeframed.lineNumbers')) {
        FramedPanel.current?.panel.webview.postMessage(cfState(ctx, false));
        sidebar.sync();
      }
    }),
  );

  // Follow selection with a short debounce
  let t: ReturnType<typeof setTimeout> | undefined;
  ctx.subscriptions.push(
    vscode.window.onDidChangeTextEditorSelection((e) => {
      if (!FramedPanel.current || e.selections.every((s) => s.isEmpty) || !isFrameableEditor(e.textEditor)) return;
      clearTimeout(t);
      t = setTimeout(() => FramedPanel.current?.update(snapshotOf(e.textEditor)), 200);
    }),
  );
}

export function deactivate(): void {}
