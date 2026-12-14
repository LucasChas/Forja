// Esquemas de repeticiones del entrenador → repeticiones objetivo por serie.
// Ejemplos: "12-10-8-8" → [12,10,8,8]; "4x10" → [10,10,10,10]; "3 x 12" → [12,12,12];
// "4x12-10" → [12,10,10,10] (se repite la última); "3x30s" → [30,30,30] (segundos);
// "AMRAP" con sets=3 → [0,0,0] (0 = libre).
// "12 9 6 4" (separado por espacios) → [12,9,6,4].
// Serie compuesta (drop set o rest-pause): "6+15" es UNA serie con dos tramos, cada uno con
// su peso. reps lleva el total (21) y parts los tramos ([6,15]).
// "10 8 (6+15)x2" → reps [10,8,21,21], parts [[10],[8],[6,15],[6,15]]; con sets=3, "10+10+10" → 3 series de [10,10,10].

export type ParsedScheme = { reps: number[]; parts: number[][]; valid: boolean };

const result = (parts: number[][]): ParsedScheme => ({ reps: parts.map(sum), parts, valid: true });
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const invalid: ParsedScheme = { reps: [], parts: [], valid: false };

export function parseScheme(raw: string, setsHint?: number): ParsedScheme {
  const s = raw.trim().toLowerCase()
    .replace(/[×*]/g, 'x')
    .replace(/\s*\+\s*/g, '+')
    // "(6+15)x2" → "6+15-6+15"
    .replace(/\(([\d+]+)\)\s*x\s*(\d+)/g, (_, inner: string, n: string) => Array(Math.min(Number(n), 20)).fill(inner).join('-'))
    .replace(/[()]/g, ' ')
    // números separados solo por espacios: una serie cada uno
    .replace(/(\d)\s+(?=\d)/g, '$1-')
    .replace(/\s+/g, '');
  if (!s) return invalid;

  // N x A-B-C
  const nx = s.match(/^(\d+)x(.+)$/);
  if (nx) {
    const sets = Number(nx[1]);
    const list = segments(nx[2]);
    if (sets > 0 && sets <= 20 && list.length > 0) {
      return result(Array.from({ length: sets }, (_, i) => list[Math.min(i, list.length - 1)]));
    }
  }

  // A-B-C (o A/B/C, A,B,C)
  const list = segments(s);
  if (list.length > 1 || (list.length === 1 && !setsHint)) return result(list);
  if (list.length === 1 && setsHint) return result(Array.from({ length: setsHint }, () => list[0]));

  // Texto libre (AMRAP, "al fallo"): series sin objetivo numérico
  if (setsHint && setsHint > 0) return result(Array.from({ length: setsHint }, () => [0]));
  return invalid;
}

/** "10-8-6+15" → [[10],[8],[6,15]]: una lista de tramos por serie. */
function segments(s: string): number[][] {
  return s
    .split(/[-/,;]+/)
    .map((p) => (p.match(/\d+/g) ?? []).map(Number).filter((n) => n > 0 && n < 1000))
    .filter((p) => p.length > 0);
}

/** true si alguna serie tiene más de un tramo. */
export const hasCompound = (parts: number[][]) => parts.some((p) => p.length > 1);

/** Tramos de una serie según el esquema guardado; null si es una serie simple o no coincide. */
export function setParts(scheme: string, reps: number[], index: number): number[] | null {
  const parsed = parseScheme(scheme, reps.length);
  if (!parsed.valid || parsed.parts.length !== reps.length) return null;
  const p = parsed.parts[index];
  return p && p.length > 1 ? p : null;
}

/** Como formatReps pero mostrando los tramos: "10-8-(6+15)-(6+15)". */
export function formatParts(parts: number[][]) {
  if (!hasCompound(parts)) return formatReps(parts.map(sum));
  const txt = parts.map((p) => (p.length > 1 ? `(${p.join('+')})` : String(p[0] || 'L')));
  return txt.every((t) => t === txt[0]) ? `${txt.length}×${txt[0]}` : txt.join('-');
}

/** "12-10-8-8" para mostrar; "4×10" si todas son iguales. */
export function formatReps(reps: number[]) {
  if (reps.length === 0) return '';
  if (reps.every((r) => r === reps[0])) return `${reps.length}×${reps[0] || 'libre'}`;
  return reps.map((r) => r || 'L').join('-');
}
