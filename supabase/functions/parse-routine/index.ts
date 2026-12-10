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

const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-2.5-flash';

const PROMPT = `Sos un asistente que digitaliza planes de gimnasio escritos por un entrenador.
Leé el documento y devolvé SOLO JSON con esta forma:
- "name": nombre del mes o mesociclo (ej. "Diciembre" o "Mesociclo 3"). Si no figura, "Rutina importada".
- "blocks": lista de bloques en el orden del documento. Normalmente hay un bloque de calentamiento/abdominales/core y 3 días, pero respetá lo que diga el documento.
  - "kind": "warmup" para calentamiento, abdominales o core; "day" para días de entrenamiento.
  - "name": nombre del bloque (ej. "Core", "Día 1", "Día 2 · Piernas").
  - "exercises": lista de ejercicios con:
    - "name": nombre del ejercicio normalizado en español, claro y buscable (ej. "Press de banca plano con barra"), corrigiendo abreviaturas obvias.
    - "original": el texto tal como aparece.
    - "sets": cantidad de series (entero).
    - "scheme": esquema de repeticiones tal cual: "12-10-8-8", "4x10", "3x30s", "AMRAP"...
    - "notes": indicaciones del entrenador (tempo, descanso, peso, técnica) o "".
    - "confidence": 0 a 1, qué tan seguro estás de esta lectura.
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
                confidence: { type: 'NUMBER' },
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

  const { job_id } = await req.json().catch(() => ({}));
  if (!job_id) return json({ error: 'Falta job_id' }, 400);

  const { data: job, error: jobError } = await supabase.from('import_jobs').select('*').eq('id', job_id).single();
  if (jobError || !job) return json({ error: 'Importación no encontrada' }, 404);

  await supabase.from('import_jobs').update({ status: 'processing', error: null }).eq('id', job_id);

  try {
    const { data: file, error: dlError } = await supabase.storage.from('routine-files').download(job.file_path);
    if (dlError || !file) throw new Error('No se pudo leer el archivo subido');
    const data = toBase64(new Uint8Array(await file.arrayBuffer()));

    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ inline_data: { mime_type: job.mime_type, data } }, { text: PROMPT }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.1 },
      }),
    });
    if (!res.ok) throw new Error(`Gemini respondió ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const body = await res.json();
    const text: string | undefined = body?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('La IA no devolvió contenido');
    const result = JSON.parse(text);

    await supabase.from('import_jobs').update({ status: 'done', result }).eq('id', job_id);
    return json({ job_id, result });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await supabase.from('import_jobs').update({ status: 'error', error: message }).eq('id', job_id);
    return json({ error: message }, 502);
  }
});
