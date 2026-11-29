// Edge Function "clasificar-evento" (app Tania Agenda 1.13.2): ¿un evento del Google Calendar de Tania es un turno de maquillaje?
// POST { items: [{ k, t, d }] }  (k = clave del evento, t = título ≤120, d = descripción ≤300). SOLO título/descripción: nada más.
// Solo para la cuenta admin (JWT de Tania, verificado con public.es_admin()). Máx. 20 eventos por llamada.
// IA: usa la primera clave configurada como secreto de Supabase: GEMINI_API_KEY (Google AI Studio, tier gratis),
// GROQ_API_KEY (tier gratis) u OPENAI_API_KEY. Sin clave → { ok:false, error:'sin_clave' } y la app pregunta a Tania (nunca bloquea).
const URL_SB = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const GEMINI = Deno.env.get('GEMINI_API_KEY') ?? '';
const GROQ = Deno.env.get('GROQ_API_KEY') ?? '';
const OPENAI = Deno.env.get('OPENAI_API_KEY') ?? '';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const INSTR = `Sos un asistente de una maquilladora profesional de Paraguay (Tania Sanabria). Te paso eventos de su Google Calendar.
Para cada uno decidí si es un TURNO DE TRABAJO de maquillaje/peinado/estética para una clienta (maquillaje social, novia, 15 años,
peinado, ondas, cejas, evento, prueba, domicilio, o simplemente el nombre de una clienta) o si NO lo es (remedios y dosis,
médicos, pagos, cumpleaños, reuniones, colegio, gym, trámites, recordatorios personales, viajes, etc.).
Respondé SOLO con JSON: {"res":[{"k":"<clave>","clase":"si"|"no"|"duda"}]}. Usá "duda" si no se puede saber.`;

async function esAdmin(auth: string) {
  const r = await fetch(`${URL_SB}/rest/v1/rpc/es_admin`, { method: 'POST', headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' });
  return r.ok && (await r.text()).trim() === 'true';
}
function parsear(txt: string) {
  const m = txt.match(/\{[\s\S]*\}/); if (!m) return [];
  try { const j = JSON.parse(m[0]); return Array.isArray(j.res) ? j.res : []; } catch { return []; }
}
async function llm(items: { k: string; t: string; d: string }[]) {
  const datos = JSON.stringify(items.map((x) => ({ k: x.k, titulo: x.t, descripcion: x.d })));
  if (GEMINI) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: INSTR + '\n\nEventos:\n' + datos }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }) });
    const j = await r.json(); return { prov: 'gemini', res: parsear(j?.candidates?.[0]?.content?.parts?.[0]?.text ?? '') };
  }
  const [url, key, model] = GROQ ? ['https://api.groq.com/openai/v1/chat/completions', GROQ, 'llama-3.1-8b-instant'] : ['https://api.openai.com/v1/chat/completions', OPENAI, 'gpt-4o-mini'];
  const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: INSTR }, { role: 'user', content: datos }] }) });
  const j = await r.json(); return { prov: GROQ ? 'groq' : 'openai', res: parsear(j?.choices?.[0]?.message?.content ?? '') };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'metodo' }, 405);
  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ') || !(await esAdmin(auth))) return json({ ok: false, error: 'no_autorizado' }, 401);
  if (!GEMINI && !GROQ && !OPENAI) return json({ ok: false, error: 'sin_clave' });
  let items: { k: string; t: string; d: string }[] = [];
  try { items = ((await req.json()).items ?? []).slice(0, 20).map((x: any) => ({ k: String(x.k ?? '').slice(0, 200), t: String(x.t ?? '').slice(0, 120), d: String(x.d ?? '').slice(0, 300) })); } catch { /* */ }
  items = items.filter((x) => x.k && (x.t || x.d));
  if (!items.length) return json({ ok: true, res: [] });
  try {
    const { prov, res } = await llm(items);
    const claves = new Set(items.map((x) => x.k));
    return json({ ok: true, prov, res: res.filter((x: any) => claves.has(x.k) && ['si', 'no', 'duda'].includes(x.clase)).map((x: any) => ({ k: x.k, clase: x.clase })) });
  } catch (e) { return json({ ok: false, error: 'ia_fallo', detalle: String(e).slice(0, 120) }); }
});
