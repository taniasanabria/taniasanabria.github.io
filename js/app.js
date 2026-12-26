/*
 * app.js: interacción del sitio (menú, detalles, visor de fotos, formulario de reserva, compartir).
 * El contenido principal ya viene en el HTML; aquí solo se agrega comportamiento.
 */
import { cargarCatalogo, cargarManifiestoFotos, cargarDesdeSupabase, rpc, leerTabla, supabaseActivo } from './datos.js?v=20261213b';
import { detalleServicio, fotosDisponibles, indiceReservas, rutaFoto, seccionCategoria, galeriaPrincipal, seccionDestacados, opcionesServicio, esc } from './render.js?v=20261214e';
import { iniciarCarruseles, refrescarCarruseles } from './carrusel.js?v=20261214e';
import { crearVisor } from './visor.js?v=20261214f';
import { pintarMes, pintarHoras } from './agenda-ui.js?v=20261212a';
import { sumarClases, escucharOcupacion, duracionBloqueo, fmtDuracion } from './ocupacion.js?v=20261220c';

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => Array.from(raiz.querySelectorAll(sel));

let catalogo;
let manifiesto;
let reservas;
let modoSupabase = false; // true cuando Supabase respondió: horarios reales y reservas registradas en línea

// ------------------------------------------------------------------
// Aviso breve (toast)
// ------------------------------------------------------------------
let temporizadorAviso;
function aviso(texto) {
  const el = $('#aviso');
  el.textContent = texto;
  el.classList.add('visible');
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => el.classList.remove('visible'), 3200);
}

// ------------------------------------------------------------------
// Diálogos: <dialog> nativo (Esc, foco y accesibilidad incluidos).
// El botón "atrás" del celular cierra el diálogo abierto sin cambiar la URL.
// ------------------------------------------------------------------
const pila = [];
let cerrandoPorAtras = false;
let esperandoAtras = 0; // history.back() propios que todavía no llegaron como popstate

function abrirDialogo(dlg, origen) {
  if (dlg.open) return;
  dlg._origen = origen || document.activeElement;
  dlg.showModal();
  pila.push(dlg);
  document.documentElement.classList.add('con-dialogo');
  history.pushState({ dialogo: dlg.id }, '');
}

function alCerrarDialogo(dlg) {
  const i = pila.indexOf(dlg);
  if (i !== -1) pila.splice(i, 1);
  if (!pila.length) document.documentElement.classList.remove('con-dialogo');
  if (dlg._origen && document.contains(dlg._origen)) dlg._origen.focus({ preventScroll: true });
  if (!cerrandoPorAtras && history.state && history.state.dialogo === dlg.id) {
    esperandoAtras++;
    history.back();
  }
}

function registrarDialogo(dlg) {
  dlg.addEventListener('close', () => alCerrarDialogo(dlg));
  // Cerrar tocando fuera del contenido
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
    if (e.target.closest('[data-cerrar]')) dlg.close();
  });
}

function prepararDialogos() {
  for (const dlg of $$('dialog')) registrarDialogo(dlg);
  window.addEventListener('popstate', () => {
    if (esperandoAtras > 0) { esperandoAtras--; return; }
    const arriba = pila[pila.length - 1];
    if (arriba) {
      cerrandoPorAtras = true;
      arriba.close();
      cerrandoPorAtras = false;
    }
  });
}

// ------------------------------------------------------------------
// Detalle de servicio
// ------------------------------------------------------------------
function servicioPorId(id) {
  return catalogo.servicios.find((s) => s.id === id);
}

function abrirDetalle(id, origen) {
  const s = servicioPorId(id);
  if (!s) return;
  if (s.categoria === 'academia') cargarInscripcion().catch(() => {}); // precarga: "Inscribirme" abre al instante
  const dlg = $('#dlg-detalle');
  $('#detalle-contenido').innerHTML = detalleServicio(s, manifiesto);
  dlg.classList.toggle('tema-neon', s.categoria === 'eventos');
  abrirDialogo(dlg, origen);
  $('.dialogo-cuerpo', dlg).scrollTop = 0;
  iniciarCarruseles(dlg);
}

// ------------------------------------------------------------------
// Visor de fotos
// ------------------------------------------------------------------
let visor = null;

function coleccion(clave) {
  if (clave.startsWith('galeria-')) {
    const g = catalogo.galerias.find((x) => 'galeria-' + x.id === clave);
    return g ? { fotos: fotosDisponibles(g.fotos, manifiesto), titulo: g.titulo } : null;
  }
  const s = servicioPorId(clave);
  return s ? { fotos: fotosDisponibles(s.fotos, manifiesto), titulo: s.nombre } : null;
}

function abrirVisor(clave, indice, origen) {
  const c = coleccion(clave);
  if (!c || !c.fotos.length) return;
  visor.abrir(c.fotos, indice, c.titulo, origen);
}

function prepararVisor() {
  visor = crearVisor({ dlg: $('#dlg-visor'), abrirDialogo, rutaFoto, manifiesto: () => manifiesto });
}

// ------------------------------------------------------------------
// Formulario de reserva → WhatsApp
// ------------------------------------------------------------------
const DIAS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DIAS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function fechaLocalISO(d) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

// Fechas SIEMPRE en la hora de Paraguay (aunque la clienta reserve desde otro país).
const ZONA_PY = 'America/Asuncion';
function hoyPY() { return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_PY }).format(new Date()); }
function sumarDiasISO(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

function horarioDelDia(fechaISO) {
  if (!fechaISO) return null;
  const [a, m, d] = fechaISO.split('-').map(Number);
  const dia = new Date(a, m - 1, d).getDay();
  const h = catalogo.negocio.horario.find((x) => x.dias.includes(DIAS_EN[dia]));
  return { dia, horario: h || null };
}

// Rango ampliado de horarios (los de fuera del horario habitual llevan recargo). Configurable en catalogo.negocio.horaExtendida.
const aMinutos = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
const HORA_EXTRA_DESDE = () => aMinutos((catalogo.negocio.horaExtendida || {}).desde || '06:00');
const HORA_EXTRA_HASTA = () => aMinutos((catalogo.negocio.horaExtendida || {}).hasta || '22:00');
const RECARGO_GS = () => Number(catalogo.negocio.recargoFueraHorarioGs) || 50000;
const ONDAS_GS = () => Number(catalogo.negocio.adicionalOndasGs) || 130000;
const gs = (n) => 'Gs. ' + Math.round(n).toLocaleString('es-PY').replace(/,/g, '.');
const numGs = (t) => { const m = String(t || '').match(/(\d{1,3}(?:\.\d{3})+|\d{4,})/); return m ? Number(m[1].replace(/\D/g, '')) : 0; };
// Feriados: lista del catálogo (2026–2027) + la tabla public.feriados de Supabase (editable).
const feriadosExtra = new Map();
function feriadoDe(fecha) {
  if (feriadosExtra.has(fecha)) return feriadosExtra.get(fecha);
  const f = (catalogo.negocio.feriados || []).find((x) => x.fecha === fecha);
  return f ? f.nombre || 'Feriado' : null;
}
let feriadosCargados = false;
async function cargarFeriados() {
  if (feriadosCargados || !modoSupabase) return;
  feriadosCargados = true;
  try {
    const filas = await leerTabla('feriados', 'select=fecha,nombre');
    for (const f of filas || []) feriadosExtra.set(f.fecha, f.nombre || 'Feriado');
  } catch { /* sin tabla: alcanza la lista del catálogo */ }
}

function generarHoras() {
  const datos = reservas[$('#r-servicio').value];
  pintarTiraDias(datos);
  if (modoSupabase && datos && datos.usaTurno) return generarHorasLibres(datos);
  $('#r-dias').hidden = true;
  $('#r-hora').disabled = false;
  return generarHorasFijas();
}

// Horarios reales desde Supabase (solo los libres; nunca se ven datos de otras clientas).
let pedidoHoras = 0;
let hayHorariosDelDia = true;
const OPCION_COORDINAR = '<option value="a coordinar">Otro horario / a coordinar por WhatsApp</option>';

async function generarHorasLibres(datos, silencioso = false) {
  const sel = $('#r-hora');
  const fecha = $('#r-fecha').value;
  const ayuda = $('#r-fecha-info');
  const previo = silencioso ? sel.value : '';   // refresco en segundo plano: se conserva lo elegido si sigue libre
  const n = ++pedidoHoras;
  if (!fecha) {
    sel.innerHTML = '<option value="">Elegí primero una fecha…</option>' + OPCION_COORDINAR;
    ayuda.textContent = '';
    actualizarAvisoExtra();
    return;
  }
  if (!silencioso) {
    sel.innerHTML = '<option value="">Buscando horarios libres…</option>';
    sel.disabled = true;
    ayuda.textContent = '';
  }
  let libres; let ocupados = [];
  try {
    // horarios_del_dia: todos los horarios con libre/ocupado (sin datos de nadie). Si aún no existe, horarios_libres.
    const durReq = duracionActualReserva(datos);
    let todos = null;
    if (hayHorariosDelDia) {
      try {
        const pH = { p_fecha: fecha, p_servicio: datos.id };
        if (durReq) pH.p_duracion_min = durReq;
        todos = await rpc('horarios_del_dia', pH);
      } catch {
        try { todos = await rpc('horarios_del_dia', { p_fecha: fecha, p_servicio: datos.id }); } catch { hayHorariosDelDia = false; }
      }
    }
    if (Array.isArray(todos)) { libres = todos.filter((h) => h.libre); ocupados = todos.filter((h) => !h.libre); }
    else libres = await rpc('horarios_libres', { p_fecha: fecha, p_servicio: datos.id });
    // Clases presenciales de alumnas: también ocupan (si la base todavía no las cuenta, se suman acá).
    ({ libres, ocupados } = await sumarClases(rpc, fecha, libres, ocupados, durReq));
  } catch (err) {
    if (n !== pedidoHoras) return;
    if (silencioso) return;
    console.info('Horarios en línea no disponibles; se usa el modo WhatsApp.', err.codigo || err);
    modoSupabase = false;
    aplicarModoReserva();
    generarHoras();
    return;
  }
  if (n !== pedidoHoras) return;
  sel.disabled = false;
  const rec = '+' + gs(RECARGO_GS());
  const opcion = (h) => `<option value="${esc(h.inicio)}" data-hora="${esc(h.hora)}"${h.costo_extra ? ` data-extra="1" data-recargo="${rec}"` : ''}>${esc(h.hora)} hs${h.costo_extra ? ` (${rec})` : ''}</option>`;
  const normales = libres.filter((h) => !h.costo_extra);
  const extra = libres.filter((h) => h.costo_extra);
  let html = `<option value="">${libres.length ? 'Elegí un horario libre…' : 'No quedan horarios libres este día'}</option>`;
  if (normales.length) html += `<optgroup label="Horarios libres">${normales.map(opcion).join('')}</optgroup>`;
  if (extra.length) html += `<optgroup label="${normales.length ? 'Fuera de horario' : (feriadoDe(fecha) ? `Feriado (${feriadoDe(fecha)})` : 'Domingo')} · costo adicional de ${gs(RECARGO_GS())}">${extra.map(opcion).join('')}</optgroup>`;
  if (ocupados.length) html += `<optgroup label="Ocupados (no disponibles)">${ocupados.map((h) => `<option disabled>${esc(h.hora)} hs · ocupado</option>`).join('')}</optgroup>`;
  sel.innerHTML = html + OPCION_COORDINAR;
  if (previo) {
    if ([...sel.options].some((o) => o.value === previo && !o.disabled)) sel.value = previo;
    else if (previo !== 'a coordinar') $('#r-error').textContent = 'El horario que elegiste se acaba de ocupar. Elegí otro, por favor.';
    else sel.value = previo;
  }
  if (libres.length) {
    ayuda.textContent = `${libres.length === 1 ? 'Queda 1 horario libre' : `Hay ${libres.length} horarios libres`} este día.${ocupados.length ? ` ${ocupados.length === 1 ? '1 ya está ocupado' : `${ocupados.length} ya están ocupados`}.` : ''}`;
    $('#r-dias').hidden = true;
  } else {
    ayuda.textContent = 'Este día está completo. Elegí otro día del calendario o "A coordinar".';
  }
  actualizarAvisoExtra();
}

// Calendario del mes: todos los días se pueden reservar (domingos y feriados con recargo), salvo pasados,
// días cerrados por Tania y días completos.
const cacheDias = new Map();
let pedidoDias = 0;
let mesVisible = null;
let calendarioViejo = false;   // la base todavía no tiene calendario_reservas (migración 2026-12-12 sin aplicar)
async function pintarTiraDias(datos) {
  const caja = $('#r-dias-tira');
  const cont = $('#r-dias-tira-lista');
  const n = ++pedidoDias;
  const hoy = hoyPY();
  const max = sumarDiasISO(hoy, 60);
  const sel = $('#r-fecha').value;
  if (!mesVisible) mesVisible = (sel || hoy).slice(0, 7);
  if (mesVisible < hoy.slice(0, 7)) mesVisible = hoy.slice(0, 7);
  caja.hidden = !datos || datos.id === 'consulta';
  if (caja.hidden) return;
  await cargarFeriados();
  let mapa = null;
  if (modoSupabase && datos && datos.usaTurno) {
    const durReq = duracionActualReserva(datos);
    const clave = datos.id + '|' + mesVisible + '|' + (durReq || 0);
    const c = cacheDias.get(clave);
    if (c && Date.now() - c.t < 60000) mapa = c.mapa;
    else {
      const desde = mesVisible + '-01' < hoy ? hoy : mesVisible + '-01';
      try {
        let dias;
        try {
          const pC = { p_servicio: datos.id, p_desde: desde, p_dias: 42 };
          if (durReq) pC.p_duracion_min = durReq;
          dias = await rpc('calendario_reservas', pC);
        } catch {
          try { dias = await rpc('calendario_reservas', { p_servicio: datos.id, p_desde: desde, p_dias: 42 }); }
          catch { dias = (await rpc('dias_con_turnos', { p_servicio: datos.id, p_desde: desde, p_dias: 31 })).map((d) => ({ ...d, normales: d.costo_extra ? 0 : d.libres, viejo: true })); calendarioViejo = true; }
        }
        mapa = Object.fromEntries((dias || []).map((d) => [d.fecha, d]));
        cacheDias.set(clave, { t: Date.now(), mapa });
      } catch { mapa = null; }
      if (n !== pedidoDias) return;
    }
  }
  const info = (fecha) => {
    const feriado = feriadoDe(fecha) || (mapa && mapa[fecha] && mapa[fecha].feriado) || null;
    const dow = new Date(fecha + 'T12:00:00Z').getUTCDay();
    const especial = dow === 0 || !!feriado;
    if (mapa) {
      const d = mapa[fecha];
      if (d && d.cerrado) return { estado: 'cerrado', nota: 'Cerrado', feriado };
      if ((!d || !d.libres) && especial && calendarioViejo) return { estado: 'extra', nota: '', feriado };
      if (!d || !d.libres) return { estado: 'completo', nota: 'Completo', feriado };
      if (especial || !d.normales) return { estado: 'extra', nota: '', feriado };
      if (d.normales <= 2) return { estado: 'pocos', nota: 'Pocos', feriado };
      return { estado: 'libre', nota: '', feriado };
    }
    return especial ? { estado: 'extra', nota: '', feriado } : { estado: 'libre', nota: '', feriado };
  };
  pintarMes(cont, { mes: mesVisible, info, seleccion: sel, min: hoy, max });
}

function marcarDiaElegido() {
  const v = $('#r-fecha').value;
  $$('#r-dias-tira-lista .dia-celda[data-fecha]').forEach((b) => { const si = b.dataset.fecha === v; b.classList.toggle('elegido', si); b.setAttribute('aria-pressed', String(si)); });
}

// Los horarios se muestran como botones (espejo del <select> #r-hora).
function refrescarHoras() {
  const sel = $('#r-hora');
  const caja = $('#r-horas-chips');
  const lista = $('#r-horas-lista');
  $('#form-reserva').classList.add('con-chips');
  caja.hidden = false;
  if (sel.disabled) { lista.innerHTML = '<div class="horas-cargando" aria-busy="true"><span></span><span></span><span></span><span></span></div>'; $('#r-horas-titulo').textContent = 'Buscando horarios libres…'; return; }
  pintarHoras(sel, lista);
  const f = $('#r-fecha').value;
  if (f) {
    const [a, m, d] = f.split('-').map(Number);
    const fecha = new Date(a, m - 1, d);
    $('#r-horas-titulo').textContent = `Horarios del ${DIAS_ES[fecha.getDay()].toLowerCase()} ${d}/${m}`;
  } else $('#r-horas-titulo').textContent = 'Horarios';
}

function aplicarModoReserva() {
  $('#reserva-bajada').textContent = modoSupabase
    ? 'Elegí el servicio, el día y un horario libre. Tania te confirma por WhatsApp.'
    : 'Completá tus datos y te llevamos a WhatsApp con la solicitud lista para enviar a Tania.';
  $('#r-enviar-texto').textContent = modoSupabase ? 'Enviar solicitud' : 'Enviar solicitud por WhatsApp';
}

function generarHorasFijas() {
  const sel = $('#r-hora');
  const actual = sel.value;
  const info = horarioDelDia($('#r-fecha').value);
  pedidoHoras++;
  const datos = reservas[$('#r-servicio').value];
  const esEvento = datos && datos.esEvento;
  const opciones = ['<option value="">Elegí un horario…</option>'];
  let abre = '09:00';
  let cierra = '20:00';
  if (info && info.horario) { abre = info.horario.abre; cierra = info.horario.cierra; }
  const aMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const hhmm = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  const feriado = feriadoDe($('#r-fecha').value);
  const domingo = !!(info && !info.horario) || !!feriado;
  const rec = '+' + gs(RECARGO_GS());
  const desde = esEvento ? 8 * 60 : HORA_EXTRA_DESDE();
  const hasta = esEvento ? 23 * 60 : HORA_EXTRA_HASTA();
  // Horario habitual + fuera de horario (domingo, feriado o fuera de hora: con recargo fijo, una sola vez).
  const normales = [];
  const extra = [];
  for (let t = desde; t <= hasta; t += 30) {
    const dentro = !domingo && t >= aMin(abre) && t < aMin(cierra);
    (dentro ? normales : extra).push(t);
  }
  if (normales.length) {
    opciones.push(`<optgroup label="Horario habitual">${normales.map((t) => `<option value="${hhmm(t)}">${hhmm(t)} hs</option>`).join('')}</optgroup>`);
  }
  if (extra.length) opciones.push(`<optgroup label="${feriado ? `Feriado (${feriado})` : domingo ? 'Domingo' : 'Fuera de horario'} · costo adicional de ${gs(RECARGO_GS())}">${extra.map((t) => `<option value="${hhmm(t)}" data-extra="1" data-recargo="${rec}">${hhmm(t)} hs (${rec})</option>`).join('')}</optgroup>`);
  opciones.push(OPCION_COORDINAR);
  sel.innerHTML = opciones.join('');
  if ([...sel.options].some((o) => o.value === actual)) sel.value = actual;

  const ayuda = $('#r-fecha-info');
  if (domingo) {
    ayuda.textContent = `${feriado ? `Feriado (${feriado})` : 'Domingo'}: se puede reservar con un costo adicional de ${gs(RECARGO_GS())}. Horario habitual: ${catalogo.negocio.horarioTexto}`;
  } else if (esEvento) {
    ayuda.textContent = 'Para eventos indicá el horario aproximado de inicio de la fiesta.';
  } else {
    ayuda.textContent = '';
  }
  actualizarAvisoExtra();
}

/** ¿La solicitud cae en domingo o fuera del horario habitual? (implica costo adicional) */
function esFueraDeHorario() {
  const fecha = $('#r-fecha').value;
  const info = horarioDelDia(fecha);
  const opcion = $('#r-hora').selectedOptions[0];
  return !!((info && !info.horario) || feriadoDe(fecha) || (opcion && opcion.dataset.extra));
}

function actualizarAvisoExtra() {
  const datos = reservas[$('#r-servicio').value];
  const aplica = !!(datos && (datos.categoria !== 'academia' || datos.perfAgenda) && datos.id !== 'consulta');
  $('#r-extra-monto').textContent = gs(RECARGO_GS());
  $('#r-extra').hidden = !(aplica && esFueraDeHorario());
  actualizarTotal();
}

// t197u: lista editable de personas cuando reservan 2 o más (cada una elige maquillaje y si incluye peinado).
let grupoPersonas = [];

function serviciosMaquillaje() {
  return Object.values(reservas || {}).filter((x) => x && x.categoria === 'maquillaje' && !x.perfAgenda);
}

function duracionActualReserva(datos) {
  if (!datos) return 60;
  const sv = (catalogo && catalogo.servicios || []).find((x) => x.id === (datos.servicioId || datos.id));
  if (grupoPersonas.length) {
    return duracionBloqueo(datos, sv, { detallePersonas: grupoPersonas, serviciosMap: reservas });
  }
  const ondas = !$('#r-ondas-campo').hidden && $('#r-ondas').checked;
  const personas = !$('#r-personas-campo').hidden && $('#r-personas').value ? Math.max(1, Number($('#r-personas').value) || 1) : 1;
  return duracionBloqueo(datos, sv, { ondas, personas: datos.categoria === 'maquillaje' ? personas : 1, serviciosMap: reservas });
}

function renderGrupoPersonas() {
  const box = $('#r-grupo-campo');
  const lista = $('#r-grupo-lista');
  const btnAct = $('#r-grupo-activar');
  const btnMas = $('#r-grupo-mas');
  const datos = reservas[$('#r-servicio').value];
  const esMaq = !!(datos && datos.categoria === 'maquillaje' && !datos.perfAgenda);
  if (!box) return;
  box.hidden = !esMaq;
  if (!esMaq) {
    grupoPersonas = [];
    lista.hidden = true; lista.innerHTML = '';
    btnMas.hidden = true;
    return;
  }
  const activo = grupoPersonas.length > 0;
  $('#r-ondas-campo').hidden = activo;
  btnAct.hidden = activo;
  lista.hidden = !activo;
  btnMas.hidden = !activo;
  if (!activo) { lista.innerHTML = ''; return; }
  const ops = serviciosMaquillaje();
  const ondasGs = ONDAS_GS();
  lista.innerHTML = grupoPersonas.map((it, idx) => {
    const d = reservas[it.servicio_id] || datos;
    const cant = Math.max(1, Math.min(500, Number(it.cantidad) || 1));
    const pUnit = numGs(d && d.precio);
    const sub = cant * (pUnit + (it.ondas ? ondasGs : 0));
    const dur = cant * (it.ondas ? 60 : 30);
    return `<div class="grupo-item" data-gi="${idx}">
      <div class="grupo-item-top">
        <span>${cant > 1 ? `Grupo ${idx + 1} (${cant} personas)` : `Persona ${idx + 1}`}</span>
        ${grupoPersonas.length > 1 ? `<button type="button" class="grupo-item-del" data-gdel="${idx}" aria-label="Quitar">✕ Quitar</button>` : ''}
      </div>
      <div class="grupo-item-grid">
        <div>
          <label>Maquillaje</label>
          <select data-gsvc="${idx}">${ops.map((o) => `<option value="${esc(o.id)}"${o.id === it.servicio_id ? ' selected' : ''}>${esc(o.nombre)} (${esc(o.precio || '')})</option>`).join('')}</select>
        </div>
        <div>
          <label>Cant.</label>
          <input type="number" min="1" max="500" inputmode="numeric" data-gcant="${idx}" value="${cant}">
        </div>
        <button type="button" class="btn-grupo-recalc" data-grecalc="${idx}" aria-label="Recalcular cantidad">↻ Recalcular</button>
      </div>
      <div class="grupo-item-pie">
        <label class="check"><input type="checkbox" data-gondas="${idx}"${it.ondas ? ' checked' : ''}><span>Peinado en ondas (+ ${gs(ondasGs)})</span></label>
        <span class="grupo-item-sub">${fmtDuracion(dur)} · ${gs(sub)}</span>
      </div>
    </div>`;
  }).join('');
}

let timerRecalcHoras = null;
function refrescarDisponibilidadPorDuracion() {
  const datos = reservas[$('#r-servicio').value];
  if (!datos) return;
  clearTimeout(timerRecalcHoras);
  timerRecalcHoras = setTimeout(() => {
    pintarTiraDias(datos);
    if ($('#r-fecha').value) generarHoras({ silencioso: true });
  }, 120);
}

/** Precio base + peinado en ondas + recargo (domingo/feriado/fuera de horario). El servidor lo vuelve a calcular. */
function calcularTotal() {
  const datos = reservas[$('#r-servicio').value];
  if (!datos || (datos.categoria === 'academia' && !datos.perfAgenda) || datos.id === 'consulta') return null;
  const ondasGs = ONDAS_GS();
  const recargo = esFueraDeHorario() ? RECARGO_GS() : 0;
  if (grupoPersonas.length) {
    let base = 0; let ondas = 0; let sena = 0; let personas = 0; let duracion = 0; let desde = false;
    const items = grupoPersonas.map((it) => {
      const d = reservas[it.servicio_id] || datos;
      const cant = Math.max(1, Math.min(500, Number(it.cantidad) || 1));
      const pUnit = numGs(d && d.precio);
      const sUnit = numGs(d && d.sena);
      const oUnit = it.ondas ? ondasGs : 0;
      const durUnit = it.ondas ? 60 : 30;
      if (/a partir|desde/i.test((d && d.precio) || '')) desde = true;
      base += cant * pUnit;
      ondas += cant * oUnit;
      sena += cant * sUnit;
      personas += cant;
      duracion += cant * durUnit;
      return { servicio_id: d.id, nombre: d.nombre, cantidad: cant, ondas: !!it.ondas, subtotal: cant * (pUnit + oUnit), duracion: cant * durUnit };
    });
    return { base, ondas, recargo, sena, personas, duracion, total: base + ondas + recargo, desde, items };
  }
  const cant = datos.categoria === 'maquillaje' && !$('#r-personas-campo').hidden && $('#r-personas').value ? Math.max(1, Math.min(500, Number($('#r-personas').value) || 1)) : 1;
  const base = numGs(datos.precio) * cant;
  const ondas = ($('#r-ondas').checked ? ondasGs : 0) * cant;
  const sena = numGs(datos.sena) * cant;
  const duracion = duracionActualReserva(datos);
  return { base, ondas, recargo, sena, personas: cant, duracion, total: base ? base + ondas + recargo : 0, desde: /a partir|desde/i.test(datos.precio || ''), items: null };
}

function actualizarTotal() {
  const caja = $('#r-resumen-total');
  const t = calcularTotal();
  const datos = reservas[$('#r-servicio').value];
  const mostrar = !!(t && t.base && (t.items || t.personas > 1 || t.ondas || t.recargo));
  if (!mostrar) {
    caja.hidden = true; caja.innerHTML = '';
  } else {
    caja.hidden = false;
    let html = '';
    if (t.items) {
      html = t.items.map((it) => `<p><span>${it.cantidad}× ${esc(it.nombre)}${it.ondas ? ' + peinado' : ''} <small>(${fmtDuracion(it.duracion)})</small></span><span>${gs(it.subtotal)}</span></p>`).join('');
    } else {
      html = `<p><span>${t.personas > 1 ? t.personas + '× ' : ''}Servicio</span><span>${t.desde ? 'desde ' : ''}${gs(t.base)}</span></p>`
        + (t.ondas ? `<p><span>Peinado en ondas (rulos)${t.personas > 1 ? ' × ' + t.personas : ''}</span><span>+ ${gs(t.ondas)}</span></p>` : '');
    }
    if (t.recargo) html += `<p><span>Domingo / feriado / fuera de horario</span><span>+ ${gs(t.recargo)}</span></p>`;
    html += `<p class="rt-total"><span>Total${t.desde ? ' estimado' : ''}${t.personas > 1 ? ` (${t.personas} personas)` : ''}</span><span>${gs(t.total)}</span></p>`;
    if (t.duracion) html += `<p class="rt-meta"><span>Tiempo reservado en agenda</span><span>${fmtDuracion(t.duracion)}</span></p>`;
    caja.innerHTML = html;
  }
  const titH = $('#r-horas-titulo');
  if (titH && t && t.duracion && (t.personas > 1 || t.ondas)) {
    titH.textContent = `2. Elegí el horario (bloque de ${fmtDuracion(t.duracion)})`;
  } else if (titH) {
    titH.textContent = '2. Elegí el horario';
  }
  if (datos && datos.sena && t && t.base) {
    const senaTxt = t.sena && (t.personas > 1 || t.items) ? gs(t.sena) : datos.sena;
    $('#r-sena').textContent = senaTxt;
    $('#r-pago-sena').textContent = senaTxt;
    $('#r-pago-total').textContent = (t.items || t.personas > 1 || t.ondas || t.recargo) ? gs(t.total) : (datos.precio || 'a confirmar');
  }
}

function actualizarServicio() {
  const datos = reservas[$('#r-servicio').value];
  const info = $('#r-servicio-info');
  info.textContent = datos && datos.precio ? `Valor de referencia: ${datos.precio}` : '';
  if (datos && datos.perfAgenda) {
    // Curso de un día a coordinar: opción elegida, qué incluye y cuánto dura (el horario libre ya considera esa duración).
    const dur = datos.duracionMin ? `${Math.floor(datos.duracionMin / 60) ? Math.floor(datos.duracionMin / 60) + (Math.floor(datos.duracionMin / 60) === 1 ? ' hora' : ' horas') : ''}${datos.duracionMin % 60 ? ` ${datos.duracionMin % 60} min` : ''}`.trim() : '';
    info.textContent = [datos.precio ? `Valor: ${datos.precio}` : '', datos.incluye, dur ? `Duración: ${dur}` : '', 'Incluye certificado'].filter(Boolean).join(' · ');
  } else if (datos && datos.categoria === 'academia') {
    info.innerHTML = `${esc(info.textContent)} · <button type="button" class="btn-link" data-reservar="${esc(datos.id)}">Inscribite online y pagá por transferencia o QR</button>`;
  }
  if (!datos || datos.categoria !== 'maquillaje' || datos.perfAgenda) {
    grupoPersonas = [];
  } else if (grupoPersonas.length) {
    grupoPersonas[0].servicio_id = datos.id;
  }
  $('#r-tocado-campo').hidden = !(datos && datos.permiteTocado);
  $('#r-ondas-campo').hidden = !(datos && datos.categoria !== 'academia' && datos.id !== 'consulta') || grupoPersonas.length > 0;
  $('#r-ondas-monto').textContent = gs(ONDAS_GS());
  if ($('#r-ondas-campo').hidden && !grupoPersonas.length) $('#r-ondas').checked = false;
  if ($('#r-tocado-campo').hidden) $('#r-tocado').checked = false;
  $('#r-personas-campo').hidden = !(datos && datos.esEvento);
  renderGrupoPersonas();
  const conSena = !!(datos && datos.sena);
  $('#r-politica').hidden = !conSena;
  if (conSena) {
    $('#r-sena').textContent = datos.sena;
    $('#r-pago-sena').textContent = datos.sena;
    $('#r-pago-total').textContent = datos.precio || 'a confirmar';
    $('#form-reserva').querySelector('input[name="pago"][value="seña"]').checked = true;
  }
  $('#r-acepto').checked = false;
  actualizarTotal();
  generarHoras();
}

// Cursos: "Inscribirme" abre la inscripción online (módulo aparte, se carga al primer uso).
let inscripcionModulo = null;
const cargarInscripcion = () => (inscripcionModulo ||= import('./inscripcion.js' + VERSION_JS).catch((e) => { inscripcionModulo = null; throw e; }));
async function abrirCurso(id, origen) {
  try {
    const m = await cargarInscripcion();
    const ok = await m.abrirInscripcion(id, origen, { catalogo: () => catalogo, abrirDialogo, registrarDialogo, enLinea: () => modoSupabase, aviso });
    if (ok) return;
  } catch (err) {
    console.warn('No se pudo abrir la inscripción; se usa el formulario de reserva.', err);
  }
  abrirReserva(id, origen, { forzar: true });
}

function abrirReserva(idServicio, origen, { forzar = false } = {}) {
  if (!forzar && reservas[idServicio] && reservas[idServicio].categoria === 'academia' && !reservas[idServicio].perfAgenda) { abrirCurso(idServicio, origen); return; }
  const form = $('#form-reserva');
  form.hidden = false;
  $('#reserva-ok').hidden = true;
  $('#r-error').textContent = '';
  $$('.campo-invalido', form).forEach((el) => el.classList.remove('campo-invalido'));
  grupoPersonas = [];
  const sel = $('#r-servicio');
  sel.value = idServicio && reservas[idServicio] ? idServicio : '';
  $('#r-fecha').min = hoyPY();
  mesVisible = null;
  $('#r-enviar').disabled = false;
  aplicarModoReserva();
  actualizarServicio();
  abrirDialogo($('#dlg-reserva'), origen);
  // En el celular no forzamos el teclado: el foco va al primer campo vacío solo en escritorio.
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    (sel.value ? $('#r-nombre') : sel).focus();
  }
}

function telefonoValido(t) {
  const d = t.replace(/[^\d+]/g, '');
  return /^(\+?595|0)?9\d{8}$/.test(d) || /^\+?\d{8,15}$/.test(d);
}

function marcar(el, invalido) {
  el.closest('.campo, .check, .politica').classList.toggle('campo-invalido', invalido);
  el.setAttribute('aria-invalid', invalido ? 'true' : 'false');
}

// Desfase horario de una zona en una fecha (ej. "-03:00"), para enviar fecha y hora locales a Supabase.
function desfaseZona(zona, fechaISO) {
  try {
    const parte = new Intl.DateTimeFormat('en-US', { timeZone: zona, timeZoneName: 'longOffset' })
      .formatToParts(new Date(`${fechaISO}T12:00:00Z`)).find((p) => p.type === 'timeZoneName').value;
    return parte === 'GMT' ? '+00:00' : parte.replace('GMT', '');
  } catch {
    return '-03:00';
  }
}

const MENSAJES_ERROR = {
  HORARIO_NO_DISPONIBLE: 'Ese horario se acaba de ocupar. Elegí otro, por favor.',
  FECHA_PASADA: 'Ese horario ya pasó. Elegí otro, por favor.',
  NOMBRE_INVALIDO: 'Escribí tu nombre y apellido.',
  TELEFONO_INVALIDO: 'Escribí un teléfono válido (ej: 0981 123 456).',
  SERVICIO_NO_DISPONIBLE: 'Ese servicio no está disponible en este momento. Preguntá en el chat.',
};

function mostrarReservaOk({ registrada, url, resumen, abrir, id, texto, borrador, limite, codigo }) {
  const f = $('#form-reserva');
  const cajaPago = $('#reserva-pago');
  cajaPago.hidden = true; cajaPago.innerHTML = ''; $('#reserva-ok-registrada').classList.remove('con-pago');
  if (registrada && id) pintarPagoReserva(cajaPago, id, texto, borrador, { codigo, resumen });
  $('#reserva-ok-titulo').textContent = registrada ? (borrador ? '¡Último paso!' : '¡Solicitud enviada!') : limite ? 'Ya tenés solicitudes pendientes' : '¡Solicitud lista!';
  // Tope anti-spam (10 solicitudes por teléfono en 24 h): se explica claro en vez de parecer que todo salió bien.
  const pMsg = $('#reserva-ok-whatsapp p');
  const pLink = $('#reserva-ok-whatsapp p:nth-of-type(2)'); if (pLink) pLink.innerHTML = limite ? '<a id="reserva-enlace" href="#" target="_blank" rel="noopener">Abrir WhatsApp con Tania</a>' : '¿No se abrió? <a id="reserva-enlace" href="#" target="_blank" rel="noopener">Tocá aquí para abrir WhatsApp</a>.';
  if (pMsg) { if (!pMsg.dataset.orig) pMsg.dataset.orig = pMsg.innerHTML; pMsg.innerHTML = limite ? 'Con este teléfono ya hay <strong>muchas solicitudes</strong> en las últimas 24 horas, por eso no pudimos abrir el paso de pago. Escribile a Tania por WhatsApp y ella te ayuda con tu reserva.' : pMsg.dataset.orig; }
  // La reserva ya quedó guardada como pendiente en la agenda antes de mostrar el pago (aunque la clienta no vuelva a la web).
  $('#reserva-ok-msg').innerHTML = borrador
    ? '<strong>Tu turno ya quedó pre-reservado en la agenda' + (codigo ? ' (código <span class="prereserva-codigo">' + esc(codigo) + '</span>)' : '') + '.</strong> Transferí y subí el comprobante acá abajo, o envialo por WhatsApp indicando tu nombre o código. Tania lo confirma cuando reciba el comprobante.'
    : '<strong>Tania te va a confirmar por WhatsApp.</strong> Tu horario queda reservado como pendiente hasta que ella lo apruebe.';
  $('#reserva-ok-extra').hidden = !!borrador;
  $('#reserva-ok-registrada').hidden = !registrada;
  $('#reserva-ok-whatsapp').hidden = registrada;
  $('#reserva-ok-resumen').textContent = resumen || '';
  $('#reserva-enlace').href = url;
  $('#reserva-enlace-extra').href = url;
  let ventana = null;
  if (abrir) {
    ventana = window.open(url, '_blank');
    if (ventana) ventana.opener = null;
  }
  f.hidden = true;
  const ok = $('#reserva-ok');
  ok.hidden = false;
  ok.focus();
  // Si el navegador bloqueó la ventana, el enlace visible sirve de respaldo.
  if (abrir && !ventana) aviso('Tocá el enlace para abrir WhatsApp.');
}

// Después de crear el turno: datos de transferencia + comprobante + WhatsApp (solo si comprobantes.sql está instalado).
async function pintarPagoReserva(caja, id, texto, borrador, info = {}) {
  let mod;
  // Si por algún motivo no se puede mostrar el paso de pago, la solicitud se completa igual: nunca se pierde una reserva.
  const completar = () => { if (borrador) rpc('completar_solicitud', { p_tipo: 'r', p_id: id }).catch(() => {}); };
  try { mod = await import('./comprobante.js?v=20261210a'); } catch { completar(); return; }
  const pago = await mod.datosPago('r', id);
  if (!pago) { completar(); return; } // sin la función nueva: queda el flujo anterior
  const tel = (catalogo.negocio && catalogo.negocio.whatsapp) || mod.WA_TANIA;
  mod.pintarComprobante(caja, { tipo: 'r', id, pago, tel, conPago: !!(pago.datos_pago || pago.qr_pago || pago.monto_gs || pago.monto_texto),
    mensaje: [texto, pago.monto_texto ? '💳 *' + (pago.es_sena ? 'Seña' : 'Monto') + ' a transferir:* ' + pago.monto_texto : ''].filter(Boolean).join('\n') });
  if (borrador) caja.insertAdjacentHTML('afterbegin', avisoPrereserva(info.codigo || codigoReserva(id), info.resumen));
  caja.hidden = false;
  $('#reserva-ok-registrada').classList.add('con-pago');
}


// ---- Pre-reserva antes del QR (t203u) ----
// La reserva se guarda en Supabase como PENDIENTE apenas la clienta pasa al paso de pago, ANTES de mostrar el QR
// y los datos bancarios. Así, si paga desde su banco y manda el comprobante directo por WhatsApp sin volver a la web,
// su pedido ya figura en la agenda. El id queda en memoria y en sessionStorage: si la página se recarga al volver
// del banco se muestra el mismo paso de pago, y si sube el comprobante o toca WhatsApp se usa la MISMA reserva
// (nunca se crea otra). Si cambia día/hora/servicio y vuelve a avanzar, se reemplaza la pre-reserva anterior
// (solo si sigue pendiente y sin comprobante) para no duplicar ni dejar horarios bloqueados de más.
const CLAVE_PRERESERVA = 'tania.prereserva';
const PRERESERVA_VIGENTE_MS = 36 * 3600 * 1000;
let prereservaMem = null;

function codigoReserva(id) {
  return String(id || '').replace(/-/g, '').slice(0, 8).toUpperCase();
}
function leerPrereserva() {
  if (prereservaMem) return prereservaMem;
  try { prereservaMem = JSON.parse(sessionStorage.getItem(CLAVE_PRERESERVA) || 'null'); } catch { prereservaMem = null; }
  if (prereservaMem && (!prereservaMem.id || (prereservaMem.creado && Date.now() - prereservaMem.creado > PRERESERVA_VIGENTE_MS))) prereservaMem = null;
  return prereservaMem;
}
function guardarPrereserva(obj) {
  prereservaMem = obj;
  try { sessionStorage.setItem(CLAVE_PRERESERVA, JSON.stringify(obj)); } catch { /* sin almacenamiento */ }
}
function borrarPrereserva() {
  prereservaMem = null;
  try { sessionStorage.removeItem(CLAVE_PRERESERVA); } catch { /* sin almacenamiento */ }
}
function avisoPrereserva(codigo, resumen) {
  return '<div class="prereserva-aviso" role="status">'
    + '<p><strong>✅ Tu turno ya quedó pre-reservado en la agenda.</strong></p>'
    + '<p>Código de reserva: <strong class="prereserva-codigo">' + esc(codigo) + '</strong>' + (resumen ? '<br>' + esc(resumen) : '') + '</p>'
    + '<p>Después de pagar desde tu banco, <strong>subí el comprobante aquí abajo</strong> o <strong>envialo por WhatsApp</strong> indicando tu nombre o tu código. No hace falta que vuelvas si ya lo enviaste por WhatsApp: tu reserva ya figura registrada y Tania la confirma cuando reciba el comprobante.</p>'
    + '</div>';
}
// Si la clienta cambió datos y vuelve a avanzar: se cancela la pre-reserva anterior solo si sigue pendiente y sin comprobante.
async function reemplazarPrereservaAnterior(previa) {
  try {
    const info = await rpc('turno_cliente', { p_id: previa.id });
    if (!info || info.ok === false) return false;
    if (info.estado !== 'pendiente' && info.estado !== 'borrador') return false; // ya aprobada/cancelada por Tania: no se toca
    let pago = null;
    try { pago = await rpc('datos_pago_reserva', { p_id: previa.id }); } catch { pago = null; }
    if (pago && ['enviado', 'verificado'].includes(pago.comprobante_estado)) return false; // ya mandó comprobante: queda como está
    const c = await rpc('turno_cliente_responder', { p_id: previa.id, p_accion: 'cancelar' });
    return !!(c && c.ok !== false);
  } catch (err) {
    console.info('No se pudo reemplazar la pre-reserva anterior.', err);
    return false;
  }
}
// Al volver del banco (recarga de la página): se vuelve a mostrar el paso de pago de la MISMA reserva.
async function restaurarPrereserva() {
  if (/[?&](comprobante|turno)=/.test(location.search)) return;
  const p = leerPrereserva();
  if (!p || !p.id || $('#dlg-reserva').open) return;
  let pago = null;
  try { pago = await rpc('datos_pago_reserva', { p_id: p.id }); } catch { return; }
  if (!pago || pago.ok === false) { borrarPrereserva(); return; }
  if ($('#dlg-reserva').open) return;
  abrirDialogo($('#dlg-reserva'));
  mostrarReservaOk({ registrada: true, url: p.url || '#', resumen: p.resumen, id: p.id, texto: p.texto || '', borrador: p.pasoPago !== false, codigo: p.codigo || codigoReserva(p.id) });
}

async function enviarReserva(e) {
  e.preventDefault();
  const f = e.target;
  const datos = reservas[f.servicio.value];
  const errores = [];
  const chequear = (el, ok, msg) => { marcar(el, !ok); if (el === f.hora) $('#r-horas-chips').classList.toggle('campo-invalido', !ok); if (!ok) errores.push({ el, msg }); };
  chequear(f.servicio, !!datos, 'Elegí un servicio.');
  chequear(f.nombre, f.nombre.value.trim().length >= 3, 'Escribí tu nombre y apellido.');
  chequear(f.telefono, telefonoValido(f.telefono.value), 'Escribí un teléfono válido (ej: 0981 123 456).');
  chequear(f.fecha, !!f.fecha.value && f.fecha.value >= f.fecha.min, 'Elegí una fecha a partir de hoy.');
  chequear(f.hora, !!f.hora.value, 'Elegí un horario (o "a coordinar").');
  if (datos && datos.sena) chequear(f.acepto, f.acepto.checked, 'Para continuar, aceptá la política de reserva.');
  if (errores.length) {
    $('#r-error').textContent = errores.map((x) => x.msg).join(' ');
    const foco = errores[0].el === f.hora && f.classList.contains('con-chips') ? ($('#r-horas-lista .hora-boton:not([disabled])') || $('#r-dias-tira-lista .dia-celda:not([disabled])')) : errores[0].el;
    if (foco) foco.focus();
    return;
  }
  $('#r-error').textContent = '';

  const [a, m, d] = f.fecha.value.split('-').map(Number);
  const fecha = new Date(a, m - 1, d);
  const fechaTexto = `${DIAS_ES[fecha.getDay()]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a}`;
  const opcionHora = f.hora.selectedOptions[0];
  const aCoordinar = f.hora.value === 'a coordinar';
  const horaLocal = aCoordinar ? '' : (opcionHora && opcionHora.dataset.hora) || f.hora.value;
  const horaTexto = aCoordinar ? 'A coordinar' : `${horaLocal} hs`;
  const extra = esFueraDeHorario();
  const totales = calcularTotal();
  const detallePayload = grupoPersonas.length
    ? grupoPersonas.map((it) => ({ servicio_id: it.servicio_id, cantidad: Math.max(1, Math.min(500, Number(it.cantidad) || 1)), ondas: !!it.ondas }))
    : null;
  const personas = detallePayload
    ? (totales ? totales.personas : detallePayload.reduce((a, x) => a + x.cantidad, 0))
    : (!$('#r-personas-campo').hidden && f.personas.value ? Number(f.personas.value) : null);
  const ondas = detallePayload ? detallePayload.some((x) => x.ondas) : (!$('#r-ondas-campo').hidden && f.ondas.checked);
  let servicio = detallePayload && totales && totales.items
    ? `${totales.personas} personas: ` + totales.items.map((it) => `${it.cantidad > 1 ? it.cantidad + '× ' : ''}${it.nombre}${it.ondas ? ' + peinado' : ''}`).join(' + ')
    : datos.nombre;
  if (f.tocado.checked) servicio += ' + Añadir Tocado Exclusivo';
  if (!detallePayload && ondas) servicio += ' + Peinado en ondas';

  const lineas = [
    '📱 *--- NUEVA SOLICITUD WEB ---*',
    `👤 *Cliente:* ${f.nombre.value.trim()}`,
    `📞 *Teléfono:* ${f.telefono.value.trim()}`,
    `💅 *Servicio:* ${servicio}`,
  ];
  if (detallePayload && totales && totales.items) {
    totales.items.forEach((it) => lineas.push(`   • ${it.cantidad}× ${it.nombre}${it.ondas ? ' + Peinado en ondas' : ''} (${fmtDuracion(it.duracion)}) — ${gs(it.subtotal)}`));
  } else if (datos.precio) {
    lineas.push(`💰 *Valor de Referencia:* ${datos.precio}`);
  }
  lineas.push(`📅 *Fecha preferida:* ${fechaTexto}`);
  lineas.push(`🕒 *Horario preferido:* ${horaTexto}${totales && totales.duracion ? ` (${fmtDuracion(totales.duracion)})` : ''}`);
  if (personas && personas > 1) lineas.push(`👥 *Personas:* ${personas}`);
  if (!detallePayload && ondas) lineas.push(`💇‍♀️ *Peinado en ondas (rulos):* + ${gs(ONDAS_GS())}`);
  if (extra && totales) lineas.push(`⚠️ *Domingo / feriado / fuera de horario:* + ${gs(RECARGO_GS())}`);
  if (totales && totales.base && (detallePayload || (personas && personas > 1) || totales.ondas || totales.recargo)) lineas.push(`🧾 *Total${totales.desde ? ' estimado' : ''}:* ${gs(totales.total)}`);
  if (f.notas.value.trim()) lineas.push(`📝 *Comentarios:* ${f.notas.value.trim()}`);
  const senaTxt = totales && totales.sena && (detallePayload || (personas && personas > 1)) ? gs(totales.sena) : datos.sena;
  if (datos.sena) {
    const pago = f.pago.value === 'total' ? `Total (${totales && totales.base && (detallePayload || (personas && personas > 1) || totales.ondas || totales.recargo) ? gs(totales.total) : datos.precio || 'a confirmar'})` : `Solo la seña (${senaTxt})`;
    lineas.push(`💳 *Forma de reserva:* ${pago}`);
  }
  lineas.push(datos.sena ? `✅ *Acepta política de seña previa (${senaTxt}).*` : '✅ *Consultas y diseño personalizado (Sin seña previa).*');
  lineas.push('*---------------------------------------*');
  lineas.push(`¡Hola Tania! Me contacto porque quisiera ${datos.accion}, por favor.`);
  // api.whatsapp.com directo: la redirección de wa.me rompe los emojis del texto.
  const url = `https://api.whatsapp.com/send?phone=${catalogo.negocio.whatsapp}&text=${encodeURIComponent(lineas.join('\n'))}`;
  const resumen = `${servicio} · ${fechaTexto} · ${horaTexto}`;

  // Trampa para robots: si el campo oculto viene completo, se finge éxito y no se registra nada.
  if (f.sitio_web.value) { mostrarReservaOk({ registrada: true, url, resumen }); return; }

  if (!modoSupabase) { mostrarReservaOk({ registrada: false, url, resumen, abrir: true }); return; }

  const detNotas = detallePayload && totales && totales.items
    ? 'Detalle: ' + totales.items.map((it) => `${it.cantidad}x ${it.nombre}${it.ondas ? ' + peinado' : ''}`).join(', ') + '.'
    : '';
  const notas = [f.tocado.checked ? 'Quiere añadir Tocado Exclusivo.' : '', !detallePayload && ondas ? 'Peinado en ondas (rulos).' : '', detNotas, f.notas.value.trim()].filter(Boolean).join(' ');
  const args = {
    p_servicio: datos.id,
    p_nombre: f.nombre.value.trim(),
    p_telefono: f.telefono.value.trim(),
    p_email: null,   // las reservas de turno no piden email (solo la inscripción a la academia)
    p_notas: notas || null,
    p_pago: f.pago.value === 'total' && datos.sena ? 'total' : 'sena',
    p_borrador: false,   // se guarda como PENDIENTE ya, antes de mostrar el QR: aparece en la agenda aunque la clienta no vuelva (t203u)
    p_personas: personas,
    p_fecha_preferida: f.fecha.value,
    p_hora_preferida: aCoordinar ? 'a coordinar' : horaLocal,
  };
  if (ondas) args.p_ondas = true;
  if (detallePayload) args.p_detalle_personas = detallePayload;
  if (!aCoordinar) {
    args.p_inicio = datos.usaTurno ? f.hora.value : `${f.fecha.value}T${horaLocal}:00${desfaseZona(catalogo.negocio.zonaHoraria || 'Etc/GMT+3', f.fecha.value)}`;
  }
  const boton = $('#r-enviar');
  boton.disabled = true;
  $('#r-enviar-texto').textContent = 'Enviando…';
  const huella = JSON.stringify(args);
  const previa = leerPrereserva();
  try {
    let r;
    if (previa && previa.id && previa.huella === huella) {
      // Mismos datos que la pre-reserva ya guardada (volvió atrás, recargó o tocó enviar otra vez): se reutiliza, sin duplicar.
      let sigue = null;
      try { sigue = await rpc('datos_pago_reserva', { p_id: previa.id }); } catch { sigue = null; }
      let estado = null;
      try { estado = await rpc('turno_cliente', { p_id: previa.id }); } catch { estado = null; }
      const cancelada = !!(estado && estado.ok && ['cancelada', 'rechazada'].includes(estado.estado));
      if (!cancelada && (!sigue || sigue.ok !== false)) r = { ok: true, id: previa.id, estado: 'pendiente', reutilizada: true };
    }
    if (!r) {
      if (previa && previa.id && previa.huella !== huella) await reemplazarPrereservaAnterior(previa);
      try { r = await rpc('crear_reserva', args); }
      catch (errRpc) {
        if (args.p_detalle_personas) { const { p_detalle_personas, ...sinDet } = args; r = await rpc('crear_reserva', sinDet); }
        else throw errRpc;
      }
      if (!r || r.ok === false) throw Object.assign(new Error('reserva'), { codigo: (r && r.error) || 'ERROR' });
    }
    const codigo = codigoReserva(r.id);
    const texto = lineas.slice(0, -1).concat(['🔖 *Código de reserva:* ' + codigo], lineas.slice(-1)).join('\n');
    const urlFinal = 'https://api.whatsapp.com/send?phone=' + catalogo.negocio.whatsapp + '&text=' + encodeURIComponent(texto);
    guardarPrereserva({ id: r.id, codigo, huella, resumen, texto, url: urlFinal, pasoPago: !!datos.sena || r.estado === 'borrador', creado: (previa && previa.id === r.id && previa.creado) || Date.now() });
    // Con seña hay paso de pago (QR): se muestra el aviso de pre-reserva. La reserva ya está pendiente en la agenda.
    mostrarReservaOk({ registrada: true, url: urlFinal, resumen, id: r.id, texto, borrador: !!datos.sena || r.estado === 'borrador', codigo });
  } catch (err) {
    const msg = MENSAJES_ERROR[err.codigo];
    if (msg) {
      $('#r-error').textContent = msg;
      if (err.codigo === 'HORARIO_NO_DISPONIBLE' || err.codigo === 'FECHA_PASADA') { marcar(f.hora, true); generarHoras(); f.hora.focus(); }
    } else if (err.codigo === 'DEMASIADAS_SOLICITUDES') {
      aviso('Ya recibimos varias solicitudes desde este teléfono. Te abrimos WhatsApp para hablar directo con Tania.');
      mostrarReservaOk({ registrada: false, url, resumen, abrir: false, limite: true });
    } else {
      // Sin conexión con Supabase u otro problema: la solicitud sigue por WhatsApp.
      console.info('No se pudo registrar la reserva en línea; se ofrece WhatsApp.', err.codigo || err);
      aviso('No pudimos registrar la solicitud en línea. Enviala por WhatsApp, por favor.');
      mostrarReservaOk({ registrada: false, url, resumen, abrir: false });
    }
  } finally {
    boton.disabled = false;
    aplicarModoReserva();
  }
}

function prepararReserva() {
  const f = $('#form-reserva');
  $('#r-servicio').addEventListener('change', actualizarServicio);
  $('#r-fecha').addEventListener('change', generarHoras);
  $('#r-hora').addEventListener('change', () => { actualizarAvisoExtra(); refrescarHoras(); });
  $('#r-fecha').addEventListener('change', marcarDiaElegido);
  $('#r-ondas').addEventListener('change', () => { actualizarTotal(); refrescarDisponibilidadPorDuracion(); });
  $('#r-grupo-activar').addEventListener('click', () => {
    const datos = reservas[$('#r-servicio').value];
    if (!datos || datos.categoria !== 'maquillaje') return;
    grupoPersonas = [
      { servicio_id: datos.id, cantidad: 1, ondas: $('#r-ondas').checked },
      { servicio_id: datos.id, cantidad: 1, ondas: false },
    ];
    renderGrupoPersonas();
    actualizarTotal();
    refrescarDisponibilidadPorDuracion();
  });
  $('#r-grupo-mas').addEventListener('click', () => {
    const datos = reservas[$('#r-servicio').value];
    const baseId = (grupoPersonas[grupoPersonas.length - 1] && grupoPersonas[grupoPersonas.length - 1].servicio_id) || (datos && datos.id);
    grupoPersonas.push({ servicio_id: baseId, cantidad: 1, ondas: false });
    renderGrupoPersonas();
    actualizarTotal();
    refrescarDisponibilidadPorDuracion();
  });
  $('#r-grupo-lista').addEventListener('click', (e) => {
    const rb = e.target.closest('[data-grecalc]');
    if (rb) {
      const i = Number(rb.dataset.grecalc);
      const inp = $(`[data-gcant="${i}"]`, $('#r-grupo-lista'));
      if (grupoPersonas[i]) grupoPersonas[i].cantidad = Math.max(1, Math.min(500, Number(inp && inp.value) || 1));
      renderGrupoPersonas();
      actualizarTotal();
      refrescarDisponibilidadPorDuracion();
      const tt = calcularTotal();
      aviso(`✓ Recalculado: ${tt.personas} persona${tt.personas > 1 ? 's' : ''} · ${fmtDuracion(tt.duracion)} · ${gs(tt.total)}`);
      return;
    }
    const b = e.target.closest('[data-gdel]');
    if (!b) return;
    const idx = Number(b.dataset.gdel);
    grupoPersonas.splice(idx, 1);
    if (grupoPersonas.length === 1 && (Number(grupoPersonas[0].cantidad) || 1) === 1) {
      $('#r-servicio').value = grupoPersonas[0].servicio_id;
      $('#r-ondas').checked = !!grupoPersonas[0].ondas;
      grupoPersonas = [];
    }
    renderGrupoPersonas();
    actualizarTotal();
    refrescarDisponibilidadPorDuracion();
  });
  const onGrupoCambio = (e) => {
    const el = e.target;
    if (el.dataset.gsvc !== undefined) {
      const i = Number(el.dataset.gsvc);
      if (grupoPersonas[i]) grupoPersonas[i].servicio_id = el.value;
      if (i === 0) $('#r-servicio').value = el.value;
    } else if (el.dataset.gcant !== undefined) {
      const i = Number(el.dataset.gcant);
      if (grupoPersonas[i]) grupoPersonas[i].cantidad = Math.max(1, Math.min(500, Number(el.value) || 1));
    } else if (el.dataset.gondas !== undefined) {
      const i = Number(el.dataset.gondas);
      if (grupoPersonas[i]) grupoPersonas[i].ondas = !!el.checked;
    } else return;
    renderGrupoPersonas();
    actualizarTotal();
    refrescarDisponibilidadPorDuracion();
  };
  $('#r-grupo-lista').addEventListener('change', onGrupoCambio);
  $('#r-grupo-lista').addEventListener('input', (e) => {
    if (e.target.dataset.gcant === undefined) return;
    const i = Number(e.target.dataset.gcant);
    const v = Math.max(1, Math.min(500, Number(e.target.value) || 1));
    if (grupoPersonas[i]) grupoPersonas[i].cantidad = v;
    const itemEl = e.target.closest('.grupo-item');
    const subEl = itemEl && itemEl.querySelector('.grupo-item-sub');
    const topSp = itemEl && itemEl.querySelector('.grupo-item-top span');
    const d = reservas[grupoPersonas[i].servicio_id];
    const pUnit = numGs(d && d.precio);
    const dur = v * (grupoPersonas[i].ondas ? 60 : 30);
    if (subEl) subEl.textContent = `${fmtDuracion(dur)} · ${gs(v * (pUnit + (grupoPersonas[i].ondas ? ONDAS_GS() : 0)))}`;
    if (topSp) topSp.textContent = v > 1 ? `Grupo ${i + 1} (${v} personas)` : `Persona ${i + 1}`;
    actualizarTotal();
    refrescarDisponibilidadPorDuracion();
  });
  $('#r-dias-tira-lista').addEventListener('click', (e) => {
    const b = e.target.closest('.mes-nav[data-mes]');
    if (!b || b.disabled) return;
    mesVisible = b.dataset.mes;
    pintarTiraDias(reservas[$('#r-servicio').value]);
  });
  new MutationObserver(refrescarHoras).observe($('#r-hora'), { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  $('#r-horas-lista').addEventListener('click', (e) => {
    const b = e.target.closest('.hora-boton[data-valor]');
    if (!b) return;
    const sel = $('#r-hora');
    sel.value = b.dataset.valor;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    $('#r-horas-chips').classList.remove('campo-invalido');
  });
  f.addEventListener('submit', enviarReserva);
  // Tiempo real: si otra persona reserva o Tania agenda un turno/clase, los horarios se actualizan solos.
  escucharOcupacion((origen) => {
    // Un aviso en tiempo real (p. ej. Tania cargó o cambió un curso de un día) vuelve a leer el catálogo; al volver a la pestaña, si pasó más de 1 minuto.
    if (modoSupabase && (origen === 'tiempo-real' ? Date.now() - ultimaLectura > 4000 : origen === 'visible' && Date.now() - ultimaLectura > 60000)) actualizarDesdeSupabase();
    const datos = reservas && reservas[$('#r-servicio').value];
    if (!modoSupabase || !datos || !datos.usaTurno) return;
    cacheDias.clear();
    if ($('#r-fecha').value) generarHorasLibres(datos, true);
  });
  const limpiar = (e) => {
    if (e.target.getAttribute('aria-invalid') === 'true') marcar(e.target, false);
    if (!$$('[aria-invalid="true"]', f).length) $('#r-error').textContent = '';
  };
  f.addEventListener('input', limpiar);
  f.addEventListener('change', limpiar);
}

// ------------------------------------------------------------------
// Compartir (con manejo de cancelación y respaldo de copiar enlace)
// ------------------------------------------------------------------
async function compartir(ancla) {
  // WhatsApp no arma bien la portada si el enlace lleva #; usamos ?ir= y al abrir se convierte en el ancla.
  const base = location.origin + location.pathname;
  const url = ancla ? `${base}?ir=${encodeURIComponent(ancla)}` : base;
  const datos = { title: 'Tania Sanabria · Makeup Studio Professional', url };
  if (navigator.share) {
    try {
      await navigator.share(datos);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return; // la persona canceló
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    aviso('¡Enlace copiado! Ya podés pegarlo en WhatsApp o Instagram.');
  } catch {
    window.prompt('Copiá este enlace:', url);
  }
}

// ------------------------------------------------------------------
// Menú móvil, galería por álbumes y delegación de clics
// ------------------------------------------------------------------
// ------------------------------------------------------------------
// Vistas por categoría (#maquillaje, #academia/curso-x, #galeria/social…):
// cada botón del menú abre una sección exclusiva; el botón "atrás" y los enlaces directos funcionan.
// Sin JS (o para buscadores) todo el contenido sigue en la página.
// ------------------------------------------------------------------
let vistaActual = null;
const TITULO_BASE = document.title;

function vistasDisponibles() {
  return new Set($$('[data-vista]').flatMap((el) => el.dataset.vista.split(/\s+/)));
}

function mostrarVista(vista, { sub = '', album = '', arriba = true } = {}) {
  if (!vistasDisponibles().has(vista)) vista = 'inicio';
  const cambio = vista !== vistaActual;
  vistaActual = vista;
  document.documentElement.classList.add('vistas');
  for (const el of $$('[data-vista]')) {
    const activa = el.dataset.vista.split(/\s+/).includes(vista) && !(el.hidden && catalogo.categorias.some((c) => c.id === el.id));
    el.classList.toggle('activa', activa);
  }
  for (const a of $$('.menu-cat')) {
    const si = a.dataset.ir === vista;
    a.classList.toggle('activo', si);
    if (si) { a.setAttribute('aria-current', 'page'); a.scrollIntoView({ block: 'nearest', inline: 'center', behavior: cambio && vistaActual ? 'smooth' : 'auto' }); }
    else a.removeAttribute('aria-current');
  }
  // Subcategorías (filtro de tarjetas)
  const seccion = document.getElementById(vista);
  if (seccion && seccion.querySelector('.subcats')) {
    const valido = sub && seccion.querySelector(`#servicio-${CSS.escape(sub)}`);
    for (const l of $$('.subcat', seccion)) {
      const si = l.dataset.sub === (valido ? sub : '');
      l.classList.toggle('activa', si);
      if (si) { l.setAttribute('aria-current', 'true'); l.scrollIntoView({ block: 'nearest', inline: 'center' }); } else l.removeAttribute('aria-current');
    }
    for (const t of $$('.grilla > .tarjeta', seccion)) t.hidden = !!valido && t.id !== 'servicio-' + sub;
    seccion.querySelector('.grilla').classList.toggle('grilla-sola', !!valido);
    const perfBloque = seccion.querySelector('.perf-bloque'); if (perfBloque) perfBloque.hidden = !!valido;
  }
  const volviendoAlbumes = vista === 'galeria' && elegirAlbum(album, false);
  for (const t of $$('.tab[data-tab], #tab-mas')) {
    const si = t.dataset.tab === vista || (t.dataset.grupo || '').split(' ').includes(vista);
    t.classList.toggle('activo', si);
    if (si && t.tagName === 'A') t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
  }
  for (const l of $$('[data-ir-hoja]')) { if (l.dataset.irHoja === vista) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current'); }
  const etiqueta = $(`.menu-cat[data-ir="${CSS.escape(vista)}"] span`);
  document.title = vista === 'inicio' || !etiqueta ? TITULO_BASE : `${etiqueta.textContent} · Tania Sanabria Makeup Studio`;
  if (volviendoAlbumes) restaurarScrollIndiceAlbumes();
  else if (arriba && (cambio || sub || (vista === 'galeria' && album))) window.scrollTo({ top: 0, behavior: 'auto' });
  requestAnimationFrame(() => refrescarCarruseles());
}

function prepararMenu() {
  const hoja = $('#hoja-mas'), mas = $('#tab-mas');
  if (hoja && mas) {
    mas.addEventListener('click', () => { hoja.showModal(); mas.setAttribute('aria-expanded', 'true'); });
    hoja.addEventListener('close', () => mas.setAttribute('aria-expanded', 'false'));
    hoja.addEventListener('click', (e) => { if (e.target === hoja || e.target.closest('[data-cerrar-hoja], a, [data-chat]')) hoja.close(); });
  }
  $('#tabbar')?.addEventListener('click', (e) => {
    const t = e.target.closest('a.tab');
    if (t && location.hash.split('/')[0] === '#' + t.dataset.tab) { e.preventDefault(); if (location.hash !== '#' + t.dataset.tab) irAHashSinSalto('#' + t.dataset.tab); else window.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (t && !location.hash && t.dataset.tab === 'inicio') { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  });
  const cabecera = $('#cabecera');
  const observador = new IntersectionObserver(([en]) => cabecera.classList.toggle('compacta', !en.isIntersecting), { rootMargin: '-80px 0px 0px 0px' });
  observador.observe($('#inicio'));
  // Tocar la categoría en la que ya estás: vuelve arriba (y quita el filtro de subcategoría).
  $('#menu-cats').addEventListener('click', (e) => {
    const a = e.target.closest('.menu-cat');
    if (a && location.hash.split('/')[0] === '#' + a.dataset.ir) { e.preventDefault(); if (location.hash !== '#' + a.dataset.ir) irAHashSinSalto('#' + a.dataset.ir); else window.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (a && !location.hash && a.dataset.ir === 'inicio') { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  });
}

let albumAbierto = null;
let scrollIndiceAlbumes = 0;

function scrollSinAnimacion(y) {
  const html = document.documentElement;
  const previo = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';
  window.scrollTo(0, y);
  html.style.scrollBehavior = previo;
}

function restaurarScrollIndiceAlbumes() {
  const y = scrollIndiceAlbumes;
  scrollSinAnimacion(y);
  requestAnimationFrame(() => {
    scrollSinAnimacion(y);
    requestAnimationFrame(() => scrollSinAnimacion(y));
  });
}

function irAHashSinSalto(hash) {
  if (location.hash === hash) return;
  history.pushState(history.state, '', hash);
  atenderHash();
}

function elegirAlbum(id, actualizarUrl = true) {
  const panel = id ? $(`[data-album-panel="${CSS.escape(id)}"]`) : null;
  const volviendoAlIndice = !panel && !!albumAbierto;
  albumAbierto = panel ? id : null;
  const indice = $('[data-albumes-indice]');
  const volver = $('[data-albumes-volver]');
  if (indice) indice.hidden = !!panel;
  if (volver) volver.hidden = !panel;
  $$('[data-album-panel]').forEach((p) => { p.hidden = p !== panel; });
  if (actualizarUrl) {
    const dest = panel ? '#galeria/' + id : '#galeria';
    if (location.hash !== dest) history.replaceState(history.state, '', dest);
  }
  if (panel) refrescarCarruseles($('#galeria'));
  return volviendoAlIndice;
}

// Asistente virtual: se descarga recién al tocar el botón (no afecta la carga de la página).
const VERSION_JS = new URL(import.meta.url).search;
let chatModulo = null;
const cargarChat = () => (chatModulo ||= import('./chat.js' + VERSION_JS));
async function abrirAsistente(origen) {
  try {
    const m = await cargarChat();
    m.abrirChat({ catalogo: () => catalogo, abrirReserva, abrirDetalle }, origen);
  } catch (err) {
    console.warn('No se pudo abrir el asistente:', err);
    chatModulo = null;
    window.open(`https://wa.me/${catalogo.negocio.whatsapp}`, '_blank', 'noopener');
  }
}

function prepararClics() {
  // Precarga suave cuando el dedo o el mouse se acerca al botón del chat
  ['pointerenter', 'touchstart', 'focusin'].forEach((ev) => document.addEventListener(ev, (e) => {
    if (e.target.closest && e.target.closest('[data-chat]')) cargarChat().catch(() => { chatModulo = null; });
  }, { passive: true, capture: true }));
  // Guardar el scroll de las carpetas antes de que el enlace del álbum mueva la página.
  document.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('a.album-carpeta')) scrollIndiceAlbumes = window.scrollY;
  }, true);
  document.addEventListener('click', (e) => {
    const volverAlbumes = e.target.closest('a[href="#galeria"]');
    if (volverAlbumes && albumAbierto) { e.preventDefault(); irAHashSinSalto('#galeria'); return; }
    const asistente = e.target.closest('[data-chat]');
    if (asistente) { e.preventDefault(); abrirAsistente(asistente); return; }
    const reservar = e.target.closest('[data-reservar]');
    if (reservar) { e.preventDefault(); abrirReserva(reservar.dataset.reservar, reservar); return; }
    const detalle = e.target.closest('[data-detalle]');
    if (detalle) { e.preventDefault(); abrirDetalle(detalle.dataset.detalle, detalle); return; }
    const foto = e.target.closest('[data-lightbox]');
    if (foto) { e.preventDefault(); abrirVisor(foto.dataset.lightbox, Number(foto.dataset.indice), foto); return; }
    const comp = e.target.closest('[data-compartir]');
    if (comp) { e.preventDefault(); compartir(comp.dataset.compartir); return; }
    const dia = e.target.closest('.dia-chip[data-fecha], .dia-celda[data-fecha]');
    if (dia) { const campo = $('#r-fecha'); campo.value = dia.dataset.fecha; campo.dispatchEvent(new Event('change', { bubbles: true })); }
  });
}

// Enlaces viejos del sitio anterior (#modal-maq-novias, #cursos…) siguen funcionando.
const ENLACES_VIEJOS = {
  menu: 'inicio', neon: 'eventos', cursos: 'academia', biografia: 'sobre-tania', reserva: null,
  'modal-maq-social-general': 'maquillaje-social', 'modal-maq-social': 'maquillaje-alta-gama', 'modal-maq-aerografo': 'maquillaje-aerografo',
  'modal-maq-novias': 'maquillaje-novias', 'modal-maq-quince': 'maquillaje-quinceaneras', 'modal-maq-artistico-fx': 'maquillaje-artistico-fx',
  'modal-maq-delineado': 'maquillaje-delineados', 'modal-cejas': 'cejas', 'modal-trenzas': 'trenzas', 'modal-tocados': 'tocados',
  'modal-glitter': 'glitter-bar', 'modal-neon-party': 'neon-party', 'modal-glitter-neon': 'combo-glitter-neon', 'modal-caritas': 'caritas-pintadas',
  'modal-curso-auto': 'curso-automaquillaje', 'modal-curso-pro-inicial': 'curso-maquillador-inicial', 'modal-curso-pro-avanzado': 'curso-maquillador-avanzado',
  'modal-curso-vip': 'curso-maquillaje-artistico', 'modal-curso-foto': 'curso-fotografia-beauty',
};

function atenderHash() {
  let hash = decodeURIComponent(location.hash.slice(1));
  if (hash in ENLACES_VIEJOS) {
    const destino = ENLACES_VIEJOS[hash];
    if (!destino) { mostrarVista(vistaActual || 'inicio'); return; }
    hash = servicioPorId(destino) ? 'servicio-' + destino : destino;
    history.replaceState(null, '', '#' + hash);
  }
  if (!hash) { mostrarVista('inicio'); return; }
  // Enlace al asistente (p. ej. desde la página 404)
  if (hash === 'chat') { history.replaceState(null, '', location.pathname + location.search); mostrarVista(vistaActual || 'inicio', { arriba: false }); abrirAsistente(); return; }
  // Enlace directo a un servicio o curso (botón "Compartir"): abre su categoría y su ficha.
  const directo = hash.match(/^(?:servicio|curso)-(.+)$/);
  if (directo) {
    const s = servicioPorId(directo[1]);
    if (s) {
      mostrarVista(s.categoria);
      document.getElementById('servicio-' + directo[1])?.scrollIntoView({ block: 'center' });
      if (!$('#dlg-detalle').open) abrirDetalle(directo[1]);
      return;
    }
  }
  const [vista, sub] = hash.split('/');
  if (vistasDisponibles().has(vista)) { mostrarVista(vista, vista === 'galeria' ? { album: sub } : { sub }); return; }
  // Cualquier otro ancla: se muestra la vista que la contiene.
  const el = document.getElementById(hash);
  const contenedor = el && el.closest('[data-vista]');
  if (contenedor) {
    mostrarVista(contenedor.dataset.vista.split(/\s+/)[0], { arriba: false });
    el.scrollIntoView();
  } else if (!vistaActual) mostrarVista('inicio');
}

// ------------------------------------------------------------------
// Datos en vivo desde Supabase (lo que Tania cambia en /admin/)
// ------------------------------------------------------------------
function refrescarContenido(previo) {
  // Secciones por categoría: solo se reemplazan si cambió algo visible.
  for (const cat of catalogo.categorias) {
    const el = document.getElementById(cat.id);
    if (!el) continue;
    const nuevo = seccionCategoria(cat, catalogo.servicios, manifiesto);
    if (nuevo !== seccionCategoria(cat, previo.catalogo.servicios, previo.manifiesto)) {
      const plantilla = document.createElement('template');
      plantilla.innerHTML = nuevo.trim();
      el.replaceWith(plantilla.content.firstElementChild);
    }
    const hay = catalogo.servicios.some((s) => s.categoria === cat.id);
    document.getElementById(cat.id).hidden = !hay;
    document.querySelectorAll(`.acceso[href="#${cat.id}"]`).forEach((a) => { a.hidden = !hay; });
  }
  const galeria = galeriaPrincipal(catalogo.galerias, manifiesto);
  if (galeria !== galeriaPrincipal(previo.catalogo.galerias, previo.manifiesto)) $('#galeria-contenido').innerHTML = galeria;
  const dest = seccionDestacados(catalogo.galerias, manifiesto);
  if (dest !== seccionDestacados(previo.catalogo.galerias, previo.manifiesto) && $('#destacados') && dest) {
    const t = document.createElement('template'); t.innerHTML = dest.trim(); $('#destacados').replaceWith(t.content.firstElementChild);
  }
  const sel = $('#r-servicio');
  const opciones = opcionesServicio(catalogo.categorias, catalogo.servicios);
  if (opciones !== opcionesServicio(previo.catalogo.categorias, previo.catalogo.servicios)) {
    const valor = sel.value;
    sel.innerHTML = opciones;
    if (reservas[valor]) sel.value = valor;
  }
  // Textos del negocio editables desde el panel
  $$('[data-texto]').forEach((el) => { const t = catalogo.negocio[el.dataset.texto]; if (t && el.textContent !== t) el.textContent = t; });
  const viejo = previo.catalogo.negocio.whatsapp;
  const nuevoWa = catalogo.negocio.whatsapp;
  if (nuevoWa && viejo !== nuevoWa) {
    $$(`a[href*="wa.me/${viejo}"]`).forEach((a) => { a.href = a.href.replace(viejo, nuevoWa); });
  }
}

function subActual() {
  const [v, sub] = decodeURIComponent(location.hash.slice(1)).split('/');
  return v === 'galeria' ? { album: sub } : { sub };
}

let ultimaLectura = 0;
async function actualizarDesdeSupabase() {
  if (!supabaseActivo()) return;
  ultimaLectura = Date.now();
  try {
    const previo = { catalogo, manifiesto };
    const r = await cargarDesdeSupabase(catalogo, manifiesto);
    catalogo = r.catalogo;
    manifiesto = r.manifiesto;
    reservas = indiceReservas(catalogo.servicios);
    modoSupabase = true;
    refrescarContenido(previo);
    document.documentElement.classList.add('datos-en-vivo');
    iniciarCarruseles();
    if (!document.querySelector('dialog[open]')) { const v = vistaActual; vistaActual = null; mostrarVista(v || 'inicio', { arriba: false, ...subActual() }); }
    // Enlace directo a un curso o servicio que solo existe en Supabase (p. ej. un curso nuevo cargado por Tania).
    if (/^#(?:servicio|curso)-/.test(location.hash) && !$('#dlg-detalle').open && !document.querySelector('dialog[open]')) atenderHash();
    // Si la clienta ya tenía el formulario abierto, se actualizan los horarios.
    if ($('#dlg-reserva').open) { aplicarModoReserva(); generarHoras(); }
  } catch (err) {
    console.info('Se usan los datos embebidos (Supabase no disponible).', err.codigo || err);
  }
}

async function iniciar() {
  catalogo = cargarCatalogo();
  manifiesto = cargarManifiestoFotos();
  reservas = indiceReservas(catalogo.servicios);
  prepararDialogos();
  prepararVisor();
  prepararReserva();
  prepararMenu();
  prepararClics();
  iniciarCarruseles();
  const paramsIr = new URLSearchParams(location.search);
  const ir = paramsIr.get('ir');
  if (ir) {
    paramsIr.delete('ir');
    const resto = paramsIr.toString();
    history.replaceState(null, '', location.pathname + (resto ? '?' + resto : '') + '#' + ir);
  }
  atenderHash();
  window.addEventListener('hashchange', atenderHash);
  document.documentElement.classList.add('js-listo');
  actualizarDesdeSupabase();
  if (/[?&]comprobante=/.test(location.search)) import('./comprobante.js?v=20261210a').then((m) => m.abrirDesdeEnlace(catalogo.negocio && catalogo.negocio.whatsapp)).catch(() => {});
  else restaurarPrereserva().catch(() => {});
}

iniciar().catch((err) => {
  // Si algo falla, el sitio sigue mostrando todo el contenido estático y los enlaces de WhatsApp.
  console.warn('No se pudo iniciar la interacción del sitio:', err);
});
