/**
 * Reads any statement file the import screen accepts and turns it into a table for
 * `statementCsv.ts`. The format comes from the content, not the extension (banks get it wrong:
 * Itaú's ".xls" is an HTML page, many ".txt" are CSV, ".qfx" is OFX).
 *
 * - Delimited text: CSV, TSV, `;`, `|` (UTF-8, UTF-16 or Windows-1252)
 * - OFX / QFX 1.x (SGML) and 2.x (XML)
 * - QIF
 * - CAMT.053 / CAMT.052 / CAMT.054 (ISO 20022 XML)
 * - MT940 / MT942 (SWIFT)
 * - Spreadsheets: XLSX, ODS, Excel 2003 XML, HTML tables saved as .xls
 *
 * Structured formats come back with a fixed mapping (no column choice); tables come back with
 * `mapping: null` and the screen guesses it. Old binary .xls and PDF are refused with a reason.
 * Browser only (DOMParser, DecompressionStream); pure otherwise.
 */
import { fromRows, parseCsv, type ColumnMapping, type ParsedCsv } from './statementCsv';

export interface LoadedStatement {
  csv: ParsedCsv;
  /** Shown to the user: "OFX", "Excel", "CSV"… */
  format: string;
  /** Fixed for structured formats; null = guess from headers/content. */
  mapping: ColumnMapping | null;
}

export class StatementFileError extends Error {
  constructor(public readonly reason: 'empty' | 'legacyXls' | 'pdf' | 'unknown') {
    super(reason);
  }
}

/** Extensions for the file picker (content decides the format anyway). */
export const STATEMENT_ACCEPT =
  '.csv,.tsv,.txt,.ofx,.qfx,.qbo,.qif,.xlsx,.xlsm,.xls,.ods,.xml,.sta,.mt940,.940,.942,.htm,.html,text/csv,text/plain,application/x-ofx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/vnd.oasis.opendocument.spreadsheet';

/** Header row of the table built from structured formats. */
const FIXED_HEADERS = ['Data', 'Valor', 'Descrição', 'Identificador'];
const FIXED_MAPPING: ColumnMapping = { date: 0, amount: 1, description: 2, id: 3, invertSign: false, state: null, fee: null, debit: null, direction: null };

interface RawEntry {
  date: string;
  amount: string;
  description: string;
  id: string;
}

function fixed(format: string, entries: RawEntry[]): LoadedStatement {
  if (entries.length === 0) throw new StatementFileError('empty');
  // Some banks repeat the same id (or send "0"): then it identifies nothing.
  const ids = entries.map((e) => e.id).filter(Boolean);
  const useIds = ids.length === entries.length && new Set(ids).size === ids.length;
  return {
    format,
    mapping: FIXED_MAPPING,
    csv: { headers: FIXED_HEADERS, rows: entries.map((e) => [e.date, e.amount, e.description, useIds ? e.id : '']), delimiter: '' },
  };
}

/** UTF-16 (BOM), UTF-8, else Windows-1252 (older OFX and CSV from Brazilian banks). */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export async function readStatementFile(file: File): Promise<LoadedStatement> {
  return readStatementBytes(new Uint8Array(await file.arrayBuffer()));
}

export async function readStatementBytes(bytes: Uint8Array): Promise<LoadedStatement> {
  if (bytes.length === 0) throw new StatementFileError('empty');
  const magic = String.fromCharCode(...bytes.slice(0, 4));
  if (magic === 'PK\u0003\u0004') return readZipSpreadsheet(bytes);
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) throw new StatementFileError('legacyXls');
  if (magic === '%PDF') throw new StatementFileError('pdf');

  const text = decodeText(bytes);
  if (!text.trim()) throw new StatementFileError('empty');
  const head = text.slice(0, 4096);
  const upper = head.toUpperCase();
  if (upper.includes('OFXHEADER') || upper.includes('<OFX>') || /<STMTTRN>/i.test(text)) return fixed('OFX', parseOfx(text));
  if (/^\s*!(type|account|option)/i.test(text)) return fixed('QIF', parseQif(text));
  if (/<(\w+:)?(BkToCstmrStmt|BkToCstmrAcctRpt|BkToCstmrDbtCdtNtfctn)\b/.test(text)) return fixed('CAMT.053', parseCamt(text));
  if (/^:20:/m.test(text) && /^:61:/m.test(text)) return fixed('MT940', parseMt940(text));
  if (/urn:schemas-microsoft-com:office:spreadsheet/i.test(head)) return table('Excel', readXml2003(text));
  if (/<table[\s>]/i.test(text) && /<(html|table|meta)[\s>]/i.test(head)) return table('Excel', readHtmlTable(text));
  const csv = parseCsv(text);
  if (csv.rows.length === 0) throw new StatementFileError('empty');
  return { csv, format: csv.delimiter === '\t' ? 'TSV' : 'CSV', mapping: null };
}

function table(format: string, rows: string[][]): LoadedStatement {
  const csv = fromRows(rows);
  if (csv.rows.length === 0) throw new StatementFileError('empty');
  return { csv, format, mapping: null };
}

// ── OFX ─────────────────────────────────────────────────────────────────────

const unescapeXml = (v: string) =>
  v
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&');

/** NAME and MEMO together when they say different things; one of them otherwise. */
function joinDescription(...parts: string[]): string {
  const out: string[] = [];
  for (const raw of parts) {
    const p = raw.replace(/\s+/g, ' ').trim();
    if (!p) continue;
    const lower = p.toLowerCase();
    const i = out.findIndex((o) => o.toLowerCase().includes(lower) || lower.includes(o.toLowerCase()));
    if (i < 0) out.push(p);
    else if (p.length > out[i]!.length) out[i] = p;
  }
  return out.join(' - ');
}

/** OFX 1.x (SGML, unclosed tags) and 2.x (XML): one entry per STMTTRN. */
export function parseOfx(text: string): RawEntry[] {
  const blocks = text.split(/<STMTTRN>/i).slice(1);
  return blocks.map((raw) => {
    const body = raw.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0]!;
    const fields: Record<string, string> = {};
    for (const m of body.matchAll(/<([A-Za-z0-9.]+)>([^<\r\n]*)/g)) {
      const name = m[1]!.toUpperCase();
      const value = unescapeXml(m[2]!.trim());
      if (value && fields[name] === undefined) fields[name] = value;
    }
    return {
      date: (fields.DTPOSTED ?? fields.DTUSER ?? '').slice(0, 8),
      amount: fields.TRNAMT ?? '',
      description: joinDescription(fields.NAME ?? fields.PAYEE ?? '', fields.MEMO ?? ''),
      id: fields.FITID ?? '',
    };
  });
}

// ── QIF ─────────────────────────────────────────────────────────────────────

/** Quicken Interchange Format: one field per line (D date, T/U amount, P payee, M memo, N number), `^` ends a record. */
export function parseQif(text: string): RawEntry[] {
  const entries: RawEntry[] = [];
  let cur: Record<string, string> = {};
  let inTransactions = true;
  const flush = () => {
    if (inTransactions && cur.D && (cur.T || cur.U)) {
      entries.push({ date: cur.D.replace(/\s/g, '').replace("'", '/'), amount: cur.T ?? cur.U ?? '', description: joinDescription(cur.P ?? '', cur.M ?? ''), id: '' });
    }
    cur = {};
  };
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (line.startsWith('!')) {
      flush();
      const kind = line.slice(1).toLowerCase();
      // Account lists, categories, classes and memorized items are not transactions.
      inTransactions = kind.startsWith('type:') && !/type:(cat|class|memorized|prices|security|invst)/.test(kind);
      continue;
    }
    if (line.startsWith('^')) {
      flush();
      continue;
    }
    const code = line[0]!;
    // Split lines (S, E, $) belong to the parent amount already.
    if ('DTUPMN'.includes(code) && cur[code] === undefined) cur[code] = line.slice(1).trim();
  }
  flush();
  return entries;
}

// ── CAMT (ISO 20022) ────────────────────────────────────────────────────────

const byTag = (el: Element | Document, name: string) => Array.from(el.getElementsByTagNameNS('*', name));
const firstText = (el: Element, ...path: string[]): string => {
  let cur: Element | undefined = el;
  for (const name of path) {
    cur = cur ? byTag(cur, name)[0] : undefined;
    if (!cur) return '';
  }
  return cur?.textContent?.trim() ?? '';
};

/** Booked entries (Ntry) of a CAMT.053/052/054; pending ones (PDNG) are left out. */
export function parseCamt(text: string): RawEntry[] {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new StatementFileError('unknown');
  return byTag(doc, 'Ntry')
    .filter((e) => !/^PDNG|^INFO/i.test(firstText(e, 'Sts')))
    .map((e) => {
      const amount = firstText(e, 'Amt');
      const debit = /DBIT/i.test(firstText(e, 'CdtDbtInd'));
      const tx = byTag(e, 'TxDtls')[0];
      const party = tx
        ? debit
          ? firstText(tx, 'RltdPties', 'Cdtr', 'Nm')
          : firstText(tx, 'RltdPties', 'Dbtr', 'Nm')
        : '';
      const remittance = tx ? byTag(tx, 'Ustrd').map((u) => u.textContent?.trim() ?? '').join(' ') : '';
      const date = firstText(e, 'BookgDt', 'Dt') || firstText(e, 'BookgDt', 'DtTm') || firstText(e, 'ValDt', 'Dt') || firstText(e, 'ValDt', 'DtTm');
      return {
        date: date.slice(0, 10),
        amount: debit ? `-${amount}` : amount,
        description: joinDescription(party, remittance, firstText(e, 'AddtlNtryInf')),
        id: firstText(e, 'AcctSvcrRef') || firstText(e, 'NtryRef') || (tx ? firstText(tx, 'Refs', 'AcctSvcrRef') : ''),
      };
    });
}

// ── MT940 ───────────────────────────────────────────────────────────────────

/** SWIFT MT940/942: `:61:` holds date, sign and amount; the `:86:` after it, the description. */
export function parseMt940(text: string): RawEntry[] {
  const entries: RawEntry[] = [];
  // Tags start a line with :NN: or :NNa:; continuation lines belong to the previous tag.
  const fields: Array<{ tag: string; value: string }> = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^:(\d{2}[A-Z]?):(.*)$/);
    if (m) fields.push({ tag: m[1]!, value: m[2]! });
    else if (fields.length && line.trim() !== '-' && !line.startsWith('{') && !line.startsWith('}')) fields[fields.length - 1]!.value += `\n${line}`;
  }
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i]!;
    if (f.tag !== '61') continue;
    const first = f.value.split('\n')[0]!;
    const m = first.match(/^(\d{2})(\d{2})(\d{2})(\d{4})?(R?[CD])([A-Z])?(\d+,\d*)([A-Z]\w{3})?(.*)$/);
    if (!m) continue;
    const sign = m[5] === 'D' || m[5] === 'RC' ? '-' : '';
    const next = fields[i + 1];
    const info = next?.tag === '86' ? next.value.replace(/\?\d{2}/g, ' ').replace(/\n/g, '') : '';
    const ref = (m[9] ?? '').split('//');
    entries.push({
      date: `20${m[1]}-${m[2]}-${m[3]}`,
      amount: `${sign}${m[7]}`,
      description: joinDescription(info || f.value.split('\n').slice(1).join(' ')),
      id: (ref[1] ?? '').trim() || '',
    });
  }
  return entries;
}

// ── Spreadsheets ────────────────────────────────────────────────────────────

/** Minimal ZIP reader (central directory + deflate via DecompressionStream). */
async function unzip(bytes: Uint8Array): Promise<Map<string, () => Promise<string>>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new StatementFileError('unknown');
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const files = new Map<string, () => Promise<string>>();
  const utf8 = new TextDecoder();
  for (let n = 0; n < count && view.getUint32(p, true) === 0x02014b50; n++) {
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const name = utf8.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    files.set(name, async () => {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.subarray(start, start + size);
      if (method === 0) return utf8.decode(data);
      if (method !== 8) throw new StatementFileError('unknown');
      const stream = new Blob([data.slice()]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Response(stream).text();
    });
  }
  return files;
}

const xml = (text: string) => new DOMParser().parseFromString(text, 'application/xml');

async function readZipSpreadsheet(bytes: Uint8Array): Promise<LoadedStatement> {
  const files = await unzip(bytes);
  if (files.has('content.xml')) return table('ODS', readOds(await files.get('content.xml')!()));
  if (!files.has('xl/workbook.xml')) throw new StatementFileError('unknown');
  return table('Excel', await readXlsx(files));
}

/** Column index from a cell reference ("C12" → 2). */
const colIndex = (ref: string) => {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

/** Excel serial day → YYYY-MM-DD (1900 date system; the 1904 one is flagged in the workbook). */
const serialDate = (serial: number, date1904: boolean) => {
  const ms = Math.round((serial - (date1904 ? 24107 : 25569)) * 86400000);
  return new Date(ms).toISOString().slice(0, 10);
};

const BUILTIN_DATE_FORMATS = new Set([14, 15, 16, 17, 22, 27, 30, 36, 45, 46, 47, 50, 57]);

async function readXlsx(files: Map<string, () => Promise<string>>): Promise<string[][]> {
  const workbook = xml(await files.get('xl/workbook.xml')!());
  const date1904 = byTag(workbook, 'workbookPr')[0]?.getAttribute('date1904') === '1' || byTag(workbook, 'workbookPr')[0]?.getAttribute('date1904') === 'true';
  // First sheet, through the workbook relationships.
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const firstSheet = byTag(workbook, 'sheet')[0];
  const relId = firstSheet?.getAttribute('r:id') ?? firstSheet?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
  if (relId && files.has('xl/_rels/workbook.xml.rels')) {
    const rels = xml(await files.get('xl/_rels/workbook.xml.rels')!());
    const target = byTag(rels, 'Relationship').find((r) => r.getAttribute('Id') === relId)?.getAttribute('Target');
    if (target) sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  }
  if (!files.has(sheetPath)) throw new StatementFileError('unknown');

  const shared = files.has('xl/sharedStrings.xml')
    ? byTag(xml(await files.get('xl/sharedStrings.xml')!()), 'si').map((si) =>
        byTag(si, 't')
          .filter((t) => t.parentElement?.localName !== 'rPh')
          .map((t) => t.textContent ?? '')
          .join('')
      )
    : [];

  // Which cell styles are dates: built-in date formats or custom ones with day/month/year codes.
  const dateStyles = new Set<number>();
  if (files.has('xl/styles.xml')) {
    const styles = xml(await files.get('xl/styles.xml')!());
    const custom = new Map(byTag(styles, 'numFmt').map((f) => [Number(f.getAttribute('numFmtId')), f.getAttribute('formatCode') ?? '']));
    const xfs = byTag(styles, 'cellXfs')[0];
    (xfs ? Array.from(xfs.children).filter((c) => c.localName === 'xf') : []).forEach((xf, i) => {
      const id = Number(xf.getAttribute('numFmtId') ?? 0);
      const code = (custom.get(id) ?? '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
      if (BUILTIN_DATE_FORMATS.has(id) || /[dy]|m{3,}/i.test(code) || (/m/i.test(code) && /[dy]/i.test(code))) dateStyles.add(i);
    });
  }

  const sheet = xml(await files.get(sheetPath)!());
  return byTag(sheet, 'row').map((row) => {
    const out: string[] = [];
    let next = 0;
    for (const c of Array.from(row.children).filter((x) => x.localName === 'c')) {
      const ref = c.getAttribute('r');
      const col = ref ? colIndex(ref) : next;
      next = col + 1;
      const type = c.getAttribute('t');
      const v = Array.from(c.children).find((x) => x.localName === 'v')?.textContent ?? '';
      let value: string;
      if (type === 's') value = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') value = byTag(c, 't').map((t) => t.textContent ?? '').join('');
      else if (type === 'b') value = v === '1' ? 'TRUE' : 'FALSE';
      else if ((type === null || type === 'n') && v !== '' && dateStyles.has(Number(c.getAttribute('s') ?? -1))) value = serialDate(Number(v), date1904);
      else value = v;
      while (out.length < col) out.push('');
      out[col] = value;
    }
    return out;
  });
}

/** OpenDocument spreadsheet: first table; dates come as ISO in office:date-value. */
function readOds(content: string): string[][] {
  const doc = xml(content);
  const first = byTag(doc, 'table')[0];
  if (!first) return [];
  const rows: string[][] = [];
  for (const row of byTag(first, 'table-row')) {
    const out: string[] = [];
    for (const cell of Array.from(row.children).filter((c) => c.localName === 'table-cell' || c.localName === 'covered-table-cell')) {
      const repeat = Math.min(Number(cell.getAttribute('table:number-columns-repeated') ?? 1), 64);
      const kind = cell.getAttribute('office:value-type');
      const value =
        kind === 'date'
          ? (cell.getAttribute('office:date-value') ?? '').slice(0, 10)
          : kind === 'float' || kind === 'currency' || kind === 'percentage'
            ? (cell.getAttribute('office:value') ?? '')
            : byTag(cell, 'p').map((p) => p.textContent ?? '').join(' ');
      for (let i = 0; i < repeat; i++) out.push(value);
    }
    // Repeated rows are the blank tail of the sheet: one copy is enough.
    rows.push(out);
  }
  return rows;
}

/** "XML Spreadsheet 2003" (some bank exports saved as .xls). */
function readXml2003(text: string): string[][] {
  const doc = xml(text);
  const first = byTag(doc, 'Table')[0];
  if (!first) return [];
  return byTag(first, 'Row').map((row) => {
    const out: string[] = [];
    for (const cell of byTag(row, 'Cell')) {
      const index = cell.getAttribute('ss:Index');
      if (index) while (out.length < Number(index) - 1) out.push('');
      const data = byTag(cell, 'Data')[0];
      const type = data?.getAttribute('ss:Type');
      const value = data?.textContent ?? '';
      out.push(type === 'DateTime' ? value.slice(0, 10) : value);
    }
    return out;
  });
}

/** HTML page with a table (Itaú, Caixa and others export this as ".xls"): the largest table. */
function readHtmlTable(text: string): string[][] {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const tables = Array.from(doc.querySelectorAll('table'));
  // Nested layout tables: prefer the one with most rows of its own.
  const own = (t: HTMLTableElement) => Array.from(t.rows);
  const best = tables.sort((a, b) => own(b).length - own(a).length)[0];
  if (!best) return [];
  return own(best).map((tr) => Array.from(tr.cells).map((td) => (td.textContent ?? '').replace(/\s+/g, ' ').trim()));
}
