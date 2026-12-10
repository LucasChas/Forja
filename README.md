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
  functions/        parse-routine (Gemini) y youtube-search (YouTube Data API)
```

## Puesta en marcha

### 1. Supabase

1. Creá un proyecto en [supabase.com](https://supabase.com).
2. Aplicá la migración `supabase/migrations/20261210000000_init.sql`, con la CLI (`supabase link` y `supabase db push`) o pegándola en el SQL Editor.
3. Cargá los secretos de las funciones y desplegalas:
   ```sh
   supabase secrets set GEMINI_API_KEY=... YOUTUBE_API_KEY=...
   # opcional: supabase secrets set GEMINI_MODEL=gemini-2.5-flash
   supabase functions deploy parse-routine
   supabase functions deploy youtube-search
   ```
   - Gemini: clave en Google AI Studio.
   - YouTube: Google Cloud Console → habilitar *YouTube Data API v3* → crear clave. Cuota gratis: 10.000 unidades/día; cada búsqueda cuesta 100, por eso hay caché compartida de 30 días.
4. **Recuperación de contraseña con código:** en *Authentication → Email Templates → Reset password*, incluí el código en la plantilla, por ejemplo:
   ```html
   <h2>Recuperá tu contraseña</h2>
   <p>Tu código es: <strong>{{ .Token }}</strong></p>
   ```
   La app usa el código en lugar del enlace, así funciona en Expo Go sin configurar enlaces profundos.
5. (Opcional) En *Authentication → Providers → Email* podés desactivar "Confirm email" mientras probás.

### 2. App

```sh
cp .env.example .env        # completá URL y clave publicable (Project Settings → API)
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

## Seguridad

- Todas las tablas tienen RLS por `user_id = auth.uid()`; los archivos van a `routine-files/{uid}/`.
- Las claves de Gemini y YouTube solo existen en las Edge Functions; la app usa la clave publicable de Supabase.
- `youtube_cache` es de solo lectura para usuarios; la escribe la función con service role.
