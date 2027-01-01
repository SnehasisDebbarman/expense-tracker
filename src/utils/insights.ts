import {localDate, monthRecords, total,categoryTotals, type RecordKind} from './finance.ts';
type Row={date:string;amount:number;notes:string;category:string;kind?:RecordKind};
export function spendingInsights(rows:Row[],now=new Date()){
  const current=monthRecords(rows,now.getFullYear(),now.getMonth(),'expense');
  const prev=new Date(now.getFullYear(),now.getMonth()-1,1);
  const previous=monthRecords(rows,prev.getFullYear(),prev.getMonth(),'expense');
  const day=now.getDate(), cutoff=localDate(new Date(prev.getFullYear(),prev.getMonth(),Math.min(day,new Date(prev.getFullYear(),prev.getMonth()+1,0).getDate())));
  const currentToDate=total(current.filter(r=>r.date<=localDate(now)));
  const lastToDate=total(previous.filter(r=>r.date<=cutoff));
  const top=Object.entries(categoryTotals(current)).sort((a,b)=>b[1]-a[1])[0];
  const buckets=new Map<string,Row[]>();
  for(const r of rows){
    if((r.kind??'expense')!=='expense'||!r.notes.trim()||r.notes==='Bank transaction'||r.notes==='Receipt'||r.amount<=0||r.date>localDate(now))continue;
    const key=r.notes.trim().toLowerCase().replace(/\s+/g,' ');
    const list=buckets.get(key)??[];list.push(r);buckets.set(key,list);
  }
  const recurring=[];
  for(const list of buckets.values()){
    const sorted=[...list].sort((a,b)=>b.date.localeCompare(a.date));
    const latest=sorted[0];const a=new Date(latest.date+'T00:00:00Z').getTime();
    if((new Date(localDate(now)+'T00:00:00Z').getTime()-a)/86400000>62)continue;
    const prior=sorted.find(r=>{const gap=(a-new Date(r.date+'T00:00:00Z').getTime())/86400000;return gap>=25&&gap<=35&&Math.abs(r.amount-latest.amount)<=Math.max(1,latest.amount*0.05);});
    if(prior)recurring.push({name:latest.notes,amount:latest.amount,last:latest.date});
  }
  return {spent:total(current),currentToDate,lastToDate,percent:lastToDate>0&&previous.length?Math.round((currentToDate-lastToDate)/lastToDate*100):null,top,recurring:recurring.sort((a,b)=>b.amount-a.amount).slice(0,8)};
}
