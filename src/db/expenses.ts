import * as SQLite from 'expo-sqlite';
import { parseLegacyDate, type RecordKind } from '../utils/finance.ts';

export type Expense = { id?: number; date: string; category: string; amount: number; notes: string; payment?: string; kind?: RecordKind };
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
async function initialize() {
  const db = await SQLite.openDatabaseAsync('expenses.db');
  await db.execAsync(`CREATE TABLE IF NOT EXISTS expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT, category TEXT, amount REAL, notes TEXT, payment TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT 'expense', sms_source_id TEXT);
    CREATE TABLE IF NOT EXISTS legacy_import (legacy_id INTEGER PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(expenses)');
  if (!columns.some(c => c.name === 'payment')) await db.execAsync("ALTER TABLE expenses ADD COLUMN payment TEXT NOT NULL DEFAULT ''");
  if (!columns.some(c => c.name === 'kind')) await db.execAsync("ALTER TABLE expenses ADD COLUMN kind TEXT NOT NULL DEFAULT 'expense'");
  if (!columns.some(c => c.name === 'sms_source_id')) await db.execAsync("ALTER TABLE expenses ADD COLUMN sms_source_id TEXT");
  await db.execAsync('CREATE UNIQUE INDEX IF NOT EXISTS expenses_sms_source ON expenses(sms_source_id) WHERE sms_source_id IS NOT NULL');
  const legacy = await SQLite.openDatabaseAsync('db.db');
  try {
    const table = await legacy.getFirstAsync("SELECT name FROM sqlite_master WHERE type='table' AND name='items'");
    if (table) {
      const rows = await legacy.getAllAsync<{id:number; dateNow?:string; currentTime?:string; expenseName?:string; expenseCategory?:string; amount:string}>('SELECT * FROM items');
      for (const row of rows) {
        const date = parseLegacyDate(row.dateNow ?? '') ?? parseLegacyDate(row.currentTime ?? '');
        const amount = Number(row.amount);
        if (!date || String(row.amount).trim() === '' || !Number.isFinite(amount)) continue; // Original records remain untouched.
        await db.withTransactionAsync(async () => {
          const seen = await db.getFirstAsync('SELECT legacy_id FROM legacy_import WHERE legacy_id = ?', [row.id]);
          if (!seen) {
            await db.runAsync('INSERT INTO expenses (date,category,amount,notes,payment,kind) VALUES (?,?,?,?,?,?)', [date,row.expenseCategory || 'Other',amount,row.expenseName || '', '', 'expense']);
            await db.runAsync('INSERT INTO legacy_import (legacy_id) VALUES (?)', [row.id]);
          }
        });
      }
    }
  } finally { await legacy.closeAsync(); }
  return db;
}
function getDB() {
  if (!dbPromise) dbPromise = initialize().catch(error => { dbPromise = null; throw error; });
  return dbPromise;
}
export async function initDB() { await getDB(); }
export async function addExpense(expense: Expense, callback?: () => void) {
  const db = await getDB();
  await db.runAsync('INSERT INTO expenses (date,category,amount,notes,payment,kind) VALUES (?,?,?,?,?,?)', [expense.date,expense.category,expense.amount,expense.notes,expense.payment ?? '',expense.kind ?? 'expense']);
  callback?.();
}
// Single atomic insert prevents the same accepted suggestion from creating two records.
export async function addSmsExpense(expense: Expense, sourceId: string): Promise<boolean> {
  if(!sourceId || sourceId.length>100)throw new Error('Invalid SMS source');
  const result=await (await getDB()).runAsync('INSERT OR IGNORE INTO expenses (date,category,amount,notes,payment,kind,sms_source_id) VALUES (?,?,?,?,?,?,?)',[expense.date,expense.category,expense.amount,expense.notes,expense.payment??'',expense.kind??'expense',sourceId]);
  return result.changes>0;
}
export async function listExpenses() { return (await getDB()).getAllAsync<Expense>('SELECT * FROM expenses ORDER BY date DESC, id DESC'); }
export async function getAllExpenses(callback: (expenses: Expense[]) => void) { callback(await listExpenses()); }
export async function getExpenseById(id: number) { return (await (await getDB()).getFirstAsync<Expense>('SELECT * FROM expenses WHERE id = ?', [id])) ?? undefined; }
export async function updateExpense(expense: Expense) {
  if (expense.id === undefined) throw new Error('Expense id is required');
  await (await getDB()).runAsync('UPDATE expenses SET date=?, category=?, amount=?, notes=?, payment=?, kind=? WHERE id=?', [expense.date,expense.category,expense.amount,expense.notes,expense.payment ?? '',expense.kind ?? 'expense',expense.id]);
}
export async function deleteExpense(id: number) { await (await getDB()).runAsync('DELETE FROM expenses WHERE id=?', [id]); }
export async function deleteAllExpenses() {
  // Remove both current and legacy copies so migrated entries cannot reappear.
  const db = await getDB();
  const legacy = await SQLite.openDatabaseAsync('db.db');
  try {
    if (await legacy.getFirstAsync("SELECT name FROM sqlite_master WHERE type='table' AND name='items'")) await legacy.runAsync('DELETE FROM items');
    await db.withTransactionAsync(async () => { await db.runAsync('DELETE FROM expenses'); await db.runAsync('DELETE FROM legacy_import'); });
  } finally { await legacy.closeAsync(); }
}

export async function getMonthlyBudget():Promise<number> {
  const row=await (await getDB()).getFirstAsync<{value:string}>("SELECT value FROM app_settings WHERE key='monthly_budget'");
  const n=Number(row?.value??0);
  return Number.isFinite(n)&&n>0?n:0;
}
export async function setMonthlyBudget(amount:number) {
  if(!Number.isFinite(amount)||amount<0||amount>999999999.99)throw new Error('Invalid budget');
  await (await getDB()).runAsync("INSERT INTO app_settings(key,value) VALUES ('monthly_budget',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",[String(Math.round(amount*100)/100)]);
}
