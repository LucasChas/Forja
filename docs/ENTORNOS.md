# Entornos: desarrollo y producción

| | Desarrollo | Producción |
|---|---|---|
| Rama | `Develop` | `main` |
| Cómo se corre | `npx expo start` (Expo Go) | APK de EAS: `npm run build:apk` |
| De dónde saca Supabase | tu `.env` | variables de EAS, entorno `production` |
| Base de datos | Supabase local (`supabase start`) | proyecto de Supabase en la nube |
| Nombre de la app | FORJA Dev (cartel rojo “DESARROLLO”) | FORJA |
| Identificador Android | `com.forja.app.dev` | `com.forja.app` |

**Son dos bases distintas.** Un usuario creado en local no existe en producción y al revés.
Para usar producción tenés que registrarte de nuevo ahí (y confirmar el mail).

## Qué asegura que no se mezclen
- El `.env` está en `.gitignore`: nunca viaja al build de EAS.
- `eas.json` fija `EXPO_PUBLIC_APP_ENV=production` y usa las variables del entorno `production` de EAS.
- `npm run build:apk` solo buildea si estás en `main`, sin cambios sin commitear y al día con GitHub.
- Fuera de producción la app muestra el cartel **DESARROLLO · Supabase local** en el login y en el perfil.

## Cada cambio de base de datos se aplica en los dos lados
| Qué | Local | Producción |
|---|---|---|
| Migraciones (`supabase/migrations`) | `supabase db reset` o `supabase migration up` | SQL Editor, en orden, o `supabase db push` |
| Edge Functions | `supabase functions serve` | Dashboard → Edge Functions → Deploy |
| Secretos (Gemini, YouTube) | `supabase/functions/.env` | Edge Functions → Secrets |
| Plantillas de mail (`supabase/templates`) | `config.toml` | Authentication → Emails → Templates |
| Envío de mails | no se envían: se ven en Mailpit, http://127.0.0.1:54324 | SMTP propio (Authentication → Emails → SMTP Settings) |
| Confirmar email al registrarse | apagado por defecto (`enable_confirmations = false`) | encendido |
| Site URL (adónde lleva el link del mail) | `http://127.0.0.1:3000` | `https://lucaschas.github.io/Forja/confirmado/` |

Por eso en local “todo anda” sin mails: el CLI no exige confirmar la cuenta.
Si querés probar el flujo real en local, poné `enable_confirmations = true` en `[auth.email]` de `supabase/config.toml` y mirá los mails en Mailpit.

## Página “Cuenta verificada”
El botón **Confirmar cuenta** del mail verifica la cuenta en Supabase y redirige al **Site URL**.
Esa página está en `docs/confirmado/index.html` y se publica con GitHub Pages:

1. GitHub → repo Forja → **Settings → Pages** → Source: *Deploy from a branch* → `main` / `/docs` → Save.
2. En 1–2 minutos queda en `https://lucaschas.github.io/Forja/confirmado/`.
3. Supabase (producción) → **Authentication → URL Configuration** → **Site URL** = esa dirección.

La página muestra “Tu cuenta está verificada”, o “El enlace venció” si se usó tarde o dos veces, y en el teléfono ofrece **Abrir FORJA**.
