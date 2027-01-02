# Publicar FORJA en Google Play

Esta guía es para cuando quieras publicar en la tienda. Para instalar el APK en tu teléfono alcanza con [BUILD.md](BUILD.md).

## Lo que ya está listo en la app

- Perfil de build `production` en `eas.json`: genera un **AAB**, el formato que pide Play, y sube el número de versión solo.
- **Eliminar cuenta** desde la app (Perfil → Eliminar cuenta) y página web con instrucciones. Play exige las dos.
- **Política de privacidad** y **página de soporte** publicadas en GitHub Pages.
- **Permiso para la IA**: la app pide permiso antes de mandar datos a Google Gemini y se puede desactivar en Perfil.
- Sin permisos de más: el micrófono está bloqueado.
- Ícono, nombre e id del paquete `com.forja.app`.

## 1. Cuenta de desarrollador

1. Entrá a <https://play.google.com/console> y creá la cuenta. Es un pago único de USD 25.
2. Completá la verificación de identidad que pide Google.
3. Las cuentas personales nuevas tienen que hacer una **prueba cerrada**: 12 personas probando durante 14 días antes de poder publicar. Conviene arrancarla cuanto antes.

## 2. Crear la app en la consola

1. **Crear app** → Nombre: `FORJA` · Idioma: Español (Latinoamérica) · App · Gratis.
2. En **Contenido de la app**:
   - **Política de privacidad**: `https://lucaschas.github.io/Forja/privacidad/`
   - **Eliminación de la cuenta**: marcá que se puede pedir desde la app y poné la URL `https://lucaschas.github.io/Forja/eliminar-cuenta/`
   - **Acceso a la app**: Play prueba la app, así que necesita entrar. Creá una cuenta de prueba en el Supabase productivo y pasá email y contraseña.
   - **Anuncios**: No.
   - **Clasificación de contenido**: cuestionario → categoría "Utilidades / productividad", sin contenido sensible.
   - **Público objetivo**: 18+ (o 13+).
   - **Seguridad de los datos**: ver la tabla de abajo.
3. **Ficha de la tienda**: descripción corta, descripción larga, ícono de 512×512, gráfico de funciones de 1024×500 y entre 2 y 8 capturas de teléfono. Las de `docs/mockups/` sirven como base.
4. Cargá un **email de contacto**. Es el que nombran la política de privacidad y la página para eliminar la cuenta.

### Seguridad de los datos (formulario de Play)

| Dato | ¿Se recopila? | ¿Se comparte? | Para qué | ¿Obligatorio? |
|---|---|---|---|---|
| Email | Sí | No | Funcionalidad de la app, gestión de cuenta | Sí |
| Nombre | Sí | No | Funcionalidad de la app | No |
| Fotos (progreso) | Sí | No | Funcionalidad de la app | No |
| Estado físico (peso, medidas, entrenamientos) | Sí | No* | Funcionalidad de la app | No |
| Archivos (plan importado) | Sí | No* | Funcionalidad de la app | No |
| Salud: frecuencia cardíaca, calorías (Health Connect) | No** | No | Funcionalidad de la app | No |

\*\* Se leen y se muestran en el teléfono, no salen del equipo. Igual hay que completar la **declaración de permisos de Health Connect** en Play Console (Contenido de la app → Permisos de salud): para cada permiso (`READ/WRITE_EXERCISE`, `READ_HEART_RATE`, `READ_ACTIVE_CALORIES_BURNED`, `READ/WRITE_WEIGHT`) se explica que es para registrar entrenamientos y mostrar el pulso de cada sesión. Google lo revisa a mano y puede tardar unos días.

\* Google Gemini procesa los planes y resúmenes cuando usás la IA. En Play eso cuenta como "proveedor de servicios", no como "compartir".

Además:
- Datos cifrados en tránsito: **Sí**.
- El usuario puede pedir que se borren: **Sí**.

## 3. Construir el AAB

Desde `main` actualizado, con todo commiteado:

```bash
git checkout main && git pull
npm ci
npm run build:play
```

Al terminar, EAS te da un link para descargar el `.aab`.

## 4. Subirlo

Hay dos formas:

- **A mano:** Play Console → Pruebas → Prueba cerrada (o Producción) → Crear versión → subí el `.aab` → notas de la versión → Revisar → Publicar.
- **Con EAS Submit** (recomendado de la segunda versión en adelante). Google exige que la **primera** versión se suba a mano.
  1. En Google Cloud, creá una *service account* con acceso a la Play Console y descargá la clave JSON. EAS explica los pasos en <https://docs.expo.dev/submit/android/>.
  2. Guardala con el nombre `forja-play-key.json` en la carpeta **que contiene** el proyecto (al lado de `Forja/`, no adentro). Así nunca entra al repo; igual el `.gitignore` la bloquea.
  3. Desde `main`: `npm run submit:play`. Sube el último AAB a **Prueba interna** como borrador; lo pasás a cerrada o producción desde la consola.

## 5. Actualizaciones

- Para cambios solo de código JS, después de pasar a `main`: `npm run update`. Llega a quienes ya tienen la app, sin pasar por la revisión de Play.
- Si agregás módulos nativos o cambiás `app.json`: subí `version` (por ejemplo 2.1.0) y generá otro AAB con `npm run build:play`.

## Pendiente para versiones futuras

- **Widget de Android**: necesita código nativo propio. Está en el [plan de releases](ROADMAP.md).
- **App del reloj (Wear OS)**: se publica en la misma ficha agregando el formato *Wear OS* (Configuración avanzada → Formatos), con capturas redondas. Ver [RELOJ.md](RELOJ.md).
- **App Store** (iPhone): ver [APPSTORE.md](APPSTORE.md). Para instalar en tu iPhone antes de publicar: [IPHONE.md](IPHONE.md).
