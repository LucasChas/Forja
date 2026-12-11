// Tipo de carga de cada ejercicio: define cómo se anota el peso de una serie.
import { normalizeName } from './text';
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
    label: 'Barra', short: 'Barra', column: 'Por lado', perSide: true,
    help: 'Anotá los discos de un lado. El total suma los dos lados y la barra.',
    baseLabel: 'Peso de la barra', baseOptions: [20, 15, 10, 7.5], defaultBase: 20,
  },
  plate_loaded: {
    label: 'Máquina con discos', short: 'Discos', column: 'Por lado', perSide: true,
    help: 'Prensa, hack, remo en T… Anotá los discos de un lado. Si sabés cuánto pesa el carro, sumalo; si no, dejalo en 0.',
    baseLabel: 'Peso del carro', baseOptions: [0, 20, 40, 50], defaultBase: 0,
  },
  dumbbell: {
    label: 'Mancuernas', short: 'Mancuernas', column: 'Kg c/u', perSide: false,
    help: 'Anotá lo que pesa cada mancuerna (o la kettlebell). No se suman las dos.',
  },
  machine: {
    label: 'Polea o máquina', short: 'Polea', column: 'Kg', perSide: false,
    help: 'Anotá el peso que marca la torre de placas o la polea.',
  },
  bodyweight: {
    label: 'Peso corporal', short: 'Corporal', column: 'Lastre', perSide: false,
    help: 'Se mide por repeticiones. Si usás cinturón con disco o chaleco, anotá ese peso extra.',
  },
};

export const EQUIPMENT_ORDER: Equipment[] = ['barbell', 'dumbbell', 'machine', 'plate_loaded', 'bodyweight'];

/** Adivina el tipo por el nombre, para los ejercicios que todavía no tienen uno elegido. */
export function inferEquipment(name: string): Equipment {
  const n = normalizeName(name);
  const has = (...words: string[]) => words.some((w) => n.includes(w));
  if (has('mancuerna', 'kettlebell', 'pesa rusa', 'db ', 'martillo', 'elevaciones laterales', 'elevacion lateral', 'vuelo', 'pajaro', 'concentrado', 'goblet', 'arnold', 'pullover')) {
    return has('polea', 'cable', 'maquina') ? 'machine' : 'dumbbell';
  }
  if (has('polea', 'cable', 'jalon', 'maquina', 'peck deck', 'extension de cuadriceps', 'curl femoral', 'smith')) {
    return has('smith') ? 'barbell' : 'machine';
  }
  if (has('prensa', 'hack', 'remo en t', 'pendulo', 'hip thrust en maquina')) return 'plate_loaded';
  if (has('barra', 'press de banca', 'press banca', 'sentadilla', 'peso muerto', 'press militar', 'remo con barra', 'hip thrust', 'curl con barra')) return 'barbell';
  if (has('dominada', 'fondo', 'flexion', 'plancha', 'abdominal', 'crunch', 'dead bug', 'burpee', 'movilidad', 'estocada', 'zancada', 'puente')) {
    return 'bodyweight';
  }
  return 'machine';
}

export function equipmentOf(e: Pick<Exercise, 'name' | 'equipment'>): Equipment {
  return e.equipment && e.equipment in EQUIPMENT ? e.equipment : inferEquipment(e.name);
}

export function baseOf(e: Pick<Exercise, 'name' | 'equipment' | 'bar_weight_kg'>): number {
  const eq = equipmentOf(e);
  if (!EQUIPMENT[eq].perSide) return 0;
  return e.bar_weight_kg != null ? Number(e.bar_weight_kg) : EQUIPMENT[eq].defaultBase ?? 0;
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
