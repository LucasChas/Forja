// Calculadora de discos: qué poner de cada lado para llegar a un peso total.

// Todo en la unidad que se muestra (kg o lb): los discos de cada unidad son distintos.
import { PLATES, type Unit } from './units';

export const ALL_PLATES = PLATES.kg;
const key = (u: Unit) => (u === 'kg' ? 'forja.plates' : 'forja.plates.lb');

/** Discos que hay en tu gimnasio (se guarda en el teléfono). */
export function getAvailablePlates(u: Unit = 'kg'): number[] {
  const all = PLATES[u];
  try {
    const v = JSON.parse(globalThis.localStorage?.getItem(key(u)) ?? 'null');
    if (Array.isArray(v) && v.length) return v.map(Number).filter((n) => all.includes(n)).sort((a, b) => b - a);
  } catch {}
  return [...all];
}
export function setAvailablePlates(plates: number[], u: Unit = 'kg') {
  globalThis.localStorage?.setItem(key(u), JSON.stringify(plates));
}

/** Discos de un lado, de mayor a menor (suponiendo varios de cada uno). remainder: lo que no se puede armar. */
export function platesForSide(side: number, available: number[] = [...PLATES.kg]): { plates: number[]; remainder: number } {
  const plates: number[] = [];
  let left = Math.round(side * 100) / 100;
  for (const p of [...available].sort((a, b) => b - a)) {
    while (left >= p - 1e-9 && plates.length < 20) {
      plates.push(p);
      left = Math.round((left - p) * 100) / 100;
    }
  }
  return { plates, remainder: left };
}

/** Para un total: peso por lado y discos. null si el total no alcanza para la barra. */
export function platesForTotal(total: number, base: number, available?: number[]) {
  const side = (total - base) / 2;
  if (side < 0) return null;
  return { side, ...platesForSide(side, available) };
}
