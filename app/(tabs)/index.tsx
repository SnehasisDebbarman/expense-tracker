import { Expense, listExpenses } from '@/src/db/expenses';
import { categoryTotals, localDate, monthRecords, parseDate, total } from '@/src/utils/finance';
import { globalEventEmitter } from '@/src/utils/EventEmitter';
import { categoryStyle, money, useDesign } from '@/src/ui/design';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import * as React from 'react';
import { AppState,FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Menu, Text } from 'react-native-paper';
import {autoSmsStatus} from '@/src/utils/autoSms';
import Svg, {Circle} from 'react-native-svg';

const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const radius = 48;
const circumference = 2 * Math.PI * radius;

export default function DashboardScreen() {
  const router = useRouter(), p = useDesign();
  const [smsCount,setSmsCount]=React.useState(0);
  useFocusEffect(React.useCallback(()=>{
    let active=true;const refresh=()=>autoSmsStatus().then(s=>{if(active)setSmsCount(s.enabled?s.pendingCount:0);}).catch(()=>{});
    void refresh();const timer=setInterval(()=>{if(AppState.currentState==='active')void refresh();},5000);
    const listener=AppState.addEventListener('change',v=>{if(v==='active')void refresh();});
    return ()=>{active=false;clearInterval(timer);listener.remove();};
  },[]));
  const [expenses,setExpenses] = React.useState<Expense[]>([]);
  const [loading,setLoading] = React.useState(true);
  const [mode,setMode] = React.useState<'expense'|'income'>('expense');
  const [menu,setMenu] = React.useState(false);
  const [year,setYear] = React.useState(new Date().getFullYear());
  const [month,setMonth] = React.useState(new Date().getMonth());
  const [error,setError] = React.useState('');
  const load = React.useCallback(()=>{
    listExpenses().then(data=>{setExpenses(data);setError('');}).catch(()=>setError('Could not load your transactions.')).finally(()=>setLoading(false));
  },[]);
  React.useEffect(()=>{load();globalEventEmitter.on('expenseAdded',load);return ()=>{globalEventEmitter.off('expenseAdded',load);};},[load]);
  useFocusEffect(React.useCallback(()=>{load();},[load]));
  const filtered=React.useMemo(()=>monthRecords(expenses,year,month,mode).sort((a,b)=>b.date.localeCompare(a.date)||(b.id??0)-(a.id??0)),[expenses,year,month,mode]);
  const spending=total(monthRecords(expenses,year,month,'expense'));
  const income=total(monthRecords(expenses,year,month,'income'));
  const amount=total(filtered);
  const now=new Date(), today=localDate(now), week=new Date(now);week.setDate(now.getDate()-now.getDay());
  const dayTotal=total(filtered.filter(e=>e.date===today));
  const weekTotal=total(filtered.filter(e=>e.date>=localDate(week)&&e.date<=today));
  const categories=Object.entries(categoryTotals(filtered)).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
  const ringTotal=categories.reduce((sum,[,v])=>sum+v,0);
  // A segmented ring encodes the true share, including a single 100% category.
  const ring = categories.map(([name,value],i)=>({name,length:(value/ringTotal)*circumference,offset:categories.slice(0,i).reduce((sum,[,v])=>sum+v/ringTotal*circumference,0)}));
  const signed=(n:number)=> (n<0?'−':'')+money(n);
  const sectionTitle=(value:string)=> <Text style={[s.sectionTitle,{color:p.ink}]}>{value}</Text>;
  return (
    <SafeAreaView edges={['top','left','right']} style={{flex:1,backgroundColor:p.bg}}>
      <FlatList data={filtered} keyExtractor={item=>String(item.id)} refreshing={loading} onRefresh={()=>{setLoading(true);load();}} showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
        ListHeaderComponent={<>
          <View style={s.top}>
            <View style={{flex:1}}><Text style={[s.eyebrow,{color:p.muted}]}>YOUR MONEY, IN FOCUS</Text><Text style={[s.title,{color:p.ink}]}>Overview</Text></View>
            <Menu visible={menu} onDismiss={()=>setMenu(false)} anchor={<Pressable accessibilityRole="button" accessibilityLabel="Choose month" style={[s.month,{backgroundColor:p.surface,borderColor:p.line}]} onPress={()=>setMenu(true)}><Icon name="calendar-month-outline" color={p.muted} size={18}/><Text style={{fontSize:12,fontWeight:'700',color:p.ink}}>{months[month].slice(0,3)} {year}</Text><Icon name="chevron-down" color={p.muted} size={15}/></Pressable>}>
              <Menu.Item title={'Previous year · '+(year-1)} onPress={()=>setYear(y=>y-1)}/><Menu.Item title={'Next year · '+(year+1)} onPress={()=>setYear(y=>y+1)}/>
              {months.map((m,i)=><Menu.Item key={m} title={m} onPress={()=>{setMonth(i);setMenu(false);}}/>)}
            </Menu>
          </View>
          <View style={[s.hero,{backgroundColor:p.hero}]}>
            <View style={s.heroOrb}/><View style={s.heroOrb2}/>
            <View style={s.row}><Text style={s.heroLabel}>NET CASH FLOW</Text><View style={s.private}><Icon name="lock-outline" color={p.accent} size={13}/><Text style={{color:p.accent,fontSize:10,fontWeight:'700'}}>PRIVATE</Text></View></View>
            <Text adjustsFontSizeToFit numberOfLines={1} style={s.heroAmount}>{signed(income-spending)}</Text>
            <View style={s.heroDivider}/>
            <View style={s.row}>
              <View style={{flex:1}}><View style={s.miniRow}><Icon name="arrow-bottom-left" color={p.accent} size={16}/><Text style={s.heroLabel}>Income</Text></View><Text numberOfLines={1} adjustsFontSizeToFit style={s.heroStat}>{money(income)}</Text></View>
              <View style={s.verticalDivider}/>
              <View style={{flex:1,paddingLeft:16}}><View style={s.miniRow}><Icon name="arrow-top-right" color="#FFBDA9" size={16}/><Text style={s.heroLabel}>Expenses</Text></View><Text numberOfLines={1} adjustsFontSizeToFit style={s.heroStat}>{money(spending)}</Text></View>
            </View>
          </View>
          <View style={{flexDirection:'row',gap:8,marginBottom:8}}>
            <Pressable accessibilityRole="button" accessibilityLabel="Smart scan" onPress={()=>router.push('/smart-scan')} style={{flex:1,flexDirection:'row',gap:7,alignItems:'center',justifyContent:'center',backgroundColor:p.surface,borderRadius:15,borderWidth:1,borderColor:p.line,paddingVertical:11}}><Icon name="line-scan" size={20} color={p.primary}/><Text style={{color:p.primary,fontWeight:'800',fontSize:12}}>Smart scan</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Spending insights" onPress={()=>router.push('/insights')} style={{flex:1,flexDirection:'row',gap:7,alignItems:'center',justifyContent:'center',backgroundColor:p.surface,borderRadius:15,borderWidth:1,borderColor:p.line,paddingVertical:11}}><Icon name="chart-timeline-variant" size={20} color={p.primary}/><Text style={{color:p.primary,fontWeight:'800',fontSize:12}}>Budget & insights</Text></Pressable>
          </View>
          {smsCount>0?<Pressable accessibilityRole="button" accessibilityLabel="Review pending bank alerts" onPress={()=>router.push('/auto-sms')} style={{flexDirection:'row',alignItems:'center',gap:8,borderRadius:16,padding:11,backgroundColor:p.soft,marginBottom:7}}><Icon name="message-text-outline" color={p.primary} size={23}/><Text style={{flex:1,color:p.ink,fontWeight:'800',fontSize:13}}>{smsCount} bank {smsCount===1?'alert':'alerts'} to review</Text><Icon name="chevron-right" color={p.primary} size={18}/></Pressable>:null}
          <View style={[s.segment,{backgroundColor:p.soft}]}>
            {(['expense','income'] as const).map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:v===mode}} onPress={()=>setMode(v)} style={[s.segmentItem,v===mode&&{backgroundColor:p.surface}]}><Icon name={v==='expense'?'arrow-top-right':'arrow-bottom-left'} size={16} color={v===mode?p.primary:p.muted}/><Text style={{color:v===mode?p.ink:p.muted,fontWeight:'700',fontSize:13}}>{v==='expense'?'Expenses':'Income'}</Text></Pressable>)}
          </View>
          <View style={s.row}>
            {[['Today',dayTotal],['This week',weekTotal]].map(([label,value])=><View key={label} style={[s.stat,{backgroundColor:p.surface,borderColor:p.line}]}><Text style={{fontSize:12,color:p.muted}}>{label}</Text><Text style={{fontWeight:'800',fontSize:20,color:p.ink}} numberOfLines={1} adjustsFontSizeToFit>{money(Number(value))}</Text></View>)}
          </View>
          <View style={[s.breakdown,{backgroundColor:p.surface,borderColor:p.line}]}>
            <View style={s.row}>{sectionTitle('Breakdown')}<Text style={{color:p.muted,fontSize:12}}>{filtered.length} {filtered.length===1?'entry':'entries'}</Text></View>
            {categories.length>0 ? <View style={[s.row,{alignItems:'center',marginTop:12}]}>
              <View style={s.ring}>
                <Svg width={116} height={116} viewBox="0 0 116 116">
                  <Circle cx={58} cy={58} r={radius} stroke={p.soft} strokeWidth={13} fill="none"/>
                  {ring.map(({name,length,offset})=><Circle key={name} cx={58} cy={58} r={radius} stroke={categoryStyle(name).color} strokeWidth={13} fill="none" strokeDasharray={length>=circumference-0.001?undefined:[length,circumference-length]} strokeDashoffset={-offset} rotation={-90} origin="58,58"/>)}
                </Svg>
                <View style={s.ringCenter} pointerEvents="none"><Text style={{color:p.muted,fontSize:10}}>TOTAL</Text><Text adjustsFontSizeToFit numberOfLines={1} style={{color:p.ink,fontSize:17,fontWeight:'800'}}>{money(amount)}</Text></View>
              </View>
              <View style={{flex:1,gap:7}}>
                {categories.map(([name,value])=><View key={name} style={{flexDirection:'row',alignItems:'center',gap:6}}><View style={{width:8,height:8,borderRadius:4,backgroundColor:categoryStyle(name).color}}/><Text numberOfLines={1} style={{color:p.ink,fontSize:12,flex:1}}>{name}</Text><Text style={{color:p.muted,fontSize:12,fontWeight:'600'}}>{Math.round(value/ringTotal*100)}%</Text></View>)}
              </View>
            </View> : <View style={{flexDirection:'row',gap:14,alignItems:'center',marginTop:12}}><View style={{width:66,height:66,borderRadius:35,borderWidth:9,borderColor:p.soft,alignItems:'center',justifyContent:'center'}}><Icon name="chart-donut" size={22} color={p.muted}/></View><View style={{flex:1}}><Text style={{fontWeight:'700',color:p.ink}}>See where it goes</Text><Text style={{color:p.muted,fontSize:12,marginTop:4}}>Add a transaction to reveal your breakdown.</Text></View></View>}
          </View>
          <View style={[s.row,{marginTop:22,marginBottom:10}]}>{sectionTitle('Transactions')}<Text style={{fontSize:12,color:p.muted}}>{months[month].slice(0,3)} {year}</Text></View>
          {error?<Text style={{color:p.expense,marginBottom:8}}>{error}</Text>:null}
        </>}
        ListEmptyComponent={!loading?<View style={[s.empty,{borderColor:p.line,backgroundColor:p.surface}]}><Icon name="wallet-outline" size={28} color={p.muted}/><Text style={{color:p.ink,fontWeight:'700',marginTop:7}}>No {mode==='expense'?'expenses':'income'} this month.</Text><Text style={{color:p.muted,fontSize:12,marginTop:4}}>Use the + button to get started.</Text></View>:null}
        renderItem={({item})=>{
          const meta=categoryStyle(item.category), isIncome=(item.kind??'expense')==='income';
          return <Pressable accessibilityRole="button" accessibilityLabel={'Edit transaction '+money(item.amount)} onPress={()=>router.push(`/edit-expense?id=${item.id}`)} style={[s.transaction,{borderColor:p.line,backgroundColor:p.surface}]}>
            <View style={[s.categoryIcon,{backgroundColor:meta.color}]}><Icon name={meta.icon} size={22} color="#24332B"/></View>
            <View style={{flex:1}}><Text numberOfLines={1} style={{fontWeight:'700',fontSize:14,color:p.ink}}>{item.notes||item.category}</Text><Text numberOfLines={1} style={{fontSize:11,color:p.muted,marginTop:3}}>{parseDate(item.date).toLocaleDateString('en-IN',{day:'numeric',month:'short'})} · {item.payment}</Text></View>
            <Text style={{fontWeight:'800',fontSize:14,color:isIncome?p.income:p.ink}}>{isIncome?'+':'−'}{money(item.amount)}</Text><Icon name="chevron-right" size={16} color={p.muted}/>
          </Pressable>
        }}
      />
    </SafeAreaView>
  );
}
const s=StyleSheet.create({
  content:{padding:18,paddingTop:12,paddingBottom:24,gap:7},
  top:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:16},
  eyebrow:{fontSize:10,fontWeight:'700',letterSpacing:1.5,marginBottom:4},
  title:{fontSize:29,fontWeight:'800',letterSpacing:-1},
  month:{flexDirection:'row',alignItems:'center',gap:5,borderRadius:16,borderWidth:1,padding:10},
  hero:{borderRadius:26,padding:20,overflow:'hidden',marginBottom:15},
  heroOrb:{position:'absolute',width:205,height:205,right:-72,top:-76,borderRadius:104,borderColor:'#FFFFFF12',borderWidth:28},
  heroOrb2:{position:'absolute',width:155,height:155,right:-43,top:-50,borderRadius:80,borderColor:'#FFFFFF10',borderWidth:1},
  row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12},
  miniRow:{flexDirection:'row',alignItems:'center',gap:6},
  heroLabel:{color:'#D1E0D7',fontSize:12,fontWeight:'600'},
  private:{flexDirection:'row',gap:4,alignItems:'center',paddingVertical:5,paddingHorizontal:8,backgroundColor:'#FFFFFF12',borderRadius:12},
  heroAmount:{fontSize:40,letterSpacing:-1.8,fontWeight:'800',color:'#FFFFFF',marginTop:8},
  heroDivider:{height:1,backgroundColor:'#FFFFFF22',marginVertical:15},
  verticalDivider:{width:1,height:32,backgroundColor:'#FFFFFF22'},
  heroStat:{fontSize:20,color:'#FFFFFF',fontWeight:'700',marginTop:6},
  segment:{flexDirection:'row',padding:4,borderRadius:18,marginBottom:13,gap:4},
  segmentItem:{flex:1,borderRadius:14,paddingVertical:10,flexDirection:'row',gap:6,alignItems:'center',justifyContent:'center'},
  stat:{flex:1,borderWidth:1,borderRadius:18,padding:12,gap:5},
  breakdown:{padding:15,borderWidth:1,borderRadius:22,marginTop:14},
  sectionTitle:{fontSize:17,fontWeight:'800',letterSpacing:-0.4},
  ring:{width:116,height:116},
  ringCenter:{position:'absolute',top:26,bottom:26,left:17,right:17,alignItems:'center',justifyContent:'center'},
  empty:{alignItems:'center',borderWidth:1,borderRadius:20,padding:16,marginBottom:4},
  transaction:{flexDirection:'row',alignItems:'center',gap:10,borderWidth:1,borderRadius:18,padding:11},
  categoryIcon:{width:44,height:44,borderRadius:15,alignItems:'center',justifyContent:'center'},
});
