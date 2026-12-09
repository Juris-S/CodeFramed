import * as vscode from 'vscode';
import type { Snapshot } from './shared';

const SCHEMES = new Set(['file', 'untitled', 'vscode-remote', 'vscode-vfs', 'git', 'vscode-userdata']);

export function isFrameableEditor(ed: vscode.TextEditor | undefined): ed is vscode.TextEditor {
  return !!ed && SCHEMES.has(ed.document.uri.scheme);
}

export function snapshotOf(ed: vscode.TextEditor, forced = false): Snapshot {
  const doc = ed.document;
  let text: string;
  let startLine: number;

  if (ed.selection.isEmpty) {
    text = doc.getText(new vscode.Range(0, 0, doc.lineCount, 0));
    startLine = 1;
  } else if (ed.selection.isSingleLine) {
    text = doc.getText(ed.selection);
    startLine = ed.selection.start.line + 1;
  } else {
    // Expand to whole lines, minus a trailing empty line from a zero-width end.
    const last = ed.selection.end.character === 0 ? ed.selection.end.line - 1 : ed.selection.end.line;
    const range = new vscode.Range(ed.selection.start.line, 0, last, doc.lineAt(last).text.length);
    text = doc.getText(range);
    startLine = range.start.line + 1;
  }

  return {
    type: 'snapshot',
    text,
    language: doc.languageId,
    fileName: doc.isUntitled ? 'untitled' : doc.fileName.split(/[\\/]/).pop() || 'snippet',
    startLine,
    tabSize: typeof ed.options.tabSize === 'number' ? ed.options.tabSize : 4,
    ...(forced ? { forced: true } : {}),
  };
}
