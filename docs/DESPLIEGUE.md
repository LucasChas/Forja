# Pasar FORJA 2.0 a producción

Checklist para llevar todo lo desarrollado (v1.1 → v2.0) al Supabase productivo y a un APK nuevo.
Hacelo **en este orden**: primero la base, después las funciones y al final el APK. Así la app nueva nunca encuentra una base vieja.

> Todo se hace sobre el proyecto **productivo** de Supabase (el `xxxx.supabase.co`), no el local.

---

## Paso 1 · Migraciones de la base (SQL Editor)

Supabase → tu proyecto productivo → **SQL Editor** → **New query**. Pegá el contenido **completo** de cada archivo, tocá **Run** y esperá el *Success* antes de pasar al siguiente.

| # | Archivo | Qué agrega | ¿Ya lo corriste? |
|---|---|---|---|
| 1 | `supabase/migrations/20261214000000_set_parts.sql` | Series compuestas (drop set 6+15) | Probablemente sí, salió con la versión anterior. Si dudás, correlo igual. |
| 2 | `supabase/migrations/20261215000000_v12.sql` | RIR por serie y superseries | Nuevo |
| 3 | `supabase/migrations/20261216000000_v13.sql` | Peso y medidas, fotos de progreso (bucket privado `progress-photos`), grupo muscular | Nuevo |
| 4 | `supabase/migrations/20261217000000_v20.sql` | Compartir rutinas y modo entrenador | Nuevo |

- Todas se pueden correr **más de una vez** sin romper nada: si una ya estaba aplicada, Supabase muestra avisos (*NOTICE … already exists, skipping*) y sigue. Esos avisos no son errores.
- Si alguna vez te salteaste una de las primeras (`20261211000000_set_target_reps.sql` o `20261211010000_equipment.sql`), corrélas antes que la 1.

**Verificación:** en **Table Editor** tienen que aparecer `body_metrics`, `progress_photos`, `routine_shares`, `coach_codes`, `coach_links` y `routine_assignments`. En **Storage**, el bucket `progress-photos`.

---

## Paso 2 · Edge Functions

Supabase → **Edge Functions**. En cada una dejá activada la **verificación de JWT**.

| Función | Acción | Para qué |
|---|---|---|
| `parse-routine` | **Actualizar**: abrila → *Code* → reemplazá todo por `supabase/functions/parse-routine/index.ts` → *Deploy* | Importar pegando texto, superseries y reintentos de la IA |
| `ai-coach` | **Crear**: *Deploy a new function* → *Via Editor* → nombre `ai-coach` → pegá `supabase/functions/ai-coach/index.ts` | La IA arma rutinas y analiza el progreso |
| `delete-account` | **Crear**: igual que la anterior, nombre `delete-account` → pegá `supabase/functions/delete-account/index.ts` | Eliminar cuenta (Google Play lo exige) |
| `youtube-search` | Sin cambios | — |

Con la CLI es lo mismo en una línea:
```bash
npx supabase functions deploy parse-routine ai-coach delete-account --project-ref TU_REF
```

**Secretos:** no hay que agregar ninguno nuevo. `ai-coach` usa el mismo `GEMINI_API_KEY`, y `delete-account` usa la clave secreta que Supabase ya les da a las funciones. Nunca pongas esas claves en la app ni en `.env`.

---

## Paso 3 · GitHub Pages y Auth (una sola vez, si no lo hiciste)

1. **GitHub** → el repo → *Settings* → *Pages* → *Source: Deploy from a branch* → rama `main`, carpeta `/docs` → *Save*. Publica:
   - `https://lucaschas.github.io/Forja/confirmado/` (confirmación de cuenta)
   - `https://lucaschas.github.io/Forja/r/` (links de rutinas compartidas)
   - `https://lucaschas.github.io/Forja/privacidad/` y `/eliminar-cuenta/` (para Google Play)
2. **Supabase** → *Authentication* → *URL Configuration* → **Site URL**: `https://lucaschas.github.io/Forja/confirmado/`

---

## Paso 4 · APK nuevo

La versión pasó a **2.0.0** y se sumaron módulos nativos (notificaciones, pantalla encendida, compartir, captura de imagen, id offline). Por eso hace falta **instalar un APK nuevo**: `npm run update` no alcanza esta vez.

En tu computadora, en la carpeta del proyecto:

```bash
git checkout main
git pull
npm ci
npm run build:apk
```

- `npm ci` instala exactamente lo del `package-lock.json` y no ensucia el repo.
- `build:apk` verifica que estés en `main`, sin cambios y al día con GitHub, y lanza el build en EAS con el Supabase productivo.
- Tarda unos 10–20 minutos. Al final te da un link y un QR.

**Instalar:** abrí el link en el teléfono → descargá el APK → instalalo **encima** del anterior. No hace falta desinstalar y no perdés la sesión, porque es la misma app firmada con la misma clave.

Desde esta versión, los cambios que sean solo de código se publican con `npm run update` sin reinstalar. Ver [BUILD.md](BUILD.md).

---

## Paso 5 · Probar en el teléfono (10 minutos)

- [ ] Entrar con tu cuenta; en Perfil → versión dice **2.0.0** y no aparece la etiqueta "DESARROLLO".
- [ ] Empezar un entrenamiento: el descanso suena y vibra con la pantalla apagada.
- [ ] Modo avión → marcar 2 series → aparece "Sin conexión · N cambios" → sacar el modo avión → el aviso desaparece solo.
- [ ] Progreso → Cuerpo → cargar el peso de hoy y una foto.
- [ ] Progreso → "Analizar mi progreso" (prueba `ai-coach`).
- [ ] Rutinas → "Armar con IA" (prueba `ai-coach`) e Importar → "Pegar texto" (prueba `parse-routine`).
- [ ] Una rutina → Compartir → abrir el link en otro teléfono con FORJA.
- [ ] Perfil → Entrenador → "Soy entrenador" muestra tu código.

Si algo dice **"Falta aplicar la migración…"** o **"Falta publicar la función…"**, el mensaje indica qué paso de esta guía quedó sin hacer.

---

## Y en desarrollo (Supabase local)

Para que `Develop` también tenga todo en tu Supabase local:

```bash
npx supabase migration up          # aplica las migraciones nuevas
npx supabase functions serve       # sirve parse-routine, ai-coach, delete-account y youtube-search
```
