import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyzeScan,possibleDuplicate,suggestCategory} from '../src/utils/smartScan.ts';
const now=new Date(2027,0,1);
test('bank debit chooses spent amount, never available balance',()=>{
 const [r]=analyzeScan('INR 1,250.50 debited from your A/c XX1234 to Swiggy on 31-12-2026 via UPI. Avl Bal INR 55,000.00','message',[],now);
 assert.equal(r.amount,1250.50);assert.equal(r.kind,'expense');assert.equal(r.category,'Food');assert.equal(r.date,'2026-12-31');assert.equal(r.payment,'UPI');assert.equal(r.notes,'Swiggy');
});
test('recognizes credit and INR Indian digit grouping',()=>{
 const [r]=analyzeScan('Your account is credited with INR 1,40,000.00 on 01-Jan-27 towards Salary','message',[],now);
 assert.equal(r.amount,140000);assert.equal(r.kind,'income');assert.equal(r.category,'Salary');assert.equal(r.date,'2027-01-01');
});
test('rejects OTP, failed, pending, reminders, credit card repayments and balance-only alerts',()=>{
 for(const text of ['OTP 123456 for payment INR 1000','Transaction failed: INR 250 debited','INR 500 will be debited tomorrow','Payment due INR 4000','Credit card bill paid INR 900','Available balance INR 5000','INR 200 not debited','INR 1200 available credit limit']) assert.equal(analyzeScan(text,'message',[],now).length,0,text);
});
test('receipt favors grand total, supports OCR separate lines, flags default date',()=>{
 const [r]=analyzeScan('COFFEE SHOP\nSubtotal 200.00\nTax total 10.00\nGrand Total\nRs. 210.00\nPaid by card','receipt',[],now);
 assert.equal(r.amount,210);assert.equal(r.category,'Food');assert.equal(r.dateEstimated,true);assert.equal(r.date,'2027-01-01');assert.equal(r.payment,'Card');
 assert.equal(analyzeScan('Shop\nTotal 100\nTotal 300','receipt',[],now).length,0);
});
test('batch import separates distinct messages and checks duplicate amounts/dates',()=>{
 const result=analyzeScan('Rs 700 debited to Amazon on 01/01/2027\n\nINR 800 credited on 01/01/2027','message',[],now);
 assert.equal(result.length,2);assert.equal(result[0].amount,700);assert.equal(result[1].kind,'income');
 assert.equal(possibleDuplicate(result[0],[{...result[0]}]),true);
 assert.equal(possibleDuplicate(result[0],[{...result[0],kind:'income'}]),false);
});
test('local classifier learns from prior corrected category and ignores unrelated records',()=>{
 const history=[{notes:'Amazon Marketplace',category:'Gifts',amount:450,date:'2026-12-30',kind:'expense' as const}];
 assert.deepEqual(suggestCategory('Amazon Marketplace',history,'expense'),{category:'Gifts',learned:true});
 assert.deepEqual(suggestCategory('Unknown merchant',history,'expense'),{category:'Other',learned:false});
});
test('invalid date is flagged rather than normalized; account numbers omitted',()=>{
 const [r]=analyzeScan('INR 25 spent at Test Merchant on 31/02/2026 using card XX1234','message',[],now);
 assert.equal(r.dateEstimated,true);assert.equal(r.notes,'Test Merchant');
});
