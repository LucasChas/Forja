import { toUnit } from './units';
/** Minúsculas, sin acentos ni signos. Igual que normalizeName en supabase/functions/youtube-search/index.ts. */
export function normalizeName(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Decodifica las entidades HTML que devuelve la API de YouTube en los títulos. */
export function decodeEntities(s: string) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function formatKg(n: number | null | undefined) {
  if (n == null) return '—';
  // Hasta 2 decimales: con discos de 1,25 kg importa ver 18,75 y no 18,8.
  return String(Number(n.toFixed(2))).replace('.', ',');
}

/** "72,5 × 12" (en la unidad elegida), o "12 reps" si la serie no tiene peso. */
export function formatSet(kg: number | null | undefined, reps: number | null | undefined) {
  const r = reps ?? '–';
  return kg ? `${formatKg(toUnit(kg))} × ${r}` : `${r} reps`;
}

/** Miles con punto: 12.450 */
export function formatInt(n: number) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatDuration(min: number | null | undefined) {
  if (min == null || min <= 0) return null;
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

/** "15/12". Acepta Date o texto: la copia local de las consultas guarda las fechas como texto. */
export function dayMonth(d: Date | string) {
  const x = new Date(d);
  return `${x.getDate()}/${x.getMonth() + 1}`;
}

export function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function parseDecimal(s: string): number | null {
  const v = Number(s.replace(',', '.').trim());
  return s.trim() === '' || Number.isNaN(v) ? null : v;
}
