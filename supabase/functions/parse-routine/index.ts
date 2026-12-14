// Lee un plan de entrenamiento (PDF/JPG/PNG) con Gemini y devuelve datos estructurados.
// La clave GEMINI_API_KEY vive solo aquí (supabase secrets set GEMINI_API_KEY=...).
import { createClient } from 'npm:@supabase/supabase-js@2';

// ---- utilidades compartidas (copiadas en cada función para poder pegarla sola en el panel) ----
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Clave publicable (nueva) o anon (anterior): la que tenga el proyecto. */
function publicKey(): string {
  const keys = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
  if (keys) { try { return JSON.parse(keys).default; } catch { /* sigue */ } }
  return Deno.env.get('SUPABASE_ANON_KEY')!;
}

/** Clave secreta (nueva) o service_role (anterior). Solo en el servidor. */
function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) { try { return JSON.parse(keys).default; } catch { /* sigue */ } }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

// Google retira modelos cada tanto: si uno responde 404 se prueba el siguiente.
// GEMINI_MODEL (secreto opcional) va primero.
const MODELS = [Deno.env.get('GEMINI_MODEL'), 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest']
  .filter((m, i, a): m is string => !!m && a.indexOf(m) === i);

const PROMPT = `Sos un asistente que digitaliza planes de gimnasio escritos por un entrenador (planillas impresas, fotos, PDF o texto a mano).
Leé TODO el documento, incluidas las anotaciones a mano, y devolvé SOLO JSON con esta forma:
- "name": nombre del mes o mesociclo. Si no figura pero hay fecha (ej. "10/12"), usá el mes en español ("Diciembre"). Si no hay nada, "Rutina importada".
- "blocks": bloques en el orden del documento.
  - "kind": "day" para cada día de entrenamiento (Día 1, Día 2...); "warmup" para calentamiento, abdominales o core.
  - "name": nombre del bloque ("Día 1", "Día 2", "Abdominales"...).
  - "exercises": ejercicios del bloque, con:
    - "name": nombre normalizado en español, claro y buscable en YouTube, en formato oración (no todo en mayúsculas). Expandí abreviaturas: "MANC" → "mancuernas", "PRESS BANCA" → "Press de banca plano con barra", "CAMILLA FRONTAL" → "Camilla de cuádriceps (extensión de piernas)", "PENDULAR" → "Sentadilla pendular", "DESPLANTE" → "Desplantes (estocadas)", "RUSOS" → "Giros rusos". No inventes un ejercicio distinto del escrito.
    - "original": el texto tal como aparece.
    - "sets": cantidad de series. Si hay una columna "Series", usá ese número.
    - "scheme": repeticiones por serie separadas con guiones, una por serie:
        · "12 9 6 4" (separadas por espacios) → "12-9-6-4".
        · Un solo número con 4 series ("12") → "4x12".
        · Serie compuesta (drop set o rest-pause: varios tramos SIN descanso, cada uno con su peso) → unir los tramos con "+" ("6+15"). "(6+15)X2" son dos series así: "10 8 (6+15)X2" → "10-8-6+15-6+15".
        · "10+10+10" en todas las series → "3x10+10+10".
        · Un "+" separa tramos de UNA serie; un "-" separa series distintas. Nunca sumes los tramos.
        · "4x40 total" → "4x40" y aclarar en notes.
        · Ejercicios por tiempo: "3x30s".
    - "notes": todo lo demás que indique el entrenador para ese ejercicio: columnas de observación o cadencia, ángulos ("30°"), "horizontal", "últimas 2 drop set", "última rest pause", descansos, "total", etc. Explicá brevemente los drop sets o rest-pause. "" si no hay nada.
    - "equipment": cómo se carga: "barbell" (barra libre o Smith), "dumbbell" (mancuernas o kettlebell), "machine" (polea, cable o máquina de placas), "plate_loaded" (máquina con discos: prensa, hack, pendular, remo hammer), "bodyweight" (peso corporal, TRX, abdominales). Si el nombre no lo dice, elegí el más habitual.
    - "superset": true si este ejercicio se hace en superserie (biserie, triserie, circuito) con el SIGUIENTE del mismo bloque, sin descanso entre ellos. Suele marcarse con llaves, letras "A1/A2", "biserie", "superserie", "SS" o "+" entre nombres de ejercicios. El último de la cadena va en false. false si no.
    - "confidence": 0 a 1, qué tan seguro estás de esta lectura.
    - "question": si el esquema tiene series compuestas ("+") o algo que se pueda interpretar de más de una forma, una pregunta corta en español para que el usuario confirme, nombrando las series. Ej.: "En las series 3 y 4 dice (6+15): ¿son 6 reps pesadas y, sin descanso, 15 reps con menos peso en la misma serie?". También si una nota dice "drop set" o "rest pause" sin indicar las reps de cada tramo. "" si no hay dudas.
- Las anotaciones a mano fuera de las tablas (ej. "Rusos 3x12", "Oblicuos 4x40 total", "Cortos 6x20") suelen ser abdominales o core: ponelas en un bloque "warmup" llamado "Abdominales" al final, salvo que el documento diga otra cosa.
- Ignorá filas vacías, encabezados de columnas, el nombre del alumno y códigos sueltos (ej. "P15").
No inventes ejercicios. Si algo es ilegible, poné tu mejor lectura con confidence baja.`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    name: { type: 'STRING' },
    blocks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          kind: { type: 'STRING', enum: ['warmup', 'day'] },
          name: { type: 'STRING' },
          exercises: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                original: { type: 'STRING' },
                sets: { type: 'INTEGER' },
                scheme: { type: 'STRING' },
                notes: { type: 'STRING' },
                equipment: { type: 'STRING', enum: ['barbell', 'dumbbell', 'machine', 'plate_loaded', 'bodyweight'] },
                confidence: { type: 'NUMBER' },
                question: { type: 'STRING' },
                superset: { type: 'BOOLEAN' },
              },
              required: ['name', 'sets', 'scheme'],
            },
          },
        },
        required: ['kind', 'name', 'exercises'],
      },
    },
  },
  required: ['name', 'blocks'],
};

function toBase64(bytes: Uint8Array) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) return json({ error: 'Falta configurar GEMINI_API_KEY en el servidor.' }, 500);

  // Cliente con el token del usuario: RLS garantiza que solo lea sus propios archivos y trabajos.
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, publicKey(), {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return json({ error: 'No autenticado' }, 401);

  const { job_id, instructions, text: pasted } = await req.json().catch(() => ({}));
  // Indicaciones del usuario al volver a leer el plan (ej. "los 6+15 son drop sets: bajo el peso").
  const extra = typeof instructions === 'string' && instructions.trim()
    ? `\n\nINDICACIONES DEL USUARIO (tienen prioridad sobre lo anterior; aplicalas y no vuelvas a preguntar por lo que ya aclaró):\n${instructions.trim().slice(0, 2000)}`
    : '';
  // Texto pegado (ej. el WhatsApp del entrenador): no hay archivo ni trabajo de importación.
  if (typeof pasted === 'string') {
    const doc = pasted.trim().slice(0, 20000);
    if (doc.length < 10) return json({ error: 'Pegá el texto del plan (al menos un ejercicio).' }, 400);
    try {
      const result = await askGemini(apiKey, [{ text: `PLAN DEL ENTRENADOR (texto):\n${doc}` }, { text: PROMPT + extra }]);
      return json({ result });
    } catch (e) {
      return json({ error: e instanceof Error ? e.message : String(e) }, 502);
    }
  }

  if (!job_id) return json({ error: 'Falta job_id' }, 400);

  const { data: job, error: jobError } = await supabase.from('import_jobs').select('*').eq('id', job_id).single();
  if (jobError || !job) return json({ error: 'Importación no encontrada' }, 404);

  await supabase.from('import_jobs').update({ status: 'processing', error: null }).eq('id', job_id);

  try {
    const { data: file, error: dlError } = await supabase.storage.from('routine-files').download(job.file_path);
    if (dlError || !file) throw new Error('No se pudo leer el archivo subido');
    const data = toBase64(new Uint8Array(await file.arrayBuffer()));
    const result = await askGemini(apiKey, [{ inline_data: { mime_type: job.mime_type, data } }, { text: PROMPT + extra }]);

    await supabase.from('import_jobs').update({ status: 'done', result }).eq('id', job_id);
    return json({ job_id, result });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await supabase.from('import_jobs').update({ status: 'error', error: message }).eq('id', job_id);
    return json({ error: message }, 502);
  }
});

/** Llama a Gemini con reintentos y modelos de respaldo; devuelve el JSON de la rutina. */
async function askGemini(apiKey: string, parts: unknown[]) {
  // Gemini a veces responde 503 ("high demand") o 500/504 por picos de uso: se reintenta
  // el mismo modelo una vez con espera y, si sigue saturado, se pasa al siguiente modelo.
  let text: string | undefined;
  let lastError = '';
  let busy = false;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  models: for (const model of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.1 },
        }),
      });
      if (res.status === 404) { lastError = `${model} no está disponible`; continue models; }
      if ([500, 502, 503, 504].includes(res.status)) {
        busy = true;
        lastError = `${model} saturado (${res.status})`;
        if (attempt === 0) { await sleep(2500); continue; }
        continue models;
      }
      if (res.status === 429) { busy = true; lastError = `${model} sin cuota`; continue models; }
      if (!res.ok) {
        const detail = (await res.text()).slice(0, 300);
        if (res.status === 400 && /API key/i.test(detail)) throw new Error('La clave de Gemini (GEMINI_API_KEY) no es válida.');
        throw new Error(`La IA respondió ${res.status}: ${detail}`);
      }
      const body = await res.json();
      text = body?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) break models;
      lastError = 'La IA no devolvió contenido';
      continue models;
    }
  }
  if (!text && busy) {
    throw new Error('La IA de Google está saturada en este momento (no es un problema de tu archivo). Esperá un par de minutos y tocá "Leer con IA" de nuevo.');
  }
  if (!text) throw new Error(`No se pudo leer la rutina con la IA (${lastError}). Si persiste, configurá el secreto GEMINI_MODEL con un modelo vigente.`);
  return JSON.parse(text);
}
