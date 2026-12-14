import { normalizeName } from './text';
import type { Exercise } from './types';

export type Muscle = 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'core' | 'cardio' | 'other';

export const MUSCLES: { key: Muscle; label: string }[] = [
  { key: 'chest', label: 'Pecho' },
  { key: 'back', label: 'Espalda' },
  { key: 'shoulders', label: 'Hombros' },
  { key: 'biceps', label: 'Bíceps' },
  { key: 'triceps', label: 'Tríceps' },
  { key: 'quads', label: 'Cuádriceps' },
  { key: 'hamstrings', label: 'Isquios' },
  { key: 'glutes', label: 'Glúteos' },
  { key: 'calves', label: 'Gemelos' },
  { key: 'core', label: 'Core' },
  { key: 'cardio', label: 'Cardio' },
  { key: 'other', label: 'Otro' },
];

export const muscleLabel = (m: Muscle) => MUSCLES.find((x) => x.key === m)?.label ?? 'Otro';

/** Palabras clave (sin tildes, en minúscula) → grupo. El orden importa: lo más específico primero. */
const RULES: [RegExp, Muscle][] = [
  [/gemel|pantorr|calf|soleo/, 'calves'],
  [/hip thrust|puente de glut|glute|patada de glut|abduc/, 'glutes'],
  [/peso muerto rumano|rumano|curl femoral|femoral|isquio|nordic|buenos dias|good morning|peso muerto piernas rigidas/, 'hamstrings'],
  [/sentadilla|squat|prensa|hack|extension de cuadri|extensiones de cuadri|sillon de cuadri|cuadricep|zancada|estocada|bulgara|lunge|step ?up|pendular|leg press|leg extension/, 'quads'],
  [/fondos? (en )?banco|press frances|frances|triceps|tricep|extension de tri|patada de tri|copa|rompecraneos|skull|press cerrado|fondos en paralelas para triceps/, 'triceps'],
  [/curl|bicep|martillo|predicador|scott/, 'biceps'],
  [/press militar|militar|hombro|deltoid|elevacion(es)? lateral|laterales|vuelos|pajaro|face ?pull|arnold|press de hombro|elevacion(es)? frontal|posterior/, 'shoulders'],
  [/dominada|jalon|remo(?! ergo)|pull ?over|pullover|espalda|dorsal|lat |pull ?up|chin ?up|peso muerto|deadlift|encogimiento|trapecio|hiperextension|lumbar/, 'back'],
  [/press (de )?banca|banca|pecho|apertura|pec ?deck|cruce|crossover|fondos|flexion|push ?up|press inclinado|press declinado|inclinado|declinado/, 'chest'],
  [/abdom|crunch|plancha|plank|oblicu|ruso|rueda|dead ?bug|bird ?dog|core|pallof|elevacion de piernas|colgado|hollow|corto|v-?up|bicho/, 'core'],
  [/cinta|bici|eliptic|ergometro|cardio|correr|saltar|soga|burpee|jumping|escaladores|mountain/, 'cardio'],
];

export function guessMuscle(name: string): Muscle {
  const n = normalizeName(name);
  for (const [re, m] of RULES) if (re.test(n)) return m;
  return 'other';
}

export function muscleOf(e: Pick<Exercise, 'name'> & { muscle_group?: string | null }): Muscle {
  return (e.muscle_group as Muscle | null | undefined) ?? guessMuscle(e.name);
}
