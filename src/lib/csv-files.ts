import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

// CSV files on iOS and Android: exports go to the share sheet (Save to Files,
// Mail, Drive…), imports come from the system document picker.
// The web version is csv-files.web.ts.

export interface PickedCsv {
  name: string;
  /** Bytes, when the picker knows them */
  size?: number;
  mimeType?: string;
  read: () => Promise<string>;
}

// Android file managers give CSV files any of these types
const CSV_TYPES = ['text/csv', 'text/comma-separated-values', 'application/csv', 'application/vnd.ms-excel', 'text/plain'];

/** Writes the CSV to the app's cache and opens the share sheet. Resolves once the sheet is shown or closed. */
export async function saveCsv(name: string, csv: string, title: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error("This device can't share files.");
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(csv);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: title });
}

/** Opens the document picker; null if it was closed without choosing */
export async function pickCsv(): Promise<PickedCsv | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: CSV_TYPES, copyToCacheDirectory: true, multiple: false });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  return {
    name: asset.name,
    size: asset.size,
    mimeType: asset.mimeType,
    read: () => new File(asset.uri).text(),
  };
}
