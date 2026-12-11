import type { AiRoutine } from './api';
import type { DraftRoutine } from './types';

// Borrador en memoria entre la pantalla de importación y la de revisión.
let current: { jobId: string; draft: DraftRoutine } | null = null;

let seq = 0;
const key = () => `k${++seq}`;

export function setDraftFromAi(jobId: string, ai: AiRoutine) {
  current = {
    jobId,
    draft: {
      name: ai.name ?? '',
      blocks: (ai.blocks ?? []).map((b) => ({
        key: key(),
        kind: b.kind === 'warmup' ? 'warmup' : 'day',
        name: b.name ?? '',
        exercises: (b.exercises ?? []).map((e) => ({
          key: key(), name: e.name ?? '', original: e.original, scheme: e.scheme ?? '',
          sets: Number(e.sets) || 0, notes: e.notes ?? '', confidence: e.confidence, equipment: e.equipment,
        })),
      })),
    },
  };
}

export const getDraft = () => current;
export const clearDraft = () => { current = null; };
export const newKey = key;
