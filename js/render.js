/*
 * render.js: funciones puras que convierten los datos del catálogo en HTML.
 * Se usan en dos lugares:
 *   1) tools/build.mjs (Node) para generar index.html estático (bueno para SEO y velocidad);
 *   2) js/app.js (navegador) para armar los detalles, la galería y el formulario al vuelo.
 * No tocan el DOM: reciben datos y devuelven texto HTML.
 */

export function esc(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function icono(nombre, clase = '') {
  return `<svg class="ic${clase ? ' ' + clase : ''}" aria-hidden="true" focusable="false"><use href="#i-${esc(nombre)}"></use></svg>`;
}

/**
 * Ruta de la foto en un ancho dado.
 * `info` es la entrada del manifiesto: si trae `url` (foto subida a Supabase Storage) se usa esa base;
 * si no, la foto está en img/ del repositorio.
 */
export function rutaFoto(base, ancho, info) {
  if (info && info.url) return `${info.url}-${ancho}.${info.ext || 'webp'}`;
  return `img/${base}-${ancho}.webp`;
}

/**
 * <img> responsiva. `manifiesto` viene de img/manifiesto.json.
 * Si la foto no existe en el manifiesto devuelve un marcador elegante (nunca una imagen rota).
 */
export function imagen(base, manifiesto, { alt = '', sizes = '100vw', clase = '', prioridad = false, anchoMax } = {}) {
  const info = manifiesto && manifiesto[base];
  if (!info) return marcador({ clase });
  let anchos = info.anchos.slice();
  if (anchoMax) anchos = anchos.filter((a) => a <= anchoMax).concat(anchos.filter((a) => a > anchoMax).slice(0, 1));
  const src = rutaFoto(base, anchos[Math.min(1, anchos.length - 1)], info);
  const srcset = anchos.map((a) => `${rutaFoto(base, a, info)} ${a}w`).join(', ');
  const alto = Math.round((info.h / info.w) * 1000);
  return `<img${clase ? ` class="${esc(clase)}"` : ''} src="${src}" srcset="${srcset}" sizes="${esc(sizes)}" width="1000" height="${alto}" alt="${esc(alt)}" ${prioridad ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"'}>`;
}

/** Marcador para servicios o álbumes que todavía no tienen fotos. */
export function marcador({ clase = '', texto = 'Fotos próximamente' } = {}) {
  return `<span class="marcador${clase ? ' ' + esc(clase) : ''}" role="img" aria-label="${esc(texto)}"><span class="marcador-monograma" aria-hidden="true">TS</span><span class="marcador-texto">${esc(texto)}</span></span>`;
}

export function fotosDisponibles(lista, manifiesto) {
  return (lista || []).filter((f) => manifiesto && manifiesto[f]);
}

function filaMeta(s) {
  const partes = [];
  if (s.duracion) partes.push(`<span>${icono('clock')}${esc(s.duracion)}</span>`);
  if (s.categoria === 'academia') partes.push(`<span>${icono('hand-holding-dollar')}${esc(textoMatricula(s))}</span>`);
  else if (s.sena) partes.push(`<span>${icono('hand-holding-dollar')}Seña ${esc(s.sena)}</span>`);
  return partes.length ? `<p class="tarjeta-meta">${partes.join('')}</p>` : '';
}

/** Tarjeta de servicio o curso para la grilla de una categoría. */
export function tarjetaServicio(s, manifiesto) {
  const fotos = fotosDisponibles(s.fotos, manifiesto);
  const curso = s.categoria === 'academia';
  const tamano = '(min-width: 1100px) 340px, (min-width: 700px) 45vw, 92vw';
  const flyer = curso ? flyerCurso(s, manifiesto, { sizes: tamano, anchoMax: 960 }) : '';
  const media = flyer
    ? `<span class="flyer-fondo" aria-hidden="true">${imagen(s.flyer, manifiesto, { alt: '', sizes: '160px', anchoMax: 480 })}</span>${flyer}`
    : fotos.length
      ? imagen(fotos[0], manifiesto, { alt: `${s.nombre}: trabajo de Tania Sanabria`, sizes: tamano, anchoMax: 960 })
      : marcador();
  const contador = !flyer && fotos.length > 1 ? `<span class="tarjeta-contador">${icono('images')}${fotos.length} fotos</span>` : '';
  const precio = s.variantes ? s.variantes.map((v) => `${esc(v.precio)}`).join(' · ') : esc(s.precio);
  const nota = curso ? ' <small>· el curso</small>' : s.precioNota ? ` <small>${esc(s.precioNota)}</small>` : '';
  return `
<article class="tarjeta" id="servicio-${esc(s.id)}">
  <button type="button" class="tarjeta-media${flyer ? ' con-flyer' : ''}" data-detalle="${esc(s.id)}"><span class="solo-lector">Ver detalles de ${esc(s.nombre)}</span>${media}${contador}</button>
  <div class="tarjeta-cuerpo">
    <h3 class="tarjeta-titulo">${esc(s.nombre)}</h3>
    <p class="tarjeta-resumen">${esc(s.resumen)}</p>
    ${filaMeta(s)}
    <p class="tarjeta-precio">${precio}${nota}</p>
    <div class="tarjeta-acciones">
      <button type="button" class="btn btn-primario" data-reservar="${esc(s.variantes ? s.variantes[0].id : s.id)}">${esc(s.cta || 'Reservar')}</button>
      <button type="button" class="btn btn-texto" data-detalle="${esc(s.id)}">Ver detalles ${icono('chevron-right')}</button>
    </div>
  </div>
</article>`;
}

/** Nombre corto para los botones de subcategoría ("Maquillaje para Novias" → "Novias"). */
export function nombreCorto(s) {
  if (s.nombreCorto) return s.nombreCorto;
  return String(s.nombre)
    .replace(/^Maquillaje\s+(para\s+|de\s+)?/i, '')
    .replace(/\s*\(.*?\)\s*/g, ' ')
    .replace(/^Estación\s+/i, '')
    .replace(/^Experiencia\s+/i, '')
    .replace(/^Diseño y Perfilado de\s+/i, '')
    .trim() || s.nombre;
}

/** Acceso al Aula Virtual (cursos online para quienes no pueden asistir presencialmente). */
export function bannerAula() {
  return `<aside class="banner-aula" aria-labelledby="titulo-aula">
      <div class="banner-aula-texto">
        <p class="sobretitulo">Cursos online</p>
        <h3 id="titulo-aula">Aula Virtual <span class="acento">Tania Sanabria</span></h3>
        <p>¿No podés asistir a las clases presenciales? Cursá desde tu casa: materiales en PDF por módulo y nivel, entregas de cada clase con fotos tomadas con la cámara, correcciones de la profe y exámenes por videollamada.</p>
      </div>
      <a class="btn btn-primario btn-grande" href="aula/">Entrar al Aula Virtual</a>
    </aside>`;
}

export function seccionCategoria(cat, servicios, manifiesto) {
  const lista = servicios.filter((s) => s.categoria === cat.id && !esPerf(s));
  const subs = lista.length > 2
    ? `<nav class="subcats" aria-label="Subcategorías de ${esc(cat.titulo)}"><a class="subcat activa" href="#${esc(cat.id)}" data-sub="" aria-current="true">Todos <span>${lista.length}</span></a>${lista
        .map((s) => `<a class="subcat" href="#${esc(cat.id)}/${esc(s.id)}" data-sub="${esc(s.id)}">${esc(nombreCorto(s))}</a>`)
        .join('')}</nav>`
    : '';
  return `
<section class="seccion vista${cat.tema ? ' tema-' + esc(cat.tema) : ''}" id="${esc(cat.id)}" data-vista="${esc(cat.id)}" aria-labelledby="titulo-${esc(cat.id)}">
  <div class="contenedor">
    <header class="seccion-cabecera">
      <p class="sobretitulo">${esc(cat.titulo)}</p>
      <h2 id="titulo-${esc(cat.id)}">${esc(cat.tituloSeccion)} <span class="acento">${esc(cat.resaltado)}</span></h2>
      <p class="seccion-bajada">${esc(cat.descripcion)}</p>
    </header>
    ${cat.id === 'academia' ? bannerAula() : ''}
    ${cat.id === 'academia' ? `<p class="perf-atajo"><a href="#perfeccionamiento">${icono('graduation-cap')} Perfeccionamiento y Actualización: cursos de un día con certificado</a></p>` : ''}
    ${subs}
    <div class="grilla">${lista.map((s) => tarjetaServicio(s, manifiesto)).join('')}
    </div>
    ${cat.id === 'academia' ? bloquePerf(servicios, manifiesto) : ''}
  </div>
</section>`;
}

/**
 * Carrusel 3D (coverflow) con luz LED detrás de cada foto. Cada foto es un botón que abre el visor
 * (data-lightbox + data-indice). Sin JS se ve como una tira deslizable con scroll horizontal.
 */
export function carrusel(clave, fotos, manifiesto, { titulo = '', etiqueta = '' } = {}) {
  if (!fotos.length) return '';
  return `<div class="carrusel" data-carrusel="${esc(clave)}" role="region" aria-roledescription="carrusel" aria-label="${esc(etiqueta || titulo)}">
  <div class="carrusel-pista">${fotos
    .map((f, i) => `<button type="button" class="carrusel-item" data-lightbox="${esc(clave)}" data-indice="${i}" aria-label="Ampliar foto ${i + 1} de ${fotos.length}${titulo ? ' · ' + esc(titulo) : ''}"><span class="carrusel-led" aria-hidden="true"></span><span class="carrusel-marco">${imagen(f, manifiesto, { alt: (manifiesto[f] && manifiesto[f].alt) || `${titulo}: foto ${i + 1}`, sizes: '(min-width: 900px) 340px, 64vw', anchoMax: 960 })}</span></button>`)
    .join('')}</div>
  ${fotos.length > 1 ? `<button type="button" class="carrusel-flecha prev" aria-label="Foto anterior" hidden>${icono('chevron-left')}</button><button type="button" class="carrusel-flecha sig" aria-label="Foto siguiente" hidden>${icono('chevron-right')}</button><div class="carrusel-puntos" aria-hidden="true"></div>` : ''}
</div>`;
}

/** Miniaturas en 2 columnas, se deslizan hacia arriba y abajo (igual que en la galería). */
export function grillaFotos(clave, fotos, manifiesto, { titulo = '', etiqueta = '' } = {}) {
  if (!fotos.length) return '';
  return `<div class="fotos-grilla" role="region" aria-label="${esc(etiqueta || `Fotos de ${titulo}`)}">${fotos
    .map((f, i) => `<button type="button" class="grilla-item" data-lightbox="${esc(clave)}" data-indice="${i}" aria-label="Ampliar foto ${i + 1} de ${fotos.length}${titulo ? ' · ' + esc(titulo) : ''}">${imagen(f, manifiesto, { alt: (manifiesto[f] && manifiesto[f].alt) || `${titulo}: foto ${i + 1}`, sizes: '(min-width: 900px) 300px, 48vw', anchoMax: 960 })}</button>`)
    .join('')}</div>`;
}

function listaDetalles(items) {
  if (!items || !items.length) return '';
  return `<ul class="lista-detalles">${items
    .map((d) => `<li>${icono(d.icono || 'check')}<span>${d.etiqueta ? `<strong>${esc(d.etiqueta)}:</strong> ` : ''}${esc(d.texto)}</span></li>`)
    .join('')}</ul>`;
}

const NUM = '(\\d{1,3}(?:\\.\\d{3})+|\\d+)';
const aNumero = (m) => (m ? Number(m[1].replace(/\./g, '')) : null);
export const formatoGs = (n) => 'Gs. ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/**
 * Matrícula de un curso o de una opción (Gs.; null = sin matrícula). Misma regla que
 * public._matricula_de en supabase/cursos.sql: número en `matricula`, o el número del texto `sena`.
 * Al inscribirse se paga SOLO la matrícula; el curso se abona aparte, durante el curso.
 */
export function matriculaDe(o) {
  if (!o) return null;
  if (typeof o.matricula === 'number') return o.matricula > 0 ? o.matricula : null;
  const n = aNumero(String(o.sena || '').match(new RegExp(NUM)));
  return n > 0 ? n : null;
}

/** Opciones de inscripción de un curso: una por variante, o el curso mismo. */
export function opcionesCurso(s) {
  const op = (o, datos) => {
    const precio = String(o.precio || '').trim();
    return { ...datos, precioVisible: precio, matricula: matriculaDe(o), cursoGs: aNumero(precio.match(new RegExp(NUM))), mensual: /(mensual|\/\s*mes|por mes)/i.test(precio) };
  };
  return s.variantes && s.variantes.length
    ? s.variantes.map((v) => op(v, { id: v.id, etiqueta: v.etiqueta, nombre: v.nombreReserva || `${s.nombre}: ${v.etiqueta}` }))
    : [op(s, { id: s.id, etiqueta: '', nombre: s.nombreReserva || s.nombre })];
}

/** "El curso (Gs. 350.000) se abona aparte…" para una opción de opcionesCurso(). */
export function cursoAparte(o) {
  return o.precioVisible ? `El curso (${o.precioVisible}) se abona aparte, durante el curso, directamente a Tania.` : 'El valor del curso se abona aparte, durante el curso, directamente a Tania.';
}

/** Matrícula para mostrar en la tarjeta: "Matrícula Gs. 100.000", "Sin matrícula" o la menor de las opciones. */
export function textoMatricula(s) {
  const ms = opcionesCurso(s).map((o) => o.matricula);
  const con = ms.filter(Boolean);
  if (!con.length) return 'Sin matrícula';
  const min = Math.min(...con);
  return con.length === ms.length && con.every((m) => m === min) ? `Matrícula ${formatoGs(min)}` : `Matrícula desde ${formatoGs(min)}`;
}

/** Ficha de un curso de un día: fecha, horario, certificado y lo que se paga para reservar el cupo. */
function fichaPerfAgenda(s) {
  const filas = [['Fecha', '<strong>A coordinar</strong>: elegís el día y la hora que preferís en el calendario, con los horarios libres de Tania.']];
  for (const o of opcionesPerf(s)) {
    filas.push([esc(o.etiqueta), `<strong>${esc(o.precio)}</strong>${o.duracion ? ` · ${esc(o.duracion)} de duración` : ''}${o.incluye ? `<br><small>${esc(o.incluye)}</small>` : ''}`]);
  }
  const sena = senaPerf(s);
  filas.push(['Reserva', sena ? `Reservás tu fecha con una seña de <strong>${esc(sena)}</strong>, por transferencia o QR: los datos aparecen al confirmar tu reserva.` : 'Se coordina con Tania al confirmar tu reserva.']);
  filas.push(['Certificado', `${icono('graduation-cap')} <strong>Incluye certificado</strong> a tu nombre, con el curso, la fecha y las horas`]);
  return `<dl class="ficha-curso ficha-perf">${filas.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}

function fichaPerf(s) {
  if (esPerfAgenda(s)) return fichaPerfAgenda(s);
  const f = fechaPerf(s); const dur = duracionPerf(s); const r = reservaPerf(s);
  const filas = [];
  if (f) filas.push(['Fecha', `<strong>${esc(f.completo)}</strong>`]);
  if (horaPerf(s)) filas.push(['Horario', `<strong>${esc(horaPerf(s))}</strong>${dur ? ` · ${esc(dur)} de duración` : ''}`]);
  const modalidad = s.modalidad || s.subtitulo;
  if (modalidad) filas.push(['Modalidad', esc(modalidad)]);
  filas.push(['Certificado', `${icono('graduation-cap')} <strong>Incluye certificado</strong> a tu nombre, con el curso, la fecha y las horas`]);
  const precio = s.precio ? `Valor del curso: <strong>${esc(s.precio)}</strong>` : '';
  const reserva = r.monto ? (r.precio && r.monto < r.precio ? `<br><small>Para reservar tu cupo pagás <strong>${formatoGs(r.monto)}</strong>, que se descuentan del valor del curso.</small>` : `<br><small>Reservás tu cupo pagando ese valor por transferencia o QR.</small>`) : '<br><small>No pagás nada para reservar: Tania te confirma el cupo.</small>';
  filas.push(['Inscripción', precio + reserva]);
  filas.push(['Pago', r.monto ? 'Por transferencia o QR: los datos aparecen al confirmar tu inscripción.' : 'Se coordina con Tania al confirmar tu cupo.']);
  return `<dl class="ficha-curso ficha-perf">${filas.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}

/** Ficha del curso: modalidad, lo que se paga al inscribirse (solo matrícula) y el valor del curso (aparte). */
export function fichaCurso(s) {
  if (esPerf(s)) return fichaPerf(s);
  const filas = [];
  const modalidad = s.modalidad || s.subtitulo;
  if (modalidad) filas.push(['Modalidad', esc(modalidad)]);
  const ops = opcionesCurso(s);
  for (const o of ops) {
    const inscripcion = o.matricula
      ? `Matrícula <strong>${formatoGs(o.matricula)}</strong> para inscribirte`
      : '<strong>Sin matrícula</strong>: te inscribís sin pagar y Tania te confirma el lugar';
    const curso = o.precioVisible ? `<br><small>Curso: <strong>${esc(o.precioVisible)}</strong> · se abona aparte, durante el curso</small>` : '';
    filas.push([o.etiqueta ? esc(o.etiqueta) : 'Inscripción', inscripcion + curso]);
  }
  filas.push(['Pago', ops.some((o) => o.matricula)
    ? 'La matrícula se paga por transferencia o QR: los datos aparecen al confirmar tu inscripción. El curso se abona aparte, durante el curso, directamente a Tania.'
    : 'No pagás nada para inscribirte. El curso se abona aparte, directamente a Tania.']);
  return `<dl class="ficha-curso">${filas.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}

// ------------------------------------------------------------------
// Perfeccionamiento y Actualización: cursos de UN solo día (2 a 5 horas) con certificado.
// Son filas de `servicios` (categoria 'academia') con extra.tipo = 'perfeccionamiento', extra.fecha (AAAA-MM-DD),
// extra.hora_inicio / hora_fin (HH:MM). La base arma extra.horarios con "dd/mm/aaaa HH:MM–HH:MM" (supabase/migracion-perfeccionamiento-2026-12-13.sql).
// ------------------------------------------------------------------
const DIAS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const esPerf = (s) => !!s && s.categoria === 'academia' && s.tipo === 'perfeccionamiento';
export const hoyParaguay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Asuncion' }).format(new Date());
/** Curso de un día con fecha válida que todavía no pasó (los que ya se dieron no se ofrecen). */
/** Curso "a coordinar": sin fecha fija. La alumna elige opción, día y hora en el calendario de reservas (se reserva con una seña). */
export const esPerfAgenda = (s) => esPerf(s) && s.modo === 'a_coordinar' && Array.isArray(s.variantes) && s.variantes.length > 0;
/** Curso de un día que se puede reservar: a coordinar (siempre), o con fecha válida que todavía no pasó. */
export const perfVigente = (s, hoy = hoyParaguay()) => esPerf(s) && (esPerfAgenda(s) || (/^\d{4}-\d{2}-\d{2}$/.test(s.fecha || '') && s.fecha >= hoy));
/** "180" → "3 horas"; "150" → "2 h 30 min". */
export function horasTexto(min) {
  const m = Number(min); if (!m || m < 1) return '';
  const h = Math.floor(m / 60); const r = m % 60;
  return h ? (r ? `${h} h ${r} min` : `${h} ${h === 1 ? 'hora' : 'horas'}`) : `${r} min`;
}
/** Opciones de un curso a coordinar: nombre, precio, seña, duración y qué incluye. */
export function opcionesPerf(s) {
  return (s.variantes || []).map((v) => ({ id: v.id, etiqueta: v.etiqueta, precio: v.precio, sena: v.sena || '', min: Number(v.duracion_min) || 0, duracion: horasTexto(v.duracion_min), incluye: v.incluye || '' }));
}
/** Seña común de las opciones ("Gs. 100.000"), o '' si no hay o difiere. */
export function senaPerf(s) {
  const ss = [...new Set(opcionesPerf(s).map((o) => o.sena).filter(Boolean))];
  return ss.length === 1 ? ss[0] : '';
}
export function fechaPerf(s) {
  const d = new Date((s.fecha || '') + 'T12:00:00Z');
  if (Number.isNaN(d.getTime())) return null;
  return { dia: d.getUTCDate(), mes: MESES_ES[d.getUTCMonth()], mesCorto: MESES_ES[d.getUTCMonth()].slice(0, 3).toUpperCase(), anio: d.getUTCFullYear(), semana: DIAS_ES[d.getUTCDay()],
    largo: `${DIAS_ES[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES_ES[d.getUTCMonth()]}`, completo: `${DIAS_ES[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES_ES[d.getUTCMonth()]} de ${d.getUTCFullYear()}` };
}
export const horaPerf = (s) => (s.hora_inicio && s.hora_fin ? `${s.hora_inicio} a ${s.hora_fin}` : '');
export function duracionPerf(s) {
  if (s.duracion) return s.duracion;
  const m = (x) => { const k = String(x || '').match(/^(\d{1,2}):(\d{2})/); return k ? +k[1] * 60 + +k[2] : null; };
  const a = m(s.hora_inicio); const b = m(s.hora_fin);
  if (a == null || b == null || b <= a) return '';
  const h = Math.floor((b - a) / 60); const r = (b - a) % 60;
  return r ? `${h} h ${r} min` : `${h} ${h === 1 ? 'hora' : 'horas'}`;
}
/** Qué se paga para reservar el cupo: la seña (si Tania cargó una) o el precio del curso. Sin "matrícula". */
export function reservaPerf(s) {
  const op = opcionesCurso(s)[0];
  return { monto: (op && op.matricula) || 0, precio: (op && op.cursoGs) || 0 };
}

/** Tarjeta de un curso de un día. */
export function tarjetaPerf(s, manifiesto) {
  if (esPerfAgenda(s)) return tarjetaPerfAgenda(s, manifiesto);
  const fotos = fotosDisponibles(s.fotos, manifiesto);
  const f = fechaPerf(s);
  const tamano = '(min-width: 1100px) 340px, (min-width: 700px) 45vw, 92vw';
  const media = fotos.length ? imagen(fotos[0], manifiesto, { alt: `${s.nombre}`, sizes: tamano, anchoMax: 960 }) : marcador();
  const dur = duracionPerf(s);
  return `
<article class="tarjeta tarjeta-perf" id="servicio-${esc(s.id)}">
  <button type="button" class="tarjeta-media" data-detalle="${esc(s.id)}"><span class="solo-lector">Ver detalles de ${esc(s.nombre)}</span>${media}${f ? `<span class="perf-fecha" aria-hidden="true"><b>${f.dia}</b><i>${esc(f.mesCorto)}</i></span>` : ''}</button>
  <div class="tarjeta-cuerpo">
    <p class="perf-etiqueta">Curso de un día</p>
    <h3 class="tarjeta-titulo">${esc(s.nombre)}</h3>
    <p class="tarjeta-resumen">${esc(s.resumen)}</p>
    <p class="tarjeta-meta">${f ? `<span>${icono('calendar-check')}${esc(f.largo)}</span>` : ''}${horaPerf(s) ? `<span>${icono('clock')}${esc(horaPerf(s))}${dur ? ` · ${esc(dur)}` : ''}</span>` : ''}</p>
    <p class="perf-cert">${icono('graduation-cap')} Incluye certificado</p>
    <p class="tarjeta-precio">${esc(s.precio)}</p>
    <div class="tarjeta-acciones">
      <button type="button" class="btn btn-primario" data-reservar="${esc(s.id)}">${esc(s.cta || 'Reservar mi cupo')}</button>
      <button type="button" class="btn btn-texto" data-detalle="${esc(s.id)}">Ver detalles ${icono('chevron-right')}</button>
    </div>
  </div>
</article>`;
}

/** Tarjeta de un curso a coordinar: sus opciones (precio, duración, qué incluye), la seña y un botón por opción. */
function tarjetaPerfAgenda(s, manifiesto) {
  const fotos = fotosDisponibles(s.fotos, manifiesto);
  const tamano = '(min-width: 1100px) 340px, (min-width: 700px) 45vw, 92vw';
  const media = fotos.length ? imagen(fotos[0], manifiesto, { alt: `${s.nombre}`, sizes: tamano, anchoMax: 960 }) : marcador();
  const ops = opcionesPerf(s); const sena = senaPerf(s);
  return `
<article class="tarjeta tarjeta-perf tarjeta-perf-coord" id="servicio-${esc(s.id)}">
  <button type="button" class="tarjeta-media" data-detalle="${esc(s.id)}"><span class="solo-lector">Ver detalles de ${esc(s.nombre)}</span>${media}<span class="perf-fecha perf-coord" aria-hidden="true">${icono('calendar-check')}<i>A coordinar</i></span></button>
  <div class="tarjeta-cuerpo">
    <p class="perf-etiqueta">Curso de un día · fecha a coordinar</p>
    <h3 class="tarjeta-titulo">${esc(s.nombre)}</h3>
    <p class="tarjeta-resumen">${esc(s.resumen)}</p>
    <ul class="perf-opciones">${ops.map((o) => `<li>
      <div><strong>${esc(o.etiqueta)}</strong><span class="perf-op-precio">${esc(o.precio)}</span>${o.duracion ? `<small>${icono('clock')} ${esc(o.duracion)}</small>` : ''}${o.incluye ? `<small>${esc(o.incluye)}</small>` : ''}</div>
      <button type="button" class="btn btn-secundario" data-reservar="${esc(o.id)}" aria-label="${esc(s.cta || 'Reservar mi fecha')}: ${esc(o.etiqueta)}">Elegir</button></li>`).join('')}</ul>
    <p class="perf-cert">${icono('graduation-cap')} Incluye certificado</p>
    ${sena ? `<p class="perf-sena">Reservás tu fecha con una seña de <strong>${esc(sena)}</strong>.</p>` : ''}
    <div class="tarjeta-acciones">
      <button type="button" class="btn btn-primario" data-reservar="${esc(ops[0].id)}">${esc(s.cta || 'Reservar mi fecha')}</button>
      <button type="button" class="btn btn-texto" data-detalle="${esc(s.id)}">Ver detalles ${icono('chevron-right')}</button>
    </div>
  </div>
</article>`;
}

/** Bloque "Perfeccionamiento y Actualización" de la sección Academia (sin cursos cargados: aviso de próximas fechas). */
export function bloquePerf(servicios, manifiesto) {
  const hoy = hoyParaguay();
  const lista = servicios.filter((s) => perfVigente(s, hoy)).sort((a, b) => ((a.fecha || '9999-12-31') + (a.hora_inicio || '')).localeCompare((b.fecha || '9999-12-31') + (b.hora_inicio || '')));
  return `<section class="perf-bloque" id="perfeccionamiento" aria-labelledby="titulo-perf">
    <header class="perf-cab">
      <p class="sobretitulo">Cursos de un solo día</p>
      <h3 id="titulo-perf">Perfeccionamiento y <span class="acento">Actualización</span></h3>
      <p class="seccion-bajada">Jornadas intensivas que suelen durar entre 2 y 5 horas para perfeccionar tu técnica y actualizarte. Todas incluyen certificado.</p>
    </header>
    ${lista.length
      ? `<div class="perf-grilla">${lista.map((s) => tarjetaPerf(s, manifiesto)).join('')}</div>`
      : `<div class="perf-vacio">${icono('calendar-check')}<div><strong>Próximamente nuevas fechas</strong><p>Estamos preparando las próximas jornadas de perfeccionamiento y actualización. Consultale a Tania por el chat y te avisa apenas haya fecha.</p></div><button type="button" class="btn btn-secundario" data-chat>${icono('comment-dots')} Consultar por el chat</button></div>`}
  </section>`;
}

/** Flyer del curso (imagen completa, sin recortar). `clave` es la entrada del manifiesto. */
export function flyerCurso(s, manifiesto, { sizes = '(min-width: 700px) 560px, 92vw', anchoMax } = {}) {
  const info = s.flyer && manifiesto && manifiesto[s.flyer];
  if (!info) return '';
  return imagen(s.flyer, manifiesto, { alt: `Flyer: ${s.nombre}`, sizes, clase: 'flyer', anchoMax });
}

/** Contenido del cuadro de detalle de un servicio. */
export function detalleServicio(s, manifiesto) {
  const fotos = fotosDisponibles(s.fotos, manifiesto);
  const galeria = fotos.length
    ? carrusel(s.id, fotos, manifiesto, { titulo: s.nombre })
    : `<div class="tira-vacia">${marcador({ texto: 'Pronto vas a ver fotos de este servicio aquí' })}</div>`;

  const complemento = s.complemento
    ? `<div class="caja-complemento"><h3 class="sub">${icono('gem')} ${esc(s.complemento.titulo)}</h3><p>${esc(s.complemento.texto)}</p></div>`
    : '';
  const detalles = s.detalles && s.detalles.length ? `<h3 class="sub">${esc(s.detallesTitulo || 'Detalles')}</h3>${listaDetalles(s.detalles)}` : '';
  const secciones = (s.secciones || [])
    .map((sec) => `<h3 class="sub">${esc(sec.titulo)}</h3>${listaDetalles(sec.items.map((t) => ({ icono: 'check', texto: t })))}`)
    .join('');
  const beneficios = s.beneficios && s.beneficios.length ? `<div class="caja-suave">${listaDetalles(s.beneficios)}</div>` : '';
  const normas = s.normas && s.normas.length ? `<div class="caja-normas">${listaDetalles(s.normas)}</div>` : '';
  const pdf = s.pdf && s.pdf.url
    ? `<p class="descarga-pdf"><a class="btn btn-secundario" href="${esc(s.pdf.url)}" download rel="noopener">${icono('file-pdf')} Descargar PDF${s.pdf.tam ? ` <small>(${s.pdf.tam >= 1048576 ? (s.pdf.tam / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(s.pdf.tam / 1024)) + ' KB'})</small>` : ''}</a></p>`
    : '';

  const perfPie = esPerf(s) && !esPerfAgenda(s)
    ? (perfVigente(s)
      ? `<div class="pie-opcion"><div><span class="pie-etiqueta">${icono('graduation-cap')} Curso de un día · con certificado</span><span class="pie-precio">${esc(s.precio)}</span></div><button type="button" class="btn btn-primario" data-reservar="${esc(s.id)}">${esc(s.cta || 'Reservar mi cupo')}</button></div>`
      : `<div class="pie-opcion"><div><span class="pie-etiqueta">Este curso ya se realizó</span><span class="pie-precio"><a href="#perfeccionamiento">Ver próximas fechas</a></span></div></div>`)
    : '';
  const pie = perfPie ? perfPie : s.variantes
    ? s.variantes
        .map((v) => `<div class="pie-opcion"><div><span class="pie-etiqueta">${esc(v.etiqueta)}${esPerfAgenda(s) && v.duracion_min ? ` · ${esc(horasTexto(v.duracion_min))}` : ''}</span><span class="pie-precio">${esc(v.precio)}</span></div><button type="button" class="btn btn-primario" data-reservar="${esc(v.id)}">${esc(s.cta || 'Reservar')}</button></div>`)
        .join('')
    : `<div class="pie-opcion"><div><span class="pie-etiqueta">${s.categoria === 'academia' ? esc(textoMatricula(s)) : s.sena ? `Seña ${esc(s.sena)}` : 'Valor de referencia'}</span><span class="pie-precio">${esc(s.precio)}${s.categoria === 'academia' ? ' <small>el curso, aparte</small>' : s.precioNota ? ` <small>${esc(s.precioNota)}</small>` : ''}</span></div><button type="button" class="btn btn-primario" data-reservar="${esc(s.id)}">${esc(s.cta || 'Reservar')}</button></div>`;

  const curso = s.categoria === 'academia';
  const flyer = curso ? flyerCurso(s, manifiesto) : '';
  const flyerHtml = flyer ? `<figure class="flyer-detalle"><a href="${esc(rutaFoto(s.flyer, manifiesto[s.flyer].anchos[manifiesto[s.flyer].anchos.length - 1], manifiesto[s.flyer]))}" target="_blank" rel="noopener" aria-label="Ver el flyer de ${esc(s.nombre)} en grande">${flyer}</a></figure>` : '';
  return `
<h2 class="dialogo-titulo" id="detalle-titulo">${esc(s.tituloDetalle || s.nombre)}</h2>
${s.subtitulo && !curso ? `<p class="dialogo-subtitulo">${esc(s.subtitulo)}</p>` : `<p class="dialogo-subtitulo">${esc(s.resumen)}</p>`}
${flyerHtml}
${curso ? fichaCurso(s) : ''}
${flyer && !fotos.length ? '' : galeria}
${complemento}
${detalles}
${secciones}
${beneficios}
${normas}
${pdf}
<div class="dialogo-pie">${pie}
  <button type="button" class="btn btn-texto btn-compartir" data-compartir="servicio-${esc(s.id)}">${icono('share-nodes')} Compartir este servicio</button>
</div>`;
}

/** Inicio: carrusel con los trabajos destacados (primer álbum con fotos). */
export function seccionDestacados(galerias, manifiesto) {
  const g = galerias.map((x) => ({ ...x, fotos: fotosDisponibles(x.fotos, manifiesto) })).find((x) => x.fotos.length);
  if (!g) return '';
  return `<section class="seccion seccion-destacados vista" id="destacados" data-vista="inicio" aria-labelledby="titulo-destacados">
  <div class="contenedor">
    <header class="seccion-cabecera">
      <p class="sobretitulo">Portafolio</p>
      <h2 id="titulo-destacados">Trabajos <span class="acento">destacados</span></h2>
    </header>
    ${carrusel('galeria-' + g.id, g.fotos, manifiesto, { titulo: g.titulo, etiqueta: 'Trabajos destacados' })}
    <p class="centrado destacados-mas"><a class="btn btn-secundario" href="#galeria">${icono('images')} Ver toda la galería</a></p>
  </div>
</section>`;
}

/** Galería principal: carpetas en 2 columnas (como en el celular). Los álbumes vacíos se ocultan. */
export function galeriaPrincipal(galerias, manifiesto) {
  const conFotos = galerias
    .map((g) => ({ ...g, fotos: fotosDisponibles(g.fotos, manifiesto) }))
    .filter((g) => g.fotos.length);
  const proximos = galerias.filter((g) => !fotosDisponibles(g.fotos, manifiesto).length).map((g) => g.titulo);
  if (!conFotos.length) return marcador({ texto: 'Galería en preparación' });
  const carpetas = conFotos.map((g) => {
    const n = g.fotos.length;
    const cuenta = n === 1 ? '1 foto' : `${n} fotos`;
    const portada = imagen(g.fotos[0], manifiesto, {
      alt: '',
      clase: 'album-carpeta-foto',
      sizes: '(min-width: 900px) 340px, 46vw',
      anchoMax: 480,
    });
    return `<a class="album-carpeta" href="#galeria/${esc(g.id)}" data-album="${esc(g.id)}">
      <span class="album-carpeta-caja" aria-hidden="true"><span class="album-carpeta-hoja"></span><span class="album-carpeta-cuerpo">${portada}</span></span>
      <span class="album-carpeta-meta"><span class="album-carpeta-nombre">${esc(g.titulo)}</span><span class="album-carpeta-cuenta">${cuenta}</span></span>
    </a>`;
  }).join('');
  const indice = `<div data-albumes-indice><nav class="album-carpetas" aria-label="Álbumes">${carpetas}</nav>${
    proximos.length
      ? `<p class="galeria-nota">${icono('wand-magic-sparkles')} Muy pronto sumamos nuevos álbumes: ${esc(proximos.join(', '))}.</p>`
      : ''
  }</div>`;
  const volver = `<p class="album-volver" data-albumes-volver hidden><a href="#galeria">${icono('chevron-left')} Álbumes</a></p>`;
  const albumes = conFotos
    .map((g) => `<div class="album-panel" data-album-panel="${esc(g.id)}" hidden><h3 class="album-titulo">${esc(g.titulo)} <small>${g.fotos.length === 1 ? '1 foto' : g.fotos.length + ' fotos'}</small></h3>${carrusel('galeria-' + g.id, g.fotos, manifiesto, { titulo: g.titulo, etiqueta: `Álbum ${g.titulo}` })}</div>`)
    .join('');
  return indice + volver + albumes;
}

/** Opciones agrupadas para el selector de servicio del formulario. */
export function opcionesServicio(categorias, servicios) {
  const grupos = categorias
    .map((c) => {
      const opciones = servicios
        .filter((s) => s.categoria === c.id)
        .flatMap((s) => (s.variantes ? s.variantes.map((v) => ({ id: v.id, nombre: `${s.nombre}: ${v.etiqueta}` })) : [{ id: s.id, nombre: s.nombre }]))
        .map((o) => `<option value="${esc(o.id)}">${esc(o.nombre)}</option>`)
        .join('');
      return `<optgroup label="${esc(c.titulo)}">${opciones}</optgroup>`;
    })
    .join('');
  return `<option value="">Elegí un servicio…</option>${grupos}<optgroup label="Otros"><option value="consulta">Consulta general</option></optgroup>`;
}

/**
 * Devuelve un mapa id → datos de reserva (nombre para el mensaje, precio, seña, acción, flags),
 * incluyendo variantes de cursos.
 */
export function indiceReservas(servicios) {
  const mapa = {};
  for (const s of servicios) {
    if (s.variantes) {
      for (const v of s.variantes) {
        mapa[v.id] = { id: v.id, servicioId: s.id, nombre: v.nombreReserva || s.nombre, precio: v.precioReserva || v.precio, sena: v.sena ?? '', accion: v.accion || s.accion, categoria: s.categoria, usaTurno: s.usaTurno === true, ...(esPerfAgenda(s) ? { perfAgenda: true, duracionMin: Number(v.duracion_min) || 0, incluye: v.incluye || '', etiqueta: v.etiqueta } : {}) };
      }
    } else {
      mapa[s.id] = { id: s.id, servicioId: s.id, nombre: s.nombreReserva || s.nombre, precio: s.precioReserva || s.precio, sena: s.sena ?? '', accion: s.accion, categoria: s.categoria, permiteTocado: !!s.permiteTocado, esEvento: !!s.esEvento, usaTurno: s.usaTurno === true };
    }
  }
  mapa.consulta = { id: 'consulta', nombre: 'Consulta general', precio: '', sena: '', accion: 'hacer una consulta', categoria: 'otros', usaTurno: false };
  return mapa;
}
