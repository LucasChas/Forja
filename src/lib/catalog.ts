import type { Equipment } from './equipment';
import type { Muscle } from './muscles';

/** Ejercicios frecuentes para sumar a tu biblioteca. El tutorial se busca solo al agregarlos. */
export type CatalogItem = { name: string; muscle: Muscle; equipment: Equipment; tip: string };

export const CATALOG: CatalogItem[] = [
  // Pecho
  { name: 'Press de banca plano', muscle: 'chest', equipment: 'barbell', tip: 'Escápulas juntas, barra a la línea del pezón.' },
  { name: 'Press inclinado con barra', muscle: 'chest', equipment: 'barbell', tip: 'Banco a 30°: más pecho alto, menos hombro.' },
  { name: 'Press inclinado con mancuernas', muscle: 'chest', equipment: 'dumbbell', tip: 'Bajá hasta sentir estiramiento, sin rebotar.' },
  { name: 'Press plano con mancuernas', muscle: 'chest', equipment: 'dumbbell', tip: 'Codos a 45° del torso.' },
  { name: 'Aperturas en polea', muscle: 'chest', equipment: 'machine', tip: 'Codos apenas flexionados, abrazá un árbol.' },
  { name: 'Pec deck', muscle: 'chest', equipment: 'machine', tip: 'Pausa de un segundo con los brazos juntos.' },
  { name: 'Fondos en paralelas', muscle: 'chest', equipment: 'bodyweight', tip: 'Torso inclinado adelante para más pecho.' },
  { name: 'Flexiones de brazos', muscle: 'chest', equipment: 'bodyweight', tip: 'Cuerpo en bloque, pecho casi al piso.' },
  // Espalda
  { name: 'Dominadas', muscle: 'back', equipment: 'bodyweight', tip: 'Arrancá colgado con los brazos estirados.' },
  { name: 'Jalón al pecho', muscle: 'back', equipment: 'machine', tip: 'Llevá la barra al pecho alto, no detrás de la nuca.' },
  { name: 'Remo con barra', muscle: 'back', equipment: 'barbell', tip: 'Espalda neutra, torso a unos 45°.' },
  { name: 'Remo con mancuerna a una mano', muscle: 'back', equipment: 'dumbbell', tip: 'Tirá con el codo hacia la cadera.' },
  { name: 'Remo sentado en polea', muscle: 'back', equipment: 'machine', tip: 'Pecho arriba, sin balancearte.' },
  { name: 'Remo en máquina hammer', muscle: 'back', equipment: 'plate_loaded', tip: 'Apretá las escápulas al final.' },
  { name: 'Pullover en polea', muscle: 'back', equipment: 'machine', tip: 'Brazos casi rectos, movimiento desde el hombro.' },
  { name: 'Peso muerto', muscle: 'back', equipment: 'barbell', tip: 'Barra pegada a las piernas, empujá el piso.' },
  // Hombros
  { name: 'Press militar con barra', muscle: 'shoulders', equipment: 'barbell', tip: 'Glúteos apretados, sin arquear la zona lumbar.' },
  { name: 'Press de hombros con mancuernas', muscle: 'shoulders', equipment: 'dumbbell', tip: 'Bajá hasta la altura de las orejas.' },
  { name: 'Elevaciones laterales', muscle: 'shoulders', equipment: 'dumbbell', tip: 'Subí hasta la altura del hombro, sin impulso.' },
  { name: 'Elevaciones laterales en polea', muscle: 'shoulders', equipment: 'machine', tip: 'Tensión constante durante todo el recorrido.' },
  { name: 'Face pull', muscle: 'shoulders', equipment: 'machine', tip: 'Tirá hacia la frente abriendo los codos.' },
  { name: 'Pájaros con mancuernas', muscle: 'shoulders', equipment: 'dumbbell', tip: 'Deltoides posterior: pesos livianos.' },
  // Brazos
  { name: 'Curl con barra', muscle: 'biceps', equipment: 'barbell', tip: 'Codos quietos al costado del cuerpo.' },
  { name: 'Curl con mancuernas', muscle: 'biceps', equipment: 'dumbbell', tip: 'Girá la muñeca al subir.' },
  { name: 'Curl martillo', muscle: 'biceps', equipment: 'dumbbell', tip: 'Agarre neutro, trabaja también el antebrazo.' },
  { name: 'Curl en banco predicador', muscle: 'biceps', equipment: 'machine', tip: 'Estirá completo abajo sin soltar la tensión.' },
  { name: 'Extensión de tríceps en polea', muscle: 'triceps', equipment: 'machine', tip: 'Codos pegados, extendé del todo.' },
  { name: 'Press francés', muscle: 'triceps', equipment: 'barbell', tip: 'Bajá la barra a la frente controlando.' },
  { name: 'Extensión de tríceps sobre la cabeza', muscle: 'triceps', equipment: 'dumbbell', tip: 'Gran estiramiento de la porción larga.' },
  { name: 'Fondos en banco', muscle: 'triceps', equipment: 'bodyweight', tip: 'Espalda cerca del banco.' },
  // Piernas
  { name: 'Sentadilla', muscle: 'quads', equipment: 'barbell', tip: 'Rodillas en línea con los pies, profundidad paralela o más.' },
  { name: 'Prensa 45°', muscle: 'quads', equipment: 'plate_loaded', tip: 'No despegues la cadera del respaldo.' },
  { name: 'Sentadilla hack', muscle: 'quads', equipment: 'plate_loaded', tip: 'Pies más adelante para más glúteo.' },
  { name: 'Sentadilla búlgara', muscle: 'quads', equipment: 'dumbbell', tip: 'Torso erguido, bajá vertical.' },
  { name: 'Estocadas caminando', muscle: 'quads', equipment: 'dumbbell', tip: 'Paso largo, rodilla de atrás casi al piso.' },
  { name: 'Extensión de cuádriceps', muscle: 'quads', equipment: 'machine', tip: 'Pausa arriba de un segundo.' },
  { name: 'Peso muerto rumano', muscle: 'hamstrings', equipment: 'barbell', tip: 'Cadera atrás, rodillas apenas flexionadas.' },
  { name: 'Curl femoral acostado', muscle: 'hamstrings', equipment: 'machine', tip: 'No levantes la cadera del banco.' },
  { name: 'Curl femoral sentado', muscle: 'hamstrings', equipment: 'machine', tip: 'Recorrido completo, bajada lenta.' },
  { name: 'Hip thrust', muscle: 'glutes', equipment: 'barbell', tip: 'Mentón al pecho, empujá con los talones.' },
  { name: 'Patada de glúteo en polea', muscle: 'glutes', equipment: 'machine', tip: 'Sin arquear la espalda.' },
  { name: 'Abductores en máquina', muscle: 'glutes', equipment: 'machine', tip: 'Torso un poco inclinado adelante.' },
  { name: 'Gemelos de pie', muscle: 'calves', equipment: 'machine', tip: 'Estirá completo abajo, pausa arriba.' },
  { name: 'Gemelos sentado', muscle: 'calves', equipment: 'plate_loaded', tip: 'Trabaja más el sóleo.' },
  // Core
  { name: 'Plancha', muscle: 'core', equipment: 'bodyweight', tip: 'Glúteos apretados, sin hundir la cadera.' },
  { name: 'Crunch en polea', muscle: 'core', equipment: 'machine', tip: 'Enrollá la columna, no tires con los brazos.' },
  { name: 'Elevación de piernas colgado', muscle: 'core', equipment: 'bodyweight', tip: 'Subí la pelvis, no solo las piernas.' },
  { name: 'Giros rusos', muscle: 'core', equipment: 'bodyweight', tip: 'Girá desde el torso, no solo los brazos.' },
  { name: 'Rueda abdominal', muscle: 'core', equipment: 'bodyweight', tip: 'Avanzá solo hasta donde mantengas la espalda.' },
  { name: 'Dead bug', muscle: 'core', equipment: 'bodyweight', tip: 'Zona lumbar pegada al piso.' },
];
