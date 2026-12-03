/**
 * Which columns of each synced table are encrypted, and the sealing / opening of rows.
 *
 * Kept in clear only what the server needs: ids, owner, sync timestamps and the foreign keys
 * the push order relies on (movements.contact_id, recurring.contact_id, expenses.group_id). Everything else goes
 * into `payload` and its column is sent as null.
 */
import { t } from '../i18n/messages/crypto.ts';
import type { Table } from '../sync/merge.ts';

import { utf8Encode } from './encoding.ts';
import { openJson, sealJson, type Codec } from './envelope.ts';

export const SECRET_COLUMNS: Record<Table, readonly string[]> = {
  contacts: ['name', 'phone'],
  groups: ['name', 'member_ids'],
  movements: [
    'kind',
    'direction',
    'amount_cents',
    'concept',
    'date',
    'due_date',
    'method',
    'note',
    'receipt',
    'group_id',
    'wallet',
  ],
  expenses: [
    'concept',
    'amount_cents',
    'date',
    'paid_by',
    'participant_ids',
    'includes_me',
    'split',
    'shares',
    'note',
    'wallet',
  ],
  recurring: [
    'direction',
    'amount_cents',
    'concept',
    'note',
    'wallet',
    'frequency',
    'start_date',
    'end_date',
    'skipped',
  ],
};

// 'ovia/' prefix: part of the encryption format, never rename it (see kekCodec in crypto/envelope.ts).
/** Binds a payload to its table, row and account: copying it elsewhere makes it unreadable. */
const rowAad = (table: Table, id: string, userId: string) => utf8Encode(`ovia/row/v1/${table}/${id}/${userId}`);

type Row = { id: string } & Record<string, unknown>;

/** Moves the secret columns the row has into `payload`; those columns are sent as null. */
export async function sealRow(codec: Codec, table: Table, row: Row, userId: string): Promise<Row> {
  const secret: Record<string, unknown> = {};
  const out: Row = { ...row };
  for (const column of SECRET_COLUMNS[table]) {
    if (!(column in row)) continue; // e.g. `receipt` while photos are off
    secret[column] = row[column];
    out[column] = null;
  }
  out.payload = await sealJson(codec, secret, rowAad(table, row.id, userId));
  return out;
}

/** The secret columns set to null, for wiping a row's readable data (e.g. on delete). */
export function clearedColumns(table: Table, { withReceipt }: { withReceipt: boolean }): Record<string, null> {
  return Object.fromEntries(
    SECRET_COLUMNS[table].filter((c) => withReceipt || c !== 'receipt').map((c) => [c, null]),
  );
}

export type OpenedRow = {
  row: Row;
  /** Still stored in clear (written before encryption was turned on): re-push it encrypted. */
  plain: boolean;
};

/**
 * A pulled row as the sync expects it (secret columns back in place).
 * codec null = this device has no key: only rows without payload can be read.
 */
export async function openRow(codec: Codec | null, table: Table, row: Row, userId: string): Promise<OpenedRow> {
  // A deleted row is only used for its id.
  if (row.deleted_at) return { row, plain: false };
  const payload = row.payload;
  if (typeof payload !== 'string') return { row, plain: true };
  if (!codec) throw new Error(t('noDeviceKey'));
  const secret = await openJson<Record<string, unknown>>(codec, payload, rowAad(table, row.id, userId), `${table}/${row.id}`);
  return { row: { ...row, ...secret }, plain: false };
}
