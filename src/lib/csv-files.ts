import * as FS from '@dr.pogodin/react-native-fs';
import { errorCodes, isErrorWithCode, keepLocalCopy, pick, types } from '@react-native-documents/picker';
import Share from 'react-native-share';

// CSV files: exports go to the share sheet (Save to Files, Drive, Gmail…),
// imports come from the system document picker.

export interface PickedCsv {
  name: string;
  /** Bytes, when the picker knows them */
  size?: number;
  mimeType?: string;
  read: () => Promise<string>;
}

// Android file managers give CSV files any of these types
const CSV_TYPES = [...types.csv, 'application/csv', 'application/vnd.ms-excel', types.plainText];

const toPath = (uri: string) => decodeURIComponent(uri.replace(/^file:\/\//, ''));

/** Writes the CSV to the app's cache and opens the share sheet. Resolves once the sheet is shown or closed. */
export async function saveCsv(name: string, csv: string, title: string): Promise<void> {
  const path = `${FS.CachesDirectoryPath}/${name}`;
  await FS.writeFile(path, csv, 'utf8');
  // Closing the sheet without choosing an app isn't an error
  await Share.open({ url: `file://${path}`, type: 'text/csv', filename: name, title, failOnCancel: false });
}

/** Opens the document picker; null if it was closed without choosing */
export async function pickCsv(): Promise<PickedCsv | null> {
  let file;
  try {
    [file] = await pick({ type: CSV_TYPES, mode: 'import' });
  } catch (error) {
    if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) return null;
    throw error;
  }
  const name = file.name ?? 'file.csv';
  return {
    name,
    size: file.size ?? undefined,
    mimeType: file.type ?? undefined,
    // A content:// file (Android) can only be read as a local copy
    read: async () => {
      const [copy] = await keepLocalCopy({ files: [{ uri: file.uri, fileName: name }], destination: 'cachesDirectory' });
      if (copy.status !== 'success') throw new Error(copy.copyError || "Couldn't read the file.");
      return FS.readFile(toPath(copy.localUri), 'utf8');
    },
  };
}
