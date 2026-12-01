import { signedEffect } from './balances.ts';
import type { Contact, Movement } from './types.ts';
import { PAYMENT_METHOD_LABELS, WALLET_LABELS } from './types.ts';
import { t } from '../i18n/messages/domain.ts';

function csvCell(value: string): string {
  return /[";\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * Semicolon-separated CSV (opens correctly in Excel with Catalan/Spanish locale). Headers in the app language.
 * withWallet: add a "Cartera" column (personal / family card).
 */
export function movementsToCsv(
  contacts: readonly Contact[],
  movements: readonly Movement[],
  { withWallet = false }: { withWallet?: boolean } = {},
): string {
  const names = new Map(contacts.map((c) => [c.id, c.name]));
  const header = [
    t('csvDate'),
    t('csvPerson'),
    t('csvType'),
    t('csvConcept'),
    t('csvMethod'),
    t('csvAmount'),
    t('csvEffect'),
    ...(withWallet ? [t('csvWallet')] : []),
  ];
  const rows = movements.map((m) => {
    const type =
      m.kind === 'debt'
        ? m.direction === 'owed' ? t('csvOwed') : t('csvOwe')
        : m.direction === 'in' ? t('csvPaymentIn') : t('csvPaymentOut');
    const method = m.kind === 'payment' ? PAYMENT_METHOD_LABELS[m.method] : '';
    return [
      m.date,
      names.get(m.contactId) ?? '',
      type,
      m.concept,
      method,
      (m.amountCents / 100).toFixed(2).replace('.', ','),
      (signedEffect(m) / 100).toFixed(2).replace('.', ','),
      ...(withWallet ? [WALLET_LABELS[m.wallet ?? 'personal']] : []),
    ].map(csvCell).join(';');
  });
  return [header.join(';'), ...rows].join('\n');
}
