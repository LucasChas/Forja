# FORJA en el reloj — plan de integración

Objetivo: ver el entrenamiento y los avisos en el reloj (Galaxy Watch primero) sin sacar el teléfono del bolsillo.
Se hace en `Develop` y se prueba en local antes de pensar en las tiendas.

## Qué reloj sirve para qué

| Reloj | Sistema | Qué se puede |
|---|---|---|
| Galaxy Watch 4, 5, 6, 7, Ultra, 8 | Wear OS (Google) | Todo: avisos, Samsung Health y una app de FORJA en el reloj |
| Galaxy Watch 3, Active 2, Gear | Tizen | Solo los avisos que reenvía el teléfono. Samsung ya no acepta apps nuevas para Tizen. |
| Apple Watch | watchOS | Avisos ya funcionan solos. Una app propia es un proyecto aparte (más abajo). |

## Tu equipo

**Galaxy Watch 8** (Wear OS 6) con **Galaxy S24 Ultra** (Health Connect incluido): es la combinación que más permite. Se trabaja en local con **Expo Go**, sin Android Studio.

## Sección Reloj en la app ✅

Perfil → **Reloj**. Detecta el teléfono (Samsung, Pixel, otro Android o iPhone), elegís tu reloj (Galaxy Watch, Pixel / Wear OS, Apple Watch, Garmin, Amazfit, Huawei, Xiaomi, Fitbit u otro) y muestra los pasos para esa combinación:
- Permiso de notificaciones (con botón a Ajustes) y, en Android, sacar FORJA del ahorro de batería.
- Qué tocar en la app del reloj (Galaxy Wearable, Pixel Watch, Watch, Garmin Connect, Zepp…).
- **Aviso de prueba**: bloqueás el teléfono y a los 8 segundos el reloj vibra.
- Opciones: pantalla encendida mientras entrenás (se apaga sola con Apple Watch, que solo recibe avisos con el iPhone bloqueado) y aviso 10 s antes.
- En Expo Go avisa que en las listas la app figura como "Expo Go".

## Las tres fases

### Fase 1 · Avisos en el reloj ✅ (hecha, sin código nativo)

El reloj muestra las notificaciones del teléfono. Ahora el descanso avisa dos veces:
- **10 s antes de terminar**: una vibración corta, con la próxima serie.
- **Al terminar**: vibración larga, con la próxima serie, por ejemplo `Press de banca · serie 3 de 4 · 10 reps × 30 kg por lado`.

En el reloj se lee qué viene sin mirar el teléfono. No usa código nativo, pero como la versión ya pasó a 2.1.0 (cambios para las tiendas), llega al teléfono con el próximo APK (`npm run build:apk` desde `main`). En local se prueba con `npm start`.

**Lo que tenés que configurar una vez** en el teléfono:
1. App **Galaxy Wearable** → Ajustes del reloj → **Notificaciones** → activá **FORJA**.
2. Desactivá "Mostrar solo cuando el teléfono no está en uso" si querés que vibre aunque tengas el teléfono desbloqueado.
3. En Ajustes de Android → Apps → FORJA → Notificaciones: dejá activados los canales "Fin del descanso" y "Aviso antes de terminar el descanso".

**Límite:** desde el reloj solo se lee; no se puede marcar la serie. Para eso es la fase 3.

### Fase 2 · Samsung Health (vía Health Connect) ✅ (programada, falta probar en el teléfono)

Samsung Health y Google comparten datos por **Health Connect**. Lo que ya hace FORJA:
- **Cada entrenamiento terminado se guarda en Health Connect** como "Entrenamiento de fuerza" con su duración, y aparece en Samsung Health. No se duplica si se vuelve a guardar.
- **Pulso del reloj**: en el detalle de cada entrenamiento (Historial → tocar uno) se ve el pulso promedio, el máximo y las kcal activas que midió el reloj en ese rato.
- **Peso**: el que anotás en Cuerpo se manda a Samsung Health, y con "Traer pesos de Samsung Health" se importan los de la balanza o el reloj (últimos 90 días).
- **Perfil → Reloj**: tarjeta "Samsung Health y Health Connect" para conectar, ver permisos y desconectar.

Código: `src/lib/health.ts` (carga la librería solo si existe, así Expo Go y iPhone no se rompen), `src/components/HeartCard.tsx`, `src/components/HealthImport.tsx`. En `app.json`: plugin `react-native-health-connect`, permisos de salud y `minSdkVersion 26`.

Para probarla:
1. Generar el APK nuevo: `npm run build:apk` (desde `main`, cuando se pase a producción) o un build de prueba desde `Develop`.
2. En el S24 Ultra: FORJA → Perfil → Reloj → **Conectar** y aceptar los permisos.
3. En Samsung Health → Ajustes → **Health Connect** → permitir que comparta pulso y peso.
4. Entrenar con el reloj puesto (en el reloj, empezá también un entrenamiento de pesas en Samsung Health para que mida el pulso seguido) y mirar el detalle al terminar.

Para Play, más adelante: el formulario de **permisos de salud** de la Play Console (Google lo revisa a mano) y la política de privacidad, que ya menciona Health Connect.

### Fase 3 · App de FORJA en el reloj (Wear OS) ✅ (programada, falta probar en el reloj)

**Qué se ve en el reloj**
- En espera: "Empezá un entrenamiento en el teléfono".
- Serie actual: ejercicio, "serie 2 de 4", reps y peso con botones − / + y el botón **HECHA**. Lo que ajustás en el reloj es lo que se guarda.
- Descanso: cuenta regresiva grande, vibra a los 10 s y al terminar, botones **+15** y **Ya** (saltar). Muestra qué sigue.
- La pantalla del reloj queda encendida mientras dura el entrenamiento.

**Cómo funciona**
- Teléfono → reloj: FORJA publica el estado del entrenamiento en el Data Layer de Wear OS (`/forja/state`). El reloj lo lee aunque abras la app después.
- Reloj → teléfono: mensajes `/forja/action` (serie hecha con reps y peso, saltar descanso, +15 s). Entran por la misma cola sin conexión de siempre, así que se suben aunque no haya señal.
- Código: módulo nativo `modules/forja-wear` (teléfono) y la app del reloj en `wear/` (Kotlin + Compose for Wear OS). El APK del reloj lo compila GitHub Actions (`.github/workflows/wear.yml`): **no hace falta Android Studio**.

**Requisito clave: la misma firma.** El reloj y el teléfono solo se hablan si las dos apps tienen el mismo id (`com.forja.app`, ya está) y están firmadas con **la misma clave** (la de EAS). Pasos, una sola vez, desde la compu:
1. `npx eas-cli credentials -p android` → perfil `production` → *Keystore* → **Download credentials**. Te da un `.jks` y muestra la contraseña del keystore, el alias y la contraseña de la clave. **No lo subas al repo** (`.gitignore` ya bloquea `*.jks`).
2. `base64 -w0 archivo.jks > keystore.txt` (en Windows: `certutil -encode archivo.jks keystore.txt` y borrar la primera y la última línea).
3. En GitHub → el repo → Settings → Secrets and variables → Actions → **New repository secret**, cuatro secretos: `FORJA_KEYSTORE_BASE64` (contenido de keystore.txt), `FORJA_KEYSTORE_PASSWORD`, `FORJA_KEY_ALIAS`, `FORJA_KEY_PASSWORD`.
4. Borrar `keystore.txt` y el `.jks` de la compu cuando termines (EAS siempre lo guarda).

Sin esos secretos el APK del reloj igual se compila, pero con una clave de prueba: abre, pero se queda en "No encuentro el teléfono".

**Ojo con Play:** si después FORJA se instala desde Google Play, Play la vuelve a firmar con su propia clave y el APK del reloj firmado con la de EAS deja de hablar con ella. En ese momento la app del reloj también se publica por Play (formato Wear OS en la misma ficha) y se resuelve solo.

**Instalar en el Galaxy Watch 8 sin computadora**
1. Descargar el APK: GitHub → Actions → "App del reloj (Wear OS)" → la última ejecución → *Artifacts* → `forja-reloj` (es un .zip con el .apk adentro; descomprimilo en el teléfono).
2. En el reloj: Ajustes → Acerca del reloj → Software → tocar 7 veces **Versión de software** → aparece *Opciones de desarrollador*. Ahí activar **Depuración ADB** y **Depuración inalámbrica** (reloj y teléfono en el mismo Wi-Fi).
3. En el teléfono instalar una app instaladora para relojes por ADB (por ejemplo *Bugjaeger* o *Wear Installer 2*, de Play Store).
4. En el reloj: Depuración inalámbrica → **Vincular dispositivo nuevo** → anotar IP, puerto y código, y cargarlos en la app instaladora.
5. Elegir el `.apk` y enviarlo. FORJA aparece en la lista de apps del reloj.
6. Cuando termines, apagá la depuración en el reloj (gasta batería).

**Probar:** abrir FORJA en el teléfono (APK nuevo, no Expo Go), empezar un bloque, abrir FORJA en el reloj. Tocar **HECHA** en el reloj tiene que marcar la serie en el teléfono y arrancar el descanso en los dos.

**Límites de esta primera versión**
- FORJA tiene que estar abierta en el teléfono (ya queda con la pantalla activa). Si está cerrada, el reloj no tiene a quién mandarle la serie.
- Las series compuestas (drop sets, etc.) se marcan desde el reloj con lo planificado; para cambiar sus partes, desde el teléfono.
- Todavía no hay pulso en vivo en el reloj ni "actividad en curso" en la esfera: el pulso se ve al terminar (fase 2).

## Expo Go y las fases 2 y 3

Expo Go es una app ya compilada que trae **solo** los módulos nativos de Expo. No se le puede agregar código nativo nuevo. Health Connect (fase 2) y el Data Layer del reloj (fase 3) son código nativo de Android que tiene que ir **adentro** del APK, y la app del reloj es otra app aparte, en Kotlin, que Expo Go no puede reemplazar. Por eso:
- **Fase 1 y la sección Reloj** funcionan en Expo Go.
- **Fases 2 y 3** en Expo Go no rompen nada: la tarjeta dice "disponible en la app instalada" y el entrenamiento simplemente no le manda nada al reloj. Se prueban con el **APK** de FORJA, que EAS compila en la nube (**sin Android Studio**).
- Podés seguir usando Expo Go para todo lo demás. Cuando cambie solo JavaScript, un `npm run update` llega también al APK sin reinstalarlo; si se agrega otra librería nativa, hace falta un APK nuevo.

## Lo que necesito de vos

1. ✅ Reloj: Galaxy Watch 8. Teléfono: S24 Ultra.
2. ✅ Sin Android Studio, seguir con Expo Go para el día a día.
3. Fase 2: instalar un APK de prueba de la versión 2.1.0 y conectar Samsung Health.
4. Fase 3: los 4 secretos de firma en GitHub (arriba) y activar la depuración inalámbrica en el reloj.

## Apple Watch (después)

- Los avisos de la fase 1 ya llegan al Apple Watch sin hacer nada.
- Equivalente de la fase 2: **Apple Health** (HealthKit), con una librería similar.
- Equivalente de la fase 3: app en **SwiftUI** para watchOS con WatchConnectivity. EAS puede compilarla (`expo-apple-targets`), pero para probarla hace falta una Mac con Xcode o un Apple Watch real con TestFlight.

## Orden recomendado

1. Fase 1 (hecha) → probala con tu reloj en el próximo entrenamiento.
2. APK 2.1.0 de prueba → fase 2 (Samsung Health y pulso).
3. Secretos de firma → APK del reloj → fase 3.
4. Después: pulso en vivo en el reloj, "actividad en curso" en la esfera y que el reloj funcione sin el teléfono.
