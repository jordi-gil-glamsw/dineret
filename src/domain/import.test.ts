import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildBackup, mergeRecords, readBackup, validateBackup, type BackupRecords } from './backup.ts';
import { detectDelimiter, parseCsv } from './csv.ts';
import { buildImportRecords, parsePaymentMethod, planCsvImport, recognizeAppExport, type ColumnMapping } from './csvImport.ts';
import { isISODate, parseImportDate } from './dates.ts';
import { movementsToCsv } from './export.ts';
import { parseImportAmount } from './money.ts';
import type { Contact, Movement, RecurringRule } from './types.ts';
import { setLocale } from '../i18n/core.ts';

setLocale('ca');

// ─── Amounts and dates ────────────────────────────────────────────────────────

describe('parseImportAmount', () => {
  it('accepts both decimal conventions, signs and euro marks', () => {
    const cases: [string, number][] = [
      ['1.234,56', 123456],
      ['1,234.56', 123456],
      ['12,5', 1250],
      ['12.50', 1250],
      ['-3,00', -300],
      ['−3,00', -300],
      ['+7', 700],
      ['€ 12', 1200],
      ['12 €', 1200],
      ['12 EUR', 1200],
      ['-€12,10', -1210],
      ['1.234.567', 123456700],
      ['1 234,56', 123456],
      ['0,05', 5],
      ['85', 8500],
      ['0', 0],
    ];
    for (const [input, cents] of cases) assert.equal(parseImportAmount(input), cents, input);
  });

  it('rejects ambiguous and garbage input', () => {
    for (const bad of ['', 'abc', '€', '1,234', '1.234', '12,345', '12.', '.5', '1,2,3', '1.23.4', '12,345.6.7', '1.234,567', '12a', '--5', '1,234,56', '12.3,45'])
      assert.equal(parseImportAmount(bad), null, bad);
  });
});

describe('parseImportDate', () => {
  it('parses ISO and day-first dates', () => {
    assert.equal(parseImportDate('2026-11-05'), '2026-11-05');
    assert.equal(parseImportDate('2026-11-05T10:20:00Z'), '2026-11-05');
    assert.equal(parseImportDate('05/11/2026'), '2026-11-05');
    assert.equal(parseImportDate('5/1/2026'), '2026-01-05');
    assert.equal(parseImportDate('05-11-2026'), '2026-11-05');
    assert.equal(parseImportDate(' 29.02.2028 '), '2028-02-29');
  });

  it('rejects impossible or unsupported dates', () => {
    for (const bad of ['', '2026-02-30', '31/04/2026', '12/31/2026', '05/11/26', '2026/11/05', '05/11-2026', 'ahir'])
      assert.equal(parseImportDate(bad), null, bad);
    assert.equal(isISODate('2026-02-29'), false);
    assert.equal(isISODate('2028-02-29'), true);
  });
});

// ─── CSV reader ───────────────────────────────────────────────────────────────

describe('parseCsv', () => {
  it('detects the delimiter', () => {
    assert.equal(detectDelimiter('a;b;c\n1,5;2;3'), ';');
    assert.equal(detectDelimiter('a,b,c\n1;2;3'), ',');
    assert.equal(detectDelimiter('"x;y",b,c\n'), ',');
    assert.equal(detectDelimiter('single'), ',');
  });

  it('handles quotes, escaped quotes, newlines in cells, BOM, CRLF and blank lines', () => {
    const text = '﻿Data;Concepte;Import\r\n2026-01-01;"Sopar; amb ""amics""";12,50\r\n\r\n2026-01-02;"línia 1\r\nlínia 2";3\r\n;;\r\n2026-01-03;x;4';
    const { delimiter, rows } = parseCsv(text);
    assert.equal(delimiter, ';');
    assert.deepEqual(
      rows.map((r) => r.cells),
      [
        ['Data', 'Concepte', 'Import'],
        ['2026-01-01', 'Sopar; amb "amics"', '12,50'],
        ['2026-01-02', 'línia 1\r\nlínia 2', '3'],
        ['2026-01-03', 'x', '4'],
      ],
    );
    // Line where each record starts (blank lines and the embedded break count).
    assert.deepEqual(rows.map((r) => r.line), [1, 2, 4, 7]);
  });

  it('parses comma-separated files with LF and a trailing newline', () => {
    const { rows } = parseCsv('date,amount\n2026-01-01,"1,234.56"\n');
    assert.deepEqual(rows.map((r) => r.cells), [['date', 'amount'], ['2026-01-01', '1,234.56']]);
  });

  it('keeps empty cells and an unterminated quote', () => {
    assert.deepEqual(parseCsv('a;;c\n"open;x').rows.map((r) => r.cells), [['a', '', 'c'], ['open;x']]);
  });
});

// ─── CSV import ───────────────────────────────────────────────────────────────

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const NOW = '2026-11-12T10:00:00.000Z';
const marta: Contact = { id: ID(1), name: 'Marta', createdAt: NOW };
const pau: Contact = { id: ID(2), name: 'Pau', createdAt: NOW };
const existingMovements: Movement[] = [
  { id: ID(10), contactId: marta.id, kind: 'debt', direction: 'owed', amountCents: 2500, concept: 'Sopar', date: '2026-11-01', createdAt: NOW },
  { id: ID(11), contactId: pau.id, kind: 'payment', direction: 'out', method: 'bizum', amountCents: 1000, concept: 'Pagament fet (Bizum)', date: '2026-11-02', createdAt: NOW },
];
const concept = () => 'Per defecte';

function sequentialIds() {
  let n = 1000;
  return () => ID(n++);
}

describe('recognizeAppExport', () => {
  it('maps the app’s own headers in any language', () => {
    for (const locale of ['ca', 'es', 'en'] as const) {
      setLocale(locale);
      const csv = movementsToCsv([marta], existingMovements.slice(0, 1), { withWallet: true });
      setLocale('ca');
      const mapping = recognizeAppExport(parseCsv(csv).rows[0].cells);
      assert.deepEqual(mapping, { date: 0, person: 1, type: 2, concept: 3, method: 4, amount: 5, wallet: 7, amountMode: 'type' }, locale);
    }
  });

  it('ignores case and accents, and returns null for other files', () => {
    assert.ok(recognizeAppExport(['FECHA', 'persona', 'tipo', 'IMPORTE']));
    assert.ok(recognizeAppExport(['Data', 'Persona', 'Tipus', 'Import']));
    assert.equal(recognizeAppExport(['Date', 'Who', 'Amount']), null);
  });

  it('reads payment method labels in any language', () => {
    assert.equal(parsePaymentMethod('Efectivo'), 'efectiu');
    assert.equal(parsePaymentMethod('bank transfer'), 'transferencia');
    assert.equal(parsePaymentMethod('Transferència'), 'transferencia');
    assert.equal(parsePaymentMethod(''), 'altres');
    assert.equal(parsePaymentMethod('PayPal'), 'altres');
  });
});

describe('planCsvImport', () => {
  it('re-importing the app’s own export adds nothing, in any language', () => {
    for (const locale of ['ca', 'es', 'en'] as const) {
      setLocale(locale);
      const csv = movementsToCsv([marta, pau], existingMovements);
      const table = parseCsv(csv);
      const plan = planCsvImport(table, recognizeAppExport(table.rows[0].cells)!, { contacts: [marta, pau], movements: existingMovements }, concept);
      assert.equal(plan.rows.length, 0, locale);
      assert.equal(plan.duplicates, 2, locale);
      assert.deepEqual(plan.errors, []);
    }
    setLocale('ca');
  });

  it('imports an export from another language into an empty app, creating the people', () => {
    setLocale('es');
    const csv = movementsToCsv([marta, pau], existingMovements);
    setLocale('ca');
    const table = parseCsv(csv);
    const plan = planCsvImport(table, recognizeAppExport(table.rows[0].cells)!, { contacts: [], movements: [] }, concept);
    assert.deepEqual(plan.newPeople, ['Marta', 'Pau']);
    const records = buildImportRecords(plan, sequentialIds(), NOW);
    assert.equal(records.contacts.length, 2);
    const strip = (m: Movement) => ({ ...m, id: '', contactId: '' });
    assert.deepEqual(records.movements.map(strip), existingMovements.map(strip));
  });

  it('maps custom columns with a signed amount, reuses people ignoring case and reports errors', () => {
    const text = [
      'Quan,Qui,Què,Quant',
      '01/11/2026,marta,Sopar,25',
      '03/11/2026,Joan,Cine,-8.50',
      '03/11/2026,JOAN,Crispetes,"-1,234.00"',
      '31/02/2026,Marta,x,5',
      '04/11/2026,,x,5',
      '04/11/2026,Marta,x,1.234',
      '04/11/2026,Marta,x,0',
      '05/11/2026,Marta,,3',
    ].join('\n');
    const mapping: ColumnMapping = { date: 0, person: 1, concept: 2, amount: 3, amountMode: 'signed' };
    const plan = planCsvImport(parseCsv(text), mapping, { contacts: [marta], movements: existingMovements }, concept);
    assert.equal(plan.duplicates, 1); // Marta's dinner on 1/11 is already there
    assert.deepEqual(plan.newPeople, ['Joan']);
    assert.deepEqual(plan.errors, [
      { line: 5, error: 'date' },
      { line: 6, error: 'person' },
      { line: 7, error: 'amount' },
      { line: 8, error: 'zero' },
    ]);
    assert.deepEqual(
      plan.rows.map((r) => [r.person, r.direction, r.amountCents, r.concept, r.contactId]),
      [
        ['Joan', 'owe', 850, 'Cine', null],
        ['JOAN', 'owe', 123400, 'Crispetes', null],
        ['Marta', 'owed', 300, 'Per defecte', marta.id],
      ],
    );
    const records = buildImportRecords(plan, sequentialIds(), NOW);
    assert.equal(records.contacts.length, 1);
    assert.equal(records.movements[0].contactId, records.contacts[0].id);
    assert.equal(records.movements[1].contactId, records.contacts[0].id);
    assert.equal(records.movements[2].contactId, marta.id);
  });

  it('with a type column: unknown types and negative amounts are errors; method defaults to altres', () => {
    const text = 'd;p;t;a;m\n2026-11-01;Pau;Pago recibido;5;Efectivo\n2026-11-01;Pau;Payment made;5;\n2026-11-01;Pau;Préstec;5;\n2026-11-01;Pau;Em deu;-5;';
    const mapping: ColumnMapping = { date: 0, person: 1, type: 2, amount: 3, method: 4, amountMode: 'type' };
    const plan = planCsvImport(parseCsv(text), mapping, { contacts: [pau], movements: [] }, concept);
    assert.deepEqual(plan.rows.map((r) => [r.kind, r.direction, r.method]), [
      ['payment', 'in', 'efectiu'],
      ['payment', 'out', 'altres'],
    ]);
    assert.deepEqual(plan.errors.map((e) => e.error), ['type', 'negative']);
  });

  it('counts duplicates as a multiset: identical rows are kept the first time, skipped the second', () => {
    const text = 'd;p;a\n2026-11-05;Pau;-2\n2026-11-05;Pau;-2';
    const mapping: ColumnMapping = { date: 0, person: 1, amount: 2, amountMode: 'signed' };
    const first = planCsvImport(parseCsv(text), mapping, { contacts: [pau], movements: [] }, concept);
    assert.equal(first.rows.length, 2);
    const added = buildImportRecords(first, sequentialIds(), NOW).movements;
    const second = planCsvImport(parseCsv(text), mapping, { contacts: [pau], movements: added }, concept);
    assert.equal(second.rows.length, 0);
    assert.equal(second.duplicates, 2);
    const third = planCsvImport(parseCsv(`${text}\n2026-11-05;Pau;-2`), mapping, { contacts: [pau], movements: added }, concept);
    assert.equal(third.rows.length, 1);
  });
});

// ─── JSON backup ──────────────────────────────────────────────────────────────

const rule: RecurringRule = {
  id: ID(40),
  contactId: marta.id,
  direction: 'owed',
  amountCents: 450,
  concept: 'Streaming',
  frequency: 'monthly',
  startDate: '2026-09-30',
  skipped: ['2026-10-30'],
  createdAt: NOW,
};

const records: BackupRecords = {
  contacts: [marta, pau],
  recurring: [rule],
  groups: [{ id: ID(20), name: 'Viatge', memberIds: [marta.id, pau.id], createdAt: NOW }],
  movements: [
    ...existingMovements,
    { id: ID(12), contactId: marta.id, kind: 'debt', direction: 'owe', amountCents: 100, concept: 'Cafè', date: '2026-11-03', dueDate: '2026-12-01', note: 'n', wallet: 'familia', createdAt: NOW },
    { id: ID(13), contactId: pau.id, kind: 'payment', direction: 'in', method: 'efectiu', amountCents: 500, concept: 'Liquida', date: '2026-11-04', groupId: ID(20), createdAt: NOW },
  ],
  expenses: [
    { id: ID(30), groupId: ID(20), concept: 'Hotel', amountCents: 9000, date: '2026-11-02', paidBy: null, participantIds: [marta.id, pau.id], includesMe: true, createdAt: NOW },
    { id: ID(31), groupId: ID(20), concept: 'Sopar', amountCents: 3000, date: '2026-11-02', paidBy: pau.id, participantIds: [marta.id], includesMe: true, split: 'exact', shares: { me: 2000, [marta.id]: 1000 }, wallet: 'familia', createdAt: NOW },
  ],
};
const empty: BackupRecords = { contacts: [], recurring: [], groups: [], movements: [], expenses: [] };
const roundTrip = (data: unknown) => JSON.parse(JSON.stringify(data));

describe('backup', () => {
  for (const format of ['ovia-backup', 'pagaret-backup']) {
    it(`still reads a backup exported under a former name (${format})`, () => {
      const backup = buildBackup(records, new Date(NOW));
      const result = validateBackup({ ...roundTrip(backup), format });
      assert.ok(result.ok);
      assert.deepEqual(result.backup, backup);
    });
  }

  it('round-trips every record exactly', () => {
    const backup = buildBackup(records, new Date(NOW));
    assert.equal(backup.format, 'dineret-backup');
    assert.equal(backup.version, 1);
    assert.equal(backup.exportedAt, NOW);
    const result = validateBackup(roundTrip(backup));
    assert.ok(result.ok);
    assert.deepEqual(result.backup, backup);
    const { records: merged, summary } = mergeRecords(empty, result.backup);
    assert.deepEqual(merged, records);
    assert.deepEqual(summary.movements, { added: 4, updated: 0 });
  });

  it('leaves out movements of deleted people and expenses of deleted groups', () => {
    const backup = buildBackup({ ...records, contacts: [marta], groups: [] });
    assert.equal(backup.movements.every((m) => m.contactId === marta.id), true);
    assert.deepEqual(backup.expenses, []);
    assert.ok(validateBackup(roundTrip(backup)).ok);
  });

  it('ignores unknown top-level keys and unknown record fields', () => {
    const data = roundTrip(buildBackup(records));
    data.budgets = [{ id: 'whatever' }];
    data.settings = { theme: 'dark' };
    data.contacts[0].nickname = 'Pauet';
    const result = validateBackup(data);
    assert.ok(result.ok);
    assert.equal('nickname' in result.backup.contacts[0], false);
    assert.equal('budgets' in result.backup, false);
  });

  it('reads a file without recurring rules (made before they existed) as having none', () => {
    const data = roundTrip(buildBackup(records));
    delete data.recurring;
    const result = validateBackup(data);
    assert.ok(result.ok);
    assert.deepEqual(result.backup.recurring, []);
  });

  it('checks recurring rules: frequency, dates, skipped dates and their person', () => {
    const data = roundTrip(buildBackup(records));
    data.recurring.push(
      { ...rule, id: ID(41), frequency: 'daily' },
      { ...rule, id: ID(42), endDate: '2026-01-01' },
      { ...rule, id: ID(43), skipped: ['yesterday'] },
    );
    const result = validateBackup(data);
    assert.equal(result.ok, false);
    assert.deepEqual(!result.ok && result.errors.map((e) => e.path), ['recurring[1].frequency', 'recurring[2].endDate', 'recurring[3].skipped']);
    assert.deepEqual(
      validateBackup({ ...roundTrip(buildBackup(records)), recurring: [{ ...rule, contactId: ID(99) }] }),
      { ok: false, errors: [{ path: 'recurring[0].contactId', code: 'reference' }] },
    );
  });

  it('leaves out recurring rules of deleted people and rejects stored occurrences', () => {
    assert.deepEqual(buildBackup({ ...records, contacts: [pau] }).recurring, []);
    const data = roundTrip(buildBackup(records));
    data.movements[0].ruleId = rule.id;
    assert.deepEqual(validateBackup(data), { ok: false, errors: [{ path: 'movements[0].ruleId', code: 'invalid' }] });
  });

  it('keeps a person’s phone and rejects one not in the stored format', () => {
    const withPhone = { ...records, contacts: [{ ...marta, phone: '34612345678' }, pau] };
    const result = validateBackup(roundTrip(buildBackup(withPhone)));
    assert.ok(result.ok);
    assert.equal(result.backup.contacts[0].phone, '34612345678');
    const data = roundTrip(buildBackup(withPhone));
    data.contacts[0].phone = '+34 612 345 678';
    assert.deepEqual(validateBackup(data), { ok: false, errors: [{ path: 'contacts[0].phone', code: 'invalid' }] });
  });

  it('rejects files that aren’t backups or come from a newer version', () => {
    assert.deepEqual(readBackup('not json'), { ok: false, errors: [{ path: '', code: 'notBackup' }] });
    assert.deepEqual(readBackup('[]'), { ok: false, errors: [{ path: '', code: 'notBackup' }] });
    assert.deepEqual(validateBackup({ ...buildBackup(records), version: 2 }), { ok: false, errors: [{ path: 'version', code: 'version' }] });
    assert.deepEqual(validateBackup({ ...buildBackup(records), version: '1' }), { ok: false, errors: [{ path: 'version', code: 'invalid' }] });
    assert.ok(readBackup(`﻿${JSON.stringify(buildBackup(records))}`).ok);
  });

  it('reports wrong shapes, types, amounts, dates, ids and references', () => {
    const data = roundTrip(buildBackup(records));
    delete data.groups;
    data.exportedAt = 'yesterday';
    data.contacts[1].name = '  ';
    data.movements[0].amountCents = 12.5;
    data.movements[1].date = '2026-13-01';
    data.movements[2].kind = 'gift';
    data.movements[3].id = data.movements[0].id;
    data.expenses[0].amountCents = -1;
    data.expenses[1].paidBy = 'pau';
    const result = validateBackup(data);
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.deepEqual(result.errors, [
      { path: 'exportedAt', code: 'invalid' },
      { path: 'contacts[1].name', code: 'invalid' },
      { path: 'groups', code: 'missing' },
      { path: 'movements[0].amountCents', code: 'invalid' },
      { path: 'movements[1].date', code: 'invalid' },
      { path: 'movements[2].kind', code: 'invalid' },
      { path: 'movements[2].direction', code: 'invalid' },
      { path: 'movements[2].dueDate', code: 'invalid' }, // only debts have one
      { path: 'movements[3].id', code: 'duplicate' },
      { path: 'expenses[0].amountCents', code: 'invalid' },
      { path: 'expenses[1].paidBy', code: 'invalid' },
    ]);
  });

  it('checks kind-specific fields', () => {
    const bad = (patch: (d: ReturnType<typeof roundTrip>) => void) => {
      const data = roundTrip(buildBackup(records));
      patch(data);
      const result = validateBackup(data);
      return result.ok ? [] : result.errors;
    };
    assert.deepEqual(bad((d) => (d.movements[1].dueDate = '2026-12-01')), [{ path: 'movements[1].dueDate', code: 'invalid' }]);
    assert.deepEqual(bad((d) => delete d.movements[1].method), [{ path: 'movements[1].method', code: 'missing' }]);
    assert.deepEqual(bad((d) => (d.movements[0].method = 'bizum')), [{ path: 'movements[0].method', code: 'invalid' }]);
    assert.deepEqual(bad((d) => (d.movements[0].expenseId = ID(30))), [{ path: 'movements[0].expenseId', code: 'invalid' }]);
    assert.deepEqual(bad((d) => (d.movements[0].direction = 'in')), [{ path: 'movements[0].direction', code: 'invalid' }]);
    assert.deepEqual(bad((d) => (d.movements[0].contactId = 'x')), [{ path: 'movements[0].contactId', code: 'invalid' }]);
    assert.deepEqual(bad((d) => (d.contacts[0].createdAt = '2026-11-12')), [{ path: 'contacts[0].createdAt', code: 'invalid' }]);
  });

  it('accepts references to people and groups already in the app', () => {
    const data = roundTrip(buildBackup(records));
    data.contacts = [];
    data.groups = [];
    const missing = validateBackup(data);
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.ok(missing.errors.every((e) => e.code === 'reference'));
    assert.ok(validateBackup(data, { contacts: records.contacts, groups: records.groups }).ok);
  });

  it('merges by id: replaces changed records, adds new ones, never deletes; twice is a no-op', () => {
    const extra: Contact = { id: ID(3), name: 'Joan', createdAt: NOW };
    const current: BackupRecords = {
      ...records,
      contacts: [{ ...marta, name: 'Marta G.' }, pau, extra],
      movements: records.movements.slice(0, 2),
    };
    const backup = validateBackup(roundTrip(buildBackup(records)));
    assert.ok(backup.ok);
    const first = mergeRecords(current, backup.backup);
    assert.deepEqual(first.summary.contacts, { added: 0, updated: 1 });
    assert.deepEqual(first.summary.movements, { added: 2, updated: 0 });
    assert.deepEqual(first.changed.contacts, [marta.id]);
    assert.deepEqual(first.records.contacts.map((c) => c.name), ['Marta', 'Pau', 'Joan']);
    assert.equal(first.records.contacts[1], pau); // unchanged records keep their object
    assert.equal(first.records.groups, current.groups);

    const second = mergeRecords(first.records, backup.backup);
    assert.deepEqual(Object.values(second.changed).flat(), []);
    assert.deepEqual(second.records, first.records);
    assert.equal(second.records.contacts, first.records.contacts);
  });

  it('treats records with the same fields in another order as equal', () => {
    const reordered = roundTrip(buildBackup(records));
    reordered.contacts = reordered.contacts.map((c: Contact) => ({ createdAt: c.createdAt, name: c.name, id: c.id }));
    const result = validateBackup(reordered);
    assert.ok(result.ok);
    assert.deepEqual(Object.values(mergeRecords(records, result.backup).changed).flat(), []);
  });
});
