// Edge Function "ig-importar": boton "Importar ahora" del panel (Fotos > Instagram automatico > Importar fotos anteriores).
// POST { desde: "AAAA-MM-DD", hasta: "AAAA-MM-DD" }  (hora de Paraguay; Desde 00:00, Hasta inclusive hasta 23:59).
// POST { modo: "ahora" }  boton "Analizar Instagram ahora": revisa e importa en ese momento las publicaciones NUEVAS (lo mismo que la
// revision automatica de fin de mes), sin fechas. Lanza el workflow con modo=ahora; el avance queda en ig_estado.manual_*.
// Solo para la cuenta admin (JWT de Tania, verificado con public.es_admin()). No guarda ni devuelve secretos.
// 1) valida las fechas, 2) toma el turno de forma atomica en ig_estado (si ya hay una importacion en marcha, responde 409),
// 3) lanza el workflow instagram-galeria.yml de GitHub (workflow_dispatch, modo manual). El workflow lee el rango desde ig_estado.
// Secretos de la funcion (Supabase > Edge Functions > Secrets): IG_GITHUB_TOKEN = token fino de GitHub limitado a este repositorio,
// con el unico permiso "Actions: lectura y escritura". Sin el token el pedido queda en cola y la corrida automatica lo toma (fin de mes).
// SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY los agrega Supabase solos.
const URL_SB = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ghToken = () => Deno.env.get('IG_GITHUB_TOKEN') ?? '';
const REPO = 'taniasanabria/taniasanabria.github.io';
const WORKFLOW = 'instagram-galeria.yml';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function esAdmin(auth: string) {
  const r = await fetch(URL_SB + '/rest/v1/rpc/es_admin', { method: 'POST', headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' });
  return r.ok && (await r.text()).trim() === 'true';
}
const hoyPY = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Asuncion', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const diaValido = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d + 'T12:00:00-03:00')) && new Date(d + 'T12:00:00-03:00').toISOString().slice(0, 10) === d;
const DESDE_MINIMO_AUTO = '2026-12-13T16:54:18.440Z'; // mismo piso que tools/instagram/importar.mjs
const sb = (ruta: string, init: RequestInit = {}) => fetch(URL_SB + '/rest/v1/' + ruta, { ...init, headers: { apikey: SERVICE, Authorization: 'Bearer ' + SERVICE, 'Content-Type': 'application/json', ...(init.headers ?? {}) } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'metodo' }, 405);
  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ') || !(await esAdmin(auth))) return json({ ok: false, error: 'no_autorizado', mensaje: 'No tenés permiso para hacer esto.' }, 401);

  let cuerpo: { desde?: unknown; hasta?: unknown; modo?: unknown } = {};
  try { cuerpo = await req.json(); } catch { /* sin cuerpo */ }
  const { desde, hasta } = cuerpo;
  const ahoraModo = cuerpo.modo === 'ahora';
  let desdeISO: string, hastaISO: string;
  if (ahoraModo) {
    // Respaldo: si el lanzamiento inmediato falla, la corrida automatica (fin de mes) toma el pedido como rango desde el corte del
    // automatico hasta ahora, que trae las mismas publicaciones nuevas (sin repetir las ya importadas).
    let corte = Date.parse(DESDE_MINIMO_AUTO);
    try { const c = await sb('ig_estado?id=eq.1&select=desde'); const f = c.ok ? await c.json() : []; const d = Date.parse(f?.[0]?.desde); if (Number.isFinite(d)) corte = Math.max(corte, d); } catch { /* se usa el minimo */ }
    desdeISO = new Date(corte).toISOString();
    hastaISO = new Date().toISOString();
  } else {
    if (!diaValido(desde) || !diaValido(hasta)) return json({ ok: false, error: 'fechas', mensaje: 'Elegí las dos fechas: Desde y Hasta.' }, 400);
    const hoy = hoyPY();
    if (desde > hoy || hasta > hoy) return json({ ok: false, error: 'futuro', mensaje: 'Las fechas no pueden ser futuras.' }, 400);
    if (hasta < desde) return json({ ok: false, error: 'rango', mensaje: '“Hasta” no puede ser anterior a “Desde”.' }, 400);
    desdeISO = new Date(desde + 'T00:00:00-03:00').toISOString();
    hastaISO = new Date(hasta + 'T23:59:59.999-03:00').toISOString();
  }

  // Turno atomico: solo si no hay otra importacion en marcha (con señales de vida en los ultimos 10 minutos).
  const ahora = new Date().toISOString();
  const hace10 = new Date(Date.now() - 10 * 60000).toISOString();
  const r = await sb('ig_estado?id=eq.1&or=(manual_estado.not.in.(pendiente,en_curso),manual_actualizado.lt.' + hace10 + ')', {
    method: 'PATCH', headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ manual_estado: 'pendiente', manual_desde: desdeISO, manual_hasta: hastaISO, manual_inicio: ahora, manual_fin: null, manual_actualizado: ahora, manual_total: null, manual_hechas: 0, manual_importadas: 0, manual_revisar: 0, manual_omitidas: 0, manual_errores: 0, manual_mensaje: null }),
  });
  if (!r.ok) return json({ ok: false, error: 'config', mensaje: 'Falta un paso de configuración que hace Harold.' }, 500);
  const filas = await r.json().catch(() => []);
  if (!Array.isArray(filas) || !filas.length) return json({ ok: false, error: 'en_curso', mensaje: 'Ya hay una importación en marcha.' }, 409);

  // Lanzamiento inmediato del workflow. Si falla, el pedido queda en cola y la corrida automatica lo toma.
  let inmediato = false;
  const GH_TOKEN = ghToken();
  if (GH_TOKEN) {
    try {
      const g = await fetch('https://api.github.com/repos/' + REPO + '/actions/workflows/' + WORKFLOW + '/dispatches', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + GH_TOKEN, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'ig-importar', 'Content-Type': 'application/json' },
        body: JSON.stringify({ ref: 'main', inputs: { modo: ahoraModo ? 'ahora' : 'manual' } }),
      });
      inmediato = g.status === 204;
      if (!inmediato) console.log('GitHub respondio ' + g.status);
    } catch (e) { console.log('GitHub no respondio: ' + String(e).slice(0, 100)); }
  } else console.log('Falta el secreto IG_GITHUB_TOKEN: queda en cola para la proxima revision.');
  return json({ ok: true, inmediato, mensaje: inmediato ? (ahoraModo ? 'Análisis iniciado.' : 'Importación iniciada.') : 'Quedó en cola: no se pudo iniciar ahora. Probá de nuevo en un momento; si no, se hace en la revisión de fin de mes.' });
});
