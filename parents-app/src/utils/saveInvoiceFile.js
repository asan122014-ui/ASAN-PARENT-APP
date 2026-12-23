import { Capacitor, registerPlugin } from '@capacitor/core';
const invoiceFiles = registerPlugin('InvoiceFiles');

export function saveInvoiceFile(file, options = {}) {
  return saveDocumentFile(file, options, false);
}

export function saveAccountExportFile(file, options = {}) {
  if (file.blob.type.split(';')[0] !== 'application/json' || !/^ASAN_Data_[0-9]{4}-[0-9]{2}-[0-9]{2}\.json$/.test(file.fileName)) {
    throw new Error('Invalid account export file.');
  }
  return saveDocumentFile(file, options, true);
}

async function saveDocumentFile({ blob, fileName }, options, accountExport) {
  const platform = options.platform ?? Capacitor.getPlatform();
  if (platform === 'android') {
    const available = options.available ?? Capacitor.isPluginAvailable('InvoiceFiles');
    if (!available) throw new Error(`Please update the ASAN Parents app to save ${accountExport ? 'account data' : 'invoices'} on your phone.`);
    if (accountExport && blob.size > 6 * 1024 * 1024) throw new Error('This account export is too large to save in the app. Download it from the Parent website instead.');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 32768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
    const nativeSave = options.nativeSave || (accountExport ? (data => invoiceFiles.saveAccountExport(data)) : (data => invoiceFiles.save(data)));
    try {
      return await nativeSave({ data: btoa(binary), fileName, mimeType: blob.type.split(';')[0] });
    } catch (error) {
      if (accountExport && /not implemented|not found|unimplemented/i.test(error?.message || '')) {
        throw new Error('Please update the ASAN Parents app to save account data on your phone.');
      }
      throw error;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = fileName;
  document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  return { saved: true, browserDownload: true };
}
