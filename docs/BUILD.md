# Cómo generar el APK de FORJA

Los builds se hacen desde `main` con **EAS Build** (los servidores de Expo compilan la app; no hace falta Android Studio).
El perfil `preview` de `eas.json` genera un **APK** para instalar directo en el teléfono.

## Una sola vez

1. Creá una cuenta gratis en https://expo.dev (podés entrar con GitHub).
2. En la compu, en la carpeta del proyecto:
   ```bash
   npm install -g eas-cli
   eas login
   ```
3. Vinculá el proyecto con tu cuenta (desde `Develop`):
   ```bash
   git checkout Develop && git pull
   eas init
   ```
   Esto agrega `owner` y `extra.eas.projectId` en `app.json`. Hacé commit, push y pasalo a `main`.
4. Cargá las variables de Supabase en EAS (el `.env` **no** se sube al build).
   Son las mismas que tenés en tu `.env`:
   ```bash
   eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value "https://TU-PROYECTO.supabase.co" --environment preview --environment production --visibility plaintext
   eas env:create --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value "sb_publishable_..." --environment preview --environment production --visibility plaintext
   ```
   Solo la clave **publicable**. Nunca la `sb_secret_`, ni las claves de Gemini o YouTube (esas viven en los secretos de Supabase).

## Cada vez que quieras un APK nuevo

```bash
git checkout main && git pull
npm install
eas build --platform android --profile preview
```

- La primera vez pregunta si genera el keystore de Android: respondé **Yes**. Expo lo guarda; usá siempre el mismo para poder actualizar la app sin desinstalarla.
- El build tarda ~10–20 min (en el plan gratis puede haber cola). Podés cerrar la terminal: se sigue haciendo en expo.dev.

## Instalar en el teléfono

1. Al terminar, la terminal muestra un **link y un QR**. También está en expo.dev → tu proyecto → **Builds** → el último → **Install**.
2. Abrí el link en el teléfono y descargá el `.apk`.
3. Abrilo. Si Android lo pide, permití **“Instalar apps desconocidas”** para el navegador.
4. Si aparece Play Protect, tocá **“Más detalles” → “Instalar de todos modos”** (pasa con cualquier APK que no venga de Play Store).
5. Para actualizar: generá un build nuevo e instalalo encima. Los datos no se pierden (están en Supabase).

## Para Google Play (más adelante)

```bash
eas build --platform android --profile production   # genera .aab con versión autoincremental
eas submit --platform android                        # necesita cuenta de Google Play Console (USD 25, pago único)
```
