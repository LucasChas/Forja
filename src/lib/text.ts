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
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
}

export function parseDecimal(s: string): number | null {
  const v = Number(s.replace(',', '.').trim());
  return s.trim() === '' || Number.isNaN(v) ? null : v;
}
