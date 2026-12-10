// Busca videos de técnica en YouTube para un ejercicio, con caché compartida.
// La clave YOUTUBE_API_KEY vive solo aquí. Cada búsqueda cuesta 100 unidades de cuota.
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

/** Minúsculas, sin acentos ni signos. Igual que src/lib/text.ts en la app. */
function normalizeName(s: string) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const CACHE_DAYS = 30;

type Video = { videoId: string; title: string; channel: string; thumbnail: string };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, publicKey(), {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: userData } = await userClient.auth.getUser();
  if (!userData.user) return json({ error: 'No autenticado' }, 401);

  const { name } = await req.json().catch(() => ({}));
  if (!name || typeof name !== 'string') return json({ error: 'Falta name' }, 400);
  const query = normalizeName(name);

  // La caché la escribe solo el servidor (service role); los usuarios solo pueden leerla.
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey());
  const { data: cached } = await admin.from('youtube_cache').select('*').eq('query', query).maybeSingle();
  if (cached && Date.now() - new Date(cached.fetched_at).getTime() < CACHE_DAYS * 86400_000) {
    return json({ query, results: cached.results as Video[], cached: true });
  }

  const apiKey = Deno.env.get('YOUTUBE_API_KEY');
  if (!apiKey) return json({ error: 'Falta configurar YOUTUBE_API_KEY en el servidor.' }, 500);

  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.search = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    maxResults: '6',
    q: `${name} técnica ejecución`,
    relevanceLanguage: 'es',
    videoEmbeddable: 'true',
    safeSearch: 'strict',
    key: apiKey,
  }).toString();

  const res = await fetch(url);
  if (!res.ok) return json({ error: `YouTube respondió ${res.status}` }, 502);
  const body = await res.json();
  const results: Video[] = (body.items ?? []).map((it: any) => ({
    videoId: it.id.videoId,
    title: it.snippet.title,
    channel: it.snippet.channelTitle,
    thumbnail: it.snippet.thumbnails?.medium?.url ?? it.snippet.thumbnails?.default?.url,
  }));

  await admin.from('youtube_cache').upsert({ query, results, fetched_at: new Date().toISOString() });
  return json({ query, results, cached: false });
});
