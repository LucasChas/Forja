import type { ConfigContext, ExpoConfig } from 'expo/config';

// app.json es la configuración de producción. Fuera de producción la app se llama
// "FORJA Dev" y usa otro identificador, así nunca se pisa con la versión real.
export default ({ config }: ConfigContext): ExpoConfig => {
  if (process.env.EXPO_PUBLIC_APP_ENV === 'production') return config as ExpoConfig;
  return {
    ...config,
    name: 'FORJA Dev',
    android: { ...config.android, package: 'com.forja.app.dev' },
    ios: { ...config.ios, bundleIdentifier: 'com.forja.app.dev' },
  } as ExpoConfig;
};
