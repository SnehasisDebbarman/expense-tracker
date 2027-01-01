import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, TextInput, View, Platform} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Text} from 'react-native-paper';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {useFocusEffect,useRouter} from 'expo-router';
import {requireOptionalNativeModule} from 'expo';
import {addExpense, listExpenses, type Expense} from '@/src/db/expenses';
import {globalEventEmitter} from '@/src/utils/EventEmitter';
import {analyzeScan, possibleDuplicate, type ScanSource, type Suggestion} from '@/src/utils/smartScan';
import {categoryStyle, money, useDesign} from '@/src/ui/design';
import CustomAddExpense from '@/src/components/CustomAddExpense';
import {autoSmsStatus,type AutoSmsStatus} from '@/src/utils/autoSms';

const native = Platform.OS==='android'?requireOptionalNativeModule<{scan(camera:boolean):Promise<string|null>}>('ExpenseSmartScan'):null;
export default function SmartScanScreen(){
  const p=useDesign(),router=useRouter();
  const [sms,setSms]=useState<AutoSmsStatus|null>(null);
  useFocusEffect(React.useCallback(()=>{let alive=true;autoSmsStatus().then(v=>{if(alive)setSms(v);}).catch(()=>{});return ()=>{alive=false;};},[]));
  const [history,setHistory]=useState<Expense[]>([]);
  const [source,setSource]=useState<ScanSource>('message'),[raw,setRaw]=useState(''),[busy,setBusy]=useState(false);
  const [results,setResults]=useState<Suggestion[]>([]),[selected,setSelected]=useState<number|null>(null);
  const [status,setStatus]=useState(''),[error,setError]=useState('');
  const [historyReady,setHistoryReady]=useState(false);
  useEffect(()=>{listExpenses().then(setHistory).catch(()=>setError('Unable to load transaction history.')).finally(()=>setHistoryReady(true));},[]);
  const close=()=>router.canGoBack()?router.back():router.replace('/');
  const analyze=(value:string, mode:ScanSource)=>{
    setError('');setStatus('');
    const found=analyzeScan(value,mode,history);
    setResults(found);
    if(!found.length)setError(mode==='receipt'?'No clear receipt total found. Check the text or enter the transaction manually.':'No clear completed INR transaction found. OTPs, failed or pending payments and balance-only messages are ignored.');
    else setStatus(found.length+' '+(found.length===1?'transaction':'transactions')+' detected. Review each before saving.');
  };
  const scan=async(camera:boolean)=>{
    if(!native){setError('Image scanning is available in the standalone Android build. You can still paste transaction text.');return;}
    setBusy(true);setError('');setStatus('');
    try{
      const value=await native.scan(camera);
      if(value!==null){const mode=analyzeScan(value,'message',history).length?'message':'receipt';setSource(mode);setRaw(value.slice(0,30000));analyze(value,mode);}
    }catch{setError('Unable to scan image. Try a sharper photo, or paste the text manually.');}
    finally{setBusy(false);}
  };
  const save=async(expense:Expense)=>{
    const latest=await listExpenses();
    if(possibleDuplicate({amount:expense.amount,date:expense.date,kind:expense.kind??'expense'},latest)){
      const proceed=await new Promise<boolean>(resolve=>Alert.alert('Possible duplicate','A transaction with the same date, amount and type already exists. Save another only if this is a separate transaction.',[{text:'Cancel',style:'cancel',onPress:()=>resolve(false)},{text:'Save another',onPress:()=>resolve(true)}],{cancelable:true,onDismiss:()=>resolve(false)}));
      if(!proceed)return;
    }
    await addExpense(expense);
    setHistory(old=>[expense,...old]);
    setResults(old=>old.filter((_,i)=>i!==selected));
    setSelected(null);setStatus('Transaction saved locally.');
    globalEventEmitter.emit('expenseAdded');
  };
  if(selected!==null&&results[selected]){
    const item=results[selected];
    return <CustomAddExpense key={selected} visible initialValues={{...item,kind:item.kind}} onClose={()=>setSelected(null)} onSubmit={save}/>;
  }
  const action=(name:string,icon:React.ComponentProps<typeof Icon>['name'],desc:string,onPress:()=>void,disabled=false)=><Pressable accessibilityRole="button" accessibilityLabel={name} disabled={disabled||busy} onPress={onPress} style={[s.action,{backgroundColor:p.surface,borderColor:p.line,opacity:disabled||busy?0.55:1}]}><View style={[s.icon,{backgroundColor:p.soft}]}><Icon name={icon} size={24} color={p.primary}/></View><View style={{flex:1}}><Text style={{fontSize:14,fontWeight:'800',color:p.ink}}>{name}</Text><Text style={{fontSize:11,color:p.muted,marginTop:3}}>{desc}</Text></View><Icon name="chevron-right" size={19} color={p.muted}/></Pressable>;
  return <SafeAreaView edges={['top','left','right','bottom']} style={{flex:1,backgroundColor:p.bg}}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      <View style={s.row}><Pressable accessibilityRole="button" accessibilityLabel="Close smart scan" onPress={close} style={[s.close,{backgroundColor:p.surface,borderColor:p.line}]}><Icon name="close" color={p.ink} size={22}/></Pressable><View style={{flex:1}}><Text style={{color:p.muted,fontSize:10,fontWeight:'800',letterSpacing:1.5}}>INTELLIGENT CAPTURE</Text><Text style={{fontWeight:'800',color:p.ink,fontSize:25}}>Smart scan</Text></View><Icon name="shield-lock-outline" color={p.primary} size={25}/></View>
      <View style={[s.hero,{backgroundColor:p.hero}]}>
        <View style={[s.heroIcon,{backgroundColor:'#FFFFFF15'}]}><Icon name="line-scan" color={p.accent} size={30}/></View>
        <Text style={{fontSize:22,fontWeight:'800',color:p.heroText,marginTop:12}}>Less typing. More clarity.</Text>
        <Text style={{color:'#D1E0D7',fontSize:13,marginTop:5}}>Capture spending from a receipt or bank alert. Review every suggestion before it becomes a transaction.</Text>
        <View style={[s.row,{marginTop:14,gap:6}]}><Icon name="lock-outline" size={15} color={p.accent}/><Text style={{color:p.accent,fontWeight:'700',fontSize:11}}>ON-DEVICE OCR · PRIVATE BY DESIGN</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Automatic SMS" onPress={()=>router.push('/auto-sms')} style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:'#FFFFFF15',borderRadius:14,padding:11,marginTop:13}}><Icon name="message-text-outline" size={19} color={p.accent}/><Text style={{color:p.heroText,fontWeight:'800',fontSize:12,flex:1}}>Automatic SMS</Text><Text style={{color:p.accent,fontSize:11,fontWeight:'700'}}>{sms?.enabled?(sms.pendingCount?sms.pendingCount+' pending':'Active'):'Opt in'}</Text><Icon name="chevron-right" color={p.accent} size={18}/></Pressable>
      </View>
      {action('Scan receipt','camera-outline','Photograph a paper bill',()=>scan(true),!native)}
      {action('Choose photo','image-outline','Receipt, payment or SMS screenshot',()=>scan(false),!native)}
      {busy?<View style={s.row}><ActivityIndicator color={p.primary}/><Text style={{color:p.muted}}>Reading image locally…</Text></View>:null}
      <View style={[s.card,{backgroundColor:p.surface,borderColor:p.line}]}>
        <View style={s.row}><Text style={{color:p.ink,fontWeight:'800',fontSize:16,flex:1}}>Import text</Text><Icon name="text-box-outline" size={22} color={p.primary}/></View>
        <Text style={{color:p.muted,fontSize:12}}>Paste bank SMS or receipt text. Separate multiple bank messages with a blank line. Nothing is saved automatically.</Text>
        <View style={[s.segment,{backgroundColor:p.soft}]}>{(['message','receipt'] as const).map(mode=><Pressable key={mode} accessibilityRole="button" accessibilityState={{selected:source===mode}} onPress={()=>{setSource(mode);setResults([]);setError('');setStatus('');}} style={{flex:1,alignItems:'center',backgroundColor:mode===source?p.surface:p.soft,padding:9,borderRadius:12}}><Text style={{fontWeight:'700',color:mode===source?p.ink:p.muted}}>{mode==='message'?'Bank message':'Receipt'}</Text></Pressable>)}</View>
        <TextInput accessibilityLabel="Transaction text" value={raw} onChangeText={v=>{setRaw(v);setResults([]);setStatus('');setError('');}} maxLength={30000} multiline textAlignVertical="top" placeholder={source==='message'?'Paste transaction alert here…':'Paste receipt text here…'} placeholderTextColor={p.muted} style={[s.input,{borderColor:p.line,color:p.ink,backgroundColor:p.bg}]}/>
        <View style={s.row}><Pressable accessibilityRole="button" accessibilityLabel="Clear text" onPress={()=>{setRaw('');setResults([]);setError('');setStatus('');}} style={{paddingVertical:10,paddingHorizontal:4}}><Text style={{color:p.muted,fontWeight:'700'}}>Clear</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Detect transactions" onPress={()=>analyze(raw,source)} disabled={!raw.trim()||busy||!historyReady} style={[s.primary,{backgroundColor:p.primary,opacity:!raw.trim()||busy||!historyReady?0.5:1}]}><Icon name="auto-fix" color={p.onPrimary} size={18}/><Text style={{fontWeight:'800',color:p.onPrimary}}>Detect transactions</Text></Pressable></View>
      </View>
      {status?<Text accessibilityRole="alert" style={{color:p.income,fontWeight:'700',fontSize:13}}>{status}</Text>:null}
      {error?<Text accessibilityRole="alert" style={{color:p.expense,fontSize:13}}>{error}</Text>:null}
      {results.map((r,i)=>{const meta=categoryStyle(r.category),duplicate=possibleDuplicate(r,history);return <Pressable key={i} accessibilityRole="button" accessibilityLabel={'Review '+money(r.amount)} onPress={()=>setSelected(i)} style={[s.card,{backgroundColor:p.surface,borderColor:duplicate?p.expense:p.line}]}>
        <View style={s.row}><View style={[s.icon,{backgroundColor:meta.color}]}><Icon name={meta.icon} size={23} color="#24332B"/></View><View style={{flex:1}}><Text numberOfLines={1} style={{color:p.ink,fontWeight:'800',fontSize:16}}>{r.notes}</Text><Text style={{color:p.muted,fontSize:11}}>{r.category} · {r.payment}{r.learned?' · Learned locally':''}</Text></View><Text style={{color:r.kind==='income'?p.income:p.ink,fontWeight:'800',fontSize:18}}>{r.kind==='income'?'+':'−'}{money(r.amount)}</Text></View>
        <Text style={{color:duplicate||r.dateEstimated?p.expense:p.muted,fontSize:12}}>{duplicate?'Possible duplicate · ':''}{r.dateEstimated?'Date not found; using today':r.date}</Text>
        <View style={[s.row,{justifyContent:'space-between'}]}><Text style={{color:p.muted,fontSize:11}}>Verify amount, date & type</Text><Text style={{color:p.primary,fontWeight:'800'}}>Review and save ›</Text></View>
      </Pressable>;})}
      <View style={[s.card,{backgroundColor:p.soft,borderColor:p.line}]}>
        <Text style={{color:p.ink,fontWeight:'800'}}>Learns from your categories</Text>
        <Text style={{color:p.muted,fontSize:12,lineHeight:18}}>When a merchant matches your previous transactions, the scanner uses the category you selected. Photos and pasted text are not stored in your transaction history; only reviewed fields are saved.</Text>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
const s=StyleSheet.create({
  content:{padding:18,paddingBottom:30,gap:12},
  row:{flexDirection:'row',alignItems:'center',gap:10},
  close:{width:44,height:44,borderWidth:1,borderRadius:16,alignItems:'center',justifyContent:'center'},
  hero:{borderRadius:24,padding:18},heroIcon:{width:50,height:50,borderRadius:16,alignItems:'center',justifyContent:'center'},
  action:{borderRadius:19,padding:12,borderWidth:1,flexDirection:'row',alignItems:'center',gap:12},
  icon:{width:44,height:44,borderRadius:14,alignItems:'center',justifyContent:'center'},
  card:{borderWidth:1,borderRadius:22,padding:15,gap:10},
  segment:{flexDirection:'row',borderRadius:15,padding:4,gap:4},
  input:{borderWidth:1,borderRadius:14,padding:12, minHeight:110,fontSize:14},
  primary:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,borderRadius:15,paddingVertical:12},
});
