// Esquemas de repeticiones del entrenador → repeticiones objetivo por serie.
// Ejemplos: "12-10-8-8" → [12,10,8,8]; "4x10" → [10,10,10,10]; "3 x 12" → [12,12,12];
// "4x12-10" → [12,10,10,10] (se repite la última); "3x30s" → [30,30,30] (segundos);
// "AMRAP" con sets=3 → [0,0,0] (0 = libre).
// "12 9 6 4" (separado por espacios) → [12,9,6,4].
// Drop set o rest-pause dentro de una serie: "6+15" cuenta como una serie de 21 reps;
// "10 8 (6+15)x2" → [10,8,21,21]; con sets=3, "10+10+10" → [30,30,30].

export type ParsedScheme = { reps: number[]; valid: boolean };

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
  if (!s) return { reps: [], valid: false };

  // N x A-B-C
  const nx = s.match(/^(\d+)x(.+)$/);
  if (nx) {
    const sets = Number(nx[1]);
    const list = numbers(nx[2]);
    if (sets > 0 && sets <= 20 && list.length > 0) {
      const reps = Array.from({ length: sets }, (_, i) => list[Math.min(i, list.length - 1)]);
      return { reps, valid: true };
    }
  }

  // A-B-C (o A/B/C, A,B,C)
  const list = numbers(s);
  if (list.length > 1 || (list.length === 1 && !setsHint)) return { reps: list, valid: true };
  if (list.length === 1 && setsHint) return { reps: Array(setsHint).fill(list[0]), valid: true };

  // Texto libre (AMRAP, "al fallo"): series sin objetivo numérico
  if (setsHint && setsHint > 0) return { reps: Array(setsHint).fill(0), valid: true };
  return { reps: [], valid: false };
}

function numbers(s: string): number[] {
  return s
    .split(/[-/,;]+/)
    // "6+15" es una sola serie (drop set / rest-pause): se suman las reps.
    .map((p) => (p.match(/\d+/g) ?? []).map(Number).reduce((a, b) => a + b, 0))
    .filter((n) => n > 0 && n < 1000);
}

/** "12-10-8-8" para mostrar; "4×10" si todas son iguales. */
export function formatReps(reps: number[]) {
  if (reps.length === 0) return '';
  if (reps.every((r) => r === reps[0])) return `${reps.length}×${reps[0] || 'libre'}`;
  return reps.map((r) => r || 'L').join('-');
}
