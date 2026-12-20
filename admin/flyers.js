/* flyers.js · Creador profesional editable de Flyers para Redes y Tarjetas Imprimibles (/admin/)
 * Reutiliza el logo oro rosado (img/cert/logo.webp), la foto de Tania (img/cert/tania.webp),
 * las fuentes locales (Cinzel, Cormorant Garamond, Montserrat, Great Vibes) y las fotos reales
 * de los álbumes de galería en Supabase (o del catálogo local como respaldo).
 */
import { SUPABASE } from '../js/config.js';

const B = () => window.panelBase || null;
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const urlStorage = (nombre) => `${SUPABASE.url}/storage/v1/object/public/fotos/${nombre}`;
const BASE = new URL('../', import.meta.url).href;
const ASSET_V = '20261219a';

// ------------------------------------------------------------------ Temas visuales por categoría
const TEMAS = {
  'editorial-marfil': {
    id: 'editorial-marfil',
    nombre: 'Marfil & Oro Rosado',
    swatch: 'linear-gradient(135deg,#fbf5ec 48%,#c99681 52%)',
    oscuro: false,
    bg: ['#fdf9f3', '#f4e6d8', '#ecdbc9'],
    glow: 'rgba(205,152,126,0.22)',
    ink: '#281b15',
    sub: '#6c4f41',
    muted: '#7d6558',
    accent: '#9c6651',
    accentGrad: ['#78493a', '#c9937c', '#ebd0c0', '#b57b64', '#7a4b3b'],
    badgeBg: '#3a1d24',
    badgeInk: '#f8e6dc',
    cardBg: 'rgba(255,252,247,0.92)',
    cardBorder: 'rgba(168,116,94,0.42)',
    ctaBg: ['#9a6550', '#6d4030'],
    ctaInk: '#fffaf5',
    frameStyle: 'classic',
    logoBright: 1,
  },
  'novias-champagne': {
    id: 'novias-champagne',
    nombre: 'Novias Champagne',
    swatch: 'linear-gradient(135deg,#fefbf6 48%,#cfa958 52%)',
    oscuro: false,
    bg: ['#fffdf9', '#f6ecdc', '#eedec7'],
    glow: 'rgba(218,181,105,0.24)',
    ink: '#2a2016',
    sub: '#725a37',
    muted: '#7f6d55',
    accent: '#a98135',
    accentGrad: ['#856220', '#d6b15e', '#f5e2ad', '#bf9642', '#7e5c1e'],
    badgeBg: '#8e6b29',
    badgeInk: '#fffaf0',
    cardBg: 'rgba(255,253,249,0.94)',
    cardBorder: 'rgba(193,153,74,0.45)',
    ctaBg: ['#b58c3c', '#826020'],
    ctaInk: '#fffdf8',
    frameStyle: 'filigree',
    logoBright: 1,
  },
  'academia-noir': {
    id: 'academia-noir',
    nombre: 'Academia Negro & Oro',
    swatch: 'linear-gradient(135deg,#18130f 48%,#d8b25d 52%)',
    oscuro: true,
    bg: ['#1d1610', '#120e0a', '#0a0806'],
    glow: 'rgba(216,178,93,0.18)',
    ink: '#faf3e6',
    sub: '#e2c788',
    muted: '#c5b8a4',
    accent: '#dfb966',
    accentGrad: ['#8e6a26', '#d8b25d', '#f7e5b4', '#c59942', '#7d5a1c'],
    badgeBg: '#d8b25d',
    badgeInk: '#17110a',
    cardBg: 'rgba(34,26,18,0.88)',
    cardBorder: 'rgba(216,178,93,0.48)',
    ctaBg: ['#e0bc6a', '#a87d2c'],
    ctaInk: '#161009',
    frameStyle: 'luxe',
    logoBright: 1.28,
  },
  'artistico-fx': {
    id: 'artistico-fx',
    nombre: 'Artístico & FX',
    swatch: 'linear-gradient(135deg,#20081c 38%,#e63973 72%,#d9a452 100%)',
    oscuro: true,
    bg: ['#22091e', '#130516', '#09030c'],
    glow: 'rgba(230,57,115,0.28)',
    glow2: 'rgba(139,92,246,0.22)',
    ink: '#fff5fa',
    sub: '#f7a8c6',
    muted: '#d5bfd0',
    accent: '#f04b84',
    accentGrad: ['#b01e56', '#f04b84', '#f7c27c', '#c9387a', '#7c1a52'],
    badgeBg: '#e63973',
    badgeInk: '#ffffff',
    cardBg: 'rgba(38,11,34,0.86)',
    cardBorder: 'rgba(240,75,132,0.55)',
    ctaBg: ['#e63973', '#9d174d'],
    ctaInk: '#ffffff',
    frameStyle: 'artistico',
    logoBright: 1.35,
  },
  'eventos-neon': {
    id: 'eventos-neon',
    nombre: 'Eventos Glitter & Neón',
    swatch: 'linear-gradient(135deg,#110a22 38%,#ec4899 70%,#06b6d4 100%)',
    oscuro: true,
    bg: ['#150c2b', '#0d071d', '#070412'],
    glow: 'rgba(236,72,153,0.24)',
    glow2: 'rgba(6,182,212,0.2)',
    ink: '#fbf8ff',
    sub: '#f9a8d4',
    muted: '#cfc6e4',
    accent: '#f472b6',
    accentGrad: ['#ec4899', '#f59e0b', '#22d3ee', '#c084fc', '#ec4899'],
    badgeBg: '#ec4899',
    badgeInk: '#ffffff',
    cardBg: 'rgba(27,16,52,0.88)',
    cardBorder: 'rgba(244,114,182,0.52)',
    ctaBg: ['#ec4899', '#7c3aed'],
    ctaInk: '#ffffff',
    frameStyle: 'neon',
    logoBright: 1.32,
  },
  'bordo-dorado': {
    id: 'bordo-dorado',
    nombre: 'Bordó & Oro Rosado',
    swatch: 'linear-gradient(135deg,#3d1320 48%,#e3b9a4 52%)',
    oscuro: true,
    bg: ['#421624', '#2a0c16', '#18060c'],
    glow: 'rgba(227,185,164,0.18)',
    ink: '#fcf4ec',
    sub: '#ecc6b4',
    muted: '#d8bfc4',
    accent: '#e2b49d',
    accentGrad: ['#8f5946', '#d8a38c', '#f5d9ca', '#c58c75', '#844e3c'],
    badgeBg: '#e2b49d',
    badgeInk: '#2a0c16',
    cardBg: 'rgba(56,17,29,0.88)',
    cardBorder: 'rgba(226,180,157,0.46)',
    ctaBg: ['#dfa990', '#ad725b'],
    ctaInk: '#230911',
    frameStyle: 'luxe',
    logoBright: 1.3,
  },
};

const CONTACTO_DEF = {
  whatsapp: '+595 976 122 979',
  instagram: '@taniasanabria__',
  web: 'taniasanabria.github.io',
  webUrl: 'https://taniasanabria.github.io/',
  direccion: 'Las Residentas 460 esq. 8 de Diciembre · Fernando de la Mora',
  horario: 'Lun a Vie 09–20 hs · Sáb 09–16 hs',
};

// ------------------------------------------------------------------ Fuentes y carga de imágenes
const FUENTES = [
  ['FL Cinzel', 'fonts/cert/cinzel.woff2', { weight: '400 900' }],
  ['FL Cormorant', 'fonts/cert/cormorant-garamond-normal.woff2', { weight: '300 700' }],
  ['FL Cormorant', 'fonts/cert/cormorant-garamond-italic.woff2', { weight: '300 700', style: 'italic' }],
  ['FL Montserrat', 'fonts/montserrat-latin.woff2', { weight: '300 800' }],
  ['FL Vibes', 'fonts/cert/great-vibes-normal-400.woff2', {}],
];
let pFuentes = null;
function cargarFuentes() {
  if (!pFuentes) {
    pFuentes = Promise.all(FUENTES.map(([fam, ruta, desc]) => {
      try {
        const ff = new FontFace(fam, `url(${BASE}${ruta}?v=${ASSET_V})`, desc);
        return ff.load().then((f) => { document.fonts.add(f); }).catch(() => null);
      } catch { return null; }
    }));
  }
  return pFuentes;
}

const imgCache = new Map();
function cargarImagen(src) {
  if (!src) return Promise.resolve(null);
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise((resolve) => {
    const im = new Image();
    if (/^https?:\/\//.test(src) && !src.startsWith(location.origin)) im.crossOrigin = 'anonymous';
    im.decoding = 'async';
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
  imgCache.set(src, p);
  return p;
}

let pAssetsBase = null;
async function cargarAssetsBase() {
  if (!pAssetsBase) {
    pAssetsBase = Promise.all([
      cargarFuentes(),
      cargarImagen(`${BASE}img/cert/logo.webp?v=${ASSET_V}`),
      cargarImagen(`${BASE}img/cert/tania.webp?v=${ASSET_V}`),
      cargarImagen(`${BASE}img/cert/modelo.webp?v=${ASSET_V}`),
    ]).then(([, logo, tania, modelo]) => ({ logo, tania, modelo }));
  }
  return pAssetsBase;
}

// ------------------------------------------------------------------ Mapeo inteligente servicio/curso -> tema, álbum, textos y hashtags
function temaParaItem(item) {
  if (!item) return 'editorial-marfil';
  const id = String(item.id || '').toLowerCase();
  const nom = String(item.nombre || '').toLowerCase();
  const cat = String(item.categoria || '').toLowerCase();
  if (id.includes('artistico') || id.includes('fx') || nom.includes('artístico') || nom.includes('artistico') || nom.includes('halloween')) return 'artistico-fx';
  if (cat === 'eventos' || id.includes('neon') || id.includes('glitter') || id.includes('caritas')) return 'eventos-neon';
  if (id.includes('novia') || id.includes('quince') || id.includes('tocado') || nom.includes('novia') || nom.includes('quince')) return 'novias-champagne';
  if (cat === 'academia' || id.startsWith('curso-')) return 'academia-noir';
  return 'editorial-marfil';
}

function albumParaItem(item) {
  if (!item) return 'social';
  const id = String(item.id || '').toLowerCase();
  const nom = String(item.nombre || '').toLowerCase();
  const cat = String(item.categoria || '').toLowerCase();
  if (id.includes('artistico') || id.includes('fx') || nom.includes('artístico') || nom.includes('artistico')) return 'fx';
  if (id.includes('novia') || id.includes('quince') || id.includes('tocado')) return 'novias';
  if (id.includes('aerografo')) return 'aerografo';
  if (id.includes('delineado')) return 'delineados';
  if (id.includes('cejas') || id.includes('trenzas')) return 'cejas-hair';
  if (cat === 'eventos' || id.includes('neon') || id.includes('glitter') || id.includes('caritas')) return 'neon';
  if (cat === 'academia' || id.startsWith('curso-')) return 'academia';
  return 'social';
}

function etiquetaParaItem(item) {
  if (!item) return 'MAKEUP STUDIO';
  const id = String(item.id || '').toLowerCase();
  const cat = String(item.categoria || '').toLowerCase();
  if (id.includes('artistico') || id.includes('fx')) return cat === 'academia' ? 'CURSO ARTÍSTICO & FX' : 'MAQUILLAJE ARTÍSTICO & FX';
  if (cat === 'academia' || id.startsWith('curso-')) return 'ACADEMIA PROFESIONAL';
  if (id.includes('novia') || id.includes('quince')) return 'NOVIAS & QUINCEAÑERAS';
  if (cat === 'eventos') return 'EVENTOS VIP';
  if (cat === 'estetica') return 'ESTÉTICA & HAIR';
  return 'MAQUILLAJE PROFESIONAL';
}

function acortarProlijo(txt, max = 66) {
  const s = String(txt || '').trim();
  if (s.length <= max) return s;
  const sub = s.slice(0, max);
  const cut = Math.max(sub.lastIndexOf(','), sub.lastIndexOf(' · '), sub.lastIndexOf(' '));
  return (cut > max * 0.55 ? sub.slice(0, cut) : sub).replace(/[,;:\s]+$/, '').trim();
}

function extraerBeneficios(item) {
  if (!item) return ['Productos de alta gama y larga duración', 'Preparación profesional de la piel', 'Atención 100% personalizada en Studio', 'Turno exclusivo con reserva previa'];
  const out = [];
  const dets = Array.isArray(item.detalles) ? item.detalles : (Array.isArray(item.extra?.detalles) ? item.extra.detalles : []);
  for (const d of dets) {
    const txt = String(d?.texto || '').trim();
    const etq = String(d?.etiqueta || '').trim();
    if (!txt) continue;
    if (txt.includes('·')) {
      for (const p of txt.split('·').map((x) => x.trim()).filter(Boolean)) {
        if (out.length < 4 && p.length <= 72) out.push(p.replace(/\.$/, ''));
      }
    } else {
      const linea = etq && !/^(incluye|requisito|logística)$/i.test(etq) ? `${etq}: ${txt}` : txt;
      if (out.length < 4) out.push(acortarProlijo(linea.replace(/\.$/, ''), 66));
    }
  }
  if (!out.length && item.descripcion) {
    const partes = String(item.descripcion).split(/[.\n•]+/).map((s) => s.trim()).filter((s) => s.length > 8);
    for (const p of partes.slice(0, 4)) out.push(acortarProlijo(p, 66));
  }
  if (!out.length) {
    if (item.categoria === 'academia') {
      out.push('Práctica guiada paso a paso con Tania Sanabria', 'Técnicas actuales y productos profesionales', 'Certificado de estudio al finalizar', 'Cupos reducidos · atención personalizada');
    } else {
      out.push('Productos profesionales de alta duración', 'Preparación y cuidado previo de la piel', 'Diseño adaptado a tus facciones y evento', 'Atención exclusiva con turno previo');
    }
  }
  return out.slice(0, 4);
}

function precioTextoDe(item) {
  if (!item) return '';
  if (item.precio_texto) return String(item.precio_texto).trim();
  if (item.precioTexto) return String(item.precioTexto).trim();
  if (typeof item.precio === 'string' && item.precio.trim()) return item.precio.trim();
  const n = Number(item.precio_gs || item.precio || 0);
  if (n > 0) return 'Gs. ' + Math.round(n).toLocaleString('es-PY');
  return '';
}

function senaTextoDe(item) {
  if (!item) return '';
  if (typeof item.sena === 'string' && item.sena) return 'Seña: ' + item.sena;
  const n = Number(item.sena_gs || 0);
  if (n > 0) return 'Seña: Gs. ' + Math.round(n).toLocaleString('es-PY');
  return '';
}

function generarCopyRedes(f) {
  const esCurso = f.tipo === 'curso';
  const esArtistico = f.tema === 'artistico-fx';
  const esNovia = f.tema === 'novias-champagne';
  const esEvento = f.tema === 'eventos-neon';
  const icono = esArtistico ? '🎭✨' : esCurso ? '🎓✨' : esNovia ? '💍✨' : esEvento ? '⚡✨' : '💄✨';
  const lineas = [];
  lineas.push(`${icono} ${f.titulo.toUpperCase()} ${icono}`);
  if (f.subtitulo) lineas.push(f.subtitulo);
  lineas.push('');
  const bullets = String(f.beneficios || '').split('\n').map((s) => s.trim()).filter(Boolean);
  if (bullets.length) {
    lineas.push(esCurso ? '¿Qué vas a aprender / incluye?' : '¿Qué incluye este servicio?');
    for (const b of bullets) lineas.push(`✦ ${b}`);
    lineas.push('');
  }
  if (f.precio) lineas.push(`💎 Inversión: ${f.precio}${f.sena ? ' · ' + f.sena : ''}`);
  if (f.modalidad) lineas.push(`📅 ${f.modalidad}`);
  lineas.push('');
  lineas.push(`📍 ${f.ubicacion || CONTACTO_DEF.direccion}`);
  if (f.whatsapp) lineas.push(`📲 Reservas e info por WhatsApp: ${f.whatsapp}`);
  if (f.web) lineas.push(`🌐 Reservá directo online: https://${f.web.replace(/^https?:\/\//, '')}`);
  lineas.push('');
  const baseTags = ['#TaniaSanabriaMakeup', '#MaquillajeParaguay', '#MakeupStudioPY', '#FernandoDeLaMora', '#AsuncionParaguay'];
  const extraTags = esArtistico
    ? ['#MaquillajeArtistico', '#MaquillajeArtisticoPY', '#FXMakeup', '#BodyPaintPY', '#Caracterizacion', '#MakeupArt']
    : esCurso
      ? ['#AcademiaDeMaquillaje', '#CursosDeMaquillajePY', '#MaquilladoraProfesional', '#FormacionMakeup', '#EstudiaMaquillaje']
      : esNovia
        ? ['#NoviasParaguay', '#MaquillajeDeNovias', '#QuinceanerasPY', '#BridalMakeupPY', '#NoviaPerfecta']
        : esEvento
          ? ['#GlitterBarPY', '#NeonPartyPY', '#EventosParaguay', '#FiestasPY', '#EventosVIP']
          : ['#MaquillajeSocial', '#MaquillajeSocialPY', '#MaquillajeAltaGama', '#BeautyParaguay', '#MakeupLoversPY'];
  lineas.push([...extraTags, ...baseTags].join(' '));
  return lineas.join('\n');
}

// ------------------------------------------------------------------ Helpers de dibujo Canvas
function gradiente(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  const n = Math.max(1, stops.length - 1);
  stops.forEach((c, i) => g.addColorStop(i / n, c));
  return g;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function chamferRectPath(ctx, x, y, w, h, cut) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
}

function drawCoverImage(ctx, img, x, y, w, h, fx = 0.5, fy = 0.25, zoom = 1) {
  if (!img || !img.naturalWidth) return;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(w / iw, h / ih) * Math.max(1, zoom);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) * fx;
  const dy = y + (h - dh) * fy;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawLogo(ctx, logo, cx, cy, maxW, maxH, bright = 1, monogramOnly = false) {
  if (!logo || !logo.naturalWidth) return;
  const sw = logo.naturalWidth;
  const sh = monogramOnly ? Math.round(logo.naturalHeight * 0.72) : logo.naturalHeight;
  const s = Math.min(maxW / sw, maxH / sh);
  const dw = sw * s;
  const dh = sh * s;
  ctx.save();
  if (bright !== 1) ctx.filter = `brightness(${bright}) contrast(1.08)`;
  ctx.drawImage(logo, 0, 0, sw, sh, cx - dw / 2, cy - dh / 2, dw, dh);
  ctx.restore();
}

function wrapText(ctx, text, maxW, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = cur + ' ' + words[i];
    if (ctx.measureText(test).width <= maxW) {
      cur = test;
    } else {
      lines.push(cur);
      cur = words[i];
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(' ');
        if (ctx.measureText(rest).width <= maxW) {
          lines.push(rest);
          return lines;
        }
        let clipped = rest;
        while (clipped.length > 4 && ctx.measureText(clipped + '…').width > maxW) clipped = clipped.slice(0, -1);
        lines.push(clipped.trim() + '…');
        return lines;
      }
    }
  }
  lines.push(cur);
  return lines;
}

function fitTitle(ctx, text, maxW, startSize, minSize, fontFamily, weight = 700, maxLines = 2) {
  for (let sz = startSize; sz >= minSize; sz -= 2) {
    ctx.font = `${weight} ${sz}px "${fontFamily}", Georgia, serif`;
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return { size: sz, lines: [] };
    const lines = [];
    let cur = words[0];
    let ok = true;
    if (ctx.measureText(cur).width > maxW) ok = false;
    for (let i = 1; i < words.length && ok; i++) {
      const test = cur + ' ' + words[i];
      if (ctx.measureText(test).width <= maxW) cur = test;
      else {
        lines.push(cur);
        cur = words[i];
        if (ctx.measureText(cur).width > maxW) ok = false;
      }
    }
    lines.push(cur);
    if (ok && lines.length <= maxLines) return { size: sz, lines };
  }
  ctx.font = `${weight} ${minSize}px "${fontFamily}", Georgia, serif`;
  return { size: minSize, lines: wrapText(ctx, text, maxW, maxLines) };
}

function drawFondoTema(ctx, W, H, T) {
  const bg = ctx.createLinearGradient(0, 0, W * 0.25, H);
  bg.addColorStop(0, T.bg[0]);
  bg.addColorStop(0.55, T.bg[1]);
  bg.addColorStop(1, T.bg[2]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Brillo ambiental superior
  const g1 = ctx.createRadialGradient(W * 0.78, H * 0.14, W * 0.03, W * 0.78, H * 0.14, W * 0.68);
  g1.addColorStop(0, T.glow);
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  if (T.glow2) {
    const g2 = ctx.createRadialGradient(W * 0.18, H * 0.78, W * 0.02, W * 0.18, H * 0.78, W * 0.62);
    g2.addColorStop(0, T.glow2);
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);
  }

  // Adornos específicos según estilo
  if (T.frameStyle === 'artistico') {
    // Diagonal editorial creativa para Artístico / FX
    ctx.save();
    ctx.strokeStyle = 'rgba(240,75,132,0.18)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.16);
    ctx.lineTo(W, H * 0.04);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(247,194,124,0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.92);
    ctx.lineTo(W, H * 0.84);
    ctx.stroke();
    // Pinceladas geométricas sutiles
    for (let i = 0; i < 18; i++) {
      const px = ((i * 197 + 43) % 100) / 100 * W;
      const py = ((i * 313 + 71) % 100) / 100 * H;
      const r = 1.5 + (i % 4) * 1.1;
      ctx.fillStyle = i % 2 ? 'rgba(240,75,132,0.28)' : 'rgba(247,194,124,0.24)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (T.frameStyle === 'neon') {
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const px = ((i * 173 + 29) % 100) / 100 * W;
      const py = ((i * 251 + 61) % 100) / 100 * H;
      const r = 2 + (i % 5) * 1.6;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(236,72,153,0.22)' : i % 3 === 1 ? 'rgba(34,211,238,0.18)' : 'rgba(245,158,11,0.2)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawMarcoExterior(ctx, W, H, T, pad = 28) {
  ctx.save();
  const metal = gradiente(ctx, pad, pad, W - pad, H - pad, T.accentGrad);
  ctx.strokeStyle = metal;
  ctx.lineWidth = T.frameStyle === 'artistico' ? 2.5 : 2;
  if (T.frameStyle === 'artistico') {
    chamferRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, 34);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.45;
    chamferRectPath(ctx, pad + 10, pad + 10, W - (pad + 10) * 2, H - (pad + 10) * 2, 26);
    ctx.stroke();
  } else {
    roundRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, 18);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.45;
    roundRectPath(ctx, pad + 9, pad + 9, W - (pad + 9) * 2, H - (pad + 9) * 2, 13);
    ctx.stroke();
    if (T.frameStyle === 'filigree') {
      // Detalles en esquinas para Novias
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = metal;
      const pts = [[pad + 20, pad + 20], [W - pad - 20, pad + 20], [pad + 20, H - pad - 20], [W - pad - 20, H - pad - 20]];
      for (const [cx, cy] of pts) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 6, cy); ctx.lineTo(cx, cy + 6); ctx.lineTo(cx - 6, cy);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ Renderizador principal de FLYER
async function renderFlyer(canvas, f, assets) {
  const esHistoria = f.formato === 'historia';
  const W = 1080;
  const H = esHistoria ? 1920 : 1350;
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d');
  const T = TEMAS[f.tema] || TEMAS['editorial-marfil'];
  const metal = gradiente(ctx, 60, 0, W - 60, 0, T.accentGrad);

  // 1. Fondo y marco exterior
  drawFondoTema(ctx, W, H, T);
  drawMarcoExterior(ctx, W, H, T, 28);

  const M = 68; // margen interior de contenido
  const CW = W - M * 2;

  // 2. Cabecera: Logo oro rosado + Etiqueta de categoría
  const headY = esHistoria ? 78 : 56;
  const headH = esHistoria ? 112 : 94;
  if (f.mostrarLogo && assets.logo) {
    if (T.oscuro) {
      drawLogo(ctx, assets.logo, M + 42, headY + headH / 2, 88, headH, T.logoBright, true);
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '700 22px "FL Cinzel", Georgia, serif';
      ctx.fillStyle = T.ink;
      ctx.fillText('TANIA SANABRIA', M + 96, headY + headH / 2 - 11);
      ctx.font = '500 12px "FL Montserrat", sans-serif';
      ctx.fillStyle = T.sub;
      ctx.fillText('MAKEUP STUDIO PROFESSIONAL', M + 96, headY + headH / 2 + 14);
      ctx.restore();
    } else {
      drawLogo(ctx, assets.logo, M + 74, headY + headH / 2, 148, headH + 10, T.logoBright, false);
    }
  } else {
    ctx.save();
    ctx.font = '700 24px "FL Cinzel", Georgia, serif';
    ctx.fillStyle = T.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('TANIA SANABRIA', M, headY + headH / 2 - 10);
    ctx.font = '500 14px "FL Montserrat", sans-serif';
    ctx.fillStyle = T.sub;
    ctx.fillText('MAKEUP STUDIO PROFESSIONAL', M, headY + headH / 2 + 16);
    ctx.restore();
  }

  // Pill de categoría a la derecha
  const etq = String(f.etiqueta || 'MAKEUP STUDIO').trim().toUpperCase();
  if (etq) {
    ctx.save();
    ctx.font = '700 19px "FL Montserrat", sans-serif';
    const tw = Math.min(ctx.measureText(etq).width + 44, CW - 180);
    const bh = 44;
    const bx = W - M - tw;
    const by = headY + (headH - bh) / 2;
    roundRectPath(ctx, bx, by, tw, bh, 22);
    ctx.fillStyle = T.badgeBg;
    ctx.fill();
    ctx.strokeStyle = metal;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = T.badgeInk;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(etq, bx + tw / 2, by + bh / 2 + 1, tw - 24);
    ctx.restore();
  }

  // 3. Foto principal (Hero)
  const photoY = headY + headH + (esHistoria ? 28 : 16);
  const photoH = esHistoria ? 760 : 515;
  const photoW = CW;
  const fotoHero = assets.fotoPrincipal || assets.modelo;

  ctx.save();
  ctx.shadowColor = T.oscuro ? 'rgba(0,0,0,0.58)' : 'rgba(56,34,24,0.22)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  if (T.frameStyle === 'artistico') chamferRectPath(ctx, M, photoY, photoW, photoH, 42);
  else roundRectPath(ctx, M, photoY, photoW, photoH, 24);
  ctx.fillStyle = T.oscuro ? '#160d14' : '#e8dbcd';
  ctx.fill();
  ctx.restore();

  ctx.save();
  if (T.frameStyle === 'artistico') chamferRectPath(ctx, M, photoY, photoW, photoH, 42);
  else roundRectPath(ctx, M, photoY, photoW, photoH, 24);
  ctx.clip();
  if (fotoHero) {
    drawCoverImage(ctx, fotoHero, M, photoY, photoW, photoH, 0.5, f.fotoFy ?? 0.25, f.fotoZoom ?? 1);
  }
  // Viñeta inferior sutil para dar profundidad editorial
  const vig = ctx.createLinearGradient(0, photoY + photoH * 0.65, 0, photoY + photoH);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, T.frameStyle === 'artistico' ? 'rgba(18,4,16,0.62)' : 'rgba(18,12,8,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(M, photoY, photoW, photoH);
  ctx.restore();

  // Borde metálico sobre la foto
  ctx.save();
  if (T.frameStyle === 'artistico') chamferRectPath(ctx, M, photoY, photoW, photoH, 42);
  else roundRectPath(ctx, M, photoY, photoW, photoH, 24);
  ctx.strokeStyle = metal;
  ctx.lineWidth = T.frameStyle === 'artistico' ? 3.5 : 2.5;
  ctx.stroke();
  ctx.restore();

  // 4. Medallón de Tania (la profesora) anclado prolijamente en la esquina inferior derecha de la foto
  const fotoTania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && fotoTania) {
    const r = esHistoria ? 104 : 88;
    const cx = M + photoW - r - 24;
    const cy = photoY + photoH - r + 24;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.42)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.fillStyle = T.oscuro ? T.bg[0] : '#fdf9f3';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    drawCoverImage(ctx, fotoTania, cx - r, cy - r, r * 2, r * 2, 0.5, 0.14, 1.08);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.strokeStyle = metal;
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Etiqueta limpia bajo el medallón
    const nomProfe = f.etiquetaTania || (f.tipo === 'curso' ? 'Prof. Tania Sanabria' : 'Tania Sanabria');
    ctx.font = '700 16px "FL Montserrat", sans-serif';
    const pw = Math.max(150, ctx.measureText(nomProfe).width + 28);
    const ph = 30;
    const px = cx - pw / 2;
    const py = cy + r - 12;
    roundRectPath(ctx, px, py, pw, ph, 15);
    ctx.fillStyle = T.badgeBg;
    ctx.fill();
    ctx.strokeStyle = metal;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = T.badgeInk;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(nomProfe, cx, py + ph / 2 + 1);
    ctx.restore();
  }

  // 5. Zona de tipografía y detalles (debajo de la foto, sin colisiones)
  let curY = photoY + photoH + (f.mostrarTania ? (esHistoria ? 66 : 52) : (esHistoria ? 54 : 38));

  // Título principal
  const titleMaxW = CW - 16;
  const titleFit = fitTitle(ctx, f.titulo || 'Tania Sanabria Makeup Studio', titleMaxW, esHistoria ? 62 : 52, 32, 'FL Cinzel', 700, 2);
  ctx.save();
  ctx.font = `700 ${titleFit.size}px "FL Cinzel", Georgia, serif`;
  ctx.fillStyle = T.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const titleLH = titleFit.size * 1.16;
  for (const line of titleFit.lines) {
    ctx.fillText(line, W / 2, curY);
    curY += titleLH;
  }
  ctx.restore();

  // Subtítulo editorial en Cormorant italic
  if (f.subtitulo && f.subtitulo.trim()) {
    curY += esHistoria ? 10 : 6;
    ctx.save();
    const subSize = esHistoria ? 33 : 28;
    ctx.font = `italic 500 ${subSize}px "FL Cormorant", Georgia, serif`;
    ctx.fillStyle = T.sub;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const subLines = wrapText(ctx, f.subtitulo.trim(), CW - 40, 2);
    for (const line of subLines) {
      ctx.fillText(line, W / 2, curY);
      curY += subSize * 1.2;
    }
    ctx.restore();
  }

  // Separador ornamental ─── ✦ ───
  curY += esHistoria ? 20 : 12;
  ctx.save();
  ctx.strokeStyle = metal;
  ctx.lineWidth = 1.6;
  const lineW = 240;
  ctx.beginPath();
  ctx.moveTo(W / 2 - lineW, curY);
  ctx.lineTo(W / 2 - 22, curY);
  ctx.moveTo(W / 2 + 22, curY);
  ctx.lineTo(W / 2 + lineW, curY);
  ctx.stroke();
  ctx.fillStyle = T.accent;
  ctx.font = '700 20px "FL Cinzel", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✦', W / 2, curY + 1);
  ctx.restore();

  curY += esHistoria ? 28 : 18;

  // Reservamos espacio fijo abajo para la tarjeta de precio/CTA y el pie de contacto
  const footerH = esHistoria ? 114 : 88;
  const footerY = H - 40 - footerH;
  const tienePrecioOInfo = !!(String(f.precio || '').trim() || String(f.modalidad || '').trim() || String(f.cta || '').trim());
  const cardH = tienePrecioOInfo ? (esHistoria ? 168 : 132) : 0;
  const cardY = footerY - (cardH ? cardH + (esHistoria ? 28 : 18) : 0);

  // Lista de beneficios / incluye (encaja automáticamente entre curY y cardY)
  const bullets = String(f.beneficios || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 5);
  const availH = Math.max(40, cardY - curY - 12);
  if (bullets.length && availH > 40) {
    ctx.save();
    const bSize = esHistoria ? 25 : (bullets.length > 4 ? 20 : 22);
    const bLH = Math.min(esHistoria ? 44 : 35, Math.floor(availH / bullets.length));
    const totalB = bullets.length * bLH;
    let by = curY + Math.max(0, (availH - totalB) / 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const bx = M + 26;
    const maxBW = CW - 66;
    for (const b of bullets) {
      ctx.font = `700 ${bSize - 2}px "FL Cinzel", serif`;
      ctx.fillStyle = T.accent;
      ctx.fillText('✦', bx, by + bLH / 2);
      ctx.font = `500 ${bSize}px "FL Montserrat", sans-serif`;
      ctx.fillStyle = T.ink;
      const line = wrapText(ctx, b, maxBW, 1)[0] || b;
      ctx.fillText(line, bx + 32, by + bLH / 2);
      by += bLH;
    }
    ctx.restore();
  }

  // 6. Tarjeta destacada de Precio / Modalidad / CTA
  if (tienePrecioOInfo) {
    ctx.save();
    roundRectPath(ctx, M, cardY, CW, cardH, 20);
    ctx.fillStyle = T.cardBg;
    ctx.fill();
    ctx.strokeStyle = T.cardBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    const padX = 32;
    const tienePrecio = !!String(f.precio || '').trim();
    const ctaText = String(f.cta || '').trim();

    if (tienePrecio) {
      // Izquierda: Precio + Seña
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${esHistoria ? 38 : 33}px "FL Cinzel", Georgia, serif`;
      ctx.fillStyle = T.ink;
      const pY = f.sena ? cardY + cardH * 0.38 : cardY + cardH * 0.5;
      ctx.fillText(f.precio.trim(), M + padX, pY, CW * 0.54);

      if (f.sena && f.sena.trim()) {
        ctx.font = `600 ${esHistoria ? 20 : 18}px "FL Montserrat", sans-serif`;
        ctx.fillStyle = T.sub;
        ctx.fillText(f.sena.trim(), M + padX, cardY + cardH * 0.72, CW * 0.54);
      }
    }

    // Derecha: Modalidad + Botón CTA
    const rightX = W - M - padX;
    if (ctaText) {
      ctx.font = `700 ${esHistoria ? 21 : 19}px "FL Montserrat", sans-serif`;
      const btnW = Math.min(CW * 0.42, Math.max(210, ctx.measureText(ctaText).width + 52));
      const btnH = esHistoria ? 54 : 46;
      const bx = tienePrecio ? rightX - btnW : W / 2 - btnW / 2;
      const by = f.modalidad ? cardY + cardH - btnH - (esHistoria ? 22 : 16) : cardY + (cardH - btnH) / 2;
      roundRectPath(ctx, bx, by, btnW, btnH, btnH / 2);
      ctx.fillStyle = gradiente(ctx, bx, by, bx + btnW, by + btnH, T.ctaBg);
      ctx.fill();
      ctx.fillStyle = T.ctaInk;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ctaText, bx + btnW / 2, by + btnH / 2 + 1, btnW - 24);
    }
    if (f.modalidad && f.modalidad.trim()) {
      ctx.font = `600 ${esHistoria ? 19 : 17}px "FL Montserrat", sans-serif`;
      ctx.fillStyle = T.muted;
      ctx.textAlign = tienePrecio ? 'right' : 'center';
      ctx.textBaseline = 'middle';
      const mx = tienePrecio ? rightX : W / 2;
      const my = ctaText ? cardY + (esHistoria ? 38 : 30) : cardY + cardH / 2;
      ctx.fillText(f.modalidad.trim(), mx, my, tienePrecio ? CW * 0.44 : CW - 64);
    }
    ctx.restore();
  }

  // 7. Pie de contacto limpio
  ctx.save();
  ctx.strokeStyle = T.cardBorder;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(M + 20, footerY);
  ctx.lineTo(W - M - 20, footerY);
  ctx.stroke();

  const linea1 = [f.whatsapp, f.instagram, f.web].map((s) => String(s || '').trim()).filter(Boolean).join('   ·   ');
  const linea2 = String(f.ubicacion || '').trim();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${esHistoria ? 21 : 19}px "FL Montserrat", sans-serif`;
  ctx.fillStyle = T.ink;
  ctx.fillText(linea1, W / 2, footerY + (linea2 ? footerH * 0.36 : footerH * 0.52), CW - 20);
  if (linea2) {
    ctx.font = `500 ${esHistoria ? 18 : 16}px "FL Montserrat", sans-serif`;
    ctx.fillStyle = T.muted;
    ctx.fillText(linea2, W / 2, footerY + footerH * 0.72, CW - 20);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ QR helper (js/vendor/qrcode.js)
function drawQr(ctx, texto, x, y, size, oscuro = false) {
  if (typeof window.qrcode !== 'function' || !texto) return false;
  try {
    const qr = window.qrcode(0, 'M');
    qr.addData(String(texto));
    qr.make();
    const count = qr.getModuleCount();
    const pad = Math.round(size * 0.08);
    const cell = (size - pad * 2) / count;
    ctx.save();
    roundRectPath(ctx, x, y, size, size, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.fillStyle = oscuro ? '#1b1610' : '#261a14';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(x + pad + c * cell, y + pad + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
    ctx.restore();
    return true;
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ Renderizador de TARJETAS (9×5 cm @ 300 DPI = 1050×600 px)
const CARD_W = 1050;
const CARD_H = 600;
const BLEED = 36; // ~3 mm a 300 DPI

function drawMarcasCorte(ctx, ox, oy, w, h) {
  ctx.save();
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.5;
  const len = 22;
  const gap = 8;
  const corners = [
    [ox, oy, -1, -1],
    [ox + w, oy, 1, -1],
    [ox, oy + h, -1, 1],
    [ox + w, oy + h, 1, 1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * gap, cy);
    ctx.lineTo(cx + dx * (gap + len), cy);
    ctx.moveTo(cx, cy + dy * gap);
    ctx.lineTo(cx, cy + dy * (gap + len));
    ctx.stroke();
  }
  ctx.restore();
}

function renderTarjetaFrente(canvas, t, assets, { soloContenido = false } = {}) {
  const conMarcas = !soloContenido && !!t.marcasCorte;
  const ox = conMarcas ? BLEED : 0;
  const oy = conMarcas ? BLEED : 0;
  const W = CARD_W + ox * 2;
  const H = CARD_H + oy * 2;
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d');
  const T = TEMAS[t.tema] || TEMAS['editorial-marfil'];

  if (conMarcas) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox - 18, oy - 18, CARD_W + 36, CARD_H + 36);
    ctx.clip();
    drawFondoTema(ctx, W, H, T);
    ctx.restore();
  } else {
    drawFondoTema(ctx, W, H, T);
  }

  ctx.save();
  ctx.translate(ox, oy);
  const metal = gradiente(ctx, 40, 0, CARD_W - 40, CARD_H, T.accentGrad);

  // Foto difuminada de Tania en el costado izquierdo con máscara alfa real (sin costura)
  const fotoTania = assets.fotoTaniaCustom || assets.tania;
  const conFoto = !!(t.mostrarTania && fotoTania);
  if (conFoto) {
    const fw = 420;
    const off = document.createElement('canvas');
    off.width = fw;
    off.height = CARD_H;
    const octx = off.getContext('2d');
    drawCoverImage(octx, fotoTania, 0, 0, fw, CARD_H, 0.48, 0.14, 1.05);
    octx.globalCompositeOperation = 'destination-in';
    const mask = octx.createLinearGradient(0, 0, fw, 0);
    mask.addColorStop(0, 'rgba(0,0,0,0.42)');
    mask.addColorStop(0.5, 'rgba(0,0,0,0.32)');
    mask.addColorStop(0.82, 'rgba(0,0,0,0.08)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = mask;
    octx.fillRect(0, 0, fw, CARD_H);
    ctx.drawImage(off, 0, 0);
  }

  // Marco interior fino
  drawMarcoExterior(ctx, CARD_W, CARD_H, T, 28);

  const centerX = conFoto ? CARD_W * 0.63 : CARD_W / 2;
  const maxTextW = conFoto ? 560 : 840;

  if (assets.logo) {
    drawLogo(ctx, assets.logo, centerX, 188, 220, 170, T.logoBright, true);
  }

  // Nombre principal
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 50px "FL Cinzel", Georgia, serif';
  ctx.fillStyle = T.ink;
  ctx.fillText(String(t.nombre || 'TANIA SANABRIA').toUpperCase(), centerX, 356, maxTextW);

  // Línea metálica con diamante
  ctx.strokeStyle = metal;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(centerX - 180, 404);
  ctx.lineTo(centerX - 18, 404);
  ctx.moveTo(centerX + 18, 404);
  ctx.lineTo(centerX + 180, 404);
  ctx.stroke();
  ctx.fillStyle = T.accent;
  ctx.font = '700 16px "FL Cinzel", serif';
  ctx.fillText('✦', centerX, 405);

  // Subtítulo
  ctx.font = '600 21px "FL Montserrat", sans-serif';
  ctx.fillStyle = T.sub;
  ctx.fillText(String(t.subtitulo || 'MAKEUP STUDIO PROFESSIONAL').toUpperCase(), centerX, 448, maxTextW);

  // Frase breve opcional
  if (t.fraseFrente && t.fraseFrente.trim()) {
    ctx.font = 'italic 500 24px "FL Cormorant", Georgia, serif';
    ctx.fillStyle = T.muted;
    ctx.fillText(t.fraseFrente.trim(), centerX, 502, maxTextW);
  }
  ctx.restore();

  if (conMarcas) drawMarcasCorte(ctx, ox, oy, CARD_W, CARD_H);
}

function renderTarjetaDorso(canvas, t, assets, { soloContenido = false } = {}) {
  const conMarcas = !soloContenido && !!t.marcasCorte;
  const ox = conMarcas ? BLEED : 0;
  const oy = conMarcas ? BLEED : 0;
  const W = CARD_W + ox * 2;
  const H = CARD_H + oy * 2;
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d');
  const T = TEMAS[t.tema] || TEMAS['editorial-marfil'];

  if (conMarcas) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox - 18, oy - 18, CARD_W + 36, CARD_H + 36);
    ctx.clip();
    drawFondoTema(ctx, W, H, T);
    ctx.restore();
  } else {
    drawFondoTema(ctx, W, H, T);
  }

  ctx.save();
  ctx.translate(ox, oy);
  const metal = gradiente(ctx, 40, 0, CARD_W - 40, CARD_H, T.accentGrad);
  drawMarcoExterior(ctx, CARD_W, CARD_H, T, 28);

  const leftX = 72;
  const leftW = 585;

  // Cabecera izquierda
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '700 32px "FL Cinzel", Georgia, serif';
  ctx.fillStyle = T.ink;
  ctx.fillText(String(t.nombre || 'Tania Sanabria').toUpperCase(), leftX, 66, leftW);

  ctx.font = '600 15px "FL Montserrat", sans-serif';
  ctx.fillStyle = T.accent;
  ctx.fillText(String(t.subtitulo || 'MAKEUP STUDIO PROFESSIONAL').toUpperCase(), leftX, 110, leftW);

  // Separador corto
  ctx.strokeStyle = metal;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(leftX, 142);
  ctx.lineTo(leftX + 260, 142);
  ctx.stroke();

  // Lista de especialidades
  const esps = String(t.especialidades || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 4);
  let y = 164;
  for (const esp of esps) {
    ctx.font = '700 16px "FL Cinzel", serif';
    ctx.fillStyle = T.accent;
    ctx.fillText('✦', leftX, y + 2);
    ctx.font = '600 19px "FL Montserrat", sans-serif';
    ctx.fillStyle = T.ink;
    ctx.fillText(esp, leftX + 26, y, leftW - 30);
    y += 33;
  }

  // Datos de contacto
  let cy = 328;
  const datos = [
    ['WhatsApp', t.whatsapp],
    ['Instagram', t.instagram],
    ['Web', t.web],
    ['Estudio', t.direccion],
    ['Horarios', t.horario],
  ].filter(([, v]) => String(v || '').trim());

  for (const [k, v] of datos) {
    ctx.font = '700 14px "FL Montserrat", sans-serif';
    ctx.fillStyle = T.accent;
    ctx.fillText(k.toUpperCase(), leftX, cy + 3);
    ctx.font = '500 18px "FL Montserrat", sans-serif';
    ctx.fillStyle = T.ink;
    ctx.fillText(String(v).trim(), leftX + 112, cy, leftW - 114);
    cy += 38;
  }

  // Línea vertical divisoria
  const divX = 696;
  ctx.strokeStyle = T.cardBorder;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(divX, 74);
  ctx.lineTo(divX, CARD_H - 74);
  ctx.stroke();

  // Columna derecha: QR o Logo
  const colCX = divX + (CARD_W - 44 - divX) / 2;
  if (t.mostrarQr && t.qrUrl && t.qrUrl.trim()) {
    const qrSz = 226;
    const qrX = colCX - qrSz / 2;
    const qrY = 124;
    // Borde metálico alrededor del QR
    ctx.save();
    roundRectPath(ctx, qrX - 8, qrY - 8, qrSz + 16, qrSz + 16, 18);
    ctx.strokeStyle = metal;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    drawQr(ctx, t.qrUrl.trim(), qrX, qrY, qrSz, T.oscuro);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '700 16px "FL Cinzel", Georgia, serif';
    ctx.fillStyle = T.ink;
    ctx.fillText(String(t.qrEtiqueta || 'ESCANEÁ Y RESERVÁ').toUpperCase(), colCX, qrY + qrSz + 26, 260);
    ctx.font = 'italic 500 20px "FL Cormorant", Georgia, serif';
    ctx.fillStyle = T.sub;
    ctx.fillText('Turnos & Academia Online', colCX, qrY + qrSz + 54, 260);
  } else if (assets.logo) {
    drawLogo(ctx, assets.logo, colCX, CARD_H / 2 - 22, 220, 220, T.logoBright);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = 'italic 500 22px "FL Cormorant", Georgia, serif';
    ctx.fillStyle = T.sub;
    ctx.fillText(String(t.fraseFrente || 'Atención con turno previo'), colCX, CARD_H / 2 + 102, 260);
  }

  ctx.restore();
  if (conMarcas) drawMarcasCorte(ctx, ox, oy, CARD_W, CARD_H);
}

// Planilla A4 @ 300 DPI (2480×3508 px) con 10 tarjetas (2×5) + marcas de corte
function renderPlanillaA4(lado, t, assets) {
  const c = document.createElement('canvas');
  c.width = 2480;
  c.height = 3508;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);

  const unit = document.createElement('canvas');
  if (lado === 'frente') renderTarjetaFrente(unit, t, assets, { soloContenido: true });
  else renderTarjetaDorso(unit, t, assets, { soloContenido: true });

  const cols = 2, rows = 5;
  const gapX = 56, gapY = 48;
  const totalW = cols * CARD_W + (cols - 1) * gapX;
  const totalH = rows * CARD_H + (rows - 1) * gapY;
  const startX = Math.round((c.width - totalW) / 2);
  const startY = Math.round((c.height - totalH) / 2);

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = startX + col * (CARD_W + gapX);
      const y = startY + r * (CARD_H + gapY);
      ctx.drawImage(unit, x, y);
      drawMarcasCorte(ctx, x, y, CARD_W, CARD_H);
    }
  }
  return c;
}

// ------------------------------------------------------------------ Descarga de PNG
function descargarCanvas(canvas, nombreArchivo) {
  const a = document.createElement('a');
  a.download = nombreArchivo;
  a.href = canvas.toDataURL('image/png');
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function slug(s) {
  return String(s || 'diseno').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'diseno';
}

// ------------------------------------------------------------------ Estado y UI del Módulo
const state = {
  modo: 'flyer', // 'flyer' | 'tarjeta'
  servicios: [],
  albumes: [],
  fotosAlbum: [], // [{ id, url, thumb, alt }]
  albumSeleccionado: '',
  assets: { logo: null, tania: null, modelo: null, fotoPrincipal: null, fotoTaniaCustom: null },
  flyer: {
    tipo: 'servicio', // 'servicio' | 'curso'
    itemId: '',
    formato: 'post', // 'post' | 'historia'
    tema: 'editorial-marfil',
    etiqueta: 'MAQUILLAJE PROFESIONAL',
    titulo: 'Maquillaje Social Alta Gama',
    subtitulo: 'Acabado luminoso de larga duración diseñado para destacar tu belleza natural',
    beneficios: 'Productos de alta gama y larga duración\nPreparación profesional de la piel\nPestañas postizas y perfilado incluidos\nAtención 100% personalizada en Studio',
    precio: 'A partir de Gs. 250.000',
    sena: 'Seña: Gs. 100.000',
    modalidad: 'Atención con turno previo',
    cta: 'Reservá tu turno',
    whatsapp: CONTACTO_DEF.whatsapp,
    instagram: CONTACTO_DEF.instagram,
    web: CONTACTO_DEF.web,
    ubicacion: CONTACTO_DEF.direccion,
    fotoUrl: '',
    fotoFy: 0.25,
    fotoZoom: 1,
    mostrarTania: true,
    etiquetaTania: 'Tania Sanabria',
    mostrarLogo: true,
    copyRedes: '',
  },
  tarjeta: {
    tema: 'editorial-marfil',
    nombre: 'Tania Sanabria',
    subtitulo: 'Makeup Studio Professional',
    fraseFrente: 'Atención 100% personalizada con turno previo',
    especialidades: 'Maquillaje Social & Alta Gama\nNovias & Quinceañeras\nMaquillaje Artístico & FX\nAcademia Profesional & Cursos',
    whatsapp: CONTACTO_DEF.whatsapp,
    instagram: CONTACTO_DEF.instagram,
    web: CONTACTO_DEF.web,
    direccion: CONTACTO_DEF.direccion,
    horario: CONTACTO_DEF.horario,
    mostrarTania: true,
    mostrarQr: true,
    qrUrl: CONTACTO_DEF.webUrl,
    qrEtiqueta: 'Escaneá y reservá',
    marcasCorte: true,
  },
};

let montado = false;
let rafId = 0;

function programarRender() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(async () => {
    rafId = 0;
    const base = await cargarAssetsBase();
    state.assets.logo = base.logo;
    state.assets.tania = base.tania;
    state.assets.modelo = base.modelo;
    if (state.modo === 'flyer') {
      const cv = $('#fl-canvas-flyer');
      if (cv) await renderFlyer(cv, state.flyer, state.assets);
    } else {
      const cf = $('#fl-canvas-frente');
      const cd = $('#fl-canvas-dorso');
      if (cf) renderTarjetaFrente(cf, state.tarjeta, state.assets);
      if (cd) renderTarjetaDorso(cd, state.tarjeta, state.assets);
    }
  });
}

async function cargarCatalogo() {
  const base = B();
  if (base && base.estado && Array.isArray(base.estado.servicios) && base.estado.servicios.length) {
    state.servicios = base.estado.servicios.filter((s) => s.activo !== false);
    state.albumes = base.estado.albumes || [];
    return;
  }
  try {
    const r = await fetch(`${BASE}data/catalogo.json`);
    if (r.ok) {
      const d = await r.json();
      state.servicios = d.servicios || [];
      state.albumes = (d.galerias || []).map((g) => ({ id: g.id, titulo: g.nombre || g.id, fotosLocales: g.fotos || [] }));
    }
  } catch { /* sin catálogo remoto */ }
}

function urlFotoAlta(f) {
  const anchos = Array.isArray(f.anchos) && f.anchos.length ? f.anchos : [960];
  const ancho = Math.max(...anchos);
  return f.origen === 'sitio' ? `${BASE}img/${f.ruta}-${ancho}.webp` : urlStorage(`${f.ruta}-${ancho}.${f.formato || 'webp'}`);
}
function urlFotoThumb(f) {
  const anchos = Array.isArray(f.anchos) && f.anchos.length ? f.anchos : [480];
  const ancho = anchos.find((a) => a >= 320) || anchos[0];
  return f.origen === 'sitio' ? `${BASE}img/${f.ruta}-${ancho}.webp` : urlStorage(`${f.ruta}-${ancho}.${f.formato || 'webp'}`);
}

async function cargarFotosDeDestino(destino, fallbackItem = null) {
  const lista = [];
  const base = B();
  const vistos = new Set();
  const pushFoto = (id, url, thumb, alt) => {
    if (!url || vistos.has(url)) return;
    vistos.add(url);
    lista.push({ id, url, thumb: thumb || url, alt: alt || '' });
  };

  if (base && base.sb && destino) {
    try {
      const esServ = destino.startsWith('s:');
      const val = destino.slice(2);
      let q = base.sb.from('fotos').select('id,origen,ruta,anchos,formato,alt').order('orden').order('creado').limit(40);
      q = esServ ? q.eq('servicio_id', val) : q.eq('album_id', val);
      const { data } = await q;
      if (Array.isArray(data)) {
        for (const f of data) pushFoto(String(f.id), urlFotoAlta(f), urlFotoThumb(f), f.alt);
      }
      // Si era servicio y no tenía fotos propias, probar su álbum correspondiente
      if (!lista.length && esServ && fallbackItem) {
        const alb = albumParaItem(fallbackItem);
        const { data: d2 } = await base.sb.from('fotos').select('id,origen,ruta,anchos,formato,alt').eq('album_id', alb).order('orden').order('creado').limit(40);
        if (Array.isArray(d2)) {
          for (const f of d2) pushFoto(String(f.id), urlFotoAlta(f), urlFotoThumb(f), f.alt);
        }
      }
    } catch { /* fallback local abajo */ }
  }

  // Respaldo con fotos locales del sitio
  if (!lista.length && fallbackItem && Array.isArray(fallbackItem.fotos)) {
    for (const r of fallbackItem.fotos) {
      pushFoto(r, `${BASE}img/${r}-960.webp`, `${BASE}img/${r}-480.webp`, fallbackItem.nombre);
    }
  }
  if (!lista.length) {
    const locales = ['social-1', 'social-2', 'social-3', 'social-alta-1', 'social-alta-2', 'social-alta-3', 'maquillaje-social'];
    for (const r of locales) pushFoto(r, `${BASE}img/${r}-960.webp`, `${BASE}img/${r}-480.webp`, 'Galería Tania Sanabria');
    pushFoto('modelo', `${BASE}img/cert/modelo.webp`, `${BASE}img/cert/modelo.webp`, 'Modelo Studio');
  }

  state.fotosAlbum = lista;
  pintarGaleriaStrip();

  if (lista.length) {
    await seleccionarFotoUrl(lista[0].url);
  }
}

async function seleccionarFotoUrl(url) {
  state.flyer.fotoUrl = url;
  const img = await cargarImagen(url);
  if (img) state.assets.fotoPrincipal = img;
  pintarGaleriaStrip();
  programarRender();
}

function pintarGaleriaStrip() {
  const cont = $('#fl-galeria-strip');
  if (!cont) return;
  if (!state.fotosAlbum.length) {
    cont.innerHTML = '<span class="fl-galeria-vacia">No hay fotos en este álbum. Podés elegir otro álbum o subir una foto propia.</span>';
    return;
  }
  cont.innerHTML = state.fotosAlbum.map((f, i) => `
    <button type="button" class="fl-thumb" data-foto-url="${esc(f.url)}" aria-pressed="${state.flyer.fotoUrl === f.url}" title="${esc(f.alt || 'Foto ' + (i + 1))}">
      <img src="${esc(f.thumb)}" alt="${esc(f.alt || 'Foto ' + (i + 1))}" loading="lazy">
    </button>
  `).join('');
}

async function aplicarItem(itemId) {
  const item = state.servicios.find((s) => s.id === itemId);
  if (!item) return;
  const esCurso = item.categoria === 'academia' || String(item.id).startsWith('curso-');
  state.flyer.tipo = esCurso ? 'curso' : 'servicio';
  state.flyer.itemId = item.id;
  state.flyer.tema = temaParaItem(item);
  state.flyer.etiqueta = etiquetaParaItem(item);
  state.flyer.titulo = item.nombre || '';
  state.flyer.subtitulo = esCurso
    ? 'Formación profesional con técnicas actuales y práctica guiada'
    : (state.flyer.tema === 'artistico-fx'
      ? 'Caracterizaciones, efectos especiales y creatividad sin límites'
      : state.flyer.tema === 'novias-champagne'
        ? 'Un look soñado, luminoso y resistente para tu gran día'
        : 'Realzá tu belleza con acabado profesional de alta duración');
  state.flyer.beneficios = extraerBeneficios(item).join('\n');
  state.flyer.precio = precioTextoDe(item);
  state.flyer.sena = senaTextoDe(item);
  state.flyer.modalidad = esCurso ? 'Cupos limitados · Certificado incluido' : 'Atención exclusiva · Turno previo';
  state.flyer.cta = esCurso ? 'Inscribite ahora' : 'Reservá tu turno';
  state.flyer.etiquetaTania = esCurso ? 'Prof. Tania Sanabria' : 'Tania Sanabria';
  state.flyer.copyRedes = generarCopyRedes(state.flyer);

  const alb = albumParaItem(item);
  state.albumSeleccionado = 's:' + item.id;
  sincronizarInputsFlyer();
  await cargarFotosDeDestino('s:' + item.id, item);
  const selAlb = $('#fl-album-sel');
  if (selAlb) selAlb.value = state.albumes.some((a) => a.id === alb) ? 'a:' + alb : '';
  programarRender();
}

function opcionesServiciosFiltrados(tipo) {
  const lista = state.servicios.filter((s) => {
    const esCurso = s.categoria === 'academia' || String(s.id).startsWith('curso-');
    return tipo === 'curso' ? esCurso : !esCurso;
  });
  return lista.map((s) => `<option value="${esc(s.id)}">${esc(s.nombre)}</option>`).join('');
}

function opcionesAlbumes() {
  const a = state.albumes.map((x) => `<option value="a:${esc(x.id)}">Álbum: ${esc(x.titulo || x.id)}</option>`).join('');
  const s = state.servicios.map((x) => `<option value="s:${esc(x.id)}">Servicio: ${esc(x.nombre)}</option>`).join('');
  return `<option value="">Elegir álbum o servicio…</option><optgroup label="Álbumes de galería">${a}</optgroup><optgroup label="Fotos de servicios">${s}</optgroup>`;
}

function htmlTemas(actual, attr) {
  return Object.values(TEMAS).map((t) => `
    <button type="button" class="fl-tema-btn" data-${attr}="${t.id}" aria-pressed="${actual === t.id}">
      <span class="fl-swatch" style="background:${t.swatch}"></span>
      <span>${esc(t.nombre)}</span>
    </button>
  `).join('');
}

function construirUI() {
  const root = $('#flyers-contenido');
  if (!root) return;
  root.innerHTML = `
    <div class="fl-wrap">
      <div class="fl-modo" role="tablist" aria-label="Tipo de diseño">
        <button type="button" role="tab" data-fl-modo="flyer" aria-selected="true">✨ Flyers para Redes</button>
        <button type="button" role="tab" data-fl-modo="tarjeta" aria-selected="false">🪪 Tarjetas Imprimibles</button>
      </div>

      <!-- ================= MODO FLYER ================= -->
      <div id="fl-panel-flyer" class="fl-layout">
        <div class="fl-preview-col">
          <div class="fl-preview-card">
            <div class="fl-preview-head">
              <strong>Vista previa en vivo</strong>
              <span class="fl-dim-badge" id="fl-dim-flyer">1080 × 1350 px · Post IG</span>
            </div>
            <div class="fl-canvas-box">
              <canvas id="fl-canvas-flyer" width="1080" height="1350"></canvas>
            </div>
            <div class="fl-acciones">
              <button type="button" class="btn fl-btn-oro" id="fl-btn-descargar">⬇ Descargar Flyer PNG</button>
              <button type="button" class="btn fl-btn-oscuro" id="fl-btn-copiar-top">📋 Copiar texto + #</button>
            </div>
          </div>
        </div>

        <div class="fl-form-col">
          <div class="fl-bloque">
            <h3>1. Servicio o Curso</h3>
            <p class="fl-sub">Elegí un servicio o curso para cargar automáticamente su estilo, datos, fotos del álbum y descripción.</p>
            <div class="fl-seg" role="group" aria-label="Tipo de publicación">
              <button type="button" data-fl-tipo="servicio" aria-pressed="true">💄 Servicio de Maquillaje</button>
              <button type="button" data-fl-tipo="curso" aria-pressed="false">🎓 Curso / Academia</button>
            </div>
            <div class="fl-grid-2">
              <div class="fl-campo">
                <label for="fl-item-sel">Plantilla rápida del catálogo</label>
                <select id="fl-item-sel"></select>
              </div>
              <div class="fl-campo">
                <label>Formato para redes</label>
                <div class="fl-seg" role="group" aria-label="Formato del flyer">
                  <button type="button" data-fl-formato="post" aria-pressed="true">Post 4:5</button>
                  <button type="button" data-fl-formato="historia" aria-pressed="false">Historia 9:16</button>
                </div>
              </div>
            </div>
          </div>

          <div class="fl-bloque">
            <h3>2. Estilo visual y paleta</h3>
            <div class="fl-temas" id="fl-temas-flyer">${htmlTemas(state.flyer.tema, 'fl-tema')}</div>
          </div>

          <div class="fl-bloque">
            <h3>3. Fotos (Galería, foto propia y Tania)</h3>
            <div class="fl-campo">
              <label for="fl-album-sel">Cambiar álbum de galería</label>
              <select id="fl-album-sel"></select>
            </div>
            <div class="fl-galeria-strip" id="fl-galeria-strip"></div>
            <div class="fl-upload-row">
              <label class="fl-upload-btn">📷 Subir foto principal propia<input type="file" id="fl-subir-foto" accept="image/*"></label>
              <label class="fl-upload-btn">👩 Cambiar foto de Tania<input type="file" id="fl-subir-tania" accept="image/*"></label>
            </div>
            <div class="fl-grid-2">
              <div class="fl-campo">
                <label for="fl-foto-fy">Encuadre vertical de la foto</label>
                <input type="range" id="fl-foto-fy" min="0" max="1" step="0.02" value="0.25">
              </div>
              <div class="fl-campo">
                <label for="fl-foto-zoom">Zoom de la foto</label>
                <input type="range" id="fl-foto-zoom" min="1" max="1.6" step="0.02" value="1">
              </div>
            </div>
            <div class="fl-checks">
              <label class="fl-check"><input type="checkbox" id="fl-mostrar-tania" checked> Mostrar foto de Tania</label>
              <label class="fl-check"><input type="checkbox" id="fl-mostrar-logo" checked> Mostrar logo oro rosado</label>
            </div>
          </div>

          <div class="fl-bloque">
            <h3>4. Textos editables del flyer</h3>
            <div class="fl-grid-2">
              <div class="fl-campo">
                <label for="fl-etiqueta">Etiqueta superior</label>
                <input type="text" id="fl-etiqueta">
              </div>
              <div class="fl-campo">
                <label for="fl-etiqueta-tania">Texto en foto de Tania</label>
                <input type="text" id="fl-etiqueta-tania">
              </div>
            </div>
            <div class="fl-campo">
              <label for="fl-titulo">Título principal</label>
              <input type="text" id="fl-titulo">
            </div>
            <div class="fl-campo">
              <label for="fl-subtitulo">Subtítulo / bajada</label>
              <input type="text" id="fl-subtitulo">
            </div>
            <div class="fl-campo">
              <label for="fl-beneficios">Qué incluye / puntos clave (uno por línea)</label>
              <textarea id="fl-beneficios" rows="4"></textarea>
            </div>
            <div class="fl-grid-2">
              <div class="fl-campo">
                <label for="fl-precio">Precio / Inversión (opcional)</label>
                <input type="text" id="fl-precio" placeholder="Ej. Gs. 250.000">
              </div>
              <div class="fl-campo">
                <label for="fl-sena">Seña / Detalle de pago</label>
                <input type="text" id="fl-sena" placeholder="Ej. Seña: Gs. 100.000">
              </div>
            </div>
            <div class="fl-grid-2">
              <div class="fl-campo">
                <label for="fl-modalidad">Fecha / Modalidad / Cupos</label>
                <input type="text" id="fl-modalidad">
              </div>
              <div class="fl-campo">
                <label for="fl-cta">Botón / Llamado a la acción</label>
                <input type="text" id="fl-cta">
              </div>
            </div>
            <div class="fl-grid-2">
              <div class="fl-campo">
                <label for="fl-whatsapp">WhatsApp</label>
                <input type="text" id="fl-whatsapp">
              </div>
              <div class="fl-campo">
                <label for="fl-instagram">Instagram</label>
                <input type="text" id="fl-instagram">
              </div>
            </div>
            <div class="fl-grid-2">
              <div class="fl-campo">
                <label for="fl-web">Sitio web</label>
                <input type="text" id="fl-web">
              </div>
              <div class="fl-campo">
                <label for="fl-ubicacion">Ubicación</label>
                <input type="text" id="fl-ubicacion">
              </div>
            </div>
          </div>

          <div class="fl-bloque">
            <h3>5. Descripción y Hashtags para publicar</h3>
            <p class="fl-sub">Se genera automáticamente según la categoría y podés editar cada palabra antes de copiar.</p>
            <div class="fl-copy-box">
              <textarea id="fl-copy-redes" rows="7"></textarea>
              <div class="fl-copy-actions">
                <button type="button" class="btn btn-principal" id="fl-btn-copiar">📋 Copiar descripción y hashtags</button>
                <button type="button" class="btn btn-borde" id="fl-btn-regenerar-copy">↻ Regenerar con los textos actuales</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ================= MODO TARJETA IMPRIMIBLE ================= -->
      <div id="fl-panel-tarjeta" class="fl-layout" hidden>
        <div class="fl-preview-col">
          <div class="fl-preview-card">
            <div class="fl-preview-head">
              <strong>Tarjetas 9 × 5 cm · 300 DPI</strong>
              <span class="fl-dim-badge" id="fl-dim-tarjeta">1050 × 600 px + corte</span>
            </div>
            <div class="fl-tarjetas-preview">
              <div class="fl-tarjeta-slot">
                <span class="fl-tarjeta-slot-label">Frente</span>
                <div class="fl-canvas-box"><canvas id="fl-canvas-frente" width="1122" height="672"></canvas></div>
              </div>
              <div class="fl-tarjeta-slot">
                <span class="fl-tarjeta-slot-label">Dorso</span>
                <div class="fl-canvas-box"><canvas id="fl-canvas-dorso" width="1122" height="672"></canvas></div>
              </div>
            </div>
            <div class="fl-acciones">
              <button type="button" class="btn fl-btn-oro" id="tj-desc-frente">⬇ Frente PNG</button>
              <button type="button" class="btn fl-btn-oro" id="tj-desc-dorso">⬇ Dorso PNG</button>
              <button type="button" class="btn fl-btn-oscuro" id="tj-desc-a4-frente">🖨 Planilla A4 Frente (×10)</button>
              <button type="button" class="btn fl-btn-oscuro" id="tj-desc-a4-dorso">🖨 Planilla A4 Dorso (×10)</button>
            </div>
          </div>
        </div>

        <div class="fl-form-col">
          <div class="fl-bloque">
            <h3>1. Estilo de la tarjeta</h3>
            <div class="fl-temas" id="fl-temas-tarjeta">${htmlTemas(state.tarjeta.tema, 'tj-tema')}</div>
            <div class="fl-checks">
              <label class="fl-check"><input type="checkbox" id="tj-mostrar-tania" checked> Foto sutil de Tania (frente)</label>
              <label class="fl-check"><input type="checkbox" id="tj-mostrar-qr" checked> Código QR al sitio web (dorso)</label>
              <label class="fl-check"><input type="checkbox" id="tj-marcas-corte" checked> Marcas de corte para imprenta (3 mm)</label>
            </div>
          </div>

          <div class="fl-bloque">
            <h3>2. Datos del Frente</h3>
            <div class="fl-grid-2">
              <div class="fl-campo">
                <label for="tj-nombre">Nombre</label>
                <input type="text" id="tj-nombre">
              </div>
              <div class="fl-campo">
                <label for="tj-subtitulo">Subtítulo / Marca</label>
                <input type="text" id="tj-subtitulo">
              </div>
            </div>
            <div class="fl-campo">
              <label for="tj-frase">Frase breve</label>
              <input type="text" id="tj-frase">
            </div>
          </div>

          <div class="fl-bloque">
            <h3>3. Datos del Dorso y Contacto</h3>
            <div class="fl-campo">
              <label for="tj-especialidades">Especialidades (una por línea, hasta 4)</label>
              <textarea id="tj-especialidades" rows="4"></textarea>
            </div>
            <div class="fl-grid-2">
              <div class="fl-campo">
                <label for="tj-whatsapp">WhatsApp</label>
                <input type="text" id="tj-whatsapp">
              </div>
              <div class="fl-campo">
                <label for="tj-instagram">Instagram</label>
                <input type="text" id="tj-instagram">
              </div>
            </div>
            <div class="fl-grid-2">
              <div class="fl-campo">
                <label for="tj-web">Web visible</label>
                <input type="text" id="tj-web">
              </div>
              <div class="fl-campo">
                <label for="tj-horario">Horario</label>
                <input type="text" id="tj-horario">
              </div>
            </div>
            <div class="fl-campo">
              <label for="tj-direccion">Dirección</label>
              <input type="text" id="tj-direccion">
            </div>
            <div class="fl-grid-2">
              <div class="fl-campo">
                <label for="tj-qr-url">Enlace del código QR</label>
                <input type="url" id="tj-qr-url">
              </div>
              <div class="fl-campo">
                <label for="tj-qr-etiqueta">Texto debajo del QR</label>
                <input type="text" id="tj-qr-etiqueta">
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  conectarEventos();
}

function sincronizarInputsFlyer() {
  const f = state.flyer;
  const setV = (id, v) => { const el = $(id); if (el) el.value = v ?? ''; };
  const setC = (id, v) => { const el = $(id); if (el) el.checked = !!v; };
  setV('#fl-etiqueta', f.etiqueta);
  setV('#fl-etiqueta-tania', f.etiquetaTania);
  setV('#fl-titulo', f.titulo);
  setV('#fl-subtitulo', f.subtitulo);
  setV('#fl-beneficios', f.beneficios);
  setV('#fl-precio', f.precio);
  setV('#fl-sena', f.sena);
  setV('#fl-modalidad', f.modalidad);
  setV('#fl-cta', f.cta);
  setV('#fl-whatsapp', f.whatsapp);
  setV('#fl-instagram', f.instagram);
  setV('#fl-web', f.web);
  setV('#fl-ubicacion', f.ubicacion);
  setV('#fl-foto-fy', f.fotoFy);
  setV('#fl-foto-zoom', f.fotoZoom);
  setV('#fl-copy-redes', f.copyRedes);
  setC('#fl-mostrar-tania', f.mostrarTania);
  setC('#fl-mostrar-logo', f.mostrarLogo);

  document.querySelectorAll('[data-fl-tipo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.flTipo === f.tipo)));
  document.querySelectorAll('[data-fl-formato]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.flFormato === f.formato)));
  document.querySelectorAll('[data-fl-tema]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.flTema === f.tema)));

  const dim = $('#fl-dim-flyer');
  if (dim) dim.textContent = f.formato === 'historia' ? '1080 × 1920 px · Historia / Reel' : '1080 × 1350 px · Post IG';

  const sel = $('#fl-item-sel');
  if (sel) {
    sel.innerHTML = opcionesServiciosFiltrados(f.tipo);
    if (f.itemId) sel.value = f.itemId;
  }
}

function sincronizarInputsTarjeta() {
  const t = state.tarjeta;
  const setV = (id, v) => { const el = $(id); if (el) el.value = v ?? ''; };
  const setC = (id, v) => { const el = $(id); if (el) el.checked = !!v; };
  setV('#tj-nombre', t.nombre);
  setV('#tj-subtitulo', t.subtitulo);
  setV('#tj-frase', t.fraseFrente);
  setV('#tj-especialidades', t.especialidades);
  setV('#tj-whatsapp', t.whatsapp);
  setV('#tj-instagram', t.instagram);
  setV('#tj-web', t.web);
  setV('#tj-horario', t.horario);
  setV('#tj-direccion', t.direccion);
  setV('#tj-qr-url', t.qrUrl);
  setV('#tj-qr-etiqueta', t.qrEtiqueta);
  setC('#tj-mostrar-tania', t.mostrarTania);
  setC('#tj-mostrar-qr', t.mostrarQr);
  setC('#tj-marcas-corte', t.marcasCorte);
  document.querySelectorAll('[data-tj-tema]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tjTema === t.tema)));
  const dim = $('#fl-dim-tarjeta');
  if (dim) dim.textContent = t.marcasCorte ? '1122 × 672 px (9×5 cm + 3 mm corte)' : '1050 × 600 px (9×5 cm · 300 DPI)';
}

async function copiarTextoRedes() {
  const txt = state.flyer.copyRedes || generarCopyRedes(state.flyer);
  try {
    await navigator.clipboard.writeText(txt);
    if (B()?.toast) B().toast('📋 Descripción y hashtags copiados');
  } catch {
    const ta = $('#fl-copy-redes');
    if (ta) { ta.select(); document.execCommand('copy'); }
    if (B()?.toast) B().toast('📋 Texto seleccionado y copiado');
  }
}

function leerArchivoLocal(input, onImage) {
  const file = input.files && input.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  cargarImagen(url).then((img) => { if (img) onImage(img, url); });
}

function conectarEventos() {
  // Cambio de modo Flyer vs Tarjeta
  document.querySelectorAll('[data-fl-modo]').forEach((b) => b.addEventListener('click', () => {
    state.modo = b.dataset.flModo;
    document.querySelectorAll('[data-fl-modo]').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.flModo === state.modo)));
    $('#fl-panel-flyer').hidden = state.modo !== 'flyer';
    $('#fl-panel-tarjeta').hidden = state.modo !== 'tarjeta';
    programarRender();
  }));

  // Tipo Servicio vs Curso
  document.querySelectorAll('[data-fl-tipo]').forEach((b) => b.addEventListener('click', () => {
    const tipo = b.dataset.flTipo;
    state.flyer.tipo = tipo;
    sincronizarInputsFlyer();
    const sel = $('#fl-item-sel');
    if (sel && sel.options.length) aplicarItem(sel.options[0].value);
  }));

  $('#fl-item-sel')?.addEventListener('change', (e) => aplicarItem(e.target.value));

  // Formato Post vs Historia
  document.querySelectorAll('[data-fl-formato]').forEach((b) => b.addEventListener('click', () => {
    state.flyer.formato = b.dataset.flFormato;
    sincronizarInputsFlyer();
    programarRender();
  }));

  // Temas Flyer
  document.querySelectorAll('[data-fl-tema]').forEach((b) => b.addEventListener('click', () => {
    state.flyer.tema = b.dataset.flTema;
    sincronizarInputsFlyer();
    programarRender();
  }));

  // Selector de álbum
  $('#fl-album-sel')?.addEventListener('change', (e) => {
    if (e.target.value) cargarFotosDeDestino(e.target.value);
  });

  // Miniaturas de galería
  $('#fl-galeria-strip')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-foto-url]');
    if (btn) seleccionarFotoUrl(btn.dataset.fotoUrl);
  });

  // Subida de fotos locales
  $('#fl-subir-foto')?.addEventListener('change', (e) => leerArchivoLocal(e.target, (img, url) => {
    state.assets.fotoPrincipal = img;
    state.flyer.fotoUrl = url;
    pintarGaleriaStrip();
    programarRender();
  }));
  $('#fl-subir-tania')?.addEventListener('change', (e) => leerArchivoLocal(e.target, (img) => {
    state.assets.fotoTaniaCustom = img;
    programarRender();
  }));

  // Inputs de texto y sliders del Flyer (vista previa en vivo al instante)
  const bindFlyer = (sel, key, parse = (v) => v) => {
    $(sel)?.addEventListener('input', (e) => {
      state.flyer[key] = parse(e.target.type === 'checkbox' ? e.target.checked : e.target.value);
      programarRender();
    });
  };
  bindFlyer('#fl-etiqueta', 'etiqueta');
  bindFlyer('#fl-etiqueta-tania', 'etiquetaTania');
  bindFlyer('#fl-titulo', 'titulo');
  bindFlyer('#fl-subtitulo', 'subtitulo');
  bindFlyer('#fl-beneficios', 'beneficios');
  bindFlyer('#fl-precio', 'precio');
  bindFlyer('#fl-sena', 'sena');
  bindFlyer('#fl-modalidad', 'modalidad');
  bindFlyer('#fl-cta', 'cta');
  bindFlyer('#fl-whatsapp', 'whatsapp');
  bindFlyer('#fl-instagram', 'instagram');
  bindFlyer('#fl-web', 'web');
  bindFlyer('#fl-ubicacion', 'ubicacion');
  bindFlyer('#fl-foto-fy', 'fotoFy', Number);
  bindFlyer('#fl-foto-zoom', 'fotoZoom', Number);
  bindFlyer('#fl-mostrar-tania', 'mostrarTania', Boolean);
  bindFlyer('#fl-mostrar-logo', 'mostrarLogo', Boolean);
  $('#fl-copy-redes')?.addEventListener('input', (e) => { state.flyer.copyRedes = e.target.value; });

  $('#fl-btn-regenerar-copy')?.addEventListener('click', () => {
    state.flyer.copyRedes = generarCopyRedes(state.flyer);
    const ta = $('#fl-copy-redes');
    if (ta) ta.value = state.flyer.copyRedes;
    if (B()?.toast) B().toast('✨ Descripción actualizada');
  });
  $('#fl-btn-copiar')?.addEventListener('click', copiarTextoRedes);
  $('#fl-btn-copiar-top')?.addEventListener('click', copiarTextoRedes);

  $('#fl-btn-descargar')?.addEventListener('click', async () => {
    const cv = $('#fl-canvas-flyer');
    if (!cv) return;
    await renderFlyer(cv, state.flyer, state.assets);
    descargarCanvas(cv, `flyer-${slug(state.flyer.titulo)}-${state.flyer.formato}.png`);
    if (B()?.toast) B().toast('⬇ Flyer descargado en alta resolución');
  });

  // Eventos Tarjetas
  document.querySelectorAll('[data-tj-tema]').forEach((b) => b.addEventListener('click', () => {
    state.tarjeta.tema = b.dataset.tjTema;
    sincronizarInputsTarjeta();
    programarRender();
  }));
  const bindTarjeta = (sel, key, parse = (v) => v) => {
    $(sel)?.addEventListener('input', (e) => {
      state.tarjeta[key] = parse(e.target.type === 'checkbox' ? e.target.checked : e.target.value);
      if (key === 'marcasCorte') sincronizarInputsTarjeta();
      programarRender();
    });
  };
  bindTarjeta('#tj-nombre', 'nombre');
  bindTarjeta('#tj-subtitulo', 'subtitulo');
  bindTarjeta('#tj-frase', 'fraseFrente');
  bindTarjeta('#tj-especialidades', 'especialidades');
  bindTarjeta('#tj-whatsapp', 'whatsapp');
  bindTarjeta('#tj-instagram', 'instagram');
  bindTarjeta('#tj-web', 'web');
  bindTarjeta('#tj-horario', 'horario');
  bindTarjeta('#tj-direccion', 'direccion');
  bindTarjeta('#tj-qr-url', 'qrUrl');
  bindTarjeta('#tj-qr-etiqueta', 'qrEtiqueta');
  bindTarjeta('#tj-mostrar-tania', 'mostrarTania', Boolean);
  bindTarjeta('#tj-mostrar-qr', 'mostrarQr', Boolean);
  bindTarjeta('#tj-marcas-corte', 'marcasCorte', Boolean);

  $('#tj-desc-frente')?.addEventListener('click', () => {
    const cv = $('#fl-canvas-frente');
    if (!cv) return;
    renderTarjetaFrente(cv, state.tarjeta, state.assets);
    descargarCanvas(cv, 'tarjeta-tania-sanabria-frente-300dpi.png');
    if (B()?.toast) B().toast('⬇ Tarjeta Frente descargada (300 DPI)');
  });
  $('#tj-desc-dorso')?.addEventListener('click', () => {
    const cv = $('#fl-canvas-dorso');
    if (!cv) return;
    renderTarjetaDorso(cv, state.tarjeta, state.assets);
    descargarCanvas(cv, 'tarjeta-tania-sanabria-dorso-300dpi.png');
    if (B()?.toast) B().toast('⬇ Tarjeta Dorso descargada (300 DPI)');
  });
  $('#tj-desc-a4-frente')?.addEventListener('click', () => {
    const sheet = renderPlanillaA4('frente', state.tarjeta, state.assets);
    descargarCanvas(sheet, 'planilla-A4-tarjetas-frente-x10.png');
    if (B()?.toast) B().toast('🖨 Planilla A4 Frente (×10) descargada');
  });
  $('#tj-desc-a4-dorso')?.addEventListener('click', () => {
    const sheet = renderPlanillaA4('dorso', state.tarjeta, state.assets);
    descargarCanvas(sheet, 'planilla-A4-tarjetas-dorso-x10.png');
    if (B()?.toast) B().toast('🖨 Planilla A4 Dorso (×10) descargada');
  });
}

async function cargar() {
  if (!montado) {
    construirUI();
    montado = true;
  }
  await Promise.all([cargarCatalogo(), cargarAssetsBase()]);
  const selAlb = $('#fl-album-sel');
  if (selAlb) selAlb.innerHTML = opcionesAlbumes();
  sincronizarInputsTarjeta();

  if (!state.flyer.itemId && state.servicios.length) {
    const primero = state.servicios.find((s) => s.categoria !== 'academia') || state.servicios[0];
    await aplicarItem(primero.id);
  } else {
    sincronizarInputsFlyer();
    if (!state.fotosAlbum.length) await cargarFotosDeDestino('');
    programarRender();
  }
}

window.panelFlyers = {
  cargar,
  state,
  TEMAS,
  aplicarItem,
  generarCopyRedes,
  async renderAhora() {
    const base = await cargarAssetsBase();
    state.assets.logo = base.logo;
    state.assets.tania = base.tania;
    state.assets.modelo = base.modelo;
    const cf = $('#fl-canvas-flyer');
    if (cf) await renderFlyer(cf, state.flyer, state.assets);
    const tf = $('#fl-canvas-frente');
    if (tf) renderTarjetaFrente(tf, state.tarjeta, state.assets);
    const td = $('#fl-canvas-dorso');
    if (td) renderTarjetaDorso(td, state.tarjeta, state.assets);
  },
  setModo(m) {
    state.modo = m;
    document.querySelectorAll('[data-fl-modo]').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.flModo === m)));
    if ($('#fl-panel-flyer')) $('#fl-panel-flyer').hidden = m !== 'flyer';
    if ($('#fl-panel-tarjeta')) $('#fl-panel-tarjeta').hidden = m !== 'tarjeta';
  },
  setFlyer(patch) {
    Object.assign(state.flyer, patch);
    sincronizarInputsFlyer();
  },
  setTarjeta(patch) {
    Object.assign(state.tarjeta, patch);
    sincronizarInputsTarjeta();
  },
};
