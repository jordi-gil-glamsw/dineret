import { defineMessages } from '../core.ts';

/** User-visible errors from src/crypto. */
export const t = defineMessages({
  ca: {
    unsupportedFormat: 'Format de xifratge desconegut ({version}). Actualitza l’app.',
    unsupportedNone: 'cap',
    decryptFailed: 'No s’han pogut desxifrar les dades ({what}).',
    accountsDisabled: 'Els comptes no estan configurats en aquesta versió.',
    noAccountKey: 'Aquest compte no té cap clau de xifratge.',
    deviceLocked: 'Aquest dispositiu no té la clau desbloquejada.',
    keyChanged: 'La clau del compte ha canviat. Torna-ho a provar.',
    noDeviceKey: 'Aquest dispositiu no té la clau per llegir les dades del compte.',
  },
  es: {
    unsupportedFormat: 'Formato de cifrado desconocido ({version}). Actualiza la app.',
    unsupportedNone: 'ninguno',
    decryptFailed: 'No se han podido descifrar los datos ({what}).',
    accountsDisabled: 'Las cuentas no están configuradas en esta versión.',
    noAccountKey: 'Esta cuenta no tiene ninguna clave de cifrado.',
    deviceLocked: 'Este dispositivo no tiene la clave desbloqueada.',
    keyChanged: 'La clave de la cuenta ha cambiado. Vuelve a intentarlo.',
    noDeviceKey: 'Este dispositivo no tiene la clave para leer los datos de la cuenta.',
  },
  en: {
    unsupportedFormat: 'Unknown encryption format ({version}). Update the app.',
    unsupportedNone: 'none',
    decryptFailed: 'Couldn’t decrypt the data ({what}).',
    accountsDisabled: 'Accounts aren’t set up in this version.',
    noAccountKey: 'This account has no encryption key.',
    deviceLocked: 'This device doesn’t have the key unlocked.',
    keyChanged: 'The account key has changed. Try again.',
    noDeviceKey: 'This device doesn’t have the key to read the account’s data.',
  },
});
