import { defineMessages } from '../core.ts';

/** src/store */
export const t = defineMessages({
  ca: {
    saveFailedTitle: 'No s’han pogut desar les dades',
    saveFailedBody:
      'Aquest dispositiu no deixa guardar més dades (pot ser el mode privat o que l’espai és ple). Els canvis d’ara es perdran en tancar l’app si no tens un compte per sincronitzar-los.',
  },
  es: {
    saveFailedTitle: 'No se han podido guardar los datos',
    saveFailedBody:
      'Este dispositivo no permite guardar más datos (puede ser el modo privado o que el espacio esté lleno). Los cambios de ahora se perderán al cerrar la app si no tienes una cuenta para sincronizarlos.',
  },
  en: {
    saveFailedTitle: 'Couldn’t save your data',
    saveFailedBody:
      'This device won’t store any more data (private browsing, or storage is full). Recent changes will be lost when you close the app unless you have an account to sync them.',
  },
});
