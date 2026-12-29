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

## v2.2 — Reloj y mejor entrenamiento
Prioridad antes de las tiendas. Detalle en [RELOJ.md](RELOJ.md) y [MEJORAS.md](MEJORAS.md).
- ✅ **Detalle de cada entrenamiento** e historial completo: series, pesos, comparación con la vez anterior, corregir o borrar series, retomar o cerrar sesiones abiertas.
- ✅ **Sección Reloj** (Perfil → Reloj): pasos según tu teléfono y tu reloj, aviso de prueba y opciones.
- ✅ **Reloj, fase 1**: el descanso avisa 10 s antes y al terminar, con la próxima serie (ejercicio, reps y peso). Llega al Galaxy Watch o al Apple Watch como notificación.
- **Resumen al terminar** el entrenamiento, con récords y comparación con la última vez.
- **Agregar o quitar una serie** en el momento.
- **Aviso de récord** al marcar la serie.
- **Descanso por ejercicio** (largo en básicos, corto en aislamiento).
- **Reloj, fase 2**: entrenamientos en **Samsung Health** y pulso del reloj en FORJA (Health Connect). Necesita un build de desarrollo.

## v2.3 — Menos fricción y FORJA en la muñeca
- "Mismo peso en todas", botones +/− para reps y peso, cronómetro de la sesión.
- Saltear un ejercicio y volver al final.
- Aviso de fin de mesociclo y duplicar rutina.
- Unir ejercicios duplicados en la Biblioteca.
- **Reloj, fase 3**: app de FORJA en Wear OS para marcar series y ver el descanso desde el reloj.

## v2.4 — Pulido
- Historial completo con calendario, Progreso más ordenado y comparación de períodos.
- Ver el original al lado en la revisión de la importación.
- Detalle de lo pendiente sin conexión.
- Guardar los análisis de la IA.

## v2.5 — Lanzamiento seguro (antes de abrir la app al público)
- **Límite de uso de la IA por usuario**, para que nadie gaste la cuota de Gemini.
- **Sentry** para reporte de errores.
- **Bienvenida** con una rutina de ejemplo y **recordatorios** los días de entrenamiento.
- **Pruebas automáticas** en GitHub Actions.
- Publicación en Google Play y App Store ([PLAY.md](PLAY.md), [APPSTORE.md](APPSTORE.md)).

## Más adelante
- **Entrenadores**: revisar el flujo para que sea más usable (comentarios en las sesiones, panel web, planes programados).
- **Entrenamiento avanzado**: mesociclos con descarga automática, cardio, intervalos y plantillas de programas.
- **Apple Watch**: Apple Health y app propia en el reloj.
- **FORJA Pro** (opcional): suscripción para cubrir la IA y versión en inglés.

Para pasar todo a producción: [DESPLIEGUE.md](DESPLIEGUE.md).
