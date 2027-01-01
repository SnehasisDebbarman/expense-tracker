import {test} from 'node:test';import assert from 'node:assert/strict';import {spendingInsights} from '../src/utils/insights.ts';
test('compares like-for-like days and identifies probable recurring charges',()=>{
 const data=[
  {date:'2026-12-03',amount:299,category:'Bills',notes:'YouTube'},
  {date:'2027-01-03',amount:299,category:'Bills',notes:'YouTube'},
  {date:'2026-12-25',amount:1200,category:'Food',notes:'Cafe'},
  {date:'2027-01-02',amount:301,category:'Food',notes:'Cafe'},
  {date:'2027-01-04',amount:2000,category:'Other',notes:'Salary',kind:'income' as const},
 ];const r=spendingInsights(data,new Date(2027,0,5));assert.equal(r.spent,600);assert.equal(r.lastToDate,299);assert.equal(r.percent,101);assert.equal(r.recurring[0].name,'YouTube');assert.equal(r.recurring.length,1);
});
