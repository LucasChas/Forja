# FORJA — Plan de releases

Cada release se trabaja en `Develop` y se pasa a `main` cuando está probada en el teléfono.
Desde `main` salen los builds. El orden es una propuesta: se puede reordenar según lo que más uses en el gimnasio.

## v1.0 — Base (actual)
- Cuenta con Supabase, rutinas por bloques, importación con IA (PDF / foto), tutoriales de YouTube.
- Entrenamiento con objetivo vs reps hechas, tipo de carga (barra por lado, mancuernas, polea, sin peso).
- Progreso: semana, racha, récords, 1RM estimado, historial por ejercicio.
- Perfil rediseñado, modo claro / oscuro.

## v1.1 — Pulido y uso diario
- **Temporizador de descanso** entre series, con vibración y notificación aunque la pantalla esté apagada.
- **Actualizaciones sin reinstalar** (EAS Update): los cambios de pantallas llegan solos al abrir la app.
- **Calculadora de discos**: “para 85 kg con barra de 20 poné 1×20 + 1×10 + 1×2,5 por lado”.
- **Notas por sesión** (“me dolió el hombro”, “dormí mal”) que se ven en el historial.
- Unidad **kg / lb** en el perfil.
- Cambio de email desde la app.
- Reporte de errores (Sentry) para enterarnos de fallas en el teléfono.

## v1.2 — Entrenamiento inteligente
- **Sugerencia de progresión**: si cumpliste todas las reps, propone subir 2,5 kg la próxima vez.
- **RIR / RPE** opcional por serie (qué tan cerca del fallo quedaste).
- **Superseries y circuitos**: dos ejercicios alternados con un solo descanso.
- **Reemplazar ejercicio** en el momento (máquina ocupada) sin perder el historial.
- Series de aproximación automáticas para los básicos.
- Entrenar sin conexión: se guarda en el teléfono y se sincroniza al volver la señal.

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
