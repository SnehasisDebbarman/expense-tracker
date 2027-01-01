import {useColorSchemeMode} from '@/hooks/useColorScheme';
import {deleteAllExpenses,listExpenses} from '@/src/db/expenses';
import {exportExpensesToCSV} from '@/src/utils/exportToCSV';
import {useDesign} from '@/src/ui/design';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import * as React from 'react';
import {Alert,Pressable,ScrollView,StyleSheet,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Text} from 'react-native-paper';

export default function SettingsScreen() {
  const p=useDesign(),{mode,setMode}=useColorSchemeMode();
  const [exporting,setExporting]=React.useState(false),[resetting,setResetting]=React.useState(false),[message,setMessage]=React.useState('');
  const exportData=async()=>{setExporting(true);setMessage('');try{await exportExpensesToCSV(await listExpenses());setMessage('Export ready.');}catch{setMessage('Export failed.');}finally{setExporting(false);}};
  const reset=async()=>{setResetting(true);setMessage('');try{await deleteAllExpenses();setMessage('All expenses deleted!');}catch{setMessage('Reset failed.');}finally{setResetting(false);}};
  const themes=[{mode:'system',label:'System',icon:'theme-light-dark'},{mode:'light',label:'Light',icon:'white-balance-sunny'},{mode:'dark',label:'Dark',icon:'weather-night'}] as const;
  return <SafeAreaView edges={['top','left','right']} style={{flex:1,backgroundColor:p.bg}}>
    <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
      <View><Text style={{fontSize:10,fontWeight:'700',letterSpacing:1.5,color:p.muted}}>MAKE IT YOURS</Text><Text style={{color:p.ink,fontSize:29,fontWeight:'800',letterSpacing:-1,marginTop:5}}>Settings</Text></View>
      <View style={[s.hero,{backgroundColor:p.hero}]}><View style={{backgroundColor:'#FFFFFF19',width:48,height:48,borderRadius:17,justifyContent:'center',alignItems:'center'}}><Icon name="shield-lock-outline" size={26} color={p.accent}/></View><View style={{flex:1}}><Text style={{color:p.heroText,fontWeight:'800',fontSize:18}}>Your data. Your device.</Text><Text style={{color:'#D1E0D7',fontSize:12,marginTop:4}}>No account required. Export whenever you need.</Text></View></View>
      <Text style={[s.label,{color:p.muted}]}>APPEARANCE</Text>
      <View style={[s.card,{borderColor:p.line,backgroundColor:p.surface}]}><Text style={{fontWeight:'800',fontSize:17,color:p.ink}}>Choose your theme</Text><Text style={{fontSize:12,color:p.muted,marginTop:4,marginBottom:13}}>Comfortable viewing, day or night.</Text><View style={s.themes}>{themes.map(t=><Pressable key={t.mode} accessibilityRole="button" accessibilityState={{selected:mode===t.mode}} accessibilityLabel={t.label} onPress={()=>setMode(t.mode)} style={[s.theme,{backgroundColor:mode===t.mode?p.soft:p.surface,borderColor:mode===t.mode?p.primary:p.line}]}><Icon name={t.icon} size={24} color={mode===t.mode?p.primary:p.muted}/><Text style={{fontSize:12,fontWeight:'700',color:p.ink}}>{t.label}</Text>{mode===t.mode?<Icon name="check-circle" color={p.primary} size={15}/>:<View style={{height:15}}/>}</Pressable>)}</View></View>
      <Text style={[s.label,{color:p.muted}]}>DATA MANAGEMENT</Text>
      <View style={[s.card,{backgroundColor:p.surface,borderColor:p.line}]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Export to CSV" onPress={exportData} disabled={exporting} style={s.action}>
          <View style={[s.icon,{backgroundColor:p.soft}]}><Icon name="file-delimited-outline" size={22} color={p.primary}/></View><View style={{flex:1}}><Text style={{color:p.ink,fontSize:15,fontWeight:'700'}}>{exporting?'Exporting…':'Export to CSV'}</Text><Text style={{color:p.muted,fontSize:12,marginTop:3}}>Download all transactions</Text></View><Icon name="chevron-right" color={p.muted} size={20}/>
        </Pressable>
        <View style={{height:1,backgroundColor:p.line,marginVertical:13}}/>
        <Pressable accessibilityRole="button" accessibilityLabel="Reset all balance" disabled={resetting} onPress={()=>Alert.alert('Delete all transactions?','Export a backup first. This permanently removes all local records.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:reset}])} style={s.action}>
          <View style={[s.icon,{backgroundColor:p.soft}]}><Icon name="trash-can-outline" size={22} color={p.expense}/></View><View style={{flex:1}}><Text style={{color:p.expense,fontSize:15,fontWeight:'700'}}>{resetting?'Resetting…':'Reset all balance'}</Text><Text style={{color:p.muted,fontSize:12,marginTop:3}}>Permanently delete transactions</Text></View><Icon name="chevron-right" color={p.muted} size={20}/>
        </Pressable>
      </View>
      {message?<Text style={{color:p.ink,fontSize:13}}>{message}</Text>:null}
      <View style={{alignItems:'center',gap:4,marginTop:16}}><Icon name="chart-timeline-variant" color={p.primary} size={26}/><Text style={{color:p.ink,fontWeight:'700'}}>Expense Tracker</Text><Text style={{color:p.muted,fontSize:11}}>v1.1.0 · A simpler way to manage money</Text></View>
    </ScrollView>
  </SafeAreaView>;
}
const s=StyleSheet.create({
 body:{padding:18,paddingTop:12,paddingBottom:24,gap:15},
 hero:{borderRadius:24,padding:18,flexDirection:'row',alignItems:'center',gap:13},
 label:{fontSize:10,fontWeight:'800',letterSpacing:1.5,marginTop:6},
 card:{borderWidth:1,borderRadius:22,padding:16},
 themes:{flexDirection:'row',gap:9},
 theme:{flex:1,borderWidth:1,borderRadius:15,paddingVertical:12,alignItems:'center',gap:7},
 action:{flexDirection:'row',gap:12,alignItems:'center'},
 icon:{width:44,height:44,borderRadius:15,alignItems:'center',justifyContent:'center'}
});
