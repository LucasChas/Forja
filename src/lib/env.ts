// Entorno en el que corre la app. Producción solo sale de un build de EAS desde main
// (eas.json fija EXPO_PUBLIC_APP_ENV=production); con `expo start` y tu .env es desarrollo.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';

export const APP_ENV: 'production' | 'development' =
  process.env.EXPO_PUBLIC_APP_ENV === 'production' ? 'production' : 'development';

export const isProduction = APP_ENV === 'production';

/** Host del Supabase al que apunta la app (ej. 192.168.0.10:54321 o xxxx.supabase.co). */
export const supabaseHost = url.replace(/^https?:\/\//, '').split('/')[0];

/** true si la URL apunta a una máquina local (Supabase CLI). */
export const isLocalSupabase = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|:54321$/.test(supabaseHost);

/** Política de privacidad publicada en GitHub Pages (Google Play la pide). */
export const PRIVACY_URL = 'https://lucaschas.github.io/Forja/privacidad/';
