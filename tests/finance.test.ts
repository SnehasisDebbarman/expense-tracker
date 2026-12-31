import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthRecords, total, categoryTotals, parseLegacyDate, localDate, parseDate, csvCell } from '../src/utils/finance.ts';
const rows = [{date:'2026-12-01',category:'Food',amount:0.1},{date:'2026-12-03',category:'Food',amount:0.2},{date:'2025-12-03',category:'Food',amount:900},{date:'2026-12-03',category:'Salary',amount:12345,kind:'income' as const},{date:'2026-11-30',category:'Bills',amount:1000}];
test('month + year + kind isolate matching transactions',()=>{assert.equal(monthRecords(rows,2026,11,'expense').length,2);assert.equal(monthRecords(rows,2026,11,'income').length,1)});
test('money totals sum in paise',()=>{assert.equal(total(monthRecords(rows,2026,11,'expense')),0.3);assert.deepEqual(categoryTotals(monthRecords(rows,2026,11,'expense')),{Food:0.3})});
test('legacy dates migrate consistently',()=>{assert.equal(parseLegacyDate('1 March 2023'),'2023-03-01');assert.equal(parseLegacyDate('2024-02-29T10:11:12Z'),'2024-02-29');assert.equal(parseLegacyDate('31 February 2023'),null);assert.equal(parseLegacyDate('bad'),null)});
test('local date round trip',()=>{assert.equal(localDate(parseDate('2026-01-01')),'2026-01-01')});
test('CSV escapes comma, newline and quotes; blocks formulas',()=>{assert.equal(csvCell('a,"b"\nc'),'"a,""b""\nc"');assert.equal(csvCell('=1+1'),'"\'=1+1"');assert.equal(csvCell(12.5),'12.5')});
