// Permiso para usar la IA. Apple (y la política de privacidad) piden avisar y pedir permiso
// antes de mandar datos a un servicio de IA de terceros: acá es Google Gemini.
import { useSyncExternalStore } from 'react';
import { Alert, Platform } from 'react-native';

const KEY = 'forja.ai-consent';
const listeners = new Set<() => void>();
const store = () => globalThis.localStorage as Storage | undefined;

export const AI_CONSENT_TEXT =
  'Las funciones con IA (importar un plan, armar una rutina y analizar tu progreso) envían a Google Gemini '
  + 'el archivo o texto del plan, los datos de la rutina que pedís o un resumen de tus entrenamientos '
  + '(series, pesos y grupos musculares, sin tu nombre ni tu mail) para que responda. '
  + 'Si no aceptás, el resto de la app funciona igual. Podés cambiarlo cuando quieras en Perfil.';

export class AiConsentDenied extends Error {
  constructor() { super('Las funciones con IA están desactivadas. Podés activarlas en Perfil → Funciones con IA.'); }
}

export function hasAiConsent() {
  return store()?.getItem(KEY) === 'yes';
}

export function setAiConsent(on: boolean) {
  if (on) store()?.setItem(KEY, 'yes'); else store()?.removeItem(KEY);
  listeners.forEach((l) => l());
}

export function useAiConsent() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, hasAiConsent, hasAiConsent);
}

/** Pide permiso la primera vez. Si el usuario no acepta, lanza AiConsentDenied y no se envía nada. */
export async function ensureAiConsent(): Promise<void> {
  if (hasAiConsent()) return;
  const ok = await askAiConsent();
  if (!ok) throw new AiConsentDenied();
  setAiConsent(true);
}

function askAiConsent(): Promise<boolean> {
  const title = '¿Usar funciones con IA?';
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(`${title}\n\n${AI_CONSENT_TEXT}`) ?? false);
  return new Promise((resolve) => {
    Alert.alert(title, AI_CONSENT_TEXT, [
      { text: 'No usar IA', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Aceptar', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
