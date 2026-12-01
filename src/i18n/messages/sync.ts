import { defineMessages } from '../core.ts';

/** src/sync */
export const t = defineMessages({
  ca: {
    otherAccountTitle: 'Dades d’un altre compte',
    otherAccountBody:
      'Aquest dispositiu té dades d’un altre compte. Si continues, s’esborraran d’aquest dispositiu i es carregaran les d’aquest compte. {loss}\n\nSi cancel·les, es tancarà la sessió i les dades es quedaran com estan.',
    otherAccountLoss: 'Hi ha canvis que encara no s’han desat a l’altre compte i es perdran.',
    otherAccountSafe: 'Continuen desades a l’altre compte.',
    continue: 'Continua',
    syncFailed: 'No s’ha pogut sincronitzar.',
  },
  es: {
    otherAccountTitle: 'Datos de otra cuenta',
    otherAccountBody:
      'Este dispositivo tiene datos de otra cuenta. Si continúas, se borrarán de este dispositivo y se cargarán los de esta cuenta. {loss}\n\nSi cancelas, se cerrará la sesión y los datos se quedarán como están.',
    otherAccountLoss: 'Hay cambios que aún no se han guardado en la otra cuenta y se perderán.',
    otherAccountSafe: 'Siguen guardados en la otra cuenta.',
    continue: 'Continuar',
    syncFailed: 'No se ha podido sincronizar.',
  },
  en: {
    otherAccountTitle: 'Data from another account',
    otherAccountBody:
      'This device has data from another account. If you continue, it will be removed from this device and this account’s data will be loaded. {loss}\n\nIf you cancel, you’ll be signed out and the data will stay as it is.',
    otherAccountLoss: 'Some changes haven’t been saved to the other account yet and will be lost.',
    otherAccountSafe: 'It stays saved in the other account.',
    continue: 'Continue',
    syncFailed: 'Couldn’t sync.',
  },
});
