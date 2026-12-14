// Certificados de lujo en el panel (y en la agenda, que abre este mismo panel desde el ☰ Menú).
// Emite (o trae) el certificado con su código de verificación, abre el editor de js/certificado.js con todo precargado
// (nombre, curso, duración, fecha y el diseño de su categoría) y guarda lo que Tania corrija antes de descargar,
// para que la página /verificar/ muestre lo mismo (supabase/migracion-certificados-lujo-2026-12-14.sql).
const B = () => window.panelBase;
const C = () => window.CertificadoTS;
const ZONA = 'America/Asuncion';
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());
const esPerf = (s) => !!(s && s.extra && s.extra.tipo === 'perfeccionamiento');
const ERRORES = {
  INSCRIPCION_CANCELADA: 'Esa inscripción está cancelada.', RESERVA_NO_CONFIRMADA: 'Esa reserva está cancelada o sin completar.',
  SIN_FECHA: 'Esa reserva todavía no tiene día y hora.', INSCRIPCION_NO_EXISTE: 'No se encontró la inscripción.', RESERVA_NO_EXISTE: 'No se encontró la reserva.',
};

async function servicio(id) {
  const s = ((B().estado && B().estado.servicios) || []).find((x) => x.id === id); if (s) return s;
  const { data } = await B().sb.from('servicios').select('id,nombre,descripcion,extra,duracion_min,categoria').eq('id', id).maybeSingle(); return data;
}
async function fila(codigo) { const { data } = await B().sb.from('aula_certificados').select('*').eq('codigo', codigo).maybeSingle(); return data || null; }

/** Emite o trae el certificado. tipo: 'insc' (inscripción) o 'reserva' (curso de un día a coordinar). Devuelve los datos para el editor. */
async function preparar(id, tipo) {
  const { sb } = B(); let codigo, srv, nombreOrig, cursoOrig;
  if (tipo === 'reserva') {
    const { data, error } = await sb.rpc('admin_emitir_certificado_perf_reserva', { p_reserva: id });
    if (error) throw new Error(error.message);
    if (!data || data.ok === false) throw new Error(ERRORES[data && data.error] || 'No se pudo emitir el certificado.');
    codigo = data.codigo; srv = await servicio(data.servicio_id || (await sb.from('reservas').select('servicio_id').eq('id', id).single()).data?.servicio_id);
  } else {
    const { data: i, error: e1 } = await sb.from('inscripciones').select('id,servicio_id,cliente_nombre,curso_nombre,estado').eq('id', id).single();
    if (e1 || !i) throw new Error('No se encontró la inscripción.');
    srv = await servicio(i.servicio_id); nombreOrig = i.cliente_nombre; cursoOrig = i.curso_nombre;
    if (esPerf(srv)) {
      const { data, error } = await sb.rpc('admin_emitir_certificado_perf', { p_insc: id });
      if (error) throw new Error(error.message);
      if (!data || data.ok === false) throw new Error(ERRORES[data && data.error] || 'No se pudo emitir el certificado.');
      codigo = data.codigo;
    } else {
      const { data, error } = await sb.rpc('admin_emitir_certificado', { p_insc: id });
      if (error) throw new Error(error.message);
      codigo = data;
    }
  }
  const c = (codigo && await fila(codigo)) || { codigo, nombre: nombreOrig, curso: cursoOrig };
  const perf = esPerf(srv);
  const curso = c.editado ? c.curso : (perf ? C().limpiarCurso(c.curso || (srv && srv.nombre)) : (c.curso || (srv && srv.nombre) || cursoOrig || ''));
  const texto = srv ? [srv.extra && srv.extra.subtitulo, srv.descripcion].filter(Boolean).join(' ') : '';
  const duracion = c.duracion || (c.horas ? C().duracionDe({ horas: c.horas }) : C().duracionDe({ texto, servicio_id: srv && srv.id, curso }));
  const tema = c.diseno || C().temaDe({ servicio_id: srv && srv.id, curso: (srv && srv.nombre) || curso, tipo: perf ? 'perfeccionamiento' : '' });
  return { datos: { nombre: c.nombre || nombreOrig || '', curso, duracion, fecha: String(c.fecha_curso || c.fecha || hoy()).slice(0, 10), codigo: c.codigo || '', tema }, editado: !!c.editado };
}

async function guardar(d) {
  if (!d.codigo) return;
  const { error, data } = await B().sb.rpc('admin_guardar_certificado', { p_codigo: d.codigo, p_nombre: d.nombre, p_curso: d.curso, p_fecha: d.fecha || null, p_duracion: d.duracion, p_diseno: d.tema });
  if (error) {
    if (/admin_guardar_certificado|schema cache|does not exist|Could not find/i.test(error.message || '')) { console.warn('Certificados: falta la migración 2026-12-14; se descarga sin guardar los cambios.'); return; }
    throw new Error(error.message);
  }
  if (data && data.ok === false) throw new Error(data.error === 'SIN_NOMBRE' ? 'Escribí el nombre de la alumna.' : 'No se pudo guardar el certificado.');
}

/** Abre el editor del certificado (vista previa en vivo + Descargar PDF / imagen). */
async function abrir(id, tipo, alCerrar) {
  const { toast } = B();
  if (!C()) { toast('No se pudo cargar el certificado. Recargá la página.', true); return false; }
  let p; try { p = await preparar(id, tipo || 'insc'); } catch (e) { toast(e.message || 'No se pudo emitir el certificado.', true); return false; }
  C().abrirEditor({ titulo: 'Certificado · ' + p.datos.nombre, datos: p.datos, guardar, yaGuardado: p.editado, alCerrar });
  return true;
}

/** Varios certificados en un solo PDF (una página por alumna), con los datos guardados de cada una. */
async function lote(ids, tipo) {
  const { toast } = B(); if (!C()) { toast('No se pudo cargar el certificado. Recargá la página.', true); return; }
  const lista = [];
  for (const id of ids) { try { lista.push((await preparar(id, tipo)).datos); } catch (e) { toast(e.message, true); return; } }
  if (!lista.length) return;
  toast('Preparando ' + lista.length + (lista.length === 1 ? ' certificado…' : ' certificados…'));
  try { const r = await C().descargarVarios(lista, 'Certificados-' + hoy() + '.pdf'); toast(r === 'app' ? 'Certificados guardados en Descargas ✓' : 'Certificados descargados ✓'); }
  catch (e) { toast('No se pudieron preparar los certificados.', true); }
}

window.panelCert = { abrir, lote, preparar };
