// Cálculos de progreso a partir de las series registradas (funciones puras, sin red).
import { formatInt, formatKg } from './text';
import { getUnit, toUnit } from './units';

export type LogRow = {
  session_id: string;
  exercise_id: string;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  target_reps: number | null;
  side_kg?: number | null;
  base_kg?: number | null;
  parts?: import('./types').SetPart[] | null;
  rir?: number | null;
  created_at: string;
};

/** Tramos de una serie: los de una serie compuesta o uno solo con el peso y las reps de la fila. */
export function segmentsOf(r: Pick<LogRow, 'reps' | 'weight_kg' | 'parts'>): { kg: number; reps: number }[] {
  if (r.parts && r.parts.length > 1) return r.parts.map((p) => ({ kg: Number(p.kg ?? 0), reps: p.reps ?? 0 }));
  return [{ kg: Number(r.weight_kg ?? 0), reps: r.reps ?? 0 }];
}

export type SessionRow = { id: string; started_at: string; finished_at: string | null; block_id: string | null; notes?: string | null };

export type SetDetail = {
  n: number; kg: number | null; reps: number | null; target: number | null; side: number | null; base: number | null;
  parts: import('./types').SetPart[] | null;
  rir: number | null;
};

export type ExerciseSession = {
  sessionId: string;
  date: string;
  durationMin: number | null;
  notes: string | null;
  sets: SetDetail[];
  maxKg: number;
  e1rm: number;
  volume: number;
  totalReps: number;
  maxReps: number;
  targetReps: number | null;
};

export type Metric = 'maxKg' | 'e1rm' | 'volume' | 'maxReps' | 'totalReps';

export const METRIC_LABEL: Record<Metric, string> = {
  maxKg: 'Peso máximo',
  e1rm: '1RM estimado',
  volume: 'Volumen',
  maxReps: 'Reps máximas',
  totalReps: 'Reps totales',
};

/** Máximo estimado a una repetición (fórmula de Epley). Pasadas las 12 reps deja de ser confiable, así que se topea. */
export function e1rm(kg: number | null, reps: number | null) {
  if (!kg || !reps) return 0;
  if (reps === 1) return kg;
  return kg * (1 + Math.min(reps, 12) / 30);
}

/** Ejercicio sin peso cargado en ninguna serie (dominadas, fondos, plancha...). */
export function isBodyweight(sessions: ExerciseSession[]) {
  return sessions.length > 0 && sessions.every((s) => s.maxKg === 0);
}

/** Agrupa las series de un ejercicio por sesión, en orden cronológico. */
export function summarize(logs: LogRow[], sessions: Map<string, SessionRow>): ExerciseSession[] {
  const by = new Map<string, LogRow[]>();
  for (const l of logs) {
    const list = by.get(l.session_id) ?? [];
    list.push(l);
    by.set(l.session_id, list);
  }
  const out: ExerciseSession[] = [];
  for (const [sessionId, rows] of by) {
    rows.sort((a, b) => a.set_number - b.set_number);
    const s = sessions.get(sessionId);
    const date = s?.started_at ?? rows[0].created_at;
    const kgs = rows.map((r) => Number(r.weight_kg ?? 0));
    const reps = rows.map((r) => r.reps ?? 0);
    const targets = rows.map((r) => r.target_reps);
    out.push({
      sessionId,
      date,
      notes: s?.notes ?? null,
      durationMin: s?.finished_at ? Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000) : null,
      sets: rows.map((r) => ({
        n: r.set_number, kg: r.weight_kg == null ? null : Number(r.weight_kg), reps: r.reps, target: r.target_reps,
        side: r.side_kg == null ? null : Number(r.side_kg), base: r.base_kg == null ? null : Number(r.base_kg),
        parts: r.parts && r.parts.length > 1 ? r.parts : null,
        rir: r.rir ?? null,
      })),
      maxKg: Math.max(0, ...kgs, ...rows.flatMap((r) => segmentsOf(r).map((x) => x.kg))),
      e1rm: Math.max(0, ...rows.flatMap((r) => segmentsOf(r).map((x) => e1rm(x.kg, x.reps)))),
      volume: rows.reduce((acc, r) => acc + segmentsOf(r).reduce((a, x) => a + x.kg * x.reps, 0), 0),
      totalReps: reps.reduce((a, b) => a + b, 0),
      maxReps: Math.max(0, ...reps),
      targetReps: targets.every((t) => t != null) ? (targets as number[]).reduce((a, b) => a + b, 0) : null,
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Métrica principal según el tipo de ejercicio. */
export function mainMetric(sessions: ExerciseSession[]): Metric {
  return isBodyweight(sessions) ? 'maxReps' : 'maxKg';
}

export function metricsFor(sessions: ExerciseSession[]): Metric[] {
  return isBodyweight(sessions) ? ['maxReps', 'totalReps'] : ['maxKg', 'e1rm', 'volume'];
}

// Semanas ------------------------------------------------------------------------------

/** Lunes 00:00 (hora local) de la semana de la fecha. */
export function weekStart(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

export type Week = { start: Date; count: number; volume: number; days: boolean[] };

/** Últimas `n` semanas (la actual al final), con entrenamientos, volumen y días entrenados. */
export function weeks(sessions: SessionRow[], volumeBySession: Map<string, number>, n = 8, now = new Date()): Week[] {
  const current = weekStart(now);
  const list: Week[] = Array.from({ length: n }, (_, i) => {
    const start = new Date(current);
    start.setDate(start.getDate() - (n - 1 - i) * 7);
    return { start, count: 0, volume: 0, days: Array(7).fill(false) };
  });
  for (const s of sessions) {
    const d = new Date(s.started_at);
    const ws = weekStart(d).getTime();
    const w = list.find((x) => x.start.getTime() === ws);
    if (!w) continue;
    w.count++;
    w.volume += volumeBySession.get(s.id) ?? 0;
    w.days[(d.getDay() + 6) % 7] = true;
  }
  return list;
}

/** Semanas seguidas cumpliendo el objetivo. La semana en curso suma solo si ya se cumplió. */
export function streak(list: Week[], target: number) {
  let n = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    const met = list[i].count >= target;
    if (i === list.length - 1 && !met) continue;
    if (!met) break;
    n++;
  }
  return n;
}

// Récords ------------------------------------------------------------------------------

export type PersonalRecord = { exerciseId: string; date: string; value: number; previous: number; metric: Metric };

/** Sesiones que superaron todo lo anterior del ejercicio (la primera sesión no cuenta). */
export function records(exerciseId: string, sessions: ExerciseSession[]): PersonalRecord[] {
  const metric = isBodyweight(sessions) ? 'maxReps' : 'maxKg';
  const out: PersonalRecord[] = [];
  let best = -Infinity;
  sessions.forEach((s, i) => {
    const v = s[metric];
    if (i > 0 && v > best) out.push({ exerciseId, date: s.date, value: v, previous: best, metric });
    best = Math.max(best, v);
  });
  return out;
}

/** Diferencia entre reps hechas y objetivo, si hay objetivo. */
export function repsDiff(reps: number | null, target: number | null) {
  if (reps == null || target == null) return null;
  return reps - target;
}

// Formato ------------------------------------------------------------------------------

/** Valor de una métrica listo para mostrar ("87,5 kg", "12 reps", "3.005 kg"). */
export function formatMetric(metric: Metric, v: number) {
  switch (metric) {
    case 'maxKg': return `${formatKg(toUnit(v))} ${getUnit()}`;
    case 'e1rm': return `${formatKg(Math.round(toUnit(v)! * 2) / 2)} ${getUnit()}`;
    case 'volume': return `${formatInt(toUnit(v)!)} ${getUnit()}`;
    case 'maxReps':
    case 'totalReps': return `${formatInt(v)} reps`;
  }
}

/** Diferencia con signo ("+2,5 kg", "−1 rep"). */
export function formatDelta(metric: Metric, d: number) {
  const sign = d > 0 ? '+' : d < 0 ? '−' : '±';
  const abs = Math.abs(d);
  if (metric === 'maxReps' || metric === 'totalReps') return `${sign}${formatInt(abs)} ${abs === 1 ? 'rep' : 'reps'}`;
  const u = toUnit(abs)!;
  return `${sign}${metric === 'volume' ? formatInt(u) : formatKg(Math.round(u * 4) / 4)} ${getUnit()}`;
}
