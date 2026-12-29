# Publicar FORJA en el App Store (iPhone)

No hace falta una Mac: EAS compila la app de iPhone en la nube y la sube a Apple.
Para Android, ver [PLAY.md](PLAY.md).

## Lo que ya está listo en la app

- Identificador `com.forja.app`, nombre FORJA, ícono y pantalla de inicio.
- **Solo iPhone** (sin iPad): no hace falta subir capturas de iPad.
- **Eliminar cuenta** desde la app (Perfil → Eliminar cuenta). Apple lo exige.
- **Permiso para la IA**: antes de mandar algo a Google Gemini la app pide permiso, y se puede desactivar en Perfil → Funciones con IA. Apple exige avisar y pedir permiso antes de compartir datos con una IA de terceros.
- Textos de permisos (cámara y fotos) que explican los dos usos: importar el plan y las fotos de progreso.
- **Cifrado declarado**: la app solo usa HTTPS, así que Apple no pide el cuestionario de exportación en cada envío.
- Páginas públicas: [privacidad](https://lucaschas.github.io/Forja/privacidad/) y [soporte](https://lucaschas.github.io/Forja/soporte/).
- No hace falta "Iniciar sesión con Apple": la app solo tiene email y contraseña.

## 1. Cuenta de Apple Developer

1. Entrá a <https://developer.apple.com/programs/enroll/> con tu Apple ID. Tiene que tener la verificación en dos pasos activada.
2. Elegí **Individual** y pagá los USD 99 por año.
3. Apple revisa tu identidad: tarda de 1 a 3 días. Te llega un mail cuando está activa.

## 2. Crear la app en App Store Connect

1. Entrá a <https://appstoreconnect.apple.com> → **Apps** → **+** → **Nueva app**.
2. Completá:
   - Plataforma: **iOS**
   - Nombre: `FORJA`. Si está tomado, probá `FORJA Gym` (el nombre en el teléfono sigue siendo FORJA).
   - Idioma principal: **Español (México)**, que es el español latino que ofrece Apple.
   - ID del paquete: `com.forja.app`. Si no aparece en la lista, corré primero el paso 3: EAS lo registra solo.
   - SKU: `forja-001` (cualquier texto, no se ve).
   - Acceso: Acceso total.

> Si Apple dice que `com.forja.app` ya está en uso por otra cuenta, hay que cambiarlo (por ejemplo `com.lucaschas.forja`) en `app.json` antes de seguir. Avisame y lo cambio.

## 3. Construir la app de iPhone

En tu computadora, desde `main` actualizado:

```bash
git checkout main
git pull
npm ci
npm run build:ios
```

La primera vez EAS te pregunta:
1. **Apple ID y contraseña**, y el código de verificación que te llega al iPhone.
2. **Team**: elegí el tuyo.
3. Si querés que genere los certificados y el perfil de distribución: **Sí** a todo. Los guarda EAS; no tenés que tocar nada en el portal de Apple.

Tarda entre 15 y 30 minutos.

## 4. Subirla y probarla con TestFlight

```bash
npm run submit:ios
```

- La primera vez te pide elegir la app de App Store Connect y crea una clave de API de Apple. Aceptá lo que propone.
- Apple procesa el build entre 10 y 30 minutos. Llega un mail cuando está.
- En App Store Connect → **TestFlight** → agregate como tester interno.
- En el iPhone instalá **TestFlight** desde el App Store y desde ahí instalá FORJA.

Probá la lista de [DESPLIEGUE.md](DESPLIEGUE.md), paso 5.

## 5. Completar la ficha

En App Store Connect → tu app → **Distribución**:

| Campo | Qué poner |
|---|---|
| Capturas | 3 a 10 capturas de **iPhone 6,9"** (1320 × 2868). Sirven de base las de `docs/mockups/`. |
| Texto promocional | `Tu plan del gimnasio, serie por serie.` |
| Descripción | Qué hace: importar el plan del entrenador con IA (PDF, foto o texto), anotar series sin conexión, temporizador de descanso, progresión sugerida, progreso por músculo, fotos y medidas, modo entrenador. |
| Palabras clave | `gimnasio,rutina,entrenamiento,pesas,progreso,series,repeticiones,fuerza,entrenador,gym` |
| URL de soporte | `https://lucaschas.github.io/Forja/soporte/` |
| URL de privacidad | `https://lucaschas.github.io/Forja/privacidad/` |
| Categoría | Salud y forma física |
| Copyright | `2026 Lucas Chas` (o como quieras figurar) |
| Clasificación por edad | Cuestionario: todo en "No" o "Ninguno". Queda 4+ o 9+. |

### Privacidad de la app (el formulario de "etiquetas")

En **App Privacy** → *Get Started*. FORJA **no rastrea** al usuario (no hay publicidad ni datos compartidos con terceros para eso).

| Tipo de dato | Se recopila | Vinculado al usuario | Para rastreo | Uso |
|---|---|---|---|---|
| Información de contacto → Email | Sí | Sí | No | Funcionalidad de la app |
| Información de contacto → Nombre | Sí | Sí | No | Funcionalidad de la app |
| Salud y ejercicio → Ejercicio (entrenamientos) | Sí | Sí | No | Funcionalidad de la app |
| Salud y ejercicio → Salud (peso y medidas) | Sí | Sí | No | Funcionalidad de la app |
| Contenido del usuario → Fotos | Sí | Sí | No | Funcionalidad de la app |
| Contenido del usuario → Otro contenido (planes importados, notas) | Sí | Sí | No | Funcionalidad de la app |
| Identificadores → ID de usuario | Sí | Sí | No | Funcionalidad de la app |

No marques ubicación, contactos, compras, historial de navegación, diagnósticos ni datos de uso: la app no los junta.

## 6. Mandar a revisión

1. En la versión 2.1.0, elegí el build que subiste.
2. **Información para la revisión de la app**:
   - Iniciar sesión: **sí**. Creá una cuenta de prueba en el Supabase productivo, con una rutina cargada y un par de entrenamientos, y poné el email y la contraseña.
   - Notas: `Para eliminar la cuenta: Perfil → Eliminar cuenta. Las funciones con IA (importar, armar rutina, analizar) piden permiso antes de enviar datos a Google Gemini y se pueden desactivar en Perfil → Funciones con IA.`
3. **Agregar para revisión** → **Enviar**. Suele tardar 1 o 2 días.

Si Apple rechaza algo, el mensaje llega a App Store Connect → **Resolution Center**. Pasame el texto y lo resolvemos.

## Actualizaciones

- Cambios solo de pantallas o lógica: `npm run update` desde `main`. Llega a Android y a iPhone sin pasar por la revisión.
- Cambios nativos o de `app.json`: subí `version` en `app.json`, generá builds nuevos (`npm run build:ios` y `npm run build:play`) y subilos con `npm run submit:ios` y `npm run submit:play`.
