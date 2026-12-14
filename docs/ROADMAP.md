# FORJA — Plan de releases

Cada release se trabaja en `Develop` y se pasa a `main` cuando está probada en el teléfono.
Desde `main` salen los builds. El orden es una propuesta: se puede reordenar según lo que más uses en el gimnasio.

## v1.0 — Base (actual)
- Cuenta con Supabase, rutinas por bloques, importación con IA (PDF / foto), tutoriales de YouTube.
- Entrenamiento con objetivo vs reps hechas, tipo de carga (barra por lado, mancuernas, polea, sin peso).
- Progreso: semana, racha, récords, 1RM estimado, historial por ejercicio.
- Perfil rediseñado, modo claro / oscuro.

## v1.1 — Pulido y uso diario (en Develop)
- ✅ **Temporizador de descanso** fijo abajo, duración elegible (1:00–3:00) y notificación con vibración aunque la pantalla esté apagada. La pantalla no se apaga mientras entrenás.
- ✅ **Actualizaciones sin reinstalar** (EAS Update): `npm run update`.
- ✅ **Calculadora de discos** por lado, con los discos que tiene tu gimnasio.
- ✅ **Notas por sesión** con atajos (“Dormí mal”, “Con molestias”…), visibles en Hoy y en el historial.
- ✅ Unidad **kg / lb** en el perfil (barra de 45 lb y discos en libras).
- ✅ Cambio de email desde la app.
- ✅ Series compuestas (drop set / rest-pause) y confirmación de la IA al importar.
- ⏳ Reporte de errores (Sentry): necesita crear una cuenta y un DSN.

## v1.2 — Entrenamiento inteligente ✅ (en Develop)
- ✅ **Sugerencia de progresión**: si cumpliste todas las reps, propone subir (2,5 kg barra, 2 kg mancuerna, 5 kg máquina con discos) y se aplica con un toque.
- ✅ **RIR** opcional por serie (interruptor "Anotar RIR"); afina la sugerencia.
- ✅ **Superseries y circuitos**: se unen en el editor de rutina o los detecta la IA; etiqueta A1/A2 y un solo descanso al cerrar la vuelta.
- ✅ **Cambiar ejercicio** en el momento (máquina ocupada): solo hoy o también en la rutina; el historial queda con el ejercicio que hiciste.
- ✅ Series de aproximación automáticas para barra y máquina con discos.
- ✅ **Entrenar sin conexión**: lo anotado se guarda en el teléfono y se sube solo al volver la señal; la app abre con lo último que viste.
- Requiere: migración `20261215000000_v12.sql`, redeploy de `parse-routine` y **APK nuevo** (suma `expo-crypto`; versión 1.2.0).

## v1.3 — Progreso y cuerpo
- **Peso corporal y medidas** (cintura, brazo, pecho) con gráfico.
- **Fotos de progreso** privadas, comparación antes / después.
- **Volumen por grupo muscular** por semana y mapa del cuerpo con lo trabajado.
- Calendario tipo “mapa de calor” con los días entrenados.
- Exportar historial a CSV / Excel.
- Resumen semanal para compartir (imagen).

## v1.4 — Biblioteca e IA
- **Biblioteca de ejercicios** con grupo muscular, equipo y tutorial ya elegido.
- **IA que arma una rutina** según objetivo, días disponibles y equipo del gimnasio.
- **IA que analiza tu progreso**: estancamientos, desbalances, cuándo descargar.
- Importar rutina pegando texto (WhatsApp del entrenador).

## v2.0 — Publicación y entrenadores
- Publicación en **Google Play** (y App Store si hace falta).
- **Compartir rutina** por link con otra persona.
- **Modo entrenador**: asignar planes a alumnos y ver su progreso.
- Widget de Android con el próximo entrenamiento y la racha.
- Integración con **Health Connect** (pasos, peso, calorías).
