/**
 * Bank statement table reading for the import screen. Every file format ends up here as a table
 * (headers + rows): delimited text directly, spreadsheets and structured formats (OFX, QIF,
 * CAMT, MT940) through `statementFile.ts`. Knows Nubank (account and card) and Revolut by their
 * headers; anything else goes through a column mapping guessed from header names and content.
 * Pure: no React, no network.
 */

export interface ParsedCsv {
  headers: string[];
  rows: string[][];
  delimiter: string;
}

export interface ColumnMapping {
  date: number;
  amount: number;
  description: number;
  /** Optional stable id of the line (Nubank "Identificador", OFX FITID). */
  id: number | null;
  /** Card statements list purchases as positive numbers. */
  invertSign: boolean;
  /** Revolut: only COMPLETED lines; column index of the state, if any. */
  state: number | null;
  /** Revolut: fee column, subtracted from the amount. */
  fee: number | null;
  /** Money out in its own column (Bradesco, BB): `amount` is then the money-in column. */
  debit: number | null;
  /** "D"/"C", "Débito"/"Crédito", "Saída"/"Entrada": decides the sign of an unsigned amount. */
  direction: number | null;
}

export interface StatementLine {
  externalId: string;
  date: string; // YYYY-MM-DD
  amount: number; // signed, negative = money out
  description: string;
  /** Looks like a card invoice payment: importing it would count the card spending twice. */
  isInvoicePayment: boolean;
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** RFC 4180 split: quotes wrap cells (delimiters and line breaks inside), `""` escapes. */
function splitRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell.trim() === '') {
      quoted = true;
      cell = '';
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

/**
 * The delimiter that gives the same column count (≥ 2) on most of the first lines: banks put a
 * title or the account number before the header, so the first line alone is not enough.
 */
function detectDelimiter(text: string): string {
  const sample = text
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '')
    .slice(0, 20)
    .join('\n');
  let best = ';';
  let bestScore = -1;
  for (const d of [';', '\t', ',', '|']) {
    const counts = splitRows(sample, d).map((r) => r.length);
    const freq = new Map<number, number>();
    counts.forEach((c) => freq.set(c, (freq.get(c) ?? 0) + 1));
    let mode = 0;
    let modeCount = 0;
    freq.forEach((n, c) => {
      if (n > modeCount || (n === modeCount && c > mode)) {
        mode = c;
        modeCount = n;
      }
    });
    if (mode < 2) continue;
    const score = modeCount / counts.length + mode / 1000;
    if (score > bestScore) {
      best = d;
      bestScore = score;
    }
  }
  return best;
}

/** Delimited text (CSV, TSV, `;`, `|`). */
export function parseCsv(text: string): ParsedCsv {
  const clean = text.replace(/^\uFEFF/, '');
  const delimiter = detectDelimiter(clean);
  return fromRows(splitRows(clean, delimiter), delimiter);
}

const DATE_HEADER = /^(data|date|dt|dia)\b|^data|date$|^fecha/;
const AMOUNT_HEADER = /valor|amount|quantia|montante|value|importe|credito|debito|entrada|saida|betrag/;

/**
 * Table from raw rows: drops empty rows and finds the header among the first lines (banks put
 * titles, account data or the opening balance above it). A table whose first row is already data
 * gets blank headers, and the mapping is guessed from the content.
 */
export function fromRows(raw: string[][], delimiter = ''): ParsedCsv {
  const rows = raw.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ''));
  const at = rows.slice(0, 20).findIndex((r) => {
    const h = r.map(norm);
    return h.some((x) => DATE_HEADER.test(x)) && h.some((x) => AMOUNT_HEADER.test(x)) && !r.some((c) => parseDate(c) && parseAmount(c) === null);
  });
  if (at >= 0) return { headers: rows[at]!, rows: rows.slice(at + 1), delimiter };
  const width = Math.max(0, ...rows.slice(0, 30).map((r) => r.length));
  if (rows[0]?.some((c) => parseDate(c) !== null)) return { headers: Array.from({ length: width }, () => ''), rows, delimiter };
  const [headers = [], ...body] = rows;
  return { headers, rows: body, delimiter };
}

const blankMapping = (): Omit<ColumnMapping, 'date' | 'amount' | 'description'> => ({
  id: null,
  invertSign: false,
  state: null,
  fee: null,
  debit: null,
  direction: null,
});

/** Known layouts by header names; null when unknown (the mapping is guessed). */
export function detectFormat(headers: string[]): { name: string; mapping: ColumnMapping } | null {
  const h = headers.map(norm);
  const idx = (...names: string[]) => h.findIndex((x) => names.includes(x));
  // Nubank conta: Data,Valor,Identificador,Descrição
  if (idx('data') >= 0 && idx('valor') >= 0 && idx('identificador') >= 0) {
    return { name: 'Nubank (conta)', mapping: { ...blankMapping(), date: idx('data'), amount: idx('valor'), description: idx('descricao'), id: idx('identificador') } };
  }
  // Nubank cartão: date,title,amount (purchases positive)
  if (idx('date') >= 0 && idx('title') >= 0 && idx('amount') >= 0) {
    return { name: 'Nubank (cartão)', mapping: { ...blankMapping(), date: idx('date'), amount: idx('amount'), description: idx('title'), invertSign: true } };
  }
  // Revolut: Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance
  if (idx('started date') >= 0 && idx('amount') >= 0 && idx('description') >= 0) {
    return {
      name: 'Revolut',
      mapping: { ...blankMapping(), date: idx('started date'), amount: idx('amount'), description: idx('description'), state: idx('state'), fee: idx('fee') >= 0 ? idx('fee') : null },
    };
  }
  return null;
}

/** Best guess for an unknown layout: header names first, then what the columns hold. */
export function guessMapping(headers: string[], rows: string[][] = []): ColumnMapping {
  const h = headers.map(norm);
  const width = Math.max(h.length, ...rows.slice(0, 30).map((r) => r.length));
  const taken = new Set<number>();
  const byName = (re: RegExp, not?: RegExp) => {
    const i = h.findIndex((x, j) => !taken.has(j) && re.test(x) && !(not && not.test(x)));
    if (i >= 0) taken.add(i);
    return i >= 0 ? i : null;
  };
  const sample = rows.slice(0, 30);
  const ratio = (col: number, test: (s: string) => boolean) =>
    sample.length ? sample.filter((r) => (r[col] ?? '').trim() !== '' && test(r[col]!)).length / sample.length : 0;
  const byContent = (test: (s: string) => boolean, fallback: number) => {
    let best = -1;
    let bestRatio = 0;
    for (let c = 0; c < width; c++) {
      if (taken.has(c)) continue;
      const r = ratio(c, test);
      if (r > bestRatio) {
        best = c;
        bestRatio = r;
      }
    }
    const pick = best >= 0 ? best : Math.min(fallback, Math.max(width - 1, 0));
    taken.add(pick);
    return pick;
  };
  const longestText = () => {
    let best = -1;
    let bestLen = -1;
    for (let c = 0; c < width; c++) {
      if (taken.has(c)) continue;
      const len = sample.reduce((n, r) => n + (parseAmount(r[c] ?? '') === null ? (r[c] ?? '').length : 0), 0);
      if (len > bestLen) {
        best = c;
        bestLen = len;
      }
    }
    return best >= 0 ? best : 0;
  };

  const date = byName(DATE_HEADER, /saldo|balance/) ?? byContent((s) => parseDate(s) !== null, 0);
  // Separate in/out columns: "Crédito (R$)" + "Débito (R$)".
  const credit = byName(/^(credito|entrada|entradas|credit|money in|paid in)\b/);
  const debit = credit !== null ? byName(/^(debito|saida|saidas|debit|money out|paid out)\b/) : null;
  if (credit !== null && debit === null) taken.delete(credit);
  const amount =
    credit !== null && debit !== null
      ? credit
      : byName(/valor|amount|quantia|montante|value|importe|betrag/, /saldo|balance|moeda|currency|dolar|original/) ??
        byContent((s) => parseAmount(s) !== null && parseDate(s) === null, 1);
  const description = byName(/descri|historico|title|titulo|lancamento|memo|estabelecimento|detalhe|payee|favorecido|narrativ|concepto/) ?? longestText();
  const id = byName(/^(identificador|id|fitid|documento|n doc|num doc|reference|referencia|transaction id)$/);
  const direction = byName(/^(tipo|type|d\/c|c\/d|dc|natureza|entrada\/saida|debito\/credito)$/);
  return {
    ...blankMapping(),
    date,
    amount,
    description,
    id,
    debit: credit !== null ? debit : null,
    direction: direction !== null && sample.some((r) => directionOf(r[direction] ?? '') !== null) ? direction : null,
  };
}

const MONTHS: Record<string, number> = {
  jan: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, ago: 8, aug: 8,
  set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12,
};

const pad = (n: number | string) => String(n).padStart(2, '0');
const isoDate = (y: number, m: number, d: number) =>
  m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 1950 && y <= 2150 ? `${y}-${pad(m)}-${pad(d)}` : null;
const fullYear = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));

/**
 * YYYY-MM-DD (with time), YYYYMMDD, DD/MM/YYYY (or MM/DD/YYYY when `dayFirst` is false),
 * DD.MM.YY, "10 set 2026", "Sep 10, 2026".
 */
export function parseDate(raw: string, dayFirst = true): string | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T\s])/);
  if (m) return isoDate(Number(m[1]), Number(m[2]), Number(m[3]));
  m = s.match(/^(\d{4})(\d{2})(\d{2})(?:\d{4,6})?(?:\.\d+)?(?:\[.*\])?$/);
  if (m) return isoDate(Number(m[1]), Number(m[2]), Number(m[3]));
  m = s.match(/^(\d{1,2})[/.\-'](\d{1,2})[/.\-'](\d{4}|\d{2})(?:$|[T\s,])/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    return dayFirst ? isoDate(fullYear(m[3]!), b, a) : isoDate(fullYear(m[3]!), a, b);
  }
  m = norm(s).match(/^(\d{1,2})(?:\s+de)?[\s/.-]+([a-z]{3})[a-z]*\.?(?:\s+de)?[\s/.-]+(\d{4}|\d{2})\b/);
  if (m && MONTHS[m[2]!]) return isoDate(fullYear(m[3]!), MONTHS[m[2]!]!, Number(m[1]));
  m = norm(s).match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/);
  if (m && MONTHS[m[1]!]) return isoDate(Number(m[3]), MONTHS[m[1]!]!, Number(m[2]));
  return null;
}

/** Whether ambiguous dates in a column are DD/MM (Brazil, Europe) or MM/DD (US exports). */
export function detectDayFirst(values: string[]): boolean {
  let monthFirst = false;
  for (const v of values) {
    const m = v.trim().match(/^(\d{1,2})[/.\-'](\d{1,2})[/.\-']\d{2,4}/);
    if (!m) continue;
    if (Number(m[1]) > 12) return true;
    if (Number(m[2]) > 12) monthFirst = true;
  }
  return !monthFirst;
}

/** "1.234,56", "-1234.56", "R$ 12,30", "(12,30)", "12,30 D", "1'234.50" → number. */
export function parseAmount(raw: string): number | null {
  let s = raw.trim().replace(/R\$|US\$|€|£|\$|\s|\u00a0|BRL|EUR|USD|GBP|'/gi, '');
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  // Itaú/BB style suffixes: "45,50-", "45,50 D", "45,50C".
  const suffix = s.match(/^(.*\d)([-+]|[DC])$/i);
  if (suffix) {
    s = suffix[1]!;
    if (suffix[2] === '-' || suffix[2]!.toUpperCase() === 'D') negative = !negative;
  }
  if (s.startsWith('-') || s.startsWith('\u2212')) {
    negative = !negative;
    s = s.slice(1);
  } else if (s.startsWith('+')) s = s.slice(1);
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

/** "D", "Débito", "Saída", "DBIT" → out; "C", "Crédito", "Entrada", "CRDT" → in; else null. */
function directionOf(raw: string): 'in' | 'out' | null {
  const v = norm(raw);
  if (/^(d|db|dr|dbit|debito|debit|saida|out|despesa|-)$/.test(v)) return 'out';
  if (/^(c|cr|crdt|credito|credit|entrada|in|receita|\+)$/.test(v)) return 'in';
  return null;
}

const INVOICE_PAYMENT = /pagamento (recebido|de fatura|da fatura|fatura)|payment received|pagto fatura/i;
/** Running-balance rows some banks (Itaú, BB) mix with the transactions. */
const BALANCE_LINE = /^(saldo (anterior|do dia|final|inicial|total|em conta|disponivel|bloqueado|atual)\b|s ?a ?l ?d ?o\b|(opening|closing) balance\b)/i;

/**
 * Statement lines from parsed rows. `accountId` is part of the external id, so the same file
 * imported into two accounts never collides; lines identical in date, amount and description
 * (or sharing a bank id) get an occurrence counter.
 */
export function toLines(csv: ParsedCsv, mapping: ColumnMapping, accountId: string): StatementLine[] {
  const seen = new Map<string, number>();
  const lines: StatementLine[] = [];
  const dayFirst = detectDayFirst(csv.rows.map((r) => r[mapping.date] ?? ''));
  for (const row of csv.rows) {
    if (mapping.state !== null && mapping.state >= 0) {
      const state = norm(row[mapping.state] ?? '');
      if (state && state !== 'completed' && state !== 'concluido') continue;
    }
    const date = parseDate(row[mapping.date] ?? '', dayFirst);
    let amount = parseAmount(row[mapping.amount] ?? '');
    if (mapping.debit !== null) {
      const out = parseAmount(row[mapping.debit] ?? '');
      if (out) amount = (amount ?? 0) - Math.abs(out);
    }
    if (!date || amount === null || amount === 0) continue;
    if (mapping.direction !== null) {
      const dir = directionOf(row[mapping.direction] ?? '');
      if (dir) amount = dir === 'out' ? -Math.abs(amount) : Math.abs(amount);
    }
    if (mapping.fee !== null) amount -= Math.abs(parseAmount(row[mapping.fee] ?? '') ?? 0);
    if (mapping.invertSign) amount = -amount;
    amount = Math.round(amount * 100) / 100;
    const description = (row[mapping.description] ?? '').replace(/\s+/g, ' ').trim();
    if (BALANCE_LINE.test(norm(description))) continue;
    const rawId = mapping.id !== null ? (row[mapping.id] ?? '').trim() : '';
    const base = rawId ? `${accountId}|id|${rawId}` : `${accountId}|${date}|${amount}|${description}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    lines.push({
      // A bank id is unique on its own; a repeated one (some banks reuse it) still gets a counter.
      externalId: rawId ? (n === 1 ? base : `${base}|${n}`) : `${base}|${n}`,
      date,
      amount,
      description,
      isInvoicePayment: INVOICE_PAYMENT.test(description),
    });
  }
  return lines;
}
