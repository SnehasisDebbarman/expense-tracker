import { ThemeProvider, DarkTheme, DefaultTheme } from 'expo-router/react-navigation';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import { Provider as PaperProvider } from 'react-native-paper';
import 'react-native-reanimated';
import { ColorSchemeProvider, useColorScheme } from '@/hooks/useColorScheme';
import { paperTheme } from '@/src/ui/design';

function AppContent() {
  const colorScheme = useColorScheme();
  const theme = paperTheme(colorScheme === 'dark');
  const base = colorScheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: {...base.colors, primary:theme.colors.primary, background:theme.colors.background, card:theme.colors.surface, text:theme.colors.onSurface, border:theme.colors.outlineVariant, notification:theme.colors.error} };
  return (
    <PaperProvider theme={theme}>
      <ThemeProvider value={navTheme}>
        <Stack screenOptions={{headerShown:false, contentStyle:{backgroundColor:theme.colors.background}}}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(modals)/add-expense" options={{presentation:"modal"}} />
          <Stack.Screen name="(modals)/insights" options={{presentation:"modal"}} />
          <Stack.Screen name="(modals)/auto-sms" options={{presentation:"modal"}} />
          <Stack.Screen name="(modals)/smart-scan" options={{presentation:"modal"}} />
          <Stack.Screen name="(modals)/edit-expense" options={{presentation:"modal"}} />
          <Stack.Screen name="+not-found" />
        </Stack>
        <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      </ThemeProvider>
    </PaperProvider>
  );
}

export default function RootLayout() {
  return <ColorSchemeProvider><AppContent /></ColorSchemeProvider>;
}
