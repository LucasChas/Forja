import type { AiRoutine, AiSource } from './api';
import type { DraftRoutine } from './types';

// Borrador en memoria entre la pantalla de importación y la de revisión.
// source: de dónde salió (archivo, texto pegado o rutina armada por la IA), para poder volver a pedírsela.
let current: { jobId?: string; source?: AiSource; draft: DraftRoutine; instructions?: string } | null = null;

let seq = 0;
const key = () => `k${++seq}`;

export function setDraftFromAi(source: AiSource, ai: AiRoutine, instructions?: string) {
  current = {
    jobId: source.kind === 'job' ? source.jobId : undefined,
    source,
    instructions,
    draft: {
      name: ai.name ?? '',
      blocks: (ai.blocks ?? []).map((b) => ({
        key: key(),
        kind: b.kind === 'warmup' ? 'warmup' : 'day',
        name: b.name ?? '',
        exercises: (b.exercises ?? []).map((e) => ({
          key: key(), name: e.name ?? '', original: e.original, scheme: e.scheme ?? '',
          sets: Number(e.sets) || 0, notes: e.notes ?? '', confidence: e.confidence, equipment: e.equipment,
          question: e.question?.trim() || undefined, superset: !!e.superset,
        })),
      })),
    },
  };
}

export const getDraft = () => current;
export const clearDraft = () => { current = null; };
export const newKey = key;
