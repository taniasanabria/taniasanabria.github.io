// Fotos -> "Instagram automatico": lo que el importador (GitHub Actions, tools/instagram) trajo de @taniasanabria__.
// Tania puede encenderlo/apagarlo, ver la ultima revision, mover una foto a otro album, aprobarla o quitarla.
// Requiere supabase/migracion-instagram-galeria-2026-12-13.sql (si falta, la seccion lo avisa y no molesta).
const B = () => window.panelBase;
const $ = (s, r = document) => r.querySelector(s);
// Mismo mapa que tools/instagram/lib.mjs (album de la galeria que recibe cada servicio).
const ALBUM_DE_SERVICIO = {
  'maquillaje-social': 'social', 'maquillaje-alta-gama': 'social', 'maquillaje-alta-gama-blindado': 'social',
  'maquillaje-novias': 'novias', 'maquillaje-novia-plata': 'novias', 'maquillaje-quinceaneras': 'novias',
  'maquillaje-artistico-fx': 'fx', 'caritas-pintadas': 'fx', 'maquillaje-delineados': 'delineados', 'delineado-artistico': 'delineados',
  cejas: 'cejas-hair', trenzas: 'cejas-hair', tocados: 'cejas-hair', 'glitter-bar': 'neon', 'neon-party': 'neon', 'combo-glitter-neon': 'neon',
};
const ALBUM_DE_CATEGORIA = { maquillaje: 'social', estetica: 'cejas-hair', eventos: 'neon', academia: 'academia' };
const OTROS = 'instagram';
const ESTADOS = { importada: 'Importada', revisar: 'Para revisar', omitida: 'No importada', error: 'Con error (se reintenta)', eliminada: 'Quitada', forzar: 'Se importa en la próxima revisión' };
const fecha = (ts) => ts ? new Intl.DateTimeFormat('es-PY', { timeZone: 'America/Asuncion', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts)) : '—';
// Fecha "Importar desde": se guarda en ig_estado.desde como las 00:00 de ese dia en Paraguay (UTC-3 todo el ano).
const TZ_PY = 'America/Asuncion';
const diaPY = (ts) => ts ? new Intl.DateTimeFormat('en-CA', { timeZone: TZ_PY, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ts)) : '';
const fechaLarga = (ts) => ts ? new Intl.DateTimeFormat('es-PY', { timeZone: TZ_PY, day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts)) : '-';
const faltaTabla = (e) => e && /does not exist|schema cache|PGRST20|42P01/.test((e.message || '') + (e.code || ''));
let filas = [], filtro = 'todas', cfg = null;

function destinos() {
  const { estado } = B();
  const alb = new Map((estado.albumes || []).map((a) => [a.id, a]));
  const albDe = (s) => { const p = (s.extra && s.extra.album_galeria) || ALBUM_DE_SERVICIO[s.id] || ALBUM_DE_CATEGORIA[s.categoria]; return alb.has(p) ? p : alb.has(OTROS) ? OTROS : [...alb.keys()][0]; };
  const lista = (estado.servicios || []).filter((s) => s.activo && s.categoria !== 'academia').map((s) => ({ v: 's:' + s.id, album_id: albDe(s), servicio_id: s.id, txt: s.nombre + ' (y ' + ((alb.get(albDe(s)) || {}).titulo || 'galería') + ')' }));
  for (const a of alb.values()) lista.push({ v: 'a:' + a.id, album_id: a.id, servicio_id: null, txt: 'Solo galería: ' + a.titulo });
  return lista;
}
const claveDe = (x) => (x.servicio_id ? 's:' + x.servicio_id : x.album_id ? 'a:' + x.album_id : '');
const opciones = (actual) => '<option value="">Mover a…</option>' + destinos().map((d) => '<option value="' + B().esc(d.v) + '"' + (d.v === actual ? ' selected' : '') + '>' + B().esc(d.txt) + '</option>').join('');
const nombreAlbum = (x) => { const { estado } = B(); const a = (estado.albumes || []).find((y) => y.id === x.album_id); const s = (estado.servicios || []).find((y) => y.id === x.servicio_id); return [a && a.titulo, s && s.nombre].filter(Boolean).join(' + ') || '—'; };
const miniatura = (x) => x.ruta ? B().sb.storage.from('fotos').getPublicUrl(x.ruta + '-480.webp').data.publicUrl : '';

function estilos() {
  if ($('#ig-estilos')) return;
  const st = document.createElement('style'); st.id = 'ig-estilos';
  st.textContent = '#ig-auto summary{cursor:pointer;font-weight:600}#ig-auto .ig-cab{display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center;margin:.6rem 0}#ig-auto .ig-lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:.8rem;margin-top:.6rem}'
    + '#ig-auto .ig-item{border:1px solid rgba(0,0,0,.12);border-radius:12px;padding:.6rem;display:flex;flex-direction:column;gap:.4rem}#ig-auto .ig-item img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:8px;background:#f3eee9}'
    + '#ig-auto .ig-desde{display:flex;flex-wrap:wrap;align-items:flex-end;gap:.4rem .6rem;margin:.2rem 0 .8rem;padding:.6rem .8rem;border:1px solid rgba(0,0,0,.1);border-radius:12px;background:rgba(201,162,74,.06)}#ig-auto .ig-desde label{margin:0}#ig-auto .ig-desde input[type=date]{width:auto;min-width:170px;margin-top:.3rem}#ig-auto .ig-desde .ig-ayuda{flex-basis:100%;margin:0}'
    + '#ig-auto .ig-sin{aspect-ratio:4/5;display:grid;place-items:center;border-radius:8px;background:#f3eee9;color:#7a6a60;text-align:center;padding:1rem}#ig-auto .ig-acc{display:flex;flex-wrap:wrap;gap:.4rem}#ig-auto .ig-filtros{display:flex;flex-wrap:wrap;gap:.4rem}#ig-auto .ig-filtros [aria-pressed="true"]{font-weight:700;outline:2px solid currentColor}#ig-auto .ig-err{color:#a33}';
  document.head.append(st);
}

function contenedor() {
  let d = $('#ig-auto'); if (d) return d;
  d = document.createElement('details'); d.id = 'ig-auto'; d.className = 'tarjeta';
  d.innerHTML = '<summary>📸 Instagram automático</summary><div id="ig-cuerpo"><p class="suave">Cargando…</p></div>';
  const ref = $('#f-barra-sel'); ref.parentNode.insertBefore(d, ref);
  d.addEventListener('toggle', () => { if (d.open) cargar(); });
  d.addEventListener('click', clic); d.addEventListener('change', cambio);
  return d;
}

async function cargar() {
  const d = contenedor(); estilos();
  if (!d.open) return;
  const { sb, esc } = B();
  const [e, l] = await Promise.all([sb.from('ig_estado').select('*').eq('id', 1).maybeSingle(), sb.from('ig_importados').select('*').order('publicado', { ascending: false, nullsFirst: false }).order('creado', { ascending: false }).limit(120)]);
  const c = $('#ig-cuerpo');
  if (faltaTabla(e.error) || faltaTabla(l.error)) { c.innerHTML = '<p class="vacio">Todavía no está activado: falta un paso de configuración que hace Harold.</p>'; return; }
  if (e.error || l.error) { c.innerHTML = '<p class="vacio">' + esc((e.error || l.error).message) + '</p>'; return; }
  cfg = e.data; filas = l.data || [];
  pintar();
}

function pintar() {
  const { esc } = B();
  const cuenta = (k) => filas.filter((x) => x.estado === k).length;
  const vis = filas.filter((x) => filtro === 'todas' ? x.estado !== 'eliminada' : x.estado === filtro);
  $('#ig-cuerpo').innerHTML = '<p class="suave">Cada 30 minutos se revisan las publicaciones nuevas de Instagram. Las fotos (no los videos) se reconocen solas, se les pone el logo si no lo tienen y se suben al álbum que corresponde. Si hay dudas quedan “Para revisar”.</p>'
    + '<div class="ig-cab"><label class="check"><input type="checkbox" id="ig-activo"' + (cfg && cfg.activo ? ' checked' : '') + '> Importar automáticamente</label>'
    + '<span class="suave">Última revisión: ' + esc(fecha(cfg && cfg.ultima_ejecucion)) + (cfg && cfg.ultimo_resultado ? ' · ' + esc(cfg.ultimo_resultado) : '') + '</span>'
    + (cfg && cfg.ultimo_error ? '<span class="ig-err">⚠ ' + esc(cfg.ultimo_error) + '</span>' : '')
    + (cfg && cfg.token_expira && new Date(cfg.token_expira) - Date.now() < 10 * 864e5 ? '<span class="ig-err">⚠ La conexión con Instagram vence el ' + esc(fecha(cfg.token_expira)) + '. Avisale a Harold.</span>' : '') + '</div>'
    + bloqueDesde()
    + '<div class="ig-filtros">' + [['todas', 'Todas'], ['revisar', 'Para revisar (' + cuenta('revisar') + ')'], ['importada', 'Importadas'], ['omitida', 'No importadas (' + cuenta('omitida') + ')'], ['eliminada', 'Quitadas']].map(([k, t]) => '<button type="button" class="btn btn-chico btn-borde" data-ig-filtro="' + k + '" aria-pressed="' + (filtro === k) + '">' + esc(t) + '</button>').join('') + '</div>'
    + (vis.length ? '<div class="ig-lista">' + vis.map(tarjeta).join('') + '</div>' : '<p class="vacio">' + (filas.length ? 'No hay fotos en esta lista.' : 'Todavía no se importó ninguna foto. Aparecen acá después de publicar en Instagram.') + '</p>');
}

function bloqueDesde() {
  const { esc } = B();
  if (!cfg) return '';
  return '<div class="ig-desde"><label for="ig-desde">Importar desde<input type="date" id="ig-desde" value="' + esc(diaPY(cfg.desde)) + '" max="' + esc(diaPY(Date.now())) + '"></label>'
    + '<button type="button" class="btn btn-chico" data-ig-desde-guardar>Guardar</button>'
    + '<p class="suave ig-ayuda">' + esc(textoAyuda()) + '</p>'
    + '<p class="suave ig-ayuda">Los cambios se aplican en la próxima revisión, dentro de 30 minutos. Si elegís una fecha anterior, las fotos viejas se van trayendo de a poco en las revisiones siguientes.</p></div>';
}
const textoAyuda = () => 'Se importan las fotos publicadas desde esta fecha (desde las 00:00, hora de Paraguay). Las que ya se importaron no se duplican. Ahora: desde el ' + fechaLarga(cfg && cfg.desde) + '.';

async function guardarDesde() {
  const { sb, toast } = B();
  const inp = $('#ig-desde'); const v = inp && inp.value;
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) { toast('Elegí una fecha', true); return; }
  const t = new Date(v + 'T00:00:00-03:00').getTime();
  if (!Number.isFinite(t)) { toast('La fecha no es válida', true); return; }
  if (t > Date.now()) { toast('La fecha no puede ser futura', true); return; }
  // Si elige el mismo dia que ya esta guardado, no se cambia nada (el corte actual puede ser a otra hora, ej. 13:54).
  if (cfg && cfg.desde && diaPY(cfg.desde) === v) { toast('Ya se importan las fotos desde el ' + fechaLarga(cfg.desde)); return; }
  const iso = new Date(t).toISOString();
  const btn = $('[data-ig-desde-guardar]'); if (btn) btn.disabled = true;
  const { data, error } = await sb.from('ig_estado').update({ desde: iso, actualizado: new Date().toISOString() }).eq('id', 1).select('desde').maybeSingle();
  if (btn) btn.disabled = false;
  if (error) { toast(faltaTabla(error) || /column/i.test(error.message || '') ? 'No se pudo guardar la fecha: falta un paso de configuración que hace Harold.' : 'No se pudo guardar la fecha: ' + error.message, true); return; }
  if (!data) { toast('No se pudo guardar la fecha: no hay permiso o falta la configuración.', true); return; }
  cfg.desde = data.desde || iso;
  const ayuda = $('.ig-desde .ig-ayuda'); if (ayuda) ayuda.textContent = textoAyuda();
  toast('Fecha guardada ✓ Se aplica en la próxima revisión (hasta 30 min)');
}

function tarjeta(x) {
  const { esc } = B();
  const enGaleria = x.foto_galeria_id && ['importada', 'revisar'].includes(x.estado);
  const img = enGaleria && x.ruta ? '<img src="' + esc(miniatura(x)) + '" alt="" loading="lazy">' : '<div class="ig-sin">' + (x.estado === 'omitida' ? 'No parecía un trabajo (flyer, texto o anuncio)' : x.estado === 'eliminada' ? 'Quitada de la galería' : x.estado === 'forzar' ? 'Se importa en la próxima revisión' : x.estado === 'error' ? 'Con error, se reintenta sola' : 'La foto se borró desde Fotos') + '</div>';
  let acc = '';
  if (enGaleria) {
    acc += '<select data-ig-mover="' + x.id + '" aria-label="Mover a otro álbum">' + opciones('') + '</select>';
    if (x.estado === 'revisar') acc += '<button type="button" class="btn btn-chico btn-aprobar" data-ig-ok="' + x.id + '">✓ Está bien</button>';
    acc += '<button type="button" class="btn btn-chico btn-borde btn-borrar" data-ig-quitar="' + x.id + '">🗑 Quitar</button>';
  } else if (['omitida', 'eliminada'].includes(x.estado)) {
    acc += '<select data-ig-importar="' + x.id + '" aria-label="Importar igual en"><option value="">Importar igual en…</option>' + destinos().map((d) => '<option value="' + esc(d.v) + '">' + esc(d.txt) + '</option>').join('') + '</select>';
  }
  const sug = x.estado === 'revisar' && x.sugerido_servicio_id ? (B().estado.servicios.find((s) => s.id === x.sugerido_servicio_id) || {}).nombre : '';
  return '<div class="ig-item">' + img
    + '<div><span class="etiqueta">' + esc(ESTADOS[x.estado] || x.estado) + '</span>' + (x.logo_aplicado ? ' <span class="etiqueta">Logo agregado</span>' : '') + '</div>'
    + (enGaleria ? '<div><strong>' + esc(nombreAlbum(x)) + '</strong>' + (x.confianza != null ? ' <span class="suave">· ' + Math.round(x.confianza * 100) + '% seguro</span>' : '') + '</div>' : '')
    + (sug ? '<div class="suave">Parece: ' + esc(sug) + '</div>' : '')
    + (x.motivo ? '<div class="suave">' + esc(x.motivo) + '</div>' : '')
    + '<div class="suave">' + esc(fecha(x.publicado)) + (x.permalink ? ' · <a href="' + esc(x.permalink) + '" target="_blank" rel="noopener">Ver en Instagram</a>' : '') + '</div>'
    + (acc ? '<div class="ig-acc">' + acc + '</div>' : '') + '</div>';
}

async function clic(ev) {
  if (ev.target.closest('[data-ig-desde-guardar]')) return guardarDesde();
  const f = ev.target.closest('[data-ig-filtro]'); if (f) { filtro = f.dataset.igFiltro; pintar(); return; }
  const ok = ev.target.closest('[data-ig-ok]'); if (ok) return aprobar(ok.dataset.igOk);
  const q = ev.target.closest('[data-ig-quitar]'); if (q) return quitar(q.dataset.igQuitar);
}
async function cambio(ev) {
  const { sb, toast } = B();
  if (ev.target.id === 'ig-activo') {
    const v = ev.target.checked; const { error } = await sb.from('ig_estado').update({ activo: v, actualizado: new Date().toISOString() }).eq('id', 1);
    if (error) { ev.target.checked = !v; toast(error.message, true); return; }
    cfg.activo = v; toast(v ? 'Instagram automático encendido ✓' : 'Instagram automático apagado'); return;
  }
  const m = ev.target.dataset.igMover; if (m && ev.target.value) return mover(m, ev.target.value);
  const i = ev.target.dataset.igImportar; if (i && ev.target.value) return importarIgual(i, ev.target.value);
}

async function aprobar(id) {
  const { sb, toast } = B();
  const { error } = await sb.from('ig_importados').update({ estado: 'importada', actualizado: new Date().toISOString() }).eq('id', id);
  if (error) { toast(error.message, true); return; }
  filas.find((x) => x.id === id).estado = 'importada'; pintar(); toast('Listo ✓');
}

async function mover(id, valor) {
  const { sb, toast } = B();
  const x = filas.find((y) => y.id === id); const d = destinos().find((y) => y.v === valor); if (!x || !d) return;
  try {
    const g = await sb.from('fotos').select('*').eq('id', x.foto_galeria_id).single(); if (g.error) throw g.error;
    let r = await sb.from('fotos').update({ album_id: d.album_id, servicio_id: null, orden: 9999 }).eq('id', x.foto_galeria_id); if (r.error) throw r.error;
    let copia = x.foto_servicio_id;
    if (d.servicio_id) {
      const nombre = (B().estado.servicios.find((s) => s.id === d.servicio_id) || {}).nombre || '';
      if (copia) { r = await sb.from('fotos').update({ servicio_id: d.servicio_id, album_id: null, orden: 9999, alt: nombre + ': trabajo de Tania Sanabria' }).eq('id', copia); if (r.error) throw r.error; }
      else {
        const { id: _i, creado: _c, album_id: _a, servicio_id: _s, ...resto } = g.data;
        const n = await sb.from('fotos').insert({ ...resto, album_id: null, servicio_id: d.servicio_id, orden: 9999, alt: nombre + ': trabajo de Tania Sanabria' }).select('id').single(); if (n.error) throw n.error; copia = n.data.id;
      }
    } else if (copia) { r = await sb.from('fotos').delete().eq('id', copia); if (r.error) throw r.error; copia = null; }
    const cambios = { album_id: d.album_id, servicio_id: d.servicio_id, foto_servicio_id: copia, estado: 'importada', confianza: 1, actualizado: new Date().toISOString() };
    r = await sb.from('ig_importados').update(cambios).eq('id', id); if (r.error) throw r.error;
    Object.assign(x, cambios); pintar(); toast('Foto movida ✓');
  } catch (e) { toast(e.message || String(e), true); cargar(); }
}

async function quitar(id) {
  const { sb, toast } = B();
  const x = filas.find((y) => y.id === id); if (!x) return;
  if (!confirm('¿Quitar esta foto de la galería? (En Instagram sigue igual y no se vuelve a importar.)')) return;
  try {
    const g = x.foto_galeria_id ? await sb.from('fotos').select('ruta,anchos,formato').eq('id', x.foto_galeria_id).maybeSingle() : { data: null };
    const ids = [x.foto_galeria_id, x.foto_servicio_id].filter(Boolean);
    if (ids.length) { const r = await sb.from('fotos').delete().in('id', ids); if (r.error) throw r.error; }
    if (g.data) {
      const { data: usos } = await sb.from('fotos').select('id').eq('ruta', g.data.ruta);
      if (usos && !usos.length) await sb.storage.from('fotos').remove(g.data.anchos.map((w) => g.data.ruta + '-' + w + '.' + (g.data.formato || 'webp')));
    }
    const cambios = { estado: 'eliminada', foto_galeria_id: null, foto_servicio_id: null, actualizado: new Date().toISOString() };
    const r = await sb.from('ig_importados').update(cambios).eq('id', id); if (r.error) throw r.error;
    Object.assign(x, cambios); pintar(); toast('Foto quitada de la galería');
  } catch (e) { toast(e.message || String(e), true); cargar(); }
}

async function importarIgual(id, valor) {
  const { sb, toast } = B();
  const x = filas.find((y) => y.id === id); const d = destinos().find((y) => y.v === valor); if (!x || !d) return;
  const cambios = { estado: 'forzar', album_id: d.album_id, servicio_id: d.servicio_id, intentos: 0, error: null, actualizado: new Date().toISOString() };
  const { error } = await sb.from('ig_importados').update(cambios).eq('id', id);
  if (error) { toast(error.message, true); return; }
  Object.assign(x, cambios); pintar(); toast('Se importa en la próxima revisión (hasta 30 min) ✓');
}

window.panelIG = { cargar: () => { if (B() && $('#f-barra-sel')) { contenedor(); estilos(); cargar(); } } };
