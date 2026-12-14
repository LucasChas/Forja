// Elimina la cuenta del usuario que llama y todos sus datos (Google Play lo exige).
// Usa la clave secreta solo acá, en el servidor. Al borrar el usuario de auth, todas sus
// tablas se borran en cascada; los archivos de Storage se borran antes, a mano.
import { createClient } from 'npm:@supabase/supabase-js@2';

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

function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) { try { return JSON.parse(keys).default; } catch { /* sigue */ } }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

const BUCKETS = ['routine-files', 'progress-photos'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);

  // Quién llama: se toma del token, nunca del cuerpo del pedido.
  const asUser = createClient(Deno.env.get('SUPABASE_URL')!, publicKey(), {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data, error } = await asUser.auth.getUser();
  if (error || !data.user) return json({ error: 'No autenticado' }, 401);
  const { confirm } = await req.json().catch(() => ({}));
  if (confirm !== 'ELIMINAR') return json({ error: 'Falta la confirmación' }, 400);
  const uid = data.user.id;

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), { auth: { persistSession: false } });
  try {
    for (const bucket of BUCKETS) {
      // Se listan y borran en tandas los archivos de la carpeta {uid}/
      for (;;) {
        const { data: files, error: listError } = await admin.storage.from(bucket).list(uid, { limit: 100 });
        if (listError || !files?.length) break;
        const { error: rmError } = await admin.storage.from(bucket).remove(files.map((f) => `${uid}/${f.name}`));
        if (rmError) throw rmError;
        if (files.length < 100) break;
      }
    }
    const { error: delError } = await admin.auth.admin.deleteUser(uid);
    if (delError) throw delError;
    return json({ ok: true });
  } catch (e) {
    return json({ error: `No se pudo eliminar la cuenta: ${e instanceof Error ? e.message : String(e)}` }, 500);
  }
});
