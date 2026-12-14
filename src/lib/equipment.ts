// Tipo de carga de cada ejercicio: define cómo se anota el peso de una serie.
import { normalizeName } from './text';
import { fromUnit, getUnit } from './units';
import type { Exercise } from './types';

export type Equipment = 'barbell' | 'plate_loaded' | 'dumbbell' | 'machine' | 'bodyweight';

export const EQUIPMENT: Record<Equipment, {
  label: string;
  short: string;
  /** Encabezado de la columna de peso en el entrenamiento. */
  column: string;
  help: string;
  /** Se cargan discos por lado sobre un peso base (barra o carro). */
  perSide: boolean;
  baseLabel?: string;
  baseOptions?: number[];
  defaultBase?: number;
}> = {
  barbell: {
    label: 'Barra', short: 'Barra', column: 'Kg por lado', perSide: true,
    help: 'Anotá los discos de UN lado. El total es: lado × 2 + barra.',
    baseLabel: 'Peso de la barra', baseOptions: [20, 15, 10, 7.5], defaultBase: 20,
  },
  plate_loaded: {
    label: 'Máquina con discos', short: 'Máq. con discos', column: 'Kg por lado', perSide: true,
    help: 'Prensa, hack, remo en T… Anotá los discos de un lado. Si sabés cuánto pesa el carro, sumalo; si no, dejalo en 0.',
    baseLabel: 'Peso del carro', baseOptions: [0, 20, 40, 50], defaultBase: 0,
  },
  dumbbell: {
    label: 'Mancuernas', short: 'Mancuernas', column: 'Kg c/u', perSide: false,
    help: 'Anotá lo que pesa cada mancuerna (o la kettlebell). No se suman las dos.',
  },
  machine: {
    label: 'Polea o máquina', short: 'Polea / máquina', column: 'Kg', perSide: false,
    help: 'Anotá el peso que marca la torre de placas o la polea.',
  },
  bodyweight: {
    label: 'Sin peso', short: 'Sin peso', column: '', perSide: false,
    help: 'Con el peso del cuerpo (abdominales, estocadas, dominadas…): solo se anotan las repeticiones.',
  },
};

export const EQUIPMENT_ORDER: Equipment[] = ['barbell', 'dumbbell', 'machine', 'plate_loaded', 'bodyweight'];

/** Adivina el tipo por el nombre (y el bloque), para los ejercicios que todavía no tienen uno elegido. */
export function inferEquipment(name: string, blockKind?: 'warmup' | 'day'): Equipment {
  const n = normalizeName(name);
  const has = (...words: string[]) => words.some((w) => n.includes(w));
  if (has('sin peso', 'peso corporal', 'libre', 'trx')) return 'bodyweight';
  if (has('mancuerna', 'kettlebell', 'pesa rusa', 'db ', 'martillo', 'elevaciones laterales', 'elevacion lateral', 'vuelo', 'pajaro', 'concentrado', 'goblet', 'arnold', 'pullover')) {
    return has('polea', 'cable', 'maquina') ? 'machine' : 'dumbbell';
  }
  if (has('polea', 'cable', 'jalon', 'maquina', 'peck deck', 'extension de cuadriceps', 'curl femoral', 'smith')) {
    return has('smith') ? 'barbell' : 'machine';
  }
  if (has('prensa', 'hack', 'remo en t', 'pendulo', 'hip thrust en maquina')) return 'plate_loaded';
  if (has('barra', 'press de banca', 'press banca', 'sentadilla', 'peso muerto', 'press militar', 'remo con barra', 'hip thrust', 'curl con barra')) return 'barbell';
  if (has('dominada', 'fondo', 'flexion', 'plancha', 'abdominal', 'abdomen', 'crunch', 'dead bug', 'burpee', 'movilidad', 'estocada', 'zancada',
    'desplante', 'puente', 'ruso', 'oblicuo', 'corto', 'bicicleta', 'escalador', 'mountain', 'hollow', 'superman', 'elevacion de piernas', 'tijera', 'salto', 'jumping')) {
    return 'bodyweight';
  }
  // En el bloque de calentamiento / abdominales, lo no reconocido va sin peso.
  return blockKind === 'warmup' ? 'bodyweight' : 'machine';
}

export function equipmentOf(e: Pick<Exercise, 'name' | 'equipment'>, blockKind?: 'warmup' | 'day'): Equipment {
  return e.equipment && e.equipment in EQUIPMENT ? e.equipment : inferEquipment(e.name, blockKind);
}

export function baseOf(e: Pick<Exercise, 'name' | 'equipment' | 'bar_weight_kg'>, blockKind?: 'warmup' | 'day'): number {
  const eq = equipmentOf(e, blockKind);
  if (!EQUIPMENT[eq].perSide) return 0;
  if (e.bar_weight_kg != null) return Number(e.bar_weight_kg);
  // Sin peso guardado: barra estándar de la unidad elegida (20 kg o 45 lb).
  if (eq === 'barbell' && getUnit() === 'lb') return fromUnit(45) ?? 0;
  return EQUIPMENT[eq].defaultBase ?? 0;
}

/** Total levantado a partir de los discos de un lado: base + 2 × lado. */
export function totalFromSide(side: number | null, base: number) {
  if (side == null) return null;
  return Math.round((base + side * 2) * 100) / 100;
}

/** Discos por lado a partir de un total ya guardado. */
export function sideFromTotal(total: number | null, base: number) {
  if (total == null) return null;
  return Math.max(0, Math.round(((total - base) / 2) * 100) / 100);
}
