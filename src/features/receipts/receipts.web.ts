// Web receipt photos, kept in IndexedDB (shared by every tab, survives reloads) until the sync
// uploads them, and afterwards as a local copy. The web still needs an account for photos:
// the browser may evict its storage, so the account is the only durable copy.
import * as Crypto from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export const receiptsNeedAccount = true;
export const canTakePhoto = false;

const MAX_SIDE = 1600;
const QUALITY = 0.7;

// ─── IndexedDB (photo blobs by file name) ─────────────────────────────────────

const DB_NAME = 'pagaret-receipts';
const STORE = 'photos';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    dbPromise.catch(() => {
      dbPromise = null; // e.g. unavailable in this private window: try again next time
    });
  }
  return dbPromise;
}

async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = op(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// ─── In-memory cache (object URLs to display them) ────────────────────────────

const cache = new Map<string, { blob: Blob; url: string }>();
/** Picked in this tab: may belong to a form not saved yet, so cleanup leaves them until next launch. */
const pickedHere = new Set<string>();

function remember(name: string, blob: Blob): string {
  const url = URL.createObjectURL(blob);
  cache.set(name, { blob, url });
  return url;
}

function forget(name: string): void {
  const entry = cache.get(name);
  if (entry) URL.revokeObjectURL(entry.url);
  cache.delete(name);
}

async function readBlob(name: string): Promise<Blob | null> {
  const cached = cache.get(name);
  if (cached) return cached.blob;
  try {
    const blob = await run<Blob | undefined>('readonly', (s) => s.get(name) as IDBRequest<Blob | undefined>);
    if (!blob) return null;
    remember(name, blob);
    return blob;
  } catch {
    return null;
  }
}

// ─── API (same as receipts.ts) ────────────────────────────────────────────────

export type PickResult = { name: string } | { error: 'permission' } | null;

export async function pickReceipt(_source: 'camera' | 'library'): Promise<PickResult> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  if (result.canceled || !result.assets?.[0]) return null;

  const asset = result.assets[0];
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > MAX_SIDE) {
    context.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: QUALITY, format: SaveFormat.JPEG });
  const blob = await (await fetch(saved.uri)).blob();

  const name = `${Crypto.randomUUID()}.jpg`;
  remember(name, blob);
  pickedHere.add(name);
  try {
    await run('readwrite', (s) => s.put(blob, name));
  } catch {
    // No IndexedDB: the photo lives in this tab's memory until it's uploaded.
  }
  return { name };
}

/** Object URL of a photo already loaded in this tab (see findLocalReceiptUri for the rest). */
export function localReceiptUri(name: string): string | null {
  return cache.get(name)?.url ?? null;
}

/** Object URL of a photo kept in this browser, loading it from IndexedDB if needed. */
export async function findLocalReceiptUri(name: string): Promise<string | null> {
  return (await readBlob(name)) ? (cache.get(name)?.url ?? null) : null;
}

export async function readReceiptBytes(name: string): Promise<ArrayBuffer | null> {
  const blob = await readBlob(name);
  return blob ? blob.arrayBuffer() : null;
}

export function deleteLocalReceipt(name: string): void {
  pickedHere.delete(name);
  forget(name);
  run('readwrite', (s) => s.delete(name)).catch(() => {});
}

/** Deletes photos no longer referenced (e.g. picked and then cancelled, or signed out). */
export function cleanupLocalReceipts(keep: ReadonlySet<string>): void {
  const unused = (name: string) => !keep.has(name) && !pickedHere.has(name);
  for (const name of [...cache.keys()]) if (unused(name)) forget(name);
  run('readonly', (s) => s.getAllKeys())
    .then((keys) => {
      const stale = keys.map(String).filter(unused);
      if (stale.length === 0) return;
      return run('readwrite', (s) => {
        stale.forEach((name) => s.delete(name));
        return s.count();
      });
    })
    .catch(() => {});
}
