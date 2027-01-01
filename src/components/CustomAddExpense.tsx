import React, {useState} from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Calendar} from 'react-native-calendars';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {Menu, Text} from 'react-native-paper';
import {localDate, parseDate, type RecordKind} from '../utils/finance';
import {categoryMeta, categoryStyle, useDesign} from '@/src/ui/design';

const payments = [{label:'Cash',icon:'cash'},{label:'Card',icon:'credit-card-outline'},{label:'UPI',icon:'qrcode'},{label:'Bank transfer',icon:'bank-transfer'},{label:'Other',icon:'wallet-outline'}] as const;
interface FormValue {amount:number;category:string;payment:string;date:string;notes:string;kind:RecordKind}
interface Props {visible:boolean;onClose:()=>void;onSubmit:(expense:FormValue)=>void|Promise<void>;initialValues?:Partial<FormValue>;onDelete?:()=>void}

export default function CustomAddExpense({onClose,onSubmit,initialValues,onDelete}:Props) {
  const p=useDesign();
  const [category,setCategory]=useState(initialValues?.category??'Shopping');
  const [payment,setPayment]=useState(initialValues?.payment??'Cash');
  const [categoryMenu,setCategoryMenu]=useState(false),[paymentMenu,setPaymentMenu]=useState(false);
  const [amount,setAmount]=useState(initialValues?.amount?String(initialValues.amount):'');
  const [comment,setComment]=useState(initialValues?.notes??'');
  const [date,setDate]=useState(initialValues?.date?parseDate(initialValues.date):new Date());
  const [datePicker,setDatePicker]=useState(false),[error,setError]=useState(''),[saving,setSaving]=useState(false);
  const [kind,setKind]=useState<RecordKind>(initialValues?.kind??'expense');
  const key=(value:string)=>setAmount(old=>{
    if(value==='del')return old.slice(0,-1);
    if(value==='.'&&old.includes('.'))return old;
    if(old.length>=12||(old.includes('.')&&old.split('.')[1].length>=2))return old;
    return old+value;
  });
  const save=async()=>{
    if(saving)return;setError('');
    const value=Number(amount);
    if(!Number.isFinite(value)||value<=0){setError('Please enter a valid amount.');return;}
    setSaving(true);
    try {await onSubmit({amount:Math.round(value*100)/100,category,payment,date:localDate(date),notes:comment,kind});}
    catch{setError('Unable to save. Please try again.');}
    finally{setSaving(false);}
  };
  const field=(label:string,value:string,icon:React.ComponentProps<typeof Icon>['name'],onPress:()=>void)=><Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label+': '+value} style={[s.field,{backgroundColor:p.surface,borderColor:p.line}]}><Icon name={icon} size={20} color={p.primary}/><View style={{flex:1,minWidth:0}}><Text style={{color:p.muted,fontSize:10,fontWeight:'600'}}>{label}</Text><Text numberOfLines={1} style={{color:p.ink,fontWeight:'700',fontSize:13,marginTop:2}}>{value}</Text></View><Icon name="chevron-down" size={15} color={p.muted}/></Pressable>;
  return <SafeAreaView edges={['top','left','right','bottom']} style={{flex:1,backgroundColor:p.bg}}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
      <View style={s.header}><Pressable accessibilityLabel="Cancel" accessibilityRole="button" onPress={onClose} style={[s.circle,{backgroundColor:p.surface,borderColor:p.line}]}><Icon name="close" size={23} color={p.ink}/></Pressable><View style={{flex:1}}><Text style={{fontSize:10,fontWeight:'700',letterSpacing:1.4,color:p.muted}}>TRANSACTIONS</Text><Text style={{fontSize:23,fontWeight:'800',color:p.ink}}>{onDelete?'Edit transaction':initialValues?'Review transaction':'New transaction'}</Text></View>{onDelete?<Pressable accessibilityLabel="Delete transaction" accessibilityRole="button" style={[s.circle,{backgroundColor:p.surface,borderColor:p.line}]} onPress={onDelete}><Icon name="trash-can-outline" size={22} color={p.expense}/></Pressable>:null}</View>
      <View style={[s.segment,{backgroundColor:p.soft}]}>
        {(['expense','income'] as const).map(v=><Pressable accessibilityRole="button" accessibilityState={{selected:kind===v}} key={v} onPress={()=>setKind(v)} style={[s.segmentItem,kind===v&&{backgroundColor:p.surface}]}><Icon name={v==='expense'?'arrow-top-right':'arrow-bottom-left'} color={kind===v?p.primary:p.muted} size={17}/><Text style={{fontWeight:'700',color:kind===v?p.ink:p.muted}}>{v==='expense'?'Expense':'Income'}</Text></Pressable>)}
      </View>
      <View style={[s.amountCard,{backgroundColor:p.hero}]}><View style={s.orb}/><Text style={{color:'#D1E0D7',fontSize:11,fontWeight:'700',letterSpacing:1.3}}>ENTER AMOUNT</Text><Text numberOfLines={1} adjustsFontSizeToFit style={{color:p.heroText,fontSize:47,fontWeight:'800',letterSpacing:-2,marginTop:5}}>₹{amount||'0.00'}</Text><Text style={{color:p.accent,fontSize:11}}>INR  ·  Indian rupee</Text></View>
      <View style={s.fields}>
        <View style={{flex:1}}><Menu visible={categoryMenu} onDismiss={()=>setCategoryMenu(false)} anchor={field('CATEGORY',category,categoryStyle(category).icon,()=>setCategoryMenu(true))}>{Object.keys(categoryMeta).map(name=><Menu.Item key={name} title={name} leadingIcon={categoryStyle(name).icon} onPress={()=>{setCategory(name);setCategoryMenu(false);}}/>)}</Menu></View>
        <View style={{flex:1}}><Menu visible={paymentMenu} onDismiss={()=>setPaymentMenu(false)} anchor={field('PAYMENT',payment,payments.find(x=>x.label===payment)?.icon??'wallet-outline',()=>setPaymentMenu(true))}>{payments.map(x=><Menu.Item key={x.label} title={x.label} leadingIcon={x.icon} onPress={()=>{setPayment(x.label);setPaymentMenu(false);}}/>)}</Menu></View>
      </View>
      {field('DATE',date.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}),'calendar-month-outline',()=>setDatePicker(true))}
      <View style={[s.note,{backgroundColor:p.surface,borderColor:p.line}]}><Icon name="note-text-outline" size={20} color={p.muted}/><TextInput accessibilityLabel="Notes" value={comment} onChangeText={setComment} placeholder="Add a note (optional)" placeholderTextColor={p.muted} style={{flex:1,color:p.ink,fontSize:14,paddingVertical:8}}/></View>
      <View style={s.keypad}>
        {['1','2','3','4','5','6','7','8','9','.','0','del'].map(k=><Pressable key={k} accessibilityRole="button" accessibilityLabel={k==='del'?'Backspace':k} onPress={()=>key(k)} style={({pressed})=>[s.key,{backgroundColor:pressed?p.soft:p.surface,borderColor:p.line}]}>{k==='del'?<Icon name="backspace-outline" size={22} color={p.ink}/>:<Text style={{fontSize:23,fontWeight:'600',color:p.ink}}>{k}</Text>}</Pressable>)}
      </View>
      {error?<Text accessibilityRole="alert" style={{color:p.expense,fontSize:13}}>{error}</Text>:null}
      <Pressable accessibilityRole="button" accessibilityLabel="Save transaction" disabled={saving} onPress={save} style={[s.save,{backgroundColor:p.primary,opacity:saving?0.65:1}]}><Text style={{fontSize:16,fontWeight:'800',color:p.onPrimary}}>{saving?'Saving…':'Save transaction'}</Text><Icon name="check-circle-outline" color={p.onPrimary} size={22}/></Pressable>
      <Text style={{textAlign:'center',fontSize:11,color:p.muted}}>Stored locally on this device.</Text>
    </ScrollView>
    <Modal visible={datePicker} transparent animationType="fade" onRequestClose={()=>setDatePicker(false)}>
      <View style={s.overlay}><View style={[s.calendar,{backgroundColor:p.surface}]}>
        <View style={s.header}><Text style={{flex:1,fontSize:18,fontWeight:'800',color:p.ink}}>Choose date</Text><Pressable accessibilityRole="button" accessibilityLabel="Close calendar" onPress={()=>setDatePicker(false)}><Icon color={p.ink} name="close" size={24}/></Pressable></View>
        <Calendar current={localDate(date)} onDayPress={day=>{setDate(parseDate(day.dateString));setDatePicker(false);}} markedDates={{[localDate(date)]:{selected:true,selectedColor:p.primary,selectedTextColor:p.onPrimary}}} theme={{calendarBackground:p.surface,dayTextColor:p.ink,monthTextColor:p.ink,arrowColor:p.primary,todayTextColor:p.primary,textSectionTitleColor:p.muted,textDisabledColor:p.muted,selectedDayBackgroundColor:p.primary,selectedDayTextColor:p.onPrimary}}/>
      </View></View>
    </Modal>
  </SafeAreaView>;
}
const s=StyleSheet.create({
  body:{padding:18,paddingTop:10,paddingBottom:16,gap:11},
  header:{flexDirection:'row',alignItems:'center',gap:12,marginBottom:3},
  circle:{height:44,width:44,borderRadius:16,borderWidth:1,alignItems:'center',justifyContent:'center'},
  segment:{flexDirection:'row',borderRadius:18,padding:4,gap:4},
  segmentItem:{flex:1,flexDirection:'row',paddingVertical:10,gap:6,alignItems:'center',justifyContent:'center',borderRadius:14},
  amountCard:{padding:16,borderRadius:24,alignItems:'center',overflow:'hidden'},
  orb:{position:'absolute',right:-60,top:-75,width:206,height:206,borderWidth:26,borderColor:'#FFFFFF10',borderRadius:103},
  fields:{flexDirection:'row',gap:10},
  field:{minHeight:54,padding:11,borderRadius:16,borderWidth:1,flexDirection:'row',alignItems:'center',gap:7},
  note:{flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:12,borderWidth:1,borderRadius:16,minHeight:46},
  keypad:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:7},
  key:{width:'32%',height:45,borderRadius:14,borderWidth:1,alignItems:'center',justifyContent:'center'},
  save:{height:52,borderRadius:17,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10},
  overlay:{flex:1,backgroundColor:'#00000088',justifyContent:'center',padding:22},
  calendar:{borderRadius:24,padding:16},
});
