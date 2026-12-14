// Calculadora de discos: qué poner de cada lado para llegar a un peso total.

export const ALL_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const;
const KEY = 'forja.plates';

/** Discos que hay en tu gimnasio (se guarda en el teléfono). */
export function getAvailablePlates(): number[] {
  try {
    const v = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null');
    if (Array.isArray(v) && v.length) return v.map(Number).filter((n) => ALL_PLATES.includes(n as never)).sort((a, b) => b - a);
  } catch {}
  return [...ALL_PLATES];
}
export function setAvailablePlates(plates: number[]) {
  globalThis.localStorage?.setItem(KEY, JSON.stringify(plates));
}

/** Discos de un lado, de mayor a menor (suponiendo varios de cada uno). remainder: lo que no se puede armar. */
export function platesForSide(side: number, available: number[] = [...ALL_PLATES]): { plates: number[]; remainder: number } {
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
