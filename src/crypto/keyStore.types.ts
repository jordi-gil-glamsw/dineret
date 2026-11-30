/** The account's data key as kept on this device. */
export type StoredKey = {
  /** public.user_keys.key_id it belongs to. */
  keyId: string;
  /** Raw AES-256 key, base64. */
  dek: string;
};
