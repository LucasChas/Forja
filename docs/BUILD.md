# Cómo generar el APK de FORJA

Los builds se hacen desde `main` con **EAS Build** (los servidores de Expo compilan la app; no hace falta Android Studio).
El perfil `apk` de `eas.json` genera un **APK** de producción (Supabase de la nube) para instalar directo en el teléfono.
La diferencia entre desarrollo y producción está explicada en [ENTORNOS.md](ENTORNOS.md).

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
4. Cargá las variables del Supabase de **producción** en EAS (el `.env` es de desarrollo y **no** se sube al build):
   ```bash
   eas env:set --name EXPO_PUBLIC_SUPABASE_URL --value "https://TU-PROYECTO.supabase.co" --environment production --visibility plaintext
   eas env:set --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value "sb_publishable_..." --environment production --visibility plaintext
   ```
   Para revisarlas: `eas env:list --environment production`.
   Solo la clave **publicable**. Nunca la `sb_secret_`, ni las claves de Gemini o YouTube (esas viven en los secretos de Supabase).

## Cada vez que quieras un APK nuevo

```bash
git checkout main && git pull
npm ci
npm run build:apk
```

`npm ci` instala exactamente lo del `package-lock.json` sin modificarlo. `build:apk` se niega a buildear si no estás en `main`, si hay cambios sin commitear o si tu `main` no coincide con GitHub.

- La primera vez pregunta si genera el keystore de Android: respondé **Yes**. Expo lo guarda; usá siempre el mismo para poder actualizar la app sin desinstalarla.
- El build tarda ~10–20 min (en el plan gratis puede haber cola). Podés cerrar la terminal: se sigue haciendo en expo.dev.

## Actualizar sin reinstalar (EAS Update)

Si el cambio es solo de pantallas o lógica (lo más común), no hace falta un APK nuevo:

```bash
git checkout main && git pull
npm ci
npm run update
```

La app baja la actualización sola la próxima vez que se abre (y la aplica en la siguiente apertura).
Tiene los mismos controles que el build: solo desde `main`, limpio y al día con GitHub.

**Cuándo SÍ hace falta un APK nuevo:** cuando se agrega o actualiza una librería nativa (por ejemplo `expo-notifications`)
o cambia `app.json`. En ese caso también se sube la `version` de `app.json` (1.1.0 → 1.2.0): las actualizaciones
solo llegan a los APK de la misma versión, así nunca se manda código a una app que no lo puede correr.

## Instalar en el teléfono

1. Al terminar, la terminal muestra un **link y un QR**. También está en expo.dev → tu proyecto → **Builds** → el último → **Install**.
2. Abrí el link en el teléfono y descargá el `.apk`.
3. Abrilo. Si Android lo pide, permití **“Instalar apps desconocidas”** para el navegador.
4. Si aparece Play Protect, tocá **“Más detalles” → “Instalar de todos modos”** (pasa con cualquier APK que no venga de Play Store).
5. Para actualizar: generá un build nuevo e instalalo encima. Los datos no se pierden (están en Supabase).

## Para Google Play (más adelante)

```bash
npm run build:play                                   # genera .aab con versión autoincremental
eas submit --platform android                        # necesita cuenta de Google Play Console (USD 25, pago único)
```
