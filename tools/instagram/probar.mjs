// Prueba local SIN credenciales reales: Instagram, Gemini y Supabase simulados.
// Uso: node probar.mjs [carpeta-salida]   (guarda las fotos con logo y un resumen en la carpeta)
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { ejecutar } from './importar.mjs';
import { destinos, decidir, pistaLeyenda } from './lib.mjs';

const salida = process.argv[2] || fileURLToPath(new URL('./salida-prueba/', import.meta.url));
await mkdir(salida, { recursive: true });
const raiz = (p) => fileURLToPath(new URL('../../' + p, import.meta.url));
let fallas = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + m); if (!c) fallas++; };

// Fotos de muestra: una del propio repositorio y una sintetica apaisada (nada se baja de Instagram).
// (se recorta abajo, donde esa foto del sitio ya trae el logo, para ver como queda el logo automatico)
const muestra1 = await readFile(raiz('img/maquillaje-social-1440.webp')).then((b) => sharp(b).extract({ left: 0, top: 0, width: 1440, height: 1500 }).jpeg({ quality: 92 }).toBuffer()).catch(() => null);
const muestra2 = await sharp({ create: { width: 1600, height: 1000, channels: 3, background: { r: 120, g: 86, b: 92 } } })
  .composite([{ input: Buffer.from('<svg width="1600" height="1000"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4d9c8"/><stop offset="1" stop-color="#5a2e3a"/></linearGradient></defs><rect width="1600" height="1000" fill="url(#g)"/><circle cx="800" cy="480" r="260" fill="#e9b9a4"/></svg>'), left: 0, top: 0 }]).jpeg().toBuffer();
const imagenes = { 'https://ig.test/a.jpg': muestra1 || muestra2, 'https://ig.test/b.jpg': muestra1 || muestra2, 'https://ig.test/c.jpg': muestra2, 'https://ig.test/d.jpg': muestra2 };

const ahora = Date.now();
const iso = (min) => new Date(ahora - min * 60000).toISOString();
let IG = { data: [
  { id: '9001', media_type: 'IMAGE', media_url: 'https://ig.test/a.jpg', caption: 'Maquillaje social para una noche especial', permalink: 'https://www.instagram.com/p/A/', timestamp: iso(10) },
  { id: '9002', media_type: 'CAROUSEL_ALBUM', caption: 'Novia radiante #novia', permalink: 'https://www.instagram.com/p/B/', timestamp: iso(20),
    children: { data: [{ id: '9002-1', media_type: 'IMAGE', media_url: 'https://ig.test/b.jpg' }, { id: '9002-2', media_type: 'VIDEO', media_url: 'https://ig.test/v.mp4' }, { id: '9002-3', media_type: 'IMAGE', media_url: 'https://ig.test/c.jpg' }] } },
  { id: '9003', media_type: 'VIDEO', media_url: 'https://ig.test/v.mp4', caption: 'reel', permalink: 'https://www.instagram.com/reel/C/', timestamp: iso(30) },
  { id: '9004', media_type: 'IMAGE', media_url: 'https://ig.test/d.jpg', caption: 'Inscripciones abiertas!', permalink: 'https://www.instagram.com/p/D/', timestamp: iso(40) },
  { id: '8000', media_type: 'IMAGE', media_url: 'https://ig.test/a.jpg', caption: 'vieja', permalink: 'https://www.instagram.com/p/OLD/', timestamp: iso(60 * 24 * 30) },
] };
// Respuestas simuladas del modelo, por foto (en orden de proceso: de la mas vieja a la mas nueva).
const respuestasIA = {
  'https://ig.test/d.jpg': { es_trabajo: false, destino: 'ninguno', confianza: 0.9, tiene_logo: false, motivo: 'Es un flyer con texto' },
  'https://ig.test/b.jpg': { es_trabajo: true, destino: 's:maquillaje-novias', confianza: 0.92, tiene_logo: false, motivo: 'Novia con velo' },
  'https://ig.test/c.jpg': { es_trabajo: true, destino: 's:maquillaje-novias', confianza: 0.6, tiene_logo: true, motivo: 'Parece novia, dudoso' },
  'https://ig.test/a.jpg': { es_trabajo: true, destino: 's:maquillaje-social', confianza: 0.85, tiene_logo: false, motivo: 'Look social' },
};

// Base simulada
const db = {
  ig_estado: [{ id: 1, activo: true, desde: iso(60 * 24), umbral: 0.75 }], ig_privado: [], ig_importados: [{ media_id: '9001', estado: 'importada', intentos: 0 }],
  servicios: [['maquillaje-social', 'maquillaje', 'Maquillaje Social'], ['maquillaje-alta-gama', 'maquillaje', 'Maquillaje Social Gama Media Alta'], ['maquillaje-novias', 'maquillaje', 'Novia Golden'], ['cejas', 'estetica', 'Cejas'], ['curso-x', 'academia', 'Curso']].map(([id, categoria, nombre]) => ({ id, categoria, nombre, descripcion: '', activo: true, extra: {} })),
  albumes: [['social', 'Social & Alta Gama'], ['novias', 'Novias'], ['cejas-hair', 'Cejas & Hair'], ['academia', 'Academia'], ['piel-madura', 'Piel Madura'], ['instagram', 'Otros']].map(([id, titulo]) => ({ id, titulo, activo: true })),
  fotos: [{ id: 'f0', album_id: 'novias', servicio_id: null, orden: 40 }],
};
const subidos = []; let ultimaURL = null; let reqGemini = 0;
const dbInicial = structuredClone(db);
const llamadas = []; // hosts/rutas pedidos a Instagram / Graph API (sin el token)
const filtrar = (tabla, q) => db[tabla].filter((f) => [...q.entries()].every(([k, v]) => {
  if (['select', 'order', 'limit', 'on_conflict'].includes(k)) return true;
  if (v.startsWith('eq.')) return String(f[k]) === decodeURIComponent(v.slice(3));
  if (v.startsWith('in.(')) return v.slice(4, -1).split(',').map((x) => x.replace(/"/g, '')).includes(String(f[k]));
  return true;
}));
// Paginacion simulada: si pag.tamano > 0, devuelve paginas de ese tamano con paging.next (como Meta).
const pag = { tamano: 0, pedidos: [] };
function paginaIG(u, base) {
  if (!pag.tamano) return IG;
  const desde = Number(u.searchParams.get('after') || 0);
  pag.pedidos.push(desde);
  const data = IG.data.slice(desde, desde + pag.tamano);
  const fin = desde + pag.tamano;
  return { data, paging: fin < IG.data.length ? { next: base + '?limit=25&access_token=' + u.searchParams.get('access_token') + '&after=' + fin } : {} };
}
const fb = { cuentaOk: '17841402634977109', cuentas: { data: [] }, childrenFalla: false };
const resp = (cuerpo, status = 200) => new Response(cuerpo === null ? null : JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });
async function fetchFalso(url, op = {}) {
  const u = new URL(url); const m = op.method || 'GET';
  if (u.hostname === 'graph.instagram.com' || u.hostname === 'graph.facebook.com') llamadas.push(u.hostname + u.pathname + ' fields=' + (u.searchParams.get('fields') || '') + ' limit=' + (u.searchParams.get('limit') || ''));
  if (u.hostname === 'graph.instagram.com') {
    if (u.searchParams.get('access_token') !== 'TOKEN-PRUEBA' && u.searchParams.get('access_token') !== 'TOKEN-RENOVADO') return resp({ error: { message: 'token invalido' } }, 400);
    if (u.pathname === '/refresh_access_token') return resp({ access_token: 'TOKEN-RENOVADO', token_type: 'bearer', expires_in: 5184000 });
    if (u.pathname === '/me/media') return resp(paginaIG(u, 'https://graph.instagram.com/me/media'));
  }
  if (u.hostname === 'graph.facebook.com') {
    const tok = u.searchParams.get('access_token') || '';
    if (!tok.startsWith('EAA')) return resp({ error: { message: 'token invalido' } }, 400);
    const m = /^\/v21\.0\/([^/]+)(\/media)?$/.exec(u.pathname);
    if (u.pathname === '/v21.0/me/accounts') return resp(fb.cuentas);
    if (m && m[2]) return m[1] === fb.cuentaOk ? resp(paginaIG(u, 'https://graph.facebook.com/v21.0/' + m[1] + '/media')) : resp({ error: { message: 'Unsupported get request. Object does not exist', code: 100 } }, 400);
    if (m && !m[2]) { // GET /{media_id}
      if (fb.childrenFalla && /children/.test(u.searchParams.get('fields') || '')) return resp({ error: { message: 'Tried accessing nonexisting field (children)' } }, 400);
      const todos = IG.data.flatMap((x) => [x, ...((x.children && x.children.data) || [])]);
      const mm = todos.find((x) => x.id === m[1]);
      return mm ? resp({ id: mm.id, media_type: mm.media_type, media_url: mm.media_url }) : resp({ error: { message: 'no existe' } }, 400);
    }
    return resp({ error: { message: 'ruta no simulada ' + u.pathname } }, 400);
  }
  if (u.hostname === 'ig.test') { ultimaURL = url; return imagenes[url] ? new Response(imagenes[url]) : resp(null, 404); }
  if (u.hostname === 'generativelanguage.googleapis.com') {
    reqGemini++;
    const b = JSON.parse(op.body); ok(b.contents[0].parts.length === 3 && op.headers['x-goog-api-key'] === 'GEMINI-PRUEBA', 'Gemini recibe foto + logo + prompt con la clave');
    return resp({ candidates: [{ content: { parts: [{ text: JSON.stringify(respuestasIA[ultimaURL]) }] } }] });
  }
  if (u.pathname.startsWith('/storage/v1/object/fotos/')) { subidos.push({ nombre: u.pathname.split('/').pop(), bytes: op.body.length }); return resp({ Key: 'ok' }); }
  if (u.pathname.startsWith('/rest/v1/')) {
    const tabla = u.pathname.split('/').pop(); const q = u.searchParams;
    if (m === 'GET') {
      let filas = filtrar(tabla, q);
      if (q.get('order') === 'orden.desc') filas = filas.slice().sort((a, b) => b.orden - a.orden);
      if (q.get('limit')) filas = filas.slice(0, Number(q.get('limit')));
      return resp(filas);
    }
    const cuerpo = JSON.parse(op.body);
    if (m === 'PATCH') { for (const f of filtrar(tabla, q)) Object.assign(f, cuerpo); return resp(null, 204); }
    if (m === 'POST') {
      const clave = q.get('on_conflict');
      const existente = clave && db[tabla].find((f) => f[clave] === cuerpo[clave]);
      if (existente) Object.assign(existente, cuerpo); else db[tabla].push({ id: tabla === 'fotos' ? 'f' + db.fotos.length : cuerpo.id, ...cuerpo });
      return resp(/representation/.test(op.headers.Prefer || '') ? [db[tabla][db[tabla].length - 1]] : null, 201);
    }
  }
  return resp({ error: 'no simulado ' + url }, 500);
}

// 1) Sin secretos: no hace nada
const r0 = await ejecutar({ env: {}, fetch: fetchFalso, log: () => {} });
ok(r0.omitido === 'sin-secretos', 'sin secretos termina sin hacer nada');

// 2) Corrida completa simulada
const conLogo = [];
const env = { IG_ACCESS_TOKEN: 'TOKEN-PRUEBA', GEMINI_API_KEY: 'GEMINI-PRUEBA', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_prueba', SUPABASE_URL: 'https://sb.test' };
const r1 = await ejecutar({ env, fetch: fetchFalso, pausa: 0, log: (m) => console.log('   log: ' + m), alProcesar: async ({ item, ia, imagen }) => { conLogo.push({ id: item.media_id, logo: !ia.tiene_logo, imagen }); } });
ok(r1.importadas === 1 && r1.revisar === 1 && r1.omitidas === 1 && r1.errores === 0, 'resultado: 1 importada, 1 para revisar, 1 omitida (flyer) - ' + JSON.stringify(r1));
ok(reqGemini === 3, 'el video, la foto ya importada (dedupe) y la vieja no se mandan al modelo');
const imp = Object.fromEntries(db.ig_importados.map((x) => [x.media_id, x]));
ok(imp['9002-1'].estado === 'importada' && imp['9002-1'].album_id === 'novias' && imp['9002-1'].servicio_id === 'maquillaje-novias' && imp['9002-1'].logo_aplicado === true, 'carrusel 1: novias + copia en Novia Golden, con logo');
ok(imp['9002-3'].estado === 'revisar' && imp['9002-3'].album_id === 'novias' && imp['9002-3'].servicio_id === null && imp['9002-3'].logo_aplicado === false, 'carrusel 3: confianza media -> solo galeria y para revisar; ya tenia logo, no se aplica');
ok(imp['9004'].estado === 'omitida' && !imp['9004'].ruta, 'flyer omitido, no se sube');
const nuevas = db.fotos.filter((f) => f.ruta);
ok(nuevas.length === 3 && nuevas.filter((f) => f.ruta === imp['9002-1'].ruta).length === 2, 'fotos: fila de galeria + copia del servicio comparten archivo');
ok(nuevas.find((f) => f.album_id === 'novias' && f.ruta === imp['9002-1'].ruta).orden === 50, 'se agrega al final del album (no cambia la portada)');
ok(subidos.length === 6 && subidos.every((s) => /^[0-9a-f-]{36}-(480|960|1440)\.webp$/.test(s.nombre)), 'Storage: 480/960/1440 WebP como el panel');
ok(db.ig_privado[0] && db.ig_privado[0].token === 'TOKEN-RENOVADO', 'token renovado y guardado en ig_privado');
ok(/1 foto importada/.test(db.ig_estado[0].ultimo_resultado), 'estado guardado: ' + db.ig_estado[0].ultimo_resultado);

// 3) Segunda corrida: nada nuevo
reqGemini = 0;
const r2 = await ejecutar({ env, fetch: fetchFalso, pausa: 0, log: () => {} });
ok(r2.importadas === 0 && reqGemini === 0, 'segunda corrida no repite nada');

// 4) Apagado desde el panel
db.ig_estado[0].activo = false;
ok((await ejecutar({ env, fetch: fetchFalso, log: () => {} })).omitido === 'apagado', 'apagado: no importa');

// 5) Reglas puras
const lista = destinos(db.servicios, db.albumes);
ok(!lista.some((d) => d.clave === 's:curso-x') && lista.some((d) => d.clave === 'a:piel-madura') && !lista.some((d) => d.clave === 'a:instagram'), 'destinos: sin cursos, con albumes propios, sin Otros');
ok(decidir(lista, { destino: 'ninguno', confianza: 0.9 }, { albumes: db.albumes }).album_id === 'instagram', 'sin destino -> Otros para revisar');
ok(pistaLeyenda('Novia hermosa') === 's:maquillaje-novias' && pistaLeyenda('Piel BLINDADA') === 's:maquillaje-alta-gama-blindado', 'pistas por leyenda');

// 6) Token de usuario del sistema de Meta (EAA): graph.facebook.com, sin renovacion
const reiniciar = () => { for (const k of Object.keys(db)) db[k] = structuredClone(dbInicial[k]); llamadas.length = 0; reqGemini = 0; subidos.length = 0; };
const envEAA = { ...env, IG_ACCESS_TOKEN: 'EAA-TOKEN-SISTEMA-PRUEBA' };
reiniciar();
const r6 = await ejecutar({ env: envEAA, fetch: fetchFalso, pausa: 0, log: (m) => console.log('   log: ' + m) });
ok(r6.importadas === 1 && r6.revisar === 1 && r6.omitidas === 1 && r6.errores === 0, 'EAA: mismo resultado que IGAA: 1 importada, 1 para revisar, 1 omitida - ' + JSON.stringify(r6));
ok(llamadas.some((l) => l.startsWith('graph.facebook.com/v21.0/17841402634977109/media') && l.includes('limit=25')), 'EAA: pide /v21.0/{IG_USER_ID}/media?limit=25 en graph.facebook.com');
ok(!llamadas.some((l) => l.startsWith('graph.instagram.com')), 'EAA: no usa graph.instagram.com (ni refresh_access_token): ' + JSON.stringify(llamadas));
const camposPedidos = (llamadas.find((l) => l.includes('/media')) || '').split(' fields=')[1].split(' limit=')[0].split(/,|\{|\}/).filter(Boolean);
ok(camposPedidos.every((c) => ['id', 'caption', 'media_type', 'media_url', 'permalink', 'timestamp', 'children'].includes(c)), 'EAA: solo campos validos de IG Media: ' + camposPedidos.join(','));
ok(db.ig_privado[0] && db.ig_privado[0].token === 'EAA-TOKEN-SISTEMA-PRUEBA' && !db.ig_privado[0].renovado, 'EAA: no se renueva ni se reemplaza el token');
const imp6 = Object.fromEntries(db.ig_importados.map((x) => [x.media_id, x]));
ok(imp6['9002-1'] && imp6['9002-1'].album_id === 'novias' && imp6['9002-3'] && imp6['9004'].estado === 'omitida' && !imp6['8000'], 'EAA: carrusel, flyer y corte por fecha igual que antes');
reqGemini = 0;
const r6b = await ejecutar({ env: envEAA, fetch: fetchFalso, pausa: 0, log: () => {} });
ok(r6b.importadas === 0 && reqGemini === 0, 'EAA: segunda corrida no repite nada');

// 7) EAA con IG_USER_ID distinto; si falla, descubre la cuenta por /me/accounts
reiniciar();
fb.cuentas = { data: [{ id: 'p1' }, { id: 'p2', instagram_business_account: { id: '17841402634977109' } }] };
const r7 = await ejecutar({ env: { ...envEAA, IG_USER_ID: '111' }, fetch: fetchFalso, pausa: 0, log: () => {} });
ok(r7.importadas === 1 && llamadas.some((l) => l.startsWith('graph.facebook.com/v21.0/111/media')) && llamadas.some((l) => l.startsWith('graph.facebook.com/v21.0/me/accounts')), 'EAA: ID que falla -> busca en /me/accounts y reintenta: ' + JSON.stringify(r7));

// 8) EAA: error de Instagram queda registrado y no rompe
reiniciar();
fb.cuentas = { data: [] };
const r8 = await ejecutar({ env: { ...envEAA, IG_USER_ID: '111' }, fetch: fetchFalso, pausa: 0, log: () => {} });
ok(!!r8.error && /Instagram respondio 400/.test(db.ig_estado[0].ultimo_error || ''), 'EAA: error sin cuenta descubierta -> queda en ultimo_error');

// 9) EAA: foto forzada desde el panel (pide la URL de nuevo), con y sin soporte de children
for (const falla of [false, true]) {
  reiniciar();
  fb.childrenFalla = falla;
  db.ig_importados.push({ media_id: '9002-3', publicacion_id: '9002', permalink: 'https://www.instagram.com/p/B/', publicado: iso(20), leyenda: 'Novia', estado: 'forzar', intentos: 0, album_id: 'novias', servicio_id: null });
  const r9 = await ejecutar({ env: envEAA, fetch: fetchFalso, pausa: 0, log: () => {} });
  ok(llamadas.some((l) => l.startsWith('graph.facebook.com/v21.0/9002-3 ')) && db.ig_importados.find((x) => x.media_id === '9002-3').estado === 'importada', 'EAA: forzada pide la foto en graph.facebook.com' + (falla ? ' (children no admitido: reintenta sin children)' : '') + ' e importa: ' + JSON.stringify(r9));
}
fb.childrenFalla = false;

// 10) IGAA sigue igual: usa graph.instagram.com y renueva
reiniciar();
const r10 = await ejecutar({ env, fetch: fetchFalso, pausa: 0, log: () => {} });
ok(r10.importadas === 1 && llamadas.some((l) => l.startsWith('graph.instagram.com/me/media')) && llamadas.some((l) => l.startsWith('graph.instagram.com/refresh_access_token')) && !llamadas.some((l) => l.startsWith('graph.facebook.com')), 'IGAA: sigue usando graph.instagram.com y renovando el token');

// 11) Paginacion y fecha "Importar desde" (IGAA y EAA)
const H = 3600000;
const muchas = (n, horasAtras) => Array.from({ length: n }, (_, i) => ({ id: 'p' + (horasAtras + i), media_type: 'IMAGE', media_url: 'https://ig.test/a.jpg', caption: 'Maquillaje social', permalink: 'https://www.instagram.com/p/p' + i + '/', timestamp: new Date(ahora - (horasAtras + i) * H).toISOString() }));
const IG_ORIGINAL = IG;
for (const [nombre, tokenPrueba] of [['IGAA', 'TOKEN-PRUEBA'], ['EAA', 'EAA-TOKEN-SISTEMA-PRUEBA']]) {
  // 60 publicaciones, una por hora hacia atras: 0..59 h
  IG = { data: muchas(60, 0) };
  pag.tamano = 25;
  // a) desde hace 24 h: se leen paginas hasta pasar el corte
  reiniciar(); pag.pedidos = [];
  db.ig_estado[0].desde = new Date(ahora - 24 * H).toISOString();
  const ra = await ejecutar({ env: { ...env, IG_ACCESS_TOKEN: tokenPrueba, IG_MAX_POR_CORRIDA: '100' }, fetch: fetchFalso, pausa: 0, log: () => {} });
  const idsA = db.ig_importados.map((x) => x.media_id).filter((x) => x.startsWith('p')).map((x) => Number(x.slice(1))).sort((a, b) => a - b);
  ok(idsA.length === 25 && idsA[0] === 0 && idsA[24] === 24, nombre + ' paginacion: fecha de hace 24 h -> se importan las 25 publicaciones de esas 24 h (' + idsA.length + ') ' + JSON.stringify(ra));
  ok(pag.pedidos.length === 2 && pag.pedidos[1] === 25, nombre + ' paginacion: pidio 2 paginas y paro al pasar el corte: ' + JSON.stringify(pag.pedidos));

  // b) fecha mas vieja (hace 50 h): sigue paginando
  reiniciar(); pag.pedidos = [];
  db.ig_estado[0].desde = new Date(ahora - 50 * H).toISOString();
  await ejecutar({ env: { ...env, IG_ACCESS_TOKEN: tokenPrueba, IG_MAX_POR_CORRIDA: '100' }, fetch: fetchFalso, pausa: 0, log: () => {} });
  const idsB = db.ig_importados.filter((x) => x.media_id.startsWith('p'));
  ok(idsB.length === 51 && pag.pedidos.length === 3, nombre + ' paginacion: fecha de hace 50 h -> 51 publicaciones, 3 paginas (' + idsB.length + ', ' + pag.pedidos.length + ')');

  // c) tope de publicaciones
  reiniciar(); pag.pedidos = [];
  db.ig_estado[0].desde = new Date(ahora - 500 * H).toISOString();
  await ejecutar({ env: { ...env, IG_ACCESS_TOKEN: tokenPrueba, IG_MAX_POR_CORRIDA: '100', IG_MAX_PUBLICACIONES: '30' }, fetch: fetchFalso, pausa: 0, log: () => {} });
  ok(db.ig_importados.filter((x) => x.media_id.startsWith('p')).length === 30, nombre + ' paginacion: respeta el tope IG_MAX_PUBLICACIONES');

  // d) lotes: 51 pendientes con maximo 12 por corrida -> varias corridas, sin duplicar, hasta terminar
  reiniciar(); pag.pedidos = [];
  db.ig_estado[0].desde = new Date(ahora - 50 * H).toISOString();
  const porCorrida = [];
  for (let k = 0; k < 6; k++) { reqGemini = 0; await ejecutar({ env: { ...env, IG_ACCESS_TOKEN: tokenPrueba }, fetch: fetchFalso, pausa: 0, log: () => {} }); porCorrida.push(reqGemini); }
  const idsD = db.ig_importados.filter((x) => x.media_id.startsWith('p')).map((x) => x.media_id);
  ok(porCorrida.join(',') === '12,12,12,12,3,0' && idsD.length === 51 && new Set(idsD).size === 51, nombre + ' lotes: 12 por corrida y la siguiente sigue sin repetir: ' + porCorrida.join(','));

  // e) limite de Gemini (429): se corta la corrida y la siguiente continua
  reiniciar();
  db.ig_estado[0].desde = new Date(ahora - 50 * H).toISOString();
  let nGem = 0;
  const fetch429 = async (url, op) => { if (new URL(url).hostname === 'generativelanguage.googleapis.com' && ++nGem === 3) return resp({ error: { message: 'quota' } }, 429); return fetchFalso(url, op); };
  const re = await ejecutar({ env: { ...env, IG_ACCESS_TOKEN: tokenPrueba }, fetch: fetch429, pausa: 0, log: () => {} });
  const hechas1 = db.ig_importados.filter((x) => x.media_id.startsWith('p') && x.estado !== 'error').length;
  let total = hechas1;
  for (let k = 0; k < 6; k++) { await ejecutar({ env: { ...env, IG_ACCESS_TOKEN: tokenPrueba }, fetch: fetchFalso, pausa: 0, log: () => {} }); }
  total = db.ig_importados.filter((x) => x.media_id.startsWith('p') && x.estado !== 'error').length;
  ok(hechas1 === 2 && re.errores === 1 && total === 51, nombre + ' limite de Gemini: corta en la corrida (' + hechas1 + ' hechas) y las siguientes terminan (' + total + ')');

  // f) publicacion fijada vieja al principio no corta la paginacion
  IG = { data: [{ ...muchas(1, 400)[0], id: 'fijada' }, ...muchas(60, 0)] };
  reiniciar(); pag.pedidos = [];
  db.ig_estado[0].desde = new Date(ahora - 50 * H).toISOString();
  await ejecutar({ env: { ...env, IG_ACCESS_TOKEN: tokenPrueba, IG_MAX_POR_CORRIDA: '100' }, fetch: fetchFalso, pausa: 0, log: () => {} });
  ok(db.ig_importados.filter((x) => x.media_id.startsWith('p')).length === 51 && !db.ig_importados.some((x) => x.media_id === 'fijada'), nombre + ' paginacion: una fijada vieja al principio no corta la lectura ni se importa');
}
pag.tamano = 0; IG = IG_ORIGINAL;

// Guardar fotos con logo para mirarlas
for (const c of conLogo) await writeFile(salida + '/logo-' + c.id + (c.logo ? '-con-logo' : '-sin-cambios') + '.jpg', c.imagen);
await writeFile(salida + '/resumen.json', JSON.stringify({ resultado: r1, importados: db.ig_importados, fotos: nuevas, subidos }, null, 2));
console.log('\nSalida en ' + salida);
console.log(fallas ? fallas + ' FALLAS' : 'Todo OK');
process.exitCode = fallas ? 1 : 0;
