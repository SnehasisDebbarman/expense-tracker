import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parsePaise,validDate,nextMonthlyDue,daysUntil,goalProgress,filterLedger} from '../src/utils/planning.ts';
test('paise parsing is exact, bounded and rejects invalid inputs',()=>{
 assert.equal(parsePaise('1250.50'),125050);assert.equal(parsePaise('0.01'),1);assert.equal(parsePaise('0',true),0);
 for(const v of ['0','-1','1.111','Infinity','1e5','1000000000',''])assert.equal(parsePaise(v),null);
});
test('dates do not normalize invalid input; month anchor survives short months',()=>{
 assert.equal(validDate('2028-02-29'),true);assert.equal(validDate('2027-02-29'),false);assert.equal(validDate('2027-04-31'),false);
 assert.equal(nextMonthlyDue('2027-01-31',31),'2027-02-28');assert.equal(nextMonthlyDue('2027-02-28',31),'2027-03-31');assert.equal(nextMonthlyDue('2027-12-15',15),'2028-01-15');assert.equal(daysUntil('2027-02-01','2027-01-31'),1);
});
test('goal progress monthly contribution and overfunding',()=>{
 const r=goalProgress({targetPaise:20000000,savedPaise:2500000,dueDate:'2027-04-30'},'2027-01-01');
 assert.equal(r.remaining,17500000);assert.equal(r.monthlyPaise,4375000);assert.equal(r.percent,13);assert.equal(r.months,4);
 assert.equal(goalProgress({targetPaise:100,savedPaise:120,dueDate:'2027-01-02'},'2027-01-01').remaining,0);
});
test('ledger searches multiple terms and separates month, type, category and order',()=>{
 const rows=[{id:1,date:'2027-01-05',notes:'Cafe lunch',category:'Food',payment:'UPI',amount:200},{id:2,date:'2027-01-06',notes:'Cafe refund',category:'Food',payment:'Card',kind:'income' as const,amount:500},{id:3,date:'2026-12-05',notes:'Cafe dinner',category:'Food',payment:'UPI',amount:400},{id:4,date:'2027-01-01',notes:'Rent',category:'Bills',amount:5000}];
 const filter={query:'cafe upi',kind:'all' as const,month:'',category:'',sort:'largest' as const};
 assert.deepEqual(filterLedger(rows,filter).map(r=>r.id),[3,1]);
 assert.deepEqual(filterLedger(rows,{...filter,query:'',kind:'income',month:'2027-01',category:'Food'}).map(r=>r.id),[2]);
 assert.equal(filterLedger(rows,{...filter,query:'cafe',kind:'expense',month:'2027-01'}).length,1);
});
