import { execFile, spawn } from 'child_process';
import { randomBytes } from 'crypto';
import { createReadStream } from 'fs';
import { unlink, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';

const run = (cmd: string, args: string[]) =>
  new Promise<void>((resolve, reject) => {
    execFile(cmd, args, (err) => (err ? reject(new Error(`${cmd}: ${err.message}`)) : resolve()));
  });

const runWithStdin = (cmd: string, args: string[], file: string) =>
  new Promise<void>((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['pipe', 'ignore', 'ignore'] });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited with ${code}`))));
    createReadStream(file).pipe(p.stdin).on('error', reject);
  });

export async function copyPng(bytes: Buffer): Promise<void> {
  const file = join(tmpdir(), `codeframed-${Date.now()}-${randomBytes(4).toString('hex')}.png`);
  await writeFile(file, bytes);
  try {
    if (process.platform === 'win32') {
      const escaped = file.replace(/'/g, "''");
      await run('powershell.exe', [
        '-NoProfile', '-NonInteractive', '-STA', '-Command',
        `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $img = [System.Drawing.Image]::FromFile('${escaped}'); try { [System.Windows.Forms.Clipboard]::SetImage($img) } finally { $img.Dispose() }`,
      ]);
    } else if (process.platform === 'darwin') {
      const escaped = file.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      await run('osascript', ['-e', `set the clipboard to (read (POSIX file "${escaped}") as \u00ABclass PNGf\u00BB)`]);
    } else {
      try {
        await runWithStdin('wl-copy', ['-t', 'image/png'], file);
      } catch {
        await run('xclip', ['-selection', 'clipboard', '-t', 'image/png', '-i', file]);
      }
    }
  } finally {
    await unlink(file).catch(() => {});
  }
}
