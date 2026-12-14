// 2026-12-14 · La alumna pide otra fecha para UNA de sus clases. Tania la aprueba, propone otro día o la rechaza desde la agenda.
// Usa funciones del servidor que solo ven lo suyo. Si la migración todavía no está aplicada, la sección no aparece.
const A = () => window.AULA_PEDIDO;
const esc = (v) => A().esc(v);
const fl = (d) => A().fechaLarga(d);
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Asuncion' });
let clases = [], pedidos = [], falta = false, cargando = false;

const faltaFn = (e) => !!e && /PGRST202|42883|Could not find the function|does not exist|schema cache/i.test((e.code || '') + ' ' + (e.message || ''));
const ERR = {
  NO_ES_TUYA: 'Esa clase no es tuya.', CLASE_NO_EXISTE: 'No encontré esa clase.', HORARIO_NO_DISPONIBLE: 'Ese horario ya no está libre. Elegí otro.',
  YA_HAY_PEDIDO: 'Ya tenés un pedido pendiente para esa clase.', DEMASIADOS_PEDIDOS: 'Ya tenés 3 pedidos pendientes. Esperá la respuesta de Tania.',
  CLASE_YA_RECUPERADA: 'Esa clase ya fue recuperada.', PEDIDO_NO_EXISTE: 'Ese pedido ya no está pendiente.',
};
const errTxt = (e) => { const m = String((e && e.message) || ''); for (const k in ERR) if (m.includes(k)) return ERR[k]; return 'No se pudo enviar. Revisá tu conexión y probá de nuevo.'; };

async function cargar() {
  if (cargando || !A()) return; cargando = true;
  try {
    const [c, s] = await Promise.all([A().rpc('aula_mis_clases_para_pedido'), A().rpc('aula_mis_solicitudes')]);
    if (c.error || s.error) { falta = faltaFn(c.error) || faltaFn(s.error); if (falta) { clases = []; pedidos = []; } return; }
    falta = false; clases = c.data || []; pedidos = s.data || [];
  } finally { cargando = false; }
}

function estadoPedido(p) {
  if (p.estado === 'pendiente') return '<span class="etiqueta ambar">Pendiente de aprobación</span> Pediste el ' + esc(fl(p.fecha_pedida)) + ' · ' + esc(p.hora_pedida) + ' a ' + esc(p.hora_fin_pedida) + ' hs';
  if (p.estado === 'aprobada') return '<span class="etiqueta verde">Aprobada para el ' + esc(fl(p.fecha_final)) + '</span> ' + esc(p.hora_final) + ' a ' + esc(p.hora_fin_final) + ' hs';
  if (p.estado === 'propuesta') return '<span class="etiqueta verde">Tania propuso el ' + esc(fl(p.fecha_final)) + '</span> ' + esc(p.hora_final) + ' a ' + esc(p.hora_fin_final) + ' hs' + (p.fecha_pedida !== p.fecha_final || p.hora_pedida !== p.hora_final ? ' <span class="chico suave">(habías pedido el ' + esc(fl(p.fecha_pedida)) + ' ' + esc(p.hora_pedida) + ')</span>' : '');
  if (p.estado === 'rechazada') return '<span class="etiqueta">No se pudo cambiar</span> Pediste el ' + esc(fl(p.fecha_pedida)) + (p.respuesta ? '<br><span class="chico">Tania: ' + esc(p.respuesta) + '</span>' : '') + '<br><span class="chico suave">Escribile a la profe para acordar otro día.</span>';
  return '';
}
const ultimoPedido = (c) => pedidos.find((p) => p.inscripcion_id === c.inscripcion_id && p.fecha_original === c.fecha && p.estado !== 'cancelada');

function seccion() {
  if (falta || !clases.length) return '';
  const h = hoy();
  const vis = pedidos.filter((p) => p.estado !== 'cancelada').slice(0, 6);
  const filas = clases.map((c) => {
    const p = ultimoPedido(c);
    const pasada = c.fecha < h;
    const pend = p && p.estado === 'pendiente';
    let est = '';
    if (c.recup_estado === 'reagendada') est = '<small>🔁 Reagendada al ' + esc(fl(c.recup_fecha)) + ' ' + esc(c.recup_hora || '') + '</small>';
    else if (c.recup_estado === 'ausente') est = '<small>Faltaste · pendiente de recuperar</small>';
    const puede = !pend && c.recup_estado !== 'reagendada';
    return '<div class="pedido-clase"><div><b>' + esc(c.curso_nombre) + (c.clase_nro ? ' · clase ' + c.clase_nro : '') + '</b><small>' + esc(fl(c.fecha)) + ' · ' + esc(c.hora) + ' a ' + esc(c.hora_fin) + ' hs' + (pasada ? ' · ya pasó' : '') + '</small>' + est + '</div>'
      + (puede ? '<button type="button" class="btn btn-borde btn-chico" data-pedir="' + esc(c.inscripcion_id) + '|' + esc(c.fecha) + '">Pedir otra fecha</button>' : pend ? '<button type="button" class="btn btn-borde btn-chico" data-cancelar="' + esc(p.id) + '">Cancelar pedido</button>' : '') + '</div>';
  }).join('');
  return '<section class="pedido-sec"><h2>🔁 Cambiar una clase de día</h2><p class="chico suave">Si no podés venir a una clase (o faltaste), pedí otra fecha. Solo se muestran horarios en los que la profe está libre. Tania confirma el cambio.</p>'
    + (vis.length ? '<div class="pedido-estados">' + vis.map((p) => '<p><b>' + esc(p.curso_nombre) + '</b> · clase del ' + esc(fl(p.fecha_original)) + '<br>' + estadoPedido(p) + '</p>').join('') + '</div>' : '')
    + '<details class="pedido-lista"><summary>Ver mis clases y pedir otra fecha</summary>' + filas + '</details></section>';
}

async function pintarSeccion() {
  const c = document.getElementById('pedido-sala'); if (!c) return;
  await cargar();
  const el = document.getElementById('pedido-sala'); if (el) el.innerHTML = seccion();
}

let dlg = null;
function dialogo() {
  if (dlg) return dlg;
  dlg = document.createElement('dialog'); dlg.className = 'modal-edicion pedido-dlg'; document.body.appendChild(dlg); return dlg;
}
function cerrar() { if (dlg && dlg.open) dlg.close(); }

async function abrirPedido(clave) {
  const [insc, f] = clave.split('|');
  const c = clases.find((x) => x.inscripcion_id === insc && x.fecha === f); if (!c) return;
  const d = dialogo();
  d.innerHTML = '<h2>Pedir otra fecha</h2><p><b>' + esc(c.curso_nombre) + (c.clase_nro ? ' · clase ' + c.clase_nro : '') + '</b><br>Clase del ' + esc(fl(c.fecha)) + ' · ' + esc(c.hora) + ' a ' + esc(c.hora_fin) + ' hs</p><p class="chico suave">Cargando los días libres…</p>';
  if (!d.open) d.showModal();
  const r = await A().rpc('aula_dias_libres_pedido', { p_inscripcion: insc, p_fecha_original: f });
  if (r.error) { d.innerHTML = '<h2>Pedir otra fecha</h2><p>' + esc(faltaFn(r.error) ? 'Esta opción todavía no está activada. Escribile a la profe.' : errTxt(r.error)) + '</p><button class="btn btn-borde" data-cerrar>Cerrar</button>'; return; }
  const dias = r.data || [];
  d.innerHTML = '<h2>Pedir otra fecha</h2><p><b>' + esc(c.curso_nombre) + (c.clase_nro ? ' · clase ' + c.clase_nro : '') + '</b><br>Clase del ' + esc(fl(c.fecha)) + ' · ' + esc(c.hora) + ' a ' + esc(c.hora_fin) + ' hs</p>'
    + (dias.length ? '<p class="chico">Elegí un día. Solo aparecen días con horarios libres.</p><div class="pedido-dias">' + dias.map((x) => '<button type="button" class="pedido-dia" data-dia="' + esc(x.dia) + '">' + esc(fl(x.dia)) + '</button>').join('') + '</div>'
      + '<div id="pedido-horas"></div><label for="pedido-nota">Nota para la profe (opcional)</label><textarea id="pedido-nota" maxlength="500" rows="2" placeholder="Ej: ese día trabajo hasta tarde"></textarea>'
      + '<p id="pedido-msg" class="chico" role="status"></p><div class="acciones"><button type="button" class="btn btn-borde" data-cerrar>Cancelar</button><button type="button" class="btn btn-principal" id="pedido-enviar" disabled>Enviar pedido</button></div>'
      : '<p>No hay horarios libres en los próximos días. Escribile a la profe.</p><button class="btn btn-borde" data-cerrar>Cerrar</button>');
  d.dataset.clave = clave; d.dataset.dia = ''; d.dataset.hora = '';
}

async function elegirDia(b) {
  const d = dialogo(); const [insc, f] = d.dataset.clave.split('|');
  d.querySelectorAll('.pedido-dia').forEach((x) => x.classList.toggle('on', x === b));
  d.dataset.dia = b.dataset.dia; d.dataset.hora = ''; d.querySelector('#pedido-enviar').disabled = true;
  const box = d.querySelector('#pedido-horas'); box.innerHTML = '<p class="chico suave">Buscando horarios libres…</p>';
  const r = await A().rpc('aula_horarios_libres_pedido', { p_inscripcion: insc, p_fecha_original: f, p_dia: b.dataset.dia });
  if (r.error) { box.innerHTML = '<p>' + esc(errTxt(r.error)) + '</p>'; return; }
  const H = r.data || [];
  box.innerHTML = H.length ? '<p class="chico">Horarios libres el ' + esc(fl(b.dataset.dia)) + ':</p><div class="pedido-horas">' + H.map((x) => '<button type="button" class="pedido-hora" data-hora="' + esc(x.hora) + '">' + esc(x.hora) + '–' + esc(x.hora_fin) + '</button>').join('') + '</div>'
    : '<p>Ese día ya no tiene horarios libres.</p>';
}

async function enviar() {
  const d = dialogo(); const [insc, f] = d.dataset.clave.split('|');
  const msg = d.querySelector('#pedido-msg'); const btn = d.querySelector('#pedido-enviar');
  if (!d.dataset.dia || !d.dataset.hora) { msg.textContent = 'Elegí un día y un horario.'; return; }
  btn.disabled = true; msg.textContent = 'Enviando…';
  const nota = (d.querySelector('#pedido-nota') || {}).value || '';
  const r = await A().rpc('aula_pedir_reagendar', { p_inscripcion: insc, p_fecha_original: f, p_dia: d.dataset.dia, p_hora: d.dataset.hora, p_nota: nota });
  if (r.error) { msg.textContent = errTxt(r.error); btn.disabled = false; if (String(r.error.message).includes('HORARIO_NO_DISPONIBLE')) { const b = d.querySelector('.pedido-dia.on'); if (b) elegirDia(b); } return; }
  cerrar(); await pintarSeccion();
  const det = document.querySelector('.pedido-lista'); if (det) det.open = true;
}

document.addEventListener('click', async (e) => {
  const t = e.target.closest && e.target.closest('[data-pedir],[data-cancelar],[data-cerrar],[data-dia],[data-hora],#pedido-enviar');
  if (!t) return;
  if (t.hasAttribute('data-pedir')) return abrirPedido(t.dataset.pedir);
  if (t.hasAttribute('data-cerrar')) return cerrar();
  if (t.hasAttribute('data-dia')) return elegirDia(t);
  if (t.hasAttribute('data-hora')) { const d = dialogo(); d.querySelectorAll('.pedido-hora').forEach((x) => x.classList.toggle('on', x === t)); d.dataset.hora = t.dataset.hora; d.querySelector('#pedido-enviar').disabled = false; return; }
  if (t.id === 'pedido-enviar') return enviar();
  if (t.hasAttribute('data-cancelar')) {
    if (!confirm('¿Cancelar este pedido?')) return;
    const r = await A().rpc('aula_cancelar_solicitud', { p_id: t.dataset.cancelar });
    if (r.error) alert(errTxt(r.error));
    await pintarSeccion();
  }
});

// La sala se vuelve a dibujar al navegar: cuando aparece el lugar de la sección, se completa.
let pend = null;
new MutationObserver(() => { const c = document.getElementById('pedido-sala'); if (c && !c.dataset.ok) { c.dataset.ok = '1'; clearTimeout(pend); pend = setTimeout(pintarSeccion, 50); } })
  .observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.getElementById('pedido-sala')) pintarSeccion(); });
setInterval(() => { if (!document.hidden && document.getElementById('pedido-sala')) pintarSeccion(); }, 60000);
