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
      <Tabs.Screen name="add" options={{
        title:'Add', tabBarShowLabel:false, tabBarIcon:()=> <View style={{height:36,width:54,borderRadius:16,backgroundColor:p.primary,alignItems:'center',justifyContent:'center'}}><MaterialCommunityIcons name="plus" color={p.onPrimary} size={28}/></View>,
        tabBarButton:({children,style})=><Pressable accessibilityRole="button" accessibilityLabel="Add transaction" style={style} onPress={()=>router.push('/add-expense')}>{children}</Pressable>,
      }}/>
      <Tabs.Screen name="export" options={{title:'Settings',tabBarIcon:({color,focused})=><MaterialCommunityIcons size={24} name={focused?'cog':'cog-outline'} color={color}/>}}/>
    </Tabs>
  );
}
