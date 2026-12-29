import * as DocumentPicker from 'expo-document-picker';

import type { PickedCsv } from './csv-files';

// CSV files in a browser: exports download, imports use the file chooser

export type { PickedCsv };

export async function saveCsv(name: string, csv: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function pickCsv(): Promise<PickedCsv | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: '.csv,text/csv', multiple: false, base64: false });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  const file = asset.file;
  return {
    name: asset.name,
    size: asset.size ?? file?.size,
    mimeType: asset.mimeType ?? file?.type,
    read: () => (file ? file.text() : fetch(asset.uri).then((response) => response.text())),
  };
}
