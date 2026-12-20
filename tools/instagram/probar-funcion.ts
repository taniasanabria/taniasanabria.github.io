// Prueba de la Edge Function ig-importar con Supabase y GitHub simulados (no sale a la red).
// Uso: deno run --allow-env --allow-read tools/instagram/probar-funcion.ts
let fallas = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + m); if (!c) fallas++; };
Deno.env.set('SUPABASE_URL', 'https://sb.test'); Deno.env.set('SUPABASE_ANON_KEY', 'anon'); Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'service');
let handler: (r: Request) => Promise<Response> = async () => new Response('x');
(Deno as any).serve = (h: any) => { handler = h; };

const estado: any = { manual_estado: 'inactivo', manual_actualizado: null };
let admin = true, gh = 204; const dispatches: any[] = []; let parches = 0;
globalThis.fetch = (async (url: any, init: any = {}) => {
  const u = String(url);
  if (u.endsWith('/rpc/es_admin')) return new Response(admin && init.headers.Authorization === 'Bearer jwt-tania' ? 'true' : 'false');
  if (u.includes('/rest/v1/ig_estado')) {
    parches++;
    const t = /manual_actualizado\.lt\.([^,)]+)\)/.exec(decodeURIComponent(u))![1];
    const libre = !['pendiente', 'en_curso'].includes(estado.manual_estado) || (estado.manual_actualizado && estado.manual_actualizado < t);
    if (!libre) return new Response('[]');
    Object.assign(estado, JSON.parse(init.body)); return new Response(JSON.stringify([estado]));
  }
  if (u.startsWith('https://api.github.com/')) { dispatches.push({ u, auth: init.headers.Authorization, body: JSON.parse(init.body) }); return new Response(null, { status: gh }); }
  return new Response('no simulado', { status: 500 });
}) as any;
Deno.env.set('IG_GITHUB_TOKEN', 'token-falso');
await import('../../supabase/functions/ig-importar/index.ts');

const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Asuncion' }).format(new Date());
const manana = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Asuncion' }).format(new Date(Date.now() + 36 * 3600000));
const llamar = (cuerpo: unknown, auth = 'Bearer jwt-tania', metodo = 'POST') => handler(new Request('https://f.test/ig-importar', { method: metodo, headers: { Authorization: auth, 'Content-Type': 'application/json' }, body: metodo === 'POST' ? JSON.stringify(cuerpo) : undefined }));
const j = async (r: Response) => ({ s: r.status, ...(await r.json()) });

ok((await handler(new Request('https://f.test', { method: 'OPTIONS' }))).status === 204, 'CORS: responde OPTIONS');
ok((await j(await llamar({ desde: '2026-12-01', hasta: '2026-12-05' }, 'Bearer otro'))).s === 401 && parches === 0, 'sin ser admin: 401 y no toca nada');
ok((await j(await llamar({ desde: '2026-12-01', hasta: '2026-12-05' }, ''))).s === 401, 'sin sesion: 401');
ok((await llamar({}, 'Bearer jwt-tania', 'GET')).status === 405, 'solo POST');
for (const [c, m] of [[{ desde: '2026-12-01' }, 'falta Hasta'], [{ desde: '2026-13-40', hasta: '2026-12-05' }, 'fecha inexistente'], [{ desde: '2026-12-05', hasta: '2026-12-01' }, 'Hasta anterior a Desde'], [{ desde: '2026-12-01', hasta: manana }, 'Hasta futuro'], [{ desde: manana, hasta: manana }, 'Desde futuro']] as const) {
  const r = await j(await llamar(c)); ok(r.s === 400 && r.ok === false && parches === 0 && dispatches.length === 0, 'valida: ' + m + ' -> 400 (' + r.mensaje + ')');
}
const r1 = await j(await llamar({ desde: '2026-12-01', hasta: '2026-12-05' }));
ok(r1.s === 200 && r1.ok && r1.inmediato === true, 'pedido valido: lanza el workflow ya');
ok(estado.manual_estado === 'pendiente' && estado.manual_desde === '2026-12-01T03:00:00.000Z' && estado.manual_hasta === '2026-12-06T02:59:59.999Z', 'Desde 00:00 y Hasta 23:59:59.999 hora de Paraguay (UTC-3): ' + estado.manual_desde + ' .. ' + estado.manual_hasta);
ok(dispatches.length === 1 && dispatches[0].u.endsWith('/taniasanabria/taniasanabria.github.io/actions/workflows/instagram-galeria.yml/dispatches') && dispatches[0].body.ref === 'main' && dispatches[0].body.inputs.modo === 'manual' && dispatches[0].auth === 'Bearer token-falso', 'dispatch al workflow correcto con modo=manual');
const r2 = await j(await llamar({ desde: '2026-12-01', hasta: '2026-12-05' }));
ok(r2.s === 409 && r2.error === 'en_curso' && dispatches.length === 1, 'segundo pedido mientras hay uno en marcha: 409 y no lanza otro');
estado.manual_estado = 'en_curso'; estado.manual_actualizado = new Date(Date.now() - 20 * 60000).toISOString();
const r3 = await j(await llamar({ desde: hoy, hasta: hoy }));
ok(r3.s === 200 && dispatches.length === 2, 'si la anterior quedo sin señales por 20 min se considera interrumpida y deja empezar otra');
estado.manual_estado = 'listo'; gh = 403;
const r4 = await j(await llamar({ desde: '2026-12-01', hasta: '2026-12-05' }));
ok(r4.s === 200 && r4.ok && r4.inmediato === false && estado.manual_estado === 'pendiente', 'si GitHub rechaza el lanzamiento: queda en cola (la corrida automatica la toma)');
estado.manual_estado = 'listo'; Deno.env.delete('IG_GITHUB_TOKEN');
const r5 = await j(await llamar({ desde: '2026-12-01', hasta: '2026-12-05' }));
ok(r5.s === 200 && r5.inmediato === false, 'sin token configurado: queda en cola');
// boton "Analizar Instagram ahora": modo=ahora sin fechas
estado.manual_estado = 'listo'; estado.desde = '2026-12-13T16:54:18.440Z'; gh = 204; Deno.env.set('IG_GITHUB_TOKEN', 'token-falso');
const antesD = dispatches.length;
const ra = await j(await llamar({ modo: 'ahora' }));
ok(ra.s === 200 && ra.ok && ra.inmediato === true && dispatches.length === antesD + 1 && dispatches.at(-1).body.inputs.modo === 'ahora', 'ahora: lanza el workflow ya con modo=ahora, sin fechas');
ok(estado.manual_estado === 'pendiente' && Date.parse(estado.manual_desde) === Date.parse('2026-12-13T16:54:18.440Z') && Math.abs(Date.parse(estado.manual_hasta) - Date.now()) < 60000, 'ahora: deja el pedido con el rango de respaldo (corte del automatico .. ahora)');
const rb = await j(await llamar({ modo: 'ahora' }));
ok(rb.s === 409 && rb.error === 'en_curso', 'ahora: mientras hay una importacion en marcha responde 409');
const rc = await j(await llamar({ modo: 'ahora' }, 'Bearer otro'));
ok(rc.s === 401, 'ahora: sin ser admin, 401');
estado.manual_estado = 'listo';
console.log(fallas ? fallas + ' FALLAS' : 'Todo OK'); Deno.exit(fallas ? 1 : 0);
