import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import type { Expense } from '../db/expenses';
import { csvCell } from './finance';
export async function exportExpensesToCSV(data: Expense[]) {
  const csv = 'Date,Type,Category,Amount,Payment,Notes\n' + data.map(item => [item.date,item.kind ?? 'expense',item.category,item.amount,item.payment ?? '',item.notes].map(csvCell).join(',')).join('\n');
  if (!FileSystem.cacheDirectory || !(await Sharing.isAvailableAsync())) throw new Error('Sharing is unavailable on this device');
  const path = FileSystem.cacheDirectory + 'expenses.csv';
  await FileSystem.writeAsStringAsync(path, csv, { encoding: FileSystem.EncodingType.UTF8 });
  await Sharing.shareAsync(path, {mimeType:'text/csv',dialogTitle:'Export transactions'});
}
