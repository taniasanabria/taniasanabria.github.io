// Fotos -> "Instagram automatico": lo que el importador (GitHub Actions, tools/instagram) trajo de @taniasanabria__.
// Tania puede encenderlo/apagarlo, ver la ultima revision, mover una foto a otro album, aprobarla o quitarla.
// Requiere supabase/migracion-instagram-galeria-2026-12-13.sql (si falta, la seccion lo avisa y no molesta).
// Tres cosas: (1) importacion AUTOMATICA una vez a fin de mes (solo lo nuevo, interruptor), (2) boton "Analizar Instagram ahora" (la misma revision
// de lo nuevo, en ese momento, sin fechas; Edge Function ig-importar con modo=ahora) y (3) "Importar fotos anteriores": rango Desde/Hasta + boton
// "Importar ahora" (Edge Function ig-importar -> GitHub Actions) con el avance en vivo desde ig_estado.manual_* (supabase/migracion-instagram-importar-manual-2026-12-13.sql).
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
const faltaTabla = (e) => e && /does not exist|schema cache|PGRST20|42P01/.test((e.message || '') + (e.code || ''));
// "YYYY-MM-DD" -> "1 de noviembre de 2026"
const diaLargo = (d) => d ? new Intl.DateTimeFormat('es-PY', { timeZone: TZ_PY, day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d + 'T12:00:00-03:00')) : '';
const CORTE_MIN = 10 * 60000; // una importacion sin señales de vida por 10 minutos se considera interrumpida
const enMarcha = (c) => !!c && ['pendiente', 'en_curso'].includes(c.manual_estado) && Date.now() - new Date(c.manual_actualizado || 0).getTime() < CORTE_MIN;
const interrumpida = (c) => !!c && ['pendiente', 'en_curso'].includes(c.manual_estado) && !enMarcha(c);
let filas = [], filtro = 'todas', cfg = null, rango = { desde: '', hasta: '' }, temporizador = null, iniciando = false;
// Qué pidió el último botón de esta sesión: 'ahora' (Analizar Instagram ahora) o 'rango' (Importar fotos anteriores). Solo cambia los textos del avance.
let pedido = null;
try { pedido = sessionStorage.getItem('ig-pedido'); } catch { /* sin almacenamiento */ }
function marcarPedido(v) { pedido = v; try { sessionStorage.setItem('ig-pedido', v); } catch { /* sin almacenamiento */ } }
const esAhora = () => pedido === 'ahora';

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
    + '#ig-auto .ig-tit{margin:.9rem 0 .2rem;font-size:1rem}#ig-auto .ig-manual{margin:.9rem 0;padding:.8rem 1rem;border:1px solid rgba(0,0,0,.1);border-radius:12px;background:rgba(201,162,74,.06)}#ig-auto .ig-manual h4{margin:0 0 .3rem;font-size:1rem}#ig-auto .ig-rango{display:flex;flex-wrap:wrap;align-items:flex-end;gap:.4rem .8rem;margin:.4rem 0}#ig-auto .ig-rango label{margin:0}#ig-auto .ig-rango input[type=date]{width:auto;min-width:160px;margin-top:.3rem}#ig-auto .ig-estado-manual{margin-top:.6rem}#ig-auto .ig-estado-manual progress{width:100%;height:12px;accent-color:#a8832e}#ig-auto .ig-ok{color:#2f6b3a}'
    + '#ig-auto .ig-ahora{margin:.6rem 0 .9rem;padding:.9rem 1rem;border:1px solid rgba(168,131,46,.45);border-radius:12px;background:linear-gradient(135deg,rgba(201,162,74,.16),rgba(201,162,74,.04))}#ig-auto .ig-ahora p{margin:.35rem 0 .7rem}#ig-auto .ig-btn-ahora{font-size:1.05rem;font-weight:700;padding:.8rem 1.4rem;min-height:48px;width:100%;max-width:420px;background:linear-gradient(135deg,#c9a24a,#a8832e);color:#fff;border:0;box-shadow:0 4px 14px rgba(168,131,46,.35)}#ig-auto .ig-btn-ahora:disabled{opacity:.6;cursor:progress}#ig-auto .ig-estado-ahora{margin-top:.6rem}#ig-auto .ig-estado-ahora progress{width:100%;height:12px;accent-color:#a8832e}'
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
  if (faltaTabla(e.error) || faltaTabla(l.error)) { c.innerHTML = '<p class="vacio">Todavía no está activado: Probá de nuevo más tarde.</p>'; return; }
  if (e.error || l.error) { c.innerHTML = '<p class="vacio">' + esc((e.error || l.error).message) + '</p>'; return; }
  cfg = e.data; filas = l.data || [];
  if (cfg && cfg.manual_desde && !rango.desde) rango = { desde: diaPY(cfg.manual_desde), hasta: diaPY(cfg.manual_hasta || cfg.manual_desde) };
  pintar(); vigilar();
}

function pintar() {
  const { esc } = B();
  const cuenta = (k) => filas.filter((x) => x.estado === k).length;
  const vis = filas.filter((x) => filtro === 'todas' ? x.estado !== 'eliminada' : x.estado === filtro);
  $('#ig-cuerpo').innerHTML = '<h4 class="ig-tit">Importación automática</h4><p class="suave">Una vez a fin de mes (el último día del mes, a la noche) se revisan las publicaciones nuevas de Instagram (solo lo que se publique de ahora en adelante). Las fotos (no los videos) se reconocen solas, se les pone el logo si no lo tienen y se suben al álbum que corresponde. Si hay dudas quedan “Para revisar”.</p>'
    + '<div class="ig-cab"><label class="check"><input type="checkbox" id="ig-activo"' + (cfg && cfg.activo ? ' checked' : '') + '> Importar automáticamente</label>'
    + '<span class="suave">Última revisión: ' + esc(fecha(cfg && cfg.ultima_ejecucion)) + (cfg && cfg.ultimo_resultado ? ' · ' + esc(cfg.ultimo_resultado) : '') + '</span>'
    + (cfg && cfg.ultimo_error ? '<span class="ig-err">⚠ ' + esc(cfg.ultimo_error) + '</span>' : '')
    + '</div>'
    + bloqueAhora()
    + '<div class="ig-cab">'
    + (cfg && cfg.token_expira && new Date(cfg.token_expira) - Date.now() < 10 * 864e5 ? '<span class="ig-err">⚠ La conexión con Instagram vence el ' + esc(fecha(cfg.token_expira)) + '. Avisale a Harold.</span>' : '') + '</div>'
    + bloqueManual()
    + '<div class="ig-filtros">' + [['todas', 'Todas'], ['revisar', 'Para revisar (' + cuenta('revisar') + ')'], ['importada', 'Importadas'], ['omitida', 'No importadas (' + cuenta('omitida') + ')'], ['eliminada', 'Quitadas']].map(([k, t]) => '<button type="button" class="btn btn-chico btn-borde" data-ig-filtro="' + k + '" aria-pressed="' + (filtro === k) + '">' + esc(t) + '</button>').join('') + '</div>'
    + (vis.length ? '<div class="ig-lista">' + vis.map(tarjeta).join('') + '</div>' : '<p class="vacio">' + (filas.length ? 'No hay fotos en esta lista.' : 'Todavía no se importó ninguna foto. Aparecen acá después de publicar en Instagram.') + '</p>');
}

function bloqueAhora() {
  if (!cfg || !('manual_estado' in cfg)) return '';
  const ocupado = enMarcha(cfg) || iniciando;
  return '<div class="ig-ahora"><button type="button" class="btn ig-btn-ahora" data-ig-analizar-ahora' + (ocupado ? ' disabled' : '') + '>🔎 Analizar Instagram ahora</button>'
    + '<p class="suave">Revisa en este momento las publicaciones nuevas de Instagram y las importa a la galería, sin esperar al fin de mes y sin tener que elegir fechas. Las que ya están no se repiten.</p>'
    + '<div class="ig-estado-ahora" id="ig-estado-ahora" role="status" aria-live="polite">' + (esAhora() ? estadoAhora() : '') + '</div></div>';
}

// Avance del botón "Analizar Instagram ahora" (usa ig_estado.manual_*, igual que la importación por rango).
function estadoAhora() {
  const { esc } = B();
  if (iniciando) return '<span class="suave">⏳ Iniciando el análisis de Instagram…</span>';
  const c = cfg; if (!c || !c.manual_estado || c.manual_estado === 'inactivo') return '';
  const n = (v) => Number(v) || 0;
  if (interrumpida(c)) return '<span class="ig-err">⚠ El análisis de Instagram se interrumpió. Podés volver a tocar «Analizar Instagram ahora»: sigue con lo que faltó y no repite nada.</span>';
  if (c.manual_estado === 'pendiente') return '<span class="suave">⏳ Iniciando el análisis de Instagram…</span>';
  if (c.manual_estado === 'en_curso') {
    const t = c.manual_total;
    return '<div><strong>Analizando Instagram…</strong> ' + (t == null ? 'Leyendo Instagram…' : n(c.manual_hechas) + ' de ' + t + (t === 1 ? ' foto nueva' : ' fotos nuevas')) + '</div>'
      + (t ? '<progress max="' + t + '" value="' + Math.min(n(c.manual_hechas), t) + '"></progress>' : '<progress></progress>')
      + (c.manual_mensaje ? '<div class="suave">' + esc(c.manual_mensaje) + '</div>' : '')
      + '<div class="suave">Podés seguir usando el panel: el análisis sigue solo.</div>';
  }
  if (c.manual_estado === 'listo') {
    const imp = n(c.manual_importadas) + n(c.manual_revisar);
    if (!imp && !n(c.manual_hechas)) return '<span class="ig-ok">✓ Listo: no había publicaciones nuevas en Instagram.</span>';
    const extra = [n(c.manual_revisar) ? n(c.manual_revisar) + ' para revisar' : '', n(c.manual_omitidas) ? n(c.manual_omitidas) + ' no importadas (flyers u otros)' : '', n(c.manual_errores) ? n(c.manual_errores) + ' con error' : ''].filter(Boolean);
    return '<div class="ig-ok"><strong>✓ Listo: ' + imp + (imp === 1 ? ' foto nueva importada' : ' fotos nuevas importadas') + '.</strong></div>'
      + (extra.length ? '<div class="suave">' + esc(extra.join(' · ')) + '</div>' : '') + (c.manual_mensaje ? '<div class="suave">' + esc(c.manual_mensaje) + '</div>' : '');
  }
  if (c.manual_estado === 'error') return '<span class="ig-err">⚠ No se pudo completar el análisis de Instagram. ' + esc(c.manual_mensaje || 'Volvé a intentarlo.') + '</span>';
  return '';
}

function bloqueManual() {
  const { esc } = B();
  if (!cfg) return '';
  if (!('manual_estado' in cfg)) return '<div class="ig-manual"><h4>Importar fotos anteriores</h4><p class="suave">Todavía no está activado: Probá de nuevo más tarde.</p></div>';
  const hoy = diaPY(Date.now());
  const ocupado = enMarcha(cfg) || iniciando;
  return '<div class="ig-manual"><h4>Importar fotos anteriores</h4>'
    + '<p class="suave">Elegí un período y se importan las fotos que publicaste en Instagram entre esas dos fechas (desde las 00:00 del primer día hasta las 23:59 del último, hora de Paraguay). Las que ya están importadas no se repiten; los videos y los flyers se saltean. Empieza enseguida y sigue solo: no hace falta volver a tocar el botón.</p>'
    + '<div class="ig-rango"><label for="ig-desde">Desde<input type="date" id="ig-desde" value="' + esc(rango.desde) + '" max="' + esc(hoy) + '"></label>'
    + '<label for="ig-hasta">Hasta<input type="date" id="ig-hasta" value="' + esc(rango.hasta) + '" max="' + esc(hoy) + '"></label>'
    + '<button type="button" class="btn" data-ig-importar-ahora' + (ocupado ? ' disabled' : '') + '>Importar ahora</button></div>'
    + '<div class="ig-estado-manual" id="ig-estado-manual" role="status" aria-live="polite">' + estadoManual() + '</div></div>';
}

function estadoManual() {
  const { esc } = B();
  if (iniciando) return '<span class="suave">⏳ Iniciando la importación…</span>';
  const c = cfg; if (!c || !c.manual_estado || c.manual_estado === 'inactivo') return '';
  const per = c.manual_desde ? 'del ' + diaLargo(diaPY(c.manual_desde)) + ' al ' + diaLargo(diaPY(c.manual_hasta || c.manual_desde)) : '';
  const n = (v) => Number(v) || 0;
  if (interrumpida(c)) return '<span class="ig-err">⚠ La importación ' + esc(per) + ' se interrumpió. Podés volver a intentarlo: sigue con lo que faltó y no repite nada.</span>';
  if (c.manual_estado === 'pendiente') return '<span class="suave">⏳ Iniciando la importación ' + esc(per) + '…</span>';
  if (c.manual_estado === 'en_curso') {
    const t = c.manual_total;
    return '<div><strong>Importando ' + esc(per) + '…</strong> ' + (t == null ? 'Leyendo Instagram…' : n(c.manual_hechas) + ' de ' + t + (t === 1 ? ' foto' : ' fotos')) + '</div>'
      + (t ? '<progress max="' + t + '" value="' + Math.min(n(c.manual_hechas), t) + '"></progress>' : '<progress></progress>')
      + (c.manual_mensaje ? '<div class="suave">' + esc(c.manual_mensaje) + '</div>' : '')
      + '<div class="suave">Podés seguir usando el panel: la importación sigue sola.</div>';
  }
  if (c.manual_estado === 'listo') {
    if (c.manual_total === 0 || (c.manual_total == null && !n(c.manual_hechas))) return '<span class="ig-ok">✓ Listo: ' + esc(c.manual_mensaje && /contaron/.test(c.manual_mensaje) ? c.manual_mensaje : 'no había fotos nuevas para importar ' + per + '.') + '</span>';
    const extra = [n(c.manual_revisar) ? n(c.manual_revisar) + ' para revisar' : '', n(c.manual_omitidas) ? n(c.manual_omitidas) + ' no importadas (flyers u otros)' : '', n(c.manual_errores) ? n(c.manual_errores) + ' con error' : ''].filter(Boolean);
    const imp = n(c.manual_importadas) + n(c.manual_revisar);
    return '<div class="ig-ok"><strong>✓ Listo: ' + imp + (imp === 1 ? ' foto importada' : ' fotos importadas') + ' ' + esc(per) + '.</strong></div>'
      + (extra.length ? '<div class="suave">' + esc(extra.join(' · ')) + '</div>' : '') + (c.manual_mensaje ? '<div class="suave">' + esc(c.manual_mensaje) + '</div>' : '');
  }
  if (c.manual_estado === 'error') return '<span class="ig-err">⚠ No se pudo completar la importación ' + esc(per) + '. ' + esc(c.manual_mensaje || 'Volvé a intentarlo.') + '</span>' + (n(c.manual_hechas) ? '<div class="suave">Se alcanzaron a importar ' + (n(c.manual_importadas) + n(c.manual_revisar)) + ' fotos.</div>' : '');
  return '';
}

// Muestra el avance en vivo: vuelve a leer el estado cada pocos segundos mientras la sección está abierta.
function vigilar() {
  if (temporizador) return;
  const paso = async () => {
    temporizador = null;
    const d = $('#ig-auto'); if (!d || !d.open) return;
    try {
      const { data } = await B().sb.from('ig_estado').select('*').eq('id', 1).maybeSingle();
      if (data && cfg) {
        const estaba = enMarcha(cfg) || cfg.manual_estado === 'en_curso' || cfg.manual_estado === 'pendiente';
        cfg = { ...cfg, ...data };
        refrescarManual();
        if (estaba && !['pendiente', 'en_curso'].includes(cfg.manual_estado)) cargar(); // terminó: se actualiza la lista de fotos
      }
    } catch { /* se reintenta */ }
    temporizador = setTimeout(paso, enMarcha(cfg) || iniciando ? 4000 : 20000);
  };
  temporizador = setTimeout(paso, 1500);
}
function refrescarManual() {
  const e = $('#ig-estado-manual'); if (e) e.innerHTML = esAhora() ? '' : estadoManual();
  const ea = $('#ig-estado-ahora'); if (ea) ea.innerHTML = esAhora() ? estadoAhora() : '';
  const ocupado = enMarcha(cfg) || iniciando;
  for (const b of document.querySelectorAll('[data-ig-importar-ahora],[data-ig-analizar-ahora]')) b.disabled = ocupado;
}

async function importarAhora() {
  const { sb, toast } = B();
  const hoy = diaPY(Date.now());
  const d = ($('#ig-desde') || {}).value || '', h = ($('#ig-hasta') || {}).value || '';
  rango = { desde: d, hasta: h };
  if (!d || !h) { toast('Elegí las dos fechas: Desde y Hasta', true); return; }
  if (d > hoy || h > hoy) { toast('Las fechas no pueden ser futuras', true); return; }
  if (h < d) { toast('“Hasta” no puede ser anterior a “Desde”', true); return; }
  if (enMarcha(cfg) || iniciando) { toast('Ya hay una importación en marcha', true); return; }
  if (!confirm('¿Importar las fotos de Instagram publicadas del ' + diaLargo(d) + ' al ' + diaLargo(h) + '?\n\nSe agregan a la galería y empieza ahora.')) return;
  marcarPedido('rango');
  iniciando = true; refrescarManual();
  try {
    const { data, error } = await sb.functions.invoke('ig-importar', { body: { desde: d, hasta: h } });
    if (error) {
      let cuerpo = null; try { cuerpo = error.context && (await error.context.json()); } catch { /* sin detalle */ }
      const st = error.context && error.context.status;
      if (cuerpo && cuerpo.error === 'en_curso') toast('Ya hay una importación en marcha', true);
      else if (cuerpo && cuerpo.mensaje) toast(cuerpo.mensaje, true);
      else if (st === 404 || /Failed to send|fetch/i.test(error.message || '')) toast('El botón todavía no está listo. Probá de nuevo más tarde.', true);
      else toast('No se pudo iniciar la importación. Probá de nuevo en un momento.', true);
      return;
    }
    toast(data && data.inmediato === false ? 'Quedó en cola: no se pudo iniciar ahora. Probá de nuevo en un momento.' : 'Importación iniciada ✓');
    const r = await sb.from('ig_estado').select('*').eq('id', 1).maybeSingle();
    if (r.data) cfg = { ...cfg, ...r.data };
  } catch (e) { toast('No se pudo iniciar la importación. Probá de nuevo en un momento.', true); }
  finally { iniciando = false; refrescarManual(); vigilar(); }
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
  if (ev.target.closest('[data-ig-analizar-ahora]')) return analizarAhora();
  if (ev.target.closest('[data-ig-importar-ahora]')) return importarAhora();
  const f = ev.target.closest('[data-ig-filtro]'); if (f) { filtro = f.dataset.igFiltro; pintar(); return; }
  const ok = ev.target.closest('[data-ig-ok]'); if (ok) return aprobar(ok.dataset.igOk);
  const q = ev.target.closest('[data-ig-quitar]'); if (q) return quitar(q.dataset.igQuitar);
}
async function cambio(ev) {
  const { sb, toast } = B();
  if (ev.target.id === 'ig-desde') { rango.desde = ev.target.value; if (rango.hasta && rango.hasta < rango.desde) { rango.hasta = rango.desde; const h = $('#ig-hasta'); if (h) h.value = rango.hasta; } return; }
  if (ev.target.id === 'ig-hasta') { rango.hasta = ev.target.value; return; }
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
  Object.assign(x, cambios); pintar(); toast('Se importa con «Analizar Instagram ahora» o en la revisión de fin de mes ✓');
}

async function analizarAhora() {
  const { sb, toast } = B();
  if (enMarcha(cfg) || iniciando) { toast('Ya hay una importación en marcha', true); return; }
  marcarPedido('ahora');
  iniciando = true; refrescarManual();
  try {
    const { data, error } = await sb.functions.invoke('ig-importar', { body: { modo: 'ahora' } });
    if (error) {
      let cuerpo = null; try { cuerpo = error.context && (await error.context.json()); } catch { /* sin detalle */ }
      const st = error.context && error.context.status;
      if (cuerpo && cuerpo.error === 'en_curso') toast('Ya hay una importación en marcha', true);
      else if (cuerpo && cuerpo.error === 'fechas') toast('El botón todavía no está activado. Probá de nuevo más tarde.', true); // funcion todavia sin el modo "ahora"
      else if (cuerpo && cuerpo.mensaje) toast(cuerpo.mensaje, true);
      else if (st === 404 || /Failed to send|fetch/i.test(error.message || '')) toast('El botón todavía no está listo. Probá de nuevo más tarde.', true);
      else toast('No se pudo iniciar el análisis. Probá de nuevo en un momento.', true);
      return;
    }
    toast(data && data.inmediato === false ? 'Quedó en cola: no se pudo iniciar ahora. Probá de nuevo en un momento.' : 'Analizando Instagram ahora ✓');
    const r = await sb.from('ig_estado').select('*').eq('id', 1).maybeSingle();
    if (r.data) cfg = { ...cfg, ...r.data };
  } catch (e) { toast('No se pudo iniciar el análisis. Probá de nuevo en un momento.', true); }
  finally { iniciando = false; refrescarManual(); vigilar(); }
}

window.panelIG = { cargar: () => { if (B() && $('#f-barra-sel')) { contenedor(); estilos(); cargar(); } } };
