// Entrenador con IA: arma una rutina a medida y analiza el progreso del usuario.
// Usa el mismo secreto GEMINI_API_KEY que parse-routine. Nunca expone la clave a la app.
import { createClient } from 'npm:@supabase/supabase-js@2';

// ---- utilidades compartidas (copiadas en cada función para poder pegarla sola en el panel) ----
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

function publicKey(): string {
  const keys = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
  if (keys) { try { return JSON.parse(keys).default; } catch { /* sigue */ } }
  return Deno.env.get('SUPABASE_ANON_KEY')!;
}

const MODELS = [Deno.env.get('GEMINI_MODEL'), 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest']
  .filter((m, i, a): m is string => !!m && a.indexOf(m) === i);

const ROUTINE_SCHEMA = {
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

const ANALYSIS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    headline: { type: 'STRING' },
    insights: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          kind: { type: 'STRING', enum: ['good', 'stall', 'imbalance', 'deload', 'tip'] },
          title: { type: 'STRING' },
          text: { type: 'STRING' },
        },
        required: ['kind', 'title', 'text'],
      },
    },
  },
  required: ['headline', 'insights'],
};

const clip = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function generatePrompt(p: Record<string, unknown>) {
  const days = Math.min(6, Math.max(1, Number(p.days) || 3));
  return `Sos un entrenador personal certificado. Armá una rutina de gimnasio en español rioplatense para esta persona:
- Objetivo: ${clip(p.goal) || 'hipertrofia'}
- Nivel: ${clip(p.level) || 'intermedio'}
- Días por semana: ${days}
- Minutos por sesión: ${Number(p.minutes) || 60}
- Equipo disponible: ${clip(p.equipment) || 'gimnasio completo'}
- Prioridades o músculos a enfocar: ${clip(p.focus) || 'equilibrado'}
- Lesiones o limitaciones: ${clip(p.limits) || 'ninguna'}
- Otras indicaciones: ${clip(p.notes, 600) || 'ninguna'}

Devolvé SOLO JSON con esta forma:
- "name": nombre corto del plan (ej. "Hipertrofia 4 días").
- "blocks": exactamente ${days} bloques "day" (Día 1, Día 2… o "Día 1 · Empuje"), y opcionalmente un bloque "warmup" llamado "Abdominales" o "Movilidad" al final.
- Cada ejercicio: "name" (nombre común en español, ej. "Press de banca plano", "Remo con barra", "Sentadilla"), "sets", "scheme" ("4x10", "12-10-8-8" o "3x30s"), "notes" (descanso sugerido, RIR objetivo, técnica clave; breve), "equipment" (barbell, dumbbell, machine, plate_loaded, bodyweight), "superset" (true solo si conviene hacerlo en superserie con el siguiente), "confidence": 1, "question": "".
Reglas: que entre en el tiempo indicado (contá ~2,5 min por serie), básicos multiarticulares primero, volumen semanal razonable (10–20 series por grupo grande), respetá el equipo y las limitaciones, sin ejercicios raros. No inventes equipo que no tiene.`;
}

function analyzePrompt(summary: unknown) {
  return `Sos un entrenador personal que revisa el progreso de un alumno. Estos son sus datos de las últimas semanas (JSON, pesos en kg):
${JSON.stringify(summary).slice(0, 15000)}

Devolvé SOLO JSON:
- "headline": una frase corta con el panorama general.
- "insights": de 3 a 6 observaciones concretas, cada una con "kind" ("good" = algo que va bien, "stall" = ejercicio estancado (3+ sesiones sin mejorar el 1RM estimado), "imbalance" = desbalance entre grupos (ej. mucho pecho y poca espalda, o piernas descuidadas), "deload" = señales de que conviene una semana de descarga (rendimiento en baja varias sesiones, RIR siempre 0, muchas semanas seguidas de volumen alto), "tip" = sugerencia práctica), "title" (máx. 6 palabras) y "text" (1–2 oraciones, en español rioplatense, nombrando ejercicios y números reales).
No inventes datos que no estén. Si hay pocos datos, decilo y da consejos para empezar.`;
}

async function askGemini(apiKey: string, prompt: string, schema: unknown, temperature: number) {
  let lastError = '';
  let busy = false;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  for (const model of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature },
        }),
      });
      if (res.status === 404) { lastError = `${model} no está disponible`; break; }
      if ([500, 502, 503, 504].includes(res.status)) {
        busy = true; lastError = `${model} saturado (${res.status})`;
        if (attempt === 0) { await sleep(2500); continue; }
        break;
      }
      if (res.status === 429) { busy = true; lastError = `${model} sin cuota`; break; }
      if (!res.ok) {
        const detail = (await res.text()).slice(0, 300);
        if (res.status === 400 && /API key/i.test(detail)) throw new Error('La clave de Gemini (GEMINI_API_KEY) no es válida.');
        throw new Error(`La IA respondió ${res.status}: ${detail}`);
      }
      const body = await res.json();
      const text = body?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return JSON.parse(text);
      lastError = 'La IA no devolvió contenido';
      break;
    }
  }
  if (busy) throw new Error('La IA de Google está saturada en este momento. Esperá un par de minutos y probá de nuevo.');
  throw new Error(`No se pudo usar la IA (${lastError}). Si persiste, configurá el secreto GEMINI_MODEL con un modelo vigente.`);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) return json({ error: 'Falta configurar GEMINI_API_KEY en el servidor.' }, 500);

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, publicKey(), {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return json({ error: 'No autenticado' }, 401);

  const body = await req.json().catch(() => ({}));
  try {
    if (body.action === 'generate') {
      return json({ result: await askGemini(apiKey, generatePrompt(body.params ?? {}), ROUTINE_SCHEMA, 0.6) });
    }
    if (body.action === 'analyze') {
      return json({ result: await askGemini(apiKey, analyzePrompt(body.summary ?? {}), ANALYSIS_SCHEMA, 0.3) });
    }
    return json({ error: 'Acción desconocida' }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 502);
  }
});
