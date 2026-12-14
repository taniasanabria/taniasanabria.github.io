/*
 * inscripcion.js: inscripción online a los cursos (se carga recién cuando alguien toca "Inscribirme").
 * 1) La clienta completa nombre, teléfono y email → public.crear_inscripcion() la guarda. Con matrícula queda como
 *    BORRADOR ("pendiente de pago"): Tania NO recibe aviso todavía y el panel/app no la muestran (aparece en
 *    "Incompletas"); se borra sola a las 48 h. Sin matrícula se avisa enseguida, como siempre.
 * 2) Se le muestran el monto (curso + matrícula), los datos de transferencia o QR que Tania carga en
 *    Ajustes y un botón para mandarle el comprobante por WhatsApp. La inscripción se COMPLETA (y recién ahí
 *    Tania recibe el aviso) al subir el comprobante o al tocar "Enviar por WhatsApp" (completar_solicitud).
 * 3) Cuando Tania confirma el pago, le envía su código para entrar al aula (/alumnas/).
 * Si Supabase no responde o todavía no tiene la parte de cursos, la solicitud sigue como antes
 * (crear_reserva o WhatsApp), así nunca se pierde una inscripción.
 * Pago con tarjeta: queda listo para enchufar con config.js → PAGOS.tarjeta (ver supabase/PASOS.md).
 */
import { SUPABASE, PAGOS, URL_SITIO } from './config.js';
import { rpc } from './datos.js?v=20261213b';
import { esc, icono, opcionesCurso, cursoAparte, formatoGs, fichaCurso, esPerf, fechaPerf, horaPerf, duracionPerf } from './render.js?v=20261214e';
import { botonesCopiar, activarCopiar } from './copiar.js';
import { pintarComprobante, datosPago, completarSolicitud } from './comprobante.js?v=20261210a';
import { pagoConSelector } from './qr.js?v=20261205b';
import { grillaHorariosCurso, horariosAConfirmar, pocos } from './agenda-ui.js';

const V = new URL(import.meta.url).search;
let api = null;
let dlg = null;
let actual = null; // { curso (servicio), opcion }

const $ = (s, r = dlg) => r.querySelector(s);
const MENSAJES = {
  NOMBRE_INVALIDO: 'Escribí tu nombre y apellido.',
  TELEFONO_INVALIDO: 'Escribí un teléfono válido (ej: 0981 123 456).',
  EMAIL_INVALIDO: 'Revisá tu email: lo vas a usar para entrar a las clases.',
  ELEGI_UNA_OPCION: 'Elegí una de las opciones del curso.',
  CURSO_NO_DISPONIBLE: 'Este curso no está disponible en este momento. Preguntá en el chat.',
  NOTAS_DEMASIADO_LARGAS: 'El comentario es muy largo.',
  ELEGI_UN_HORARIO: 'Elegí el horario que te queda mejor.',
  HORARIO_INVALIDO: 'Ese horario ya no está disponible. Elegí otro.',
  HORARIO_COMPLETO: 'Ese horario se llenó recién. Elegí otro horario o escribile a Tania por el chat.',
  DIAS_REPETIDOS: 'Elegí días distintos (un solo horario por día).',
  ELEGI_N_DIAS: 'Elegí la cantidad de días que pide el curso.',
  CURSO_COMPLETO: 'El curso ya no tiene lugares libres. Escribile a Tania por el chat para la lista de espera.',
};

// Cupos por curso y horario (public.disponibilidad_cursos: solo números, nunca datos de alumnas).
// Si la función todavía no está instalada, la inscripción funciona como antes (sin horario ni cupos).
let cupos = null; let cuposCargados = 0;
async function cargarCupos() {
  if (cupos && Date.now() - cuposCargados < 60000) return cupos;
  try { cupos = await rpc('disponibilidad_cursos', {}); cuposCargados = Date.now(); } catch { cupos = null; }
  return cupos;
}
// Cursos de un día (Perfeccionamiento y Actualización): se reserva un cupo, no hay matrícula ni aula virtual.
const vocabPerf = (t) => String(t)
  .replace(/Cómo pagar la matrícula/g, 'Cómo pagar tu reserva de cupo').replace(/Matrícula a pagar ahora/g, 'Reserva de cupo a pagar ahora')
  .replace(/Pagá la matrícula por transferencia/g, 'Pagá la reserva por transferencia').replace(/comprobante de la matrícula/g, 'comprobante del pago')
  .replace(/¿Cómo vas a pagar la matrícula\?/g, '¿Cómo vas a pagar tu cupo?').replace(/Pagás la matrícula de/g, 'Pagás tu cupo de')
  .replace(/hasta que Tania reciba la matrícula/g, 'hasta que Tania reciba tu pago').replace(/Matrícula: /g, 'Reserva de cupo: ').replace(/Sin matrícula/g, 'Cupo reservado')
  .replace(/Pagá la matrícula con los datos/g, 'Pagá tu cupo con los datos').replace(/te entrego la matrícula ese día/g, 'te entrego el pago ese día')
  .replace(/pago de la matrícula/g, 'pago del cupo').replace(/pagar la matrícula/g, 'pagar tu cupo').replace(/\bmatrícula\b/g, 'reserva')
  .replace(/Pago en efectivo al iniciar el curso/g, 'Pago en efectivo el día del curso').replace(/pagar en efectivo al iniciar el curso/g, 'pagar en efectivo el día del curso')
  .replace(/en efectivo el día que empieza tu curso/g, 'en efectivo el día del curso').replace(/pagar en efectivo al inicio del curso/g, 'pagar en efectivo el día del curso')
  .replace(/Pago en efectivo al inicio/g, 'Pago en efectivo el día del curso').replace(/Inscripción recibida/g, 'Cupo recibido');
const lugares = (n) => (n === 1 ? 'queda 1 lugar' : `quedan ${n} lugares`);

function cargarCss() {
  if (document.getElementById('css-cursos')) return Promise.resolve();
  return new Promise((ok) => {
    const l = document.createElement('link');
    l.id = 'css-cursos'; l.rel = 'stylesheet'; l.href = new URL('../css/cursos.css' + V, import.meta.url).href;
    l.onload = ok; l.onerror = ok;
    document.head.append(l);
  });
}

const whatsapp = () => api.catalogo().negocio.whatsapp;
const urlWa = (texto) => `https://api.whatsapp.com/send?phone=${whatsapp()}&text=${encodeURIComponent(texto)}`;
const urlAula = () => new URL((api.catalogo().aula || 'aula/'), URL_SITIO || location.href).href;

function construir() {
  dlg = document.createElement('dialog');
  dlg.className = 'dialogo dialogo-inscripcion';
  dlg.id = 'dlg-inscripcion';
  dlg.setAttribute('aria-labelledby', 'ins-titulo');
  dlg.innerHTML = `
  <div class="dialogo-barra"><button type="button" class="btn-cerrar" data-cerrar aria-label="Cerrar">${icono('xmark')}</button></div>
  <div class="dialogo-cuerpo">
    <form id="form-inscripcion" novalidate>
      <p class="sobretitulo">Inscripción online</p>
      <h2 class="dialogo-titulo" id="ins-titulo"></h2>
      <div id="ins-ficha"></div>
      <fieldset class="ins-opciones" id="ins-opciones" hidden><legend>Elegí la modalidad</legend><div id="ins-opciones-lista"></div></fieldset>
      <p class="ins-cupos" id="ins-cupos" aria-live="polite" hidden></p>
      <fieldset class="ins-horarios" id="ins-horarios" hidden><legend id="ins-horarios-titulo">Elegí día y horario</legend><p class="ins-dias-ayuda" id="ins-dias-ayuda" aria-live="polite" hidden></p><div class="ins-leyenda" aria-hidden="true"><span class="l-libre">Disponible</span><span class="l-ultimos">Últimos lugares</span><span class="l-completo">Completo</span></div><div id="ins-horarios-lista"></div></fieldset>
      <div id="ins-sin-horarios" hidden></div>
      <div class="campo-fila">
        <div class="campo">
          <label for="ins-nombre">Nombre y apellido</label>
          <input id="ins-nombre" name="nombre" type="text" autocomplete="name" placeholder="Ej: María López" required maxlength="120">
        </div>
        <div class="campo">
          <label for="ins-telefono">Teléfono / WhatsApp</label>
          <input id="ins-telefono" name="telefono" type="tel" inputmode="tel" autocomplete="tel" placeholder="Ej: 0981 123 456" required maxlength="30">
        </div>
      </div>
      <div class="campo">
        <label for="ins-email">Email</label>
        <input id="ins-email" name="email" type="email" inputmode="email" autocomplete="email" placeholder="Ej: maria@gmail.com" required maxlength="160" aria-describedby="ins-email-ayuda">
        <p class="campo-ayuda" id="ins-email-ayuda">Con este email vas a entrar al aula para ver las clases y materiales.</p>
      </div>
      <div class="campo">
        <label for="ins-notas">Comentarios <span class="opcional">(opcional)</span></label>
        <textarea id="ins-notas" name="notas" rows="2" maxlength="1000" placeholder="Ej: horario que te queda mejor, consultas…"></textarea>
      </div>
      <div class="trampa" aria-hidden="true"><label for="ins-sitio">No completar</label><input id="ins-sitio" name="sitio_web" type="text" tabindex="-1" autocomplete="off"></div>
      <p class="form-error" id="ins-error" role="alert"></p>
      <button type="submit" class="btn btn-primario btn-grande btn-ancho" id="ins-enviar">${icono('check')} <span>Inscribirme</span></button>
      <p class="campo-ayuda centrado" id="ins-nota-final">Tu lugar queda reservado como pendiente hasta que Tania confirme la matrícula.</p>
    </form>
    <div class="ins-ok" id="ins-ok" hidden tabindex="-1"></div>
  </div>`;
  document.body.append(dlg);
  api.registrarDialogo(dlg);
  $('#form-inscripcion').addEventListener('submit', enviar);
  $('#form-inscripcion').addEventListener('input', (e) => {
    if (e.target.getAttribute('aria-invalid') === 'true') marcar(e.target, false);
    $('#ins-error').textContent = '';
  });
  $('#ins-opciones').addEventListener('change', pintarMonto);
  $('#ins-horarios').addEventListener('change', elegirDia);
}

function marcar(el, invalido) {
  el.closest('.campo')?.classList.toggle('campo-invalido', invalido);
  el.setAttribute('aria-invalid', invalido ? 'true' : 'false');
}

function aplicarModo(s) {
  const p = esPerf(s);
  dlg.classList.toggle('ins-perf', p);
  dlg.querySelector('.sobretitulo').textContent = p ? 'Reservá tu cupo' : 'Inscripción online';
  $('#ins-email-ayuda').textContent = p ? 'Lo usamos para registrar tu inscripción y emitir tu certificado.' : 'Con este email vas a entrar al aula para ver las clases y materiales.';
  etiquetaEnviar(p);
}
const etiquetaEnviar = (p = esPerf(actual)) => { const b = $('#ins-enviar'); if (b) b.lastElementChild.textContent = p ? 'Reservar mi cupo' : 'Inscribirme'; };

function cursoDe(id) {
  const lista = api.catalogo().servicios.filter((s) => s.categoria === 'academia');
  return lista.find((s) => s.id === id || (s.variantes || []).some((v) => v.id === id));
}

function opcionElegida() {
  const ops = opcionesCurso(actual);
  if (ops.length === 1) return ops[0];
  const r = dlg.querySelector('input[name="opcion"]:checked');
  return r ? ops.find((o) => o.id === r.value) : null;
}

function pintarMonto() {
  const o = opcionElegida();
  const caja = $('#ins-monto');
  if (!caja) return;
  caja.hidden = !o;
  if (!o) return;
  if (esPerf(actual)) {
    $('#ins-nota-final').textContent = o.matricula ? 'Para terminar, pagás tu reserva y enviás el comprobante: tu cupo queda reservado 48 horas.' : 'Tania te confirma tu cupo por WhatsApp.';
    caja.innerHTML = o.matricula ? `Para reservar tu cupo pagás: <strong>${formatoGs(o.matricula)}</strong>` : '<strong>No pagás nada ahora:</strong> Tania te confirma el cupo.';
    return;
  }
  $('#ins-nota-final').textContent = o.matricula ? 'Para terminar, pagás la matrícula y enviás el comprobante: tu lugar queda reservado 48 horas.' : 'Tania te confirma tu lugar por WhatsApp.';
  caja.innerHTML = (o.matricula
    ? `Para inscribirte pagás solo la matrícula: <strong>${formatoGs(o.matricula)}</strong>`
    : '<strong>Sin matrícula:</strong> no pagás nada para inscribirte.') + `<br><small>${esc(cursoAparte(o))}</small>`;
}

export async function abrirInscripcion(id, origen, apiApp) {
  api = apiApp;
  await cargarCss();
  if (!dlg) construir();
  const s = cursoDe(id);
  if (!s) return false;
  actual = s;
  horarioFijo = null;
  aplicarModo(s);
  const f = $('#form-inscripcion');
  f.hidden = false; $('#ins-ok').hidden = true; $('#ins-error').textContent = '';
  dlg.querySelectorAll('[aria-invalid="true"]').forEach((el) => marcar(el, false));
  $('#ins-titulo').textContent = s.tituloDetalle || s.nombre;
  $('#ins-ficha').innerHTML = fichaCurso(s) + '<p class="ins-monto" id="ins-monto" aria-live="polite" hidden></p>';
  const ops = opcionesCurso(s);
  $('#ins-opciones').hidden = ops.length < 2;
  $('#ins-opciones-lista').innerHTML = ops.length < 2 ? '' : ops.map((o) => `<label class="check"><input type="radio" name="opcion" value="${esc(o.id)}"${o.id === id ? ' checked' : ''}> <span><strong>${esc(o.etiqueta)}</strong> · ${o.matricula ? 'matrícula ' + formatoGs(o.matricula) : 'sin matrícula'}</span></label>`).join('');
  pintarMonto();
  $('#ins-enviar').disabled = false;
  $('#ins-cupos').hidden = true; $('#ins-horarios').hidden = true; $('#ins-horarios-lista').innerHTML = ''; $('#ins-sin-horarios').hidden = true;
  $('#ins-cupos').innerHTML = ''; $('#ins-horarios-lista').innerHTML = '<div class="horas-cargando" aria-busy="true"><span></span><span></span><span></span></div>'; $('#ins-horarios').hidden = false;
  api.abrirDialogo(dlg, origen);
  pintarCupos(s);
  $('.dialogo-cuerpo').scrollTop = 0;
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) $('#ins-nombre').focus();
  return true;
}

async function pintarCupos(s) {
  const todos = await cargarCupos();
  if (actual !== s) return;
  const d = (todos || {})[s.id];
  const caja = $('#ins-cupos'); const hs = $('#ins-horarios'); const sin = $('#ins-sin-horarios');
  if (esPerf(s)) { pintarCuposPerf(s, d, caja, hs, sin); return; }
  if (!d) { caja.hidden = true; hs.hidden = true; sin.innerHTML = horariosAConfirmar(); sin.hidden = false; $('#ins-enviar').disabled = false; return; }
  const lista0 = d.horarios || [];
  // Con horarios, el cupo es POR horario (no la suma de todos): se resume cuántos horarios tienen lugar.
  const conLugar = lista0.filter((h) => h.disponibles > 0);
  const lleno = lista0.length ? !conLugar.length : d.disponibles <= 0;
  const ultimos = lista0.length ? conLugar.length > 0 && conLugar.every((h) => pocos(h.disponibles, h.cupo)) : pocos(d.disponibles, d.cupo);
  caja.hidden = false;
  caja.classList.toggle('lleno', lleno);
  caja.classList.toggle('ultimos', !lleno && ultimos);
  const espera = `<button type="button" class="btn btn-borde btn-chico" id="ins-espera">Anotarme en la lista de espera</button><span class="ins-espera-msg" id="ins-espera-msg" role="status"></span>`;
  if (lista0.length) {
    const cupoMax = Math.max(...lista0.map((h) => h.cupo || 0));
    caja.innerHTML = lleno
      ? `${icono('xmark')} <span><strong>Todos los horarios están completos.</strong> Anotate y Tania te avisa cuando se libere un lugar.</span> ${espera}`
      : `${icono('check')} <span><strong>${ultimos ? '¡Últimos lugares! ' : ''}${conLugar.length} de ${lista0.length} horarios con lugar</strong> · hasta ${cupoMax} alumnas por horario. Mirá los lugares libres de cada uno abajo.</span>`;
  } else {
    const pct = d.cupo ? Math.min(100, Math.round((d.ocupados / d.cupo) * 100)) : 0;
    caja.innerHTML = (lleno
      ? `${icono('xmark')} <span><strong>Curso completo</strong> · ${d.ocupados} de ${d.cupo} lugares ocupados.</span> ${espera}`
      : `${icono('check')} <span><strong>${ultimos ? '¡Últimos lugares! ' : ''}${lugares(d.disponibles)[0].toUpperCase() + lugares(d.disponibles).slice(1)}</strong> · ${d.ocupados} de ${d.cupo} ocupados</span>`)
      + `<span class="ins-cupos-barra" aria-hidden="true"><i style="width:${pct}%"></i></span>`;
  }
  const be = $('#ins-espera'); if (be) be.addEventListener('click', () => anotarEspera(s));
  const lista = d.horarios || [];
  hs.hidden = !lista.length;
  // Clases por semana: solo con la SQL 1.5.0 (disponibilidad_cursos trae clases_semana); si no, 1 día como antes.
  diasPorSemana = Math.min(Math.max(parseInt(d.clases_semana, 10) || 1, 1), 3);
  $('#ins-horarios-lista').innerHTML = lista.length ? grillaHorariosCurso(lista, diasPorSemana) : '';
  $('#ins-horarios-titulo').textContent = diasPorSemana > 1 ? `Elegí tus ${diasPorSemana} días y horarios` : 'Elegí día y horario';
  pintarAyudaDias();
  sin.hidden = !!lista.length || lleno;
  sin.innerHTML = lista.length ? '' : horariosAConfirmar();
  $('#ins-enviar').disabled = lleno || (lista.length > 0 && lista.every((h) => h.disponibles <= 0));
}

// Curso de un día: un solo cupo para un solo horario (el que la base arma como "dd/mm/aaaa HH:MM–HH:MM").
let horarioFijo = null;
function pintarCuposPerf(s, d, caja, hs, sin) {
  hs.hidden = true; $('#ins-horarios-lista').innerHTML = ''; sin.hidden = true; sin.innerHTML = '';
  const h = d && (d.horarios || [])[0];
  horarioFijo = h ? h.horario : null;
  const disp = h ? h.disponibles : d ? d.disponibles : null;
  const cupo = h ? h.cupo : d ? d.cupo : null;
  const ocup = h ? h.ocupados : d ? d.ocupados : null;
  if (disp == null) { caja.hidden = true; $('#ins-enviar').disabled = false; return; }
  const lleno = disp <= 0; const ultimos = !lleno && pocos(disp, cupo);
  caja.hidden = false; caja.classList.toggle('lleno', lleno); caja.classList.toggle('ultimos', ultimos);
  const pct = cupo ? Math.min(100, Math.round((ocup / cupo) * 100)) : 0;
  caja.innerHTML = lleno
    ? `${icono('xmark')} <span><strong>Cupos completos</strong> · ${ocup} de ${cupo} lugares ocupados. Anotate en la lista de espera y Tania te avisa si se libera un lugar.</span> <button type="button" class="btn btn-borde btn-chico" id="ins-espera">Anotarme en la lista de espera</button><span class="ins-espera-msg" id="ins-espera-msg" role="status"></span>`
    : `${icono('check')} <span><strong>${ultimos ? '¡Últimos lugares! ' : ''}${lugares(disp)[0].toUpperCase() + lugares(disp).slice(1)}</strong> · ${ocup} de ${cupo} cupos reservados</span><span class="ins-cupos-barra" aria-hidden="true"><i style="width:${pct}%"></i></span>`;
  const be = $('#ins-espera'); if (be) be.addEventListener('click', () => anotarEspera(s));
  $('#ins-enviar').disabled = lleno;
}

// Lista de espera (public.anotar_lista_espera, migración 2026-11-02). Sin la función: se pide escribir por el chat.
async function anotarEspera(s) {
  const f = dlg.querySelector('form'); const msg = $('#ins-espera-msg');
  const nombre = f.nombre.value.trim(); const tel = f.telefono.value.trim(); const email = f.email.value.trim().toLowerCase();
  if (nombre.length < 3 || !telefonoValido(tel)) { msg.textContent = ' Completá tu nombre y WhatsApp abajo y volvé a tocar el botón.'; f.nombre.focus(); return; }
  const o = opcionElegida();
  msg.textContent = ' Anotando…';
  try {
    const r = await rpc('anotar_lista_espera', { p_curso: (o && o.id) || s.id, p_horario: null, p_nombre: nombre, p_telefono: tel, p_email: email || null });
    msg.textContent = r && r.ok ? ` ✓ Listo, quedaste anotada (n.º ${r.posicion}). Tania te avisa por WhatsApp cuando haya lugar.` : ` No se pudo anotar (${(r && r.error) || 'error'}).`;
  } catch { msg.textContent = ' Por ahora escribile a Tania por el chat para la lista de espera.'; }
}

let diasPorSemana = 1;
const elegidos = () => [...dlg.querySelectorAll('input[name="horario"]:checked')];
function pintarAyudaDias() {
  const a = $('#ins-dias-ayuda');
  const lista = elegidos();
  a.hidden = !dlg.querySelector('input[name="horario"]');
  dlg.querySelectorAll('[data-dia-grupo]').forEach((g) => { const ok = !!g.querySelector('input:checked'); g.classList.toggle('dia-con-eleccion', ok); const m = g.querySelector('.dia-elegido'); if (m) m.hidden = !ok; });
  const fijo = 'Es tu horario fijo: el mismo día y hora todas las semanas hasta terminar el curso.';
  if (diasPorSemana === 1) { a.innerHTML = `${icono('calendar-check')} <span>1 clase por semana. ${fijo}</span>`; return; }
  const faltan = diasPorSemana - lista.length;
  a.innerHTML = `${icono('calendar-check')} <span><strong>${diasPorSemana} clases por semana: elegí ${diasPorSemana} días distintos</strong> (un horario por día) · `
    + (faltan > 0 ? `elegiste ${lista.length} de ${diasPorSemana}` : '✓ listo') + `. ${fijo}</span>`;
  a.classList.toggle('completo', faltan <= 0);
}
function elegirDia(e) {
  const el = e.target;
  if (el.name !== 'horario' || el.type !== 'checkbox') { pintarAyudaDias(); return; }
  if (el.checked) {
    // un solo horario por día: elegir otro del mismo día lo reemplaza
    dlg.querySelectorAll('input[name="horario"]:checked').forEach((x) => { if (x !== el && x.dataset.dia === el.dataset.dia) x.checked = false; });
    if (elegidos().length > diasPorSemana) { el.checked = false; $('#ins-error').textContent = `Este curso es de ${diasPorSemana} clases por semana: quitá un día antes de elegir otro.`; }
  }
  pintarAyudaDias();
}

const telefonoValido = (t) => { const d = t.replace(/[^\d+]/g, ''); return /^(\+?595|0)?9\d{8}$/.test(d) || /^\+?\d{8,15}$/.test(d); };
const emailValido = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

async function enviar(e) {
  e.preventDefault();
  const f = e.target;
  const o = opcionElegida();
  const nombre = f.nombre.value.trim(); const tel = f.telefono.value.trim(); const email = f.email.value.trim().toLowerCase(); const notas = f.notas.value.trim();
  const errores = [];
  if (!o) errores.push([dlg.querySelector('input[name="opcion"]'), MENSAJES.ELEGI_UNA_OPCION]);
  if (nombre.length < 3) errores.push([f.nombre, MENSAJES.NOMBRE_INVALIDO]);
  if (!telefonoValido(tel)) errores.push([f.telefono, MENSAJES.TELEFONO_INVALIDO]);
  if (!emailValido(email)) errores.push([f.email, MENSAJES.EMAIL_INVALIDO]);
  const conHorarios = !$('#ins-horarios').hidden && !!dlg.querySelector('input[name="horario"]');
  const marcados = conHorarios ? elegidos().map((x) => x.value) : [];
  const horario = (esPerf(actual) && horarioFijo) || (marcados.length ? marcados.join('; ') : null); // "Lunes 09:00–11:00; Jueves 16:00–18:00"
  if (conHorarios && marcados.length !== diasPorSemana) errores.push([dlg.querySelector('input[name="horario"]'), diasPorSemana > 1 ? `Elegí ${diasPorSemana} días distintos con su horario (elegiste ${marcados.length}).` : MENSAJES.ELEGI_UN_HORARIO]);
  errores.forEach(([el]) => el && el.type !== 'radio' && marcar(el, true));
  if (errores.length) { $('#ins-error').textContent = errores[0][1]; (errores[0][0] || f.nombre).focus(); return; }

  const base = { horario, curso: o.nombre, precio: o.precioVisible, monto_gs: o.matricula || 0, matricula_gs: o.matricula, sin_matricula: !o.matricula, nombre, email, telefono: tel, perf: esPerf(actual), fechaTxt: esPerf(actual) ? [(fechaPerf(actual) || {}).completo, horaPerf(actual)].filter(Boolean).join(' · ') : '' };
  if (f.sitio_web.value) { mostrarOk({ ...base, referencia: null, modo: 'registrada' }); return; } // trampa para robots

  const boton = $('#ins-enviar');
  boton.disabled = true; boton.lastElementChild.textContent = 'Enviando…';
  try {
    if (!api.enLinea()) throw Object.assign(new Error('sin-supabase'), { codigo: 'SIN_CONEXION' });
    const args = { p_curso: o.id, p_nombre: nombre, p_telefono: tel, p_email: email, p_notas: notas || null };
    if (horario) args.p_horario = horario;   // solo si la web ya tiene cupos/horarios (función nueva instalada)
    const r = await rpc('crear_inscripcion', args);
    if (!r || r.ok === false) {
      if (r && /COMPLETO|HORARIO_INVALIDO/.test(r.error || '')) { cupos = null; pintarCupos(actual); }
      throw Object.assign(new Error('inscripcion'), { codigo: (r && r.error) || 'ERROR' });
    }
    cupos = null;
    mostrarOk({ ...base, ...r, modo: 'online', id: r.id });
  } catch (err) {
    const msg = MENSAJES[err.codigo];
    if (msg) { $('#ins-error').textContent = msg; }
    else if (err.codigo === 'DEMASIADAS_SOLICITUDES') {
      mostrarOk({ ...base, modo: 'whatsapp', aviso: 'Con estos datos ya hay muchas inscripciones en las últimas 24 horas, por eso no pudimos abrir el paso de pago. Escribile a Tania por WhatsApp y ella te ayuda.' });
    } else {
      // La función todavía no está instalada o no hay conexión: se registra como solicitud (como antes) o por WhatsApp.
      let registrada = false;
      try {
        if (api.enLinea()) {
          const r = await rpc('crear_reserva', { p_servicio: o.id, p_nombre: nombre, p_telefono: tel, p_email: email, p_pago: 'total', p_notas: ['Inscripción online.', notas].filter(Boolean).join(' ') });
          registrada = !!(r && r.ok);
        }
      } catch { /* sigue por WhatsApp */ }
      mostrarOk({ ...base, modo: registrada ? 'registrada' : 'whatsapp' });
    }
  } finally {
    boton.disabled = false; etiquetaEnviar();
  }
}

function mensajeComprobante(d) {
  const m = mensajeComprobante0(d);
  return d.perf ? vocabPerf(m).replace(/Me inscribí al \*/, 'Reservé mi cupo en *').replace(/\n(Horario: [^\n]+)/, d.fechaTxt ? `\nFecha: ${d.fechaTxt}` : '\n$1') : m;
}
function mensajeComprobante0(d) {
  const conMatricula = !d.sin_matricula && d.monto_gs > 0;
  return [`¡Hola Tania! Me inscribí al *${d.curso}* desde la web.`, d.horario ? `Horario: ${d.horario}` : '', d.referencia ? `Referencia: *${d.referencia}*` : '',
    conMatricula ? `Matrícula: ${formatoGs(d.monto_gs)}` : 'Sin matrícula', `Nombre: ${d.nombre}`, `Email: ${d.email}`,
    !conMatricula ? '¿Me confirmás mi lugar?' : d.modo === 'online' ? 'Te envío el comprobante de pago de la matrícula 👇' : '¿Me pasás los datos para pagar la matrícula?'].filter(Boolean).join('\n');
}

function mensajeEfectivo(d) {
  const m = mensajeEfectivo0(d);
  return d.perf ? vocabPerf(m).replace(/Me inscribí al \*/, 'Reservé mi cupo en *') : m;
}
function mensajeEfectivo0(d) {
  return [`¡Hola Tania! Me inscribí al *${d.curso}* desde la web.`, d.horario ? `Horario: ${d.horario}` : '', d.referencia ? `Referencia: *${d.referencia}*` : '',
    `Matrícula: ${formatoGs(d.monto_gs)}`, `Nombre: ${d.nombre}`, `Email: ${d.email}`,
    '💵 Elegí *pagar en efectivo al inicio del curso* (te entrego la matrícula ese día).'].filter(Boolean).join('\n');
}

function mostrarOk(d) {
  const ok = $('#ins-ok');
  const conMatricula = !d.sin_matricula && d.monto_gs > 0;
  // Los datos de pago y el QR llegan SOLO en la respuesta de crear_inscripcion (después de inscribirse).
  const qr = conMatricula && d.qr_pago ? d.qr_pago : '';
  const datos = conMatricula ? (d.datos_pago || '').trim() : '';
  const pagoTarjeta = conMatricula && d.modo === 'online' && PAGOS && PAGOS.tarjeta && PAGOS.tarjeta.url;
  const aparte = d.perf ? '' : `<p class="ins-aparte">${icono('receipt')} ${esc(cursoAparte({ precioVisible: d.precio }))}</p>`;
  let pago = '';
  if (d.modo === 'online' && conMatricula) {
    pago = `<div class="ins-pago">
      <h3>${icono('receipt')} Cómo pagar la matrícula</h3>
      <p class="ins-pago-monto">Matrícula a pagar ahora: <strong>${formatoGs(d.monto_gs)}</strong></p>
      ${d.referencia ? `<p>Referencia de tu inscripción: <strong class="ins-ref">${esc(d.referencia)}</strong> <small>(ponela en el concepto de la transferencia)</small></p>` : ''}
      ${pagoConSelector(datos ? `<p class="ins-pago-sub">Transferencia</p><pre class="ins-datos">${esc(datos)}</pre>${botonesCopiar(datos)}` : '', qr)}
      ${!datos && !qr ? '<p>Tania te va a enviar por WhatsApp los datos para la transferencia o el QR.</p>' : ''}
      ${pagoTarjeta ? `<button type="button" class="btn btn-secundario btn-ancho" id="ins-tarjeta">${icono('credit-card')} ${esc(PAGOS.tarjeta.etiqueta || 'Pagar con tarjeta')}</button>` : ''}
    </div>`;
  } else if (d.modo === 'online') {
    pago = `<div class="ins-pago"><h3>${icono('check')} Sin matrícula</h3><p>No tenés que pagar nada para inscribirte. Tania te escribe por WhatsApp para confirmar tu lugar.</p>
      ${d.referencia ? `<p>Referencia de tu inscripción: <strong class="ins-ref">${esc(d.referencia)}</strong></p>` : ''}</div>`;
  }
  const elige = d.modo === 'online' && conMatricula && d.borrador && !!d.id;   // transferencia o efectivo
  const titulo = d.modo === 'whatsapp' || d.borrador ? '¡Ya casi!' : '¡Inscripción recibida!';
  const bajada = d.modo === 'online'
    ? (d.borrador
      ? `${esc(d.nombre.split(/\s+/)[0])}, reservamos tu lugar en <strong>${esc(d.curso)}</strong>${d.horario ? ` (${esc(d.horario)})` : ''} por 48 horas. <strong>Tu inscripción queda completa cuando enviás el comprobante de la matrícula o elegís pagar en efectivo al iniciar el curso.</strong>`
      : `${esc(d.nombre.split(/\s+/)[0])}, tu lugar en <strong>${esc(d.curso)}</strong>${d.horario ? ` (${esc(d.horario)})` : ''} quedó reservado como pendiente${conMatricula ? ' hasta que Tania reciba la matrícula' : ''}.`)
    : d.modo === 'registrada'
      ? `Tania recibió tu solicitud para <strong>${esc(d.curso)}</strong> y te va a escribir por WhatsApp${conMatricula ? ' con los datos para pagar la matrícula' : ''}.`
      : esc(d.aviso || 'Enviale tu inscripción a Tania por WhatsApp y ella te confirma los pasos.');
  const pasos = d.modo === 'online'
    ? (conMatricula
      ? '<li>Pagá la matrícula por transferencia o con el QR.</li><li><strong>Subí el comprobante</strong> o enviáselo a Tania por WhatsApp (botón de abajo): así tu inscripción le llega a ella.</li>'
      : '<li>Avisale a Tania por WhatsApp (botón de abajo) y esperá su confirmación.</li>')
    : `<li>Escribile a Tania por WhatsApp (botón de abajo).</li>${conMatricula ? '<li>Pagá la matrícula con los datos que te envíe.</li>' : ''}`;
  ok.innerHTML = `
    <h2 class="dialogo-titulo">${titulo} ${icono('check')}</h2>
    <p>${bajada}</p>
    ${elige ? `<fieldset class="opciones-pago ins-metodo"><legend>¿Cómo vas a pagar la matrícula?</legend>
      <label class="check"><input type="radio" name="ins-metodo" value="transferencia" checked> <span><strong>Transferencia o QR</strong> (ahora, con comprobante)</span></label>
      <label class="check"><input type="radio" name="ins-metodo" value="efectivo"> <span><strong>Pago en efectivo al iniciar el curso</strong> (sin transferencia)</span></label>
    </fieldset>` : ''}
    <div id="ins-via-transf">
    ${pago}
    ${aparte}
    <ol class="ins-pasos">
      ${pasos}
      ${d.perf ? `<li>Cuando Tania confirme tu cupo, te escribe por WhatsApp con la confirmación del día, la hora y cómo llegar. Al terminar el curso recibís tu <strong>certificado</strong>.</li>` : `<li>Cuando Tania confirme tu ${conMatricula ? 'matrícula' : 'inscripción'}, te manda tu <strong>código de acceso</strong> para ver las clases en <a href="${esc(urlAula())}">el Aula Virtual</a>.</li>`}
    </ol>
    <div id="ins-comprobante" hidden></div>
    </div>
    ${elige ? `<div id="ins-via-efectivo" hidden>
      <div class="ins-pago"><h3>${icono('receipt')} Pago en efectivo</h3>
        <p>Pagás la matrícula de <strong>${formatoGs(d.monto_gs)}</strong> <strong>en efectivo el día que empieza tu curso</strong>. No hace falta transferir ni subir comprobante.</p>
        <p>${d.perf ? 'Tania recibe tu reserva apenas la confirmes acá y te escribe por WhatsApp para confirmarte el cupo.' : `Tania recibe tu inscripción apenas la confirmes acá y, cuando cobra la matrícula, te manda tu <strong>código de acceso</strong> al <a href="${esc(urlAula())}">Aula Virtual</a>.`}</p>
        ${d.referencia ? `<p>Tu referencia: <strong class="ins-ref">${esc(d.referencia)}</strong></p>` : ''}</div>
      <p class="form-error" id="ins-efectivo-error" role="alert"></p>
      <button type="button" class="btn btn-primario btn-grande btn-ancho" id="ins-efectivo-ok">Confirmar inscripción (pago en efectivo)</button>
    </div>` : ''}
    <a class="btn btn-primario btn-grande btn-ancho" id="ins-wa" href="${esc(urlWa(mensajeComprobante(d)))}" target="_blank" rel="noopener">${icono('whatsapp')} ${d.modo === 'online' && conMatricula ? 'Enviar comprobante por WhatsApp' : d.modo === 'online' ? 'Avisar a Tania por WhatsApp' : 'Escribir a Tania por WhatsApp'}</a>
    <button type="button" class="btn btn-secundario btn-ancho" data-cerrar>Listo</button>`;
  if (d.perf) ok.innerHTML = vocabPerf(ok.innerHTML);
  $('#form-inscripcion').hidden = true;
  ok.hidden = false;
  ok.focus();
  if (!ok._copiar) { activarCopiar(ok); ok._copiar = true; }
  // Comprobante (requiere supabase/comprobantes.sql; si no está, queda el botón de WhatsApp de siempre).
  if (d.modo === 'online' && d.id && conMatricula) {
    datosPago('i', d.id).then((p) => {
      const caja = $('#ins-comprobante'); if (!p || !caja) return;
      const txt = mensajeComprobante(d).replace(/\nTe envío el comprobante de pago de la matrícula 👇$/, '');
      pintarComprobante(caja, { tipo: 'i', id: d.id, pago: p, conPago: false, tel: whatsapp(), mensaje: txt });
      caja.hidden = false;
      const viejo = $('#ins-wa'); if (viejo) viejo.hidden = true;
    });
  }
  // Si el paso de comprobante no se puede mostrar, el botón de WhatsApp también completa la inscripción (nunca se pierde).
  if (d.borrador && d.id) {
    const viejo = $('#ins-wa'); if (viejo) viejo.addEventListener('click', () => completarSolicitud('i', d.id));
  }
  const bt = $('#ins-tarjeta');
  if (bt) bt.addEventListener('click', () => pagarConTarjeta(d, bt));
  if (elige) prepararEfectivo(d, ok);
}

// Elección "Pago en efectivo al iniciar el curso": completa la inscripción SIN comprobante y avisa a Tania como una completa.
function prepararEfectivo(d, ok) {
  const via = (v) => {
    $('#ins-via-transf').hidden = v === 'efectivo';
    $('#ins-via-efectivo').hidden = v !== 'efectivo';
    const wa = $('#ins-wa'); if (wa) wa.hidden = v === 'efectivo' || !!$('#ins-comprobante') && !$('#ins-comprobante').hidden;
  };
  ok.querySelectorAll('input[name="ins-metodo"]').forEach((r) => r.addEventListener('change', () => via(r.value)));
  $('#ins-efectivo-ok').addEventListener('click', async (e) => {
    const b = e.currentTarget; const err = $('#ins-efectivo-error'); err.textContent = ''; b.disabled = true; b.textContent = 'Confirmando…';
    let r = null;
    try { r = await rpc('inscripcion_pago_efectivo', { p_id: d.id }); } catch { r = null; }
    if (!r || r.ok === false) {
      err.textContent = r && r.error === 'YA_PAGADA_O_COMPROBANTE' ? 'Esta inscripción ya tiene un comprobante enviado. Tania la va a confirmar.'
        : 'No pudimos confirmar tu inscripción (puede que haya vencido). Volvé a inscribirte o escribile a Tania por WhatsApp.';
      b.disabled = false; b.textContent = 'Confirmar inscripción (pago en efectivo)'; return;
    }
    ok.querySelector('.dialogo-titulo').firstChild.textContent = d.perf ? '¡Cupo reservado! ' : '¡Inscripción recibida! ';
    ok.querySelector('.ins-metodo').remove();
    $('#ins-via-efectivo').innerHTML = d.perf ? `<div class="ins-pago"><h3>${icono('check')} Pago en efectivo el día del curso</h3>
      <p>${esc(d.nombre.split(/\s+/)[0])}, tu cupo en <strong>${esc(d.curso)}</strong> quedó registrado. Tania ya fue avisada.</p>
      <p>Pagás <strong>${formatoGs(d.monto_gs)}</strong> <strong>en efectivo el día del curso</strong>. Tania te escribe por WhatsApp para confirmarte el cupo.</p></div>
      <a class="btn btn-primario btn-grande btn-ancho" href="${esc(urlWa(mensajeEfectivo(d)))}" target="_blank" rel="noopener">${icono('whatsapp')} Avisar a Tania por WhatsApp (opcional)</a>` : `<div class="ins-pago"><h3>${icono('check')} Pago en efectivo al inicio</h3>
      <p>${esc(d.nombre.split(/\s+/)[0])}, tu inscripción a <strong>${esc(d.curso)}</strong> quedó registrada. Tania ya fue avisada.</p>
      <p>Pagás la matrícula de <strong>${formatoGs(d.monto_gs)}</strong> <strong>en efectivo el día que empieza tu curso</strong>. Ella la marca como pagada cuando la cobra y te manda tu código de acceso al <a href="${esc(urlAula())}">Aula Virtual</a>.</p></div>
      <a class="btn btn-primario btn-grande btn-ancho" href="${esc(urlWa(mensajeEfectivo(d)))}" target="_blank" rel="noopener">${icono('whatsapp')} Avisar a Tania por WhatsApp (opcional)</a>`;
  });
}

// Pasarela de tarjeta (futuro): la Edge Function crea el cobro y devuelve la URL de pago de uPay/Bancard.
async function pagarConTarjeta(d, boton) {
  boton.disabled = true;
  try {
    const r = await fetch(PAGOS.tarjeta.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE.anonKey, Authorization: `Bearer ${SUPABASE.anonKey}` },
      body: JSON.stringify({ inscripcion: d.id, referencia: d.referencia }),
    });
    const j = await r.json();
    if (!r.ok || !j.url || !/^https:\/\//.test(j.url)) throw new Error(j.error || 'sin url');
    location.href = j.url;
  } catch (err) {
    console.warn('Pago con tarjeta no disponible:', err);
    api.aviso('El pago con tarjeta no está disponible ahora. Podés pagar por transferencia o QR.');
    boton.disabled = false;
  }
}
