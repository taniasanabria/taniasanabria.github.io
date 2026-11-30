// Edge Function "recordar-cuotas": recordatorio push de cuotas para las alumnas del aula (2026-11-29).
//  GET  → { vapidPublicKey } (pública; el aula la usa para suscribirse).
//  POST → la llama pg_cron una vez por día. La base decide a quién avisar (push_recordatorios_cuotas):
//         cuota que vence en 0–3 días (1 aviso por día) o cuota vencida (cada 3 días). La misma base marca el día,
//         así que aunque la llamen varias veces no se repite. El texto NO lleva datos bancarios.
// Secretos: los mismos VAPID_* que avisar-reserva / avisar-aula. Verify JWT desactivado (no recibe datos de nadie).
import { enviarPush } from './webpush.js';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const SERVICIO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const VAPID = {
  publicKey: Deno.env.get('VAPID_PUBLIC_KEY') ?? '',
  privateKey: Deno.env.get('VAPID_PRIVATE_KEY') ?? '',
  subject: Deno.env.get('VAPID_SUBJECT') ?? 'https://taniasanabria.github.io/',
};
const AULA = 'https://taniasanabria.github.io/aula/#/cuotas';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function rest(ruta: string, init: RequestInit = {}) {
  const r = await fetch(`${URL_SB}/rest/v1/${ruta}`, { ...init, headers: { apikey: SERVICIO, Authorization: `Bearer ${SERVICIO}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) } });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${ruta}: ${texto.slice(0, 200)}`);
  return texto ? JSON.parse(texto) : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method === 'GET') return json({ vapidPublicKey: VAPID.publicKey || null });
  if (req.method !== 'POST') return json({ error: 'método no permitido' }, 405);
  if (!VAPID.publicKey || !VAPID.privateKey) return json({ error: 'faltan las claves VAPID' }, 500);
  try {
    const lista = (await rest('rpc/push_recordatorios_cuotas', { method: 'POST', body: JSON.stringify({ p_marcar: true }) })) ?? [];
    let enviado = 0; const errores: string[] = [];
    await Promise.all(lista.map(async (s: { endpoint: string; p256dh: string; auth: string; titulo: string; cuerpo: string }) => {
      try {
        const res = await enviarPush({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          { titulo: s.titulo, cuerpo: s.cuerpo, url: AULA, tag: 'cuotas' }, VAPID, { tema: 'cuotas', urgencia: 'normal' });
        const filtro = `aula_push_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}`;
        if (res.ok) { enviado++; await rest(filtro, { method: 'PATCH', body: JSON.stringify({ ultimo_envio: new Date().toISOString() }) }); }
        else if (res.expirada) await rest(filtro, { method: 'DELETE' });
        else errores.push(`${res.status} ${res.detalle}`);
      } catch (e) { errores.push(String(e)); }
    }));
    if (errores.length) console.error('recordar-cuotas con error:', errores);
    return json({ enviado, candidatos: lista.length, errores: errores.length });
  } catch (e) { console.error(e); return json({ error: String(e) }, 500); }
});
