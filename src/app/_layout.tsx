import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Anton_400Regular } from '@expo-google-fonts/anton';
import {
  InterTight_400Regular, InterTight_500Medium, InterTight_600SemiBold, InterTight_700Bold,
} from '@expo-google-fonts/inter-tight';
import { View } from 'react-native';
import Constants from 'expo-constants';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { ThemeProvider, useTheme } from '@/providers/ThemeProvider';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Loading } from '@/components/ui';
import SetupNeeded from '@/components/SetupNeeded';

const WEEK = 7 * 24 * 3600_000;
const queryClient = new QueryClient({
  // offlineFirst: sin señal se muestra lo último que se vio (rutinas, bloques, progreso) en vez de una pantalla de error.
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, gcTime: WEEK, networkMode: 'offlineFirst' } },
});

// Copia de las consultas en el teléfono, para abrir la app y entrenar sin conexión.
const persister = globalThis.localStorage
  ? createSyncStoragePersister({ storage: globalThis.localStorage, key: 'forja.query-cache', throttleTime: 2000 })
  : undefined;

// Cada versión de la app descarta la copia guardada por la anterior: los datos pueden cambiar de forma entre versiones.
const CACHE_VERSION = `${Constants.expoConfig?.version ?? 'dev'}-1`;

const noopPersister = { persistClient: () => {}, restoreClient: () => undefined, removeClient: () => {} };

function RootNavigator() {
  const { session, loading } = useAuth();
  const { colors, name } = useTheme();

  // Al cerrar sesión o cambiar de cuenta se borra la copia local de las consultas.
  const qc = useQueryClient();
  const uid = loading ? undefined : session?.user.id ?? null;
  const lastUid = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (uid === undefined) return;
    if (lastUid.current !== undefined && lastUid.current !== uid) qc.clear();
    lastUid.current = uid;
  }, [uid, qc]);

  if (!isSupabaseConfigured) return <SetupNeeded />;
  if (loading) return <View style={{ flex: 1, backgroundColor: colors.bg }}><Loading /></View>;

  return (
    <>
      <StatusBar style={name === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Anton_400Regular, InterTight_400Regular, InterTight_500Medium, InterTight_600SemiBold, InterTight_700Bold,
  });
  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <PersistQueryClientProvider client={queryClient}
        persistOptions={persister ? { persister, maxAge: WEEK, buster: CACHE_VERSION } : { persister: noopPersister, maxAge: 0 }}>
        <ThemeProvider>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </ThemeProvider>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
}
