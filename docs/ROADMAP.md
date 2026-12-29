# FORJA — Plan de releases

Cada release se trabaja en `Develop` y se pasa a `main` cuando está probada en el teléfono.
Desde `main` salen los builds. El orden es una propuesta: se puede reordenar según lo que más uses en el gimnasio.

## v1.0 — Base (actual)
- Cuenta con Supabase, rutinas por bloques, importación con IA (PDF / foto), tutoriales de YouTube.
- Entrenamiento con objetivo vs reps hechas, tipo de carga (barra por lado, mancuernas, polea, sin peso).
- Progreso: semana, racha, récords, 1RM estimado, historial por ejercicio.
- Perfil rediseñado, modo claro / oscuro.

## v1.1 — Pulido y uso diario ✅
- ✅ **Temporizador de descanso** fijo abajo, duración elegible (1:00–3:00) y notificación con vibración aunque la pantalla esté apagada. La pantalla no se apaga mientras entrenás.
- ✅ **Actualizaciones sin reinstalar** (EAS Update): `npm run update`.
- ✅ **Calculadora de discos** por lado, con los discos que tiene tu gimnasio.
- ✅ **Notas por sesión** con atajos (“Dormí mal”, “Con molestias”…), visibles en Hoy y en el historial.
- ✅ Unidad **kg / lb** en el perfil (barra de 45 lb y discos en libras).
- ✅ Cambio de email desde la app.
- ✅ Series compuestas (drop set / rest-pause) y confirmación de la IA al importar.
- ⏳ Reporte de errores (Sentry): necesita crear una cuenta y un DSN.

## v1.2 — Entrenamiento inteligente ✅
- ✅ **Sugerencia de progresión**: si cumpliste todas las reps, propone subir (2,5 kg barra, 2 kg mancuerna, 5 kg máquina con discos) y se aplica con un toque.
- ✅ **RIR** opcional por serie (interruptor "Anotar RIR"); afina la sugerencia.
- ✅ **Superseries y circuitos**: se unen en el editor de rutina o los detecta la IA; etiqueta A1/A2 y un solo descanso al cerrar la vuelta.
- ✅ **Cambiar ejercicio** en el momento (máquina ocupada): solo hoy o también en la rutina; el historial queda con el ejercicio que hiciste.
- ✅ Series de aproximación automáticas para barra y máquina con discos.
- ✅ **Entrenar sin conexión**: lo anotado se guarda en el teléfono y se sube solo al volver la señal; la app abre con lo último que viste.

## v1.3 — Progreso y cuerpo ✅
- ✅ **Peso corporal y medidas** (cintura, pecho, brazo, cadera, muslo, % grasa) con gráfico.
- ✅ **Fotos de progreso** privadas por pose, comparación antes / después.
- ✅ **Series por grupo muscular** de la semana con **mapa del cuerpo** y promedio de las 4 semanas anteriores.
- ✅ Calendario de **días entrenados** (17 semanas).
- ✅ **Exportar historial a CSV** (abre en Excel).
- ✅ **Resumen semanal para compartir** como imagen.

## v1.4 — Biblioteca e IA ✅
- ✅ **Biblioteca de ejercicios**: grupo muscular, tipo de carga y tutorial; catálogo de ~50 ejercicios para sumar.
- ✅ **IA que arma una rutina** según objetivo, nivel, días, tiempo y equipo.
- ✅ **IA que analiza tu progreso**: estancamientos, desbalances y cuándo descargar.
- ✅ **Importar pegando texto** (WhatsApp del entrenador).

## v2.0 — Publicación y entrenadores ✅
- ✅ Todo listo para **Google Play**: eliminar cuenta, política de privacidad y guía [PLAY.md](PLAY.md). Falta crear la cuenta de desarrollador y subir el AAB.
- ✅ **Compartir rutina** por link.
- ✅ **Modo entrenador**: vínculo por código, ver el progreso del alumno y mandarle planes.

## v2.1 — Tiendas ✅ (código listo; falta crear las cuentas)
- ✅ **Permiso para la IA**: aviso la primera vez y opción en Perfil → Funciones con IA. Sin permiso no se envía nada a Gemini.
- ✅ Textos de permisos de cámara y fotos que explican los dos usos; micrófono bloqueado.
- ✅ Solo iPhone (sin iPad) y cifrado declarado para Apple.
- ✅ `npm run build:ios`, `npm run submit:ios` y `npm run submit:play`. `npm run update` ahora publica para Android y iPhone.
- ✅ Página de soporte y guía [APPSTORE.md](APPSTORE.md).
- ✅ Progreso ya no se cierra con datos guardados; si una pantalla falla, muestra "Reintentar".
- ⏳ Cuentas de Google Play (USD 25) y Apple Developer (USD 99/año), prueba cerrada de 14 días en Play.

## v2.2 — Lanzamiento seguro (antes de abrir la app al público)
Lo que conviene tener cuando la usen personas que no conocés.
- **Límite de uso de la IA por usuario** (por ejemplo 20 lecturas o análisis por día), contado en la base desde las Edge Functions. Sin esto, cualquiera puede gastar la cuota de Gemini.
- **Reporte de errores con Sentry**: saber qué se rompe en teléfonos ajenos, como el cierre de Progreso. Necesita una cuenta y un DSN.
- **Bienvenida** para usuarios nuevos: 3 pantallas y una rutina de ejemplo para probar sin plan propio.
- **Recordatorios** opcionales los días de entrenamiento ("Hoy toca Día 2").
- **Pruebas automáticas** en GitHub Actions: tipado, lint y las pruebas de funciones en cada push a `Develop`.

## v2.3 — Integraciones del teléfono
- **Health Connect** (Android) y **Apple Health** (iPhone): peso corporal y entrenamientos.
- **Widget** con el próximo entrenamiento y la racha (Android e iPhone).
- **Temporizador en la pantalla bloqueada** (Live Activity en iPhone, notificación fija en Android).

## v2.4 — Entrenamiento avanzado
- **Mesociclos**: semanas de carga y descarga; la app propone la descarga cuando detecta estancamiento.
- **Cardio**: tiempo, distancia y ritmo (cinta, bici, remo).
- **Intervalos / HIIT** con temporizador de trabajo y descanso.
- **Plantillas de programas** genéricos (full body, torso/pierna, empuje/tirón/pierna) para quien no tiene entrenador.

## v2.5 — Entrenadores
- **Comentarios del entrenador** en cada sesión del alumno.
- **Panel web para entrenadores** con todos sus alumnos.
- **Calendario de planes**: programar el plan siguiente para que se active solo.

## v3.0 — FORJA Pro (opcional)
Para cubrir el costo de la IA y los servidores si la app crece.
- Suscripción con compras dentro de la app (Google Play y App Store, vía RevenueCat).
- Gratis: todo lo de hoy con un límite de IA. Pro: IA sin límite, más alumnos en modo entrenador y exportar a PDF.
- Versión en **inglés** para publicar fuera de Latinoamérica.

Para pasar todo a producción: [DESPLIEGUE.md](DESPLIEGUE.md).
