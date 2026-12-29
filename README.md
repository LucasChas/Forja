# FORJA

App móvil (iOS y Android, **Expo Go**) para digitalizar los planes de gimnasio del entrenador, registrar series y pesos, y seguir el progreso. Estética **D3 · Marino y rojo atlético**, en modo claro y oscuro.

## Qué incluye

| Área | Pantallas |
|---|---|
| Cuenta | Iniciar sesión, crear cuenta, recuperar contraseña con código, perfil (nombre, tema, contraseña, cerrar sesión) |
| Hoy | Rutina activa, pestañas por bloque (Core, Día 1…), sugiere el día siguiente al último entrenado |
| Rutinas | Lista, creación manual (plantilla Core + 3 días), edición de bloques y ejercicios, reordenar, activar |
| Importar | PDF, imagen de la galería o foto con la cámara → lectura con Gemini → **pantalla de revisión** editable → guardar |
| Videos | Búsqueda automática en YouTube al crear o importar; cambiar el video desde resultados o pegando un enlace |
| Entrenar | Series con reps y kg, precarga del último peso, temporizador de descanso con vibración, retomar sesión abierta |
| Progreso | Peso máximo por sesión de cada ejercicio, con gráfico e historial |

Esquemas de repeticiones aceptados: `12-10-8-8`, `4x10`, `4×12-10`, `3x30s`, `12/10/8`, o texto libre (AMRAP) con número de series.

## Estructura

```
src/app/            rutas de Expo Router
  (auth)/           sign-in, sign-up, forgot-password
  (app)/(tabs)/     Hoy, Rutinas, Progreso, Perfil
  (app)/…           routine, exercise, import, workout, progress, video
src/components/     UI con los tokens de D3 (ui.tsx, Icon.tsx, …)
src/lib/            supabase, api (consultas), reps (esquemas), theme (tokens claro/oscuro)
supabase/
  migrations/       esquema + RLS + bucket de Storage
  functions/        parse-routine y ai-coach (Gemini), youtube-search (YouTube Data API), delete-account
```

## Puesta en marcha

### 1. Supabase (desde el panel, sin CLI)

1. **Proyecto:** en tu organización, *New project* → nombre `forja`, región *South America (São Paulo)*, guardá la contraseña de la base.
2. **Base de datos:** *SQL Editor* → *New query* → pegá todo `supabase/migrations/20261210000000_init.sql` → *Run*. Crea tablas, RLS, el bucket `routine-files` y sus políticas.
   Después corré, en orden y una sola vez cada uno, los demás archivos de `supabase/migrations/` (`20261211000000_set_target_reps.sql` guarda el objetivo de reps de cada serie; `20261211010000_equipment.sql` agrega el tipo de carga: barra, mancuernas, polea, máquina con discos o peso corporal; `20261214000000_set_parts.sql` guarda los tramos de las series compuestas, como un drop set 6+15 con dos pesos; `20261215000000_v12.sql` agrega el RIR por serie y las superseries; `20261216000000_v13.sql` peso, medidas, fotos de progreso y grupo muscular; `20261217000000_v20.sql` compartir rutinas y modo entrenador). Para un proyecto que ya está en producción, seguí [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).
3. **Secretos:** *Edge Functions* → *Secrets* → agregá `GEMINI_API_KEY` y `YOUTUBE_API_KEY` (opcional `GEMINI_MODEL`, por defecto `gemini-2.5-flash`).
   - Gemini: clave en [Google AI Studio](https://aistudio.google.com/apikey).
   - YouTube: [Google Cloud Console](https://console.cloud.google.com) → habilitar *YouTube Data API v3* → *Credentials* → *API key*. Cuota gratis: 10.000 unidades/día; cada búsqueda cuesta 100, por eso hay caché compartida de 30 días.
4. **Funciones:** *Edge Functions* → *Deploy a new function* → *Via Editor*. Creá `parse-routine`, `youtube-search`, `ai-coach` y `delete-account` pegando el `index.ts` de cada carpeta de `supabase/functions/` (cada archivo es autosuficiente). Dejá activada la verificación de JWT.
5. **Recuperar contraseña con código:** *Authentication* → *Emails* → *Templates* → *Reset password*:
   - **Subject:** `Tu código de FORJA: {{ .Token }}`
   - **Body:** pegá `supabase/templates/recovery.html` (diseño D3, con el código grande y aviso de seguridad).
   La app usa el código en lugar del enlace, así funciona en Expo Go sin configurar enlaces profundos.
   Con el mismo diseño, en la misma sección:
   - **Confirm signup:** Subject `Activá tu cuenta de FORJA: {{ .Token }}`, Body `supabase/templates/confirmation.html` (la app pide el código al registrarse; el botón del mail también confirma).
   - **Change email address:** Subject `Confirmá tu nuevo email en FORJA`, Body `supabase/templates/email-change.html`.
6. (Opcional) *Authentication* → *Sign In / Providers* → *Email*: desactivá *Confirm email* mientras probás.

Con la CLI es equivalente: `supabase link`, `supabase db push`, `supabase secrets set ...` y `supabase functions deploy`.

### 2. App

```sh
cp .env.example .env        # URL y clave publicable: botón Connect del proyecto, o Settings → API Keys
npm install
npx expo start
```

Escaneá el QR con **Expo Go**. Si cambiás el `.env`, reiniciá con `npx expo start --clear`.

## Comandos

```sh
npx tsc --noEmit     # typecheck
npx expo lint        # lint
npx expo-doctor      # chequeo de dependencias y configuración
```

## Build y releases

- Generar el APK para Android: [docs/BUILD.md](docs/BUILD.md)
- Publicar en las tiendas: [docs/PLAY.md](docs/PLAY.md) (Google Play) y [docs/APPSTORE.md](docs/APPSTORE.md) (App Store)
- Plan de próximas versiones: [docs/ROADMAP.md](docs/ROADMAP.md)
- Desarrollo (Supabase local) vs producción: [docs/ENTORNOS.md](docs/ENTORNOS.md)
- Ramas: se trabaja en `Develop`; `main` es la rama productiva de la que salen los builds.

## Seguridad

- Todas las tablas tienen RLS por `user_id = auth.uid()`; los archivos van a `routine-files/{uid}/`.
- Las claves de Gemini y YouTube solo existen en las Edge Functions; la app usa la clave publicable de Supabase.
- `youtube_cache` es de solo lectura para usuarios; la escribe la función con service role.
