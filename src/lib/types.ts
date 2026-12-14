export type BlockKind = 'warmup' | 'day';

export type Profile = {
  id: string;
  display_name: string | null;
  weight_unit: 'kg' | 'lb';
  theme_preference: 'system' | 'light' | 'dark';
};

export type Routine = {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  source: 'manual' | 'import';
  is_active: boolean;
  created_at: string;
};

export type Exercise = {
  id: string;
  name: string;
  normalized_name: string;
  youtube_video_id: string | null;
  youtube_title: string | null;
  video_locked: boolean;
  /** Tipo de carga elegido (si falta, se deduce del nombre). */
  equipment?: import('./equipment').Equipment | null;
  /** Peso de la barra o del carro, para barra y máquina con discos. */
  bar_weight_kg?: number | null;
  /** Grupo muscular principal (si falta, se deduce del nombre). */
  muscle_group?: import('./muscles').Muscle | null;
};

export type BlockExercise = {
  id: string;
  block_id: string;
  exercise_id: string;
  position: number;
  scheme: string;
  reps: number[];
  notes: string | null;
  /** Se hace en superserie con el ejercicio siguiente del bloque. */
  superset_next?: boolean;
  exercise: Exercise;
};

export type Block = {
  id: string;
  routine_id: string;
  kind: BlockKind;
  name: string;
  position: number;
  block_exercises: BlockExercise[];
};

export type RoutineWithBlocks = Routine & { routine_blocks: Block[] };

export type SetLog = {
  id: string;
  session_id: string;
  block_exercise_id: string | null;
  exercise_id: string;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  /** Reps que pedía la rutina para esa serie (puede faltar en series viejas). */
  target_reps?: number | null;
  /** Discos de un lado y peso base, en las series con barra o máquina con discos. weight_kg es el total. */
  side_kg?: number | null;
  base_kg?: number | null;
  /** Tramos de una serie compuesta (drop set / rest-pause). reps = suma, weight_kg = el tramo más pesado. */
  parts?: SetPart[] | null;
  /** Reps en reserva al terminar la serie (0 = al fallo). Opcional. */
  rir?: number | null;
  done: boolean;
  created_at: string;
};

/** Un tramo de una serie compuesta. kg es el total; side el peso por lado si es con barra o discos. */
export type SetPart = { reps: number | null; kg: number | null; side?: number | null; target?: number | null };

export type YoutubeVideo = { videoId: string; title: string; channel: string; thumbnail: string };

/** Resultado de la IA, editable en la pantalla de revisión. */
export type DraftExercise = {
  key: string;
  name: string;
  original?: string;
  scheme: string;
  sets: number;
  notes: string;
  confidence?: number;
  /** Tipo de carga que sugirió la IA. */
  equipment?: import('./equipment').Equipment;
  /** Duda de la IA para que el usuario confirme (series compuestas, esquemas ambiguos). */
  question?: string;
  /** Se hace en superserie con el siguiente ejercicio del bloque. */
  superset?: boolean;
};
export type DraftBlock = { key: string; kind: BlockKind; name: string; exercises: DraftExercise[] };
export type DraftRoutine = { name: string; blocks: DraftBlock[] };
