import type { BlockExercise } from './types';

/**
 * Etiquetas de superserie de un bloque: cada cadena de ejercicios unidos (superset_next)
 * recibe una letra y una posición ("A1", "A2", "B1"…). null si el ejercicio va solo.
 */
export function supersetLabels(items: Pick<BlockExercise, 'superset_next'>[]): (string | null)[] {
  const out: (string | null)[] = items.map(() => null);
  let letter = 0;
  for (let i = 0; i < items.length; i++) {
    const linkedPrev = i > 0 && items[i - 1].superset_next;
    if (!items[i].superset_next || linkedPrev) continue;
    // Arranca una cadena en i
    const code = String.fromCharCode(65 + (letter++ % 26));
    let j = i, pos = 1;
    while (j < items.length) {
      out[j] = `${code}${pos++}`;
      if (!items[j].superset_next) break;
      j++;
    }
  }
  return out;
}

/** El último ejercicio de su superserie (o uno suelto): recién ahí arranca el descanso. */
export const endsRound = (items: Pick<BlockExercise, 'superset_next'>[], i: number) => !items[i]?.superset_next || i === items.length - 1;
