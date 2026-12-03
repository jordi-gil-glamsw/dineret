import { defineMessages } from '../core.ts';

/** Groups tab (list of groups). */
export const t = defineMessages({
  ca: {
    title: 'Grups',
    newGroup: 'Nou grup',
    people: { one: '{count} persona', other: '{count} persones' },
    expenses: { one: '{count} despesa', other: '{count} despeses' },
    rowA11y: '{name}, {people}',
    owedToYou: 'et deuen',
    youOwe: 'deus',
    settled: 'quadrat',
    emptyTitle: 'Encara no tens cap grup',
    emptyMessage:
      'Crea un grup per als dinars amb la colla o un viatge. Apunta qui paga cada despesa i Pagaret la reparteix a parts iguals.',
    create: 'Crea un grup',
    footnote: 'L’import és el que queda pendent de cada grup, comptant les liquidacions.',
  },
  es: {
    title: 'Grupos',
    newGroup: 'Nuevo grupo',
    people: { one: '{count} persona', other: '{count} personas' },
    expenses: { one: '{count} gasto', other: '{count} gastos' },
    rowA11y: '{name}, {people}',
    owedToYou: 'te deben',
    youOwe: 'debes',
    settled: 'saldado',
    emptyTitle: 'Todavía no tienes ningún grupo',
    emptyMessage:
      'Crea un grupo para las comidas con los amigos o un viaje. Apunta quién paga cada gasto y Pagaret lo reparte a partes iguales.',
    create: 'Crea un grupo',
    footnote: 'El importe es lo que queda pendiente de cada grupo, contando las liquidaciones.',
  },
  en: {
    title: 'Groups',
    newGroup: 'New group',
    people: { one: '{count} person', other: '{count} people' },
    expenses: { one: '{count} expense', other: '{count} expenses' },
    rowA11y: '{name}, {people}',
    owedToYou: 'owed to you',
    youOwe: 'you owe',
    settled: 'settled',
    emptyTitle: 'No groups yet',
    emptyMessage:
      'Create a group for meals with friends or a trip. Note who pays each expense and Pagaret splits it equally.',
    create: 'Create a group',
    footnote: 'The amount is what is still pending in each group, including settlements.',
  },
});
