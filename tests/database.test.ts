import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

const databases = new Map<string, DatabaseSync>();
function adapter(name: string) {
  if (!databases.has(name)) databases.set(name, new DatabaseSync(':memory:'));
  const db = databases.get(name)!;
  return {
    execAsync: async (sql: string) => db.exec(sql),
    runAsync: async (sql: string, params: (string | number)[] = []) => db.prepare(sql).run(...params),
    getFirstAsync: async (sql: string, params: (string | number)[] = []) => db.prepare(sql).get(...params) ?? null,
    getAllAsync: async (sql: string, params: (string | number)[] = []) => db.prepare(sql).all(...params),
    withTransactionAsync: async (callback: () => Promise<void>) => { db.exec('BEGIN'); try { await callback(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } },
    closeAsync: async () => {},
  };
}
mock.module('expo-sqlite',{namedExports:{openDatabaseAsync:async (name:string)=>adapter(name)}});
test('upgrade migrates legacy and existing rows once, preserves originals, and supports CRUD/reset', async () => {
  const old = adapter('db.db');
  await old.execAsync("CREATE TABLE items (id INTEGER PRIMARY KEY, expenseName TEXT, expenseCategory TEXT, amount TEXT, dateNow TEXT, currentTime TEXT); INSERT INTO items VALUES (1,'Bus','Transport','42.50','1 March 2023',''),(2,'Bad','Other','NaN','2 March 2023','');");
  const modern = adapter('expenses.db');
  await modern.execAsync("CREATE TABLE expenses(id INTEGER PRIMARY KEY AUTOINCREMENT,date TEXT,category TEXT,amount REAL,notes TEXT); INSERT INTO expenses(date,category,amount,notes) VALUES ('2025-01-01','Food',100,'Existing');");
  const db = await import('../src/db/expenses.ts');
  await Promise.all([db.initDB(),db.initDB()]);
  let rows = await db.listExpenses();
  assert.equal(rows.length,2);
  assert.equal(rows.find(r=>r.notes==='Bus')?.amount,42.5);
  assert.equal(rows.find(r=>r.notes==='Bus')?.date,'2023-03-01');
  assert.equal(rows.find(r=>r.notes==='Existing')?.kind,'expense');
  assert.equal((await old.getAllAsync('SELECT * FROM items')).length,2);
  assert.equal(await db.getMonthlyBudget(),0);
  await db.setMonthlyBudget(40000); assert.equal(await db.getMonthlyBudget(),40000);
  await db.addExpense({date:'2026-12-03',category:'Salary',amount:1234.56,notes:'Synthetic',kind:'income',payment:'Card'});
  rows = await db.listExpenses();
  const income=rows.find(r=>r.kind==='income')!;
  assert.equal(income.payment,'Card');
  await db.updateExpense({...income,amount:999});
  assert.equal((await db.getExpenseById(income.id!))?.amount,999);
  await db.deleteExpense(income.id!);
  assert.equal((await db.listExpenses()).length,2);
  const sample={date:'2026-12-03',category:'Food',amount:321.45,notes:'Synthetic alert',kind:'expense' as const,payment:'UPI'};
  assert.equal(await db.addSmsExpense(sample,'sample-queue-id'),true);
  assert.equal(await db.addSmsExpense(sample,'sample-queue-id'),false);
  assert.equal((await db.listExpenses()).length,3);
  await db.deleteAllExpenses();
  assert.equal((await db.listExpenses()).length,0);
  assert.equal((await old.getAllAsync('SELECT * FROM items')).length,0);
});
