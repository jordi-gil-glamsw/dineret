// AES-256-GCM and SHA-256 from expo-crypto (native on iOS/Android, WebCrypto on the web).
import * as Crypto from 'expo-crypto';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';

import type { CryptoProvider } from './envelope';

export const provider: CryptoProvider = {
  randomBytes: (count) => Crypto.getRandomBytes(count),

  async sha256(data) {
    return new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, new Uint8Array(data)));
  },

  async codec(raw) {
    const key = await AESEncryptionKey.import(raw);
    return {
      async seal(plaintext, aad) {
        const sealed = await aesEncryptAsync(plaintext, key, { additionalData: aad });
        return sealed.combined('bytes');
      },
      async open(sealed, aad) {
        // Defaults match aesEncryptAsync: 12-byte IV and 16-byte tag.
        return aesDecryptAsync(AESSealedData.fromCombined(sealed), key, { additionalData: aad });
      },
    };
  },
};
