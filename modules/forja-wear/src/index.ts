// Puente JS con la app de FORJA en el reloj. En Expo Go, iPhone y web el módulo no existe:
// todo responde "sin reloj" y no rompe nada.
import { Platform } from 'react-native';
import { requireOptionalNativeModule, type EventSubscription } from 'expo';

type WatchNode = { id: string; name: string; nearby: boolean };
type Native = {
  connectedWatches(): Promise<WatchNode[]>;
  setState(json: string): Promise<boolean>;
  send(path: string, json: string): Promise<number>;
  addListener(event: 'onWatchMessage', l: (e: { path: string; data: string; from: string }) => void): EventSubscription;
};

const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('ForjaWear') : null;

/** Hay módulo nativo (la app instalada, no Expo Go). */
export const wearSupported = !!native;

export async function connectedWatches(): Promise<WatchNode[]> {
  if (!native) return [];
  try { return await native.connectedWatches(); } catch { return []; }
}

export async function setWatchState(state: unknown): Promise<void> {
  if (!native) return;
  try { await native.setState(JSON.stringify(state)); } catch {}
}

export async function sendToWatch(path: string, payload: unknown): Promise<number> {
  if (!native) return 0;
  try { return await native.send(path, JSON.stringify(payload)); } catch { return 0; }
}

/** Escucha lo que manda el reloj. Devuelve la función para dejar de escuchar. */
export function onWatchMessage(l: (path: string, data: unknown) => void): () => void {
  if (!native) return () => {};
  const sub = native.addListener('onWatchMessage', (e) => {
    let data: unknown = null;
    try { data = JSON.parse(e.data); } catch {}
    l(e.path, data);
  });
  return () => sub.remove();
}
