/**
 * Minimal RFC 4180 CSV reader (pure, no dependencies), tolerant of what spreadsheets produce:
 * ";" or "," delimiter (detected), quoted cells with "" escapes and line breaks inside,
 * CRLF / LF / CR line endings, a UTF-8 byte order mark, and blank lines (skipped).
 */

export type Delimiter = ';' | ',' | '\t';

export type CsvTable = {
  delimiter: Delimiter;
  /** Records in file order, each with the 1-based line where it starts (to report errors). */
  rows: { line: number; cells: string[] }[];
};

const DELIMITERS: Delimiter[] = [';', ',', '\t'];

/**
 * Picks the delimiter that appears most often outside quotes in the first line (the header).
 * Ties go to ";" (what this app and Catalan/Spanish Excel write); none at all → ",".
 */
export function detectDelimiter(text: string): Delimiter {
  const counts = new Map<Delimiter, number>(DELIMITERS.map((d) => [d, 0]));
  let quoted = false;
  for (const ch of stripBom(text)) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === '\n' || ch === '\r')) break;
    else if (!quoted && counts.has(ch as Delimiter)) counts.set(ch as Delimiter, counts.get(ch as Delimiter)! + 1);
  }
  let best: Delimiter = ',';
  let max = 0;
  for (const d of DELIMITERS) {
    const n = counts.get(d)!;
    if (n > max || (n === max && n > 0 && d === ';')) {
      best = d;
      max = n;
    }
  }
  return best;
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Parses the whole text. A quote left open at the end closes there (the rest is one cell). */
export function parseCsv(input: string, delimiter: Delimiter = detectDelimiter(input)): CsvTable {
  const text = stripBom(input);
  const rows: CsvTable['rows'] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let rowLine = 1;

  const endCell = () => {
    cells.push(cell);
    cell = '';
  };
  const endRow = () => {
    endCell();
    // Blank lines (one empty cell) are skipped; a row of empty cells ";;" too.
    if (cells.some((c) => c.trim() !== '')) rows.push({ line: rowLine, cells });
    cells = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        if (ch === '\n' || (ch === '\r' && text[i + 1] !== '\n')) line++;
        cell += ch;
      }
      continue;
    }
    if (ch === '"' && cell.trim() === '') {
      // Opening quote (spaces before it are dropped, as spreadsheets do).
      cell = '';
      quoted = true;
    } else if (ch === delimiter) {
      endCell();
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      endRow();
      line++;
      rowLine = line;
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || cells.length > 0) endRow();
  return { delimiter, rows };
}
