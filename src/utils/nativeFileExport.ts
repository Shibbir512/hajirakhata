import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { saveAs } from 'file-saver';

function sanitizeFileName(filename: string): string {
  const cleaned = filename.replace(/[<>:"/\\|?*\x00-\x1F]+/g, '_').trim();
  return cleaned || `hajirakhata-${Date.now()}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      if (commaIndex === -1) {
        reject(new Error('Failed to encode file data'));
        return;
      }
      resolve(result.slice(commaIndex + 1));
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

async function writeNativeCacheFile(blob: Blob, filename: string): Promise<{ uri: string; safeName: string }> {
  const safeName = sanitizeFileName(filename);
  const base64Data = await blobToBase64(blob);

  const cacheResult = await Filesystem.writeFile({
    path: safeName,
    data: base64Data,
    directory: Directory.Cache,
    recursive: true,
  });

  // Also save a copy in app-scoped Documents folder when available on Android 11+
  try {
    await Filesystem.writeFile({
      path: `HajiraKhata/${safeName}`,
      data: base64Data,
      directory: Directory.Documents,
      recursive: true,
    });
  } catch {
    // Cache + Share remains fully functional even if Documents write is unavailable
  }

  return { uri: cacheResult.uri, safeName };
}

async function renderElementToPdfBlob(element: HTMLElement, orientation: 'p' | 'l' = 'p'): Promise<Blob> {
  const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
  });

  const pdf = new jsPDF(orientation, 'mm', 'a4');
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const imgWidth = pageWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;
  const imgData = canvas.toDataURL('image/png', 1.0);

  let heightLeft = imgHeight;
  let position = 0;

  pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
  heightLeft -= pageHeight;

  while (heightLeft > 0) {
    position = heightLeft - imgHeight;
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;
  }

  return pdf.output('blob');
}

export async function exportBlobFile(
  blob: Blob,
  filename: string,
  options?: { title?: string; text?: string; dialogTitle?: string }
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    saveAs(blob, filename);
    return;
  }

  const { uri, safeName } = await writeNativeCacheFile(blob, filename);
  try {
    await Share.share({
      title: options?.title || safeName,
      text: options?.text,
      files: [uri],
      dialogTitle: options?.dialogTitle || 'ফাইল সংরক্ষণ, প্রিন্ট বা শেয়ার করুন',
    });
  } catch (err) {
    // Ignore user cancellation of native share sheet
    if (err instanceof Error && /cancel/i.test(err.message)) {
      return;
    }
    throw err;
  }
}

export async function shareBlobFile(
  blob: Blob,
  filename: string,
  options?: { title?: string; text?: string; fallbackUrl?: string; onFallbackMessage?: () => void }
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const { uri, safeName } = await writeNativeCacheFile(blob, filename);
    try {
      await Share.share({
        title: options?.title || safeName,
        text: options?.text,
        files: [uri],
        dialogTitle: options?.title || 'শেয়ার করুন',
      });
    } catch (err) {
      if (err instanceof Error && /cancel/i.test(err.message)) {
        return;
      }
      throw err;
    }
    return;
  }

  const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      files: [file],
      title: options?.title,
      text: options?.text,
    });
    return;
  }

  if (options?.fallbackUrl) {
    window.open(options.fallbackUrl, '_blank');
    options?.onFallbackMessage?.();
    return;
  }

  saveAs(blob, filename);
  options?.onFallbackMessage?.();
}

export async function printOrExportElement(
  elementId: string,
  filename: string,
  orientation: 'p' | 'l' = 'p'
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    window.print();
    return;
  }

  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error(`Printable element #${elementId} not found`);
  }

  const blob = await renderElementToPdfBlob(element, orientation);
  await exportBlobFile(blob, filename, {
    title: filename,
    dialogTitle: 'PDF প্রিন্ট বা শেয়ার করুন',
  });
}

export async function exportHtmlStringAsPdf(
  htmlContent: string,
  filename: string,
  orientation: 'p' | 'l' = 'p'
): Promise<void> {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-10000px';
  container.style.top = '0';
  container.style.width = orientation === 'l' ? '1123px' : '794px';
  container.style.background = '#ffffff';
  container.style.color = '#000000';
  container.style.zIndex = '-1';
  container.innerHTML = htmlContent;
  document.body.appendChild(container);

  try {
    const blob = await renderElementToPdfBlob(container, orientation);
    await exportBlobFile(blob, filename, {
      title: filename,
      dialogTitle: 'PDF প্রিন্ট বা শেয়ার করুন',
    });
  } finally {
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }
}
