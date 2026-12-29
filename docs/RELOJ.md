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

### Fase 2 · Samsung Health (vía Health Connect)

Samsung Health y Google comparten datos por **Health Connect**. Con eso:
- **Cada entrenamiento de FORJA aparece en Samsung Health** como "Entrenamiento de fuerza", con su duración. Suma a tus objetivos de actividad.
- **Pulso del reloj en FORJA**: al terminar, FORJA lee de Health Connect el pulso que midió el reloj durante esa sesión y muestra promedio, máximo y calorías en el resumen y en el historial.
- **Peso corporal sincronizado**: el que cargás en una balanza o en Samsung Health aparece en Cuerpo, y al revés.

Qué hace falta:
- Librería `react-native-health-connect` con su plugin de Expo, y una pantalla de "por qué pedimos estos permisos" (Android la exige).
- **Build de desarrollo** (ver abajo): Expo Go no puede cargar módulos nativos.
- Teléfono con Android 14 o más (Health Connect viene incluido); en Android 9 a 13 se instala la app Health Connect.
- En Samsung Health → Ajustes → Health Connect: permitir que comparta pulso y peso.
- Para Play, más adelante: el formulario de **permisos de salud** de la Play Console y la política de privacidad actualizada. Google lo revisa a mano.
- Se descarta el SDK propio de Samsung Health: pide un acuerdo de socio con Samsung. Health Connect es el camino recomendado.

Estimado: 1 a 2 semanas.

### Fase 3 · App de FORJA en el reloj (Wear OS)

Lo que querés de verdad: entrenar desde la muñeca.

**Qué se vería en el reloj**
- Ejercicio actual, serie 2 de 4, reps objetivo y peso.
- Botón **Hecha** (la corona o el bisel ajustan reps y peso antes de marcar).
- Descanso con cuenta regresiva y vibración, y botones +15 s / saltar.
- Pulso en vivo durante la sesión.
- Queda fija en la esfera mientras dura el entrenamiento ("actividad en curso"), como un entrenamiento de Samsung Health.

**Cómo se arma**
- La app del reloj se escribe en **Kotlin con Jetpack Compose for Wear OS**. React Native no funciona bien en relojes, así que esa parte es nativa. Vive en el repo en `wear/`.
- El teléfono y el reloj hablan por la **Wearable Data Layer API** de Google:
  - Teléfono → reloj: el estado del entrenamiento (ejercicio, series, pesos, descanso).
  - Reloj → teléfono: "serie hecha", "reps / peso", "saltar descanso".
- En el teléfono hace falta un **módulo nativo de Expo** propio (`modules/forja-wear`) que mande y reciba esos mensajes, y un plugin de configuración.
- Lo que marcás en el reloj entra por la misma cola sin conexión que ya existe, así que se sube aunque no haya señal.
- El pulso lo da **Health Services** de Wear OS durante el ejercicio, y al terminar se guarda en Health Connect (fase 2).
- El reloj y el teléfono tienen que usar el mismo identificador (`com.forja.app`) y la **misma firma**. La de EAS se descarga con `eas credentials`.

**Cómo se prueba en local**
- Con **Android Studio**: emulador de reloj Wear OS emparejado con el emulador de teléfono, o
- Con tu Galaxy Watch: Ajustes → Acerca del reloj → tocar 7 veces "Versión de software" → Opciones de desarrollador → **Depuración ADB** y **Depuración por Wi-Fi**, y se instala desde la compu.

**Para publicarla después**: en Play Console se agrega el formato **Wear OS** a la misma ficha, con capturas redondas y las pautas de calidad de Wear OS.

Estimado: 3 a 5 semanas, sobre todo por las pruebas en el reloj real.

**Riesgo principal:** si FORJA está cerrada en el teléfono, el reloj no tiene a quién mandarle la serie. En la primera versión el entrenamiento se empieza en el teléfono (que ya queda con la pantalla activa). Más adelante se puede hacer que el reloj funcione solo.

## Expo Go y las fases 2 y 3

Expo Go solo trae los módulos de Expo: no puede cargar Health Connect ni hablar con una app del reloj. Por eso:
- **Fase 1 y la sección Reloj** funcionan en Expo Go.
- **Fase 2** se programa de forma que en Expo Go simplemente diga "disponible en la app instalada", y se prueba con el **APK** (`npm run build:apk`). EAS lo compila en la nube: **no hace falta Android Studio**.
- **Fase 3** necesita compilar la app del reloj (Kotlin). Sin Android Studio se puede compilar en la nube (GitHub Actions) y pasar al reloj desde el teléfono con una app instaladora por Wi-Fi (depuración inalámbrica del reloj), sin computadora. Es la fase con más pruebas manuales.

## Lo que necesito de vos antes de las fases 2 y 3

1. ✅ Reloj: Galaxy Watch 8. Teléfono: S24 Ultra.
2. ✅ Sin Android Studio, seguir con Expo Go para el día a día.
3. Para probar la fase 2: instalar un APK nuevo de prueba (FORJA, no Expo Go).
4. Para la fase 3: activar en el reloj las opciones de desarrollador y la depuración por Wi-Fi (te paso los pasos cuando lleguemos).

## Apple Watch (después)

- Los avisos de la fase 1 ya llegan al Apple Watch sin hacer nada.
- Equivalente de la fase 2: **Apple Health** (HealthKit), con una librería similar.
- Equivalente de la fase 3: app en **SwiftUI** para watchOS con WatchConnectivity. EAS puede compilarla (`expo-apple-targets`), pero para probarla hace falta una Mac con Xcode o un Apple Watch real con TestFlight.

## Orden recomendado

1. Fase 1 (hecha) → probala con tu reloj en el próximo entrenamiento.
2. Build de desarrollo + fase 2 (Samsung Health y pulso): valor alto, riesgo bajo.
3. Fase 3 (app en el reloj) cuando la fase 2 esté andando.
