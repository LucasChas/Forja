// Unidad de peso elegida (kg o lb). En la base todo se guarda en kg: esto solo convierte
// lo que se muestra y lo que se escribe.
import { useSyncExternalStore } from 'react';

export type Unit = 'kg' | 'lb';
const LB = 0.45359237;
const KEY = 'forja.unit';

let current: Unit = globalThis.localStorage?.getItem(KEY) === 'lb' ? 'lb' : 'kg';
const subscribers = new Set<() => void>();

export const getUnit = () => current;

export function setUnit(u: Unit) {
  if (u === current) return;
  current = u;
  globalThis.localStorage?.setItem(KEY, u);
  subscribers.forEach((f) => f());
}

/** La unidad actual; el componente se vuelve a dibujar si cambia. */
export function useUnit(): Unit {
  return useSyncExternalStore(
    (cb) => { subscribers.add(cb); return () => { subscribers.delete(cb); }; },
    getUnit, getUnit,
  );
}

/** kg → número en la unidad elegida (las libras se redondean a 0,1). */
export function toUnit(kg: number | null | undefined, u: Unit = current): number | null {
  if (kg == null) return null;
  return u === 'lb' ? Math.round((kg / LB) * 10) / 10 : kg;
}

/** Número escrito en la unidad elegida → kg. */
export function fromUnit(v: number | null | undefined, u: Unit = current): number | null {
  if (v == null) return null;
  return u === 'lb' ? Math.round(v * LB * 10000) / 10000 : v;
}

/** Hasta 2 decimales con coma: 18,75. */
function fmt(n: number | null) {
  if (n == null) return '—';
  return String(Number(n.toFixed(2))).replace('.', ',');
}

/** kg → "72,5" en la unidad elegida, sin la unidad. */
export const fmtW = (kg: number | null | undefined, u: Unit = current) => fmt(toUnit(kg, u));
/** kg → "72,5 kg" o "159,8 lb". */
export const fmtWU = (kg: number | null | undefined, u: Unit = current) => `${fmtW(kg, u)} ${u}`;
/** Número ya en la unidad elegida → "45". */
export const fmtN = (v: number | null | undefined) => fmt(v ?? null);

/** Encabezado de columna: "Kg por lado" → "Lb por lado". */
export const unitColumn = (column: string, u: Unit = current) => (u === 'lb' ? column.replace(/^Kg/, 'Lb') : column);

/** Pesos de barra y de carro habituales en cada unidad. */
export const BASE_OPTIONS: Record<Unit, { barbell: number[]; plate_loaded: number[] }> = {
  kg: { barbell: [20, 15, 10, 7.5], plate_loaded: [0, 20, 40, 50] },
  lb: { barbell: [45, 35, 25, 15], plate_loaded: [0, 45, 90, 110] },
};

/** Discos estándar de cada unidad. */
export const PLATES: Record<Unit, number[]> = {
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
  lb: [45, 35, 25, 10, 5, 2.5],
};
