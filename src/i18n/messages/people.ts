import { defineMessages } from '../core.ts';

/** People tab (list of contacts). */
export const t = defineMessages({
  ca: {
    title: 'Persones',
    addA11y: 'Nou moviment amb una persona nova',
    search: 'Cerca per nom',
    filterAll: 'Tots',
    filterOwed: 'Em deuen',
    filterOwe: 'Dec',
    filterSettled: 'Al dia',
    emptyTitle: 'Encara no hi ha ningú',
    emptyMessage: 'Les persones es creen quan apuntes el primer moviment amb elles.',
    noResultsTitle: 'Cap resultat',
    noResultsMessage: 'Prova amb un altre nom o filtre.',
  },
  es: {
    title: 'Personas',
    addA11y: 'Nuevo movimiento con una persona nueva',
    search: 'Busca por nombre',
    filterAll: 'Todos',
    filterOwed: 'Me deben',
    filterOwe: 'Debo',
    filterSettled: 'Al día',
    emptyTitle: 'Todavía no hay nadie',
    emptyMessage: 'Las personas se crean cuando apuntas el primer movimiento con ellas.',
    noResultsTitle: 'Ningún resultado',
    noResultsMessage: 'Prueba con otro nombre o filtro.',
  },
  en: {
    title: 'People',
    addA11y: 'New entry with a new person',
    search: 'Search by name',
    filterAll: 'All',
    filterOwed: 'Owed to me',
    filterOwe: 'I owe',
    filterSettled: 'Settled',
    emptyTitle: 'Nobody here yet',
    emptyMessage: 'People are added when you record your first entry with them.',
    noResultsTitle: 'No results',
    noResultsMessage: 'Try another name or filter.',
  },
});
