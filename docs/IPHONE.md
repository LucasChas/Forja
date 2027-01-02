# FORJA en tu iPhone, de punta a punta

En iPhone no hay APK. El equivalente es un **IPA**, y Apple solo deja instalarlo de dos formas:

| Forma | Para qué | Necesita |
|---|---|---|
| **Instalación directa** (perfil `ios-prueba`) | Probar vos, con un link o un QR, como el APK | Cuenta de Apple Developer y registrar cada iPhone (hasta 100 por año) |
| **TestFlight** (perfil `production`) | Probadores sin registrar el teléfono, y el camino a la App Store | Cuenta de Apple Developer y la app creada en App Store Connect |

No hace falta una Mac: EAS compila en la nube.

Esta guía va por la **instalación directa**. TestFlight está al final.

---

## Paso 0 · Lo que tiene que estar antes

1. **Apple ID** con verificación en dos pasos activada (Ajustes → tu nombre → Inicio de sesión y seguridad).
2. **Apple Developer Program** (99 USD por año): app **Apple Developer** en el iPhone → Inscribirse ahora → Persona física → DNI o pasaporte → pago. Apple lo aprueba en 1 o 2 días.
3. En la compu, el proyecto actualizado:
   ```bash
   git checkout Develop
   git pull
   npm ci
   ```

Comprobá que la cuenta esté activa: en developer.apple.com → Account tiene que aparecer **Membership: Apple Developer Program**.

## Paso 1 · Registrar tu iPhone

Apple solo deja instalar la app en iPhones que conoce.

```bash
npx eas-cli device:create
```

1. Si te pide, iniciá sesión con tu Apple ID y el código de dos pasos que llega al iPhone.
2. Elegí tu **equipo** (Team): es tu nombre.
3. Elegí **Website**: te muestra un **link y un QR**.
4. En el iPhone, abrí el link o el QR con la **cámara** o **Safari** (no con Chrome).
5. Tocá **Permitir** para descargar el perfil de configuración.
6. En el iPhone: **Ajustes → Perfil descargado** (aparece arriba de todo) → **Instalar** → código del iPhone → **Instalar**.
7. La página confirma el registro. En la terminal podés verlo con `npx eas-cli device:list`.

## Paso 2 · Compilar el IPA

```bash
npx eas-cli build -p ios --profile ios-prueba
```

EAS hace preguntas la primera vez. Respondé así:

| Pregunta | Respuesta |
|---|---|
| Do you want to log in to your Apple account? | **Yes** → Apple ID, contraseña y código de dos pasos |
| Select a team | tu nombre |
| Generate a new Apple Distribution Certificate? | **Yes** |
| Generate a new Apple Provisioning Profile? | **Yes** |
| Select devices for the ad hoc build | marcá tu iPhone con la barra espaciadora → Enter |

Tarda unos 15 a 25 minutos. Al terminar, te da un **link y un QR**. También queda en expo.dev → proyecto forja → Builds.

EAS guarda los certificados: las próximas veces no vuelve a preguntar (salvo que agregues otro iPhone).

## Paso 3 · Instalar en el iPhone

1. Abrí el link o el QR del build con la **cámara** o **Safari**.
2. Tocá **Install** → **Instalar**. El ícono de FORJA aparece en la pantalla de inicio (se descarga en unos segundos).
3. **Modo de desarrollador** (iOS 16 o más, solo la primera vez): si al abrir FORJA dice que necesita el modo de desarrollador:
   - Ajustes → **Privacidad y seguridad** → abajo de todo, **Modo de desarrollador** → activar.
   - El iPhone se reinicia. Al prender, tocá **Activar** y poné el código.
4. Abrí FORJA e iniciá sesión con tu cuenta de siempre.

## Paso 4 · Qué probar en iPhone

- Notas del entrenamiento con el teclado abierto.
- Detalle de un entrenamiento (Inicio → Ver detalle).
- **Perfil → Reloj**: elegí iPhone y Apple Watch. Los avisos del descanso llegan al Apple Watch como notificación.
- Samsung Health y la app del reloj **no** están en iPhone: son de Android. El equivalente (Apple Health y app para Apple Watch) está en el plan para más adelante.

## Paso 5 · Actualizaciones

- **Cambios de pantallas y lógica**: cuando `main` esté en 2.1.0, `npm run update` llega también al iPhone sin reinstalar.
- **Cambios nativos** (librerías nuevas, permisos, versión): repetir el paso 2 y el paso 3.

## Agregar otro iPhone

1. `npx eas-cli device:create` y registrarlo desde ese iPhone (paso 1).
2. Volver a compilar (paso 2). EAS pregunta si querés actualizar el perfil con el nuevo iPhone: **Yes**.
3. Instalar desde el link nuevo.

## Problemas comunes

| Qué pasa | Qué hacer |
|---|---|
| "No se puede instalar la app" o se queda en "Esperando" | El iPhone no estaba en el build. Revisá `npx eas-cli device:list` y repetí el paso 2 marcándolo. |
| El link no abre nada | Abrilo con Safari, no con Chrome ni desde WhatsApp. |
| EAS dice que no tenés equipo o membresía | La inscripción a Apple Developer todavía no está aprobada. |
| Pide el modo de desarrollador y no aparece | Abrí FORJA una vez (falla) y después la opción aparece en Privacidad y seguridad. |

---

## TestFlight (para más adelante o para otros probadores)

1. En **appstoreconnect.apple.com** → Apps → **+** → Nueva app: plataforma iOS, nombre FORJA, idioma Español, bundle ID **com.forja.app**, SKU `forja`.
2. Compilar y subir:
   ```bash
   npx eas-cli build -p ios --profile production
   npx eas-cli submit -p ios --latest
   ```
3. En App Store Connect → FORJA → **TestFlight**: esperar que termine de procesar (10 a 30 min) y agregarte como probador interno.
4. En el iPhone: app **TestFlight** de la App Store → FORJA → Instalar.

Publicar en la App Store: ver [APPSTORE.md](APPSTORE.md).
