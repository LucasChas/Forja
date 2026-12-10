// Tokens de la propuesta D3 · Marino y rojo atlético (modo claro y oscuro).
export type ThemeName = 'light' | 'dark';

const light = {
  bg: '#FFFFFF',
  block: '#E8EDF4',
  blockStrong: '#D7DFEA',
  ink: '#0B1F3A',
  muted: '#4F5D75',
  accent: '#D42A20', // acciones y video
  onAccent: '#FFFFFF',
  data: '#1F5FD6', // progreso y gráficos
  danger: '#B3261E',
  border: '#C9D3E0',
};

const dark: typeof light = {
  bg: '#0A1628',
  block: '#14243D',
  blockStrong: '#1D3152',
  ink: '#E8EEF7',
  muted: '#94A3BC',
  accent: '#FF4D40',
  onAccent: '#0A1628',
  data: '#6FA3FF',
  danger: '#FF8A80',
  border: '#2A3D5C',
};

export const palettes = { light, dark };
export type Colors = typeof light;

export const radius = { sm: 12, md: 16, lg: 24, xl: 28, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const fonts = {
  display: 'Anton_400Regular',
  body: 'InterTight_400Regular',
  medium: 'InterTight_500Medium',
  semibold: 'InterTight_600SemiBold',
  bold: 'InterTight_700Bold',
} as const;
