import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { supabase, unwrap } from './supabase';
import { doneLogs, finishedSessions, localDay, uid } from './api';
import { muscleLabel, muscleOf } from './muscles';
import type { Exercise } from './types';

// Peso y medidas ------------------------------------------------------------------
export type BodyMetric = {
  id: string; measured_on: string;
  weight_kg: number | null; body_fat: number | null;
  waist_cm: number | null; chest_cm: number | null; arm_cm: number | null; hips_cm: number | null; thigh_cm: number | null;
  notes: string | null;
};
export type BodyField = 'weight_kg' | 'body_fat' | 'waist_cm' | 'chest_cm' | 'arm_cm' | 'hips_cm' | 'thigh_cm';

export const BODY_FIELDS: { key: BodyField; label: string; unit: 'weight' | 'cm' | '%' }[] = [
  { key: 'weight_kg', label: 'Peso', unit: 'weight' },
  { key: 'waist_cm', label: 'Cintura', unit: 'cm' },
  { key: 'chest_cm', label: 'Pecho', unit: 'cm' },
  { key: 'arm_cm', label: 'Brazo', unit: 'cm' },
  { key: 'hips_cm', label: 'Cadera', unit: 'cm' },
  { key: 'thigh_cm', label: 'Muslo', unit: 'cm' },
  { key: 'body_fat', label: 'Grasa', unit: '%' },
];

const MIGRATION = 'Falta aplicar la migración de v1.3 en Supabase (supabase/migrations/20261216000000_v13.sql).';
function friendly(e: { message: string } | null) {
  if (e && /body_metrics|progress_photos|muscle_group|does not exist|schema cache/i.test(e.message)) return new Error(MIGRATION);
  return e;
}

export async function listBodyMetrics(): Promise<BodyMetric[]> {
  const { data, error } = await supabase.from('body_metrics').select('*').order('measured_on');
  if (error) throw friendly(error);
  return (data ?? []).map((r) => ({ ...r, ...numeric(r) })) as BodyMetric[];
}

/** Postgres devuelve numeric como texto: se pasa a número. */
function numeric(r: Record<string, unknown>) {
  const out: Record<string, number | null> = {};
  for (const f of BODY_FIELDS) out[f.key] = r[f.key] == null ? null : Number(r[f.key]);
  return out;
}

/** Guarda la medición del día (si ya había una ese día, la completa). */
export async function saveBodyMetric(day: string, values: Partial<Record<BodyField, number | null>>, notes?: string) {
  const row = { measured_on: day, ...values, notes: notes?.trim() || null };
  const { error } = await supabase.from('body_metrics').upsert(row, { onConflict: 'user_id,measured_on' });
  if (error) throw friendly(error);
}

export async function deleteBodyMetric(id: string) {
  unwrap(await supabase.from('body_metrics').delete().eq('id', id));
}

// Fotos de progreso -----------------------------------------------------------------
export type Pose = 'front' | 'side' | 'back';
export const POSES: { key: Pose; label: string }[] = [
  { key: 'front', label: 'Frente' }, { key: 'side', label: 'Perfil' }, { key: 'back', label: 'Espalda' },
];
export type ProgressPhoto = { id: string; taken_on: string; pose: Pose; path: string; url: string | null };

export async function listPhotos(): Promise<ProgressPhoto[]> {
  const { data, error } = await supabase.from('progress_photos').select('*').order('taken_on', { ascending: false });
  if (error) throw friendly(error);
  const rows = (data ?? []) as Omit<ProgressPhoto, 'url'>[];
  if (!rows.length) return [];
  // Links temporales (1 h): el bucket es privado.
  const { data: signed } = await supabase.storage.from('progress-photos').createSignedUrls(rows.map((r) => r.path), 3600);
  return rows.map((r) => ({ ...r, url: signed?.find((s) => s.path === r.path)?.signedUrl ?? null }));
}

export async function addPhoto(uri: string, mimeType: string, pose: Pose, day = localDay(new Date())) {
  const userId = await uid();
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/${Date.now()}.${ext}`;
  const bytes = Platform.OS === 'web' ? new Uint8Array(await (await fetch(uri)).arrayBuffer()) : await new File(uri).bytes();
  const up = await supabase.storage.from('progress-photos').upload(path, bytes, { contentType: mimeType });
  if (up.error) throw /bucket/i.test(up.error.message) ? new Error(MIGRATION) : up.error;
  const { error } = await supabase.from('progress_photos').insert({ path, pose, taken_on: day });
  if (error) {
    await supabase.storage.from('progress-photos').remove([path]);
    throw friendly(error);
  }
}

export async function deletePhoto(p: Pick<ProgressPhoto, 'id' | 'path'>) {
  await supabase.storage.from('progress-photos').remove([p.path]);
  unwrap(await supabase.from('progress_photos').delete().eq('id', p.id));
}

// Exportar ---------------------------------------------------------------------------
const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Todas las series hechas, una por fila. Separador ";" y coma decimal: abre bien en Excel en español. */
export async function historyCsv(): Promise<string> {
  const [logs, sessions, exercises] = await Promise.all([
    doneLogs(),
    finishedSessions(),
    supabase.from('exercises').select('*').then(unwrap) as Promise<Exercise[]>,
  ]);
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const dec = (n: number | null | undefined) => (n == null ? '' : String(Number(n)).replace('.', ','));
  const header = ['Fecha', 'Ejercicio', 'Grupo muscular', 'Serie', 'Reps', 'Reps objetivo', 'Peso (kg)', 'Por lado (kg)', 'Tramos', 'RIR', 'Notas del día'];
  const rows = logs
    .filter((l) => sessionMap.has(l.session_id))
    .sort((a, b) => sessionMap.get(a.session_id)!.started_at.localeCompare(sessionMap.get(b.session_id)!.started_at) || a.set_number - b.set_number)
    .map((l) => {
      const s = sessionMap.get(l.session_id)!;
      const e = exMap.get(l.exercise_id);
      const parts = l.parts && l.parts.length > 1 ? l.parts.map((p) => `${dec(p.kg)}x${p.reps ?? ''}`).join(' + ') : '';
      return [localDay(s.started_at), e?.name ?? '', e ? muscleLabel(muscleOf(e)) : '', l.set_number, l.reps ?? '', l.target_reps ?? '',
        dec(l.weight_kg), dec(l.side_kg), parts, l.rir ?? '', s.notes ?? ''];
    });
  return [header, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
}

/** Guarda el CSV y abre el menú de compartir (Drive, mail, WhatsApp…). En la web se descarga. */
export async function exportHistory() {
  const csv = '﻿' + (await historyCsv()); // BOM: Excel reconoce los acentos
  const name = `forja-historial-${localDay(new Date())}.csv`;
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = name;
    a.click();
    return;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(csv);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Este teléfono no permite compartir archivos.');
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Exportar historial', UTI: 'public.comma-separated-values-text' });
}
