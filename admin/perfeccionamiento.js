// Perfeccionamiento y Actualización: cursos de UN solo día (2 a 5 horas) con certificado.
// Sección dentro de la pestaña "Cursos" del panel (también se ve en el ☰ Menú de la agenda, que carga este mismo panel).
// Cada curso es una fila de `servicios` (categoria 'academia', extra.tipo 'perfeccionamiento'); las inscripciones, los cupos,
// el comprobante y la lista de espera son los de siempre. Tania crea, edita, oculta y ve las inscriptas; marca la asistencia
// y emite el certificado de cada una (supabase/migracion-perfeccionamiento-2026-12-13.sql).
const B = () => window.panelBase;
const $ = (s, r = document) => r.querySelector(s);
const SITIO = 'https://taniasanabria.github.io/';
const ZONA = 'America/Asuncion';
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MSG_MIGRAR = 'Falta aplicar la migración de Perfeccionamiento (supabase/migracion-perfeccionamiento-2026-12-13.sql). Avisale a Harold.';
const gs = (n) => 'Gs. ' + Math.round(n || 0).toLocaleString('es-PY');
const hoyPY = () => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());
const esPerf = (s) => !!(s && s.categoria === 'academia' && s.extra && s.extra.tipo === 'perfeccionamiento');
const minutos = (h) => { const m = String(h || '').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
const durTexto = (min) => { const h = Math.floor(min / 60); const r = min % 60; return r ? `${h} h ${r} min` : `${h} ${h === 1 ? 'hora' : 'horas'}`; };
const slug = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'curso';
const montoDe = (t) => { const m = String(t || '').match(/\d{1,3}(?:\.\d{3})+|\d+/); return m ? Number(m[0].replace(/\./g, '')) : null; };

function fechaLarga(iso, conAnio) {
  const d = new Date(`${iso}T12:00:00Z`); if (Number.isNaN(d.getTime())) return '';
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}${conAnio ? ' de ' + d.getUTCFullYear() : ''}`;
}
/** { fecha: 'sábado 20 de diciembre', hora: '14:00 a 18:00' } de un curso de un día (para los mensajes). */
function datos(s) {
  const e = (s && s.extra) || {};
  return { fecha: e.fecha ? fechaLarga(e.fecha) : '', hora: e.hora_inicio && e.hora_fin ? `${e.hora_inicio} a ${e.hora_fin}` : '' };
}
function cuando(s) { const d = datos(s); return [d.fecha, d.hora].filter(Boolean).join(' · '); }

// ------------------------------------------------------------------ datos
let cursosPerf = [];
let inscPerf = [];
const abiertos = new Set();
async function traer() {
  const { sb, estado } = B();
  const r = await sb.from('servicios').select('*').eq('categoria', 'academia').order('orden');
  if (r.error) return null;
  const lista = r.data.filter(esPerf).sort((a, b) => String(b.extra.fecha).localeCompare(String(a.extra.fecha)));
  // el resto del panel ve lo mismo que acá (las ediciones desde otro celular también llegan)
  estado.servicios = estado.servicios.filter((s) => s.categoria !== 'academia' || !esPerf(s)).concat(lista);
  cursosPerf = lista;
  if (!lista.length) { inscPerf = []; return lista; }
  const i = await sb.from('inscripciones').select('*').in('servicio_id', lista.map((c) => c.id)).neq('estado', 'cancelada').order('creado', { ascending: true });
  inscPerf = i.error ? [] : i.data;
  return lista;
}

// ------------------------------------------------------------------ pantalla
function montar() {
  if ($('#perf-admin')) return true;
  const ref = $('#aula-admin'); if (!ref) return false;
  const sec = document.createElement('section'); sec.id = 'perf-admin';
  sec.innerHTML = `<div class="tab-cabecera"><h3 class="subtitulo">🎓 Perfeccionamiento y Actualización <span class="suave">(cursos de un día)</span></h3>
      <button type="button" class="btn btn-borde" id="perf-nuevo">＋ Nuevo curso de un día</button></div>
    <p class="suave">Cursos de un solo día (suelen durar de 2 a 5 horas) <strong>con certificado</strong>. Aparecen en el sitio (Academia), ocupan la agenda ese día y las inscripciones se ven acá y en la lista de Inscripciones.</p>
    <div id="perf-lista" class="lista-simple"></div>`;
  ref.before(sec);
  sec.addEventListener('click', clic);
  sec.addEventListener('change', cambio);
  $('#perf-nuevo').addEventListener('click', () => abrirEditor(null));
  return true;
}

function filaAlumna(i, c) {
  const { esc } = B();
  const est = i.estado === 'pagada' ? '<span class="etiqueta e-pagada">Cupo confirmado</span>' : i.estado === 'borrador' ? '<span class="etiqueta">Sin completar</span>' : '<span class="etiqueta e-pendiente">Por confirmar</span>';
  return `<div class="tarjeta fila-extra"><div><strong>${esc(i.cliente_nombre)}</strong> · <a href="tel:${esc(String(i.cliente_telefono || '').replace(/[^\d+]/g, ''))}">${esc(i.cliente_telefono || '')}</a>${i.cliente_email ? ` · ${esc(i.cliente_email)}` : ''}<br>${est}${i.monto_gs ? ` <span class="suave">reserva ${gs(i.monto_gs)}</span>` : ''}</div>
    <div class="acciones"><label class="check"><input type="checkbox" data-perf-asiste="${esc(i.id)}"${i.asistio ? ' checked' : ''}> Asistió</label>
    <button type="button" class="btn btn-chico btn-borde" data-perf-cert="${esc(i.id)}">🎓 Certificado</button></div></div>`;
}

function itemCurso(c) {
  const { esc } = B();
  const e = c.extra || {}; const insc = inscPerf.filter((i) => i.servicio_id === c.id);
  const conf = insc.filter((i) => i.estado === 'pagada').length; const pen = insc.filter((i) => i.estado === 'pendiente').length; const bor = insc.filter((i) => i.estado === 'borrador').length;
  const cupo = Number(e.cupo_max) > 0 ? Number(e.cupo_max) : 10;
  const pasado = e.fecha < hoyPY();
  const asist = insc.filter((i) => i.asistio).length;
  const abierto = abiertos.has(c.id);
  return `<div class="curso-admin${c.activo ? '' : ' inactivo'}" data-perf="${esc(c.id)}"><span class="miniatura" aria-hidden="true">🎓</span>
    <div><div class="curso-nombre">${esc(c.nombre)}${c.activo ? '' : ' · <em>oculto</em>'}${pasado ? ' · <em>ya se realizó</em>' : ''}</div>
    <div class="curso-datos">📅 ${esc(fechaLarga(e.fecha, true))} · 🕒 ${esc(e.hora_inicio)} a ${esc(e.hora_fin)}${c.duracion_texto ? ' (' + esc(c.duracion_texto) + ')' : ''}<br>Valor ${esc(c.precio_texto || '')}${c.sena_gs ? ' · reserva del cupo ' + gs(c.sena_gs) : ''}</div>
    <div class="suave">Cupos: <strong>${conf + pen + bor} de ${cupo}</strong> (${conf} confirmados · ${pen} por confirmar${bor ? ` · ${bor} sin completar` : ''}) · ${asist} asistieron</div></div>
    <div class="acciones">
      <button type="button" class="btn btn-borde btn-chico" data-perf-acc="alumnas">👥 Inscriptas (${insc.length})</button>
      <button type="button" class="btn btn-principal btn-chico" data-perf-acc="editar">Editar</button>
      <button type="button" class="btn btn-borde btn-chico" data-perf-acc="activo">${c.activo ? '🙈 Ocultar' : '👁 Mostrar'}</button>
    </div>
    <div class="perf-alumnas" style="grid-column:1/-1" ${abierto ? '' : 'hidden'}>
      ${insc.length ? insc.map((i) => filaAlumna(i, c)).join('') + `<div class="acciones"><button type="button" class="btn btn-chico btn-borde" data-perf-lote="${esc(c.id)}">🎓 Certificados de todas las que asistieron</button></div>
        <p class="suave">Confirmá los pagos en “Inscripciones” (arriba). Marcá “Asistió” y emití el certificado de cada una: se abre listo para imprimir o guardar como PDF.</p>` : '<p class="vacio">Todavía no hay inscriptas.</p>'}
    </div></div>`;
}

async function pintar() {
  if (!montar()) return;
  const lista = await traer();
  const caja = $('#perf-lista'); if (!caja) return;
  if (lista === null) { caja.innerHTML = '<p class="vacio">No se pudieron leer los cursos de un día. Revisá la conexión.</p>'; return; }
  caja.innerHTML = lista.length ? lista.map(itemCurso).join('') : '<p class="vacio">Todavía no cargaste ningún curso de un día. Tocá “＋ Nuevo curso de un día”: aparece en el sitio apenas lo guardás.</p>';
}

function clic(ev) {
  const b = ev.target.closest('button'); if (!b) return;
  const cont = b.closest('[data-perf]'); const id = cont && cont.dataset.perf;
  if (b.dataset.perfAcc === 'alumnas') { if (abiertos.has(id)) abiertos.delete(id); else abiertos.add(id); cont.querySelector('.perf-alumnas').hidden = !abiertos.has(id); return; }
  if (b.dataset.perfAcc === 'editar') { abrirEditor(cursosPerf.find((c) => c.id === id)); return; }
  if (b.dataset.perfAcc === 'activo') { alternarActivo(id, b); return; }
  if (b.dataset.perfCert) { certificado(b.dataset.perfCert); return; }
  if (b.dataset.perfLote) { certificadosLote(b.dataset.perfLote); return; }
}
async function cambio(ev) {
  const c = ev.target.closest('[data-perf-asiste]'); if (!c) return;
  const { sb, toast } = B();
  const { error } = await sb.from('inscripciones').update({ asistio: c.checked }).eq('id', c.dataset.perfAsiste);
  if (error) { c.checked = !c.checked; toast(/asistio/.test(error.message || '') ? MSG_MIGRAR : error.message, true); return; }
  const i = inscPerf.find((x) => x.id === c.dataset.perfAsiste); if (i) i.asistio = c.checked;
  toast(c.checked ? 'Asistencia marcada ✅' : 'Asistencia quitada');
}
async function alternarActivo(id, boton) {
  const { sb, toast } = B(); const c = cursosPerf.find((x) => x.id === id); if (!c) return;
  boton.disabled = true;
  const { error } = await sb.from('servicios').update({ activo: !c.activo }).eq('id', id);
  boton.disabled = false;
  if (error) { toast(error.message, true); return; }
  toast(c.activo ? 'Curso oculto: ya no se ve en el sitio' : 'Curso visible en el sitio ✓');
  pintar();
}

// ------------------------------------------------------------------ editor
function construirEditor() {
  if ($('#dlg-perf')) return;
  const d = document.createElement('dialog'); d.id = 'dlg-perf'; d.setAttribute('aria-labelledby', 'perf-titulo');
  d.innerHTML = `<form id="form-perf" method="dialog" novalidate>
    <h2 id="perf-titulo">Curso de un día</h2>
    <label for="pf-nombre">Nombre del curso</label><input id="pf-nombre" name="nombre" maxlength="120" required>
    <label for="pf-desc">Descripción corta</label><textarea id="pf-desc" name="descripcion" rows="3" maxlength="600" placeholder="Una o dos frases sobre el curso"></textarea>
    <label for="pf-fecha">Fecha</label><input id="pf-fecha" name="fecha" type="date" required>
    <label for="pf-ini">Hora de inicio</label><input id="pf-ini" name="hora_inicio" type="time" step="900" required>
    <label for="pf-fin">Hora de fin</label><input id="pf-fin" name="hora_fin" type="time" step="900" required>
    <p class="suave" id="pf-dur" aria-live="polite"></p>
    <label for="pf-precio">Valor del curso (como se muestra)</label><input id="pf-precio" name="precio_texto" maxlength="80" placeholder="Ej: Gs. 300.000" required>
    <label for="pf-sena">Reserva del cupo en guaraníes (opcional; vacío = se paga el valor completo al reservar)</label><input id="pf-sena" name="sena_gs" inputmode="numeric" placeholder="Ej: 100000">
    <label for="pf-cupo">Cupos (máximo de inscriptas)</label><input id="pf-cupo" name="cupo_max" type="number" min="1" max="200" value="10" required>
    <label for="pf-mod">Modalidad (opcional)</label><input id="pf-mod" name="modalidad" maxlength="200" placeholder="Ej: Presencial en el Studio">
    <label for="pf-cont">Contenido del curso (un tema por línea)</label><textarea id="pf-cont" name="contenido" rows="5" placeholder="Un tema por línea"></textarea>
    <label class="check"><input type="checkbox" name="activo" checked> Mostrar en el sitio (activo)</label>
    <p class="suave">🎓 Todos los cursos de un día incluyen certificado.</p>
    <p class="error" id="pf-error" role="alert"></p>
    <div class="acciones"><button type="button" class="btn btn-borde" data-cerrar-perf>Cancelar</button><button type="submit" class="btn btn-principal" id="pf-guardar">Guardar curso</button></div>
  </form>`;
  document.body.append(d);
  const f = $('#form-perf');
  d.addEventListener('click', (e) => { if (e.target.closest('[data-cerrar-perf]')) d.close(); });
  f.addEventListener('input', durPantalla);
  f.addEventListener('submit', guardar);
}
function durPantalla() {
  const f = $('#form-perf'); const a = minutos(f.hora_inicio.value); const b = minutos(f.hora_fin.value); const t = $('#pf-dur');
  if (a == null || b == null) { t.textContent = ''; return; }
  if (b <= a) { t.textContent = '⚠️ La hora de fin tiene que ser posterior a la de inicio.'; return; }
  const m = b - a;
  t.textContent = `Duración: ${durTexto(m)}${m < 120 || m > 300 ? ' · (lo habitual son 2 a 5 horas)' : ''}`;
}
let editando = null;
function abrirEditor(c) {
  construirEditor(); editando = c || null;
  const f = $('#form-perf'); f.reset(); $('#pf-error').textContent = '';
  $('#perf-titulo').textContent = c ? 'Editar curso de un día' : 'Nuevo curso de un día';
  if (c) {
    const e = c.extra || {};
    f.nombre.value = c.nombre; f.descripcion.value = c.descripcion || ''; f.fecha.value = e.fecha || ''; f.hora_inicio.value = e.hora_inicio || ''; f.hora_fin.value = e.hora_fin || '';
    f.precio_texto.value = c.precio_texto || ''; f.sena_gs.value = c.sena_gs || ''; f.cupo_max.value = e.cupo_max || 10; f.modalidad.value = e.modalidad || '';
    f.contenido.value = (e.detalles || []).map((x) => (x.etiqueta ? `${x.etiqueta}: ${x.texto}` : x.texto)).join('\n'); f.activo.checked = !!c.activo;
  }
  durPantalla();
  $('#dlg-perf').showModal();
}
async function guardar(ev) {
  ev.preventDefault();
  const { sb, toast, estado } = B(); const f = ev.target; const err = (t) => { $('#pf-error').textContent = t; };
  const nombre = f.nombre.value.trim(); const fecha = f.fecha.value; const ini = f.hora_inicio.value; const fin = f.hora_fin.value;
  if (nombre.length < 3) { err('Escribí el nombre del curso.'); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) { err('Elegí la fecha del curso.'); return; }
  const a = minutos(ini); const b = minutos(fin);
  if (a == null || b == null) { err('Elegí la hora de inicio y la de fin.'); return; }
  if (b <= a) { err('La hora de fin tiene que ser posterior a la de inicio.'); return; }
  const min = b - a;
  if (min < 120 || min > 300) { if (!confirm(`El curso dura ${durTexto(min)} (lo habitual son 2 a 5 horas). ¿Guardar igual?`)) return; }
  if (!editando && fecha < hoyPY() && !confirm('La fecha ya pasó: el curso no se va a mostrar en el sitio. ¿Guardar igual?')) return;
  const precio = f.precio_texto.value.trim(); if (!precio) { err('Escribí el valor del curso.'); return; }
  const sena = f.sena_gs.value.replace(/\D/g, ''); const cupo = Math.max(1, Math.min(200, parseInt(f.cupo_max.value, 10) || 10));
  const temas = f.contenido.value.split('\n').map((t) => t.trim()).filter(Boolean).slice(0, 40);
  const previo = (editando && editando.extra) || {};
  const extra = { ...previo, tipo: 'perfeccionamiento', fecha, hora_inicio: ini, hora_fin: fin, cupo_max: cupo, certificado: true, clases_semana: 1,
    horarios: [`${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)} ${ini}–${fin}`],
    cta: 'Reservar mi cupo', accion: 'reservar mi cupo en este curso', detalles: temas.map((texto) => ({ icono: 'check', texto })), detallesTitulo: 'Contenido del curso' };
  const modalidad = f.modalidad.value.trim(); if (modalidad) extra.modalidad = modalidad; else delete extra.modalidad;
  const fila = { nombre, descripcion: f.descripcion.value.trim(), precio_texto: precio, precio_gs: montoDe(precio), sena_gs: sena ? Number(sena) : null,
    duracion_min: min, duracion_texto: durTexto(min), usa_turno: false, activo: f.activo.checked, extra };
  const btn = $('#pf-guardar'); btn.disabled = true;
  let r;
  if (editando) r = await sb.from('servicios').update(fila).eq('id', editando.id).select().single();
  else {
    const usados = new Set(estado.servicios.map((x) => x.id)); const base = `perfeccionamiento-${slug(nombre)}`; let id = base; for (let n = 2; usados.has(id); n++) id = `${base}-${n}`;
    const ordenes = estado.servicios.filter((x) => x.categoria === 'academia').map((x) => x.orden || 0);
    r = await sb.from('servicios').insert({ id, categoria: 'academia', orden: (ordenes.length ? Math.max(...ordenes) : 0) + 10, ...fila }).select().single();
  }
  btn.disabled = false;
  if (r.error) { err(r.error.message || 'No se pudo guardar.'); return; }
  $('#dlg-perf').close();
  toast(editando ? 'Curso guardado ✓ Ya se ve actualizado en el sitio.' : 'Curso creado ✓ Ya aparece en el sitio (Academia) y en la agenda.');
  if (!r.data.extra || !r.data.extra.horarios) toast(MSG_MIGRAR, true);
  pintar();
}

// ------------------------------------------------------------------ certificado
const escH = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function htmlCert(c) {
  const dur = c.horas ? `${String(c.horas).replace('.', ',').replace(/,0$/, '')} ${Number(c.horas) === 1 ? 'hora' : 'horas'}` : '';
  const f = fechaLarga(String(c.fecha).slice(0, 10), true);
  return `<div class="c"><img src="${SITIO}img/logo-marca.webp" alt=""><h1>CERTIFICADO</h1><div class="t">Se certifica que</div>
    <div class="n">${escH(c.nombre)}</div>
    <div class="t">participó y completó el curso de <strong>Perfeccionamiento y Actualización</strong><br><strong>«${escH(c.curso)}»</strong>,<br>realizado el ${escH(f)}${dur ? `, con una carga horaria de ${escH(dur)}` : ''},<br>en Tania Sanabria Makeup Studio Professional, Fernando de la Mora, Paraguay.</div>
    <div class="f"><div>Tania Sanabria · Instructora</div></div>
    <div class="v">Código de verificación: <strong>${escH(c.codigo)}</strong> · ${escH(SITIO)}verificar/?codigo=${escH(c.codigo)}</div></div>`;
}
function abrirImpresion(certs) {
  const w = window.open('', '_blank'); if (!w) { B().toast('Permití las ventanas emergentes para ver el certificado.', true); return; }
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Certificado${certs.length === 1 ? ' · ' + escH(certs[0].nombre) : 's'}</title>
  <style>@page{size:A4 landscape;margin:0}body{margin:0;font-family:Georgia,serif;background:#fff}
  .c{box-sizing:border-box;width:297mm;height:210mm;padding:16mm;border:6mm solid #1b1610;outline:1.2mm solid #c9a24a;outline-offset:-10mm;text-align:center;display:flex;flex-direction:column;justify-content:center;align-items:center;color:#1b1610;page-break-after:always;break-after:page;position:relative}
  .c:last-child{page-break-after:auto;break-after:auto}
  img{height:34mm}h1{font-size:14mm;letter-spacing:2mm;margin:3mm 0 2mm;color:#8a6a1f;font-weight:normal}
  .n{font-size:12mm;margin:5mm 0;border-bottom:.4mm solid #c9a24a;padding:0 12mm 2mm}.t{font-size:5.2mm;max-width:215mm;line-height:1.55}
  .f{margin-top:12mm;font-size:4.2mm}.f div{border-top:.3mm solid #1b1610;padding-top:2mm;min-width:70mm}
  .v{position:absolute;bottom:13mm;left:0;right:0;font-size:3.2mm;color:#6b5a3a}</style></head>
  <body>${certs.map(htmlCert).join('')}<script>onload=()=>setTimeout(()=>print(),500)<\/script></body></html>`);
  w.document.close();
}
async function emitir(idInsc) {
  const { sb, toast } = B();
  const { data, error } = await sb.rpc('admin_emitir_certificado_perf', { p_insc: idInsc });
  if (error) { toast(/admin_emitir_certificado_perf|schema cache|does not exist/i.test(error.message || '') ? MSG_MIGRAR : error.message, true); return null; }
  if (!data || data.ok === false) { toast(data && data.error === 'INSCRIPCION_CANCELADA' ? 'Esa inscripción está cancelada.' : 'No se pudo emitir el certificado.', true); return null; }
  return data;
}
async function certificado(idInsc) {
  const i = inscPerf.find((x) => x.id === idInsc);
  if (i && i.estado !== 'pagada' && !confirm(`${i.cliente_nombre} todavía no tiene el cupo confirmado (pago). ¿Emitir el certificado igual?`)) return;
  const c = await emitir(idInsc); if (!c) return;
  abrirImpresion([c]); B().toast('Certificado listo ✓ (quedó marcada la asistencia)');
  pintar();
}
async function certificadosLote(idCurso) {
  const lista = inscPerf.filter((i) => i.servicio_id === idCurso && i.asistio && i.estado !== 'cancelada');
  if (!lista.length) { B().toast('Marcá primero quiénes asistieron.', true); return; }
  const certs = [];
  for (const i of lista) { const c = await emitir(i.id); if (!c) return; certs.push(c); }
  abrirImpresion(certs); pintar();
}

window.panelPerf = { pintar, datos, cuando, certificado };
