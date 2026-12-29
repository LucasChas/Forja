# Mejoras a lo que ya existe

No son funciones nuevas: son arreglos y pulidos de lo que FORJA ya hace, sacados de revisar el código y el uso real en el gimnasio.
Prioridad: **A** = se nota en cada entrenamiento · **B** = se nota seguido · **C** = pulido.

## Entrenamiento (la pantalla más usada)

| # | Hoy | Mejora | Prioridad |
|---|---|---|---|
| 1 | Al terminar sale un cartel "Registraste N series" y se cierra. | **Pantalla de resumen**: duración, volumen comparado con la última vez de ese mismo día, récords nuevos, series por músculo y notas. Con botón para compartirla. | A |
| 2 | Si el plan dice 4 series y hacés 5 (o 3), no hay forma de anotarlo. | **Agregar o quitar una serie** en el momento, sin tocar la rutina. | A |
| 3 | Un récord se ve recién en Progreso. | **Aviso de récord al marcar la serie** ("¡Récord en press banca!") con vibración. | A |
| 4 | El descanso es uno solo para todo (1:00 a 3:00). | **Descanso por ejercicio**: más largo en los básicos (sentadilla, press) y más corto en aislamiento. Se sugiere solo según el tipo de ejercicio y se puede cambiar. | A |
| 5 | Si el peso es el mismo en todas las series, hay que escribirlo en cada una. | **"Mismo peso en todas"**: al escribir la primera serie, ofrecer copiarlo al resto. | B |
| 6 | No se ve cuánto llevás entrenando. | **Cronómetro de la sesión** arriba y hora estimada de fin según lo que falta. | B |
| 7 | Si una máquina está ocupada, se puede cambiar el ejercicio, pero no hacerlo más tarde. | **Saltear y volver**: pasar el ejercicio al final de la sesión de hoy. | B |
| 8 | Con las manos transpiradas los campos chicos cuestan. | **Botones +/− para reps y peso** (de a 1 rep y de a 2,5 kg) además del teclado. | B |

## Hoy e historial

| # | Hoy | Mejora | Prioridad |
|---|---|---|---|
| 9 | Una sesión sin terminar aparece como "Sin terminar" y no se puede hacer nada. | **Retomar o descartar** desde Hoy. Y aviso si quedó abierta más de 3 horas ("¿Terminaste? Guardala"). | A |
| 10 | Los últimos entrenamientos no se pueden abrir. | **Detalle de cada sesión** con todas las series, y poder **corregir o borrar** una serie mal anotada después de terminar. | A |
| 11 | Solo se ven los últimos 5. | **Historial completo** con calendario (reusar el de Progreso): tocar un día abre la sesión. | B |

## Progreso

| # | Hoy | Mejora | Prioridad |
|---|---|---|---|
| 12 | La pestaña muestra todo de una vez y es larga. | **Ordenarla**: resumen arriba y el resto en secciones plegables, recordando cuáles abriste. | B |
| 13 | El mapa muscular es solo de esta semana. | **Comparar períodos**: este mes vs. el anterior, por músculo y por ejercicio. | B |
| 14 | El análisis con IA se pierde al pedir otro. | **Guardar los análisis** y mostrar si se cumplió lo que sugirió la vez anterior. | C |

## Rutinas, importación y biblioteca

| # | Hoy | Mejora | Prioridad |
|---|---|---|---|
| 15 | La rutina tiene fecha de fin, pero nadie avisa cuando vence. | **Aviso de fin de mesociclo** una semana antes: "¿Importás el plan nuevo o repetís este con más peso?". Con **duplicar rutina** en un toque. | A |
| 16 | En la revisión de lo que leyó la IA no se ve el original. | **Ver la foto o el PDF al lado** de cada ejercicio leído, para comparar sin cambiar de app. | B |
| 17 | Si la IA crea "Press banca" y ya existía "Press de banca plano", quedan dos con historiales separados. | **Unir ejercicios duplicados** desde la Biblioteca, juntando el historial. Y al importar, proponer el existente parecido. | B |
| 18 | "Hoy" sugiere el día siguiente al último entrenado. | Que también tenga en cuenta **cuántos días pasaron** y qué músculos están descansados. | C |

## Calidad y confianza

| # | Hoy | Mejora | Prioridad |
|---|---|---|---|
| 19 | "Sin conexión · N cambios" no dice cuáles. | Tocar el aviso muestra **qué falta subir** y permite reintentar. | C |
| 20 | Un error de pantalla cerró la app (ya arreglado con "Reintentar"). | **Sentry** para enterarnos de los errores antes que vos. | B |
| 21 | La pantalla de entrenamiento tiene casi 700 líneas en un archivo. | **Separarla en partes** para que cada cambio sea más seguro y se pueda probar. | C |

## Orden sugerido

1. **Paquete "mejor entrenamiento"** (v2.2): 1, 2, 3, 4, 9, 10. Es lo que más se siente y no necesita cambios en la base salvo el descanso por ejercicio (una columna nueva).
2. **Paquete "menos fricción"** (v2.3): 5, 6, 7, 8, 15, 17.
3. **Pulido** (v2.4): 11 a 14, 16, 18, 19, 21.
