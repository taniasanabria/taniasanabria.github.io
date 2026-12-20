/*
 * ocupacion.js: horarios ocupados en la reserva pública (sin datos de nadie: solo horas).
 *
 * - Con la migración supabase/ocupacion-horarios-2026-12-06.sql aplicada, horarios_del_dia ya marca
 *   ocupado lo que choca con turnos Y clases presenciales (con la duración del servicio) y crear_reserva
 *   lo valida en el servidor. Acá solo se escucha el aviso en tiempo real (tabla ocupacion_aviso).
 * - Mientras la migración no esté aplicada: las clases se toman de disponibilidad_cursos (horarios de
 *   cada curso con alumnas anotadas, solo cantidades) y se marcan ocupados los horarios que chocan.
 * - Siempre: se vuelve a consultar cada 45 s mientras la persona elige, y al volver a la pestaña.
 */
import { SUPABASE } from './config.js';

/** t191u · Minutos que ocupa en la agenda el servicio que se está reservando.
 *  Maquillaje: 30 min (Tania maquilla en media hora), así 14:00 y 14:30 conviven.
 *  Cursos de perfeccionamiento y demás servicios: su duración real. */
export function duracionBloqueo(datos, sv, opts) {
  const o = opts || {};
  const det = Array.isArray(o.detallePersonas) && o.detallePersonas.length ? o.detallePersonas : null;
  if (det) {
    const mapa = o.serviciosMap || {};
    let total = 0;
    for (const it of det) {
      const cant = Math.max(1, Math.min(500, Number(it.cantidad) || 1));
      const info = mapa[it.servicio_id] || datos || sv || {};
      const catIt = info.categoria || info.cat || 'maquillaje';
      const esCursoIt = !!(info.perfAgenda || info.curso1d);
      const durIt = info.duracionMin || info.dur || 60;
      const conOndas = !!it.ondas && catIt !== 'academia';
      total += cant * (catIt === 'maquillaje' && !esCursoIt ? (conOndas ? 60 : 30) : durIt + (conOndas ? 30 : 0));
    }
    return Math.max(30, total);
  }
  const d = (datos && datos.duracionMin) || (sv && sv.duracionMin) || 60;
  const cat = (datos && datos.categoria) || (sv && sv.categoria);
  const esCurso = !!(datos && (datos.perfAgenda || datos.curso1d));
  const conOndas = !!o.ondas && cat !== 'academia';
  if (cat === 'maquillaje' && !esCurso) {
    const cant = Math.max(1, Math.min(500, Number(o.personas) || 1));
    return cant * (conOndas ? 60 : 30);
  }
  return d + (conOndas ? 30 : 0);
}

/** Formatea minutos como "30 min", "1 h", "1 h 30 min". */
export function fmtDuracion(min) {
  const m = Math.max(0, Math.round(Number(min) || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return m + ' min';
  return r ? h + ' h ' + r + ' min' : h + ' h';
}

const DIAS = { do: 0, lu: 1, ma: 2, mi: 3, ju: 4, vi: 5, sa: 6 };
const aMin = (h) => { const [a, b] = String(h).split(':').map(Number); return a * 60 + b; };

/** "Lunes 18:00–20:00" → { dow, ini, fin } en minutos (sin hora de fin: 2 h). */
export function rangoHorario(t) {
  const m = String(t || '').trim().match(/^([A-Za-zÁÉÍÓÚáéíóú]+)\.?\s+(\d{1,2})[:.](\d{2})(?:\s*(?:hs\.?)?\s*(?:–|—|-|a|al|hasta)\s*(\d{1,2})[:.](\d{2}))?/i);
  if (!m) return null;
  const dow = DIAS[m[1].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().slice(0, 2)];
  if (dow === undefined) return null;
  const ini = +m[2] * 60 + +m[3];
  let fin = m[4] ? +m[4] * 60 + +m[5] : 0;
  if (!fin || fin <= ini) fin = ini + 120;
  return { dow, ini, fin };
}

let servidor = null;       // true: la base ya calcula clases (migración aplicada)
let cacheClases = null;
async function servidorConOcupacion(rpc) {
  if (servidor !== null) return servidor;
  try { await rpc('ocupacion_horarios', { p_desde: null, p_dias: 1 }); servidor = true; } catch { servidor = false; }
  return servidor;
}
async function clasesConAlumnas(rpc) {
  if (cacheClases && Date.now() - cacheClases.t < 45000) return cacheClases.l;
  const d = await rpc('disponibilidad_cursos', {});
  const l = [];
  for (const c of Object.values(d || {})) for (const h of (c && c.horarios) || []) if (h.ocupados > 0) { const r = rangoHorario(h.horario); if (r) l.push(r); }
  cacheClases = { t: Date.now(), l };
  return l;
}

/**
 * Reparte los horarios en libres / ocupados sumando las clases cuando la base todavía no lo hace.
 * `libres`/`ocupados`: [{ inicio, hora, costo_extra }] de horarios_del_dia. `dur`: minutos del servicio.
 */
export async function sumarClases(rpc, fecha, libres, ocupados, dur) {
  if (await servidorConOcupacion(rpc)) return { libres, ocupados };
  let clases;
  try { clases = await clasesConAlumnas(rpc); } catch { return { libres, ocupados }; }
  const [a, m, d] = fecha.split('-').map(Number);
  const dow = new Date(a, m - 1, d).getDay();
  const delDia = clases.filter((c) => c.dow === dow);
  if (!delDia.length) return { libres, ocupados };
  const choca = (h) => { const i = aMin(h.hora); return delDia.some((c) => i < c.fin && c.ini < i + (dur || 60)); };
  const nuevosOcupados = ocupados.concat(libres.filter(choca).map((h) => ({ ...h, libre: false })));
  nuevosOcupados.sort((x, y) => aMin(x.hora) - aMin(y.hora));
  return { libres: libres.filter((h) => !choca(h)), ocupados: nuevosOcupados };
}

/** Llama a `alCambiar` cuando cambia la ocupación (tiempo real) y cada `cadaMs` como respaldo. */
export function escucharOcupacion(alCambiar, cadaMs = 45000) {
  let ws = null; let hb = null; let ref = 0; let reintento = 0; let t = null;
  const avisar = () => { clearTimeout(t); t = setTimeout(() => alCambiar('tiempo-real'), 300); };
  const conectar = () => {
    if (!SUPABASE || !SUPABASE.url || !SUPABASE.anonKey || !window.WebSocket) return;
    try { ws = new WebSocket(`${SUPABASE.url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE.anonKey)}&vsn=1.0.0`); } catch { return; }
    const send = (topic, event, payload) => { try { ws.send(JSON.stringify({ topic, event, payload, ref: String(++ref) })); } catch { /* sin red */ } };
    ws.onopen = () => {
      reintento = 0;
      send('realtime:ocupacion', 'phx_join', { config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [{ event: '*', schema: 'public', table: 'ocupacion_aviso' }] }, access_token: SUPABASE.anonKey });
      clearInterval(hb); hb = setInterval(() => send('phoenix', 'heartbeat', {}), 25000);
    };
    ws.onmessage = (e) => { try { if (JSON.parse(e.data).event === 'postgres_changes') avisar(); } catch { /* nada */ } };
    ws.onclose = () => { clearInterval(hb); ws = null; setTimeout(conectar, Math.min(60000, 2000 * 2 ** reintento++)); };
  };
  conectar();
  setInterval(() => { if (!document.hidden) alCambiar('sondeo'); }, cadaMs);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) alCambiar('visible'); });
}
