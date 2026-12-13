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
const IG = { data: [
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
const filtrar = (tabla, q) => db[tabla].filter((f) => [...q.entries()].every(([k, v]) => {
  if (['select', 'order', 'limit', 'on_conflict'].includes(k)) return true;
  if (v.startsWith('eq.')) return String(f[k]) === decodeURIComponent(v.slice(3));
  if (v.startsWith('in.(')) return v.slice(4, -1).split(',').map((x) => x.replace(/"/g, '')).includes(String(f[k]));
  return true;
}));
const resp = (cuerpo, status = 200) => new Response(cuerpo === null ? null : JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });
async function fetchFalso(url, op = {}) {
  const u = new URL(url); const m = op.method || 'GET';
  if (u.hostname === 'graph.instagram.com') {
    if (u.searchParams.get('access_token') !== 'TOKEN-PRUEBA' && u.searchParams.get('access_token') !== 'TOKEN-RENOVADO') return resp({ error: { message: 'token invalido' } }, 400);
    if (u.pathname === '/refresh_access_token') return resp({ access_token: 'TOKEN-RENOVADO', token_type: 'bearer', expires_in: 5184000 });
    if (u.pathname === '/me/media') return resp(IG);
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

// Guardar fotos con logo para mirarlas
for (const c of conLogo) await writeFile(salida + '/logo-' + c.id + (c.logo ? '-con-logo' : '-sin-cambios') + '.jpg', c.imagen);
await writeFile(salida + '/resumen.json', JSON.stringify({ resultado: r1, importados: db.ig_importados, fotos: nuevas, subidos }, null, 2));
console.log('\nSalida en ' + salida);
console.log(fallas ? fallas + ' FALLAS' : 'Todo OK');
process.exitCode = fallas ? 1 : 0;
