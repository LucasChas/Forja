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

## v2.1 — Próximo
- Widget de Android con el próximo entrenamiento y la racha (necesita módulo nativo).
- Integración con **Health Connect** (peso y pasos).
- Reporte de errores con Sentry (necesita un DSN).
- App Store (iPhone).

Para pasar todo a producción: [DESPLIEGUE.md](DESPLIEGUE.md).
