/*
 * datos.js: punto único de acceso a los datos del sitio (servicios, precios, fotos, galerías, reservas).
 *
 * 1) Al cargar, el sitio usa los datos embebidos en index.html (los genera tools/build.mjs desde
 *    data/catalogo.json): la página se ve completa al instante y funciona aunque Supabase falle.
 * 2) Después consulta Supabase (tablas públicas + funciones RPC). Si responde, se usan esos datos
 *    (lo que Tania cambia desde /admin/). Si no responde, se sigue con los datos embebidos.
 * Se usa la API REST de Supabase con fetch (sin librerías) para que el sitio siga liviano.
 */
import * as CONFIG from './config.js';
const { FUENTE_DATOS, SUPABASE } = CONFIG;
const CAPTCHA = CONFIG.CAPTCHA || null;   // null en sitios viejos: todo sigue igual
const CON_CAPTCHA = /^rpc\/(crear_reserva|crear_inscripcion|anotar_lista_espera)$/;

/** Gancho de captcha: con CAPTCHA configurado, las altas pasan por la edge function verificar-captcha. */
async function tokenCaptcha() {
  if (!window.turnstile) await new Promise((ok, mal) => { const sc = document.createElement('script'); sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; sc.onload = ok; sc.onerror = mal; document.head.appendChild(sc); });
  return new Promise((ok, mal) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;bottom:12px;right:12px;z-index:99'; document.body.appendChild(d);
    window.turnstile.render(d, { sitekey: CAPTCHA.turnstileSiteKey, callback: (t) => { ok(t); setTimeout(() => d.remove(), 500); }, 'error-callback': () => { d.remove(); mal(new Error('CAPTCHA_INVALIDO')); } }); });
}

const ESPERA_MS = 6000;

function leerEmbebido(id) {
  const nodo = document.getElementById(id);
  return nodo ? JSON.parse(nodo.textContent) : null;
}

export function cargarCatalogo() {
  return leerEmbebido('datos-catalogo');
}

export function cargarManifiestoFotos() {
  return leerEmbebido('datos-fotos') || {};
}

export const supabaseActivo = () => FUENTE_DATOS === 'supabase' && !!SUPABASE.url && !!SUPABASE.anonKey;

/** Error con código legible (ej. HORARIO_NO_DISPONIBLE) para mostrar mensajes claros. */
export class ErrorDatos extends Error {
  constructor(codigo, detalle) { super(codigo); this.codigo = codigo; this.detalle = detalle; }
}

async function pedir(ruta, { metodo = 'GET', cuerpo } = {}) {
  if (CAPTCHA && CAPTCHA.turnstileSiteKey && CAPTCHA.verificador && CON_CAPTCHA.test(ruta)) {
    let token; try { token = await tokenCaptcha(); } catch { throw new ErrorDatos('CAPTCHA_INVALIDO'); }
    const r = await fetch(CAPTCHA.verificador, { method: 'POST', headers: { apikey: SUPABASE.anonKey, Authorization: `Bearer ${SUPABASE.anonKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fn: ruta.slice(4), args: cuerpo || {}, token }) }).catch(() => null);
    if (!r) throw new ErrorDatos('SIN_CONEXION');
    const datos = await r.json().catch(() => null);
    if (!r.ok) throw new ErrorDatos((datos && (datos.error || datos.message)) || `HTTP_${r.status}`, datos);
    return datos;
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ESPERA_MS);
  try {
    const r = await fetch(`${SUPABASE.url}/rest/v1/${ruta}`, {
      method: metodo,
      signal: ctrl.signal,
      headers: {
        apikey: SUPABASE.anonKey,
        Authorization: `Bearer ${SUPABASE.anonKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    const texto = await r.text();
    const datos = texto ? JSON.parse(texto) : null;
    if (!r.ok) throw new ErrorDatos((datos && datos.message) || `HTTP_${r.status}`, datos);
    return datos;
  } catch (e) {
    if (e instanceof ErrorDatos) throw e;
    throw new ErrorDatos('SIN_CONEXION', String(e));
  } finally {
    clearTimeout(t);
  }
}

export const rpc = (nombre, args) => pedir(`rpc/${nombre}`, { metodo: 'POST', cuerpo: args });
export const leerTabla = (tabla, consulta) => pedir(`${tabla}?${consulta}`);

const formatoGs = (n) => 'Gs. ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const urlFotoStorage = (ruta) => `${SUPABASE.url}/storage/v1/object/public/fotos/${ruta}`;
// PDF del servicio (servicios.extra.pdf = {ruta, nombre, tam}): bucket público "servicios-pdf". ?download= fuerza la descarga real.
const nombreArchivoPdf = (t) => String(t || 'servicio').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'servicio';
function pdfDe(nombre, p) {
  if (!p || !/^pdf-[0-9a-f-]{36}\.pdf$/.test(p.ruta || '')) return undefined;
  const ruta = `${SUPABASE.url}/storage/v1/object/public/servicios-pdf/${p.ruta}`;
  return { url: `${ruta}?download=${encodeURIComponent(nombreArchivoPdf(nombre) + '.pdf')}`, ver: ruta, tam: p.tam || 0 };
}

/**
 * Combina los datos de Supabase con el catálogo embebido (que aporta categorías, textos del negocio, bio…).
 * Devuelve { catalogo, manifiesto } en el mismo formato que usa render.js.
 */
// PostgREST devuelve como máximo 1000 filas por pedido: se piden en páginas.
async function pedirTodasLasFotos() {
  const todas = [];
  for (let desde = 0; desde < 20000; desde += 1000) {
    const pag = await pedir(`fotos?select=id,servicio_id,album_id,origen,ruta,anchos,formato,ancho,alto,alt,orden&order=orden.asc,creado.asc,id.asc&limit=1000&offset=${desde}`);
    if (!Array.isArray(pag)) return pag;
    todas.push(...pag);
    if (pag.length < 1000) break;
  }
  return todas;
}

export async function cargarDesdeSupabase(base, manifiestoBase) {
  const [servicios, fotos, albumes, ajustes] = await Promise.all([
    pedir('servicios?select=*&order=orden.asc,nombre.asc'),
    pedirTodasLasFotos(),
    pedir('albumes?select=*&order=orden.asc'),
    pedir('ajustes?select=whatsapp,politica_sena,politica_horario,zona_horaria'),
  ]);
  if (!Array.isArray(servicios) || !servicios.length) throw new ErrorDatos('SIN_DATOS');

  const manifiesto = { ...manifiestoBase };
  const claveFoto = (f) => {
    if (f.origen === 'sitio') return manifiestoBase[f.ruta] ? f.ruta : null;
    const clave = 'sb:' + f.id;
    manifiesto[clave] = { anchos: f.anchos, w: f.ancho, h: f.alto, url: urlFotoStorage(f.ruta), ext: f.formato || 'webp', alt: f.alt };
    return clave;
  };
  // Flyer de un curso (servicios.extra.flyer): imágenes optimizadas en el bucket público "fotos".
  const claveFlyer = (id, f) => {
    if (!f || !/^flyer-[0-9a-f-]{36}$/.test(f.ruta || '') || !Array.isArray(f.anchos) || !f.anchos.length) return undefined;
    const clave = 'flyer:' + id;
    manifiesto[clave] = { anchos: f.anchos, w: f.ancho || 1000, h: f.alto || 1250, url: urlFotoStorage(f.ruta), ext: f.formato === 'jpg' ? 'jpg' : 'webp', alt: '' };
    return clave;
  };
  const fotosDe = (campo, id) => fotos.filter((f) => f[campo] === id).map(claveFoto).filter(Boolean);

  const lista = servicios.map((r) => {
    const extra = r.extra || {};
    return {
      ...extra,
      id: r.id,
      categoria: r.categoria,
      nombre: r.nombre,
      resumen: r.descripcion,
      precio: r.precio_texto,
      ...(r.precio_reserva_texto ? { precioReserva: r.precio_reserva_texto } : {}),
      sena: r.sena_gs ? formatoGs(r.sena_gs) : (extra.variantes ? undefined : ''),
      duracion: r.duracion_texto || undefined,
      duracionMin: r.duracion_min,
      usaTurno: r.usa_turno,
      fotos: fotosDe('servicio_id', r.id),
      pdf: pdfDe(r.nombre, extra.pdf),
      ...(r.categoria === 'academia' ? { matricula: (extra.tipo === 'perfeccionamiento' ? (r.sena_gs || r.precio_gs) : r.sena_gs) || 0, flyer: claveFlyer(r.id, extra.flyer) } : {}),
    };
  });
  const galerias = albumes.map((a) => ({ id: a.id, titulo: a.titulo, fotos: fotosDe('album_id', a.id) }));
  const aj = (ajustes && ajustes[0]) || {};
  const negocio = {
    ...base.negocio,
    ...(aj.whatsapp ? { whatsapp: aj.whatsapp } : {}),
    ...(aj.politica_sena ? { politicaSena: aj.politica_sena } : {}),
    ...(aj.politica_horario ? { politicaHorario: aj.politica_horario } : {}),
    zonaHoraria: aj.zona_horaria || 'Etc/GMT+3',
  };
  return { catalogo: { ...base, negocio, servicios: lista, galerias }, manifiesto };
}
