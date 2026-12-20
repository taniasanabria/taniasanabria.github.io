/*
 * Panel de Tania (admin). Usa Supabase: Auth (email + contraseña), tablas con RLS, Storage y Realtime.
 * Solo funciona para emails cargados en la tabla public.admins (ver supabase/schema.sql).
 */
import { SUPABASE } from '../js/config.js';
import { editarImagen } from './editor-fotos.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const gs = (n) => (n || n === 0 ? 'Gs. ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '');
const CATEGORIAS = { maquillaje: 'Maquillaje', estetica: 'Estética & Hair', eventos: 'Eventos VIP', academia: 'Academia' };
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const ESTADOS = { pendiente: 'Pendiente', aprobada: 'Confirmada', pagada: 'Pagada', rechazada: 'Rechazada', cancelada: 'Cancelada' };

// 2026-12-07 · Dentro de la agenda (/agenda/ → Menú) el panel se abre "incrustado": usa la MISMA sesión de la agenda
// (el token lo entrega la agenda, que es la única que lo renueva) y muestra solo la sección pedida.
const EMBED = (() => { try { return new URLSearchParams(location.search).has('embed') && window.parent !== window && !!window.parent.agendaSesion; } catch { return false; } })();
const jwtDatos = (t) => { try { return JSON.parse(atob(String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch { return {}; } };
function clienteIncrustado() {
  const tok = () => window.parent.agendaSesion.token();
  const c = window.supabase.createClient(SUPABASE.url, SUPABASE.anonKey, { accessToken: async () => (await tok()) || null });
  const usuario = async () => { const t = await tok(); if (!t) return null; const d = jwtDatos(t); return { id: d.sub, email: d.email }; };
  const auth = {
    getUser: async () => ({ data: { user: await usuario() } }),
    getSession: async () => { const t = await tok(); return { data: { session: t ? { access_token: t, user: await usuario(), expires_at: jwtDatos(t).exp } : null } }; },
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => ({ error: null }), startAutoRefresh() {}, stopAutoRefresh() {}, refreshSession: async () => ({ error: null }),
    signInWithPassword: async () => ({ error: { message: 'Ingresá desde la agenda' } }), resetPasswordForEmail: async () => ({ error: null }),
    updateUser: async (attrs) => {
      const t = await tok();
      const r = await fetch(SUPABASE.url + '/auth/v1/user', { method: 'PUT', headers: { apikey: SUPABASE.anonKey, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(attrs) });
      if (r.ok) return { data: {}, error: null };
      const j = await r.json().catch(() => ({})); return { data: {}, error: { message: j.msg || j.message || 'HTTP ' + r.status } };
    },
  };
  try { Object.defineProperty(c, 'auth', { value: auth, configurable: true, writable: true }); } catch { c.auth = auth; }
  return c;
}
if (EMBED) {
  document.documentElement.classList.add('embed');
  // Ventanas nuevas (WhatsApp, comprobantes, aula): las abre la agenda (en la app de Android, fuera del panel).
  const abrir = (u) => { try { window.parent.agendaSesion.abrir(String(u)); } catch { location.href = u; } };
  const falsa = () => ({ closed: false, close() {}, focus() {}, document: { write() {}, close() {} }, location: { set href(u) { if (u) abrir(u); }, assign: abrir, replace: abrir } });
  window.open = (u) => { const w = falsa(); if (u && u !== 'about:blank') abrir(u); return w; };
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.hasAttribute('download') || a.getAttribute('href').startsWith('#')) return;
    const u = new URL(a.href, location.href);
    if (a.target === '_blank' || u.origin !== location.origin || !u.pathname.startsWith('/admin')) { e.preventDefault(); abrir(u.href); }
  }, true);
}
const sb = EMBED ? clienteIncrustado() : window.supabase.createClient(SUPABASE.url, SUPABASE.anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'panel-tania' },
});

const estado = {
  zona: 'Etc/GMT+3', ajustes: null, privados: null, servicios: [], albumes: [], horario: [],
  pendientesVistos: null, vista: 'dia', fechaAgenda: null, canal: null, sondeo: null, email: '',
  filtroIns: 'pendiente', cursoSel: null, lecciones: [], cursosInstalado: true,
};
const URL_AULA = new URL('../aula/', location.href).href;   // 2026-11-29: el aula completa (estado, semanas, cuotas); entra con email + código
const METODOS = { transferencia: 'Transferencia', qr: 'QR', tarjeta: 'Tarjeta', efectivo: 'Efectivo', otro: 'Otro' };

// ------------------------------------------------------------------ utilidades
let tToast;
function toast(texto, mal = false) {
  const t = $('#toast');
  t.textContent = texto;
  t.classList.toggle('mal', mal);
  t.classList.add('visible');
  clearTimeout(tToast);
  tToast = setTimeout(() => t.classList.remove('visible'), mal ? 5000 : 3200);
}
function mostrarVista(nombre) {
  for (const v of ['cargando', 'login', 'clave', 'panel']) $('#vista-' + v).hidden = v !== nombre;
}
function hoyISO() { return new Intl.DateTimeFormat('en-CA', { timeZone: estado.zona }).format(new Date()); }
function sumarDias(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function diaSemana(iso) { return new Date(iso + 'T12:00:00Z').getUTCDay(); }
function desfase(iso) {
  try {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: estado.zona, timeZoneName: 'longOffset' }).formatToParts(new Date(iso + 'T12:00:00Z')).find((x) => x.type === 'timeZoneName').value;
    return p === 'GMT' ? '+00:00' : p.replace('GMT', '');
  } catch { return '-03:00'; }
}
const instante = (fecha, hora = '00:00') => new Date(`${fecha}T${hora}:00${desfase(fecha)}`);
const fmtFecha = (d, op) => new Intl.DateTimeFormat('es-PY', { timeZone: estado.zona, ...op }).format(d);
const fmtDiaISO = (iso, op = { weekday: 'long', day: 'numeric', month: 'numeric' }) => new Intl.DateTimeFormat('es-PY', { timeZone: 'UTC', ...op }).format(new Date(iso + 'T12:00:00Z'));
const horaDe = (ts) => fmtFecha(new Date(ts), { hour: '2-digit', minute: '2-digit', hour12: false });
const fechaLocalDe = (ts) => new Intl.DateTimeFormat('en-CA', { timeZone: estado.zona }).format(new Date(ts));

function numeroWhatsApp(tel) {
  let d = String(tel || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('595')) return d;
  if (d.startsWith('0')) return '595' + d.slice(1);
  if (d.length === 9 && d.startsWith('9')) return '595' + d;
  return d;
}
const urlWhatsApp = (tel, texto) => `https://api.whatsapp.com/send?phone=${numeroWhatsApp(tel)}&text=${encodeURIComponent(texto)}`;

function textoCuando(r) {
  if (r.inicio) {
    const ini = new Date(r.inicio);
    const dia = fmtFecha(ini, { weekday: 'long', day: 'numeric', month: 'numeric' });
    return `${dia} · ${horaDe(r.inicio)}${r.fin ? '–' + horaDe(r.fin) : ''}`;
  }
  if (r.fecha_preferida) return `${fmtDiaISO(r.fecha_preferida)} · ${r.hora_preferida && r.hora_preferida !== 'a coordinar' ? r.hora_preferida : 'hora a coordinar'}`;
  return 'Fecha a coordinar';
}

function rellenar(plantilla, r) {
  const total = r.pago === 'total';
  const valores = {
    nombre: (r.cliente_nombre || '').split(/\s+/)[0],
    servicio: r.servicio_nombre,
    fecha: r.inicio ? fmtFecha(new Date(r.inicio), { weekday: 'long', day: 'numeric', month: 'numeric' }) : (r.fecha_preferida ? fmtDiaISO(r.fecha_preferida) : 'a coordinar'),
    hora: r.inicio ? horaDe(r.inicio) : (r.hora_preferida && r.hora_preferida !== 'a coordinar' ? r.hora_preferida : 'a coordinar'),
    sena: r.sena_ref || 'a coordinar',
    precio: r.precio_ref || 'a coordinar',
    monto: total ? (r.precio_ref || 'a coordinar') : (r.sena_ref || r.precio_ref || 'a coordinar'),
    pago: total ? 'el total' : 'la seña',
    datos_pago: (estado.privados && estado.privados.datos_pago) || '(te paso los datos de pago por aquí)',
  };
  return String(plantilla || '').replace(/\{(\w+)\}/g, (m, k) => (k in valores ? valores[k] : m));
}

// Mensaje de aprobación según el pago: comprobante recibido / verificado / sin comprobante (admin/mensajes-aprobacion.js)
const MENSAJE_DEPOSITO_DEF = `¡Hola {nombre}! 💄 Soy Tania Sanabria. Recibí tu solicitud de *{servicio}* para el *{fecha}* a las *{hora}* y el comprobante que enviaste, ¡gracias!\n\nRevisé mi cuenta y todavía no figura el depósito de *{monto}* ({pago}). ¿Podés confirmar si la transferencia se completó o enviarme de nuevo el comprobante, con el número de transacción si lo tenés a mano?\n\nDatos para transferir:\n{datos_pago}\n\nCuando lo vea acreditado te confirmo tu lugar. ¡Cualquier consulta, escribime!`;
function plantillaDeposito() {
  const p = estado.privados && estado.privados.mensaje_deposito;
  return (p && String(p).trim()) || MENSAJE_DEPOSITO_DEF;
}
function mensajeDeposito(x, tipo) {
  if (tipo === 'i') {
    const i = x;
    const r = {
      cliente_nombre: i.cliente_nombre,
      servicio_nombre: i.curso_nombre,
      fecha_preferida: null,
      hora_preferida: i.horario || 'a coordinar',
      inicio: null,
      sena_ref: i.monto_gs ? gs(i.monto_gs) : 'a coordinar',
      precio_ref: i.monto_gs ? gs(i.monto_gs) : 'a coordinar',
      pago: 'sena',
    };
    return rellenar(plantillaDeposito(), r).replaceAll('la seña', 'la matrícula');
  }
  return rellenar(plantillaDeposito(), x);
}
function tieneComprobante(x) { return !!(x && (x.comprobante_ruta || x.comprobante_estado === 'enviado' || x.comprobante_estado === 'no_recibido' || x.comprobante_estado === 'verificado')); }

function mensajeAprobacionReserva(r) {
  const v = {}; rellenar('{fecha}|{hora}|{monto}|{pago}', r).split('|').forEach((x, k) => { v[['fecha', 'hora', 'monto', 'pago'][k]] = x; });
  return window.mensajeAprobacion({ cert: esPerfServ(estado.servicios.find((s) => s.id === r.servicio_id)), mapa: 'https://maps.app.goo.gl/jaAUj8b6NrXWj91Z7', direccion: 'Las Residentas 460 esq. 8 de Diciembre, Zona Norte, Fernando de la Mora', tipo: 'r', nombre: r.cliente_nombre, servicio: r.servicio_nombre, fecha: v.fecha, hora: v.hora, monto: v.monto, pago: v.pago,
    comprobante_estado: r.comprobante_estado, comprobante_ruta: r.comprobante_ruta, plantilla: estado.privados.mensaje_aprobacion, datos_pago: estado.privados.datos_pago });
}
function mensajeAprobacionInscripcion(i) {
  const sp = servPerf(i); const pf = sp && window.panelPerf ? window.panelPerf.datos(sp) : null;
  return window.mensajeAprobacion({ tipo: 'i', nombre: i.cliente_nombre, curso: i.curso_nombre, horario: i.horario || '', monto: i.monto_gs ? gs(i.monto_gs) : 'a coordinar', pago: sp ? 'la reserva del cupo' : 'la matrícula',
    ...(pf ? { perf: pf, mapa: MAPA_ESTUDIO, direccion: DIRECCION_ESTUDIO } : {}),
    comprobante_estado: i.comprobante_estado, comprobante_ruta: i.comprobante_ruta, datos_pago: estado.privados && estado.privados.datos_pago,
    efectivo: i.estado === 'pendiente' && i.pago_metodo === 'efectivo' });
}

function errorLegible(error) {
  if (!error) return '';
  if (error.code === '23P01') return 'Ese horario se superpone con otra cita.';
  const ALUMNA = { FALTA_EMAIL: 'Esta alumna no tiene email. Tocá “📧 Cargar email y dar acceso” (o cargalo en la agenda) y volvé a intentar.',
    EMAIL_INVALIDO: 'Ese email no es válido.', TELEFONO_INVALIDO: 'Ese teléfono no es válido.', NOMBRE_INVALIDO: 'Escribí el nombre completo.', INSCRIPCION_NO_EXISTE: 'La inscripción ya no existe.' };
  for (const k in ALUMNA) if ((error.message || '').includes(k)) return ALUMNA[k];
  if (/null value in column "email"/.test(error.message || '')) return ALUMNA.FALTA_EMAIL;
  if (error.code === '42501' || /row-level security|permission/i.test(error.message || '')) return 'No tenés permiso para hacer esto. Volvé a ingresar.';
  if (/fetch|network|Failed/i.test(error.message || '')) return 'Sin conexión. Revisá internet e intentá de nuevo.';
  return error.message || 'Ocurrió un error.';
}

// ------------------------------------------------------------------ sonido de aviso
let audio;
function prepararAudio() {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch { /* sin audio */ }
}
function sonar() {
  if (!audio) return;
  const t = audio.currentTime;
  [[880, 0], [1320, 0.18]].forEach(([f, d]) => {
    const o = audio.createOscillator(); const g = audio.createGain();
    o.frequency.value = f; o.type = 'sine';
    g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.25, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25);
    o.connect(g).connect(audio.destination); o.start(t + d); o.stop(t + d + 0.3);
  });
  if (navigator.vibrate) navigator.vibrate([150, 80, 150]);
}
document.addEventListener('pointerdown', prepararAudio, { passive: true });

// ------------------------------------------------------------------ ingreso
async function iniciarSesion(e) {
  e.preventDefault();
  const f = e.target;
  const btn = $('#l-entrar');
  $('#login-error').textContent = '';
  if (!f.email.value.trim() || !f.clave.value) { $('#login-error').textContent = 'Completá email y contraseña.'; return; }
  btn.disabled = true; btn.textContent = 'Entrando…';
  const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.clave.value });
  btn.disabled = false; btn.textContent = 'Entrar';
  if (error) { $('#login-error').textContent = /invalid/i.test(error.message) ? 'Email o contraseña incorrectos.' : errorLegible(error); return; }
  f.clave.value = '';
  await entrarAlPanel();
}

async function entrarAlPanel(intento = 0) {
  // La sesión NO se cierra por errores de red: solo si la cuenta de verdad no es admin.
  let { data: { user } } = await sb.auth.getUser().catch(() => ({ data: {} }));
  if (!user) user = (await sb.auth.getSession()).data.session?.user || null;   // sin señal: usar la sesión guardada
  if (!user) { mostrarVista('login'); if (EMBED) { $('#login-error').textContent = 'Primero ingresá en la agenda (Menú → Ajustes → Conexión con la web).'; avisarAgenda('sinSesion'); } return; }
  const { data: esAdmin, error } = await sb.rpc('es_admin');
  if (error) {   // sin internet / servidor lento → reintentar sin cerrar sesión
    if (intento < 30) { mostrarVista('login'); $('#login-error').textContent = 'Sin conexión. Reintentando… (tu sesión sigue abierta)'; setTimeout(() => entrarAlPanel(intento + 1), Math.min(30000, 2000 * (intento + 1))); }
    return;
  }
  if (!esAdmin) {
    await sb.auth.signOut();
    mostrarVista('login');
    $('#login-error').textContent = error ? errorLegible(error) : 'Esta cuenta no tiene permiso para usar el panel.';
    return;
  }
  estado.email = user.email;
  $('#cuenta-email').textContent = 'Ingresaste como ' + user.email;
  mostrarVista('panel');
  await cargarBase();
  const hashComp = location.hash.match(/^#comprobante=([ri]):([0-9a-f-]{36})$/i);
  elegirTab(hashComp ? 'citas' : (location.hash.replace('#', '') || 'citas'), false);
  if (hashComp) abrirComprobantePorId(hashComp[1] === 'r' ? 'reservas' : 'inscripciones', hashComp[2]);
  suscribirse();
  if (EMBED) { avisarAgenda('listo'); return; }   // en la agenda: los avisos los da la agenda/app
  limpiarAvisosAnteriores(); // los avisos de reservas ahora llegan SOLO a la agenda: se da de baja cualquier suscripción vieja de este panel
}
function avisarAgenda(evento, datos) { try { window.parent.agendaSesion.evento(evento, datos); } catch { /* sin agenda */ } }
// API para la agenda (Menú): ir a una sección y volver atrás (cierra primero un diálogo abierto).
if (EMBED) {
  window.embedIr = (tab, ancla, n = 0) => {
    if ($('#vista-panel').hidden) { location.hash = tab; return; }
    if (!estado.fechaAgenda && n < 60) { setTimeout(() => window.embedIr(tab, ancla, n + 1), 250); return; }   // todavía cargando
    elegirTab(tab, false);
    if (ancla) setTimeout(() => { const el = document.getElementById(ancla); if (el) { el.scrollIntoView({ block: 'start' }); if (el.focus) el.focus({ preventScroll: true }); } }, 350);
  };
  window.embedAtras = () => {
    const d = [...document.querySelectorAll('dialog[open]')].pop();
    if (d) { d.close(); return true; }
    return false;
  };
}

// ------------------------------------------------------------------ datos base
async function cargarBase() {
  const [aj, pr, sv, al, ho] = await Promise.all([
    sb.from('ajustes').select('*').eq('id', 1).single(),
    sb.from('ajustes_privados').select('*').eq('id', 1).single(),
    sb.from('servicios').select('*').order('orden').order('nombre'),
    sb.from('albumes').select('*').order('orden'),
    sb.from('horario_semanal').select('*').order('dia').order('abre'),
  ]);
  const err = aj.error || pr.error || sv.error || al.error || ho.error;
  if (err) { toast(errorLegible(err), true); return; }
  estado.ajustes = aj.data; estado.privados = pr.data; estado.servicios = sv.data; estado.albumes = al.data; estado.horario = ho.data;
  estado.zona = aj.data.zona_horaria || 'Etc/GMT+3';
  estado.fechaAgenda = estado.fechaAgenda || hoyISO();
}

// ------------------------------------------------------------------ pestañas
const cargadores = { citas: cargarCitas, horarios: cargarHorarios, fotos: () => { cargarFotos(); window.panelIG && window.panelIG.cargar(); }, cursos: cargarCursos, servicios: pintarServicios, ajustes: pintarAjustes, resumen: () => window.panelExtras && window.panelExtras.cargar(), flyers: () => window.panelFlyers && window.panelFlyers.cargar() };
// Módulo extras.js (Resumen: métricas, recordatorios, lista de espera, certificados) usa lo mismo que el panel.
window.panelBase = { sb, estado, toast: (...a) => toast(...a), urlWhatsApp: (...a) => urlWhatsApp(...a), esc: (...a) => esc(...a) };
function elegirTab(nombre, foco = true) {
  if (!cargadores[nombre]) nombre = 'citas';
  $$('.tabs [data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === nombre)));
  $$('.tab').forEach((t) => { t.hidden = t.id !== 'tab-' + nombre; });
  history.replaceState(null, '', '#' + nombre);
  window.scrollTo(0, 0);
  cargadores[nombre]();
  if (foco) $('#tab-' + nombre + ' h2').focus?.();
}

// ------------------------------------------------------------------ citas
function tarjetaCita(r, { nueva = false } = {}) {
  const etiquetas = [`<span class="etiqueta e-${r.estado}">${ESTADOS[r.estado]}</span>`];
  if (r.comprobante_estado === 'no_recibido') etiquetas.push('<span class="etiqueta e-no-recibido">Depósito no recibido</span>');
  if (r.costo_extra) etiquetas.push('<span class="etiqueta extra">Costo adicional</span>');
  if (r.sena_ref || r.pago === 'total') etiquetas.push(`<span class="etiqueta">${r.pago === 'total' ? 'Paga el total' + (r.precio_ref ? ': ' + esc(r.precio_ref) : '') : 'Seña ' + esc(r.sena_ref || '')}</span>`);
  if (r.personas) etiquetas.push(`<span class="etiqueta">${r.personas} ${r.personas === 1 ? 'persona' : 'personas'}</span>`);
  if (r.total_gs) etiquetas.push(`<span class="etiqueta">Total: Gs. ${Number(r.total_gs).toLocaleString('es-PY')}</span>`);
  if (r.inicio && (r.fin_bloqueo || r.fin)) {
    const minsB = Math.round((new Date(r.fin_bloqueo || r.fin) - new Date(r.inicio)) / 6e4);
    if (minsB > 0) etiquetas.push(`<span class="etiqueta">⏱ ${minsB >= 60 ? Math.floor(minsB / 60) + ' h' + (minsB % 60 ? ' ' + (minsB % 60) + ' min' : '') : minsB + ' min'}</span>`);
  }
  if (!r.bloquea && r.inicio) etiquetas.push('<span class="etiqueta">No ocupa agenda</span>');
  etiquetas.push(`<span class="etiqueta">${r.origen === 'web' ? 'Desde la web' : r.origen === 'app' ? (r.app_fuente === 'calendario' ? '📅 Desde el calendario (app)' : '📱 Desde la app') : 'Cargada a mano'}</span>`);
  let acciones = '';
  if (r.estado === 'pendiente') {
    acciones = `<button type="button" class="btn btn-aprobar" data-accion="aprobar" data-id="${r.id}">✓ Aprobar</button>
      <button type="button" class="btn btn-rechazar" data-accion="rechazar" data-id="${r.id}">✕ Rechazar</button>`;
    if (tieneComprobante(r)) acciones += `<button type="button" class="btn btn-deposito" data-accion="deposito" data-id="${r.id}">💸 No recibí el depósito</button>`;
    if (!r.inscripcion_id) acciones += `<button type="button" class="btn btn-borde" data-accion="hora" data-id="${r.id}">🕒 Cambiar día/hora</button>`;
  } else if (r.estado === 'aprobada') {
    acciones = `<button type="button" class="btn btn-pagada" data-accion="pagada" data-id="${r.id}">💰 Marcar como pagada</button>
      <button type="button" class="btn btn-wa" data-accion="whatsapp" data-id="${r.id}">💬 WhatsApp</button>
      <button type="button" class="btn btn-borde" data-accion="cancelar" data-id="${r.id}">Cancelar cita</button>`;
  } else if (r.estado === 'pagada') {
    acciones = `<button type="button" class="btn btn-wa" data-accion="whatsapp" data-id="${r.id}">💬 WhatsApp</button>
      <button type="button" class="btn btn-borde" data-accion="cancelar" data-id="${r.id}">Cancelar cita</button>`;
  }
  if (!r.inscripcion_id && (r.estado === 'aprobada' || r.estado === 'pagada')) acciones += `<button type="button" class="btn btn-borde" data-accion="hora" data-id="${r.id}">🕒 Cambiar día/hora</button>`;
  return `<article class="cita estado-${r.estado}${nueva ? ' nueva' : ''}" data-reserva="${r.id}">
    <div class="cita-cuando">${esc(textoCuando(r))}</div>
    <div class="cita-servicio">${esc(r.servicio_nombre)}</div>
    ${Array.isArray(r.detalle_personas) && r.detalle_personas.length ? `<p class="cita-notas">👥 ${r.detalle_personas.map((x) => `${Number(x.cantidad) || 1}× ${esc(x.nombre || x.servicio_id)}${x.ondas ? ' + peinado' : ''}`).join(' · ')}</p>` : ''}
    <div class="cita-cliente">${esc(r.cliente_nombre)} · <a href="tel:${esc(r.cliente_telefono.replace(/[^\d+]/g, ''))}">${esc(r.cliente_telefono)}</a>${r.cliente_email ? ` · <a href="mailto:${esc(r.cliente_email)}">${esc(r.cliente_email)}</a>` : ''}</div>
    ${r.notas ? `<p class="cita-notas">📝 ${esc(r.notas)}</p>` : ''}
    <div class="etiquetas">${etiquetas.join('')}</div>
    ${bloqueComprobante('reservas', r)}
    ${acciones ? `<div class="cita-acciones">${acciones}</div>` : ''}
  </article>`;
}

const cacheReservas = new Map();

// Solicitudes que todavía no mandaron el comprobante (borradores): se ven aparte, sin aviso, y se borran solas a las 48 h.
async function cargarIncompletas() {
  const caja = $('#incompletas'); if (!caja) return;
  const { data, error } = await sb.rpc('admin_incompletas');
  if (error || !Array.isArray(data)) { caja.hidden = true; return; }
  $('#n-incompletas').textContent = data.length;
  caja.hidden = data.length === 0;
  $('#lista-incompletas').innerHTML = data.map((x) => `<article class="cita incompleta" data-incompleta="${esc(x.tipo)}:${esc(x.id)}">
    <div class="cita-cuando">${esc(fmtFecha(new Date(x.creado), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }))} · ${x.tipo === 'i' ? 'Inscripción' : 'Turno'} sin comprobante</div>
    <div class="cita-servicio">${esc(x.detalle)}</div>
    <div class="cita-cliente">${esc(x.nombre)} · <a href="tel:${esc(String(x.telefono || '').replace(/[^\d+]/g, ''))}">${esc(x.telefono)}</a>${x.email ? ` · ${esc(x.email)}` : ''}</div>
    <p class="suave">Se borra sola el ${esc(fmtFecha(new Date(x.expira), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }))}.</p>
    <div class="cita-acciones">
      <a class="btn btn-wa" target="_blank" rel="noopener" href="${esc(urlWhatsApp(x.telefono, `¡Hola ${String(x.nombre || '').split(/\s+/)[0]}! Soy Tania Sanabria. Vi que empezaste ${x.tipo === 'i' ? 'tu inscripción a ' : 'tu reserva de '}${x.detalle.split(' · ')[0].replace(/^Curso: /, '')} y no llegaste a enviar el comprobante. ¿Te ayudo a terminarla? 💛`))}">💬 WhatsApp</a>
      <button type="button" class="btn btn-borde" data-descartar="${esc(x.tipo)}:${esc(x.id)}">Descartar</button>
    </div></article>`).join('');
}

async function cargarPendientes({ avisar = false } = {}) {
  const { data, error } = await sb.from('reservas').select('*').eq('estado', 'pendiente').neq('origen', 'app')
    .order('inicio', { ascending: true, nullsFirst: false }).order('creado', { ascending: true });
  if (error) { toast(errorLegible(error), true); return; }
  cargarIncompletas();
  data.forEach((r) => cacheReservas.set(r.id, r));
  const previos = estado.pendientesVistos;
  const nuevas = previos ? data.filter((r) => !previos.has(r.id)) : [];
  estado.pendientesVistos = new Set(data.map((r) => r.id));
  // Las inscripciones a cursos tienen una "reserva espejo" (para el aviso push): se muestran en Cursos.
  const citas = data.filter((r) => !r.inscripcion_id);
  const deCursos = data.filter((r) => r.inscripcion_id);
  const n = citas.length; const nc = deCursos.length; const total = n + nc;
  $('#n-pendientes').textContent = n;
  $('#n-pendientes').classList.toggle('hay', n > 0);
  const ins = $('#insignia');
  ins.hidden = n === 0; ins.textContent = n;
  const insC = $('#insignia-cursos');
  insC.hidden = nc === 0; insC.textContent = nc;
  $('#aviso-cursos').hidden = nc === 0;
  $('#aviso-cursos-texto').textContent = nc === 1 ? '1 inscripción a un curso espera tu confirmación (matrícula).' : `${nc} inscripciones a cursos esperan tu confirmación (matrícula).`;
  document.title = (total ? `(${total}) ` : '') + 'Panel de Tania · Tania Sanabria Makeup Studio';
  $('#lista-pendientes').innerHTML = n
    ? citas.map((r) => tarjetaCita(r, { nueva: nuevas.some((x) => x.id === r.id) })).join('')
    : '<p class="vacio">No hay solicitudes pendientes. 🎉</p>';
  if (nuevas.length && (avisar || previos)) {
    // Sin sonido, aviso ni notificación del sistema: las reservas nuevas se avisan SOLO en la agenda (el panel solo se actualiza).
    const latir = nuevas.some((r) => !r.inscripcion_id) ? ins : insC;
    latir.classList.remove('latido'); void latir.offsetWidth; latir.classList.add('latido');
    if (nuevas.some((r) => r.inscripcion_id) && !$('#tab-cursos').hidden) cargarInscripciones();
  }
}

async function cargarAgenda() {
  const desde = estado.vista === 'semana' ? sumarDias(estado.fechaAgenda, -((diaSemana(estado.fechaAgenda) + 6) % 7)) : estado.fechaAgenda;
  const dias = estado.vista === 'semana' ? 7 : 1;
  const hasta = sumarDias(desde, dias);
  const a = instante(desde).toISOString();
  const b = instante(hasta).toISOString();
  const [res, bloq, ext] = await Promise.all([
    sb.from('reservas').select('*').in('estado', ['pendiente', 'aprobada', 'pagada'])
      .or(`and(inicio.gte.${a},inicio.lt.${b}),and(inicio.is.null,fecha_preferida.gte.${desde},fecha_preferida.lt.${hasta})`)
      .order('inicio', { ascending: true, nullsFirst: false }),
    sb.from('bloqueos').select('*').gte('fecha', desde).lt('fecha', hasta),
    sb.from('turnos_extra').select('*').gte('fecha', desde).lt('fecha', hasta).order('inicio'),
  ]);
  if (res.error) { toast(errorLegible(res.error), true); return; }
  res.data.forEach((r) => cacheReservas.set(r.id, r));
  $('#ag-titulo').textContent = estado.vista === 'semana'
    ? `Semana del ${fmtDiaISO(desde, { day: 'numeric', month: 'long' })} al ${fmtDiaISO(sumarDias(desde, 6), { day: 'numeric', month: 'long' })}`
    : fmtDiaISO(desde, { weekday: 'long', day: 'numeric', month: 'long' });
  const hoy = hoyISO();
  let html = '';
  for (let i = 0; i < dias; i++) {
    const d = sumarDias(desde, i);
    const delDia = res.data.filter((r) => (r.inicio ? fechaLocalDe(r.inicio) : r.fecha_preferida) === d);
    const bl = (bloq.data || []).find((x) => x.fecha === d);
    const ex = (ext.data || []).filter((x) => x.fecha === d);
    const avisos = (bl ? `<p class="aviso-dia">⛔ Día bloqueado${bl.motivo ? ': ' + esc(bl.motivo) : ''}</p>` : '')
      + ex.map((x) => `<p class="aviso-dia extra">➕ Horario extra ${x.inicio.slice(0, 5)}–${x.fin.slice(0, 5)}${x.costo_extra ? ' (costo adicional)' : ''}</p>`).join('');
    const cuerpo = delDia.length ? delDia.map((r) => tarjetaCita(r)).join('') : '<p class="vacio">Sin citas</p>';
    html += estado.vista === 'semana'
      ? `<div class="dia-agenda${d === hoy ? ' hoy' : ''}"><h4>${esc(fmtDiaISO(d))}</h4>${avisos}<div class="lista">${cuerpo}</div></div>`
      : avisos + cuerpo;
  }
  $('#agenda').innerHTML = html;
}

async function cargarCitas() { await Promise.all([cargarPendientes(), cargarAgenda(), cargarCodigos()]); }

// Códigos de acceso de alumnas (tabla alumnos: solo la admin la puede leer, RLS de cursos.sql).
async function cargarCodigos() {
  const lista = $('#lista-codigos'); if (!lista) return;
  const [al, ins] = await Promise.all([sb.from('alumnos').select('email,codigo,user_id'),
    sb.from('inscripciones').select('id,cliente_email,cliente_nombre,cliente_telefono,curso_nombre,acceso,estado').eq('acceso', true).neq('estado', 'cancelada').order('creado', { ascending: false })]);
  if (al.error) { lista.innerHTML = `<p class="vacio">${esc(errorLegible(al.error))}</p>`; return; }
  const porEmail = {}; for (const i of ins.data || []) (porEmail[i.cliente_email] ||= []).push(i);
  const filas = (al.data || []).filter((a) => porEmail[a.email]).map((a) => ({ ...a, ins: porEmail[a.email] }))
    .sort((x, y) => x.ins[0].cliente_nombre.localeCompare(y.ins[0].cliente_nombre, 'es'));
  $('#n-codigos').textContent = `(${filas.length})`;
  lista.innerHTML = filas.length ? filas.map((a) => `<article class="cita codigo-alumna" data-q="${esc((a.ins[0].cliente_nombre + ' ' + a.email).toLowerCase())}">
      <div class="cita-servicio">${esc(a.ins[0].cliente_nombre)}</div>
      <div class="cita-cliente">${esc(a.email)} · ${esc(a.ins.map((i) => i.curso_nombre).join(', '))}</div>
      <p style="margin:.4rem 0;font-size:1.25rem;letter-spacing:.12em"><code>${esc(a.codigo)}</code> <span class="suave" style="font-size:.8rem;letter-spacing:0">${a.user_id ? '· ya entró' : '· todavía no entró'}</span></p>
      <div class="cita-acciones"><button type="button" class="btn btn-borde" data-copiar-codigo="${esc(a.codigo)}">📋 Copiar código</button>
      <button type="button" class="btn btn-wa" data-reenviar-codigo="${esc(a.email)}">💬 Reenviar por WhatsApp</button></div></article>`).join('')
    : '<p class="vacio">Todavía no hay alumnas con acceso.</p>';
  for (const b of lista.querySelectorAll('[data-copiar-codigo]')) b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copiarCodigo); toast('Código copiado ✓'); } catch { prompt('Copiá el código:', b.dataset.copiarCodigo); } };
  for (const b of lista.querySelectorAll('[data-reenviar-codigo]')) b.onclick = () => { const a = filas.find((x) => x.email === b.dataset.reenviarCodigo); enviarAcceso(a.ins[0], a.codigo, null); };
  const buscar = $('#buscar-codigo'); buscar.oninput = () => { const q = buscar.value.toLowerCase().trim(); for (const el of lista.querySelectorAll('.codigo-alumna')) el.hidden = !!q && !el.dataset.q.includes(q); };
}

async function cambiarEstado(r, nuevo) {
  const { error } = await sb.from('reservas').update({ estado: nuevo }).eq('id', r.id);
  if (error) { toast(errorLegible(error), true); return false; }
  return true;
}

function abrirWhatsApp(ventana, url) {
  if (ventana && !ventana.closed) { ventana.location.href = url; return; }
  const w = window.open(url, '_blank');
  if (!w) toast('Permití las ventanas emergentes para abrir WhatsApp.', true);
}

async function accionCita(accion, id, boton) {
  const r = cacheReservas.get(id);
  if (!r) return;
  if (accion === 'whatsapp') { window.open(urlWhatsApp(r.cliente_telefono, `¡Hola ${(r.cliente_nombre || '').split(/\s+/)[0]}! Soy Tania Sanabria. `), '_blank'); return; }
  if (accion === 'hora') { abrirCambioHora('r', r); return; }
  if (accion === 'aprobar') {
    if (window.mensajeAprobacion.estadoPago(r) === 'sin' && !estado.privados.datos_pago.trim() && !confirm('Todavía no cargaste los datos de pago en Ajustes. ¿Aprobar igual?')) return;
    const ventana = window.open('', '_blank'); // se abre ya (con el toque) para que el celular no la bloquee
    boton.disabled = true;
    if (await cambiarEstado(r, 'aprobada')) {
      abrirWhatsApp(ventana, urlWhatsApp(r.cliente_telefono, mensajeAprobacionReserva(r)));
      toast('Cita confirmada ✓');
    } else if (ventana) ventana.close();
  } else if (accion === 'rechazar') {
    if (!confirm(`¿Rechazar la solicitud de ${r.cliente_nombre}? Se abrirá WhatsApp para avisarle.`)) return;
    const ventana = window.open('', '_blank');
    boton.disabled = true;
    if (await cambiarEstado(r, 'rechazada')) {
      abrirWhatsApp(ventana, urlWhatsApp(r.cliente_telefono, rellenar(estado.privados.mensaje_rechazo, r)));
      toast('Solicitud rechazada');
    } else if (ventana) ventana.close();
  } else if (accion === 'deposito') {
    if (!tieneComprobante(r)) { toast('Esta solicitud no tiene comprobante.', true); return; }
    if (!confirm(`¿Avisarle a ${r.cliente_nombre} que todavía no figura el depósito? Se abre WhatsApp con el mensaje. La solicitud sigue pendiente y el horario queda reservado.`)) return;
    const ventana = window.open('', '_blank');
    boton.disabled = true;
    const { error } = await sb.rpc('admin_deposito_no_recibido', { p_tabla: 'reservas', p_id: r.id });
    if (error) {
      // Sin la migración, igual se abre WhatsApp: el aviso le llega igual.
      console.info('No se pudo marcar “depósito no recibido” (¿falta la migración?)', error);
    }
    abrirWhatsApp(ventana, urlWhatsApp(r.cliente_telefono, mensajeDeposito(r, 'r')));
    toast(error ? 'WhatsApp listo. Para que quede marcado en el panel, hay que aplicar la migración.' : 'Aviso listo en WhatsApp · queda como “Depósito no recibido”');
  } else if (accion === 'pagada') {
    boton.disabled = true;
    if (await cambiarEstado(r, 'pagada')) toast('Marcada como pagada 💰');
  } else if (accion === 'cancelar') {
    if (!confirm(`¿Cancelar la cita de ${r.cliente_nombre}? El horario vuelve a quedar libre.`)) return;
    boton.disabled = true;
    if (await cambiarEstado(r, 'cancelada')) toast('Cita cancelada');
  }
  await cargarCitas();
}

// Cambiar día/hora de una cita ('r') o el horario de una alumna ('i'). Se guarda en la fila (web_mod = ahora),
// así la app de agenda toma el cambio en su próxima sincronización (gana el último cambio).
let edHora = null;
function abrirCambioHora(tipo, x) {
  edHora = { tipo, x };
  const f = $('#form-hora'); f.reset(); $('#hora-error').textContent = '';
  $('#hora-cita').hidden = tipo !== 'r'; $('#hora-alumna').hidden = tipo !== 'i';
  $('#dlg-hora-titulo').textContent = tipo === 'r' ? 'Cambiar día y hora de la cita' : 'Horario de la alumna';
  $('#hora-quien').textContent = tipo === 'r' ? `${x.cliente_nombre} · ${x.servicio_nombre}` : `${x.cliente_nombre} · ${x.curso_nombre}`;
  if (tipo === 'r') {
    f.fecha.value = x.inicio ? fechaLocalDe(x.inicio) : (x.fecha_preferida || hoyISO());
    f.hora.value = x.inicio ? horaDe(x.inicio) : (/^\d{1,2}:\d{2}/.test(x.hora_preferida || '') ? x.hora_preferida.slice(0, 5).padStart(5, '0') : '');
    const s = estado.servicios.find((y) => y.id === x.servicio_id);
    f.dur.value = x.inicio && x.fin ? Math.round((new Date(x.fin) - new Date(x.inicio)) / 6e4) : (s ? s.duracion_min : 60);
    if (Array.isArray(x.detalle_personas) && x.detalle_personas.length) f.dur.value = x.detalle_personas.reduce((acc, it) => acc + Math.max(1, Number(it.cantidad) || 1) * (Number(it.dur_min) || 30), 0);
    else if (x.inicio && x.fin_bloqueo) f.dur.value = Math.round((new Date(x.fin_bloqueo) - new Date(x.inicio)) / 6e4);
    mostrarDurLegible();
  } else {
    const s = estado.servicios.find((y) => y.id === x.servicio_id);
    const hs = (s && s.extra && Array.isArray(s.extra.horarios) ? s.extra.horarios : []).slice().sort((a, b) => ordenHorario(a) - ordenHorario(b));
    const n = soportaClases() ? clasesDe(s) : 1;
    const partes = String(x.horario || '').split(/\s*;\s*/).filter(Boolean);
    const igual = (h, actual) => { const p = leerHorario(h); const q = leerHorario(actual); return p && q ? p.dia === q.dia && p.ini === q.ini : sinTilde(h) === sinTilde(actual); };
    const sels = partes.map((t) => hs.find((h) => igual(h, t)));
    const conocido = partes.length > 0 && partes.length <= n && sels.every(Boolean);
    const cupos = (cuposCache && cuposCache[x.servicio_id] && cuposCache[x.servicio_id].horarios) || [];
    const occ = (h) => { const c = cupos.find((y) => y.horario === h); return c ? ` · ${c.ocupados}/${c.cupo}` : ''; };
    const grupos = new Map();
    hs.forEach((h) => { const p = leerHorario(h); const k = p ? p.dia : 'Otros'; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(h); });
    const opciones = (sel, primero) => `<option value="">${primero ? 'Sin horario asignado' : 'Elegí el día y horario'}</option>`
      + [...grupos].map(([d, l]) => `<optgroup label="${esc(d)}">${l.map((h) => `<option value="${esc(h)}"${h === sel ? ' selected' : ''}>${esc(h)}${occ(h)}</option>`).join('')}</optgroup>`).join('')
      + (primero ? `<option value="__otro"${partes.length && !conocido ? ' selected' : ''}>Otro horario…</option>` : '');
    $('#hora-alumna-n').textContent = n > 1 ? `Curso de ${n} clases por semana: elegí ${n} días distintos. Es su horario fijo todas las semanas.` : 'Curso de 1 clase por semana: mismo día y hora todas las semanas.';
    $('#hora-sel-lbl').textContent = n > 1 ? 'Día 1' : 'Día y horario del curso';
    $('#hora-sel').innerHTML = opciones(conocido ? sels[0] : null, true);
    $('#hora-sels-extra').innerHTML = Array.from({ length: n - 1 }, (_, k) => `<label for="hora-sel-${k + 2}">Día ${k + 2}</label><select id="hora-sel-${k + 2}" class="hora-sel-extra">${opciones(conocido ? sels[k + 1] : null, false)}</select>`).join('');
    f.horario_otro.value = partes.length && !conocido ? x.horario : '';
    edHora.n = n;
    mostrarOtro();
  }
  $('#dlg-hora').showModal();
}
function mostrarOtro() { const o = $('#hora-sel').value === '__otro'; $('#hora-otro').hidden = !o; $('#hora-otro-lbl').hidden = !o; $('#hora-sels-extra').hidden = o || !$('#hora-sel').value; }
/** t135u · ¿El horario choca con un turno o una clase presencial? (RPC ocupacion_horarios; sin la migración no avisa). */
async function horarioOcupado(ini, fin, propio) {
  try {
    const fecha = new Date(ini.getTime() - 3 * 3600e3).toISOString().slice(0, 10);
    const { data, error } = await sb.rpc('ocupacion_horarios', { p_desde: fecha, p_dias: 2 });
    if (error || !Array.isArray(data)) return null;
    // t191u: un turno de maquillaje figura ocupado solo 30 min (fin_bloqueo), menos que su fin guardado.
    const mismo = (o) => propio && propio.inicio && propio.fin && Date.parse(o.inicio) === Date.parse(propio.inicio)
      && Date.parse(o.fin) <= Date.parse(propio.fin) && Date.parse(o.fin) > Date.parse(o.inicio);
    return data.find((o) => !mismo(o) && Date.parse(o.inicio) < fin.getTime() && ini.getTime() < Date.parse(o.fin)) || null;
  } catch { return null; }
}
const confirmarOcupado = (o) => !o || confirm(`Ese horario ya está ocupado (turno o clase de ${horaDe(o.inicio)} a ${horaDe(o.fin)}). ¿Guardar igual?`);

async function guardarCambioHora(e) {
  e.preventDefault();
  if (!edHora) return;
  const f = e.target; const err = $('#hora-error'); const btn = f.querySelector('[type="submit"]');
  let q;
  if (edHora.tipo === 'r') {
    const dur = Math.min(Math.max(parseInt(f.dur.value, 10) || 60, 10), 15000);
    if (!f.fecha.value || !f.hora.value) { err.textContent = 'Completá fecha y hora.'; return; }
    const ini = instante(f.fecha.value, f.hora.value);
    const sEd = estado.servicios.find((y) => y.id === edHora.x.servicio_id);
    const durBloq = !edHora.x.variante_id && sEd && sEd.categoria === 'maquillaje' ? Math.min(dur, 30) : dur;
    if (!confirmarOcupado(await horarioOcupado(ini, new Date(ini.getTime() + durBloq * 6e4), edHora.x))) return;
    q = sb.from('reservas').update({ inicio: ini.toISOString(), fin: new Date(ini.getTime() + dur * 6e4).toISOString(), fecha_preferida: f.fecha.value, hora_preferida: f.hora.value }).eq('id', edHora.x.id);
  } else {
    let v;
    if ($('#hora-sel').value === '__otro') {
      v = f.horario_otro.value.trim().slice(0, 200);
      if (!v) { err.textContent = 'Escribí el horario o elegí uno de la lista.'; return; }
    } else if (!$('#hora-sel').value) {
      v = '';
    } else {
      const lista = [$('#hora-sel').value, ...$$('#hora-sels-extra select').map((x) => x.value)];
      if (lista.some((h) => !h)) { err.textContent = `Este curso es de ${edHora.n} clases por semana: elegí los ${edHora.n} días.`; return; }
      const dias = lista.map((h) => (leerHorario(h) || { dia: h }).dia);
      if (new Set(dias).size !== dias.length) { err.textContent = 'Elegí días distintos (un horario por día).'; return; }
      v = lista.sort((a, b) => ordenHorario(a) - ordenHorario(b)).join('; ');
    }
    q = sb.from('inscripciones').update({ horario: v || null }).eq('id', edHora.x.id);
  }
  btn.disabled = true;
  const { error } = await q;
  btn.disabled = false;
  if (error) { err.textContent = errorLegible(error); return; }
  $('#dlg-hora').close();
  toast('Horario actualizado ✓ · también en la app');
  if (edHora.tipo === 'r') await cargarCitas(); else await Promise.all([cargarInscripciones(), cargarCupos()]);
}

// Agregar cita a mano
function abrirNuevaCita() {
  const f = $('#form-cita');
  f.reset();
  $('#cita-error').textContent = '';
  $('#n-servicio').innerHTML = Object.entries(CATEGORIAS).map(([id, t]) => `<optgroup label="${esc(t)}">${estado.servicios.filter((s) => s.categoria === id)
    .map((s) => (s.extra?.modo === 'a_coordinar' && Array.isArray(s.extra.variantes) && s.extra.variantes.length
      ? s.extra.variantes.map((v) => `<option value="${esc(v.id)}">${esc(s.nombre)}: ${esc(v.etiqueta)} (${esc(v.precio)} · ${Number(v.duracion_min) / 60} h)${s.activo ? '' : ' (inactivo)'}</option>`).join('')
      : `<option value="${esc(s.id)}">${esc(s.nombre)}${s.activo ? '' : ' (inactivo)'}</option>`)).join('')}</optgroup>`).join('');
  f.fecha.value = estado.fechaAgenda || hoyISO();
  $('#dlg-cita').showModal();
}
function fueraDeHorario(fecha, hora, durMin) {
  const dia = diaSemana(fecha);
  if (dia === 0) return true;
  const [h, m] = hora.split(':').map(Number);
  const ini = h * 60 + m; const fin = ini + durMin;
  return !estado.horario.some((x) => x.dia === dia && ini >= toMin(x.abre) && fin <= toMin(x.cierra));
}
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
async function guardarNuevaCita(e) {
  e.preventDefault();
  const f = e.target;
  let s = estado.servicios.find((x) => x.id === f.servicio.value); let op = null;
  if (!s) {   // opción de un curso de un día "a coordinar": se agenda con la duración, el precio y la seña de esa opción
    for (const x of estado.servicios) { const v = ((x.extra && x.extra.variantes) || []).find((y) => y.id === f.servicio.value); if (v) { s = x; op = v; break; } }
  }
  const durMin = (op && Number(op.duracion_min)) || (s && s.duracion_min) || 60;
  if (!s || !f.fecha.value || !f.hora.value || f.nombre.value.trim().length < 2 || f.telefono.value.replace(/\D/g, '').length < 6) {
    $('#cita-error').textContent = 'Completá servicio, fecha, hora, nombre y teléfono.'; return;
  }
  { const ini = instante(f.fecha.value, f.hora.value);
    const durBloq = !op && s.categoria === 'maquillaje' ? Math.min(durMin, 30) : durMin;   // t191u: maquillaje ocupa 30 min
    if (!confirmarOcupado(await horarioOcupado(ini, new Date(ini.getTime() + durBloq * 6e4)))) return; }
  const btn = f.querySelector('[type="submit"]'); btn.disabled = true;
  const fila = {
    servicio_id: s.id, servicio_nombre: (op && op.nombreReserva) || s.extra?.nombreReserva || s.nombre, precio_ref: (op && op.precio) || s.precio_reserva_texto || s.precio_texto,
    sena_ref: op ? (op.sena || (s.sena_gs ? gs(s.sena_gs) : null)) : s.sena_gs ? gs(s.sena_gs) : null, inicio: instante(f.fecha.value, f.hora.value).toISOString(),
    ...(op ? { variante_id: op.id, fin: new Date(instante(f.fecha.value, f.hora.value).getTime() + durMin * 6e4).toISOString() } : {}),
    cliente_nombre: f.nombre.value.trim(), cliente_telefono: f.telefono.value.trim(), notas: f.notas.value.trim() || null,
    pago: f.pago.value, estado: f.estado.value, origen: 'admin',
    costo_extra: f.costo_extra.checked || fueraDeHorario(f.fecha.value, f.hora.value, durMin),
  };
  const { error } = await sb.from('reservas').insert(fila);
  btn.disabled = false;
  if (error) { $('#cita-error').textContent = errorLegible(error); return; }
  $('#dlg-cita').close();
  toast('Cita agregada ✓');
  estado.fechaAgenda = f.fecha.value;
  await cargarCitas();
}

// ------------------------------------------------------------------ horarios
async function cargarHorarios() {
  const { data: ho } = await sb.from('horario_semanal').select('*').order('dia').order('abre');
  estado.horario = ho || [];
  const orden = [1, 2, 3, 4, 5, 6, 0];
  $('#horario-semanal').innerHTML = orden.map((d) => {
    const h = estado.horario.find((x) => x.dia === d);
    return `<div class="dia-fila${h ? '' : ' cerrado'}" data-dia="${d}">
      <label class="check"><input type="checkbox" data-abierto ${h ? 'checked' : ''}> ${DIAS[d]}</label>
      <input type="time" step="900" data-abre value="${h ? h.abre.slice(0, 5) : '09:00'}" aria-label="${DIAS[d]}: abre">
      <input type="time" step="900" data-cierra value="${h ? h.cierra.slice(0, 5) : '18:00'}" aria-label="${DIAS[d]}: cierra">
    </div>`;
  }).join('');
  const hoy = hoyISO();
  const [bl, ex] = await Promise.all([
    sb.from('bloqueos').select('*').gte('fecha', hoy).order('fecha'),
    sb.from('turnos_extra').select('*').gte('fecha', hoy).order('fecha').order('inicio'),
  ]);
  $('#lista-bloqueos').innerHTML = (bl.data || []).length
    ? bl.data.map((b) => `<div class="item-simple"><span>⛔ ${esc(fmtDiaISO(b.fecha))}${b.motivo ? ' · ' + esc(b.motivo) : ''}</span><button type="button" class="btn btn-chico btn-borde" data-quitar-bloqueo="${b.fecha}">Quitar</button></div>`).join('')
    : '<p class="suave">No hay días bloqueados.</p>';
  $('#lista-extras').innerHTML = (ex.data || []).length
    ? ex.data.map((x) => `<div class="item-simple"><span>➕ ${esc(fmtDiaISO(x.fecha))} · ${x.inicio.slice(0, 5)}–${x.fin.slice(0, 5)}${x.costo_extra ? ' · costo adicional' : ''}</span><button type="button" class="btn btn-chico btn-borde" data-quitar-extra="${x.id}">Quitar</button></div>`).join('')
    : '<p class="suave">No hay horarios extra cargados.</p>';
}
async function guardarHorario() {
  const filas = $$('#horario-semanal .dia-fila').filter((f) => $('[data-abierto]', f).checked)
    .map((f) => ({ dia: Number(f.dataset.dia), abre: $('[data-abre]', f).value, cierra: $('[data-cierra]', f).value }));
  if (filas.some((x) => !x.abre || !x.cierra || x.abre >= x.cierra)) { toast('Revisá los horarios: la hora de cierre tiene que ser después de la de apertura.', true); return; }
  const { error } = await sb.rpc('admin_guardar_horario', { p_horario: filas });
  if (error) { toast(errorLegible(error), true); return; }
  toast('Horario guardado ✓');
  cargarHorarios();
}

// ------------------------------------------------------------------ fotos
const urlStorage = (nombre) => `${SUPABASE.url}/storage/v1/object/public/fotos/${nombre}`;
function urlMiniatura(f) {
  const ancho = f.anchos.find((a) => a >= 400) || f.anchos[f.anchos.length - 1];
  return f.origen === 'sitio' ? `../img/${f.ruta}-${ancho}.webp` : urlStorage(`${f.ruta}-${ancho}.${f.formato || 'webp'}`);
}
function opcionesDestino(actual) {
  const s = estado.servicios.map((x) => `<option value="s:${esc(x.id)}"${actual === 's:' + x.id ? ' selected' : ''}>${esc(x.nombre)}</option>`).join('');
  const a = estado.albumes.map((x) => `<option value="a:${esc(x.id)}"${actual === 'a:' + x.id ? ' selected' : ''}>${esc(x.titulo)}</option>`).join('');
  return `<optgroup label="Galería (álbumes)">${a}</optgroup><optgroup label="Servicios">${s}</optgroup>`;
}
function opcionesCopia(actual) {
  const sin = (html, v) => html.replace('<option value="' + v + '"', '<option value="' + v + '" disabled');
  return '<option value="__nuevo">➕ Crear álbum nuevo…</option>' + sin(opcionesDestino(''), actual);
}
const campoDestino = (dest) => (dest.startsWith('s:') ? { servicio_id: dest.slice(2), album_id: null } : { servicio_id: null, album_id: dest.slice(2) });
let fotosActuales = [];
async function cargarFotos() {
  const sel = $('#f-destino');
  const actual = sel.value || 'a:' + (estado.albumes[0] && estado.albumes[0].id);
  sel.innerHTML = opcionesDestino(actual);
  const { servicio_id, album_id } = campoDestino(sel.value);
  // Supabase entrega máximo 1000 filas por pedido: se traen en páginas (el álbum Instagram tiene más).
  const data = []; let error = null;
  for (let desde = 0; desde < 20000; desde += 1000) {
    let q = sb.from('fotos').select('*').order('orden').order('creado').order('id');
    q = servicio_id ? q.eq('servicio_id', servicio_id) : q.eq('album_id', album_id);
    const r = await q.range(desde, desde + 999);
    if (r.error) { error = r.error; break; }
    data.push(...r.data);
    if (r.data.length < 1000) break;
  }
  if (error) { toast(errorLegible(error), true); return; }
  fotosActuales = data;
  const vivos = new Set(data.map((f) => f.id)); for (const id of selF.ids) if (!vivos.has(id)) selF.ids.delete(id);
  $('#f-grilla').innerHTML = data.length ? data.map((f, i) => `<div class="foto-item${selF.ids.has(f.id) ? ' marcada' : ''}" data-foto="${f.id}" data-i="${i}">
      <button type="button" class="foto-check" data-check aria-label="Seleccionar foto ${i + 1}" aria-pressed="${selF.ids.has(f.id)}"></button>
      <img src="${esc(urlMiniatura(f))}" alt="${esc(f.alt || 'Foto ' + (i + 1))}" loading="lazy" width="300" height="400">
      ${i === 0 ? '<span class="foto-portada" title="Esta foto es la portada">★ Portada</span>' : ''}
      <span class="foto-num">Foto ${i + 1} de ${data.length}${f.origen === 'sitio' ? ' · original del sitio' : ''}</span>
      <div class="foto-acciones">
        <button type="button" class="btn btn-borde" data-mover="-1" ${i === 0 ? 'disabled' : ''} aria-label="Mover antes">◀ Antes</button>
        <button type="button" class="btn btn-borde" data-mover="1" ${i === data.length - 1 ? 'disabled' : ''} aria-label="Mover después">Después ▶</button>
        <button type="button" class="btn btn-borde btn-portada" data-portada ${i === 0 ? 'disabled aria-pressed="true"' : ''}>${i === 0 ? '★ Es la portada' : '☆ Usar como portada'}</button>
        <button type="button" class="btn btn-borde btn-borrar" data-borrar>🗑 Eliminar</button>
        <button type="button" class="btn btn-borde btn-editar" data-editar>✏️ Editar · recortar · logo</button>
      </div>
      <select data-cambiar-destino aria-label="Mover a otro servicio o álbum"><option value="">Mover a…</option>${opcionesDestino('')}</select>
      <select data-copiar-destino aria-label="Copiar a otro álbum (la foto queda también aquí)"><option value="">📑 Copiar a álbum…</option>${opcionesCopia(sel.value)}</select>
    </div>`).join('') : '<p class="vacio">Todavía no hay fotos aquí. Tocá “Subir fotos”.</p>';
  pintarSeleccion();
}

// ---- Selección múltiple de fotos (eliminar / mover / copiar / editar varias a la vez)
const selF = { activo: false, ids: new Set(), ultimo: -1 };
const trozos = (arr, n) => { const r = []; for (let i = 0; i < arr.length; i += n) r.push(arr.slice(i, i + n)); return r; };
function pintarSeleccion() {
  const g = $('#f-grilla'); g.classList.toggle('modo-sel', selF.activo);
  $('#f-sel-activar').hidden = selF.activo;
  const esAlbum = ($('#f-destino').value || '').startsWith('a:');
  $('#f-renombrar-album').hidden = $('#f-eliminar-album').hidden = selF.activo || !esAlbum;
  $('#f-barra-sel .barra-sel-acciones').hidden = !selF.activo;
  $('#f-barra-sel').classList.toggle('activa', selF.activo);
  $('#f-sel-contador').textContent = selF.activo ? `${selF.ids.size} de ${fotosActuales.length} seleccionadas` : '';
  const bp = $('[data-sel="portada"]'); if (bp) bp.disabled = selF.ids.size !== 1;
  for (const b of $$('[data-sel="mover"],[data-sel="copiar"],[data-sel="descripcion"],[data-sel="editar"],[data-sel="eliminar"]')) b.disabled = !selF.ids.size;
}
function marcar(item, valor) {
  const id = item.dataset.foto; const v = valor ?? !selF.ids.has(id);
  if (v) selF.ids.add(id); else selF.ids.delete(id);
  item.classList.toggle('marcada', v); item.querySelector('[data-check]')?.setAttribute('aria-pressed', String(v));
}
function activarSeleccion(on) { selF.activo = on; if (!on) { selF.ids.clear(); $$('#f-grilla .foto-item.marcada').forEach((x) => marcar(x, false)); } selF.ultimo = -1; pintarSeleccion(); }
function tocarItem(item, rango) {
  const i = Number(item.dataset.i);
  if (rango && selF.ultimo >= 0) {
    const v = !selF.ids.has(item.dataset.foto) || true; const [a, b] = [Math.min(i, selF.ultimo), Math.max(i, selF.ultimo)];
    for (const x of $$('#f-grilla .foto-item')) { const k = Number(x.dataset.i); if (k >= a && k <= b) marcar(x, v); }
  } else marcar(item);
  selF.ultimo = i; pintarSeleccion();
}
async function crearAlbum(tituloInicial = '') {
  const titulo = (prompt('Nombre del álbum nuevo:', tituloInicial) || '').trim(); if (!titulo) return null;
  const base = slug(titulo).replace(/^curso$/, 'album'); const usados = new Set(estado.albumes.map((a) => a.id));
  let id = base; for (let n = 2; usados.has(id); n++) id = `${base}-${n}`;
  const orden = estado.albumes.reduce((m, a) => Math.max(m, a.orden || 0), 0) + 10;
  const { data, error } = await sb.from('albumes').insert({ id, titulo, orden, activo: true }).select().single();
  if (error) { toast(errorLegible(error), true); return null; }
  estado.albumes.push(data); toast(`Álbum “${titulo}” creado ✓`);
  return 'a:' + id;
}
function elegirDestino(titulo) {
  return new Promise((ok) => {
    const d = $('#dlg-destino'); $('#dlg-destino-titulo').textContent = titulo;
    const actual = $('#f-destino').value;
    $('#dlg-destino-sel').innerHTML = `<option value="__nuevo">➕ Crear álbum nuevo…</option>${opcionesDestino('')}`;
    const s = $('#dlg-destino-sel'); const op = s.querySelector(`option[value="${CSS.escape(actual)}"]`); if (op) op.disabled = true;
    s.value = (s.querySelector('option:not([disabled]):not([value="__nuevo"])') || {}).value || '__nuevo';
    d.returnValue = ''; d.showModal();
    d.addEventListener('close', async () => {
      if (d.returnValue !== 'si') return ok(null);
      ok(s.value === '__nuevo' ? await crearAlbum() : s.value);
    }, { once: true });
  });
}
const elegidas = () => fotosActuales.filter((f) => selF.ids.has(f.id));
async function siguienteOrden(destino) {
  const { servicio_id, album_id } = campoDestino(destino);
  let q = sb.from('fotos').select('orden').order('orden', { ascending: false }).limit(1);
  q = servicio_id ? q.eq('servicio_id', servicio_id) : q.eq('album_id', album_id);
  const { data } = await q; return ((data && data[0] && data[0].orden) || 0) + 10;
}
// Copias de álbum: una fila nueva en fotos que reutiliza los mismos archivos (misma "origen" + "ruta"), igual que
// el botón "📑 Copiar" de la selección múltiple. Una foto que ya está en el destino (misma imagen) no se copia otra vez.
const claveFoto = (f) => f.origen + '|' + f.ruta;
async function clavesEnDestino(destino) {
  const { servicio_id, album_id } = campoDestino(destino);
  const claves = new Set();
  for (let desde = 0; desde < 20000; desde += 1000) {
    let q = sb.from('fotos').select('origen,ruta').order('id');
    q = servicio_id ? q.eq('servicio_id', servicio_id) : q.eq('album_id', album_id);
    const { data, error } = await q.range(desde, desde + 999);
    if (error) throw error;
    for (const f of data) claves.add(claveFoto(f));
    if (data.length < 1000) break;
  }
  return claves;
}
function nombreDestino(destino) {
  const { servicio_id, album_id } = campoDestino(destino);
  const x = servicio_id ? estado.servicios.find((y) => y.id === servicio_id) : estado.albumes.find((y) => y.id === album_id);
  return x ? (x.titulo || x.nombre) : destino.slice(2);
}
/** Copia las fotos al destino sin duplicar. Devuelve { copiadas, repetidas }. */
async function copiarSinDuplicar(fotos, destino) {
  const ya = await clavesEnDestino(destino);
  const nuevas = [];
  for (const f of fotos) { const k = claveFoto(f); if (ya.has(k)) continue; ya.add(k); nuevas.push(f); }
  if (nuevas.length) {
    let orden = await siguienteOrden(destino); const campo = campoDestino(destino);
    const filas = nuevas.map(({ id: _i, creado: _c, ...resto }) => ({ ...resto, ...campo, orden: (orden += 10) }));
    for (const t of trozos(filas, 200)) { const { error } = await sb.from('fotos').insert(t); if (error) throw error; }
  }
  return { copiadas: nuevas.length, repetidas: fotos.length - nuevas.length };
}
async function copiarFotoSuelta(id, destino) {
  const f = fotosActuales.find((x) => x.id === id); if (!f || !destino) { cargarFotos(); return; }
  if (destino === '__nuevo') { destino = await crearAlbum(); if (!destino) { cargarFotos(); return; } }
  const actual = $('#f-destino').value;
  if (destino === actual) { toast('Elegí un álbum distinto al que estás viendo.'); cargarFotos(); return; }
  toast('⏳ Copiando…');
  let r;
  try { r = await copiarSinDuplicar([f], destino); }
  catch (e) { toast(errorLegible(e), true); cargarFotos(); return; }
  const nombre = nombreDestino(destino);
  if (!r.copiadas) toast('Esta foto ya está en “' + nombre + '”, no se copió de nuevo.');
  else toast('Foto copiada a “' + nombre + '” ✓ · sigue también en este álbum');
  cargarFotos();
}

async function moverOCopiar(copiar) {
  const fotos = elegidas(); if (!fotos.length) return;
  const destino = await elegirDestino(`${copiar ? 'Copiar' : 'Mover'} ${fotos.length} foto${fotos.length > 1 ? 's' : ''} a…`); if (!destino) return;
  toast(`⏳ ${copiar ? 'Copiando' : 'Moviendo'} ${fotos.length} fotos…`);
  let orden = await siguienteOrden(destino); const campo = campoDestino(destino);
  try {
    if (copiar) {
      // La copia reutiliza los mismos archivos (misma "ruta"); al eliminar se verifica que nadie más los use.
      const res = await copiarSinDuplicar(fotos, destino);
      const nombre = nombreDestino(destino);
      if (!res.copiadas) { toast((fotos.length > 1 ? 'Ya estaban todas' : 'Ya estaba') + ' en “' + nombre + '”, no se copió nada de nuevo.'); activarSeleccion(false); cargarFotos(); return; }
      toast(res.copiadas + ' foto' + (res.copiadas > 1 ? 's' : '') + ' copiada' + (res.copiadas > 1 ? 's' : '') + ' ✓' + (res.repetidas ? ' · ' + res.repetidas + ' ya ' + (res.repetidas > 1 ? 'estaban' : 'estaba') + ' en ese álbum' : ''));
      activarSeleccion(false); cargarFotos(); return;
    } else {
      // Un pedido por foto para conservar el orden; en tandas de 25 en paralelo.
      for (const t of trozos(fotos, 25)) {
        const r = await Promise.all(t.map((f) => sb.from('fotos').update({ ...campo, orden: (orden += 10) }).eq('id', f.id)));
        const e = r.find((x) => x.error); if (e) throw e.error;
      }
    }
  } catch (e) { toast(errorLegible(e), true); cargarFotos(); return; }
  toast(`${fotos.length} foto${fotos.length > 1 ? 's' : ''} ${copiar ? 'copiada' : 'movida'}${fotos.length > 1 ? 's' : ''} ✓`);
  activarSeleccion(false); cargarFotos();
}
async function borrarFotosLista(fotos) {
  const ids = fotos.map((f) => f.id); const borrar = new Set(ids);
    // ¿Qué archivos siguen usados por fotos que NO se eliminan (copias en otros álbumes)?
    const rutas = [...new Set(fotos.filter((f) => f.origen === 'storage').map((f) => f.ruta))];
    const enUso = new Set();
    for (const t of trozos(rutas, 150)) {
      const { data, error } = await sb.from('fotos').select('id,ruta').in('ruta', t); if (error) throw error;
      for (const u of data) if (!borrar.has(u.id)) enUso.add(u.ruta);
    }
    for (const t of trozos(ids, 150)) { const { error } = await sb.from('fotos').delete().in('id', t); if (error) throw error; }
    const archivos = []; const vistas = new Set();
    for (const f of fotos) if (f.origen === 'storage' && !enUso.has(f.ruta) && !vistas.has(f.ruta)) { vistas.add(f.ruta); for (const w of f.anchos) archivos.push(`${f.ruta}-${w}.${f.formato || 'webp'}`); }
    for (const t of trozos(archivos, 500)) { const { error } = await sb.storage.from('fotos').remove(t); if (error) console.warn('archivos sin borrar', error); }
}
async function eliminarSeleccion() {
  const fotos = elegidas(); if (!fotos.length) return;
  if (!confirm(`¿Eliminar ${fotos.length} foto${fotos.length > 1 ? 's' : ''}? Se dejan de mostrar en el sitio. No se puede deshacer.`)) return;
  toast(`⏳ Eliminando ${fotos.length} fotos…`);
  try {
    await borrarFotosLista(fotos);
  } catch (e) { toast(errorLegible(e), true); cargarFotos(); return; }
  toast(`${fotos.length} foto${fotos.length > 1 ? 's' : ''} eliminada${fotos.length > 1 ? 's' : ''} ✓`);
  activarSeleccion(false); cargarFotos();
}
async function descripcionSeleccion() {
  const fotos = elegidas(); if (!fotos.length) return;
  const texto = prompt(`Descripción para ${fotos.length} foto${fotos.length > 1 ? 's' : ''} (la lee Google y quien usa lector de pantalla):`, fotos[0].alt || '');
  if (texto == null || !texto.trim()) return;
  for (const t of trozos(fotos.map((f) => f.id), 150)) { const { error } = await sb.from('fotos').update({ alt: texto.trim() }).in('id', t); if (error) { toast(errorLegible(error), true); return; } }
  toast('Descripción guardada ✓'); cargarFotos();
}
async function editarSeleccion() {
  const ids = elegidas().map((f) => f.id); if (!ids.length) return;
  if (ids.length > 30 && !confirm(`Vas a editar ${ids.length} fotos una por una. ¿Seguir?`)) return;
  for (const id of ids) { if (!fotosActuales.some((f) => f.id === id)) continue; await editarFotoExistente(id); }
}
const albumActual = () => { const v = $('#f-destino').value || ''; return v.startsWith('a:') ? estado.albumes.find((a) => a.id === v.slice(2)) : null; };
async function renombrarAlbum() {
  const a = albumActual(); if (!a) return;
  const t = (prompt('Nuevo nombre del álbum:', a.titulo) || '').trim(); if (!t || t === a.titulo) return;
  const { error } = await sb.from('albumes').update({ titulo: t }).eq('id', a.id);
  if (error) { toast(errorLegible(error), true); return; }
  a.titulo = t; toast('Álbum renombrado ✓'); cargarFotos();
}
async function eliminarAlbum() {
  const a = albumActual(); if (!a) return;
  const fotos = fotosActuales.slice(); const n = fotos.length;
  const d = $('#dlg-borrar-album');
  $('#ba-nombre').textContent = a.titulo;
  $('#ba-cuenta').textContent = n ? `Tiene ${n} foto${n > 1 ? 's' : ''}. ¿Qué hacemos con ellas?` : 'El álbum está vacío.';
  $('#ba-opciones').hidden = !n;
  const primero = estado.albumes.slice().sort((x, y) => (x.orden || 0) - (y.orden || 0))[0];
  const aviso = $('#ba-aviso'); aviso.hidden = !(primero && primero.id === a.id && n);
  aviso.textContent = 'Este es el primer álbum: sus fotos son las que se muestran como “Trabajos destacados” en el inicio. Después se mostrará el siguiente álbum.';
  $('#ba-destino').innerHTML = `<option value="__nuevo">➕ Crear álbum nuevo…</option>${opcionesDestino('')}`;
  const op = $('#ba-destino').querySelector(`option[value="a:${CSS.escape(a.id)}"]`); if (op) op.remove();
  $('#ba-destino').value = ($('#ba-destino').querySelector('option[value^="a:"]') || {}).value || '__nuevo';
  const pedir = n > 20; $('#ba-escribir').hidden = !pedir; $('#ba-confirmar').value = '';
  const okBtn = $('#ba-ok'); const revisar = () => { okBtn.disabled = pedir && $('#ba-confirmar').value.trim().toLowerCase() !== a.titulo.trim().toLowerCase(); };
  $('#ba-confirmar').oninput = revisar; revisar();
  d.returnValue = ''; d.showModal();
  await new Promise((ok) => d.addEventListener('close', ok, { once: true }));
  if (d.returnValue !== 'si') return;
  const que = d.querySelector('input[name="ba-que"]:checked').value;
  toast('⏳ Eliminando el álbum…');
  try {
    if (n && que === 'mover') {
      let destino = $('#ba-destino').value;
      if (destino === '__nuevo') { destino = await crearAlbum(); if (!destino) return; }
      let orden = await siguienteOrden(destino); const campo = campoDestino(destino);
      for (const t of trozos(fotos, 25)) {
        const r = await Promise.all(t.map((f) => sb.from('fotos').update({ ...campo, orden: (orden += 10) }).eq('id', f.id)));
        const e = r.find((x) => x.error); if (e) throw e.error;
      }
      $('#f-destino').innerHTML = opcionesDestino(destino); $('#f-destino').value = destino;
    } else if (n) await borrarFotosLista(fotos);
    const { error } = await sb.from('albumes').delete().eq('id', a.id); if (error) throw error;
    estado.albumes = estado.albumes.filter((x) => x.id !== a.id);
    if ($('#f-destino').value === 'a:' + a.id) $('#f-destino').value = '';
  } catch (e) { toast(errorLegible(e), true); cargarFotos(); return; }
  toast(`Álbum “${a.titulo}” eliminado ✓`); activarSeleccion(false); cargarFotos();
}

function prepararSeleccion() {
  $('#f-renombrar-album').addEventListener('click', renombrarAlbum);
  $('#f-eliminar-album').addEventListener('click', eliminarAlbum);
  const g = $('#f-grilla');
  $('#f-sel-activar').addEventListener('click', () => activarSeleccion(true));
  $('#f-nuevo-album').addEventListener('click', async () => { const d = await crearAlbum(); if (d) { $('#f-destino').innerHTML = opcionesDestino(d); $('#f-destino').value = d; activarSeleccion(false); cargarFotos(); } });
  $('#f-barra-sel').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sel]'); if (!b) return;
    const a = b.dataset.sel;
    if (a === 'todas') { $$('#f-grilla .foto-item').forEach((x) => marcar(x, true)); pintarSeleccion(); }
    if (a === 'ninguna') { $$('#f-grilla .foto-item').forEach((x) => marcar(x, false)); pintarSeleccion(); }
    if (a === 'salir') activarSeleccion(false);
    if (a === 'mover') moverOCopiar(false);
    if (a === 'copiar') moverOCopiar(true);
    if (a === 'eliminar') eliminarSeleccion();
    if (a === 'portada' && selF.ids.size === 1) { const id = [...selF.ids][0]; activarSeleccion(false); usarComoPortada(id); }
    if (a === 'descripcion') descripcionSeleccion();
    if (a === 'editar') editarSeleccion();
  });
  // En modo selección, tocar la foto la marca (Shift+clic marca un rango). El círculo activa el modo.
  g.addEventListener('click', (e) => {
    const item = e.target.closest('.foto-item'); if (!item) return;
    if (largo.hecho) { largo.hecho = false; e.preventDefault(); e.stopPropagation(); return; }
    if (e.target.closest('[data-check]')) { e.stopPropagation(); if (!selF.activo) activarSeleccion(true); tocarItem(item, e.shiftKey); return; }
    if (!selF.activo) return;
    if (e.target.closest('select')) return;
    e.preventDefault(); e.stopPropagation(); tocarItem(item, e.shiftKey);
  }, true);
  // Mantener apretado (celular) entra al modo selección y marca la foto.
  const largo = { t: 0, hecho: false, x: 0, y: 0 };
  g.addEventListener('pointerdown', (e) => {
    const item = e.target.closest('.foto-item'); if (!item || e.target.closest('button, select') || e.button) return;
    largo.x = e.clientX; largo.y = e.clientY; clearTimeout(largo.t);
    largo.t = setTimeout(() => { largo.hecho = true; if (!selF.activo) activarSeleccion(true); tocarItem(item, false); navigator.vibrate?.(30); }, 500);
  });
  const cortar = (e) => { if (e.type !== 'pointermove' || Math.hypot(e.clientX - largo.x, e.clientY - largo.y) > 10) clearTimeout(largo.t); };
  ['pointerup', 'pointercancel', 'pointermove'].forEach((t) => g.addEventListener(t, cortar));
  g.addEventListener('contextmenu', (e) => { if (e.target.closest('.foto-item')) e.preventDefault(); });
  pintarSeleccion();
}

function canvasABlob(canvas, tipo, calidad) { return new Promise((ok) => canvas.toBlob(ok, tipo, calidad)); }
async function optimizar(archivo) {
  let bmp;
  try { bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' }); }
  catch { throw new Error('No se pudo leer esta foto. Probá con una foto JPG o PNG.'); }
  const objetivo = [480, 960, 1440];
  let anchos = objetivo.filter((w) => w <= bmp.width);
  if (!anchos.length) anchos = [bmp.width];
  const salidas = [];
  let formato = 'webp';
  for (const w of anchos) {
    const h = Math.round((bmp.height * w) / bmp.width);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bmp, 0, 0, w, h);
    let blob = formato === 'webp' ? await canvasABlob(c, 'image/webp', 0.82) : null;
    if (!blob || blob.type !== 'image/webp') { formato = 'jpg'; blob = await canvasABlob(c, 'image/jpeg', 0.85); }
    salidas.push({ w, h, blob });
  }
  // Si el navegador no supo generar WebP en alguna medida, todo se guarda como JPG (mismo formato para todas).
  if (formato === 'jpg') {
    for (const s of salidas) if (s.blob.type !== 'image/jpeg') {
      const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; c.getContext('2d').drawImage(bmp, 0, 0, s.w, s.h);
      s.blob = await canvasABlob(c, 'image/jpeg', 0.85);
    }
  }
  const mayor = salidas[salidas.length - 1];
  bmp.close?.();
  return { salidas, formato, ancho: mayor.w, alto: mayor.h };
}

async function subirFotos(archivos) {
  const destino = $('#f-destino').value;
  const nombreDestino = $('#f-destino').selectedOptions[0].textContent;
  const prog = $('#f-progreso');
  prog.innerHTML = '';
  let orden = fotosActuales.reduce((m, f) => Math.max(m, f.orden), 0);
  let ok = 0;
  const editar = $('#f-editar') && $('#f-editar').checked;
  for (let archivo of archivos) {
    const linea = document.createElement('div');
    linea.textContent = `⏳ ${archivo.name}: optimizando…`;
    prog.append(linea);
    try {
      if (editar) {
        const r = await editarImagen(archivo, { titulo: archivos.length > 1 ? `Foto ${archivos.indexOf(archivo) + 1} de ${archivos.length}` : 'Editar antes de subir', acciones: [{ id: 'original', texto: 'Sin cambios' }, { id: 'subir', texto: 'Subir' }] });
        if (!r) { linea.textContent = `– ${archivo.name}: no se subió (cancelada)`; continue; }
        if (r.accion === 'subir') archivo = new File([r.blob], archivo.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
      }
      const { salidas, formato, ancho, alto } = await optimizar(archivo);
      const id = crypto.randomUUID();
      linea.textContent = `⏳ ${archivo.name}: subiendo…`;
      for (const s of salidas) {
        const { error } = await sb.storage.from('fotos').upload(`${id}-${s.w}.${formato}`, s.blob, { contentType: formato === 'webp' ? 'image/webp' : 'image/jpeg', cacheControl: '31536000', upsert: false });
        if (error) throw error;
      }
      orden += 10;
      const { error } = await sb.from('fotos').insert({ ...campoDestino(destino), origen: 'storage', ruta: id, anchos: salidas.map((s) => s.w), formato, ancho, alto, alt: `${nombreDestino}: trabajo de Tania Sanabria`, orden });
      if (error) throw error;
      const kb = Math.round(salidas.reduce((t, s) => t + s.blob.size, 0) / 1024);
      linea.textContent = `✓ ${archivo.name} (${Math.round(archivo.size / 1024)} KB → ${kb} KB)`;
      linea.className = 'ok';
      ok++;
    } catch (err) {
      linea.textContent = `✕ ${archivo.name}: ${errorLegible(err)}`;
      linea.className = 'mal';
    }
  }
  if (ok) toast(ok === 1 ? 'Foto subida ✓' : `${ok} fotos subidas ✓`);
  $('#f-archivos').value = '';
  cargarFotos();
}

async function moverFoto(id, paso) {
  const i = fotosActuales.findIndex((f) => f.id === id);
  const j = i + paso;
  if (i < 0 || j < 0 || j >= fotosActuales.length) return;
  // Se renumera toda la lista para que el orden quede prolijo.
  const lista = fotosActuales.slice();
  [lista[i], lista[j]] = [lista[j], lista[i]];
  const cambios = lista.map((f, k) => ({ f, orden: (k + 1) * 10 })).filter(({ f, orden }) => f.orden !== orden);
  const res = await Promise.all(cambios.map(({ f, orden }) => sb.from('fotos').update({ orden }).eq('id', f.id)));
  const err = res.find((r) => r.error);
  if (err) toast(errorLegible(err.error), true);
  cargarFotos();
}

// Portada = primera foto por orden. Elegir portada le da a esa fila el orden más bajo de SU álbum/servicio
// (no toca otros álbumes que compartan el mismo archivo). Avisa si esa imagen ya es portada en otro lado.
async function portadasActuales() {
  const filas = [];
  for (let desde = 0; desde < 20000; desde += 1000) {
    const r = await sb.from('fotos').select('id,servicio_id,album_id,ruta,orden,creado').order('orden').order('creado').order('id').range(desde, desde + 999);
    if (r.error) break; filas.push(...r.data); if (r.data.length < 1000) break;
  }
  const primera = new Map();
  for (const f of filas) { const g = f.album_id ? 'a:' + f.album_id : 's:' + f.servicio_id; if (!primera.has(g)) primera.set(g, f); }
  return primera;
}
function nombreGrupo(g) {
  const [t, id] = [g.slice(0, 1), g.slice(2)];
  const x = t === 'a' ? estado.albumes.find((a) => a.id === id) : estado.servicios.find((s) => s.id === id);
  return x ? (x.titulo || x.nombre) : id;
}
async function usarComoPortada(id) {
  const f = fotosActuales.find((x) => x.id === id); if (!f) return;
  if (fotosActuales[0] && fotosActuales[0].id === id) { toast('Esa foto ya es la portada'); return; }
  const actual = $('#f-destino').value;
  try {
    const otras = [...(await portadasActuales())].filter(([g, p]) => g !== actual && p.ruta === f.ruta).map(([g]) => nombreGrupo(g));
    if (otras.length && !confirm(`Atención: esta foto ya es la portada de “${otras.join('”, “')}”.\nLo ideal es que cada álbum tenga una portada distinta.\n\n¿Usarla igual como portada aquí?`)) return;
  } catch { /* si no se pudo verificar, se sigue igual */ }
  const minimo = Math.min(...fotosActuales.map((x) => x.orden || 0));
  const { error } = await sb.from('fotos').update({ orden: minimo - 1 }).eq('id', id);
  if (error) { toast(errorLegible(error), true); return; }
  toast('Portada actualizada ✓ Ya se ve en la página');
  await cargarFotos();
  $('#f-grilla').scrollIntoView({ block: 'start', behavior: 'smooth' });
}

async function borrarFoto(id) {
  const f = fotosActuales.find((x) => x.id === id);
  if (!f || !confirm('¿Eliminar esta foto? Se deja de mostrar en el sitio.')) return;
  if (f.origen === 'storage') {
    // Solo se borran los archivos si ninguna otra entrada usa la misma foto.
    const { data: usos, error: e1 } = await sb.from('fotos').select('id').eq('ruta', f.ruta);
    if (e1) { toast(errorLegible(e1), true); return; }
    if (usos.length <= 1) {
      const { error } = await sb.storage.from('fotos').remove(f.anchos.map((w) => `${f.ruta}-${w}.${f.formato || 'webp'}`));
      if (error) { toast(errorLegible(error), true); return; }
    }
  }
  const { error } = await sb.from('fotos').delete().eq('id', id);
  if (error) { toast(errorLegible(error), true); return; }
  toast('Foto eliminada');
  cargarFotos();
}

async function cambiarDestinoFoto(id, destino) {
  if (!destino) return;
  const { error } = await sb.from('fotos').update({ ...campoDestino(destino), orden: 9999 }).eq('id', id);
  if (error) { toast(errorLegible(error), true); return; }
  toast('Foto movida ✓');
  cargarFotos();
}

// Editar una foto ya subida: "Reemplazar" sube archivos nuevos (ruta nueva = el sitio muestra la versión nueva
// sin problemas de caché), actualiza la misma fila y borra los archivos viejos; "Guardar copia" agrega otra foto.
function urlGrande(f) {
  const w = Math.max(...f.anchos);
  return f.origen === 'sitio' ? new URL(`../img/${f.ruta}-${w}.webp`, location.href).href : urlStorage(`${f.ruta}-${w}.${f.formato || 'webp'}`);
}
async function subirVersiones(blob, prefijo = '') {
  const { salidas, formato, ancho, alto } = await optimizar(blob);
  const ruta = prefijo + crypto.randomUUID();
  const subidos = [];
  try {
    for (const s of salidas) {
      const nombre = `${ruta}-${s.w}.${formato}`;
      const { error } = await sb.storage.from('fotos').upload(nombre, s.blob, { contentType: formato === 'webp' ? 'image/webp' : 'image/jpeg', cacheControl: '31536000', upsert: false });
      if (error) throw error;
      subidos.push(nombre);
    }
  } catch (e) { if (subidos.length) await sb.storage.from('fotos').remove(subidos); throw e; }
  return { ruta, anchos: salidas.map((s) => s.w), formato, ancho, alto, subidos };
}
async function editarFotoExistente(id) {
  const f = fotosActuales.find((x) => x.id === id); if (!f) return;
  let r;
  try { r = await editarImagen(urlGrande(f), { titulo: 'Editar foto', acciones: [{ id: 'copia', texto: 'Copia' }, { id: 'reemplazar', texto: 'Guardar' }] }); }
  catch (e) { toast(errorLegible(e), true); return; }
  if (!r) return;
  toast('⏳ Guardando la foto editada…');
  let nueva;
  try { nueva = await subirVersiones(r.blob); } catch (e) { toast(errorLegible(e), true); return; }
  const datos = { origen: 'storage', ruta: nueva.ruta, anchos: nueva.anchos, formato: nueva.formato, ancho: nueva.ancho, alto: nueva.alto };
  if (r.accion === 'copia') {
    const { id: _i, creado: _c, ...resto } = f;
    const { error } = await sb.from('fotos').insert({ ...resto, ...datos, orden: (f.orden || 0) + 1 });
    if (error) { await sb.storage.from('fotos').remove(nueva.subidos); toast(errorLegible(error), true); return; }
    toast('Copia editada guardada ✓');
  } else {
    const { error } = await sb.from('fotos').update(datos).eq('id', f.id);
    if (error) { await sb.storage.from('fotos').remove(nueva.subidos); toast(errorLegible(error), true); return; }
    if (f.origen === 'storage') {
      const { data: usos } = await sb.from('fotos').select('id').eq('ruta', f.ruta);
      if (usos && !usos.length) await sb.storage.from('fotos').remove(f.anchos.map((w) => `${f.ruta}-${w}.${f.formato || 'webp'}`));
    }
    toast('Foto reemplazada ✓');
  }
  cargarFotos();
}

// ------------------------------------------------------------------ servicios
// "Lo que incluye": una línea por detalle. "Incluye: prueba previa" → etiqueta + texto; sin ":" → solo texto.
const detallesATexto = (ds) => (ds || []).map((d) => (d.etiqueta ? `${d.etiqueta}: ${d.texto}` : d.texto)).join('\n');
function textoADetalles(texto, previos = []) {
  const porEtiqueta = new Map(previos.filter((d) => d.etiqueta).map((d) => [d.etiqueta.toLowerCase(), d.icono]));
  return String(texto || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 30).map((l) => {
    const m = l.match(/^([^:]{2,40}):\s*(\S[\s\S]*)$/);
    const etiqueta = m ? m[1].trim() : '';
    const t = (m ? m[2] : l).trim().slice(0, 400);
    const previo = previos.find((d) => (d.etiqueta || '') === etiqueta && d.texto === t);
    return { icono: (previo && previo.icono) || (etiqueta && porEtiqueta.get(etiqueta.toLowerCase())) || 'check', ...(etiqueta ? { etiqueta } : {}), texto: t };
  });
}
const tamPdf = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round((n || 0) / 1024)) + ' KB');
const urlPdf = (ruta) => `${SUPABASE.url}/storage/v1/object/public/servicios-pdf/${ruta}`;
const CAT_SERVICIO = { maquillaje: 'Maquillaje', estetica: 'Estética & Hair', eventos: 'Eventos VIP' };

function formNuevoServicio(abierto) {
  return `<details class="servicio servicio-nuevo" data-nuevo-servicio${abierto ? ' open' : ''}>
    <summary><span class="servicio-nombre">➕ Agregar un servicio nuevo<span class="servicio-precio">Aparece en el sitio, en las reservas y en la agenda</span></span></summary>
    <form data-form-nuevo-servicio>
      <label>Categoría <select name="categoria" required>${Object.entries(CAT_SERVICIO).map(([id, t]) => `<option value="${id}">${esc(t)}</option>`).join('')}</select></label>
      <label>Nombre del servicio <input name="nombre" required maxlength="120" placeholder="Ej: Novia Diamante"></label>
      <label>Precio que se muestra <input name="precio_texto" required placeholder="Ej: Gs. 1.500.000"></label>
      <label>Seña / reserva del día en guaraníes (vacío = sin seña) <input name="sena_gs" inputmode="numeric" placeholder="Ej: 200000"></label>
      <label>Duración que se muestra <input name="duracion_texto" placeholder="Ej: 2 horas"></label>
      <label>Minutos que ocupa en la agenda <input name="duracion_min" type="number" min="10" max="720" step="5" value="60"></label>
      <label>Descripción corta <textarea name="descripcion" rows="3" placeholder="Una o dos frases"></textarea></label>
      <label>Lo que incluye (una línea por detalle; podés escribir “Título: texto”) <textarea name="detalles" rows="5" placeholder="Incluye: prueba previa y kit de retoque&#10;Duración: 2 horas"></textarea></label>
      <label class="check"><input type="checkbox" name="usa_turno" checked> Se reserva con horario de la agenda</label>
      <label class="check"><input type="checkbox" name="activo" checked> Mostrar en el sitio (activo)</label>
      <p class="suave">Después de crearlo, abrilo en la lista para subir el <strong>PDF</strong>; las <strong>fotos</strong> se suben en la pestaña Fotos.</p>
      <div class="acciones"><button type="submit" class="btn btn-principal">Crear servicio</button></div>
    </form></details>`;
}

function pintarServicios() {
  const abiertos = new Set($$('#lista-servicios details[open]').map((d) => d.dataset.servicio || (d.hasAttribute('data-nuevo-servicio') ? '__nuevo' : '')));
  $('#lista-servicios').innerHTML = formNuevoServicio(abiertos.has('__nuevo')) + Object.entries(CATEGORIAS).filter(([cat]) => cat !== 'academia').map(([cat, titulo]) => {
    const lista = estado.servicios.filter((s) => s.categoria === cat);
    return `<h3 class="categoria-titulo">${esc(titulo)}</h3>` + lista.map((s, i) => {
      const variantes = (s.extra && s.extra.variantes) || [];
      const pdf = s.extra && s.extra.pdf && /^pdf-[0-9a-f-]{36}\.pdf$/.test(s.extra.pdf.ruta || '') ? s.extra.pdf : null;
      return `<details class="servicio${s.activo ? '' : ' inactivo'}" data-servicio="${esc(s.id)}"${abiertos.has(s.id) ? ' open' : ''}>
      <summary><span class="servicio-nombre">${esc(s.nombre)}<span class="servicio-precio">${esc(s.precio_texto)}${s.sena_gs ? ' · seña ' + gs(s.sena_gs) : ''}${pdf ? ' · 📄 PDF' : ''}${s.activo ? '' : ' · OCULTO en el sitio'}</span></span></summary>
      <form data-form-servicio="${esc(s.id)}">
        <label>Nombre <input name="nombre" value="${esc(s.nombre)}" required maxlength="120"></label>
        <label>Precio que se muestra <input name="precio_texto" value="${esc(s.precio_texto)}" placeholder="Ej: Gs. 250.000"></label>
        <label>Seña / reserva del día en guaraníes (vacío = sin seña) <input name="sena_gs" inputmode="numeric" value="${s.sena_gs ?? ''}" placeholder="Ej: 100000"></label>
        <label>Duración que se muestra <input name="duracion_texto" value="${esc(s.duracion_texto || '')}" placeholder="Ej: 1 hora"></label>
        <label>Minutos que ocupa en la agenda <input name="duracion_min" type="number" min="10" max="720" step="5" value="${s.duracion_min}"></label>
        <label>Descripción corta <textarea name="descripcion" rows="3">${esc(s.descripcion)}</textarea></label>
        <label>Precio en el mensaje de reserva (opcional) <input name="precio_reserva_texto" value="${esc(s.precio_reserva_texto || '')}"></label>
        ${variantes.map((v, k) => `<div class="variante"><label>Opción: ${esc(v.etiqueta)} — precio <input name="var-precio-${k}" value="${esc(v.precio || '')}"></label>
          <label>Seña de esta opción (texto, ej. Gs. 100.000) <input name="var-sena-${k}" value="${esc(v.sena || '')}"></label></div>`).join('')}
        ${s.categoria === 'academia' ? `<label>Modalidad (opcional; si queda vacío se usa el subtítulo) <input name="modalidad" maxlength="200" value="${esc((s.extra && s.extra.modalidad) || '')}" placeholder="Ej: Presencial en el Studio + clases grabadas"></label>
        <label>Contenido del curso (un tema por línea) <textarea name="contenido" rows="5">${esc(((s.extra && s.extra.detalles) || []).map((d) => d.texto).join('\n'))}</textarea></label>`
        : `<label>Lo que incluye (una línea por detalle; podés escribir “Título: texto”) <textarea name="detalles" rows="6">${esc(detallesATexto(s.extra && s.extra.detalles))}</textarea></label>`}
        <label class="check"><input type="checkbox" name="usa_turno" ${s.usa_turno ? 'checked' : ''}> Se reserva con horario de la agenda</label>
        <label class="check"><input type="checkbox" name="activo" ${s.activo ? 'checked' : ''}> Mostrar en el sitio (activo)</label>
        <div class="acciones">
          <button type="button" class="btn btn-borde btn-chico" data-orden="-1" ${i === 0 ? 'disabled' : ''}>↑ Subir</button>
          <button type="button" class="btn btn-borde btn-chico" data-orden="1" ${i === lista.length - 1 ? 'disabled' : ''}>↓ Bajar</button>
          <button type="submit" class="btn btn-principal">Guardar</button>
        </div>
      </form>
      ${s.categoria === 'academia' ? '' : `<div class="servicio-pdf">
        <div><strong>📄 PDF del servicio</strong> <span class="suave">${pdf ? `(en el sitio aparece el botón “Descargar PDF”)` : '(sin PDF: el botón no aparece)'}</span></div>
        ${pdf ? `<p class="pdf-actual"><a href="${esc(urlPdf(pdf.ruta))}" target="_blank" rel="noopener">${esc(pdf.nombre || 'Ver PDF')}</a> <span class="suave">· ${esc(tamPdf(pdf.tam))}</span></p>` : ''}
        <div class="acciones">
          <label class="btn btn-borde btn-chico btn-subir">${pdf ? '🔁 Cambiar PDF' : '⬆️ Subir PDF'}<input type="file" accept="application/pdf" data-pdf-input="${esc(s.id)}"></label>
          ${pdf ? `<button type="button" class="btn btn-borde btn-chico" data-pdf-quitar="${esc(s.id)}">Quitar PDF</button>` : ''}
        </div>
      </div>
      <div class="servicio-peligro"><button type="button" class="btn btn-borde btn-chico btn-peligro" data-borrar-servicio="${esc(s.id)}">🗑 Eliminar este servicio</button></div>`}
      </details>`;
    }).join('');
  }).join('');
}
function extraDeServicio(s, form) {
  const extra = { ...(s.extra || {}) };
  if (Array.isArray(extra.variantes)) extra.variantes = extra.variantes.map((v, k) => ({ ...v, precio: form[`var-precio-${k}`].value.trim(), sena: form[`var-sena-${k}`].value.trim() }));
  if (s.categoria === 'academia' && form.contenido) {
    const temas = form.contenido.value.split('\n').map((t) => t.trim()).filter(Boolean).slice(0, 40);
    const modalidad = form.modalidad.value.trim();
    extra.detalles = temas.map((texto) => ({ icono: 'check', texto }));
    if (modalidad) extra.modalidad = modalidad; else delete extra.modalidad;
  } else if (form.detalles) {
    const ds = textoADetalles(form.detalles.value, extra.detalles);
    if (ds.length) { extra.detalles = ds; extra.detallesTitulo = extra.detallesTitulo || 'Detalles del Servicio'; } else { delete extra.detalles; }
  }
  return extra;
}
async function guardarServicio(form) {
  const s = estado.servicios.find((x) => x.id === form.dataset.formServicio);
  const sena = form.sena_gs.value.replace(/\D/g, '');
  const cambios = {
    nombre: form.nombre.value.trim(), precio_texto: form.precio_texto.value.trim(), sena_gs: sena ? Number(sena) : null,
    duracion_texto: form.duracion_texto.value.trim() || null, duracion_min: Number(form.duracion_min.value) || 60,
    descripcion: form.descripcion.value.trim(), precio_reserva_texto: form.precio_reserva_texto.value.trim() || null,
    usa_turno: form.usa_turno.checked, activo: form.activo.checked,
  };
  const m = cambios.precio_texto.match(/\d{1,3}(?:\.\d{3})+|\d+/);
  cambios.precio_gs = m ? Number(m[0].replace(/\./g, '')) : null;
  cambios.extra = extraDeServicio(s, form);
  if (!cambios.nombre) { toast('El nombre no puede quedar vacío.', true); return; }
  const { data, error } = await sb.from('servicios').update(cambios).eq('id', s.id).select().single();
  if (error) { toast(errorLegible(error), true); return; }
  Object.assign(s, data);
  toast('Servicio guardado ✓');
  pintarServicios();
}
async function crearServicio(form) {
  const nombre = form.nombre.value.trim();
  if (!nombre) { toast('Escribí el nombre del servicio.', true); return; }
  const base = slug(nombre) === 'curso' && !/curso/i.test(nombre) ? 'servicio' : slug(nombre);
  const usados = new Set(estado.servicios.map((x) => x.id)); let id = base; for (let n = 2; usados.has(id); n++) id = `${base}-${n}`;
  const cat = form.categoria.value;
  const precioTxt = form.precio_texto.value.trim();
  const pm = precioTxt.match(/\d{1,3}(?:\.\d{3})+|\d+/);
  const sena = form.sena_gs.value.replace(/\D/g, '');
  const evento = cat === 'eventos';
  const extra = {
    cta: evento ? 'Pedir presupuesto' : 'Agendar cita',
    accion: evento ? 'solicitar presupuesto para mi evento' : 'agendar un turno para este servicio',
    normas: [{ icono: 'hand-holding-dollar', etiqueta: 'Métodos de Pago', texto: 'Desde la web podés abonar el total o solo la seña. El saldo se abona por transferencia o QR directamente a Tania.' }],
    ...(evento ? { esEvento: true } : {}),
  };
  const ds = textoADetalles(form.detalles.value);
  if (ds.length) { extra.detalles = ds; extra.detallesTitulo = 'Detalles del Servicio'; }
  const ordenes = estado.servicios.filter((x) => x.categoria === cat).map((x) => x.orden);
  const fila = {
    id, categoria: cat, nombre, descripcion: form.descripcion.value.trim(), precio_texto: precioTxt, precio_gs: pm ? Number(pm[0].replace(/\./g, '')) : null,
    sena_gs: sena ? Number(sena) : null, duracion_texto: form.duracion_texto.value.trim() || null, duracion_min: Number(form.duracion_min.value) || 60,
    usa_turno: form.usa_turno.checked, activo: form.activo.checked, orden: (ordenes.length ? Math.max(...ordenes) : { maquillaje: 0, estetica: 70, eventos: 100 }[cat]) + 10, extra,
  };
  const btn = form.querySelector('[type=submit]'); btn.disabled = true;
  const { data, error } = await sb.from('servicios').insert(fila).select().single();
  btn.disabled = false;
  if (error) { toast(errorLegible(error), true); return; }
  estado.servicios.push(data);
  estado.servicios.sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre));
  toast('Servicio creado ✓ Ya está en el sitio, las reservas y la agenda.');
  pintarServicios();
  const det = $(`#lista-servicios details[data-servicio="${CSS.escape(data.id)}"]`);
  if (det) { det.open = true; det.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
async function subirPdfServicio(id, archivo) {
  const s = estado.servicios.find((x) => x.id === id); if (!s || !archivo) return;
  if (archivo.type !== 'application/pdf' && !/\.pdf$/i.test(archivo.name)) { toast('Elegí un archivo PDF.', true); return; }
  if (archivo.size > 15 * 1024 * 1024) { toast('El PDF pesa más de 15 MB. Probá achicarlo.', true); return; }
  const ruta = `pdf-${crypto.randomUUID()}.pdf`;
  toast('Subiendo PDF…');
  const up = await sb.storage.from('servicios-pdf').upload(ruta, archivo, { contentType: 'application/pdf', cacheControl: '3600', upsert: false });
  if (up.error) {
    toast(/bucket not found/i.test(up.error.message || '') ? 'Falta activar el almacenamiento de PDF en la base (migración del 05/12). Avisale a Harold.' : errorLegible(up.error), true); return;
  }
  const viejo = s.extra && s.extra.pdf && s.extra.pdf.ruta;
  const extra = { ...(s.extra || {}), pdf: { ruta, nombre: archivo.name.slice(0, 120), tam: archivo.size } };
  const r = await sb.from('servicios').update({ extra }).eq('id', id).select().single();
  if (r.error) { await sb.storage.from('servicios-pdf').remove([ruta]); toast(errorLegible(r.error), true); return; }
  if (viejo) await sb.storage.from('servicios-pdf').remove([viejo]);
  Object.assign(s, r.data); toast('PDF guardado ✓ Ya aparece “Descargar PDF” en el sitio.'); pintarServicios();
}
async function quitarPdfServicio(id) {
  const s = estado.servicios.find((x) => x.id === id); const viejo = s && s.extra && s.extra.pdf && s.extra.pdf.ruta;
  if (!viejo || !confirm('¿Quitar el PDF de este servicio? El botón “Descargar PDF” deja de aparecer.')) return;
  const extra = { ...s.extra }; delete extra.pdf;
  const r = await sb.from('servicios').update({ extra }).eq('id', id).select().single();
  if (r.error) { toast(errorLegible(r.error), true); return; }
  await sb.storage.from('servicios-pdf').remove([viejo]);
  Object.assign(s, r.data); toast('PDF quitado'); pintarServicios();
}
async function borrarServicio(id) {
  const s = estado.servicios.find((x) => x.id === id); if (!s) return;
  const { count } = await sb.from('reservas').select('id', { count: 'exact', head: true }).eq('servicio_id', id);
  const aviso = count ? `\n\nTiene ${count} reserva(s): se conservan en la lista, pero sin servicio. Si solo querés que no se vea, mejor destildá “Mostrar en el sitio”.` : '';
  if (!confirm(`¿Eliminar el servicio “${s.nombre}” con sus fotos y su PDF? No se puede deshacer.${aviso}`)) return;
  const fo = await sb.from('fotos').select('id,ruta,anchos,formato,origen').eq('servicio_id', id);
  const { error } = await sb.from('servicios').delete().eq('id', id);
  if (error) { toast(errorLegible(error), true); return; }
  const arch = [];
  for (const x of (fo.data || []).filter((x) => x.origen === 'storage')) {
    const { data: usos } = await sb.from('fotos').select('id').eq('ruta', x.ruta);
    if (!usos || !usos.length) arch.push(...x.anchos.map((w) => `${x.ruta}-${w}.${x.formato || 'webp'}`));
  }
  await Promise.all([arch.length ? sb.storage.from('fotos').remove(arch) : null, s.extra && s.extra.pdf ? sb.storage.from('servicios-pdf').remove([s.extra.pdf.ruta]) : null]);
  estado.servicios = estado.servicios.filter((x) => x.id !== id);
  toast('Servicio eliminado'); pintarServicios();
}
async function ordenarServicio(id, paso) {
  const s = estado.servicios.find((x) => x.id === id);
  const lista = estado.servicios.filter((x) => x.categoria === s.categoria);
  const i = lista.indexOf(s); const j = i + paso;
  if (j < 0 || j >= lista.length) return;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  const base = Math.min(...lista.map((x) => x.orden));
  const res = await Promise.all(lista.map((x, k) => ({ x, orden: base + k * 10 })).filter(({ x, orden }) => x.orden !== orden)
    .map(({ x, orden }) => sb.from('servicios').update({ orden }).eq('id', x.id).then((r) => { if (!r.error) x.orden = orden; return r; })));
  const err = res.find((r) => r.error);
  if (err) toast(errorLegible(err.error), true);
  estado.servicios.sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre));
  pintarServicios();
}

// ------------------------------------------------------------------ cursos: crear / editar / eliminar
const URL_FOTOS = `${SUPABASE.url}/storage/v1/object/public/fotos/`;
const numeroGs = (t) => { const d = String(t ?? '').replace(/\D/g, ''); return d ? Number(d) : null; };
const slug = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'curso';
const urlFlyer = (f, ancho) => (f && f.ruta ? `${URL_FOTOS}${f.ruta}-${ancho || f.anchos[0]}.${f.formato === 'jpg' ? 'jpg' : 'webp'}` : '');
const archivosFlyer = (f) => (f && f.ruta ? f.anchos.map((w) => `${f.ruta}-${w}.${f.formato === 'jpg' ? 'jpg' : 'webp'}`) : []);
const matriculaOpcion = (v) => (typeof v.matricula === 'number' ? (v.matricula > 0 ? v.matricula : null) : numeroGs(String(v.sena || '').match(/\d{1,3}(?:\.\d{3})+|\d+/)?.[0]));

// Cupos ocupados/libres (RPC pública disponibilidad_cursos; si todavía no está instalada no se muestra nada).
let cuposCache = null;
function textoCupos(id) {
  const d = cuposCache && cuposCache[id]; if (!d) return '';
  const hs = (d.horarios || []).slice();
  const n = clasesDe(estado.servicios.find((s) => s.id === id));
  const pct = d.cupo ? Math.min(100, Math.round((d.ocupados / d.cupo) * 100)) : 0;
  const alumnas = typeof d.alumnas === 'number' ? `${d.alumnas} alumna${d.alumnas === 1 ? '' : 's'} · ` : '';
  const resumen = `<div class="curso-cupos"><span>👩‍🎓 ${alumnas}${d.ocupados}/${d.cupo} lugares ocupados${soportaClases() ? ` · ${n} clase${n > 1 ? 's' : ''}/semana` : ''}</span><span class="cupos-barra" aria-hidden="true"><i style="width:${pct}%"></i></span></div>`;
  if (!hs.length) return resumen;
  const grupos = new Map();
  hs.forEach((h) => { const p = leerHorario(h.horario); const k = p ? p.dia : 'Otros'; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push({ ...h, p }); });
  const filas = [...grupos].sort((a, b) => ordenDia(a[0]) - ordenDia(b[0])).map(([dia, l]) => `<div class="cupos-dia"><span class="cupos-dia-nombre">${esc(dia.slice(0, 3))}</span><div class="cupos-dia-horas">${l.sort((x, y) => ordenHorario(x.horario) - ordenHorario(y.horario)).map((h) => {
    const est = h.disponibles <= 0 ? 'lleno' : h.ocupados > 0 ? 'parcial' : 'libre';
    const hora = h.p ? `${h.p.ini.replace(/^0/, '').replace(':00', '')}${h.p.fin ? '–' + h.p.fin.replace(/^0/, '').replace(':00', '') : ''}` : h.horario;
    return `<span class="cupo-chip ${est}" title="${esc(h.horario)}: ${h.ocupados} de ${h.cupo}"><b>${esc(hora)}</b><small>${h.ocupados}/${h.cupo}</small></span>`;
  }).join('')}</div></div>`).join('');
  const ocupados = hs.filter((h) => h.ocupados > 0).length;
  return resumen + `<details class="cupos-detalle"><summary>🕒 Horarios (${hs.length})${ocupados ? ` · ${ocupados} con alumnas` : ''} <span class="flecha" aria-hidden="true">▾</span></summary>
    <div class="cupos-grilla">${filas}</div>
    <p class="cupos-leyenda"><span class="cupo-chip libre"></span>libre <span class="cupo-chip parcial"></span>con alumnas <span class="cupo-chip lleno"></span>completo</p></details>`;
}
// Clases por semana: solo se activan cuando la base ya tiene clases-por-semana.sql (disponibilidad_cursos trae clases_semana).
const soportaClases = () => !!cuposCache && Object.values(cuposCache).some((d) => d && 'clases_semana' in d);
const ordenDia = (d) => { const k = DIAS_CURSO.indexOf(d); return k < 0 ? 99 : k; };
function inferirClases(c) {
  const t = sinTilde([c && c.descripcion, c && c.duracion_texto, c && JSON.stringify(c.extra || {})].join(' '));
  const m = t.match(/(\d|una|un|dos|tres)\s+(?:clases?|veces|dias?)\s*(?:semanal|semanales|por semana|a la semana|x semana)/);
  if (!m) return 1;
  const n = { una: 1, un: 1, dos: 2, tres: 3 }[m[1]] || parseInt(m[1], 10);
  return Math.min(Math.max(n || 1, 1), 3);
}
function clasesDe(c) {
  const v = parseInt(c && c.extra && c.extra.clases_semana, 10);
  return v >= 1 && v <= 3 ? v : inferirClases(c);
}
async function cargarCupos() {
  const { data, error } = await sb.rpc('disponibilidad_cursos');
  cuposCache = error ? null : data;
  pintarCursosAdmin();
  if (window.panelPerf) window.panelPerf.pintar();
}

function pintarCursosAdmin() {
  const lista = cursos();
  $('#lista-cursos-admin').innerHTML = lista.length ? lista.map((c, i) => {
    const ex = c.extra || {};
    const ops = (ex.variantes || []).length ? ex.variantes.map((v) => ({ etiqueta: v.etiqueta, precio: v.precio, mat: matriculaOpcion(v) })) : [{ etiqueta: '', precio: c.precio_texto, mat: c.sena_gs || null }];
    const datos = ops.map((o) => `${o.etiqueta ? esc(o.etiqueta) + ': ' : ''}${o.mat ? 'matrícula ' + gs(o.mat) : 'sin matrícula'}${o.precio ? ' · curso ' + esc(o.precio) : ''}`).join('<br>');
    const mini = ex.flyer && ex.flyer.ruta ? `<img class="miniatura" src="${esc(urlFlyer(ex.flyer, ex.flyer.anchos[0]))}" alt="" loading="lazy">` : '<span class="miniatura" aria-hidden="true">🎓</span>';
    return `<div class="curso-admin${c.activo ? '' : ' inactivo'}" data-curso-admin="${esc(c.id)}">${mini}
      <div><div class="curso-nombre">${esc(c.nombre)}${c.activo ? '' : ' · <em>oculto</em>'}</div><div class="curso-datos">${datos}</div>${textoCupos(c.id)}</div>
      <div class="acciones">
        <button type="button" class="btn btn-borde btn-chico" data-cu="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir ${esc(c.nombre)}">↑</button>
        <button type="button" class="btn btn-borde btn-chico" data-cu="1" ${i === lista.length - 1 ? 'disabled' : ''} aria-label="Bajar ${esc(c.nombre)}">↓</button>
        <button type="button" class="btn btn-principal btn-chico" data-cu="editar">Editar</button>
      </div></div>`;
  }).join('') : '<p class="vacio">Todavía no hay cursos. Tocá “＋ Nuevo curso”.</p>';
}

// Estado del editor: flyer nuevo subido (todavía sin guardar) y flyer original.
let edCurso = null;
function filaOpcion(v = {}) {
  const k = crypto.randomUUID().slice(0, 8);
  const mat = matriculaOpcion(v);
  return `<div class="opcion-curso" data-opcion="${esc(v.id || '')}">
    <label class="ancho">Nombre de la opción <input name="op-etiqueta" maxlength="80" value="${esc(v.etiqueta || '')}" placeholder="Ej: Regular (3 meses)" aria-describedby="op-${k}"></label>
    <label>Matrícula (Gs.) <input name="op-matricula" inputmode="numeric" value="${mat ?? ''}" placeholder="vacío = sin matrícula"></label>
    <label>Precio del curso <input name="op-precio" maxlength="80" value="${esc(v.precio || '')}" placeholder="Ej: Gs. 500.000 / mes"></label>
    <button type="button" class="btn btn-borde btn-chico ancho" data-quitar-opcion id="op-${k}">Quitar esta opción</button>
  </div>`;
}
function contenidoATexto(ex) {
  if ((ex.secciones || []).length && !(ex.detalles || []).length) return ex.secciones.map((s) => `# ${s.titulo}\n${(s.items || []).join('\n')}`).join('\n');
  return (ex.detalles || []).map((d) => (d.etiqueta ? `${d.etiqueta}: ${d.texto}` : d.texto)).join('\n');
}
function textoAContenido(texto, previos = []) {
  const linea = (d) => (d.etiqueta ? `${d.etiqueta}: ${d.texto}` : d.texto);
  const lineas = texto.split('\n').map((t) => t.trim()).filter(Boolean).slice(0, 80);
  if (lineas.some((l) => l.startsWith('#'))) {
    const secciones = [];
    for (const l of lineas) {
      if (l.startsWith('#')) secciones.push({ titulo: l.replace(/^#+\s*/, '').slice(0, 120), items: [] });
      else { if (!secciones.length) secciones.push({ titulo: 'Contenido', items: [] }); secciones[secciones.length - 1].items.push(l.slice(0, 300)); }
    }
    return { secciones: secciones.filter((s) => s.titulo || s.items.length), detalles: [] };
  }
  // Se conservan el ícono y la etiqueta de los temas que no cambiaron.
  return { secciones: [], detalles: lineas.map((texto) => previos.find((d) => linea(d) === texto) || { icono: 'check', texto: texto.slice(0, 300) }) };
}
function pintarFlyerEditor() {
  const f = edCurso.flyer;
  $('#cu-flyer-vista').hidden = !f; $('#cu-flyer-quitar').hidden = !f; $('#cu-flyer-editar').hidden = !f;
  $('#cu-flyer-texto').textContent = f ? 'Cambiar flyer' : 'Subir flyer';
  if (f) $('#cu-flyer-img').src = urlFlyer(f, f.anchos[Math.min(1, f.anchos.length - 1)]);
}
// Días y horarios del curso: filas (día + desde + hasta) que se guardan como texto "Lunes 09:00–11:00"
// (formato canónico, guion largo). También se leen los viejos "Martes 18:00" (solo hora de inicio).
// Es el mismo texto que usa la web (cupos por horario) y la app de agenda.
const DIAS_CURSO = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const sinTilde = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MAX_HORARIOS = 40;
const BLOQUES_LV = [['09:00', '11:00'], ['12:00', '14:00'], ['16:00', '18:00'], ['18:00', '20:00']];
/** Horarios estándar de Tania: lunes a viernes 4 turnos, sábados sin el de 18 a 20. */
const HORARIOS_ESTANDAR = DIAS_CURSO.slice(0, 6).flatMap((d) => (d === 'Sábado' ? BLOQUES_LV.slice(0, 3) : BLOQUES_LV).map(([a, b]) => `${d} ${a}–${b}`));
const hhmm = (h, m) => `${String(h).padStart(2, '0')}:${m}`;
/** "Lunes 09:00–11:00" | "Lunes 9:00 - 11:00" | "Martes 18:00" → { dia, ini, fin } o null. */
function leerHorario(texto) {
  const m = String(texto || '').trim().match(/^([A-Za-zÁÉÍÓÚáéíóú]+)\.?\s+(\d{1,2}):(\d{2})(?:\s*(?:–|—|-|a)\s*(\d{1,2}):(\d{2}))?\s*(?:hs?\.?)?$/i);
  if (!m) return null;
  const dia = DIAS_CURSO.find((d) => sinTilde(d) === sinTilde(m[1]));
  return dia ? { dia, ini: hhmm(m[2], m[3]), fin: m[4] ? hhmm(m[4], m[5]) : '' } : null;
}
const textoHorario = (dia, ini, fin) => (ini ? `${dia} ${ini}${fin && fin > ini ? '–' + fin : ''}` : '');
const ordenHorario = (t) => { const p = leerHorario(t); return p ? DIAS_CURSO.indexOf(p.dia) * 1e4 + Number(p.ini.replace(':', '')) : 9e4; };
function filaHorario(texto = '') {
  const p = leerHorario(texto);
  const libre = texto && !p;
  const div = document.createElement('div');
  div.className = 'horario-fila' + (libre ? ' libre' : '');
  div.innerHTML = libre
    ? `<input type="text" data-libre maxlength="80" value="${esc(texto)}" aria-label="Horario (texto libre)"><button type="button" class="btn" data-quitar-horario aria-label="Quitar">✕</button>`
    : `<select data-dia aria-label="Día">${DIAS_CURSO.map((d) => `<option${p && d === p.dia ? ' selected' : ''}>${d}</option>`).join('')}</select>
       <input type="time" data-hora step="900" value="${p ? p.ini : '09:00'}" aria-label="Desde">
       <span class="horario-a" aria-hidden="true">a</span>
       <input type="time" data-fin step="900" value="${p ? p.fin : '11:00'}" aria-label="Hasta">
       <button type="button" class="btn" data-quitar-horario aria-label="Quitar">✕</button>`;
  return div;
}
function pintarFilasHorario() {
  const cont = $('#cu-horarios-filas');
  cont.innerHTML = '';
  $('#form-curso').horarios.value.split('\n').map((t) => t.trim()).filter(Boolean).forEach((t) => cont.append(filaHorario(t)));
  if (!cont.children.length) cont.innerHTML = '<p class="suave" data-vacio>Sin horarios: la web muestra “Horarios a confirmar”. Tocá “Cargar horarios estándar” para empezar.</p>';
  $('#cu-horarios-cuenta').textContent = cont.querySelector('.horario-fila') ? `${cont.querySelectorAll('.horario-fila').length} horarios` : '';
}
function sincronizarHorarios() {
  let malo = false;
  const filas = $$('#cu-horarios-filas .horario-fila').map((f) => {
    const libre = $('[data-libre]', f);
    if (libre) return libre.value.trim();
    const ini = $('[data-hora]', f).value; const fin = $('[data-fin]', f).value;
    const err = !!(ini && fin && fin <= ini); f.classList.toggle('error', err); malo = malo || err;
    return textoHorario($('[data-dia]', f).value, ini, err ? '' : fin);
  }).filter(Boolean);
  $('#form-curso').horarios.value = [...new Set(filas)].join('\n');
  $('#cu-horarios-cuenta').textContent = filas.length ? `${filas.length} horarios` : '';
  return !malo;
}
document.addEventListener('click', (e) => {
  if (e.target.closest('#cu-horario-agregar')) {
    const cont = $('#cu-horarios-filas');
    cont.querySelector('[data-vacio]')?.remove();
    if (cont.children.length >= MAX_HORARIOS) { toast(`Máximo ${MAX_HORARIOS} horarios por curso.`, true); return; }
    const ult = cont.lastElementChild;
    const nueva = filaHorario();
    if (ult && $('[data-dia]', ult)) { $('[data-dia]', nueva).value = $('[data-dia]', ult).value; $('[data-hora]', nueva).value = $('[data-fin]', ult).value || $('[data-hora]', ult).value; }
    cont.append(nueva); sincronizarHorarios();
  }
  if (e.target.closest('#cu-horario-estandar')) {
    const f = $('#form-curso');
    if (f.horarios.value.trim() && !confirm('¿Reemplazar los horarios de este curso por los estándar?\n\nLunes a viernes: 09:00–11:00, 12:00–14:00, 16:00–18:00 y 18:00–20:00.\nSábados: 09:00–11:00, 12:00–14:00 y 16:00–18:00.')) return;
    f.horarios.value = HORARIOS_ESTANDAR.join('\n'); pintarFilasHorario(); toast('Horarios estándar cargados. Tocá Guardar para publicarlos.');
  }
  const q = e.target.closest('[data-quitar-horario]');
  if (q) { q.closest('.horario-fila').remove(); sincronizarHorarios(); if (!$('#cu-horarios-filas').children.length) pintarFilasHorario(); }
});
document.addEventListener('change', (e) => { if (e.target.closest('#cu-horarios-filas')) sincronizarHorarios(); });

function abrirEditorCurso(id) {
  const c = id ? estado.servicios.find((s) => s.id === id) : null;
  const ex = (c && c.extra) || {};
  edCurso = { id: c ? c.id : null, original: ex.flyer || null, flyer: ex.flyer || null, subidos: [] };
  const f = $('#form-curso'); f.reset(); $('#curso-error').textContent = '';
  $('#dlg-curso-titulo').textContent = c ? 'Editar curso' : 'Nuevo curso';
  $('#cu-borrar').hidden = !c;
  f.nombre.value = c ? c.nombre : '';
  f.descripcion.value = c ? c.descripcion : '';
  f.matricula.value = c && c.sena_gs ? c.sena_gs : '';
  f.precio.value = c ? c.precio_texto : '';
  f.modalidad.value = ex.modalidad || ex.subtitulo || '';
  f.duracion.value = (c && c.duracion_texto) || '';
  f.meses.value = ex.meses_total || '';
  f.cupo.value = ex.cupo_max || '';
  f.clases_semana.value = String(c ? clasesDe(c) : 1);
  f.horarios.value = (Array.isArray(ex.horarios) ? ex.horarios : []).join('\n');
  pintarFilasHorario();
  f.contenido_titulo.value = ex.detallesTitulo || '';
  f.contenido.value = contenidoATexto(ex);
  f.destacados.value = (ex.beneficios || []).map((b) => b.texto).join('\n');
  f.nombre_inscripcion.value = ex.nombreReserva || '';
  f.activo.checked = c ? c.activo : true;
  $('#cu-opciones').innerHTML = (ex.variantes || []).map((v) => filaOpcion(v)).join('');
  pintarFlyerEditor();
  $('#dlg-curso').showModal();
  $('#form-curso').scrollTop = 0;
}

async function subirFlyer(archivo) {
  if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) { toast('El flyer tiene que ser una imagen JPG, PNG o WEBP.', true); return; }
  const info = $('#cu-flyer-info'); const antes = info.textContent;
  info.textContent = '⏳ Optimizando el flyer…'; $('#cu-guardar').disabled = true;
  try {
    const { salidas, formato, ancho, alto } = await optimizar(archivo);
    const ruta = 'flyer-' + crypto.randomUUID();
    info.textContent = '⏳ Subiendo…';
    for (const s of salidas) {
      const { error } = await sb.storage.from('fotos').upload(`${ruta}-${s.w}.${formato}`, s.blob, { contentType: formato === 'webp' ? 'image/webp' : 'image/jpeg', cacheControl: '31536000', upsert: false });
      if (error) throw error;
    }
    const nuevo = { ruta, anchos: salidas.map((s) => s.w), formato, ancho, alto };
    edCurso.subidos.push(nuevo);
    edCurso.flyer = nuevo;
    const kb = Math.round(salidas.reduce((t, s) => t + s.blob.size, 0) / 1024);
    info.textContent = `✓ Flyer listo (${Math.round(archivo.size / 1024)} KB → ${kb} KB en ${salidas.length} tamaños). Tocá “Guardar curso”.`;
    pintarFlyerEditor();
  } catch (err) {
    info.textContent = antes; toast(errorLegible(err), true);
  } finally { $('#cu-guardar').disabled = false; $('#cu-flyer').value = ''; }
}
// Borra del Storage los flyers que quedaron sin usar (si se canceló o se reemplazó).
async function limpiarFlyers(lista) {
  const archivos = lista.flatMap(archivosFlyer);
  if (archivos.length) await sb.storage.from('fotos').remove(archivos);
}
async function cerrarEditorCurso() {
  if (!edCurso) return;
  const sinUsar = edCurso.subidos; edCurso = null;
  $('#dlg-curso').close();
  await limpiarFlyers(sinUsar);
}

function idLibre(base) {
  const usados = new Set(estado.servicios.flatMap((s) => [s.id, ...((s.extra && s.extra.variantes) || []).map((v) => v.id)]));
  let id = base; let n = 2;
  while (usados.has(id)) id = `${base}-${n++}`;
  usados.add(id);
  return id;
}

async function guardarCurso(e) {
  e.preventDefault();
  const f = e.target; const err = $('#curso-error'); err.textContent = '';
  const c = edCurso.id ? estado.servicios.find((s) => s.id === edCurso.id) : null;
  const nombre = f.nombre.value.trim();
  if (nombre.length < 2) { err.textContent = 'Escribí el nombre del curso.'; f.nombre.focus(); return; }
  const matricula = numeroGs(f.matricula.value);
  const precio = f.precio.value.trim();
  const ex = { ...((c && c.extra) || {}) };
  // Textos viejos de precio ("curso + matrícula"): ya no se usan en los cursos.
  for (const k of ['precioReserva', 'precioNota', 'precioTotal', 'subtitulo']) delete ex[k];
  const id = c ? c.id : idLibre('curso-' + slug(nombre).replace(/^(curso|cursos)-/, ''));
  const filas = $$('#cu-opciones .opcion-curso');
  const variantes = [];
  for (const fila of filas) {
    const etiqueta = fila.querySelector('[name="op-etiqueta"]').value.trim();
    const pr = fila.querySelector('[name="op-precio"]').value.trim();
    const mat = numeroGs(fila.querySelector('[name="op-matricula"]').value);
    if (!etiqueta && !pr && !mat) continue;
    if (!etiqueta) { err.textContent = 'Cada opción necesita un nombre.'; fila.querySelector('[name="op-etiqueta"]').focus(); return; }
    const previa = ((c && c.extra && c.extra.variantes) || []).find((v) => v.id === fila.dataset.opcion) || {};
    const { precioReserva, ...resto } = previa;
    variantes.push({ ...resto, id: previa.id || idLibre(`${id}-${slug(etiqueta)}`), etiqueta, precio: pr, matricula: mat || 0, sena: mat ? gs(mat) : '',
      nombreReserva: previa.nombreReserva && previa.etiqueta === etiqueta ? previa.nombreReserva : `${nombre}: ${etiqueta}`, accion: previa.accion || 'inscribirme a este curso' });
  }
  if (variantes.length === 1) { err.textContent = 'Con una sola opción no hace falta: cargá la matrícula y el precio arriba, o agregá una segunda opción.'; return; }
  if (variantes.length) ex.variantes = variantes; else delete ex.variantes;
  const contenido = textoAContenido(f.contenido.value, ex.detalles || []);
  if (contenido.secciones.length) ex.secciones = contenido.secciones; else delete ex.secciones;
  ex.detalles = contenido.detalles;
  ex.detallesTitulo = f.contenido_titulo.value.trim() || 'Contenido del curso';
  const destacados = f.destacados.value.split('\n').map((t) => t.trim()).filter(Boolean).slice(0, 12);
  const previosB = ex.beneficios || [];
  ex.beneficios = destacados.map((texto) => ({ icono: (previosB.find((b) => b.texto === texto) || {}).icono || 'check', texto: texto.slice(0, 300) }));
  if (!ex.beneficios.length) delete ex.beneficios;
  const modalidad = f.modalidad.value.trim();
  if (modalidad) ex.modalidad = modalidad; else delete ex.modalidad;
  ex.nombreReserva = f.nombre_inscripcion.value.trim() || (c && ex.nombreReserva && ex.nombreReserva !== c.nombre ? ex.nombreReserva : nombre);
  ex.cta = ex.cta || 'Inscribirme';
  ex.accion = ex.accion || 'inscribirme a este curso';
  if (edCurso.flyer) ex.flyer = edCurso.flyer; else delete ex.flyer;
  // Cupos y horarios: la web muestra lugares libres por horario (public.disponibilidad_cursos, sin datos personales).
  const meses = parseInt(f.meses.value, 10);
  if (meses >= 1 && meses <= 36) ex.meses_total = meses; else delete ex.meses_total;
  const cupo = parseInt(f.cupo.value, 10);
  if (cupo > 0 && cupo <= 500) ex.cupo_max = cupo; else delete ex.cupo_max;
  ex.clases_semana = Math.min(Math.max(parseInt(f.clases_semana.value, 10) || 1, 1), 3);
  sincronizarHorarios();
  if (!sincronizarHorarios()) { $('#curso-error').textContent = 'Revisá los horarios marcados en rojo: la hora “hasta” tiene que ser después de “desde”.'; return; }
  const horarios = [...new Set(f.horarios.value.split('\n').map((t) => t.trim().slice(0, 80)).filter(Boolean))].sort((x, y) => ordenHorario(x) - ordenHorario(y)).slice(0, MAX_HORARIOS);
  if (horarios.length) ex.horarios = horarios; else delete ex.horarios;
  const m = precio.match(/\d{1,3}(?:\.\d{3})+|\d+/);
  const fila = {
    nombre, descripcion: f.descripcion.value.trim(), precio_texto: precio, precio_reserva_texto: null,
    precio_gs: m ? Number(m[0].replace(/\./g, '')) : null, sena_gs: variantes.length ? null : matricula,
    duracion_texto: f.duracion.value.trim() || null, usa_turno: false, activo: f.activo.checked, extra: ex,
  };
  const btn = $('#cu-guardar'); btn.disabled = true;
  const r = c
    ? await sb.from('servicios').update(fila).eq('id', c.id).select().single()
    : await sb.from('servicios').insert({ ...fila, id, categoria: 'academia', duracion_min: 60, orden: Math.max(0, ...estado.servicios.map((s) => s.orden)) + 10 }).select().single();
  btn.disabled = false;
  if (r.error) { err.textContent = errorLegible(r.error); return; }
  if (c) Object.assign(c, r.data); else estado.servicios.push(r.data);
  // La cantidad de meses también la usa el aula (niveles y cuotas).
  if (meses >= 1 && meses <= 36) await sb.from('aula_config_curso').upsert({ servicio_id: r.data.id, meses_total: meses }, { onConflict: 'servicio_id' });
  estado.servicios.sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre));
  // Flyers que ya no se usan: los subidos y descartados, y el original si se cambió o se quitó.
  const sinUsar = edCurso.subidos.filter((x) => x !== edCurso.flyer);
  if (edCurso.original && edCurso.original.ruta !== (edCurso.flyer && edCurso.flyer.ruta)) sinUsar.push(edCurso.original);
  edCurso = null; $('#dlg-curso').close();
  await limpiarFlyers(sinUsar);
  toast(c ? 'Curso guardado ✓' : 'Curso creado ✓ Ya se ve en el sitio.');
  if (!c) estado.cursoSel = r.data.id;
  pintarCursosAdmin(); cargarCursos();
}

async function borrarCurso() {
  const c = estado.servicios.find((s) => s.id === edCurso.id); if (!c) return;
  const { count } = await sb.from('inscripciones').select('id', { count: 'exact', head: true }).eq('servicio_id', c.id);
  const aviso = count ? `\n\nTiene ${count} inscripción(es): se conservan en la lista, pero sin curso. Si solo querés que no se vea, mejor destildá “Mostrar en el sitio”.` : '';
  if (!confirm(`¿Eliminar el curso “${c.nombre}” con su flyer, sus fotos y sus clases? No se puede deshacer.${aviso}`)) return;
  const [fo, le] = await Promise.all([
    sb.from('fotos').select('id,ruta,anchos,formato,origen').eq('servicio_id', c.id),
    sb.from('lecciones').select('archivo').eq('servicio_id', c.id).not('archivo', 'is', null),
  ]);
  const { error } = await sb.from('servicios').delete().eq('id', c.id);
  if (error) { toast(errorLegible(error), true); return; }
  // Archivos: flyer, fotos propias (si ninguna otra entrada las usa) y materiales de las clases.
  const fotosArch = [];
  for (const x of (fo.data || []).filter((x) => x.origen === 'storage')) {
    const { data: usos } = await sb.from('fotos').select('id').eq('ruta', x.ruta);
    if (!usos || !usos.length) fotosArch.push(...x.anchos.map((w) => `${x.ruta}-${w}.${x.formato || 'webp'}`));
  }
  const flyers = [c.extra && c.extra.flyer, ...edCurso.subidos].filter(Boolean);
  await Promise.all([
    limpiarFlyers(flyers),
    fotosArch.length ? sb.storage.from('fotos').remove(fotosArch) : null,
    (le.data || []).length ? sb.storage.from('cursos').remove(le.data.map((l) => l.archivo)) : null,
  ]);
  estado.servicios = estado.servicios.filter((s) => s.id !== c.id);
  edCurso = null; $('#dlg-curso').close();
  toast('Curso eliminado');
  pintarCursosAdmin(); cargarCursos();
}

async function ordenarCurso(id, paso) {
  const lista = cursos(); const i = lista.findIndex((x) => x.id === id); const j = i + paso;
  if (i < 0 || j < 0 || j >= lista.length) return;
  await ordenarServicio(id, paso);
  pintarCursosAdmin();
}

// ------------------------------------------------------------------ cursos: inscripciones
const cacheIns = new Map();
const cursos = () => estado.servicios.filter((s) => s.categoria === 'academia' && !esPerfServ(s));
// Perfeccionamiento y Actualización (cursos de un día con certificado): se gestionan en su propia sección de Cursos (admin/perfeccionamiento.js).
const MAPA_ESTUDIO = 'https://maps.app.goo.gl/jaAUj8b6NrXWj91Z7';
const DIRECCION_ESTUDIO = 'Las Residentas 460 esq. 8 de Diciembre, Zona Norte, Fernando de la Mora';
const esPerfServ = (s) => !!(s && s.extra && s.extra.tipo === 'perfeccionamiento');
const servPerf = (i) => { const s = estado.servicios.find((x) => x.id === i.servicio_id); return esPerfServ(s) ? s : null; };
const faltaInstalar = (error) => error && (error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /does not exist|schema cache|Could not find/i.test(error.message || ''));
const MSG_INSTALAR = 'Falta activar los cursos en Supabase (ejecutar supabase/cursos.sql). Mientras tanto, las inscripciones llegan como solicitudes en Citas.';

function rellenarAcceso(plantilla, i, codigo) {
  const enlace = `${URL_AULA}?email=${encodeURIComponent(i.cliente_email)}`;
  const v = { nombre: (i.cliente_nombre || '').split(/\s+/)[0], curso: i.curso_nombre, enlace, email: i.cliente_email, codigo: codigo || '' };
  const base = plantilla || '¡Hola {nombre}! Ya tenés acceso a las clases de *{curso}* ✅\nEntrá en {enlace}\nEmail: {email}\nCódigo: *{codigo}*';
  return String(base).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
}

function tarjetaInscripcion(i, codigos) {
  const sp = servPerf(i);
  const conMat = i.monto_gs > 0;
  const fase = i.estado === 'pagada' && i.app_estado === 'finalizada' ? 'Finalizó el curso' : i.estado === 'pagada' && i.origen === 'app' ? 'Cursando' : null;
  const et = [`<span class="etiqueta e-${i.estado === 'pendiente' ? 'pendiente' : i.estado}">${fase || (i.estado === 'pendiente' ? (conMat ? 'Matrícula por cobrar' : 'Por confirmar') : i.estado === 'pagada' ? (conMat ? 'Matrícula pagada' : 'Confirmada') : 'Cancelada')}</span>`];
  if (i.suspendida_desde) et.push(`<span class="etiqueta suspendida">⏸ Suspendida desde ${esc(fmtFecha(new Date(i.suspendida_desde + 'T12:00:00'), { day: 'numeric', month: 'short' }))}</span>`);
  if (i.acceso) et.push('<span class="etiqueta acceso-si">🔓 Con acceso</span>');
  else if (i.estado !== 'cancelada') et.push('<span class="etiqueta">🔒 Sin acceso</span>');
  const efecInicio = i.estado === 'pendiente' && i.pago_metodo === 'efectivo';
  if (i.comprobante_estado === 'no_recibido') et.push('<span class="etiqueta e-no-recibido">Depósito no recibido</span>');
  if (efecInicio) et.push('<span class="etiqueta efectivo-inicio">💵 Efectivo al inicio</span>');
  else if (i.pago_metodo) et.push(`<span class="etiqueta">${esc(METODOS[i.pago_metodo] || i.pago_metodo)}${i.pago_ref ? ' · ' + esc(i.pago_ref) : ''}</span>`);
  et.push(`<span class="etiqueta">${i.origen === 'web' ? 'Desde la web' : i.origen === 'app' ? '📱 Desde la app' : 'Cargada a mano'}</span>`);
  if (i.modalidad) et.push(i.modalidad === 'presencial' ? `<span class="etiqueta modalidad">🏫 Presencial${i.acceso ? ` · ve ${i.meses_habilitados} ${i.meses_habilitados === 1 ? 'mes' : 'meses'} pagado${i.meses_habilitados === 1 ? '' : 's'}` : ''}</span>` : '<span class="etiqueta modalidad virtual">💻 Aula virtual</span>');
  if (sp) {   // curso de un día: reserva de cupo (no matrícula), sin aula ni acceso
    et.forEach((x, k) => { et[k] = x.replace('Matrícula por cobrar', 'Reserva por cobrar').replace('Matrícula pagada', 'Reserva pagada'); });
    for (let k = et.length - 1; k >= 0; k--) if (/acceso-si|🔒 Sin acceso|modalidad/.test(et[k])) et.splice(k, 1);
    et.unshift('<span class="etiqueta">🎓 Curso de un día</span>');
    if (i.asistio) et.push('<span class="etiqueta acceso-si">✅ Asistió</span>');
  }
  let acc = '';
  if (i.estado === 'pendiente') acc = `${efecInicio ? `<button type="button" class="btn btn-aprobar" data-ins="efectivo" data-id="${i.id}">💵 Marcar cobrado en efectivo</button>` : conMat ? `<button type="button" class="btn btn-aprobar" data-ins="pago" data-id="${i.id}">💰 Matrícula pagada</button>` : `<button type="button" class="btn btn-aprobar" data-ins="confirmar" data-id="${i.id}">✓ Confirmar inscripción</button>`}
      <button type="button" class="btn btn-wa" data-ins="whatsapp" data-id="${i.id}">💬 WhatsApp</button>
      <button type="button" class="btn btn-borde" data-ins="cancelar" data-id="${i.id}">Cancelar</button>`;
  else if (i.estado === 'pagada' && !i.cliente_email) acc = `<button type="button" class="btn btn-aprobar" data-ins="email-acceso" data-id="${i.id}">📧 Cargar email y dar acceso</button>`
    + `<button type="button" class="btn btn-borde" data-ins="whatsapp" data-id="${i.id}">💬 WhatsApp</button>`;
  else if (i.estado === 'pagada') acc = (i.acceso
      ? `<button type="button" class="btn btn-wa" data-ins="reenviar" data-id="${i.id}">📲 Enviar acceso</button>
         <button type="button" class="btn btn-borde" data-ins="quitar" data-id="${i.id}">🔒 Quitar acceso</button>`
      : `<button type="button" class="btn btn-aprobar" data-ins="dar" data-id="${i.id}">🔓 Dar acceso</button>`)
    + `<button type="button" class="btn btn-borde" data-ins="whatsapp" data-id="${i.id}">💬 WhatsApp</button>`;
  else acc = `<button type="button" class="btn btn-borde btn-borrar" data-ins="borrar" data-id="${i.id}">🗑 Borrar</button>`;
  if (sp && i.estado === 'pagada') acc = `<button type="button" class="btn ${i.asistio ? 'btn-borde' : 'btn-aprobar'}" data-ins="asistio" data-id="${i.id}">${i.asistio ? '↩ Quitar asistencia' : '✅ Marcar que asistió'}</button>`
    + `<button type="button" class="btn btn-aprobar" data-ins="certificado" data-id="${i.id}">🎓 Certificado</button><button type="button" class="btn btn-wa" data-ins="whatsapp" data-id="${i.id}">💬 WhatsApp</button>`;
  if (i.estado === 'pendiente' && tieneComprobante(i) && !efecInicio) acc += `<button type="button" class="btn btn-deposito" data-ins="deposito" data-id="${i.id}">💸 No recibí el depósito</button>`;
  if (i.estado === 'pagada' && !sp) acc += i.suspendida_desde
    ? `<button type="button" class="btn btn-aprobar" data-ins="reanudar" data-id="${i.id}">▶ Reanudar</button>`
    : `<button type="button" class="btn btn-borde" data-ins="suspender" data-id="${i.id}">⏸ Suspender</button>`;
  if (i.estado !== 'cancelada') acc += (sp ? '' : `<button type="button" class="btn btn-borde" data-ins="horario" data-id="${i.id}">🕒 ${i.horario ? 'Cambiar horario' : 'Asignar horario'}</button>`)
    + `<button type="button" class="btn btn-borde" data-ins="datos" data-id="${i.id}">✏️ Datos de contacto</button>`;
  if (i.acceso && i.cliente_email && codigos[i.cliente_email]) acc += `<button type="button" class="btn btn-borde" data-ins="copiar-acceso" data-id="${i.id}">📋 Copiar mensaje de acceso</button>`;
  const cod = codigos[i.cliente_email];
  return `<article class="cita inscripcion estado-${i.estado === 'pendiente' ? 'pendiente' : i.estado}" data-inscripcion="${i.id}">
    <div class="cita-cuando">${esc(fmtFecha(new Date(i.creado), { day: 'numeric', month: 'numeric', year: 'numeric' }))} · Ref. <code>${esc(i.referencia)}</code></div>
    <div class="cita-servicio">${esc(i.curso_nombre)}</div>
    <div class="cita-cliente">${esc(i.cliente_nombre)} · <a href="tel:${esc(i.cliente_telefono.replace(/[^\d+]/g, ''))}">${esc(i.cliente_telefono)}</a>${i.cliente_email ? ` · <a href="mailto:${esc(i.cliente_email)}">${esc(i.cliente_email)}</a>` : ''}</div>
    ${progresoAlumna(i)}
    ${efecInicio ? `<p class="aviso-efectivo">💵 <strong>Paga en efectivo al iniciar el curso.</strong> No hay comprobante: cuando cobres la matrícula, tocá “Marcar cobrado en efectivo”.</p>` : ''}
    ${i.suspendida_desde ? `<p class="aviso-pausa">⏸ <strong>Cursada en pausa.</strong> No se cobran cuotas ni se abren clases nuevas hasta que la reanudes${i.pausa_dias ? ` · ${i.pausa_dias} día(s) pausados antes` : ''}.</p>` : i.pausa_dias > 0 ? `<p class="suave">⏸ Estuvo en pausa ${i.pausa_dias} día(s): sus clases y cuotas se corrieron ese tiempo.</p>` : ''}
    <p class="cita-monto">${sp ? (conMat ? 'Reserva de cupo: ' + gs(i.monto_gs) : 'Sin pago previo') : conMat ? 'Matrícula: ' + gs(i.monto_gs) : 'Sin matrícula'}</p>
    ${sp ? `<p class="suave">🎓 ${esc(sp.nombre)} · ${esc(window.panelPerf ? window.panelPerf.cuando(sp) : '')}</p>` : i.precio_ref ? `<p class="suave">${esc(/^Curso: /.test(i.precio_ref) ? i.precio_ref.split(' · ')[0] : i.precio_ref)} · se cobra aparte, durante el curso</p>` : ''}
    ${i.notas ? `<p class="cita-notas">📝 ${esc(i.notas)}</p>` : ''}
    ${i.acceso && cod ? `<p class="suave">Código de acceso: <code>${esc(cod.codigo)}</code>${cod.user_id ? ' · ya entró al aula' : ' · todavía no entró'}</p>` : ''}
    <div class="etiquetas">${et.join('')}</div>
    ${bloqueComprobante('inscripciones', i)}
    <div class="cita-acciones">${acc}</div>
  </article>`;
}

// Horario y avance del curso (lo carga la app de agenda: cuotas pagadas, deuda y próximo vencimiento).
function progresoAlumna(i) {
  const partes = [];
  if (i.horario) partes.push(`🕒 ${esc(i.horario)}`);
  if (i.fecha_inicio) partes.push(`Inicio ${esc(fmtFecha(new Date(i.fecha_inicio + 'T12:00:00'), { day: 'numeric', month: 'short', year: 'numeric' }))}`);
  if (i.proximo_venc && i.estado !== 'cancelada') partes.push(`<strong>Vence ${esc(fmtFecha(new Date(i.proximo_venc + 'T12:00:00'), { day: 'numeric', month: 'short' }))}</strong>`);
  const tot = i.cuotas_total || 0; const pag = Math.min(i.cuotas_pagadas || 0, tot);
  const barra = tot ? `<div class="avance" role="img" aria-label="${pag} de ${tot} cuotas pagadas"><i style="width:${Math.round((pag / tot) * 100)}%"></i></div>
    <p class="avance-txt">${pag}/${tot} cuotas pagadas${i.deuda_gs > 0 ? ` · <span class="debe">Debe ${gs(i.deuda_gs)}</span>` : i.deuda_gs === 0 ? ' · al día ✓' : ''}</p>` : '';
  return partes.length || barra ? `<div class="alumna-avance">${partes.length ? `<p class="suave">${partes.join(' · ')}</p>` : ''}${barra}</div>` : '';
}

async function cargarInscripciones() {
  let q = sb.from('inscripciones').select('*').order('creado', { ascending: false }).limit(200);
  if (estado.filtroIns === 'suspendida') q = q.not('suspendida_desde', 'is', null).neq('estado', 'cancelada');
  else if (estado.filtroIns !== 'todas') q = q.eq('estado', estado.filtroIns);
  const [r, al, np] = await Promise.all([q, sb.from('alumnos').select('email,codigo,user_id'), sb.from('inscripciones').select('id', { count: 'exact', head: true }).eq('estado', 'pendiente')]);
  const err = r.error || al.error;
  estado.cursosInstalado = !faltaInstalar(err);
  if (err) { $('#lista-inscripciones').innerHTML = `<p class="vacio">${esc(faltaInstalar(err) ? MSG_INSTALAR : errorLegible(err))}</p>`; return; }
  const codigos = Object.fromEntries((al.data || []).map((a) => [a.email, a])); estado.codigosAula = codigos;
  r.data.forEach((i) => cacheIns.set(i.id, i));
  const n = np.count || 0;
  $('#n-ins-pendientes').textContent = n; $('#n-ins-pendientes').classList.toggle('hay', n > 0);
  $('#lista-inscripciones').innerHTML = r.data.length ? r.data.map((i) => tarjetaInscripcion(i, codigos)).join('')
    : `<p class="vacio">${estado.filtroIns === 'pendiente' ? 'No hay inscripciones pendientes. 🎉' : estado.filtroIns === 'suspendida' ? 'No hay alumnas suspendidas.' : 'Todavía no hay inscripciones.'}</p>`;
}

async function cargarCursos() {
  const sel = $('#c-curso');
  const lista = cursos();
  if (!estado.cursoSel || !lista.some((c) => c.id === estado.cursoSel)) estado.cursoSel = lista[0] && lista[0].id;
  sel.innerHTML = lista.map((c) => `<option value="${esc(c.id)}"${c.id === estado.cursoSel ? ' selected' : ''}>${esc(c.nombre)}${c.activo ? '' : ' (oculto)'}</option>`).join('');
  pintarCursosAdmin();
  await Promise.all([cargarInscripciones(), cargarLecciones(), cargarCupos()]);
}

function abrirWa(ventana, tel, texto) { abrirWhatsApp(ventana, urlWhatsApp(tel, texto)); }

async function enviarAcceso(i, codigo, ventana) {
  abrirWa(ventana, i.cliente_telefono, rellenarAcceso(estado.privados?.mensaje_acceso, i, codigo));
}

// Confirmación al confirmar el cupo de un curso de un día: día, hora, ubicación y certificado. Nunca habla de deuda ni de saldo.
function textoConfirmacionPerf(i, sp) {
  const pf = window.panelPerf ? window.panelPerf.datos(sp) : {};
  const n = (i.cliente_nombre || '').split(/\s+/)[0];
  return `¡Hola ${n}! ✨ Soy Tania Sanabria. Tu cupo en el curso *${sp.nombre}* quedó confirmado ✅\n\n📅 ${pf.fecha || ''}\n🕒 ${pf.hora || ''}\n\n📍 *Ubicación del estudio:* ${DIRECCION_ESTUDIO}\n${MAPA_ESTUDIO}\n\n🎓 Al finalizar el curso recibís tu certificado. ¡Te espero! 💛`;
}

let insPago = null;
function abrirPago(i, metodo) {
  insPago = i;
  const sp = servPerf(i);
  const f = $('#form-pago'); f.reset(); f.acceso.checked = !sp; if (metodo) f.metodo.value = metodo; $('#pago-error').textContent = '';
  $('#dlg-pago-titulo').textContent = sp ? 'Reserva de cupo pagada' : 'Matrícula pagada';
  const lm = document.querySelector('label[for="p-metodo"]'); if (lm) lm.textContent = sp ? '¿Cómo pagó la reserva?' : '¿Cómo pagó la matrícula?';
  const bs = f.querySelector('[type="submit"]'); if (bs) bs.textContent = sp ? '💰 Confirmar reserva' : '💰 Confirmar matrícula';
  const lblAcceso = f.acceso.closest('label'); if (lblAcceso) lblAcceso.hidden = !!sp;   // curso de un día: sin aula ni código de acceso
  $('#pago-resumen').textContent = sp ? `${i.cliente_nombre} · ${i.curso_nombre}${i.monto_gs ? ' · reserva de cupo ' + gs(i.monto_gs) : ''} · Ref. ${i.referencia}. Al confirmarla, el cupo queda confirmado y se abre WhatsApp con el mensaje (día, hora y ubicación).`
    : `${i.cliente_nombre} · ${i.curso_nombre}${i.monto_gs ? ' · matrícula ' + gs(i.monto_gs) : ''} · Ref. ${i.referencia}. Al confirmarla, la alumna queda inscripta; el curso se cobra aparte.`;
  $('#dlg-pago').showModal();
}
async function confirmarPago(e) {
  e.preventDefault();
  const f = e.target; const i = insPago; if (!i) return;
  const sp = servPerf(i);
  const dar = !sp && f.acceso.checked;
  const ventana = dar || sp ? window.open('', '_blank') : null; // se abre ya (con el toque) para que el celular no la bloquee
  const btn = f.querySelector('[type="submit"]'); btn.disabled = true;
  const { data, error } = await sb.rpc('admin_registrar_pago', { p_id: i.id, p_metodo: f.metodo.value, p_ref: f.ref.value.trim() || null, p_dar_acceso: dar });
  btn.disabled = false;
  if (error || !data || data.ok === false) { if (ventana) ventana.close(); $('#pago-error').textContent = errorLegible(error) || 'No se pudo registrar.'; return; }
  $('#dlg-pago').close();
  if (sp) { abrirWa(ventana, i.cliente_telefono, textoConfirmacionPerf(i, sp)); toast('Reserva registrada y cupo confirmado ✓'); }
  else if (dar && data.codigo) { await enviarAcceso(i, data.codigo, ventana); toast('Matrícula registrada y acceso enviado ✓'); }
  else toast('Matrícula registrada 💰');
  await Promise.all([cargarInscripciones(), cargarPendientes()]);
}

async function accionInscripcion(accion, id, boton) {
  const i = cacheIns.get(id); if (!i) return;
  if (accion === 'deposito') {
    if (!tieneComprobante(i)) { toast('Esta inscripción no tiene comprobante.', true); return; }
    if (!confirm(`¿Avisarle a ${i.cliente_nombre} que todavía no figura el depósito de la matrícula? Se abre WhatsApp con el mensaje. La inscripción sigue pendiente.`)) return;
    const ventana = window.open('', '_blank');
    boton.disabled = true;
    const { error } = await sb.rpc('admin_deposito_no_recibido', { p_tabla: 'inscripciones', p_id: i.id });
    if (error) console.info('No se pudo marcar “depósito no recibido” (¿falta la migración?)', error);
    abrirWhatsApp(ventana, urlWhatsApp(i.cliente_telefono, mensajeDeposito(i, 'i')));
    toast(error ? 'WhatsApp listo. Para que quede marcado en el panel, hay que aplicar la migración.' : 'Aviso listo en WhatsApp · queda como “Depósito no recibido”');
    await Promise.all([cargarInscripciones(), cargarPendientes()]);
    return;
  }
  if (accion === 'asistio') {
    const { error } = await sb.from('inscripciones').update({ asistio: !i.asistio }).eq('id', i.id);
    if (error) { toast(/asistio/.test(error.message || '') ? 'Falta aplicar la migración de Perfeccionamiento (supabase/migracion-perfeccionamiento-2026-12-13.sql). Avisale a Harold.' : errorLegible(error), true); return; }
    toast(i.asistio ? 'Asistencia quitada' : 'Asistencia marcada ✅');
    await cargarInscripciones(); return;
  }
  if (accion === 'certificado') { if (window.panelPerf) await window.panelPerf.certificado(i.id); await cargarInscripciones(); return; }
  if (accion === 'pago') { abrirPago(i); return; }
  if (accion === 'efectivo') { abrirPago(i, 'efectivo'); return; }
  if (accion === 'horario') { abrirCambioHora('i', i); return; }
  if (accion === 'datos' || accion === 'email-acceso') { abrirDatosAlumna(i, accion === 'email-acceso'); return; }
  if (accion === 'copiar-acceso') {
    const cod = (estado.codigosAula || {})[i.cliente_email];
    const texto = rellenarAcceso(estado.privados?.mensaje_acceso, i, cod && cod.codigo);
    try { await navigator.clipboard.writeText(texto); toast('Mensaje de acceso copiado: pegalo en WhatsApp o donde quieras 📋'); }
    catch { prompt('Copiá este mensaje y envíaselo:', texto); }
    return;
  }
  if (accion === 'confirmar') {
    // Curso sin matrícula: se confirma la inscripción y se da acceso (no hay pago que registrar).
    if (!confirm(`¿Confirmar la inscripción de ${i.cliente_nombre} a ${i.curso_nombre}? Se le da acceso a las clases y se abre WhatsApp con su código.`)) return;
    const sp = servPerf(i);
    const ventana = window.open('', '_blank'); boton.disabled = true;
    const { data, error } = await sb.rpc('admin_registrar_pago', { p_id: i.id, p_metodo: null, p_ref: null, p_dar_acceso: !sp });
    if (error || !data || data.ok === false || (!sp && !data.codigo)) { if (ventana) ventana.close(); toast(errorLegible(error) || 'No se pudo confirmar.', true); boton.disabled = false; return; }
    if (sp) abrirWa(ventana, i.cliente_telefono, textoConfirmacionPerf(i, sp)); else await enviarAcceso(i, data.codigo, ventana);
    toast('Inscripción confirmada ✓');
    await Promise.all([cargarInscripciones(), cargarPendientes()]);
    return;
  }
  if (accion === 'suspender') {
    if (!confirm(`¿Suspender la cursada de ${i.cliente_nombre}?\n\nQueda en pausa: no se cuentan cuotas ni se abren semanas nuevas. Cuando la reanudes, sigue exactamente donde quedó (sus fechas se corren por el tiempo pausado).`)) return;
    const { error } = await sb.rpc('admin_suspender_inscripcion', { p_id: i.id });
    if (error) { toast(errorLegible(error), true); return; }
    toast('Cursada suspendida ⏸');
    await cargarInscripciones(); return;
  }
  if (accion === 'reanudar') {
    if (!confirm(`¿Reanudar la cursada de ${i.cliente_nombre}? Sus clases y cuotas se corren por los días que estuvo en pausa.`)) return;
    const { error } = await sb.rpc('admin_reanudar_inscripcion', { p_id: i.id });
    if (error) { toast(errorLegible(error), true); return; }
    toast('Cursada reanudada ▶');
    await cargarInscripciones(); return;
  }
  if (accion === 'whatsapp') { window.open(urlWhatsApp(i.cliente_telefono, i.estado === 'pendiente' && i.monto_gs ? mensajeAprobacionInscripcion(i) : `¡Hola ${(i.cliente_nombre || '').split(/\s+/)[0]}! Soy Tania Sanabria. `), '_blank'); return; }
  if (accion === 'dar' || accion === 'reenviar') {
    const ventana = window.open('', '_blank');
    boton.disabled = true;
    const { data, error } = await sb.rpc('admin_dar_acceso', { p_id: i.id, p_acceso: true });
    if (error || !data || !data.codigo) { if (ventana) ventana.close(); toast(errorLegible(error) || 'No se pudo dar acceso.', true); boton.disabled = false; return; }
    await enviarAcceso(i, data.codigo, ventana);
    toast(accion === 'dar' ? 'Acceso habilitado ✓' : 'Abrimos WhatsApp con su acceso');
  } else if (accion === 'quitar') {
    if (!confirm(`¿Quitarle el acceso a las clases a ${i.cliente_nombre}?`)) return;
    const { error } = await sb.rpc('admin_dar_acceso', { p_id: i.id, p_acceso: false });
    if (error) { toast(errorLegible(error), true); return; }
    toast('Acceso quitado');
  } else if (accion === 'cancelar') {
    if (!confirm(`¿Cancelar la inscripción de ${i.cliente_nombre}?`)) return;
    const { error } = await sb.from('inscripciones').update({ estado: 'cancelada' }).eq('id', i.id);
    if (error) { toast(errorLegible(error), true); return; }
    toast('Inscripción cancelada');
  } else if (accion === 'borrar') {
    if (!confirm(`¿Borrar definitivamente la inscripción de ${i.cliente_nombre}?`)) return;
    const { error } = await sb.from('inscripciones').delete().eq('id', i.id);
    if (error) { toast(errorLegible(error), true); return; }
    toast('Inscripción borrada');
  }
  await Promise.all([cargarInscripciones(), cargarPendientes()]);
}

// Datos de contacto de una inscripción (se copian a la agenda del celular y al aula; supabase/migracion-alumnas-sync-2026-11-29.sql)
let insDatos = null;
function abrirDatosAlumna(i, darAcceso) {
  insDatos = i;
  const f = $('#form-datos'); f.reset(); $('#datos-error').textContent = '';
  f.nombre.value = i.cliente_nombre || ''; f.telefono.value = i.cliente_telefono === 'sin teléfono' ? '' : (i.cliente_telefono || ''); f.email.value = i.cliente_email || '';
  $('#datos-resumen').textContent = `${i.curso_nombre}${i.fecha_inicio ? ' · inicio ' + fmtFecha(new Date(i.fecha_inicio + 'T12:00:00'), { day: 'numeric', month: 'short', year: 'numeric' }) : ''} · Ref. ${i.referencia || '—'}`;
  const puede = i.estado === 'pagada' && !i.acceso; $('#d-acceso-fila').hidden = !puede; f.acceso.checked = puede && !!darAcceso;
  f.modalidad.value = i.modalidad || 'presencial';
  $('#dlg-datos-titulo').textContent = darAcceso ? 'Email para el aula' : 'Datos de la alumna';
  $('#dlg-datos').showModal(); (darAcceso ? f.email : f.nombre).focus();
}
async function guardarDatosAlumna(e) {
  e.preventDefault();
  const f = e.target; const i = insDatos; if (!i) return;
  const email = f.email.value.trim().toLowerCase(), tel = f.telefono.value.trim(), nombre = f.nombre.value.trim();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $('#datos-error').textContent = 'Ese email no es válido.'; return; }
  const dar = !$('#d-acceso-fila').hidden && f.acceso.checked;
  if (dar && !email) { $('#datos-error').textContent = 'Para darle acceso al aula hace falta su email.'; return; }
  if (i.cliente_email && email && email !== i.cliente_email && i.acceso
      && !confirm(`¿Cambiar el email de ${i.cliente_nombre}?\n\nDe ${i.cliente_email}\na ${email}\n\nVa a entrar al aula con el email nuevo (y un código nuevo).`)) return;
  const ventana = dar ? window.open('', '_blank') : null;
  const btn = f.querySelector('[type="submit"]'); btn.disabled = true;
  const sinCambios = (email || null) === (i.cliente_email || null) && (tel || null) === (i.cliente_telefono || null) && (nombre || null) === (i.cliente_nombre || null);
  const { data, error } = sinCambios ? { data: { email: i.cliente_email, telefono: i.cliente_telefono, nombre: i.cliente_nombre }, error: null }   // solo cambió la modalidad / acceso
    : await sb.rpc('admin_editar_alumna', { p_id: i.id, p_nombre: nombre || null, p_telefono: tel || null, p_email: email || null });
  if (error) { btn.disabled = false; if (ventana) ventana.close(); $('#datos-error').textContent = errorLegible(error); return; }
  if (f.modalidad.value && f.modalidad.value !== (i.modalidad || '')) {   // 2026-11-29: presencial ⇄ virtual (se copia a la agenda)
    const m = await sb.rpc('admin_modalidad', { p_id: i.id, p_modalidad: f.modalidad.value });
    if (m.error) { btn.disabled = false; if (ventana) ventana.close(); $('#datos-error').textContent = errorLegible(m.error); return; }
  }
  if (dar) {
    const r = await sb.rpc('admin_dar_acceso', { p_id: i.id, p_acceso: true });
    if (r.error || !r.data?.codigo) { if (ventana) ventana.close(); btn.disabled = false; $('#datos-error').textContent = errorLegible(r.error) || 'No se pudo dar acceso.'; return; }
    await enviarAcceso({ ...i, cliente_email: data.email, cliente_telefono: data.telefono, cliente_nombre: data.nombre }, r.data.codigo, ventana);
  }
  btn.disabled = false; $('#dlg-datos').close();
  toast(dar ? 'Email guardado y acceso habilitado ✓ (se sincroniza con la agenda)' : 'Datos guardados ✓ (se sincroniza con la agenda)');
  await Promise.all([cargarInscripciones(), cargarPendientes()]);
}

function opcionesCursos() {
  return cursos().flatMap((s) => ((s.extra && s.extra.variantes) || []).length
    ? s.extra.variantes.map((v) => ({ id: v.id, servicio: s, variante: v, nombre: `${s.nombre}: ${v.etiqueta}` }))
    : [{ id: s.id, servicio: s, variante: null, nombre: s.nombre }]);
}
function abrirNuevaAlumna() {
  const f = $('#form-alumna'); f.reset(); f.pagada.checked = true; f.acceso.checked = true; $('#alumna-error').textContent = '';
  $('#al-curso').innerHTML = opcionesCursos().map((o) => `<option value="${esc(o.id)}">${esc(o.nombre)}</option>`).join('');
  if (estado.cursoSel) { const o = opcionesCursos().find((x) => x.servicio.id === estado.cursoSel); if (o) $('#al-curso').value = o.id; }
  $('#dlg-alumna').showModal();
}
async function guardarAlumna(e) {
  e.preventDefault();
  const f = e.target; const o = opcionesCursos().find((x) => x.id === f.curso.value);
  const email = f.email.value.trim().toLowerCase();
  if (!o || f.nombre.value.trim().length < 2 || f.telefono.value.replace(/\D/g, '').length < 6 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    $('#alumna-error').textContent = 'Completá curso, nombre, teléfono y un email válido.'; return;
  }
  const precio = o.variante ? o.variante.precio : o.servicio.precio_texto;
  const mat = o.variante ? matriculaOpcion(o.variante) : (o.servicio.sena_gs || null);
  const fila = {
    servicio_id: o.servicio.id, variante_id: o.variante ? o.variante.id : null,
    curso_nombre: (o.variante && o.variante.nombreReserva) || (o.servicio.extra && o.servicio.extra.nombreReserva) || o.servicio.nombre,
    precio_ref: [precio ? 'Curso: ' + precio : '', mat ? 'Matrícula: ' + gs(mat) : 'Sin matrícula'].filter(Boolean).join(' · '), monto_gs: mat || 0, cliente_nombre: f.nombre.value.trim(), cliente_telefono: f.telefono.value.trim(),
    cliente_email: email, origen: 'admin', estado: f.pagada.checked ? 'pagada' : 'pendiente', modalidad: f.modalidad.value || 'presencial',
  };
  const dar = f.acceso.checked;
  const ventana = dar ? window.open('', '_blank') : null;
  const btn = f.querySelector('[type="submit"]'); btn.disabled = true;
  const { data, error } = await sb.from('inscripciones').insert(fila).select().single();
  if (error) { btn.disabled = false; if (ventana) ventana.close(); $('#alumna-error').textContent = faltaInstalar(error) ? MSG_INSTALAR : errorLegible(error); return; }
  if (dar) {
    const r = await sb.rpc('admin_dar_acceso', { p_id: data.id, p_acceso: true });
    if (r.error || !r.data?.codigo) { if (ventana) ventana.close(); toast(errorLegible(r.error) || 'No se pudo dar acceso.', true); }
    else await enviarAcceso(data, r.data.codigo, ventana);
  }
  btn.disabled = false;
  $('#dlg-alumna').close();
  toast('Alumna agregada ✓');
  estado.filtroIns = data.estado === 'pendiente' ? 'pendiente' : 'pagada';
  $$('[data-filtro-ins]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.filtroIns === estado.filtroIns)));
  cargarInscripciones();
}

// ------------------------------------------------------------------ cursos: clases
function tipoDeVideo(url) {
  try {
    const h = new URL(url).hostname.replace(/^www\.|^m\./, '');
    if (h === 'youtu.be' || /youtube\.com$/.test(h)) return 'YouTube';
    if (h === 'drive.google.com') return 'Google Drive';
    if (h === 'vimeo.com') return 'Vimeo';
  } catch { /* inválido */ }
  return null;
}
async function cargarLecciones() {
  const id = estado.cursoSel;
  if (!id) { $('#lista-lecciones').innerHTML = '<p class="suave">No hay cursos cargados.</p>'; return; }
  const { data, error } = await sb.from('lecciones').select('*').eq('servicio_id', id).order('orden').order('creado');
  if (error) { $('#lista-lecciones').innerHTML = `<p class="vacio">${esc(faltaInstalar(error) ? MSG_INSTALAR : errorLegible(error))}</p>`; $('#form-leccion').hidden = faltaInstalar(error); return; }
  $('#form-leccion').hidden = false;
  estado.lecciones = data;
  let modulo = null;
  $('#lista-lecciones').innerHTML = data.length ? data.map((l, k) => {
    let cab = '';
    if ((l.modulo || '') !== (modulo || '')) { modulo = l.modulo; if (modulo) cab = `<p class="modulo-admin">${esc(modulo)}</p>`; }
    const meta = l.tipo === 'archivo' ? `📎 ${esc(l.archivo_nombre || 'archivo')}${l.archivo_bytes ? ' · ' + (l.archivo_bytes >= 1048576 ? (l.archivo_bytes / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(l.archivo_bytes / 1024)) + ' KB') : ''}`
      : l.tipo === 'video' ? `▶ ${esc(tipoDeVideo(l.url) || 'Video')} · ${esc(l.url)}` : `🔗 ${esc(l.url)}`;
    return `${cab}<div class="leccion${l.activo ? '' : ' oculta'}" data-leccion="${l.id}">
      <div><div class="leccion-titulo">${k + 1}. ${esc(l.titulo)}${l.activo ? '' : ' · OCULTA'}</div><div class="leccion-meta">${meta}</div></div>
      <div class="leccion-acciones">
        <button type="button" class="btn btn-chico btn-borde" data-lc="-1" ${k === 0 ? 'disabled' : ''} aria-label="Subir">↑</button>
        <button type="button" class="btn btn-chico btn-borde" data-lc="1" ${k === data.length - 1 ? 'disabled' : ''} aria-label="Bajar">↓</button>
        <button type="button" class="btn btn-chico btn-borde" data-lc="ver">Ver</button>
        <button type="button" class="btn btn-chico btn-borde" data-lc="editar">Editar</button>
        <button type="button" class="btn btn-chico btn-borde btn-borrar" data-lc="borrar">🗑</button>
      </div></div>`;
  }).join('') : '<p class="suave">Todavía no hay clases en este curso. Agregá la primera abajo.</p>';
}
function tipoLeccion() { return $('#form-leccion').querySelector('input[name="tipo"]:checked').value; }
function pintarTipoLeccion() {
  const t = tipoLeccion();
  $('#lc-campo-url').hidden = t === 'archivo'; $('#lc-campo-archivo').hidden = t !== 'archivo';
}
function limpiarLeccion() {
  const f = $('#form-leccion'); f.reset(); f.id.value = ''; f.activo.checked = true;
  $('#leccion-titulo-form').textContent = 'Agregar clase'; $('#lc-cancelar').hidden = true; $('#leccion-error').textContent = '';
  $('#lc-archivo-info').textContent = 'Hasta 25 MB. Solo lo ven las alumnas con acceso.';
  pintarTipoLeccion();
}
function editarLeccion(l) {
  const f = $('#form-leccion');
  f.id.value = l.id; f.titulo.value = l.titulo; f.modulo.value = l.modulo || ''; f.descripcion.value = l.descripcion || '';
  f.querySelector(`input[name="tipo"][value="${l.tipo}"]`).checked = true; f.url.value = l.url || ''; f.activo.checked = l.activo;
  $('#lc-archivo-info').textContent = l.archivo ? `Archivo actual: ${l.archivo_nombre || l.archivo}. Elegí otro solo si querés reemplazarlo.` : 'Hasta 25 MB. Solo lo ven las alumnas con acceso.';
  $('#leccion-titulo-form').textContent = 'Editar clase'; $('#lc-cancelar').hidden = false; pintarTipoLeccion();
  f.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function prepararArchivo(archivo) {
  const tipos = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  if (!tipos[archivo.type]) throw new Error('Solo PDF o fotos JPG, PNG o WebP.');
  // Fotos grandes: se achican a 1600 px para que carguen rápido en el celular.
  if (archivo.type !== 'application/pdf' && archivo.size > 1.5 * 1024 * 1024) {
    try {
      const bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
      const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      let b = await canvasABlob(c, 'image/webp', 0.85);
      if (!b || b.type !== 'image/webp') b = await canvasABlob(c, 'image/jpeg', 0.85);
      if (b) return { blob: b, ext: tipos[b.type], tipo: b.type };
    } catch { /* se sube como está */ }
  }
  if (archivo.size > 25 * 1024 * 1024) throw new Error('El archivo pesa más de 25 MB.');
  return { blob: archivo, ext: tipos[archivo.type], tipo: archivo.type };
}
async function guardarLeccion(e) {
  e.preventDefault();
  const f = e.target; const err = $('#leccion-error'); err.textContent = '';
  const tipo = tipoLeccion(); const previo = estado.lecciones.find((x) => x.id === f.id.value);
  const fila = { servicio_id: estado.cursoSel, titulo: f.titulo.value.trim(), modulo: f.modulo.value.trim() || null, descripcion: f.descripcion.value.trim(), tipo, activo: f.activo.checked };
  if (!fila.titulo) { err.textContent = 'Escribí un título.'; f.titulo.focus(); return; }
  const archivo = $('#lc-archivo').files[0];
  if (tipo === 'archivo') {
    if (!archivo && !(previo && previo.archivo)) { err.textContent = 'Elegí un PDF o una foto.'; return; }
    fila.url = null;
  } else {
    let u = f.url.value.trim(); if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u;
    if (!/^https:\/\/\S+$/.test(u)) { err.textContent = 'Pegá un enlace que empiece con https://'; f.url.focus(); return; }
    if (tipo === 'video' && !tipoDeVideo(u)) { err.textContent = 'Ese enlace no es de YouTube, Google Drive ni Vimeo. Elegí “Otro enlace” si es de otro lado.'; return; }
    fila.url = u; fila.archivo = null; fila.archivo_nombre = null; fila.archivo_bytes = null;
  }
  const btn = $('#lc-guardar'); btn.disabled = true; btn.textContent = 'Guardando…';
  let subido = null;
  try {
    if (tipo === 'archivo' && archivo) {
      const { blob, ext, tipo: ct } = await prepararArchivo(archivo);
      subido = `${estado.cursoSel}/${crypto.randomUUID()}.${ext}`;
      const { error } = await sb.storage.from('cursos').upload(subido, blob, { contentType: ct, upsert: false });
      if (error) throw error;
      Object.assign(fila, { archivo: subido, archivo_nombre: archivo.name.slice(0, 200), archivo_bytes: blob.size });
    }
    const orden = previo ? previo.orden : estado.lecciones.reduce((m, x) => Math.max(m, x.orden), 0) + 10;
    const { error } = previo ? await sb.from('lecciones').update(fila).eq('id', previo.id) : await sb.from('lecciones').insert({ ...fila, orden });
    if (error) throw error;
    // Si se reemplazó o se quitó el archivo, se borra el viejo de Storage.
    if (previo && previo.archivo && previo.archivo !== fila.archivo && (subido || tipo !== 'archivo')) await sb.storage.from('cursos').remove([previo.archivo]);
    toast(previo ? 'Clase guardada ✓' : 'Clase agregada ✓');
    limpiarLeccion();
    cargarLecciones();
  } catch (ex) {
    if (subido) await sb.storage.from('cursos').remove([subido]);
    err.textContent = errorLegible(ex);
  } finally { btn.disabled = false; btn.textContent = 'Guardar clase'; }
}
async function accionLeccion(accion, id) {
  const l = estado.lecciones.find((x) => x.id === id); if (!l) return;
  if (accion === 'editar') { editarLeccion(l); return; }
  if (accion === 'ver') {
    if (l.tipo !== 'archivo') { window.open(l.url, '_blank', 'noopener'); return; }
    const w = window.open('', '_blank');
    const { data, error } = await sb.storage.from('cursos').createSignedUrl(l.archivo, 600);
    if (error) { if (w) w.close(); toast(errorLegible(error), true); return; }
    if (w) w.location.href = data.signedUrl; else window.location.href = data.signedUrl;
    return;
  }
  if (accion === 'borrar') {
    if (!confirm(`¿Borrar la clase “${l.titulo}”?`)) return;
    const { error } = await sb.from('lecciones').delete().eq('id', id);
    if (error) { toast(errorLegible(error), true); return; }
    if (l.archivo) await sb.storage.from('cursos').remove([l.archivo]);
    toast('Clase borrada'); cargarLecciones(); return;
  }
  const paso = Number(accion); const lista = estado.lecciones.slice(); const k = lista.indexOf(l); const j = k + paso;
  if (j < 0 || j >= lista.length) return;
  [lista[k], lista[j]] = [lista[j], lista[k]];
  const res = await Promise.all(lista.map((x, n) => ({ x, orden: (n + 1) * 10 })).filter(({ x, orden }) => x.orden !== orden)
    .map(({ x, orden }) => sb.from('lecciones').update({ orden }).eq('id', x.id)));
  const e2 = res.find((r) => r.error); if (e2) toast(errorLegible(e2.error), true);
  cargarLecciones();
}

// ------------------------------------------------------------------ ajustes: QR de pago
function pintarQr() {
  const qr = estado.privados && estado.privados.qr_pago;
  const img = $('#qr-vista');
  img.hidden = !qr; if (qr) img.src = urlStorage(qr);
  $('#qr-estado').textContent = qr ? '(se muestra en todos los pasos de pago: turnos, cursos y cuotas)' : '(sin cargar: no se muestra nada)';
  const dl = $('#qr-descargar'); if (dl) { dl.hidden = !qr; if (qr) { dl.href = `${urlStorage(qr)}?download=${encodeURIComponent('QR-pago-Tania-Sanabria.' + qr.split('.').pop())}`; } }
  $('#qr-quitar').hidden = !qr;
}
async function subirQr(archivo) {
  const tipos = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
  if (!tipos[archivo.type]) { toast('Subí el QR como imagen PNG, JPG o WebP.', true); return; }
  if (archivo.size > 5 * 1024 * 1024) { toast('La imagen pesa más de 5 MB.', true); return; }
  const nombre = `qr-${crypto.randomUUID()}.${tipos[archivo.type]}`;
  const { error } = await sb.storage.from('fotos').upload(nombre, archivo, { contentType: archivo.type, cacheControl: '31536000', upsert: false });
  if (error) { toast(errorLegible(error), true); return; }
  const viejo = estado.privados.qr_pago;
  const r = await sb.from('ajustes_privados').update({ qr_pago: nombre }).eq('id', 1).select().single();
  if (r.error) { await sb.storage.from('fotos').remove([nombre]); toast(errorLegible(r.error), true); return; }
  if (viejo) await sb.storage.from('fotos').remove([viejo]);
  estado.privados = r.data; pintarQr(); toast('QR guardado ✓');
  $('#qr-archivo').value = '';
}
async function quitarQr() {
  const viejo = estado.privados.qr_pago; if (!viejo || !confirm('¿Quitar el QR de pago?')) return;
  const r = await sb.from('ajustes_privados').update({ qr_pago: null }).eq('id', 1).select().single();
  if (r.error) { toast(errorLegible(r.error), true); return; }
  await sb.storage.from('fotos').remove([viejo]);
  estado.privados = r.data; pintarQr(); toast('QR quitado');
}

// ------------------------------------------------------------------ ajustes
function pintarAjustes() {
  const f = $('#form-ajustes');
  const a = estado.ajustes; const p = estado.privados;
  f.whatsapp.value = a.whatsapp; f.politica_sena.value = a.politica_sena; f.politica_horario.value = a.politica_horario;
  f.intervalo_min.value = String(a.intervalo_min); f.anticipacion_horas.value = a.anticipacion_horas; f.dias_reserva_max.value = a.dias_reserva_max;
  f.datos_pago.value = p.datos_pago; f.mensaje_aprobacion.value = p.mensaje_aprobacion; f.mensaje_rechazo.value = p.mensaje_rechazo;
  f.mensaje_deposito.value = p.mensaje_deposito || MENSAJE_DEPOSITO_DEF;
  const conCursos = 'mensaje_acceso' in p;
  f.mensaje_acceso.closest('form').querySelector('[for="a-msg-acceso"]').hidden = !conCursos; f.mensaje_acceso.hidden = !conCursos;
  f.mensaje_acceso.value = p.mensaje_acceso || '';
  $('.qr-pago').hidden = !conCursos;
  pintarQr();
}
async function guardarAjustes(e) {
  e.preventDefault();
  const f = e.target;
  const wa = f.whatsapp.value.replace(/\D/g, '');
  if (!/^\d{8,15}$/.test(wa)) { toast('El número de WhatsApp debe tener solo números, con 595 adelante (ej: 595976122979).', true); return; }
  const [a, p] = await Promise.all([
    sb.from('ajustes').update({ whatsapp: wa, politica_sena: f.politica_sena.value.trim(), politica_horario: f.politica_horario.value.trim(),
      intervalo_min: Number(f.intervalo_min.value), anticipacion_horas: Number(f.anticipacion_horas.value), dias_reserva_max: Number(f.dias_reserva_max.value) }).eq('id', 1).select().single(),
    sb.from('ajustes_privados').update({ datos_pago: f.datos_pago.value.trim(), mensaje_aprobacion: f.mensaje_aprobacion.value, mensaje_rechazo: f.mensaje_rechazo.value,
      ...('mensaje_acceso' in estado.privados ? { mensaje_acceso: f.mensaje_acceso.value } : {}),
      ...('mensaje_deposito' in estado.privados ? { mensaje_deposito: f.mensaje_deposito.value } : {}) }).eq('id', 1).select().single(),
  ]);
  if (a.error || p.error) { toast(errorLegible(a.error || p.error), true); return; }
  estado.ajustes = a.data; estado.privados = p.data;
  toast('Ajustes guardados ✓');
}
async function cambiarClave(e) {
  e.preventDefault();
  const v = $('#k-nueva').value;
  if (v.length < 8) { toast('La contraseña debe tener al menos 8 caracteres.', true); return; }
  const { error } = await sb.auth.updateUser({ password: v });
  if (error) { toast(errorLegible(error), true); return; }
  $('#k-nueva').value = '';
  toast('Contraseña cambiada ✓');
}

// ------------------------------------------------------------------ avisos
// Desde 2026-12-10 el panel YA NO envía ni recibe avisos de reservas (ni push ni notificaciones del sistema):
// llegan solo a la agenda (con comprobante, aprobar/rechazar). Acá solo se da de baja lo que haya quedado de antes.
const avisos = { reg: null };

async function quitarPush() {
  try {
    if (!('serviceWorker' in navigator)) return;
    const regs = await navigator.serviceWorker.getRegistrations();
    for (const reg of regs) {
      if (!reg.scope.startsWith(location.origin + location.pathname.replace(/[^/]*$/, ''))) continue;
      const sub = await reg.pushManager?.getSubscription();
      if (sub) { await sb.from('push_suscripciones').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
    }
  } catch { /* nada */ }
}
async function limpiarAvisosAnteriores() {
  try {
    if (!('serviceWorker' in navigator)) return;
    // Actualiza el service worker (el nuevo también se da de baja solo) y quita la suscripción push de este celular.
    try { avisos.reg = await navigator.serviceWorker.register('sw.js', { scope: './' }); } catch { /* sin service worker */ }
    await quitarPush();
  } catch { /* nada */ }
}

// ------------------------------------------------------------------ tiempo real
function suscribirse() {
  if (estado.canal) return;
  const marca = $('#estado-conexion');
  // Tiempo real: TODO (altas, cambios y borrados) de reservas, inscripciones y lo demás que muestra el panel.
  // Lo que hace la app de agenda o el otro celular aparece al instante. Se agrupan avisos seguidos (300 ms).
  const recargar = (() => { const pend = new Set(); let t = null; return (que) => { pend.add(que); clearTimeout(t); t = setTimeout(() => {
    const q = new Set(pend); pend.clear();
    if (q.has('reservas')) { if (!$('#tab-citas').hidden) cargarAgenda(); }
    if (q.has('inscripciones') || q.has('servicios')) { if (!$('#tab-cursos').hidden) { cargarInscripciones(); cargarCupos(); } }
    if (q.has('bloqueos') && !$('#tab-horarios').hidden) cargarHorarios();
    if (q.size && window.panelExtras) window.panelExtras.alCambiar(q);
  }, 300); }; })();
  estado.canal = sb.channel('panel-reservas')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'reservas' }, () => {
      cargarPendientes({ avisar: true });
      recargar('reservas');
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'reservas' }, () => { cargarPendientes(); recargar('reservas'); })
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'reservas' }, () => { cargarPendientes(); recargar('reservas'); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'inscripciones' }, () => { cargarPendientes(); recargar('inscripciones'); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'servicios' }, () => recargar('servicios'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bloqueos' }, () => recargar('bloqueos'))
    .subscribe((st) => {
      const vivo = st === 'SUBSCRIBED';
      marca.textContent = vivo ? 'Avisos en vivo' : 'Actualiza cada minuto';
      marca.classList.toggle('en-vivo', vivo);
    });
  // Canal aparte: lista_espera existe recién con la migración 2026-11-02 (si falta, no afecta a los avisos de arriba).
  sb.channel('panel-espera').on('postgres_changes', { event: '*', schema: 'public', table: 'lista_espera' }, () => recargar('lista_espera')).subscribe();
  // Respaldo por si el tiempo real se corta (o el celular estuvo dormido).
  estado.sondeo = setInterval(() => cargarPendientes(), 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cargarPendientes(); });
}

// ------------------------------------------------------------------ eventos
function prepararEventos() {
  $('#form-login').addEventListener('submit', iniciarSesion);
  $('#l-ver').addEventListener('click', (e) => {
    const c = $('#l-clave'); const ver = c.type === 'password';
    c.type = ver ? 'text' : 'password'; e.currentTarget.setAttribute('aria-pressed', String(ver));
    e.currentTarget.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña');
  });
  $('#l-olvide').addEventListener('click', async () => {
    const email = $('#l-email').value.trim();
    if (!email) { $('#login-error').textContent = 'Escribí tu email arriba y volvé a tocar “Olvidé mi contraseña”.'; return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) { $('#login-error').textContent = errorLegible(error); return; }
    toast('Te enviamos un email para crear una contraseña nueva.');
  });
  $('#form-clave').addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = $('#c-nueva').value; const b = $('#c-repetir').value;
    if (a.length < 8) { $('#clave-error').textContent = 'Mínimo 8 caracteres.'; return; }
    if (a !== b) { $('#clave-error').textContent = 'Las contraseñas no coinciden.'; return; }
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) { $('#clave-error').textContent = errorLegible(error); return; }
    toast('Contraseña guardada ✓');
    history.replaceState(null, '', location.pathname);
    entrarAlPanel();
  });
  $('#btn-salir').addEventListener('click', async () => {
    if (estado.canal) { await sb.removeChannel(estado.canal); estado.canal = null; }
    clearInterval(estado.sondeo);
    await quitarPush();
    await sb.auth.signOut();
    estado.pendientesVistos = null;
    mostrarVista('login');
  });
  $$('.tabs [data-tab]').forEach((b) => b.addEventListener('click', () => elegirTab(b.dataset.tab)));
  // Citas
  $('#tab-citas').addEventListener('click', (e) => {
    const b = e.target.closest('[data-accion]');
    if (b) { accionCita(b.dataset.accion, b.dataset.id, b); return; }
    const v = e.target.closest('[data-vista]');
    if (v) { estado.vista = v.dataset.vista; $$('[data-vista]').forEach((x) => x.setAttribute('aria-pressed', String(x === v))); cargarAgenda(); }
  });
  $('#ag-prev').addEventListener('click', () => { estado.fechaAgenda = sumarDias(estado.fechaAgenda, estado.vista === 'semana' ? -7 : -1); cargarAgenda(); });
  $('#ag-sig').addEventListener('click', () => { estado.fechaAgenda = sumarDias(estado.fechaAgenda, estado.vista === 'semana' ? 7 : 1); cargarAgenda(); });
  $('#ag-hoy').addEventListener('click', () => { estado.fechaAgenda = hoyISO(); cargarAgenda(); });
  $('#btn-nueva-cita').addEventListener('click', abrirNuevaCita);
  $('#form-cita').addEventListener('submit', guardarNuevaCita);
  $('#dlg-hora').addEventListener('click', (e) => { if (e.target.closest('[data-cerrar]') || e.target === e.currentTarget) $('#dlg-hora').close(); });
  $('#dlg-cita').addEventListener('click', (e) => { if (e.target.closest('[data-cerrar]') || e.target === e.currentTarget) $('#dlg-cita').close(); });
  // Horarios
  $('#btn-guardar-horario').addEventListener('click', guardarHorario);
  $('#form-hora').addEventListener('submit', guardarCambioHora);
  $('#hora-sel').addEventListener('change', mostrarOtro);
  $('#horario-semanal').addEventListener('change', (e) => { const f = e.target.closest('.dia-fila'); if (f) f.classList.toggle('cerrado', !$('[data-abierto]', f).checked); });
  $('#form-bloqueo').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target;
    if (!f.fecha.value) return;
    const { error } = await sb.from('bloqueos').upsert({ fecha: f.fecha.value, motivo: f.motivo.value.trim() });
    if (error) { toast(errorLegible(error), true); return; }
    f.reset(); toast('Día bloqueado ✓'); cargarHorarios();
  });
  $('#form-extra').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target;
    if (!f.fecha.value || !f.inicio.value || !f.fin.value || f.inicio.value >= f.fin.value) { toast('Completá fecha y un horario válido (desde < hasta).', true); return; }
    const { error } = await sb.from('turnos_extra').insert({ fecha: f.fecha.value, inicio: f.inicio.value, fin: f.fin.value, costo_extra: f.costo_extra.checked });
    if (error) { toast(errorLegible(error), true); return; }
    f.reset(); f.costo_extra.checked = true; toast('Horario extra agregado ✓'); cargarHorarios();
  });
  $('#tab-horarios').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-quitar-bloqueo]');
    const x = e.target.closest('[data-quitar-extra]');
    if (!b && !x) return;
    const { error } = b ? await sb.from('bloqueos').delete().eq('fecha', b.dataset.quitarBloqueo) : await sb.from('turnos_extra').delete().eq('id', x.dataset.quitarExtra);
    if (error) { toast(errorLegible(error), true); return; }
    toast('Quitado ✓'); cargarHorarios();
  });
  // Fotos
  $('#f-destino').addEventListener('change', () => { activarSeleccion(false); cargarFotos(); });
  prepararSeleccion();
  $('#f-archivos').addEventListener('change', (e) => { const a = Array.from(e.target.files || []); if (a.length) subirFotos(a); });
  $('#f-grilla').addEventListener('click', (e) => {
    const item = e.target.closest('[data-foto]'); if (!item) return;
    const m = e.target.closest('[data-mover]'); if (m) { moverFoto(item.dataset.foto, Number(m.dataset.mover)); return; }
    if (e.target.closest('[data-borrar]')) borrarFoto(item.dataset.foto);
    if (e.target.closest('[data-portada]')) usarComoPortada(item.dataset.foto);
    if (e.target.closest('[data-editar]')) editarFotoExistente(item.dataset.foto);
  });
  $('#f-grilla').addEventListener('change', (e) => {
    const s = e.target.closest('[data-cambiar-destino]'); if (s) { cambiarDestinoFoto(e.target.closest('[data-foto]').dataset.foto, s.value); return; }
    const c = e.target.closest('[data-copiar-destino]'); if (c) copiarFotoSuelta(e.target.closest('[data-foto]').dataset.foto, c.value);
  });
  // Servicios
  $('#lista-servicios').addEventListener('submit', (e) => { e.preventDefault(); if (e.target.hasAttribute('data-form-nuevo-servicio')) crearServicio(e.target); else guardarServicio(e.target); });
  $('#lista-servicios').addEventListener('click', (e) => {
    const b = e.target.closest('[data-orden]'); if (b) { ordenarServicio(b.closest('details').dataset.servicio, Number(b.dataset.orden)); return; }
    const q = e.target.closest('[data-pdf-quitar]'); if (q) { quitarPdfServicio(q.dataset.pdfQuitar); return; }
    const d = e.target.closest('[data-borrar-servicio]'); if (d) borrarServicio(d.dataset.borrarServicio);
  });
  $('#lista-servicios').addEventListener('change', (e) => { const i = e.target.closest('[data-pdf-input]'); if (i && i.files && i.files[0]) { subirPdfServicio(i.dataset.pdfInput, i.files[0]); i.value = ''; } });
  // Cursos
  $('#aviso-cursos').addEventListener('click', (e) => { e.preventDefault(); estado.filtroIns = 'pendiente'; $$('[data-filtro-ins]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.filtroIns === 'pendiente'))); elegirTab('cursos'); });
  $$('[data-filtro-ins]').forEach((b) => b.addEventListener('click', () => {
    estado.filtroIns = b.dataset.filtroIns; $$('[data-filtro-ins]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); cargarInscripciones();
  }));
  $('#lista-incompletas').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-descartar]'); if (!b) return;
    const [tipo, id] = b.dataset.descartar.split(':');
    if (!confirm('¿Descartar esta solicitud incompleta? Se libera el lugar.')) return;
    const { error } = await sb.rpc('admin_descartar_incompleta', { p_tipo: tipo, p_id: id });
    if (error) { toast(errorLegible(error), true); return; }
    toast('Descartada'); cargarIncompletas();
  });
  $('#lista-inscripciones').addEventListener('click', (e) => { const b = e.target.closest('[data-ins]'); if (b) accionInscripcion(b.dataset.ins, b.dataset.id, b); });
  $('#form-pago').addEventListener('submit', confirmarPago);
  $('#btn-nuevo-curso').addEventListener('click', () => abrirEditorCurso(null));
  $('#btn-nuevo-curso-arriba').addEventListener('click', () => abrirEditorCurso(null));
  $('#lista-cursos-admin').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cu]'); if (!b) return;
    const id = b.closest('[data-curso-admin]').dataset.cursoAdmin;
    if (b.dataset.cu === 'editar') abrirEditorCurso(id); else ordenarCurso(id, Number(b.dataset.cu));
  });
  $('#form-curso').addEventListener('submit', guardarCurso);
  $('#cu-flyer').addEventListener('change', async (e) => {
    const a = e.target.files && e.target.files[0]; if (!a) return;
    if (!/^image\/(jpeg|png|webp)$/.test(a.type)) { subirFlyer(a); return; }
    let r; try { r = await editarImagen(a, { titulo: 'Editar flyer', ratio: 'original', acciones: [{ id: 'subir', texto: 'Usar flyer' }] }); } catch (err) { toast(errorLegible(err), true); }
    e.target.value = '';
    if (r) subirFlyer(new File([r.blob], 'flyer.jpg', { type: 'image/jpeg' }));
  });
  $('#cu-flyer-editar').addEventListener('click', async () => {
    const f = edCurso && edCurso.flyer; if (!f) return;
    let r; try { r = await editarImagen(urlFlyer(f, Math.max(...f.anchos)), { titulo: 'Editar flyer', ratio: 'original', acciones: [{ id: 'subir', texto: 'Usar flyer' }] }); } catch (err) { toast(errorLegible(err), true); }
    if (r) subirFlyer(new File([r.blob], 'flyer.jpg', { type: 'image/jpeg' }));
  });
  $('#cu-flyer-quitar').addEventListener('click', () => { edCurso.flyer = null; pintarFlyerEditor(); $('#cu-flyer-info').textContent = 'Flyer quitado. Tocá “Guardar curso” para confirmar.'; });
  $('#cu-agregar-opcion').addEventListener('click', () => { $('#cu-opciones').insertAdjacentHTML('beforeend', filaOpcion()); $('#cu-opciones .opcion-curso:last-child input').focus(); });
  $('#cu-opciones').addEventListener('click', (e) => { if (e.target.closest('[data-quitar-opcion]')) e.target.closest('.opcion-curso').remove(); });
  $('#cu-borrar').addEventListener('click', borrarCurso);
  $('#dlg-curso').addEventListener('click', (e) => { if (e.target.closest('[data-cerrar]')) cerrarEditorCurso(); });
  $('#dlg-curso').addEventListener('cancel', (e) => { e.preventDefault(); cerrarEditorCurso(); });
  $('[data-ir-cursos]').addEventListener('click', (e) => { e.preventDefault(); elegirTab('cursos'); });
  $('#btn-nueva-alumna').addEventListener('click', abrirNuevaAlumna);
  $('#form-alumna').addEventListener('submit', guardarAlumna);
  $('#form-datos').addEventListener('submit', guardarDatosAlumna);
  for (const d of ['#dlg-pago', '#dlg-alumna', '#dlg-datos']) $(d).addEventListener('click', (e) => { if (e.target.closest('[data-cerrar]') || e.target === e.currentTarget) $(d).close(); });
  $('#c-curso').addEventListener('change', (e) => { estado.cursoSel = e.target.value; limpiarLeccion(); cargarLecciones(); });
  $('#form-leccion').addEventListener('change', (e) => { if (e.target.name === 'tipo') pintarTipoLeccion(); });
  $('#form-leccion').addEventListener('submit', guardarLeccion);
  $('#lc-cancelar').addEventListener('click', limpiarLeccion);
  $('#lista-lecciones').addEventListener('click', (e) => { const b = e.target.closest('[data-lc]'); if (b) accionLeccion(b.dataset.lc, b.closest('[data-leccion]').dataset.leccion); });
  $('#qr-archivo').addEventListener('change', (e) => { const a = e.target.files && e.target.files[0]; if (a) subirQr(a); });
  $('#qr-quitar').addEventListener('click', quitarQr);
  // Ajustes
  $('#form-ajustes').addEventListener('submit', guardarAjustes);
  $('#form-cambiar-clave').addEventListener('submit', cambiarClave);
}

async function arrancar() {
  prepararEventos();
  let recuperando = /type=recovery/.test(location.hash);
  sb.auth.onAuthStateChange((evento) => {
    if (evento === 'PASSWORD_RECOVERY') { recuperando = true; mostrarVista('clave'); }
  });
  const { data: { session } } = await sb.auth.getSession();
  if (recuperando) { mostrarVista('clave'); return; }
  if (EMBED) { await entrarAlPanel(); return; }
  if (session) await entrarAlPanel(); else mostrarVista('login');
  mantenerSesion();
}

// Sesión permanente en este dispositivo: al volver a la app (o recuperar internet) se renueva el token.
// Los navegadores congelan los temporizadores en segundo plano; por eso se renueva al volver.
function mantenerSesion() {
  let ultimo = 0;
  const renovar = async () => {
    if (Date.now() - ultimo < 15000) return; ultimo = Date.now();
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return;
    sb.auth.startAutoRefresh();
    if (!session.expires_at || session.expires_at * 1000 - Date.now() < 10 * 60 * 1000) await sb.auth.refreshSession().catch(() => {});
    if ($('#vista-login') && !$('#vista-login').hidden && !recuperandoClave()) entrarAlPanel();
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') renovar(); else sb.auth.stopAutoRefresh(); });
  window.addEventListener('focus', renovar);
  window.addEventListener('online', renovar);
  window.addEventListener('pageshow', renovar);
  setInterval(renovar, 20 * 60 * 1000);
}
function recuperandoClave() { return !!$('#vista-clave') && !$('#vista-clave').hidden; }

arrancar().catch((err) => {
  console.warn('No se pudo iniciar el panel:', err);
  mostrarVista('login');
  $('#login-error').textContent = 'No se pudo conectar. Revisá internet y recargá la página.';
});


// ------------------------------------------------------------------ comprobantes de transferencia (supabase/comprobantes.sql)
// Bucket privado "comprobantes": la miniatura y el visor usan URLs firmadas de 10 minutos.
function bloqueComprobante(tabla, x) {
  if (!('comprobante_estado' in x) || x.estado === 'cancelada' || x.estado === 'rechazada') return '';
  const ver = x.comprobante_estado === 'verificado';
  const ruta = x.comprobante_ruta;
  const pdf = ruta && /\.pdf$/i.test(ruta);
  return `<div class="comp-admin${ver ? ' comp-ok' : (x.comprobante_estado === 'no_recibido' ? ' comp-no' : '')}">
    ${ruta ? `<button type="button" class="comp-mini" data-comp="ver" data-tabla="${tabla}" data-id="${x.id}" data-ruta="${esc(ruta)}" aria-label="Ver comprobante">
      ${pdf ? '<span class="comp-pdf">📄 PDF</span>' : `<img class="comp-thumb" data-ruta="${esc(ruta)}" alt="Comprobante" width="64" height="64">`}</button>` : ''}
    <div class="comp-admin-txt">
      <strong>${ver ? '✅ Pago verificado' : x.comprobante_estado === 'no_recibido' ? '💸 Depósito no recibido' : ruta ? '🧾 Comprobante enviado' : 'Sin comprobante'}</strong>
      ${x.comprobante_en ? `<small>${esc(fmtFecha(new Date(x.comprobante_en), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }))}</small>` : ''}
      <span class="comp-admin-acc">
        ${ruta ? `<button type="button" class="btn btn-borde" data-comp="ver" data-tabla="${tabla}" data-id="${x.id}" data-ruta="${esc(ruta)}">🔍 Ver</button>` : ''}
        ${ver ? `<button type="button" class="btn btn-borde" data-comp="desverificar" data-tabla="${tabla}" data-id="${x.id}">Deshacer</button>`
              : `<button type="button" class="btn btn-aprobar" data-comp="verificar" data-tabla="${tabla}" data-id="${x.id}">✅ Pago verificado</button>`}
      </span>
    </div>
  </div>`;
}
const firmas = new Map();
async function urlFirmada(ruta) {
  const f = firmas.get(ruta); if (f && f.exp > Date.now()) return f.url;
  const { data, error } = await sb.storage.from('comprobantes').createSignedUrl(ruta, 600);
  if (error || !data) throw error || new Error('sin url');
  firmas.set(ruta, { url: data.signedUrl, exp: Date.now() + 540000 }); return data.signedUrl;
}
function hidratarMiniaturas() {
  $$('img.comp-thumb:not([data-cargada])').forEach((img) => {
    img.dataset.cargada = '1';
    urlFirmada(img.dataset.ruta).then((u) => { img.src = u; }).catch(() => { img.alt = '🧾'; });
  });
}
new MutationObserver(() => { clearTimeout(hidratarMiniaturas.t); hidratarMiniaturas.t = setTimeout(hidratarMiniaturas, 80); })
  .observe(document.body, { childList: true, subtree: true });
async function verComprobante(ruta, tabla, id) {
  let d = $('#dlg-comprobante');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'dlg-comprobante'; d.className = 'dlg-comprobante';
    d.addEventListener('click', (e) => { if (e.target.closest('[data-cerrar]') || e.target === d) d.close(); });
    document.body.appendChild(d);
  }
  d.innerHTML = '<div class="comp-visor"><p>Cargando…</p></div>';
  if (!d.open) d.showModal();
  try {
    const u = await urlFirmada(ruta);
    const pdf = /\.pdf$/i.test(ruta);
    d.innerHTML = `<div class="comp-visor">
      <div class="comp-visor-barra"><strong>🧾 Comprobante</strong><button type="button" class="btn btn-borde" data-cerrar>✕ Cerrar</button></div>
      ${pdf ? `<iframe src="${esc(u)}" title="Comprobante PDF"></iframe>` : `<img src="${esc(u)}" alt="Comprobante de transferencia">`}
      <div class="comp-visor-acc"><a class="btn btn-borde" href="${esc(u)}" target="_blank" rel="noopener">Abrir en otra pestaña</a>
      ${tabla ? `<button type="button" class="btn btn-aprobar" data-comp="verificar" data-tabla="${tabla}" data-id="${id}">✅ Pago verificado</button>` : ''}</div></div>`;
  } catch (err) { d.innerHTML = `<div class="comp-visor"><p>No se pudo abrir el comprobante: ${esc(errorLegible(err))}</p><button type="button" class="btn btn-borde" data-cerrar>Cerrar</button></div>`; }
}
async function abrirComprobantePorId(tabla, id) {
  const { data, error } = await sb.from(tabla).select('id, comprobante_ruta').eq('id', id).maybeSingle();
  if (error || !data) { toast('No encontré ese comprobante.', true); return; }
  if (!data.comprobante_ruta) { toast('Esa reserva todavía no tiene comprobante.'); return; }
  verComprobante(data.comprobante_ruta, tabla, id);
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-comp]'); if (!b) return;
  const { comp, tabla, id, ruta } = b.dataset;
  if (comp === 'ver') { verComprobante(ruta, tabla, id); return; }
  b.disabled = true;
  const { error } = await sb.rpc('admin_pago_verificado', { p_tabla: tabla, p_id: id, p_ok: comp === 'verificar' });
  b.disabled = false;
  if (error) { toast(errorLegible(error), true); return; }
  toast(comp === 'verificar' ? '✅ Pago verificado' : 'Verificación deshecha');
  const dv = $('#dlg-comprobante'); if (dv && dv.open) dv.close();
  const tab = $$('.tabs [data-tab]').find((x) => x.getAttribute('aria-selected') === 'true');
  if (tab && cargadores[tab.dataset.tab]) cargadores[tab.dataset.tab]();
});

// Duración legible en horas y minutos (pt199u)
function fmtDurHM(min) { const n = Math.max(0, Math.round(Number(min) || 0)); const h = Math.floor(n / 60); const r = n % 60; return !h ? n + ' min' : (r ? h + ' h ' + r + ' min' : h + ' h'); }
function mostrarDurLegible() { const f = $('#form-hora'); const el = $('#hora-dur-leg'); if (!f || !el || !f.dur) return; el.textContent = 'Equivale a ' + fmtDurHM(f.dur.value); }
document.addEventListener('input', (e) => { if (e.target && e.target.name === 'dur' && e.target.form && e.target.form.id === 'form-hora') mostrarDurLegible(); });
