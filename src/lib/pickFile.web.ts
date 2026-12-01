export type PickedFile = { name: string; text: string };
export type FileKind = 'csv' | 'json';

const ACCEPT: Record<FileKind, string> = {
  csv: '.csv,.txt,text/csv,text/plain',
  json: '.json,.txt,application/json,text/plain',
};

/**
 * Web: a hidden <input type="file">. Must be called straight from a click handler (browsers only
 * open the file dialog on a user gesture). Null when cancelled (in browsers that report it).
 */
export function pickTextFile(kind: FileKind): Promise<PickedFile | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = ACCEPT[kind];
    input.style.display = 'none';
    const done = () => input.remove();
    input.addEventListener('cancel', () => {
      done();
      resolve(null);
    });
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      done();
      if (!file) {
        resolve(null);
        return;
      }
      file.text().then((text) => resolve({ name: file.name, text }), reject);
    });
    document.body.appendChild(input);
    input.click();
  });
}
