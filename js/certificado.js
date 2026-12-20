/* certificado.js · 2026-12-19 · Certificados de lujo de Tania Sanabria Makeup Studio Professional (uno por categoría).
 * Dibuja el certificado en un <canvas> A4 apaisado: papel marfil, marco y adornos en oro rosado del tono del logo nuevo
 * (img/cert/logo.webp, sin fondo), foto de Tania (la profesora) difuminada y semitransparente a la izquierda (siempre la misma),
 * y a la derecha, como fondo, una foto del álbum de la galería que corresponde a la categoría (Supabase: fotos/albumes;
 * si no hay conexión queda la foto clásica img/cert/modelo.webp). Artístico / Efectos FX usa el álbum Artístico FX & Halloween
 * y un diseño propio de galería de arte (marco negro tinta, pinceladas de color, foto artística en color).
 * Arma el PDF sin librerías y abre un editor (nombre, curso, duración, fecha, diseño y foto de la modelo) con vista previa en vivo.
 * Lo usan el panel (/admin/, que también se abre dentro de la agenda) y el aula.
 * Cambiar las fotos fijas: tools/cert-fotos.sh (deja img/cert/tania.webp y img/cert/modelo.webp). Cambiar el logo: tools/cert-logo.py. */
(function () {
  'use strict';
  if (window.CertificadoTS) return;
  const SRC = (document.currentScript && document.currentScript.src) || location.href;
  const BASE = new URL('../', SRC).href;               // raíz del sitio (este archivo está en /js/)
  const V = '20261219a';
  const FOTOS_V = '202612140103';
  // Encuadre de la foto de Tania en el panel (fy: 0 = arriba, 1 = abajo; zoom > 1 acerca).
  const FOTO_TANIA = { zoom: 1, fx: 0.5, fy: 0.12 };
  const FOTO_MODELO = { fx: 0.5, fy: 0.3 };
  const W = 297, H = 210;                               // A4 apaisado, en milímetros
  const SITIO = 'https://taniasanabria.github.io/';
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  // ------------------------------------------------------------------ diseños (uno por categoría)
  const TEMAS = {
    inicial: { etiqueta: 'Maquillador Inicial', sub: 'DE FORMACIÓN PROFESIONAL', frase: 'por haber cursado y aprobado satisfactoriamente el curso de',
      sello: ['NIVEL', 'INICIAL'], panel: ['#f6e9e3', '#ecd6cd'], oscuro: false, cinta: '#b98479', esquina: 'clasico', dur: 'duración', durDef: '7 meses' },
    avanzado: { etiqueta: 'Maquillador Avanzado', sub: 'DE ESPECIALIZACIÓN PROFESIONAL', frase: 'por haber cursado y aprobado satisfactoriamente el curso de',
      sello: ['NIVEL', 'AVANZADO'], panel: ['#211a10', '#0f0c07'], oscuro: true, cinta: '#1b150d', esquina: 'barroco', dur: 'duración', durDef: '4 meses' },
    automaquillaje: { etiqueta: 'Automaquillaje Premium', sub: 'AUTOMAQUILLAJE PREMIUM', frase: 'por haber participado y completado satisfactoriamente el curso de',
      sello: ['BEAUTY', 'PREMIUM'], panel: ['#f3dcd6', '#e5c1b8'], oscuro: false, cinta: '#c27e73', esquina: 'perlas', dur: 'duración', durDef: '5 horas' },
    artistico: { etiqueta: 'Maquillaje Artístico', sub: 'DE MAQUILLAJE ARTÍSTICO', frase: 'por haber cursado y aprobado satisfactoriamente el curso de',
      sello: ['ARTE', '& COLOR'], panel: ['#4a1b3d', '#2a0e22'], oscuro: true, cinta: '#5c2149', esquina: 'floral', dur: 'duración', durDef: '' },
    fotografia: { etiqueta: 'Fotografía Beauty', sub: 'DE FOTOGRAFÍA BEAUTY', frase: 'por haber participado y completado satisfactoriamente el curso de',
      sello: ['BEAUTY', 'PHOTO'], panel: ['#2e2d35', '#17161c'], oscuro: true, cinta: '#2b2a32', esquina: 'deco', dur: 'duración', durDef: '3 horas' },
    perfeccionamiento: { etiqueta: 'Perfeccionamiento y Actualización', sub: 'DE PERFECCIONAMIENTO Y ACTUALIZACIÓN', frase: 'por haber participado y completado el curso de Perfeccionamiento y Actualización',
      sello: ['CURSO', 'INTENSIVO'], panel: ['#124538', '#0a2a22'], oscuro: true, cinta: '#0f3b30', esquina: 'laurel', dur: 'carga horaria', durDef: '' },
    general: { etiqueta: 'Otro curso (diseño general)', sub: 'DE APROBACIÓN', frase: 'por haber cursado y aprobado satisfactoriamente el curso de',
      sello: ['ACADEMIA', 'T · S'], panel: ['#f4ead4', '#e8d8b6'], oscuro: false, cinta: '#a8853f', esquina: 'clasico', dur: 'duración', durDef: '' },
  };
  /** Diseño que corresponde a un curso (por id del servicio, tipo o nombre). */
  function temaDe(x) {
    x = x || {};
    if (x.tema && TEMAS[x.tema]) return x.tema;
    const t = [x.servicio_id, x.curso, x.tipo].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (/perfeccionamiento/.test(t)) return 'perfeccionamiento';
    if (/automaquill/.test(t)) return 'automaquillaje';
    if (/avanzad/.test(t)) return 'avanzado';
    if (/inicial/.test(t)) return 'inicial';
    if (/artistic|\bfx\b|efecto|halloween/.test(t)) return 'artistico';
    if (/fotograf/.test(t)) return 'fotografia';
    return 'general';
  }

  // ------------------------------------------------------------------ foto de la modelo según la categoría (álbum de la galería)
  // Cada diseño toma la foto de fondo derecha de su álbum (o de la galería de su curso). La foto de Tania no cambia nunca.
  const GALERIA = {
    inicial: { titulo: 'Maquillador Inicial', fuentes: [{ servicio: 'curso-maquillador-inicial' }, { album: 'academia' }] },
    avanzado: { titulo: 'Maquillador Avanzado', fuentes: [{ servicio: 'curso-maquillador-avanzado' }, { album: 'academia' }] },
    automaquillaje: { titulo: 'Automaquillaje Premium', fuentes: [{ servicio: 'curso-automaquillaje' }, { album: 'academia' }] },
    artistico: { titulo: 'Artístico FX & Halloween', fuentes: [{ album: 'fx' }, { servicio: 'curso-maquillaje-artistico' }, { servicio: 'maquillaje-artistico-fx' }] },
    fotografia: { titulo: 'Fotografía Beauty', fuentes: [{ servicio: 'curso-fotografia-beauty' }, { album: 'academia' }] },
    perfeccionamiento: { titulo: 'Social & Alta Gama', fuentes: [{ album: 'social' }, { servicio: 'maquillaje-alta-gama-blindado' }] },
    general: { titulo: 'Social & Alta Gama', fuentes: [{ album: 'social' }] },
  };
  const temaDeDatos = (d) => (d && d.tema && TEMAS[d.tema] ? d.tema : temaDe(d));
  let pSB = null;
  function sbCfg() {
    if (!pSB) pSB = import(BASE + 'js/config.js').then((m) => m.SUPABASE || null).catch(() => null);
    return pSB;
  }
  function conTiempo(promesa, ms) {
    return new Promise((ok, no) => { const t = setTimeout(() => no(new Error('TIEMPO')), ms); promesa.then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); }); });
  }
  const pAlbumes = {};
  /** Fotos del álbum que corresponde a un diseño: [{ id, url, mini, w, h }]. Si no hay conexión devuelve []. */
  function albumDe(tema) {
    if (!pAlbumes[tema]) pAlbumes[tema] = (async () => {
      const g = GALERIA[tema] || GALERIA.general; const sb = await sbCfg(); if (!sb || !sb.url) return [];
      for (const f of g.fuentes) {
        const filtro = f.album ? 'album_id=eq.' + encodeURIComponent(f.album) : 'servicio_id=eq.' + encodeURIComponent(f.servicio);
        try {
          const r = await conTiempo(fetch(sb.url + '/rest/v1/fotos?select=id,origen,ruta,anchos,formato,ancho,alto,orden&' + filtro
            + '&activo=eq.true&order=orden.asc,creado.asc,id.asc&limit=400', { headers: { apikey: sb.anonKey, Authorization: 'Bearer ' + sb.anonKey } }), 9000);
          if (!r.ok) continue;
          const filas = await r.json(); if (!Array.isArray(filas) || !filas.length) continue;
          return filas.filter((x) => x.ruta).map((x) => {
            const an = Array.isArray(x.anchos) && x.anchos.length ? x.anchos.slice().sort((a, b) => a - b) : [480];
            const ext = x.formato === 'jpg' ? 'jpg' : 'webp';
            const base = x.origen === 'sitio' ? BASE + 'img/' + x.ruta : sb.url + '/storage/v1/object/public/fotos/' + encodeURIComponent(x.ruta);
            const grande = an.find((a) => a >= 960) || an[an.length - 1];
            const u = (a) => base + '-' + a + '.' + (x.origen === 'sitio' ? 'webp' : ext);
            return { id: String(x.id), url: u(grande), mini: u(an[0]), w: x.ancho || 0, h: x.alto || 0 };
          });
        } catch (e) { /* sin conexión: se prueba la siguiente fuente o queda la foto original */ }
      }
      return [];
    })();
    return pAlbumes[tema];
  }
  const pFotos = {};
  function cargarFoto(url) {
    if (!pFotos[url]) pFotos[url] = conTiempo(new Promise((ok) => {
      const i = new Image(); if (!/^(data:|blob:)/.test(url) && !url.startsWith(BASE)) i.crossOrigin = 'anonymous';
      i.decoding = 'async'; i.onload = () => ok(i.naturalWidth ? i : null); i.onerror = () => ok(null); i.src = url;
    }), 15000).catch(() => null);
    return pFotos[url];
  }
  /** Foto automática: la primera vertical y con buena resolución del álbum (si no hay, la primera). Estable entre descargas. */
  function indiceAuto(lista) {
    const buena = (f) => f.h > f.w * 1.15 && (!f.w || f.w >= 600);
    let i = lista.findIndex(buena); if (i < 0) i = lista.findIndex((f) => f.h >= f.w); return i < 0 ? 0 : i;
  }
  /**
   * Foto de la modelo para estos datos. d.fotoModelo: '' o 'auto' (la del álbum), 'original' (la foto clásica),
   * o el id de una foto del álbum. d.fotoPropia: imagen subida a mano (data URL), tiene prioridad.
   * Devuelve { img, id, modo } o null (se usa la foto clásica).
   */
  async function fotoElegida(d) {
    if (d.fotoPropia) { const img = await cargarFoto(d.fotoPropia); if (img) return { img, id: 'propia', modo: 'propia' }; }
    if (d.fotoModelo === 'original') return null;
    const tema = temaDeDatos(d); const lista = await albumDe(tema); if (!lista.length) return null;
    const orden = [];
    if (d.fotoModelo && d.fotoModelo !== 'auto') { const i = lista.findIndex((f) => f.id === d.fotoModelo); if (i >= 0) orden.push(i); }
    const ia = indiceAuto(lista); for (let k = 0; k < lista.length && orden.length < 4; k++) { const i = (ia + k) % lista.length; if (!orden.includes(i)) orden.push(i); }
    for (const i of orden) { const img = await cargarFoto(lista[i].url); if (img) return { img, id: lista[i].id, modo: lista[i].id === d.fotoModelo ? 'elegida' : 'auto' }; }
    return null;
  }

  // ------------------------------------------------------------------ recursos (fuentes, fotos)
  const FUENTES = [
    ['TSC Cinzel', 'cinzel.woff2', { weight: '400 900' }],
    ['TSC Cormorant', 'cormorant-garamond-normal.woff2', { weight: '300 700' }],
    ['TSC Cormorant', 'cormorant-garamond-italic.woff2', { weight: '300 700', style: 'italic' }],
    ['TSC Vibes', 'great-vibes-normal-400.woff2', {}],
    ['TSC Pinyon', 'pinyon-script-normal-400.woff2', {}],
  ];
  let pFuentes = null;
  function fuentes() {
    if (!pFuentes) pFuentes = Promise.all(FUENTES.map(([f, a, o]) => {
      try { const ff = new FontFace(f, 'url(' + BASE + 'fonts/cert/' + a + '?v=' + V + ')', o); return ff.load().then((x) => { document.fonts.add(x); }).catch(() => {}); } catch (e) { return null; }
    }));
    return pFuentes;
  }
  const pImg = {};
  function imagen(k, src) {
    if (!pImg[k]) pImg[k] = new Promise((ok) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
    return pImg[k];
  }
  async function recursos(d) {
    const [, logo, tania, modeloBase] = await Promise.all([fuentes(), imagen('logo', BASE + 'img/cert/logo.webp?v=' + V),
      imagen('tania', BASE + 'img/cert/tania.webp?v=' + FOTOS_V), imagen('modelo', BASE + 'img/cert/modelo.webp?v=' + FOTOS_V)]);
    // La foto de Tania (izquierda) es siempre la misma. La modelo (derecha) sale del álbum de la categoría, salvo que se elija otra.
    let modelo = modeloBase, foto = null;
    if (d) { try { foto = await fotoElegida(d); } catch (e) { foto = null; } if (foto && foto.img) modelo = foto.img; }
    return { logo, tania, modelo, modeloBase, foto };
  }

  // ------------------------------------------------------------------ utilidades de dibujo
  let S = 1;   // píxeles por milímetro del lienzo actual (para sombras, que no siguen la escala)
  function oro(ctx, x0, y0, x1, y1, tono) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    // Oro rosado / cobre, el tono del monograma del logo (mediana ~ #a0715b)
    const st = tono === 'oscuro'
      ? [[0, '#5e382b'], [0.3, '#8a5644'], [0.5, '#a96f5a'], [0.7, '#7d4c3b'], [1, '#5a3527']]
      : [[0, '#74483a'], [0.16, '#a06a55'], [0.32, '#e9c6b3'], [0.46, '#c38a72'], [0.62, '#8f5947'], [0.8, '#dbb09c'], [1, '#7c4c3c']];
    st.forEach(([o, c]) => g.addColorStop(o, c)); return g;
  }
  function fuente(ctx, fam, tam, peso, estilo) { ctx.font = (estilo || 'normal') + ' ' + (peso || 400) + ' ' + tam.toFixed(3) + 'px "' + fam + '", Georgia, serif'; }
  function ancho(ctx, t, esp) { return ctx.measureText(t).width + (esp ? esp * Math.max(0, [...t].length - 1) : 0); }
  /** Texto centrado en x con espaciado entre letras (mm). */
  function texto(ctx, t, x, y, esp, alin) {
    t = String(t || ''); esp = esp || 0;
    const w = ancho(ctx, t, esp); let x0 = alin === 'left' ? x : alin === 'right' ? x - w : x - w / 2;
    if (!esp) { ctx.textAlign = 'left'; ctx.fillText(t, x0, y); return w; }
    ctx.textAlign = 'left';
    for (const ch of t) { ctx.fillText(ch, x0, y); x0 += ctx.measureText(ch).width + esp; }
    return w;
  }
  /** Mayor tamaño (entre max y min) en el que el texto entra en el ancho. */
  function ajustar(ctx, t, fam, max, min, anchoMax, peso, estilo, esp) {
    let tam = max;
    for (; tam > min; tam -= 0.25) { fuente(ctx, fam, tam, peso, estilo); if (ancho(ctx, t, esp ? esp * tam : 0) <= anchoMax) return tam; }
    fuente(ctx, fam, min, peso, estilo); return min;
  }
  function partir(ctx, t, anchoMax) {
    const pal = String(t || '').split(/\s+/).filter(Boolean); const lineas = []; let l = '';
    for (const p of pal) { const prueba = l ? l + ' ' + p : p; if (l && ctx.measureText(prueba).width > anchoMax) { lineas.push(l); l = p; } else l = prueba; }
    if (l) lineas.push(l); return lineas;
  }
  function cubrir(ctx, im, x, y, w, h, fx, fy, zoom) {
    if (!im) return; zoom = zoom || 1;
    const ri = im.width / im.height, rr = w / h; let sw, sh;
    if (ri > rr) { sh = im.height / zoom; sw = sh * rr; } else { sw = im.width / zoom; sh = sw / rr; }
    const sx = (im.width - sw) * (fx == null ? 0.5 : fx), sy = (im.height - sh) * (fy == null ? 0.5 : fy);
    ctx.drawImage(im, sx, sy, sw, sh, x, y, w, h);
  }
  function hoja(ctx, x, y, largo, an, ang) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(largo * 0.45, -an, largo, 0); ctx.quadraticCurveTo(largo * 0.45, an, 0, 0); ctx.fill(); ctx.restore();
  }
  function rombo(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.62, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.62, y); ctx.closePath(); ctx.fill(); }
  function punto(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function perla(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#f6eedf'); g.addColorStop(0.85, '#d9c7a3'); g.addColorStop(1, '#b4975e');
    ctx.save(); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  function sombraOro(ctx, on) {
    if (on) { ctx.shadowColor = 'rgba(70,35,25,.34)'; ctx.shadowBlur = 0.45 * S; ctx.shadowOffsetX = 0.12 * S; ctx.shadowOffsetY = 0.22 * S; }
    else { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; }
  }

  // ------------------------------------------------------------------ esquinas (un estilo por diseño)
  function espiralDesde(ctx, x, y, r, sentido) {   // continúa la curva actual con una voluta que termina hacia adentro
    const cx = x, cy = y - sentido * r; const a0 = Math.atan2(y - cy, x - cx);
    const n = 40; for (let i = 1; i <= n; i++) { const t = i / n, a = a0 - sentido * t * Math.PI * 2.1, rr = r * (1 - t * 0.78); ctx.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); }
  }
  function flor(ctx, x, y, r) {
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; punto(ctx, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.42); }
    ctx.save(); ctx.fillStyle = '#fff7e2'; punto(ctx, x, y, r * 0.3); ctx.restore();
  }
  const MEDIA = {   // dibuja la mitad de la esquina a lo largo del borde superior; se refleja sobre la diagonal
    clasico(ctx) {
      ctx.lineWidth = 0.5;
      ctx.beginPath(); ctx.moveTo(4.2, 3.4); ctx.bezierCurveTo(10, 1.2, 14, 9.5, 21.5, 6.2); espiralDesde(ctx, 21.5, 6.2, 2.3, -1); ctx.stroke();
      ctx.lineWidth = 0.38;
      ctx.beginPath(); ctx.moveTo(9.5, 3.1); ctx.bezierCurveTo(16, 0.2, 24, 0.9, 30, 2.8); espiralDesde(ctx, 30, 2.8, 1.6, 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(31, 1.6); ctx.lineTo(46, 1.6); ctx.stroke();
      hoja(ctx, 12.2, 5.3, 4.2, 1.25, 0.45); hoja(ctx, 15.8, 4.3, 3.6, 1.1, -0.55); hoja(ctx, 25.5, 2.1, 3, 0.9, -0.25);
      punto(ctx, 48, 1.6, 0.55); punto(ctx, 50.6, 1.6, 0.35);
    },
    barroco(ctx) {
      MEDIA.clasico(ctx);
      ctx.lineWidth = 0.55;
      ctx.beginPath(); ctx.moveTo(7, 7); ctx.bezierCurveTo(13, 13.5, 23, 9, 27, 13.5); espiralDesde(ctx, 27, 13.5, 2.2, 1); ctx.stroke();
      hoja(ctx, 15, 11, 5.4, 1.7, 0.15); hoja(ctx, 19, 10.4, 4.4, 1.4, -0.45); hoja(ctx, 34, 4.3, 4, 1.1, 0.25);
      ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(33, 3.6); ctx.bezierCurveTo(38, 5.8, 44, 4.6, 50, 3.4); ctx.stroke();
    },
    floral(ctx) {
      ctx.lineWidth = 0.42;
      const p = [[4, 4], [12, 9], [20, 0.5], [36, 3.2]];
      ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); ctx.bezierCurveTo(p[1][0], p[1][1], p[2][0], p[2][1], p[3][0], p[3][1]); ctx.stroke();
      const bz = (t, i) => (1 - t) ** 3 * p[0][i] + 3 * (1 - t) ** 2 * t * p[1][i] + 3 * (1 - t) * t * t * p[2][i] + t ** 3 * p[3][i];
      for (let k = 1; k < 9; k++) { const t = k / 9, x = bz(t, 0), y = bz(t, 1); hoja(ctx, x, y, 3.2 - k * 0.15, 1.05, k % 2 ? -0.9 : 0.75); }
      flor(ctx, 10.5, 6.6, 1.9); flor(ctx, 26, 2.6, 1.4); flor(ctx, 40.5, 3.4, 1);
      ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(43, 2.2); ctx.lineTo(52, 2.2); ctx.stroke(); punto(ctx, 53.5, 2.2, 0.4);
    },
    deco(ctx) {
      ctx.lineWidth = 0.35;
      for (const d of [3, 5]) { ctx.beginPath(); ctx.moveTo(d, 22 - d); ctx.lineTo(d, d); ctx.lineTo(22 - d, d); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(22, 2.2); ctx.lineTo(50, 2.2); ctx.moveTo(22, 3.6); ctx.lineTo(42, 3.6); ctx.moveTo(22, 5); ctx.lineTo(34, 5); ctx.stroke();
      rombo(ctx, 52.3, 2.2, 1.2); rombo(ctx, 44.2, 3.6, 0.8);
    },
    laurel(ctx) {
      ctx.lineWidth = 0.4;
      ctx.beginPath(); ctx.moveTo(5.5, 3.6); ctx.quadraticCurveTo(24, 1.4, 44, 3.2); ctx.stroke();
      for (let k = 0; k < 8; k++) { const x = 9 + k * 4.4, y = 3.2 - Math.sin(k / 8 * Math.PI) * 0.35, l = 3.7 - k * 0.22;
        hoja(ctx, x, y, l, 1.05, -0.62); hoja(ctx, x, y, l, 1.05, 0.55); }
      punto(ctx, 46, 3.2, 0.55); punto(ctx, 48.4, 3.2, 0.38);
    },
    perlas(ctx) {
      ctx.lineWidth = 0.25; ctx.beginPath(); ctx.moveTo(6.5, 2.6); ctx.lineTo(44, 2.6); ctx.stroke();
      let x = 7.6; for (let k = 0; k < 15; k++) { const r = 1.05 - k * 0.032; perla(ctx, x, 2.6, r); x += r * 2 + 0.55; }
      hoja(ctx, 10, 5.6, 4, 1.15, 0.3); hoja(ctx, 13.8, 6.6, 3.2, 0.95, 0.05);
    },
  };
  const CENTRO = {   // el vértice de la esquina (se dibuja una sola vez)
    clasico(ctx) { ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, Math.PI / 2); ctx.stroke(); punto(ctx, 3.6, 3.6, 1.05); rombo(ctx, 8.4, 8.4, 1.5); },
    barroco(ctx) { CENTRO.clasico(ctx); ctx.save(); ctx.translate(11.5, 11.5); ctx.rotate(Math.PI / 4); hoja(ctx, 0, 0, 6, 1.9, 0); hoja(ctx, 0, 0, 4.6, 1.5, -0.6); hoja(ctx, 0, 0, 4.6, 1.5, 0.6); ctx.restore(); },
    floral(ctx) { flor(ctx, 4.2, 4.2, 2.6); },
    deco(ctx) {
      ctx.lineWidth = 0.3; for (let k = 1; k < 9; k++) { const a = k / 9 * Math.PI / 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 7.5, Math.sin(a) * 7.5); ctx.lineTo(Math.cos(a) * 13.5, Math.sin(a) * 13.5); ctx.stroke(); }
      ctx.lineWidth = 0.45; ctx.beginPath(); ctx.arc(0, 0, 14.5, 0, Math.PI / 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI / 2); ctx.stroke();
      rombo(ctx, 16.3, 16.3, 1.6);
    },
    laurel(ctx) { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; hoja(ctx, 4.4, 4.4, 2.6, 0.9, a); } ctx.save(); ctx.fillStyle = '#fff3d6'; punto(ctx, 4.4, 4.4, 0.7); ctx.restore(); },
    perlas(ctx) { perla(ctx, 4.4, 4.4, 2.3); perla(ctx, 8.6, 8.6, 1.2); ctx.lineWidth = 0.3; ctx.beginPath(); ctx.arc(4.4, 4.4, 3.1, 0, Math.PI * 2); ctx.stroke(); },
  };
  function esquinas(ctx, estilo, m) {
    const pos = [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]];
    for (const [x, y, sx, sy] of pos) {
      ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy);
      const g = oro(ctx, 0, 0, 40, 40); ctx.strokeStyle = g; ctx.fillStyle = g; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; sombraOro(ctx, true);
      CENTRO[estilo](ctx);
      ctx.translate(1.2, 1.2); MEDIA[estilo](ctx); ctx.save(); ctx.transform(0, 1, 1, 0, 0, 0); MEDIA[estilo](ctx); ctx.restore();
      ctx.restore();
    }
  }

  // ------------------------------------------------------------------ sello dorado con cintas
  function sello(ctx, cx, cy, r, T) {
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(s * 0.32);
      ctx.beginPath(); ctx.moveTo(-3.6, 0); ctx.lineTo(3.6, 0); ctx.lineTo(3.6, r + 7.5); ctx.lineTo(0, r + 5.2); ctx.lineTo(-3.6, r + 7.5); ctx.closePath();
      ctx.fillStyle = T.cinta; ctx.fill(); ctx.lineWidth = 0.35; ctx.strokeStyle = oro(ctx, -4, 0, 4, r + 8); ctx.stroke();
      ctx.restore();
    }
    ctx.save(); sombraOro(ctx, true);
    ctx.beginPath(); const n = 64;
    for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, rr = i % 2 ? r * 0.94 : r; const x = cx + rr * Math.cos(a), y = cy + rr * Math.sin(a); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.fillStyle = oro(ctx, cx - r, cy - r, cx + r, cy + r); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.lineWidth = 0.3; ctx.strokeStyle = 'rgba(94,52,38,.75)';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2); ctx.stroke();
    const g2 = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.25, r * 0.05, cx, cy, r * 0.6);
    g2.addColorStop(0, '#fbeab0'); g2.addColorStop(0.6, '#d8ae55'); g2.addColorStop(1, '#a87b2c');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2); ctx.fill();
    const anillo = 'TANIA SANABRIA  ✦  MAKEUP STUDIO PROFESSIONAL  ✦  ';
    fuente(ctx, 'TSC Cinzel', r * 0.135, 700); ctx.fillStyle = '#4e340b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const chars = [...anillo]; const tot = chars.reduce((a, ch) => a + ctx.measureText(ch).width, 0); const rr = r * 0.73; const k = (Math.PI * 2 * rr) / tot;
    let a = -Math.PI / 2 - (ctx.measureText(chars[0]).width * k / rr) / 2;
    for (const ch of chars) { const w = ctx.measureText(ch).width * k; const am = a + (w / 2) / rr;
      ctx.save(); ctx.translate(cx + rr * Math.cos(am), cy + rr * Math.sin(am)); ctx.rotate(am + Math.PI / 2); ctx.fillText(ch, 0, 0); ctx.restore(); a += w / rr; }
    ctx.fillStyle = '#4a3108';
    fuente(ctx, 'TSC Cinzel', r * 0.165, 700); texto(ctx, '✦', cx, cy - r * 0.3, 0);
    const t1 = T.sello[0], t2 = T.sello[1];
    ajustar(ctx, t1, 'TSC Cinzel', r * 0.2, r * 0.1, r * 0.95, 700); texto(ctx, t1, cx, cy - r * 0.05, 0);
    ajustar(ctx, t2, 'TSC Cinzel', r * 0.2, r * 0.1, r * 0.95, 700); texto(ctx, t2, cx, cy + r * 0.2, 0);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }

  // ------------------------------------------------------------------ diseño Artístico / Efectos FX (distinto del clásico marfil)
  // Composición editorial de galería de arte: papel marfil, marco negro tinta con filetes oro rosado, esquinas en L,
  // pinceladas y salpicaduras de color contenidas en cada esquina y un sello con aro de pinceladas de color.
  // La foto de Tania (izquierda) se dibuja exactamente igual que en el diseño clásico; la foto artística va a la derecha en color.
  const ARTE = { tinta: '#221a2b', colores: ['#c2185b', '#e0a100', '#00838f', '#6a1b9a', '#e0561b'] };
  /** Pincelada curva de (x0,y0) a (x1,y1) siguiendo la esquina, gruesa en el medio y fina en las puntas. */
  function pinceladaCurva(ctx, x0, y0, x1, y1, cx, cy, color, an) {
    const N = 36, izq = [], der = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = 1 - t;
      const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
      const dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy); const L = Math.hypot(dx, dy) || 1;
      const w = (an / 2) * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.7 * (1 - 0.35 * t);
      izq.push([x - dy / L * w, y + dx / L * w]); der.push([x + dy / L * w, y - dx / L * w]);
    }
    ctx.save(); ctx.fillStyle = color; ctx.beginPath(); izq.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    der.reverse().forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function salpicadura(ctx, x, y, r, color, semilla) {
    let s = semilla || 7; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    ctx.save(); ctx.fillStyle = color;
    ctx.beginPath(); const n = 30;
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rr = r * (0.78 + 0.16 * Math.sin(a * 3 + semilla) + 0.08 * rnd()); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.closePath(); ctx.fill();
    for (let k = 0; k < 7; k++) { const a = rnd() * Math.PI * 2, d = r * (1.35 + rnd() * 1.2); punto(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.07 + rnd() * 0.13)); }
    ctx.restore();
  }
  /** Pincelada curva: sale gruesa y termina en punta. */
  function pincelada(ctx, x, y, largo, an, ang, curva, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, -an / 2);
    ctx.bezierCurveTo(largo * 0.35, -an / 2 + curva, largo * 0.7, curva * 1.2 - an / 6, largo, curva * 1.4);
    ctx.bezierCurveTo(largo * 0.7, curva * 1.2 + an / 6, largo * 0.35, an / 2 + curva, 0, an / 2);
    ctx.quadraticCurveTo(-an * 0.35, 0, 0, -an / 2); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function marcoArtistico(ctx, IN) {
    const tinta = ARTE.tinta, C = ARTE.colores;
    ctx.save();
    ctx.strokeStyle = oro(ctx, 0, 0, W, H); ctx.lineWidth = 0.8; ctx.strokeRect(5.4, 5.4, W - 10.8, H - 10.8);
    ctx.strokeStyle = tinta; ctx.lineWidth = 0.7; ctx.strokeRect(7.6, 7.6, W - 15.2, H - 15.2);
    ctx.strokeStyle = oro(ctx, 0, 0, W, H); ctx.lineWidth = 0.28; ctx.strokeRect(IN, IN, W - 2 * IN, H - 2 * IN);
    ctx.restore();
    const pos = [[IN, IN, 1, 1], [W - IN, IN, -1, 1], [IN, H - IN, 1, -1], [W - IN, H - IN, -1, -1]];
    pos.forEach(([x, y, sx, sy], k) => {
      ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy);
      ctx.beginPath(); ctx.rect(-IN + 8.6, -IN + 8.6, 44, 44); ctx.clip();   // todo dentro del marco negro
      ctx.globalAlpha = 0.9;
      // tres pinceladas curvas que acompañan la esquina, de la más larga (afuera) a la más corta
      pinceladaCurva(ctx, 3.2, 30, 30, 3.2, 3.6, 3.6, C[k % 5], 3.2);
      pinceladaCurva(ctx, 8.2, 25, 25, 8.2, 9.4, 9.4, C[(k + 2) % 5], 2.5);
      pinceladaCurva(ctx, 3.6, 17.5, 17.5, 3.6, 4.6, 4.6, C[(k + 3) % 5], 1.6);
      salpicadura(ctx, 13.5, 13.5, 2.3, C[(k + 1) % 5], 11 + k * 5);
      ctx.globalAlpha = 0.72;
      for (const [dx, dy, rr] of [[33.5, 3.4, 0.75], [3.4, 34, 0.65], [37, 6.2, 0.45]]) { ctx.fillStyle = C[(k + 4) % 5]; punto(ctx, dx, dy, rr); }
      ctx.restore();
      // esquina en L negra, por encima de las pinceladas
      ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy); ctx.strokeStyle = tinta; ctx.lineWidth = 1.15;
      ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(0, 0); ctx.lineTo(0, 17); ctx.stroke();
      ctx.restore();
    });
    ctx.save(); ctx.fillStyle = oro(ctx, 0, 0, W, H);
    for (const [x, y] of [[W / 2, 7.6], [W / 2, H - 7.6], [7.6, H / 2], [W - 7.6, H / 2]]) rombo(ctx, x, y, 1.7);
    ctx.restore();
  }
  /** Sello artístico: mismo sello dorado con un aro de pinceladas de color alrededor. */
  function selloArtistico(ctx, cx, cy, r, T) {
    const C = ARTE.colores;
    ctx.save(); ctx.lineCap = 'round';
    for (let k = 0; k < 5; k++) {
      const a0 = -Math.PI / 2 + k * (Math.PI * 2 / 5) + 0.12, a1 = a0 + Math.PI * 2 / 5 - 0.24;
      ctx.strokeStyle = C[k]; ctx.globalAlpha = 0.82; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(cx, cy, r + 2.4, a0, a1); ctx.stroke();
    }
    ctx.restore();
    sello(ctx, cx, cy, r, T);
  }

  // ------------------------------------------------------------------ el certificado
  function fechaTexto(iso) {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return String(iso || '');
    return (+m[3]) + ' de ' + MESES[+m[2] - 1] + ' de ' + m[1];
  }
  function guilloche(ctx, cx, cy, R, color) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 0.1;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath(); const a = R * (0.62 + k * 0.17), b = R * 0.16, n = 18 + k * 6;
      for (let i = 0; i <= 1440; i++) { const t = i / 1440 * Math.PI * 2; const r = a + b * Math.cos(n * t); const x = cx + r * Math.cos(t), y = cy + r * Math.sin(t) * 0.82; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
  }
  /** Dibuja el certificado. d: { nombre, curso, duracion, fecha (AAAA-MM-DD), codigo, tema, lugar }; escala = píxeles por milímetro. */
  function dibujar(ctx, d, R, escala) {
    S = escala; const T = TEMAS[d.tema] || TEMAS[temaDe(d)];
    ctx.save(); ctx.setTransform(escala, 0, 0, escala, 0, 0); ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fbf6ec'; ctx.fillRect(0, 0, W, H);
    let g = ctx.createRadialGradient(190, 100, 10, 170, 105, 190); g.addColorStop(0, 'rgba(255,253,248,1)'); g.addColorStop(0.7, 'rgba(247,239,223,1)'); g.addColorStop(1, 'rgba(233,219,190,1)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const IN = 13.6;
    // --- fondos: la foto de Tania (izquierda) y la modelo (derecha), las dos igual de tenues y difuminadas hacia el papel
    const artistico = (d.tema && TEMAS[d.tema] ? d.tema : temaDe(d)) === 'artistico';
    const fondo = (im, lado, fx, fy, color) => {
      if (!im) return;
      const fw = 94, x0 = lado === 'izq' ? IN : W - IN - fw;
      const off = document.createElement('canvas'); const k = Math.max(1, escala);
      off.width = Math.ceil(W * k); off.height = Math.ceil(H * k);
      const o = off.getContext('2d'); o.setTransform(k, 0, 0, k, 0, 0);
      try { o.filter = color ? 'saturate(1.12) contrast(1.04)' : 'grayscale(1) sepia(.55) contrast(1.05)'; } catch (e) {}
      cubrir(o, im, x0, IN, fw, H - 2 * IN, fx, fy);
      try { o.filter = 'none'; } catch (e) {}
      o.globalCompositeOperation = 'destination-in';
      // hacia el centro: se funde con el papel
      let m = lado === 'izq' ? o.createLinearGradient(x0 + fw, 0, x0 + fw - 58, 0) : o.createLinearGradient(x0, 0, x0 + 58, 0);
      m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.45, 'rgba(0,0,0,.45)'); m.addColorStop(1, 'rgba(0,0,0,1)');
      o.fillStyle = m; o.fillRect(x0, IN, fw, H - 2 * IN);
      // bordes exteriores y arriba/abajo: suave
      m = lado === 'izq' ? o.createLinearGradient(x0, 0, x0 + 9, 0) : o.createLinearGradient(x0 + fw, 0, x0 + fw - 9, 0);
      m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)');
      o.fillStyle = m; o.fillRect(x0, IN, fw, H - 2 * IN);
      m = o.createLinearGradient(0, IN, 0, IN + 12); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)');
      o.fillStyle = m; o.fillRect(x0, IN, fw, H - 2 * IN);
      m = o.createLinearGradient(0, H - IN, 0, H - IN - 34); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.55, 'rgba(0,0,0,.55)'); m.addColorStop(1, 'rgba(0,0,0,1)');
      o.fillStyle = m; o.fillRect(x0, IN, fw, H - 2 * IN);
      o.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.beginPath(); ctx.rect(IN, IN, W - 2 * IN, H - 2 * IN); ctx.clip();
      ctx.globalAlpha = 0.24; ctx.drawImage(off, 0, 0, W, H); ctx.restore();
      off.width = off.height = 1;
    };
    fondo(R.tania, 'izq', FOTO_TANIA.fx, FOTO_TANIA.fy);
    fondo(R.modelo, 'der', FOTO_MODELO.fx, FOTO_MODELO.fy, artistico);
    guilloche(ctx, W / 2, 110, 78, 'rgba(150,95,75,.06)');
    if (artistico) { marcoArtistico(ctx, IN); }
    else {
    // --- marco exterior (una sola hoja de papel marfil adentro)
    ctx.save(); sombraOro(ctx, true);
    ctx.strokeStyle = oro(ctx, 0, 0, W, H); ctx.lineWidth = 2.6; ctx.strokeRect(6.3, 6.3, W - 12.6, H - 12.6);
    ctx.lineWidth = 0.35; ctx.strokeRect(9.4, 9.4, W - 18.8, H - 18.8);
    ctx.lineWidth = 0.5; ctx.strokeRect(IN, IN, W - 2 * IN, H - 2 * IN);
    ctx.restore();
    ctx.save(); ctx.fillStyle = oro(ctx, 0, 0, W, H); sombraOro(ctx, true);
    for (const [x, y] of [[W / 2, 9.4], [W / 2, H - 9.4], [9.4, H / 2], [W - 9.4, H / 2]]) rombo(ctx, x, y, 1.9);
    ctx.restore();
    esquinas(ctx, T.esquina, IN);
    }

    // --- cuerpo
    const cx = W / 2, maxW = 164;   // todo el conjunto centrado en la hoja
    if (R.logo) { const lh = 28.6, lw = lh * R.logo.width / R.logo.height; ctx.drawImage(R.logo, cx - lw / 2, 15.6, lw, lh); }
    ctx.save(); sombraOro(ctx, true); ctx.fillStyle = oro(ctx, cx - 60, 47, cx + 60, 60);
    const tt = ajustar(ctx, 'CERTIFICADO', 'TSC Cinzel', 14.5, 10, maxW, 600, 'normal', 0.16); texto(ctx, 'CERTIFICADO', cx, 58, tt * 0.16);
    ctx.restore();
    ctx.save(); ctx.fillStyle = '#6d5225'; const ts = ajustar(ctx, T.sub, 'TSC Cinzel', 3.9, 2.6, maxW, 600, 'normal', 0.3); texto(ctx, T.sub, cx, 65.2, ts * 0.3); ctx.restore();
    ctx.save(); ctx.fillStyle = oro(ctx, cx - 40, 68, cx + 40, 72); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.32;
    ctx.beginPath(); ctx.moveTo(cx - 44, 69.6); ctx.lineTo(cx - 5, 69.6); ctx.moveTo(cx + 5, 69.6); ctx.lineTo(cx + 44, 69.6); ctx.stroke();
    rombo(ctx, cx, 69.6, 1.7); punto(ctx, cx - 3.2, 69.6, 0.45); punto(ctx, cx + 3.2, 69.6, 0.45); punto(ctx, cx - 46, 69.6, 0.4); punto(ctx, cx + 46, 69.6, 0.4); ctx.restore();
    ctx.fillStyle = '#5b4a32'; fuente(ctx, 'TSC Cormorant', 5.3, 500, 'italic'); texto(ctx, 'Se otorga el presente certificado a', cx, 79.5, 0);
    const nombre = String(d.nombre || '').trim() || 'Nombre de la alumna';
    ctx.save(); ajustar(ctx, nombre, 'TSC Vibes', 19, 8.5, 164); ctx.fillStyle = oro(ctx, cx - 70, 84, cx + 70, 100, 'oscuro');
    ctx.shadowColor = 'rgba(120,65,48,.25)'; ctx.shadowBlur = 0.4 * S; ctx.shadowOffsetY = 0.2 * S;
    texto(ctx, nombre, cx, 98.2, 0); ctx.restore();
    ctx.save(); g = ctx.createLinearGradient(cx - 72, 0, cx + 72, 0); g.addColorStop(0, 'rgba(170,110,88,0)'); g.addColorStop(0.2, 'rgba(170,110,88,1)'); g.addColorStop(0.8, 'rgba(170,110,88,1)'); g.addColorStop(1, 'rgba(170,110,88,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - 72, 102.4, 144, 0.35); ctx.fillStyle = oro(ctx, cx - 3, 100, cx + 3, 105); rombo(ctx, cx, 102.55, 1.3); ctx.restore();
    // frase + curso + duración (se acomodan para no pasarse nunca)
    const curso = String(d.curso || '').trim();
    const dur = String(d.duracion || '').trim();
    const detalle = (dur ? 'con una ' + T.dur + ' de ' + dur + ', ' : '') + 'dictado en Tania Sanabria Makeup Studio Professional.';
    let fF = 5, fC = 6.6, fD = 4.5, lf, lc, ld;
    for (let i = 0; i < 30; i++) {
      fuente(ctx, 'TSC Cormorant', fF, 500); lf = partir(ctx, T.frase, maxW);
      fuente(ctx, 'TSC Cinzel', fC, 700); lc = partir(ctx, curso ? '«' + curso + '»' : '', maxW - 4);
      fuente(ctx, 'TSC Cormorant', fD, 500, 'italic'); ld = partir(ctx, detalle, maxW);
      const alto = lf.length * fF * 1.22 + 2.4 + lc.length * fC * 1.28 + 2.2 + ld.length * fD * 1.3;
      const ok = alto <= 46 && lc.length <= 2 && lf.length <= 2 && ld.length <= 2;
      if (ok) break; fC = Math.max(4, fC - 0.3); if (i > 6) fF = Math.max(4, fF - 0.15); if (i > 6) fD = Math.max(3.6, fD - 0.12);
    }
    let y = 112.2;
    ctx.fillStyle = '#4a3b27'; fuente(ctx, 'TSC Cormorant', fF, 500); for (const l of lf) { texto(ctx, l, cx, y, 0); y += fF * 1.22; }
    y += 2.4 + fC * 0.75;
    ctx.save(); ctx.fillStyle = oro(ctx, cx - 70, y - fC, cx + 70, y + fC * 1.3 * lc.length, 'oscuro'); fuente(ctx, 'TSC Cinzel', fC, 700);
    for (const l of lc) { texto(ctx, l, cx, y, 0); y += fC * 1.28; } ctx.restore();
    y += 2.2 - fC * 0.28 + fD * 0.6;
    ctx.fillStyle = '#5b4a32'; fuente(ctx, 'TSC Cormorant', fD, 500, 'italic'); for (const l of ld) { texto(ctx, l, cx, y, 0); y += fD * 1.3; }

    // --- pie: fecha, sello y firma
    const fy = 177, c1 = cx - 57, c3 = cx + 57;
    ctx.fillStyle = '#3e2f1a'; ajustar(ctx, fechaTexto(d.fecha), 'TSC Cormorant', 5, 3.6, 50, 600); texto(ctx, fechaTexto(d.fecha), c1, fy - 2.2, 0);
    ctx.fillStyle = oro(ctx, c1 - 26, fy, c1 + 26, fy + 1); ctx.fillRect(c1 - 25, fy, 50, 0.32);
    ctx.fillStyle = '#6d5225'; fuente(ctx, 'TSC Cinzel', 2.35, 600); texto(ctx, 'FECHA', c1, fy + 4.4, 0.5);
    fuente(ctx, 'TSC Cormorant', 3.1, 500, 'italic'); ctx.fillStyle = '#6b5a40'; texto(ctx, d.lugar || 'Fernando de la Mora, Paraguay', c1, fy + 8.6, 0);
    ctx.save(); ctx.translate(c3, fy - 2.6); ctx.rotate(-0.05); ctx.fillStyle = '#2c2112'; fuente(ctx, 'TSC Pinyon', 10.5); texto(ctx, 'Tania Sanabria', 0, 0, 0); ctx.restore();
    ctx.fillStyle = oro(ctx, c3 - 28, fy, c3 + 28, fy + 1); ctx.fillRect(c3 - 27, fy, 54, 0.32);
    ctx.fillStyle = '#4a3718'; fuente(ctx, 'TSC Cinzel', 2.45, 700); texto(ctx, 'TANIA SANABRIA – INSTRUCTORA', c3, fy + 4.4, 0.32);
    fuente(ctx, 'TSC Cormorant', 3.1, 500, 'italic'); ctx.fillStyle = '#6b5a40'; texto(ctx, 'Makeup Studio Professional', c3, fy + 8.6, 0);
    (artistico ? selloArtistico : sello)(ctx, cx, fy - 4.5, 13.2, T);
    ctx.restore();
  }

  // ------------------------------------------------------------------ salida: lienzo, PDF, imagen
  const PX_MM_ALTA = 3508 / W;   // 300 ppp
  async function lienzo(d, pxmm) {
    const R = await recursos(d); const c = document.createElement('canvas');
    c.width = Math.round(W * pxmm); c.height = Math.round(H * pxmm);
    dibujar(c.getContext('2d'), d, R, c.width / W); return c;
  }
  const aBlob = (c, tipo, q) => new Promise((ok) => c.toBlob(ok, tipo, q));
  async function jpeg(d) {
    const c = await lienzo(d, PX_MM_ALTA); const b = await aBlob(c, 'image/jpeg', 0.92);
    const out = { bytes: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height, blob: b }; c.width = c.height = 1; return out;
  }
  /** PDF A4 apaisado con una página por certificado (cada página: la imagen a 300 ppp). */
  function pdfDe(paginas, titulo) {
    const enc = new TextEncoder(); const partes = []; let largo = 0; const offs = [];
    const add = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; partes.push(b); largo += b.length; };
    const obj = (i, cuerpo, flujo) => { offs[i] = largo; add(i + ' 0 obj\n' + cuerpo); if (flujo) { add('\nstream\n'); add(flujo); add('\nendstream'); } add('\nendobj\n'); };
    const PW = 841.89, PH = 595.28, n = paginas.length;
    add('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
    const kids = paginas.map((_, i) => (4 + i * 3) + ' 0 R').join(' ');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [' + kids + '] /Count ' + n + ' >>');
    const tit = String(titulo || 'Certificado').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '').replace(/[()\\]/g, '');
    obj(3, '<< /Title (' + tit + ') /Author (Tania Sanabria Makeup Studio Professional) /Creator (taniasanabria.github.io) >>');
    paginas.forEach((p, i) => {
      const id = 4 + i * 3; const cont = 'q ' + PW + ' 0 0 ' + PH + ' 0 0 cm /Im0 Do Q';
      obj(id, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /XObject << /Im0 ' + (id + 2) + ' 0 R >> >> /Contents ' + (id + 1) + ' 0 R >>');
      obj(id + 1, '<< /Length ' + cont.length + ' >>', enc.encode(cont));
      obj(id + 2, '<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.bytes.length + ' >>', p.bytes);
    });
    const total = 4 + n * 3; const xref = largo;
    let x = 'xref\n0 ' + total + '\n0000000000 65535 f \n'; for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
    add(x + 'trailer\n<< /Size ' + total + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    return new Blob(partes, { type: 'application/pdf' });
  }
  const nombreArchivo = (d, ext) => 'Certificado-' + (String(d.nombre || 'alumna').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'alumna') + '.' + ext;
  function aDataURL(b) { return new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); }); }
  function nativo() {
    const cands = [window]; try { if (window.parent && window.parent !== window) cands.push(window.parent); } catch (e) {}
    for (const w of cands) { try { const N = w.Native; if (N && !N.web && typeof N.guardarDescarga === 'function') return N; } catch (e) {} }
    return null;
  }
  /** Guarda el archivo: en la app de Android (carpeta Descargas) o como descarga del navegador. */
  async function guardar(blob, nombre) {
    const N = nativo();
    if (N) { N.guardarDescarga(nombre, blob.type, await aDataURL(blob)); return 'app'; }
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = nombre; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 60000); return 'web';
  }
  async function pdf(d) { const p = await jpeg(d); return pdfDe([p], 'Certificado - ' + (d.nombre || '')); }
  async function descargarPDF(d) { return guardar(await pdf(d), nombreArchivo(d, 'pdf')); }
  async function descargarImagen(d) { const p = await jpeg(d); return guardar(p.blob, nombreArchivo(d, 'jpg')); }
  /** Varios certificados en un solo PDF (una página cada uno). */
  async function descargarVarios(lista, nombre, avance) {
    const pags = []; for (let i = 0; i < lista.length; i++) { if (avance) avance(i, lista.length); pags.push(await jpeg(lista[i])); }
    return guardar(pdfDe(pags, 'Certificados'), nombre || 'Certificados.pdf');
  }
  const puedeCompartir = () => { try { return !nativo() && !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] })); } catch (e) { return false; } };
  async function compartir(d) { const b = await pdf(d); const f = new File([b], nombreArchivo(d, 'pdf'), { type: 'application/pdf' }); await navigator.share({ files: [f], title: 'Certificado · ' + (d.nombre || '') }); }

  // ------------------------------------------------------------------ editor con vista previa
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let estilos = false;
  function css() {
    if (estilos) return; estilos = true; const s = document.createElement('style');
    s.textContent = '.tsc-dlg{width:min(980px,calc(100% - 1rem));max-width:none;max-height:calc(100% - 1rem);padding:0;border:0;border-radius:18px;background:#fbf7ef;color:#1b1610;box-shadow:0 24px 70px rgba(0,0,0,.35);overflow:auto}'
      + '.tsc-dlg::backdrop{background:rgba(20,15,8,.6)}.tsc-h{display:flex;align-items:center;gap:.6rem;padding:.8rem 1rem;border-bottom:1px solid #eadfcb;position:sticky;top:0;background:#fbf7ef;z-index:1}'
      + '.tsc-h h2{margin:0;font-size:1.1rem;flex:1;font-family:Georgia,serif}.tsc-x{border:0;background:#efe5d3;border-radius:50%;width:40px;height:40px;font-size:1.1rem;cursor:pointer;color:#1b1610}'
      + '.tsc-b{padding:1rem;display:grid;gap:1rem}.tsc-prev{position:relative;border-radius:6px;overflow:hidden;box-shadow:0 6px 24px rgba(60,40,10,.22);background:#f3ead9;aspect-ratio:297/210}'
      + '.tsc-prev canvas{width:100%;height:100%;display:block}.tsc-cargando{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#7a5b16;font-family:Georgia,serif}'
      + '.tsc-f{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.7rem}.tsc-f label{display:grid;gap:.25rem;font-size:.9rem;font-weight:600;color:#5e554b}.tsc-f .ancho{grid-column:1/-1}'
      + '.tsc-f input,.tsc-f select{width:100%;box-sizing:border-box;font:inherit;font-size:1rem;padding:.65rem .75rem;border:1px solid #d6c9b2;border-radius:10px;background:#fff;color:#1b1610;min-height:46px}'
      + '.tsc-acc{display:flex;flex-wrap:wrap;gap:.6rem}.tsc-btn{border:1px solid #cdbb98;background:#fff;color:#1b1610;border-radius:999px;padding:.75rem 1.2rem;font:inherit;font-weight:700;cursor:pointer;min-height:46px}'
      + '.tsc-btn.oro{background:linear-gradient(135deg,#8a6524,#d9b45a 45%,#a77a2c);color:#fff;border-color:#8a6524;text-shadow:0 1px 1px rgba(0,0,0,.25)}.tsc-btn[disabled]{opacity:.55;cursor:wait}'
      + '.tsc-fotos{margin-top:1rem;padding:.75rem;border:1px solid #eadfcb;border-radius:12px;background:#fff;display:grid;gap:.55rem}.tsc-fotos-cab{display:flex;flex-wrap:wrap;gap:.3rem .6rem;align-items:baseline;justify-content:space-between;font-size:.9rem;color:#5e554b}'
      + '.tsc-fotos-estado{font-size:.8rem;color:#7a7064}.tsc-miniaturas{display:flex;gap:.45rem;overflow-x:auto;padding:.2rem .1rem .45rem;-webkit-overflow-scrolling:touch;min-height:92px}'
      + '.tsc-min{flex:0 0 auto;width:64px;height:86px;padding:0;border:2px solid transparent;border-radius:8px;overflow:hidden;background:#f3ead9;cursor:pointer}'
      + '.tsc-min img{width:100%;height:100%;object-fit:cover;display:block}.tsc-min[aria-selected=true]{border-color:#a0715b;box-shadow:0 0 0 2px rgba(160,113,91,.35)}'
      + '.tsc-btn.tsc-chico{padding:.45rem .85rem;min-height:40px;font-size:.88rem}.tsc-subir{display:inline-flex;align-items:center;cursor:pointer}'
      + '.tsc-msg{font-size:.9rem;color:#5e554b;min-height:1.2em}.tsc-msg.ok{color:#2f6b32}.tsc-msg.error{color:#a3352b}.tsc-nota{font-size:.82rem;color:#7a7064;margin:0}'
      + '@media (min-width:860px){.tsc-b{grid-template-columns:1.35fr 1fr;align-items:start}}@media (max-width:520px){.tsc-f{grid-template-columns:1fr}}';
    document.head.appendChild(s);
  }
  /**
   * Abre el editor. o: { datos: {nombre, curso, duracion, fecha, codigo, tema}, guardar: async (datos) => void, titulo }.
   * Todo es editable; al descargar se guardan los cambios (si hay función guardar) para que la verificación muestre lo mismo.
   */
  function abrirEditor(o) {
    css(); const d0 = Object.assign({ nombre: '', curso: '', duracion: '', fecha: '', codigo: '', tema: '' }, o.datos || {});
    if (!d0.tema) d0.tema = temaDe(d0);
    const dlg = document.createElement('dialog'); dlg.className = 'tsc-dlg';
    dlg.innerHTML = '<div class="tsc-h"><h2>🎓 ' + esc(o.titulo || 'Certificado') + '</h2><button type="button" class="tsc-x" data-x aria-label="Cerrar">✕</button></div>'
      + '<div class="tsc-b"><div><div class="tsc-prev"><canvas width="1485" height="1050"></canvas><div class="tsc-cargando">Preparando el certificado…</div></div></div>'
      + '<div><form class="tsc-f" novalidate>'
      + '<label class="ancho">Nombre de la alumna<input name="nombre" autocomplete="off" maxlength="80" required></label>'
      + '<label class="ancho">Curso<input name="curso" autocomplete="off" maxlength="140"></label>'
      + '<label>Duración<input name="duracion" autocomplete="off" maxlength="40" placeholder="Ej.: 3 horas · 7 meses"></label>'
      + '<label>Fecha<input name="fecha" type="date"></label>'
      + '<label class="ancho">Diseño<select name="tema">' + Object.keys(TEMAS).map((k) => '<option value="' + k + '">' + esc(TEMAS[k].etiqueta) + '</option>').join('') + '</select></label>'
      + '</form>'
      + '<div class="tsc-fotos"><div class="tsc-fotos-cab"><strong>Foto de fondo de la modelo (derecha)</strong><span class="tsc-fotos-estado" role="status"></span></div>'
      + '<div class="tsc-miniaturas" role="listbox" aria-label="Fotos del álbum de la categoría"></div>'
      + '<div class="tsc-acc tsc-fotos-acc"><button type="button" class="tsc-btn tsc-chico" data-foto-auto>✨ Automática</button>'
      + '<button type="button" class="tsc-btn tsc-chico" data-foto-orig>Foto clásica</button>'
      + '<label class="tsc-btn tsc-chico tsc-subir">⬆ Subir otra foto<input type="file" accept="image/*" hidden data-foto-subir></label></div>'
      + '<p class="tsc-nota">Se elige sola una foto del álbum de la categoría. Tocá otra foto del mismo álbum o subí una propia si no te convence. La foto de Tania (izquierda) siempre es la misma.</p></div><div class="tsc-acc" style="margin-top:.9rem"><button type="button" class="tsc-btn oro" data-pdf>⬇ Descargar PDF</button><button type="button" class="tsc-btn" data-img>🖼 Descargar imagen</button>'
      + (puedeCompartir() ? '<button type="button" class="tsc-btn" data-comp>Compartir</button>' : '') + '</div>'
      + '<p class="tsc-msg" role="status"></p>'
      + (d0.codigo ? '<p class="tsc-nota">Código ' + esc(d0.codigo) + '. Lo que cambies acá queda guardado y la página de verificación muestra los mismos datos.</p>' : '') + '</div></div>';
    document.body.appendChild(dlg);
    const f = dlg.querySelector('form'), cv = dlg.querySelector('canvas'), msg = dlg.querySelector('.tsc-msg'), carg = dlg.querySelector('.tsc-cargando');
    for (const k of ['nombre', 'curso', 'duracion', 'fecha', 'tema']) f.elements[k].value = d0[k] || '';
    const foto = { fotoModelo: d0.fotoModelo || '', fotoPropia: d0.fotoPropia || '' };
    const leer = () => ({ ...d0, nombre: f.elements.nombre.value.trim(), curso: f.elements.curso.value.trim(), duracion: f.elements.duracion.value.trim(), fecha: f.elements.fecha.value, tema: f.elements.tema.value, fotoModelo: foto.fotoModelo, fotoPropia: foto.fotoPropia });
    // Lo que se guarda en la base no incluye la foto (solo nombre, curso, duración, fecha y diseño).
    const claveGuardado = () => { const d = leer(); delete d.fotoModelo; delete d.fotoPropia; return JSON.stringify(d); };
    let ultimoGuardado = o.yaGuardado === false ? '' : claveGuardado(); let R = null; let t = 0; let pintado = 0;
    const zonaFotos = dlg.querySelector('.tsc-fotos'), minis = dlg.querySelector('.tsc-miniaturas'), estadoFotos = dlg.querySelector('.tsc-fotos-estado');
    let temaMinis = null;
    async function pintarMiniaturas(d, r) {
      const tema = temaDeDatos(d); const lista = await albumDe(tema);
      if (temaMinis !== tema) {
        temaMinis = tema;
        minis.innerHTML = lista.length ? lista.map((x, i) => '<button type="button" class="tsc-min" role="option" data-foto-id="' + esc(x.id) + '" aria-selected="false" title="Foto ' + (i + 1) + '"><img decoding="async" alt="Foto ' + (i + 1) + ' del álbum" src="' + esc(x.mini) + '"></button>').join('')
          : '<p class="tsc-nota">No se pudo cargar el álbum ahora; se usa la foto clásica. Podés subir otra foto.</p>';
      }
      const usada = r && r.foto ? r.foto.id : 'original';
      for (const b of minis.querySelectorAll('.tsc-min')) b.setAttribute('aria-selected', String(b.dataset.fotoId === usada));
      const sel = minis.querySelector('[aria-selected=true]'); if (sel && temaMinis === tema) try { sel.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
      const alb = (GALERIA[tema] || GALERIA.general).titulo;
      estadoFotos.textContent = usada === 'propia' ? 'Foto subida por vos' : usada === 'original' ? 'Foto clásica' : (r && r.foto && r.foto.modo === 'elegida' ? 'Elegida del álbum ' : 'Automática del álbum ') + alb;
    }
    const pintar = async () => {
      const n = ++pintado; const d = leer(); const r = await recursos(d);
      if (n !== pintado || !dlg.isConnected) return;
      R = r; if (carg && carg.isConnected) carg.remove(); dibujar(cv.getContext('2d'), d, R, cv.width / W);
      pintarMiniaturas(d, r);
    };
    pintar();
    let temaPrevio = f.elements.tema.value;
    f.addEventListener('input', () => { clearTimeout(t); t = setTimeout(pintar, 120); });
    f.addEventListener('change', (e) => {
      if (e.target === f.elements.tema && f.elements.tema.value !== temaPrevio) { temaPrevio = f.elements.tema.value; foto.fotoModelo = ''; foto.fotoPropia = ''; }   // otra categoría: su foto automática
      pintar();
    });
    zonaFotos.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.fotoId) { foto.fotoModelo = b.dataset.fotoId; foto.fotoPropia = ''; }
      else if (b.hasAttribute('data-foto-auto')) { foto.fotoModelo = ''; foto.fotoPropia = ''; }
      else if (b.hasAttribute('data-foto-orig')) { foto.fotoModelo = 'original'; foto.fotoPropia = ''; }
      else return;
      pintar();
    });
    zonaFotos.querySelector('[data-foto-subir]').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return;
      try {
        const url = URL.createObjectURL(file); const im = await cargarFoto(url); URL.revokeObjectURL(url);
        if (!im) throw new Error('No se pudo abrir esa imagen.');
        // se reduce a un tamaño razonable para el certificado (hasta 1800 px) y se guarda en memoria
        const k = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        foto.fotoPropia = c.toDataURL('image/jpeg', 0.9); foto.fotoModelo = ''; c.width = c.height = 1; pintar();
      } catch (er) { aviso('No se pudo abrir esa imagen. Probá con otra foto.', 'error'); }
    });
    f.addEventListener('submit', (e) => e.preventDefault());
    const aviso = (txt, tipo) => { msg.textContent = txt; msg.className = 'tsc-msg' + (tipo ? ' ' + tipo : ''); };
    const botones = [...dlg.querySelectorAll('.tsc-btn')];
    async function accion(fn, listo) {
      const d = leer(); if (!d.nombre) { aviso('Escribí el nombre de la alumna.', 'error'); f.elements.nombre.focus(); return; }
      botones.forEach((b) => { b.disabled = true; }); aviso('Preparando el archivo…');
      try {
        const actual = claveGuardado();
        if (o.guardar && actual !== ultimoGuardado) { await o.guardar(d); ultimoGuardado = actual; }
        const r = await fn(d); aviso(r === 'app' ? '✓ Guardado en Descargas del celular.' : listo, 'ok');
      } catch (e) { if (e && e.name === 'AbortError') aviso(''); else aviso((e && e.message) || 'No se pudo preparar el certificado.', 'error'); }
      botones.forEach((b) => { b.disabled = false; });
    }
    dlg.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) { if (e.target === dlg) dlg.close(); return; }
      if (b.hasAttribute('data-x')) dlg.close();
      else if (b.hasAttribute('data-pdf')) accion(descargarPDF, '✓ Listo: se descargó el PDF.');
      else if (b.hasAttribute('data-img')) accion(descargarImagen, '✓ Listo: se descargó la imagen.');
      else if (b.hasAttribute('data-comp')) accion(compartir, '✓ Listo.');
    });
    dlg.addEventListener('close', () => { if (o.alCerrar) try { o.alCerrar(); } catch (e) {} setTimeout(() => dlg.remove(), 50); });
    dlg.showModal();
    return dlg;
  }
  /** Vista de solo lectura (aula): vista previa + botones de descarga dentro de un contenedor. */
  function montarVista(el, datos) {
    css(); const d = Object.assign({}, datos); if (!d.tema) d.tema = temaDe(d);
    el.innerHTML = '<div class="tsc-prev"><canvas width="1485" height="1050"></canvas><div class="tsc-cargando">Preparando tu certificado…</div></div>'
      + '<div class="tsc-acc" style="margin-top:1rem"><button type="button" class="tsc-btn oro" data-pdf>⬇ Descargar PDF</button><button type="button" class="tsc-btn" data-img>🖼 Descargar imagen</button></div><p class="tsc-msg" role="status"></p>';
    const cv = el.querySelector('canvas'), msg = el.querySelector('.tsc-msg');
    recursos(d).then((R) => { const c = el.querySelector('.tsc-cargando'); if (c) c.remove(); dibujar(cv.getContext('2d'), d, R, cv.width / W); });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return; const fn = b.hasAttribute('data-pdf') ? descargarPDF : b.hasAttribute('data-img') ? descargarImagen : null; if (!fn) return;
      b.disabled = true; msg.textContent = 'Preparando el archivo…'; msg.className = 'tsc-msg';
      try { const r = await fn(d); msg.textContent = r === 'app' ? '✓ Guardado en Descargas.' : '✓ Listo.'; msg.className = 'tsc-msg ok'; } catch (er) { msg.textContent = 'No se pudo preparar el archivo.'; msg.className = 'tsc-msg error'; }
      b.disabled = false;
    });
  }
  /** "7 meses" / "3 horas" a partir de la duración guardada, de las horas o del texto del curso. */
  function duracionDe(x) {
    if (x && x.duracion) return String(x.duracion);
    if (x && x.horas != null && x.horas !== '' && Number(x.horas) > 0) { const h = Number(x.horas); return String(h).replace('.', ',') + (h === 1 ? ' hora' : ' horas'); }
    const m = String((x && x.texto) || '').match(/(\d+(?:[.,]\d+)?)\s*(meses|mes|semanas|semana|horas|hora|hs|d[ií]as|d[ií]a)\b/i);
    if (m) return m[1] + ' ' + m[2].toLowerCase().replace(/^hs$/, 'horas');
    return (TEMAS[temaDe(x)] || {}).durDef || '';
  }
  const limpiarCurso = (c) => String(c || '').replace(/^\s*Perfeccionamiento(\s+de\s+un\s+d[ií]a)?\s*[:\-–—]\s*/i, '').trim();

  window.CertificadoTS = { TEMAS, temaDe, dibujar, recursos, lienzo, pdf, pdfDe, jpeg, descargarPDF, descargarImagen, descargarVarios, abrirEditor, montarVista, duracionDe, limpiarCurso, fechaTexto, W, H, albumDe, fotoElegida, GALERIA };
})();
