import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

export type PickedFile = { name: string; text: string };
export type FileKind = 'csv' | 'json';

/**
 * Lets the user choose a text file (Files app / storage picker) and reads it as UTF-8.
 * Any type is allowed: CSV and JSON files are often labelled as plain text or binary by other
 * apps, and the content is validated after reading anyway. Null when cancelled.
 */
export async function pickTextFile(_kind: FileKind): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const file = new File(asset.uri);
  try {
    return { name: asset.name, text: await file.text() };
  } finally {
    try {
      file.delete(); // the picker's copy in the cache
    } catch {
      // best effort
    }
  }
}
