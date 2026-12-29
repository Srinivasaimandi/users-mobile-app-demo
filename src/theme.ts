import { useColorScheme } from 'react-native';

// The same neutral palette as the web app (public/styles/app.css)
const light = {
  bg: '#fafafa',
  surface: '#ffffff',
  subtle: '#f4f4f5',
  border: '#e4e4e7',
  borderStrong: '#d4d4d8',
  text: '#09090b',
  muted: '#71717a',
  primary: '#18181b',
  onPrimary: '#ffffff',
  focus: '#6366f1',
  danger: '#dc2626',
  dangerBg: '#fef2f2',
  dangerBorder: '#fecaca',
  info: '#1d4ed8',
  infoBg: '#eff6ff',
  infoBorder: '#bfdbfe',
  success: '#16a34a',
  successBg: '#f0fdf4',
  warning: '#b45309',
  warningBg: '#fffbeb',
  skeleton: '#f0f0f2',
};

const dark: typeof light = {
  bg: '#09090b',
  surface: '#111113',
  subtle: '#18181b',
  border: '#27272a',
  borderStrong: '#3f3f46',
  text: '#fafafa',
  muted: '#a1a1aa',
  primary: '#fafafa',
  onPrimary: '#09090b',
  focus: '#818cf8',
  danger: '#f87171',
  dangerBg: '#2a1215',
  dangerBorder: '#5b1d22',
  info: '#93c5fd',
  infoBg: '#111a2e',
  infoBorder: '#1e3a8a',
  success: '#4ade80',
  successBg: '#0f2418',
  warning: '#fbbf24',
  warningBg: '#2a1f0b',
  skeleton: '#1c1c1f',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const radius = { sm: 6, md: 8, lg: 12, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
