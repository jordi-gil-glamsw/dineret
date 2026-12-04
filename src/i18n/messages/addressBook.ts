import { defineMessages } from '../core.ts';

/** Picking a person from the phone's address book (features/contacts). */
export const t = defineMessages({
  ca: {
    fromContacts: 'Des de l’agenda',
    fromContactsHint: 'Obre l’agenda del telèfon per triar-hi una persona',
    permissionTitle: 'Sense accés a l’agenda',
    permissionBody: 'Per triar una persona de l’agenda, permet que Dineret hi accedeixi des dels ajustos del telèfon.',
    failedTitle: 'No s’ha pogut obrir l’agenda',
    failedBody: 'Torna-ho a provar o escriu el nom a mà.',
  },
  es: {
    fromContacts: 'Desde la agenda',
    fromContactsHint: 'Abre la agenda del teléfono para elegir una persona',
    permissionTitle: 'Sin acceso a la agenda',
    permissionBody: 'Para elegir una persona de la agenda, permite que Dineret acceda a ella desde los ajustes del teléfono.',
    failedTitle: 'No se ha podido abrir la agenda',
    failedBody: 'Vuelve a intentarlo o escribe el nombre a mano.',
  },
  en: {
    fromContacts: 'From contacts',
    fromContactsHint: 'Opens your phone’s contacts to choose a person',
    permissionTitle: 'No access to contacts',
    permissionBody: 'To choose a person from your contacts, allow Dineret to access them in your phone’s settings.',
    failedTitle: 'Couldn’t open your contacts',
    failedBody: 'Try again or type the name yourself.',
  },
});
