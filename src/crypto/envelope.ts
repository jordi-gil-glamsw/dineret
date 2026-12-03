/**
 * End-to-end encryption: formats and key handling (pure; the AES-GCM and SHA-256 primitives
 * come from a CryptoProvider, expo-crypto in the app and WebCrypto in the tests).
 *
 * Keys:
 *   - DEK (data key): random AES-256 key per account. Encrypts every synced row.
 *   - Recovery code: 120 random bits shown to the user once (Crockford base32, 6 groups of 4).
 *   - KEK = SHA-256(domain ‖ user id ‖ code). The code is random and long, so a slow KDF
 *     (Argon2/PBKDF2) adds nothing: 2^120 guesses is out of reach either way.
 *   - The server keeps only AES-GCM(KEK, DEK) in public.user_keys.
 *
 * Every ciphertext is "v1." + base64(iv ‖ ciphertext ‖ tag), authenticated with an AAD that
 * binds it to its place (account, key or row), so blobs can't be swapped around.
 */
import { t } from '../i18n/messages/crypto.ts';

import { base32Decode, base32Encode, base64ToBytes, bytesToBase64, concatBytes, utf8Decode, utf8Encode } from './encoding.ts';

/** AES-GCM bound to one key. Sealed bytes = iv (12) ‖ ciphertext ‖ tag (16). */
export type Codec = {
  seal(plaintext: Uint8Array, aad: Uint8Array): Promise<Uint8Array>;
  open(sealed: Uint8Array, aad: Uint8Array): Promise<Uint8Array>;
};

export type CryptoProvider = {
  randomBytes(count: number): Uint8Array;
  sha256(data: Uint8Array): Promise<Uint8Array>;
  /** AES-256-GCM with this raw 32-byte key. */
  codec(key: Uint8Array): Promise<Codec>;
};

export const DEK_BYTES = 32;
const CODE_BYTES = 15; // 120 bits → 24 base32 characters
const CODE_CHARS = 24;
const FORMAT = 'v1';

/** Data written by a newer app version (unknown format): this one must not touch it. */
export class UnsupportedFormatError extends Error {
  constructor(version: string) {
    super(t('unsupportedFormat', { version: version || t('unsupportedNone') }));
    this.name = 'UnsupportedFormatError';
  }
}

/** Wrong key or tampered data. */
export class DecryptError extends Error {
  constructor(what: string) {
    super(t('decryptFailed', { what }));
    this.name = 'DecryptError';
  }
}

export function encodeSealed(sealed: Uint8Array): string {
  return `${FORMAT}.${bytesToBase64(sealed)}`;
}

export function decodeSealed(text: string): Uint8Array {
  const dot = text.indexOf('.');
  const version = dot > 0 ? text.slice(0, dot) : '';
  if (version !== FORMAT) throw new UnsupportedFormatError(version);
  return base64ToBytes(text.slice(dot + 1));
}

async function open(codec: Codec, text: string, aad: Uint8Array, what: string): Promise<Uint8Array> {
  const sealed = decodeSealed(text); // UnsupportedFormatError passes through
  try {
    return await codec.open(sealed, aad);
  } catch {
    throw new DecryptError(what);
  }
}

// ─── Recovery code ────────────────────────────────────────────────────────────

const group = (s: string) => s.match(/.{1,4}/g)!.join('-');

export function newRecoveryCode(p: CryptoProvider): string {
  return group(base32Encode(p.randomBytes(CODE_BYTES)));
}

/**
 * The code's bytes, or null if it can't be one. Forgiving with what people type:
 * lower case, spaces or dashes anywhere, O for 0 and I/L for 1.
 */
export function parseRecoveryCode(input: string): Uint8Array | null {
  const clean = input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (clean.length !== CODE_CHARS) return null;
  return base32Decode(clean);
}

/** Canonical spelling (XXXX-XXXX-…), or null if it isn't a valid code. */
export function formatRecoveryCode(input: string): string | null {
  const bytes = parseRecoveryCode(input);
  return bytes ? group(base32Encode(bytes)) : null;
}

// The 'ovia/' prefix (the app's former name) is part of the encryption format, not branding: changing it
// makes every key and row already synced unreadable. Keep it in this and the other *Aad strings.
async function kekCodec(p: CryptoProvider, code: Uint8Array, userId: string): Promise<Codec> {
  const kek = await p.sha256(concatBytes(utf8Encode(`ovia/kek/v1/${userId}/`), code));
  return p.codec(kek);
}

const dekAad = (userId: string, keyId: string) => utf8Encode(`ovia/dek/v1/${userId}/${keyId}`);

/** The DEK encrypted with the recovery code, as stored in public.user_keys.wrapped_dek. */
export async function wrapDek(p: CryptoProvider, dek: Uint8Array, code: string, userId: string, keyId: string): Promise<string> {
  const bytes = parseRecoveryCode(code);
  if (!bytes) throw new Error('Invalid recovery code');
  const codec = await kekCodec(p, bytes, userId);
  return encodeSealed(await codec.seal(dek, dekAad(userId, keyId)));
}

/** The DEK, or null when the code is malformed or isn't the right one. */
export async function unwrapDek(
  p: CryptoProvider,
  wrapped: string,
  code: string,
  userId: string,
  keyId: string,
): Promise<Uint8Array | null> {
  const bytes = parseRecoveryCode(code);
  if (!bytes) return null;
  const codec = await kekCodec(p, bytes, userId);
  try {
    return await open(codec, wrapped, dekAad(userId, keyId), 'clau');
  } catch (e) {
    if (e instanceof DecryptError) return null;
    throw e;
  }
}

// ─── JSON payloads ────────────────────────────────────────────────────────────

export async function sealJson(codec: Codec, value: unknown, aad: Uint8Array): Promise<string> {
  return encodeSealed(await codec.seal(utf8Encode(JSON.stringify(value)), aad));
}

export async function openJson<T>(codec: Codec, text: string, aad: Uint8Array, what: string): Promise<T> {
  return JSON.parse(utf8Decode(await open(codec, text, aad, what))) as T;
}
