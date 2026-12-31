import { ThemeProvider, DarkTheme, DefaultTheme } from 'expo-router/react-navigation';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import { MD3LightTheme, Provider as PaperProvider } from 'react-native-paper';
import 'react-native-reanimated';

import { ColorSchemeProvider, useColorScheme } from '@/hooks/useColorScheme';
import { HackerTheme } from '../constants/Colors';

function AppContent() {
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  const colorScheme = useColorScheme();

  if (!loaded) {
    // Async font loading only occurs in development.
    return null;
  }

  const theme = colorScheme === 'dark' ? HackerTheme : { ...MD3LightTheme, colors: { ...MD3LightTheme.colors, primary: '#176A44' } };

  const navTheme = { ...(colorScheme === 'dark' ? DarkTheme : DefaultTheme), colors: {primary:theme.colors.primary, background:theme.colors.background, card:theme.colors.surface, text:theme.colors.onSurface, border:theme.colors.outline, notification:theme.colors.error} };
  return (
    <PaperProvider theme={theme}>
      <ThemeProvider value={navTheme}>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="(modals)/add-expense" options={{title:"Add transaction",presentation:"modal"}} />
          <Stack.Screen name="(modals)/edit-expense" options={{title:"Edit transaction",presentation:"modal"}} />
          <Stack.Screen name="+not-found" />
        </Stack>
        <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      </ThemeProvider>
    </PaperProvider>
  );
}

export default function RootLayout() {
  return (
    <ColorSchemeProvider>
      <AppContent />
    </ColorSchemeProvider>
  );
}
