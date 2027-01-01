export type RecordKind = 'expense' | 'income';
export type FinancialRecord = { date: string; category: string; amount: number; kind?: RecordKind };

export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function parseDate(value: string): Date {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}
export function monthRecords<T extends FinancialRecord>(records: T[], year: number, month: number, kind: RecordKind): T[] {
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
  return records.filter(record => record.date.startsWith(prefix) && (record.kind ?? 'expense') === kind);
}
export function total(records: FinancialRecord[]): number {
  return records.reduce((sum, record) => sum + Math.round(record.amount * 100), 0) / 100;
}
export function categoryTotals(records: FinancialRecord[]): Record<string, number> {
  const sums = new Map<string, number>();
  for (const record of records) sums.set(record.category, (sums.get(record.category) ?? 0) + Math.round(record.amount * 100));
  return Object.fromEntries([...sums].map(([key, value]) => [key, value / 100]));
}
export function parseLegacyDate(value: string): string | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const words = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(value.trim());
  if (!words) return null;
  const month = ['january','february','march','april','may','june','july','august','september','october','november','december'].indexOf(words[2].toLowerCase());
  if (month < 0) return null;
  const date = new Date(Number(words[3]), month, Number(words[1]));
  if (date.getMonth() !== month || date.getDate() !== Number(words[1])) return null;
  return localDate(date);
}
export function csvCell(value: string | number): string {
  if (typeof value === 'number') return String(value);
  // Guard against spreadsheet formula injection in user-entered fields.
  const safe = /^[\s]*[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return '"' + safe.replace(/"/g, '""') + '"';
}
