import {localDate, type RecordKind} from './finance.ts';

export type ScanSource = 'message' | 'receipt';
export type Suggestion = { amount: number; date: string; kind: RecordKind; category: string; payment: string; notes: string; source: ScanSource; dateEstimated: boolean; learned: boolean };
type History = {amount:number;date:string;kind?:RecordKind;notes:string;category:string};
const vocabulary: Record<string, RegExp> = {
  Food: /\b(swiggy|zomato|blinkit|zepto|restaurant|cafe|café|coffee|pizza|food|grocery|groceries|bigbasket|dominos|kfc|bakery)\b/i,
  Travel: /\b(uber|ola|rapido|irctc|railway|train|flight|hotel|petrol|fuel|metro|toll|makemytrip|indigo|airbnb|parking)\b/i,
  Bills: /\b(airtel|jio|vodafone|electricity|insurance|premium|recharge|broadband|rent|emi|subscription|netflix|youtube)\b/i,
  Shopping: /\b(amazon|flipkart|myntra|ajio|meesho|shopping|store|mart|retail|shop)\b/i,
  Health: /\b(pharmacy|hospital|doctor|medical|medicine|clinic|apollo|healthcare)\b/i,
  Gifts: /\b(gift|flowers|florist|bouquet)\b/i
};
const tokens=(s:string)=>new Set(s.toLowerCase().match(/[a-z]{3,}/g)?.filter(w=>!['payment','bank','transfer','receipt','transaction','imported','the','for','from','via','upi','card','cash','paid','total'].includes(w))??[]);
// Instance-based local learning: use an exact or strong token-overlap match in the user's existing notes.
// The most recent matching corrected transaction wins. No raw SMS or image training corpus is retained.
export function suggestCategory(note:string, history:History[], kind:RecordKind): {category:string;learned:boolean} {
  const target=tokens(note);
  if (target.size) {
    let best:History|undefined, score=0;
    for (const row of history) {
      if ((row.kind??'expense')!==kind || !row.category) continue;
      const previous=tokens(row.notes), overlap=[...target].filter(t=>previous.has(t)).length;
      const similarity=overlap/Math.max(target.size,previous.size,1);
      if (similarity>=0.65 && similarity>score) {best=row;score=similarity;}
    }
    if (best) return {category:best.category,learned:true};
  }
  if (kind==='income') return {category:/\b(salary|payroll|wages)\b/i.test(note)?'Salary':'Other',learned:false};
  return {category:Object.keys(vocabulary).find(c=>vocabulary[c].test(note))??'Other',learned:false};
}
const digits='(?:\\d{1,3}(?:,\\d{2})*,\\d{3}|\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d{1,2})?';
const currency='(?:₹|INR\\b|Rs\\.?\\s*)';
const moneyPattern=new RegExp(currency+'\\s*('+digits+')(?![\\d.,])','gi');
const positive=(s:string)=>{const n=Number(s.replace(/,/g,''));return Number.isFinite(n)&&n>0&&n<=999999999.99? Math.round(n*100)/100:0;};
const debit=/\b(debited|spent|paid|withdrawn|sent|purchased|deducted|transferred\s+to|payment\s+of)\b/i;
const credit=/\b(credited|received|deposited|refund(?:ed)?|cashback|salary\s+credited)\b/i;
const noise=/\b(otp|one[- ]time password|verification code|do not share|transaction (?:failed|declined|unsuccessful|reversed)|payment (?:failed|declined|due|reminder)|amount due|minimum due|not (?:debited|credited)|will be (?:debited|credited)|scheduled (?:debit|payment)|autopay mandate|credit card bill (?:paid|payment)|card payment received)\b/i;
function dateFrom(text:string, now:Date):{date:string;dateEstimated:boolean} {
  const iso=/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/.exec(text);
  const indian=/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2}|\d{2})\b/.exec(text);
  const words=/\b(\d{1,2})[- ](Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[- ,]+(20\d{2}|\d{2})\b/i.exec(text);
  let y:number|undefined,m:number|undefined,d:number|undefined;
  if (iso) [y,m,d]=iso.slice(1).map(Number);
  else if (words){d=Number(words[1]);m=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(words[2].slice(0,3).toLowerCase())+1;y=Number(words[3]);}
  else if(indian){d=Number(indian[1]);m=Number(indian[2]);y=Number(indian[3]);}
  if(y!==undefined&&m!==undefined&&d!==undefined){if(y<100)y+=2000;const dt=new Date(y,m-1,d);if(dt.getFullYear()===y&&dt.getMonth()===m-1&&dt.getDate()===d)return {date:localDate(dt),dateEstimated:false};}
  return {date:localDate(now),dateEstimated:true};
}
function merchantFrom(text:string, source:ScanSource):string {
  if(source==='receipt'){
    const first=text.split(/\n/).map(x=>x.trim()).find(x=>/[a-z]{3}/i.test(x)&&!/^\s*(invoice|tax invoice|receipt|date|bill no|gstin|total|subtotal|thank you)\b/i.test(x));
    if(first) return first.replace(/\b[\d*X]{4,}\b/gi,'').slice(0,80).trim()||'Receipt';
    return 'Receipt';
  }
  const match=/\b(?:at|to|from|towards|by)\s+([a-z][a-z0-9 &.'_-]{1,75}?)(?=\s+(?:on|via|using|ref|txn|upi ref|avl|available|balance|a\/c|account|card no)\b|[;,\n]|$)/i.exec(text);
  let merchant=match?.[1]?.trim()??'';
  if(/^(?:your|a\/c|account|bank|card|upi|inr|rs)\b/i.test(merchant)) merchant='';
  // Never store reference/account numbers, UPI addresses or the original alert in the note.
  merchant=merchant.replace(/\b[\d*X]{4,}\b/gi,'').trim();
  if(merchant) return merchant;
  if(/\bsalary\b/i.test(text))return 'Salary';
  if(/\brefund\b/i.test(text))return 'Refund';
  const matchBrand=Object.values(vocabulary).map(r=>text.match(r)?.[0]).find(Boolean);
  return matchBrand??'Bank transaction';
}
function paymentFrom(text:string):string {
  return /\bupi\b|@(?:ok|ybl|ibl|paytm)/i.test(text)?'UPI':/\b(card|credit card|debit card|visa|mastercard|rupay)\b/i.test(text)?'Card':/\b(cash|withdrawn)\b/i.test(text)?'Cash':/\b(neft|imps|rtgs|account|a\/c|bank|transfer)\b/i.test(text)?'Bank transfer':'Other';
}
function messageAmount(text:string): {amount:number;kind:RecordKind}|null {
  if(noise.test(text))return null;
  const matches=[...text.matchAll(moneyPattern)];
  const candidates=matches.map((match,i)=>{
    const pos=match.index??0, before=text.slice(Math.max(0,pos-78),pos), after=text.slice(pos+match[0].length,pos+match[0].length+78);
    if(/(?:avl\.?\s*(?:bal|balance)|available\s+(?:bal|balance)|balance|limit|outstanding)\s*[:=.-]?\s*$/i.test(before))return null;
    const dirs=[...before.matchAll(new RegExp(debit.source+'|'+credit.source,'gi'))].map(m=>({term:m[0],distance:before.length-(m.index??0)-m[0].length}));
    const next=new RegExp('^\\s*(?:(?:has been|was|is|successfully)\\s+)?('+debit.source+'|'+credit.source+')','i').exec(after);
    if(next)dirs.push({term:next[1],distance:0});
    const direction=dirs.sort((a,b)=>a.distance-b.distance)[0];
    if(!direction||direction.distance>60)return null;
    const amount=positive(match[1]);
    return amount?{amount,kind:(credit.test(direction.term)?'income':'expense') as RecordKind,distance:direction.distance,i}:null;
  }).filter((x):x is NonNullable<typeof x>=>x!==null).sort((a,b)=>a.distance-b.distance||a.i-b.i);
  if(!candidates.length)return null;
  if(candidates.length>1&&candidates[0].distance===candidates[1].distance&&candidates[0].amount!==candidates[1].amount)return null;
  return {amount:candidates[0].amount,kind:candidates[0].kind};
}
function receiptAmount(text:string):number {
  const lines=text.split('\n').map(l=>l.trim()).filter(Boolean);
  const scored:{amount:number;rank:number}[]=[];
  lines.forEach((line,i)=>{
    if(/\b(sub\s*total|tax total|total tax|discount|change|saving|balance due|items|quantity)\b/i.test(line))return;
    const label=/\b(grand\s*total|net\s*(?:total|amount)|amount\s*paid|total\s*(?:paid|amount|payable)|amount\s*(?:payable|due)|total)\b/i.exec(line);
    if(!label)return;
    const tail=line.slice((label.index??0)+label[0].length).trim();
    const raw=tail||lines[i+1]||'';
    const m=new RegExp('^(?:[:=.-]\\s*)?(?:'+currency+'\\s*)?('+digits+')\\s*(?:INR|Rs\\.?)?\\s*$','i').exec(raw);
    if(!m)return;
    const amount=positive(m[1]);if(amount)scored.push({amount,rank:/grand|net|paid/i.test(label[0])?3:/payable|amount/i.test(label[0])?2:1});
  });
  scored.sort((a,b)=>b.rank-a.rank);
  return scored.length&&!(scored.length>1&&scored[0].rank===scored[1].rank&&scored[0].amount!==scored[1].amount)?scored[0].amount:0;
}
export function analyzeScan(text:string,source:ScanSource,history:History[]=[],now=new Date()):Suggestion[]{
  const clean=text.trim().slice(0,30000);
  if(!clean)return [];
  const chunks=source==='receipt'?[clean]:clean.split(/\n\s*\n/).flatMap(block=>{
    const lines=block.split('\n').filter(x=>x.trim());
    // Preserve wrapped single SMS; split separate messages with independent currency & transaction cues.
    return lines.filter(l=>messageAmount(l)!==null).length>1?lines:[block];
  });
  const output:Suggestion[]=[];
  for(const chunk of chunks.slice(0,100)){
    const value=source==='message'?messageAmount(chunk):{amount:receiptAmount(chunk),kind:'expense' as const};
    if(!value?.amount)continue;
    const notes=merchantFrom(chunk,source);
    output.push({...value,...dateFrom(chunk,now),...suggestCategory(notes,history,value.kind),notes,payment:paymentFrom(chunk),source});
  }
  return output;
}
export function possibleDuplicate(candidate:Pick<Suggestion,'amount'|'date'|'kind'>,history:History[]):boolean {
  return history.some(r=>Math.round(r.amount*100)===Math.round(candidate.amount*100)&&r.date===candidate.date&&(r.kind??'expense')===candidate.kind);
}
