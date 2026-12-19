import JSZip from 'jszip';
import { PROJECT_FILES, PROJECT_NAME, type JavaSourceDef } from '../data/projectFiles';

export async function downloadProjectZip(): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder(PROJECT_NAME);
  if (!root) {
    throw new Error('Failed to initialize ZIP archive folder.');
  }

  for (const file of PROJECT_FILES) {
    root.file(file.path, file.content, {
      unixPermissions: file.executable ? '755' : '644',
    });
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    platform: 'UNIX',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${PROJECT_NAME}.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSingleFile(file: JavaSourceDef): void {
  const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
  const fileName = file.path.split('/').pop() ?? 'file.txt';
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
