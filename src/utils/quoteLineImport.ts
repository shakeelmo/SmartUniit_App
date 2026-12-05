import { QuoteLineItem } from '../types/quotation';

const UNIT_MAP: Record<string, string> = {
  piece: 'piece',
  pcs: 'piece',
  pc: 'piece',
  nos: 'piece',
  no: 'piece',
  ea: 'piece',
  each: 'piece',
  hour: 'hour',
  hr: 'hour',
  hrs: 'hour',
  hours: 'hour',
  day: 'day',
  days: 'day',
  week: 'week',
  weeks: 'week',
  month: 'month',
  months: 'month',
  year: 'year',
  years: 'year',
  kg: 'kg',
  kilogram: 'kg',
  m: 'm',
  meter: 'm',
  metre: 'm',
  mtr: 'm',
  m2: 'm2',
  sqm: 'm2',
  'm²': 'm2',
  m3: 'm3',
  'm³': 'm3',
  liter: 'liter',
  litre: 'liter',
  l: 'liter',
  set: 'set',
  sets: 'set',
  package: 'package',
  pkg: 'package',
  service: 'service',
};

export function normalizeQuoteUnit(raw: string): { unit: string; customUnit: string } {
  const value = (raw || '').trim();
  if (!value) return { unit: 'piece', customUnit: '' };
  const key = value.toLowerCase().replace(/\s+/g, '');
  if (UNIT_MAP[key]) return { unit: UNIT_MAP[key], customUnit: '' };
  return { unit: 'custom', customUnit: value };
}

function parseNumber(value: string): number {
  const cleaned = String(value || '').replace(/sar/ig, '').replace(/,/g, '').trim();
  if (!cleaned) return 0;
  const amount = Number(cleaned);
  return Number.isFinite(amount) ? amount : 0;
}

function splitRow(line: string): string[] {
  if (line.includes('\t')) return line.split('\t').map((cell) => cell.trim());
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (const character of line) {
    if (character === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (character === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += character;
  }
  cells.push(current.trim());
  return cells;
}

function columnIndex(header: string[], patterns: RegExp[]): number {
  return header.findIndex((cell) => patterns.some((pattern) => pattern.test(cell)));
}

export function parseQuoteSpreadsheet(text: string): QuoteLineItem[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  if (!lines.length) return [];

  let rows = lines.map(splitRow).filter((row) => row.some((cell) => cell));
  if (!rows.length) return [];

  const header = rows[0].map((cell) => cell.toLowerCase());
  const hasHeader = header.some((cell) => /desc|item|qty|quantity|price|unit|code|sku/.test(cell));
  let codeIndex = 0;
  let descriptionIndex = 1;
  let quantityIndex = 2;
  let unitIndex = 3;
  let priceIndex = 4;

  if (hasHeader) {
    codeIndex = columnIndex(header, [/code|sku|part|^item$/]);
    descriptionIndex = columnIndex(header, [/desc|description|particular|^name$/]);
    quantityIndex = columnIndex(header, [/qty|quantity|qnty/]);
    unitIndex = columnIndex(header, [/^unit$|uom/]);
    priceIndex = columnIndex(header, [/price|rate/]);
    rows = rows.slice(1);
  } else {
    const width = Math.max(...rows.map((row) => row.length));
    if (width <= 3) {
      codeIndex = -1;
      descriptionIndex = 0;
      quantityIndex = 1;
      unitIndex = -1;
      priceIndex = 2;
    } else if (width === 4) {
      codeIndex = -1;
      descriptionIndex = 0;
      quantityIndex = 1;
      unitIndex = 2;
      priceIndex = 3;
    }
  }

  const cell = (row: string[], index: number) => (index >= 0 && index < row.length ? row[index] : '');
  const stamp = Date.now();

  return rows.flatMap((row, index) => {
    const description = cell(row, descriptionIndex) || (codeIndex === -1 ? '' : cell(row, 1));
    if (!description) return [];
    const quantity = parseNumber(cell(row, quantityIndex)) || 1;
    const unitPrice = parseNumber(cell(row, priceIndex));
    const { unit, customUnit } = normalizeQuoteUnit(cell(row, unitIndex));
    return [{
      id: `import-${stamp}-${index}`,
      serviceId: '',
      itemCode: cell(row, codeIndex),
      name: description,
      nameAr: '',
      description,
      descriptionAr: '',
      quantity,
      unit,
      customUnit,
      itemDiscountType: 'fixed' as const,
      itemDiscountValue: 0,
      itemDiscountAmount: 0,
      unitPrice,
      total: Math.max(quantity * unitPrice, 0),
    }];
  });
}
