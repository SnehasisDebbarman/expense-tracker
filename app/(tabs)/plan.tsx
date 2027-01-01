import React,{useCallback,useMemo,useState} from 'react';
import {Alert,Pressable,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Text} from 'react-native-paper';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {useFocusEffect} from 'expo-router';
import {listGoals,listBills,saveGoal,saveBill,contributeGoal,markBillPaid,deleteGoal,deleteBill} from '@/src/db/expenses';
import {parsePaise,validDate,daysUntil,goalProgress,type SavingsGoal,type RecurringBill} from '@/src/utils/planning';
import {parseDate} from '@/src/utils/finance';
import {money,useDesign} from '@/src/ui/design';

type Draft={type:'goal'|'bill'|'contribution';id?:number;name:string;amount:string;saved:string;date:string;anchor?:number;originalDue?:string};
const blank=(type:'goal'|'bill'):Draft=>({type,name:'',amount:'',saved:'0',date:''});
const fmt=(v:string)=>parseDate(v).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
const rupees=(n:number)=>money(n/100);
export default function PlanScreen(){
 const p=useDesign();const [mode,setMode]=useState<'goal'|'bill'>('goal'),[goals,setGoals]=useState<SavingsGoal[]>([]),[bills,setBills]=useState<RecurringBill[]>([]);
 const [form,setForm]=useState<Draft|null>(null),[error,setError]=useState(''),[feedback,setFeedback]=useState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false);
 const refresh=useCallback(async()=>{try{const [g,b]=await Promise.all([listGoals(),listBills()]);setGoals(g);setBills(b);setReady(true);}catch{setError('Unable to load your plan.');}},[]);
 useFocusEffect(useCallback(()=>{void refresh();},[refresh]));
 const target=useMemo(()=>goals.reduce((n,g)=>n+g.targetPaise,0),[goals]);
 const saved=useMemo(()=>goals.reduce((n,g)=>n+g.savedPaise,0),[goals]);
 const monthTotal=bills.reduce((n,b)=>n+b.amountPaise,0);
 const upcoming=bills.filter(b=>daysUntil(b.nextDue)<=7).length;
 const open=(d:Draft)=>{setError('');setFeedback('');setForm(d);};
 const close=()=>{setForm(null);setError('');};
 const submit=async()=>{
  if(!form||busy)return;
  const amount=parsePaise(form.amount), savedAmount=parsePaise(form.saved,true);
  if(amount===null){setError('Enter a positive amount, with up to two decimal places.');return;}
  if(form.type!=='contribution'&&(!form.name.trim()||!validDate(form.date))){setError('Enter a name and a valid date in YYYY-MM-DD format.');return;}
  if(form.type==='goal'&&savedAmount===null){setError('Enter a valid starting balance (zero is allowed).');return;}
  setBusy(true);setError('');
  try{
   if(form.type==='goal')await saveGoal({id:form.id,name:form.name,targetPaise:amount,savedPaise:savedAmount!,dueDate:form.date});
   else if(form.type==='bill')await saveBill({id:form.id,name:form.name,amountPaise:amount,nextDue:form.date,anchorDay:form.originalDue===form.date&&form.anchor?form.anchor:Number(form.date.slice(8,10))});
   else if(form.id!==undefined)await contributeGoal(form.id,amount);
   setFeedback(form.type==='contribution'?'Contribution recorded.':form.type==='goal'?'Savings goal saved.':'Recurring bill saved.');setForm(null);await refresh();
  }catch{setError('Could not save. Check your values and try again.');}finally{setBusy(false);}
 };
 const remove=(label:string,fn:()=>Promise<void>)=>Alert.alert('Delete '+label+'?','This removes the planning record only. Existing transactions will not change.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>{fn().then(()=>{setFeedback('Planning record deleted.');return refresh();}).catch(()=>setError('Unable to delete record.'));}}]);
 const markPaid=(b:RecurringBill)=>Alert.alert('Mark this occurrence paid?','The next due date will advance one month. This does not move money or add an expense.',[{text:'Cancel',style:'cancel'},{text:'Confirm paid',onPress:()=>{markBillPaid(b).then(ok=>{setFeedback(ok?'Bill marked paid; next date updated.':'Bill already updated.');return refresh();}).catch(()=>setError('Could not update bill.'));}}]);
 const field=(label:string,value:string,onChange:(v:string)=>void,placeholder:string,keyboard:'default'|'decimal-pad'='default',limit=80)=><View style={{gap:5}}><Text style={{fontSize:11,color:p.muted,fontWeight:'800',letterSpacing:0.6}}>{label.toUpperCase()}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={p.muted} keyboardType={keyboard} maxLength={limit} style={[s.input,{color:p.ink,backgroundColor:p.bg,borderColor:p.line}]} /></View>;
 const button=(label:string,fn:()=>void,secondary=false,disabled=false)=><Pressable accessibilityRole="button" accessibilityLabel={label} onPress={fn} disabled={disabled} style={[s.button,{backgroundColor:secondary?p.soft:p.primary,opacity:disabled?0.5:1}]}><Text style={{color:secondary?p.primary:p.onPrimary,fontWeight:'800',fontSize:13}}>{label}</Text></Pressable>;
 if(form){
  const name=form.type==='contribution'?'Add contribution':form.type==='goal'?(form.id?'Edit savings goal':'New savings goal'):(form.id?'Edit recurring bill':'New recurring bill');
  return <SafeAreaView edges={['top','left','right']} style={{flex:1,backgroundColor:p.bg}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
   <View style={s.row}><Pressable accessibilityRole="button" accessibilityLabel="Cancel plan form" onPress={close} style={[s.circle,{backgroundColor:p.surface,borderColor:p.line}]}><Icon name="close" size={23} color={p.ink}/></Pressable><View style={{flex:1}}><Text style={{color:p.muted,fontSize:10,fontWeight:'800',letterSpacing:1.4}}>PLAN YOUR MONEY</Text><Text style={{color:p.ink,fontSize:24,fontWeight:'800'}}>{name}</Text></View></View>
   <View style={[s.hero,{backgroundColor:p.hero}]}><Icon name={form.type==='bill'?'calendar-clock':'flag-checkered'} size={30} color={p.accent}/><Text style={{fontSize:26,color:p.heroText,fontWeight:'800',marginTop:10}}>{form.name|| (form.type==='bill'?'Stay on schedule':'Make it happen.')}</Text><Text style={{color:'#D1E0D7',fontSize:12,marginTop:5}}>{form.type==='contribution'?'Record money you have already set aside.':'Set a clear amount and date.'}</Text></View>
   <View style={[s.card,{backgroundColor:p.surface,borderColor:p.line}]}>
   {form.type!=='contribution'?field('Name',form.name,v=>setForm(x=>x?{...x,name:v}:x),form.type==='goal'?'e.g. Home project':'e.g. Internet bill'):null}
   {field(form.type==='goal'?'Target amount':form.type==='bill'?'Monthly amount':'Contribution amount',form.amount,v=>setForm(x=>x?{...x,amount:v}:x),'₹0.00','decimal-pad',14)}
   {form.type==='goal'?field('Already saved',form.saved,v=>setForm(x=>x?{...x,saved:v}:x),'0.00','decimal-pad',14):null}
   {form.type!=='contribution'?field(form.type==='goal'?'Target date':'Next due date',form.date,v=>setForm(x=>x?{...x,date:v}:x),'YYYY-MM-DD','default',10):null}
   {error?<Text accessibilityRole="alert" style={{color:p.expense,fontSize:12}}>{error}</Text>:null}
   {button(busy?'Saving…':form.type==='goal'?'Save goal':form.type==='bill'?'Save bill':'Record contribution',()=>void submit(),false,busy)}
   </View>
   <Text style={{fontSize:12,color:p.muted,textAlign:'center'}}>Planning only. Your transaction balance is not changed, and no money is transferred.</Text>
  </ScrollView></SafeAreaView>;
 }
 return <SafeAreaView edges={['top','left','right']} style={{flex:1,backgroundColor:p.bg}}><ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
   <View style={s.row}><View style={{flex:1}}><Text style={{color:p.muted,fontSize:10,letterSpacing:1.5,fontWeight:'800'}}>MAKE TOMORROW EASIER</Text><Text style={{color:p.ink,fontWeight:'800',fontSize:29,letterSpacing:-1}}>Plan</Text></View><Icon name="calendar-check-outline" color={p.primary} size={31}/></View>
   <View style={[s.segment,{backgroundColor:p.soft}]}>{(['goal','bill'] as const).map(v=><Pressable accessibilityRole="button" accessibilityState={{selected:mode===v}} accessibilityLabel={v==='goal'?'Savings goals':'Recurring bills'} key={v} onPress={()=>{setMode(v);setFeedback('');setError('');}} style={[s.segmentButton,{backgroundColor:mode===v?p.surface:p.soft}]}><Icon name={v==='goal'?'flag-checkered':'calendar-clock'} color={mode===v?p.primary:p.muted} size={20}/><Text style={{fontWeight:'800',color:mode===v?p.ink:p.muted,fontSize:13}}>{v==='goal'?'Savings goals':'Recurring bills'}</Text></Pressable>)}</View>
   <View style={[s.hero,{backgroundColor:p.hero}]}>
     <View style={[s.row,{justifyContent:'space-between'}]}><Text style={{color:'#D1E0D7',fontSize:11,fontWeight:'800',letterSpacing:1.2}}>{mode==='goal'?'TOTAL SAVED TOWARD GOALS':'MONTHLY BILL COMMITMENTS'}</Text><Icon name={mode==='goal'?'flag-checkered':'calendar-clock'} color={p.accent} size={25}/></View>
     <Text numberOfLines={1} adjustsFontSizeToFit style={{fontSize:37,color:p.heroText,fontWeight:'800',letterSpacing:-1.4}}>{rupees(mode==='goal'?saved:monthTotal)}</Text>
     <Text style={{color:'#D1E0D7',fontSize:13}}>{mode==='goal'?'Across '+goals.length+' '+(goals.length===1?'goal':'goals')+' · '+rupees(target)+' target':upcoming+' '+(upcoming===1?'bill':'bills')+' due in 7 days or overdue'}</Text>
     {mode==='goal'?<View style={{height:9,borderRadius:8,backgroundColor:'#FFFFFF20',overflow:'hidden',marginTop:10}}><View style={{height:9,borderRadius:8,backgroundColor:p.accent,width:((target?Math.min(100,saved/target*100):0)+'%') as `${number}%`}}/></View>:null}
   </View>
   {button(mode==='goal'?'New savings goal':'New recurring bill',()=>open(blank(mode)),false,!ready)}
   {feedback?<Text accessibilityRole="alert" style={{color:p.income,fontSize:13,fontWeight:'700'}}>{feedback}</Text>:null}
   {error?<Text accessibilityRole="alert" style={{color:p.expense,fontSize:13}}>{error}</Text>:null}
   {mode==='goal'&&goals.map(g=>{
     const progress=goalProgress(g);return <View key={g.id} style={[s.card,{backgroundColor:p.surface,borderColor:p.line}]}>
       <View style={s.row}><View style={[s.icon,{backgroundColor:p.soft}]}><Icon name="flag-checkered" color={p.primary} size={23}/></View><View style={{flex:1}}><Text numberOfLines={1} style={{color:p.ink,fontSize:17,fontWeight:'800'}}>{g.name}</Text><Text style={{color:p.muted,fontSize:11}}>Target · {fmt(g.dueDate)}</Text></View><Text style={{fontSize:18,color:p.primary,fontWeight:'800'}}>{progress.percent}%</Text></View>
       <Text style={{fontWeight:'800',color:p.ink,fontSize:22}}>{rupees(g.savedPaise)} <Text style={{color:p.muted,fontSize:12,fontWeight:'600'}}>of {rupees(g.targetPaise)}</Text></Text>
       <View style={{height:9,borderRadius:8,backgroundColor:p.soft,overflow:'hidden'}}><View style={{height:9,backgroundColor:p.primary,borderRadius:8,width:(progress.percent+'%') as `${number}%`}}/></View>
       <View style={s.row}><View style={{flex:1}}><Text style={{color:p.muted,fontSize:11}}>Remaining</Text><Text style={{color:p.ink,fontWeight:'800'}}>{rupees(progress.remaining)}</Text></View><View style={{flex:1}}><Text style={{color:p.muted,fontSize:11}}>Monthly target</Text><Text style={{color:p.ink,fontWeight:'800'}}>{progress.remaining===0?'Complete':progress.days<0?'Past due':rupees(progress.monthlyPaise)}</Text></View></View>
       <View style={s.row}><View style={{flex:1}}>{button('Add contribution',()=>open({type:'contribution',id:g.id,name:g.name,amount:'',saved:'0',date:g.dueDate}))}</View><Pressable accessibilityRole="button" accessibilityLabel={'Edit '+g.name} onPress={()=>open({type:'goal',id:g.id,name:g.name,amount:String(g.targetPaise/100),saved:String(g.savedPaise/100),date:g.dueDate})} style={[s.circle,{backgroundColor:p.soft,borderColor:p.line}]}><Icon name="pencil-outline" size={20} color={p.primary}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel={'Delete '+g.name} onPress={()=>remove(g.name,()=>deleteGoal(g.id))} style={[s.circle,{backgroundColor:p.surface,borderColor:p.line}]}><Icon name="trash-can-outline" size={20} color={p.expense}/></Pressable></View>
     </View>;
   })}
   {mode==='bill'&&bills.map(b=>{
     const days=daysUntil(b.nextDue),tag=days<0?Math.abs(days)+'d overdue':days===0?'Due today':days===1?'Due tomorrow':'Due in '+days+' days';
     return <View key={b.id} style={[s.card,{backgroundColor:p.surface,borderColor:days<0?p.expense:p.line}]}>
      <View style={s.row}><View style={[s.icon,{backgroundColor:p.soft}]}><Icon name="calendar-clock" color={p.primary} size={23}/></View><View style={{flex:1}}><Text style={{color:p.ink,fontSize:17,fontWeight:'800'}}>{b.name}</Text><Text style={{color:p.muted,fontSize:11}}>Monthly · day {b.anchorDay}</Text></View><Text style={{fontSize:18,fontWeight:'800',color:p.ink}}>{rupees(b.amountPaise)}</Text></View>
      <View style={[s.row,{justifyContent:'space-between'}]}><Text style={{fontSize:12,color:p.muted}}>Next · {fmt(b.nextDue)}</Text><Text style={{fontSize:12,color:days<=7?p.expense:p.primary,fontWeight:'800'}}>{tag}</Text></View>
      {b.lastPaid?<Text style={{fontSize:11,color:p.muted}}>Last marked paid · {fmt(b.lastPaid)}</Text>:null}
      <View style={s.row}><View style={{flex:1}}>{button('Mark paid',()=>markPaid(b))}</View><Pressable accessibilityRole="button" accessibilityLabel={'Edit '+b.name} onPress={()=>open({type:'bill',id:b.id,name:b.name,amount:String(b.amountPaise/100),saved:'0',date:b.nextDue,originalDue:b.nextDue,anchor:b.anchorDay})} style={[s.circle,{backgroundColor:p.soft,borderColor:p.line}]}><Icon name="pencil-outline" size={20} color={p.primary}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel={'Delete '+b.name} onPress={()=>remove(b.name,()=>deleteBill(b.id))} style={[s.circle,{backgroundColor:p.surface,borderColor:p.line}]}><Icon name="trash-can-outline" size={20} color={p.expense}/></Pressable></View>
     </View>;
   })}
   {(mode==='goal'?goals.length===0:bills.length===0)?<View style={[s.card,{backgroundColor:p.surface,borderColor:p.line,alignItems:'center',paddingVertical:27}]}><Icon name={mode==='goal'?'flag-outline':'calendar-outline'} size={35} color={p.muted}/><Text style={{color:p.ink,fontSize:15,fontWeight:'800'}}>{mode==='goal'?'No savings goals yet':'No recurring bills yet'}</Text><Text style={{color:p.muted,fontSize:12,textAlign:'center'}}>{mode==='goal'?'Give your next big purchase a target.':'Add recurring commitments to see upcoming due dates.'}</Text></View>:null}
   <Text style={{color:p.muted,fontSize:11,lineHeight:16,textAlign:'center'}}>{mode==='goal'?'Monthly target includes the current month through the target month.': 'Bill tracking is a manual schedule, not a payment or automatic expense.'} All planning data stays on this device.</Text>
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({body:{padding:18,gap:14,paddingBottom:30},row:{flexDirection:'row',alignItems:'center',gap:10},segment:{flexDirection:'row',padding:4,borderRadius:17,gap:5},segmentButton:{flex:1,alignItems:'center',justifyContent:'center',flexDirection:'row',padding:10,gap:6,borderRadius:14},hero:{borderRadius:25,padding:19,gap:7},card:{borderRadius:22,borderWidth:1,padding:16,gap:12},button:{borderRadius:15,padding:13,alignItems:'center',justifyContent:'center',minHeight:44},icon:{width:43,height:43,borderRadius:15,alignItems:'center',justifyContent:'center'},circle:{width:44,height:44,borderWidth:1,borderRadius:15,alignItems:'center',justifyContent:'center'},input:{borderRadius:14,borderWidth:1,padding:12,fontSize:15}});
