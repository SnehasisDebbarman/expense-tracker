import { Tabs, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';
import { useDesign } from '@/src/ui/design';

export default function TabLayout() {
  const p = useDesign();
  const router = useRouter();
  return (
    <Tabs screenOptions={{
      headerShown:false, tabBarActiveTintColor:p.primary, tabBarInactiveTintColor:p.muted,
      tabBarStyle:{backgroundColor:p.surface,borderTopColor:p.line,elevation:0,paddingTop:7},
      tabBarLabelStyle:{fontSize:11,fontWeight:'600'},
    }}>
      <Tabs.Screen name="index" options={{title:'Overview',tabBarIcon:({color,focused})=><MaterialCommunityIcons size={24} name={focused?'view-dashboard':'view-dashboard-outline'} color={color}/>}}/>
      <Tabs.Screen name="history" options={{title:"History",tabBarIcon:({color})=><MaterialCommunityIcons size={23} name="format-list-bulleted" color={color}/>}}/>\n      <Tabs.Screen name="add" options={{
        title:'Add',
        tabBarButton:({style})=><Pressable accessibilityRole="button" accessibilityLabel="Add transaction" style={[style,{alignItems:'center',justifyContent:'center'}]} onPress={()=>router.push('/add-expense')}><View style={{height:42,width:56,borderRadius:16,backgroundColor:p.primary,alignItems:'center',justifyContent:'center'}}><MaterialCommunityIcons name="plus" color={p.onPrimary} size={28}/></View></Pressable>,
      }}/>
      <Tabs.Screen name="plan" options={{title:"Plan",tabBarIcon:({color})=><MaterialCommunityIcons size={23} name="calendar-check-outline" color={color}/>}}/>\n      <Tabs.Screen name="export" options={{title:'Settings',tabBarIcon:({color,focused})=><MaterialCommunityIcons size={24} name={focused?'cog':'cog-outline'} color={color}/>}}/>
    </Tabs>
  );
}
