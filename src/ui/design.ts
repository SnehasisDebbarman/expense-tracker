import { useColorScheme } from '@/hooks/useColorScheme';
import { MD3DarkTheme, MD3LightTheme } from 'react-native-paper';

export const palettes = {
  light: { bg:'#F4F6F8', surface:'#FFFFFF', ink:'#14221E', muted:'#61716B', line:'#E3E9E6', soft:'#EDF2EF', primary:'#236952', onPrimary:'#FFFFFF', income:'#237953', expense:'#BC4C42', hero:'#172F28', heroText:'#FFFFFF', accent:'#D3F78A' },
  dark: { bg:'#101916', surface:'#1B2823', ink:'#EFF6F1', muted:'#A5B7AE', line:'#31423A', soft:'#26372F', primary:'#D3F78A', onPrimary:'#172F28', income:'#B4EA9C', expense:'#FFA99C', hero:'#263E32', heroText:'#FFFFFF', accent:'#D3F78A' },
};
export function useDesign() { return palettes[useColorScheme()]; }
export function paperTheme(dark: boolean) {
  const base = dark ? MD3DarkTheme : MD3LightTheme;
  const p = dark ? palettes.dark : palettes.light;
  return { ...base, roundness: 5, colors: {
    ...base.colors, background:p.bg, surface:p.surface, onSurface:p.ink, onBackground:p.ink,
    primary:p.primary, onPrimary:p.onPrimary, outline:p.muted, outlineVariant:p.line,
    surfaceVariant:p.soft, onSurfaceVariant:p.muted, primaryContainer:p.soft, onPrimaryContainer:p.ink,
    secondaryContainer:p.soft, onSecondaryContainer:p.ink, error:p.expense,
  }};
}
export const categoryMeta: Record<string, { icon: 'shopping-outline'|'silverware-fork-knife'|'gift-outline'|'receipt-text-outline'|'airplane'|'dots-horizontal'|'wallet-outline'|'cash-multiple'|'medical-bag'; color:string }> = {
  Shopping: {icon:'shopping-outline',color:'#B7C4F2'},
  Food: {icon:'silverware-fork-knife',color:'#F7CEA5'},
  Gifts: {icon:'gift-outline',color:'#E7B8D0'},
  Bills: {icon:'receipt-text-outline',color:'#BEDBBF'},
  Travel: {icon:'airplane',color:'#ADDDE8'},
  Salary: {icon:'cash-multiple',color:'#C1E8B6'},
  Health: {icon:'medical-bag',color:'#F2C6C6'},
  Other: {icon:'dots-horizontal',color:'#D6C8ED'},
};
export const categoryStyle = (name: string) => categoryMeta[name] ?? {icon:'wallet-outline' as const,color:'#D3DAC9'};
export const money = (amount: number, decimals = 2) => '₹' + Math.abs(amount).toLocaleString('en-IN',{minimumFractionDigits:decimals,maximumFractionDigits:decimals});
