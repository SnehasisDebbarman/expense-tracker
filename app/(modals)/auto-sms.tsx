import React,{useCallback,useState} from 'react';
import {Alert,AppState,Pressable,ScrollView,StyleSheet,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Text} from 'react-native-paper';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {useFocusEffect,useRouter} from 'expo-router';
import {autoSmsStatus,enableAutoSms,disableAutoSms,pendingAutoSms,acknowledgeAutoSms,type AutoSmsStatus,type PendingSms} from '@/src/utils/autoSms';
import {addSmsExpense,listExpenses,type Expense} from '@/src/db/expenses';
import {possibleDuplicate,suggestCategory} from '@/src/utils/smartScan';
import {globalEventEmitter} from '@/src/utils/EventEmitter';
import {money,categoryStyle,useDesign} from '@/src/ui/design';
import CustomAddExpense from '@/src/components/CustomAddExpense';

export default function AutoSmsScreen(){
 const p=useDesign(),router=useRouter();
 const [status,setStatus]=useState<AutoSmsStatus|null>(null),[pending,setPending]=useState<PendingSms[]>([]),[history,setHistory]=useState<Expense[]>([]);
 const [selected,setSelected]=useState<PendingSms|null>(null),[feedback,setFeedback]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const refresh=useCallback(async()=>{try{
   const [s,rows,records]=await Promise.all([autoSmsStatus(),pendingAutoSms(),listExpenses()]);
   setStatus(s);setPending(rows);setHistory(records);
 }catch{setError('Unable to load automatic detection.');}},[]);
 useFocusEffect(useCallback(()=>{
   void refresh();
   const poll=setInterval(()=>{if(AppState.currentState==='active')void refresh();},4000);
   const sub=AppState.addEventListener('change',v=>{if(v==='active')void refresh();});
   return ()=>{clearInterval(poll);sub.remove();};
 },[refresh]));
 const enable=async()=>{
   setBusy(true);setFeedback('');setError('');
   try{
     const enabled=await enableAutoSms();
     if(enabled)setFeedback('Automatic detection enabled');
     else setError('SMS receiving permission was denied or restricted by Android. You can still import messages manually.');
     await refresh();
   }catch{setError('Could not enable detection. Use manual import if Android restricts permission.');}
   finally{setBusy(false);}
 };
 const disable=()=>Alert.alert('Turn off automatic detection?','Unsaved suggestions and duplicate markers will be removed. Saved transactions stay in your tracker.',[{text:'Cancel',style:'cancel'},{text:'Turn off',style:'destructive',onPress:()=>{setBusy(true);disableAutoSms().then(()=>{setFeedback('Automatic detection off');setError('');return refresh();}).catch(()=>setError('Could not turn off detection.')).finally(()=>setBusy(false));}}]);
 const discard=async(row:PendingSms)=>{
   try{await acknowledgeAutoSms(row.id);setPending(v=>v.filter(r=>r.id!==row.id));setFeedback('Suggestion dismissed');}
   catch{setError('Could not dismiss the suggestion.');}
 };
 const save=async(expense:Expense)=>{
   if(!selected)return;
   const latest=await listExpenses();
   if(possibleDuplicate({amount:expense.amount,date:expense.date,kind:expense.kind??'expense'},latest)){
     const proceed=await new Promise<boolean>(resolve=>Alert.alert('Possible duplicate','A transaction with this date, amount and type already exists. Save only if it is a different transaction.',[{text:'Cancel',style:'cancel',onPress:()=>resolve(false)},{text:'Save another',onPress:()=>resolve(true)}],{cancelable:true,onDismiss:()=>resolve(false)}));
     if(!proceed)return;
   }
   const added=await addSmsExpense(expense,selected.id);
   setSelected(null);
   globalEventEmitter.emit('expenseAdded');
   try{await acknowledgeAutoSms(selected.id);setPending(v=>v.filter(x=>x.id!==selected.id));setFeedback(added?'Transaction saved locally.':'Transaction already saved.');}
   catch{setFeedback('Transaction saved. Suggestion could not be removed; reopening will not create a second copy.');}
   void refresh();
 };
 if(selected){
   const category=suggestCategory(selected.notes,history,selected.kind).category;
   return <CustomAddExpense key={selected.id} visible initialValues={{amount:selected.amount,kind:selected.kind,date:selected.date,category,payment:selected.payment,notes:selected.notes}} onClose={()=>setSelected(null)} onSubmit={save}/>;
 }
 const enabled=status?.enabled===true;
 const available=status?.supported===true;
 return <SafeAreaView edges={['top','left','right','bottom']} style={{flex:1,backgroundColor:p.bg}}><ScrollView contentContainerStyle={s.body}>
   <View style={s.row}><Pressable accessibilityRole="button" accessibilityLabel="Close automatic SMS" onPress={()=>router.back()} style={[s.close,{borderColor:p.line,backgroundColor:p.surface}]}><Icon name="close" size={24} color={p.ink}/></Pressable><View style={{flex:1}}><Text style={{color:p.muted,fontSize:10,fontWeight:'800',letterSpacing:1.5}}>INTELLIGENT CAPTURE</Text><Text style={{fontSize:24,fontWeight:'800',color:p.ink}}>Automatic SMS</Text></View><Icon name="shield-lock-outline" color={p.primary} size={26}/></View>
   <View style={[s.hero,{backgroundColor:p.hero}]}>
     <View style={[s.row,{justifyContent:'space-between'}]}><Icon name="message-text-outline" size={32} color={p.accent}/><View style={{backgroundColor:'#FFFFFF16',borderRadius:14,paddingHorizontal:12,paddingVertical:7}}><Text style={{color:p.accent,fontWeight:'800',fontSize:11}}>{enabled?'ACTIVE':'OFF'}</Text></View></View>
     <Text style={{fontSize:28,fontWeight:'800',color:p.heroText,marginTop:14}}>Spend less time tracking.</Text>
     <Text style={{color:'#D1E0D7',fontSize:13,lineHeight:20,marginTop:8}}>When a new bank SMS arrives, detect transaction details on your device and queue them for your review.</Text>
     <View style={[s.row,{marginTop:15}]}><Icon name="lock-outline" color={p.accent} size={16}/><Text style={{color:p.accent,fontWeight:'800',fontSize:11}}>LOCAL ONLY · NO INBOX HISTORY</Text></View>
   </View>
   <View style={[s.card,{backgroundColor:p.surface,borderColor:p.line}]}>
     <View style={s.row}><Icon name="bell-outline" size={24} color={p.primary}/><Text style={{color:p.ink,fontWeight:'800',fontSize:17,flex:1}}>Detect incoming bank alerts</Text></View>
     <Text style={{color:p.muted,fontSize:13,lineHeight:19}}>Optional Android SMS receiving permission. Filters service-sender alerts; ignores OTPs, personal senders and failed transactions. No historical inbox access, messages sent, or raw SMS retention. Nothing is added until you approve.</Text>
     {!available?<Text style={{color:p.muted,fontSize:12}}>Automatic receiving is unavailable in this build or on this device. Manual import is always available.</Text>:null}
     <Pressable accessibilityRole="button" accessibilityLabel={enabled?'Turn off automatic detection':'Enable automatic detection'} disabled={!available||busy} onPress={enabled?disable:enable} style={[s.primary,{backgroundColor:enabled?p.soft:p.primary,opacity:!available||busy?0.5:1}]}><Icon name={enabled?'pause-circle-outline':'check-circle-outline'} color={enabled?p.primary:p.onPrimary} size={20}/><Text style={{color:enabled?p.primary:p.onPrimary,fontWeight:'800'}}>{enabled?'Turn off automatic detection':'Enable automatic detection'}</Text></Pressable>
     {feedback?<Text accessibilityRole="alert" style={{color:p.income,fontSize:12,fontWeight:'700'}}>{feedback}</Text>:null}
     {error?<Text accessibilityRole="alert" style={{color:p.expense,fontSize:12}}>{error}</Text>:null}
   </View>
   <View style={[s.row,{justifyContent:'space-between'}]}><Text style={{color:p.ink,fontSize:20,fontWeight:'800'}}>Pending review</Text><Text accessibilityLabel={pending.length+' pending alerts'} style={{backgroundColor:p.soft,color:p.primary,fontWeight:'800',fontSize:13,paddingHorizontal:12,paddingVertical:6,borderRadius:12}}>{pending.length} pending</Text></View>
   {pending.length===0?<View style={[s.card,{backgroundColor:p.surface,borderColor:p.line,alignItems:'center',paddingVertical:24}]}><Icon name="inbox-outline" size={38} color={p.muted}/><Text style={{color:p.ink,fontWeight:'800',fontSize:15}}>No pending alerts</Text><Text style={{color:p.muted,textAlign:'center',fontSize:12}}>{enabled?'Completed bank messages will appear here.':'Enable detection to receive new bank SMS suggestions.'}</Text></View>:pending.map(row=>{
     const guess=suggestCategory(row.notes,history,row.kind),meta=categoryStyle(guess.category),dup=possibleDuplicate(row,history);
     return <View key={row.id} style={[s.card,{backgroundColor:p.surface,borderColor:dup?p.expense:p.line}]}>
       <View style={s.row}><View style={{backgroundColor:meta.color,width:44,height:44,borderRadius:14,alignItems:'center',justifyContent:'center'}}><Icon name={meta.icon} size={23} color="#24332B"/></View><View style={{flex:1}}><Text numberOfLines={1} style={{color:p.ink,fontSize:16,fontWeight:'800'}}>{row.notes}</Text><Text style={{color:p.muted,fontSize:11}}>{guess.category} · {row.payment}{guess.learned?' · Learned locally':''}</Text></View><Text style={{color:row.kind==='income'?p.income:p.ink,fontSize:18,fontWeight:'800'}}>{row.kind==='income'?'+':'−'}{money(row.amount)}</Text></View>
       <Text style={{color:dup||row.dateEstimated?p.expense:p.muted,fontSize:12}}>{dup?'Possible duplicate · ':''}{row.dateEstimated?'SMS received date: ':''}{row.date}</Text>
       <View style={s.row}><Pressable accessibilityRole="button" accessibilityLabel={'Dismiss '+money(row.amount)} onPress={()=>void discard(row)} style={{padding:10}}><Text style={{color:p.muted,fontWeight:'700'}}>Dismiss</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={'Review SMS '+money(row.amount)} onPress={()=>setSelected(row)} style={[s.primary,{flex:1,backgroundColor:p.primary}]}><Text style={{color:p.onPrimary,fontWeight:'800'}}>Review and save</Text><Icon name="chevron-right" size={19} color={p.onPrimary}/></Pressable></View>
     </View>;
   })}
   <Text style={{color:p.muted,fontSize:11,lineHeight:17}}>Up to 100 recent pending alerts are retained for 30 days; identical alerts are suppressed. Turning the feature off clears pending suggestions. Android may stop delivery when the app is force-stopped or permission is revoked.</Text>
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 body:{padding:18,gap:13,paddingBottom:30},row:{flexDirection:'row',alignItems:'center',gap:10},
 close:{width:44,height:44,borderRadius:16,borderWidth:1,justifyContent:'center',alignItems:'center'},
 hero:{borderRadius:25,padding:20},card:{padding:16,borderRadius:22,borderWidth:1,gap:12},
 primary:{flexDirection:'row',justifyContent:'center',alignItems:'center',gap:7,paddingVertical:13,paddingHorizontal:10,borderRadius:15}
});
