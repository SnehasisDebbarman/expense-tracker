import {localDate,type RecordKind} from './finance.ts';
export const MAX_PAISE=99_999_999_999;
export type SavingsGoal={id:number;name:string;targetPaise:number;savedPaise:number;dueDate:string};
export type RecurringBill={id:number;name:string;amountPaise:number;nextDue:string;anchorDay:number;lastPaid:string|null};
export function parsePaise(input:string,allowZero=false):number|null {
  const clean=input.trim();
  if(!/^\d+(?:\.\d{1,2})?$/.test(clean))return null;
  const [rupees,decimals='']=clean.split('.');
  const n=Number(rupees)*100+Number(decimals.padEnd(2,'0'));
  return Number.isSafeInteger(n)&&n<=MAX_PAISE&&(allowZero?n>=0:n>0)?n:null;
}
export function validDate(value:string):boolean {
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if(!m)return false;
  const [y,mo,d]=m.slice(1).map(Number);
  if(y<1900||y>2199)return false;
  const date=new Date(Date.UTC(y,mo-1,d));
  return date.getUTCFullYear()===y&&date.getUTCMonth()===mo-1&&date.getUTCDate()===d;
}
const parts=(v:string)=>v.split('-').map(Number);
export function daysUntil(due:string,today=localDate()):number {
  if(!validDate(due)||!validDate(today))return 0;
  const epoch=(v:string)=>{const [y,m,d]=parts(v);return Date.UTC(y,m-1,d);};
  return Math.round((epoch(due)-epoch(today))/86400000);
}
export function nextMonthlyDue(current:string,anchorDay:number):string {
  if(!validDate(current)||!Number.isInteger(anchorDay)||anchorDay<1||anchorDay>31)throw new Error('Invalid monthly date');
  const [y,m]=parts(current);
  const next=new Date(Date.UTC(y,m,1));
  const year=next.getUTCFullYear(),month=next.getUTCMonth();
  const days=new Date(Date.UTC(year,month+1,0)).getUTCDate();
  const value=year+'-'+String(month+1).padStart(2,'0')+'-'+String(Math.min(days,anchorDay)).padStart(2,'0');
  if(!validDate(value))throw new Error('Next date out of range');
  return value;
}
export function goalProgress(g:Pick<SavingsGoal,'targetPaise'|'savedPaise'|'dueDate'>,today=localDate()){
  const remaining=Math.max(0,g.targetPaise-g.savedPaise);
  const [dy,dm]=parts(g.dueDate),[ty,tm]=parts(today);
  const months=Math.max(1,(dy-ty)*12+dm-tm+1);
  return {remaining,percent:g.targetPaise>0?Math.min(100,Math.round(g.savedPaise/g.targetPaise*100)):0,monthlyPaise:Math.ceil(remaining/months),days:daysUntil(g.dueDate,today),months};
}
export type LedgerFilter={query:string;kind:'all'|RecordKind;month:string;category:string;sort:'newest'|'largest'};
type LedgerRow={id?:number;date:string;notes:string;category:string;payment?:string;kind?:RecordKind;amount:number};
export function filterLedger<T extends LedgerRow>(rows:T[],filter:LedgerFilter):T[]{
  const q=filter.query.toLowerCase().trim(),words=q.split(/\s+/).filter(Boolean);
  return rows.filter(r=>{
    if(filter.kind!=='all'&&(r.kind??'expense')!==filter.kind)return false;
    if(filter.month&&!r.date.startsWith(filter.month+'-'))return false;
    if(filter.category&&r.category!==filter.category)return false;
    const fields=[r.notes,r.category,r.payment??'',r.date,String(r.amount),r.amount.toFixed(2),r.kind??'expense'].join(' ').toLowerCase();
    return words.every(w=>fields.includes(w));
  }).sort((a,b)=>(filter.sort==='largest'?b.amount-a.amount:0)||b.date.localeCompare(a.date)||(b.id??0)-(a.id??0));
}
