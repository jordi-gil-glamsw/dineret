/**
 * CSV import (pure): recognises the columns of a table read by csv.ts, turns each row into a
 * movement, and plans the import against the current data (people to create, duplicates to skip).
 * The store applies the plan in one update (see importRecords in src/store/store.ts).
 */
import type { CsvTable } from './csv.ts';
import { parseImportDate } from './dates.ts';
import { parseImportAmount } from './money.ts';
import type { Contact, Id, Movement, PaymentMethod, Wallet } from './types.ts';
import { t } from '../i18n/messages/domain.ts';

/** Which column (index in the header) holds each value. */
export type ColumnMapping = {
  date: number;
  person: number;
  amount: number;
  concept?: number;
  /**
   * 'type': `type` holds the kind of movement (the four labels of the app's export, in any
   * language) and `amount` is positive. 'signed': every row is a debt; a positive amount means
   * they owe me, a negative one that I owe them.
   */
  amountMode: 'type' | 'signed';
  type?: number;
  method?: number;
  wallet?: number;
};

/** Lower case, no accents, single spaces: "Efecte sobre el saldo " → "efecte sobre el saldo". */
export function normalizeLabel(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const matches = (cell: string, labels: string[]) => labels.some((l) => normalizeLabel(l) === normalizeLabel(cell));

/**
 * Mapping for a file exported by this app (headers in Catalan, Spanish or English, even mixed),
 * or null when the header isn't the app's own: then the user maps the columns by hand.
 */
export function recognizeAppExport(header: readonly string[]): ColumnMapping | null {
  const find = (key: Parameters<typeof t.all>[0]) => {
    const i = header.findIndex((h) => matches(h, t.all(key)));
    return i < 0 ? undefined : i;
  };
  const date = find('csvDate');
  const person = find('csvPerson');
  const type = find('csvType');
  const amount = find('csvAmount');
  if (date === undefined || person === undefined || type === undefined || amount === undefined) return null;
  return {
    date,
    person,
    amount,
    amountMode: 'type',
    type,
    concept: find('csvConcept'),
    method: find('csvMethod'),
    wallet: find('csvWallet'),
  };
}

type Kind = Pick<Movement, 'kind' | 'direction'>;

/** "Em deu" / "Le debo" / "Payment received"… in any language. */
export function parseMovementType(value: string): Kind | null {
  if (matches(value, t.all('csvOwed'))) return { kind: 'debt', direction: 'owed' };
  if (matches(value, t.all('csvOwe'))) return { kind: 'debt', direction: 'owe' };
  if (matches(value, t.all('csvPaymentIn'))) return { kind: 'payment', direction: 'in' };
  if (matches(value, t.all('csvPaymentOut'))) return { kind: 'payment', direction: 'out' };
  return null;
}

/** Payment method label in any language (or the internal key); anything else → 'altres'. */
export function parsePaymentMethod(value: string): PaymentMethod {
  const labels: [PaymentMethod, Parameters<typeof t.all>[0]][] = [
    ['bizum', 'methodBizum'],
    ['efectiu', 'methodCash'],
    ['transferencia', 'methodTransfer'],
    ['altres', 'methodOther'],
  ];
  for (const [method, key] of labels) {
    if (matches(value, [method, ...t.all(key)])) return method;
  }
  return 'altres';
}

function parseWallet(value: string): Wallet | undefined {
  return matches(value, ['familia', ...t.all('walletFamily')]) ? 'familia' : undefined;
}

export type RowError =
  | 'date'
  | 'person'
  | 'amount'
  | 'zero'
  | 'negative'
  | 'type';

/** A valid row, before people are resolved to contacts. */
export type ImportRow = {
  line: number;
  person: string;
  kind: 'debt' | 'payment';
  direction: Movement['direction'];
  amountCents: number;
  concept: string;
  date: string;
  method?: PaymentMethod;
  wallet?: Wallet;
};

const cellAt = (cells: readonly string[], i: number | undefined) => (i === undefined ? '' : (cells[i] ?? '').trim());

/**
 * One data row → a movement, or the first problem found.
 * defaultConcept: used when the concept is empty (like the forms do).
 */
export function readRow(
  cells: readonly string[],
  line: number,
  mapping: ColumnMapping,
  defaultConcept: (row: Pick<ImportRow, 'kind' | 'direction' | 'method'>) => string,
): ImportRow | { line: number; error: RowError } {
  const date = parseImportDate(cellAt(cells, mapping.date));
  if (!date) return { line, error: 'date' };
  const person = cellAt(cells, mapping.person).replace(/\s+/g, ' ');
  if (!person) return { line, error: 'person' };
  const amount = parseImportAmount(cellAt(cells, mapping.amount));
  if (amount === null) return { line, error: 'amount' };
  if (amount === 0) return { line, error: 'zero' };

  let kind: Kind;
  if (mapping.amountMode === 'signed') {
    kind = { kind: 'debt', direction: amount > 0 ? 'owed' : 'owe' };
  } else {
    const parsed = parseMovementType(cellAt(cells, mapping.type));
    if (!parsed) return { line, error: 'type' };
    if (amount < 0) return { line, error: 'negative' };
    kind = parsed;
  }
  const method = kind.kind === 'payment' ? parsePaymentMethod(cellAt(cells, mapping.method)) : undefined;
  const wallet = parseWallet(cellAt(cells, mapping.wallet));
  const base = { kind: kind.kind, direction: kind.direction, ...(method ? { method } : {}) };
  return {
    line,
    person,
    ...base,
    amountCents: Math.abs(amount),
    concept: cellAt(cells, mapping.concept) || defaultConcept(base),
    date,
    ...(wallet ? { wallet } : {}),
  };
}

export type ImportPlan = {
  /** Rows to add, with the contact they belong to (existing id, or the new person's name). */
  rows: (ImportRow & { contactId: Id | null })[];
  errors: { line: number; error: RowError }[];
  /** Rows equal to a movement already in the app (or already imported earlier), skipped. */
  duplicates: number;
  /** People that will be created, as first written in the file. */
  newPeople: string[];
};

const nameKey = (name: string) => name.trim().toLowerCase();

/**
 * Identity used to spot duplicates: same day, person, kind, direction, amount and concept.
 * Counted as a multiset: a file with the same row twice adds two movements the first time
 * and none the second.
 */
const movementKey = (personKey: string, m: Pick<ImportRow, 'date' | 'kind' | 'direction' | 'amountCents' | 'concept'>) =>
  [m.date, personKey, m.kind, m.direction, m.amountCents, m.concept.trim()].join('\u0000');

/**
 * Plans an import. `table.rows[0]` is the header. People are matched by name, ignoring case
 * (as when adding a person by hand). `movements` should include the debts derived from group
 * expenses too, since the CSV export includes them.
 */
export function planCsvImport(
  table: CsvTable,
  mapping: ColumnMapping,
  existing: { contacts: readonly Contact[]; movements: readonly Movement[] },
  defaultConcept: (row: Pick<ImportRow, 'kind' | 'direction' | 'method'>) => string,
): ImportPlan {
  const contactsByName = new Map(existing.contacts.map((c) => [nameKey(c.name), c]));
  const nameById = new Map(existing.contacts.map((c) => [c.id, nameKey(c.name)]));
  const available = new Map<string, number>();
  for (const m of existing.movements) {
    const person = nameById.get(m.contactId);
    if (person === undefined) continue;
    const key = movementKey(person, m);
    available.set(key, (available.get(key) ?? 0) + 1);
  }

  const plan: ImportPlan = { rows: [], errors: [], duplicates: 0, newPeople: [] };
  const newNames = new Set<string>();
  for (const { line, cells } of table.rows.slice(1)) {
    const row = readRow(cells, line, mapping, defaultConcept);
    if ('error' in row) {
      plan.errors.push(row);
      continue;
    }
    const person = nameKey(row.person);
    const key = movementKey(person, row);
    const left = available.get(key) ?? 0;
    if (left > 0) {
      available.set(key, left - 1);
      plan.duplicates++;
      continue;
    }
    const contact = contactsByName.get(person);
    if (!contact && !newNames.has(person)) {
      newNames.add(person);
      plan.newPeople.push(row.person);
    }
    plan.rows.push({ ...row, contactId: contact?.id ?? null });
  }
  return plan;
}

/**
 * The records an import adds: the new people and the movements. Ids and timestamps come from
 * the caller (the store), so this stays pure.
 */
export function buildImportRecords(
  plan: ImportPlan,
  newId: () => Id,
  now: string,
): { contacts: Contact[]; movements: Movement[] } {
  const contacts: Contact[] = [];
  const created = new Map<string, Id>();
  for (const name of plan.newPeople) {
    const contact: Contact = { id: newId(), name: name.trim(), createdAt: now };
    contacts.push(contact);
    created.set(nameKey(name), contact.id);
  }
  const movements = plan.rows.map((r): Movement => {
    const base = {
      id: newId(),
      contactId: r.contactId ?? created.get(nameKey(r.person))!,
      amountCents: r.amountCents,
      concept: r.concept,
      date: r.date,
      createdAt: now,
      ...(r.wallet ? { wallet: r.wallet } : {}),
    };
    return r.kind === 'debt'
      ? { ...base, kind: 'debt', direction: r.direction as 'owed' | 'owe' }
      : { ...base, kind: 'payment', direction: r.direction as 'in' | 'out', method: r.method ?? 'altres' };
  });
  return { contacts, movements };
}
