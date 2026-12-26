/* flyers.js · Creador profesional editable de Flyers para Redes y Tarjetas Imprimibles (/admin/)
 * Reutiliza el logo oro rosado (img/cert/logo.webp), la foto de Tania (img/cert/tania.webp),
 * las fuentes locales (Cinzel, Cormorant Garamond, Montserrat, Great Vibes) y las fotos reales
 * de los álbumes de galería en Supabase (o del catálogo local como respaldo).
 */
import { SUPABASE } from '../js/config.js';
import {
  CATEGORIAS_FLYER,
  CATEGORIAS_META,
  DISENOS_TARJETA,
  categoriaParaItem,
  miniSvgFlyer,
  miniSvgTarjeta,
  renderFlyerConDiseno,
  renderTarjetaFrenteDiseno,
  renderTarjetaDorsoDiseno,
  CAPAS_META,
} from './flyers-disenos.js?v=20261226a';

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

function drawCoverImage(ctx, img, x, y, w, h, fx = 0.5, fy = 0.25, zoom = 1, panX = 0, panY = 0) {
  if (!img || !img.naturalWidth) return;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(w / iw, h / ih) * Math.max(0.5, zoom);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) * fx + panX;
  const dy = y + (h - dh) * fy + panY;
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

// ------------------------------------------------------------------ Renderizador principal de FLYER (10 diseños por categoría)
function getHelpers() {
  return {
    CARD_W, CARD_H, BLEED,
    gradiente, roundRectPath, chamferRectPath, drawCoverImage, drawLogo,
    wrapText, fitTitle, drawFondoTema, drawMarcoExterior, drawQr, drawMarcasCorte,
  };
}

async function renderFlyer(canvas, f, assets, opts = {}) {
  await cargarFuentes();
  const T = TEMAS[f.tema] || TEMAS['editorial-marfil'];
  return renderFlyerConDiseno(canvas, f, assets, T, getHelpers(), opts);
}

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

function renderTarjetaFrente(canvas, t, assets, opts = {}) {
  const T = TEMAS[t.tema] || TEMAS['editorial-marfil'];
  renderTarjetaFrenteDiseno(canvas, t, assets, T, getHelpers(), opts);
}

function renderTarjetaDorso(canvas, t, assets, opts = {}) {
  const T = TEMAS[t.tema] || TEMAS['editorial-marfil'];
  renderTarjetaDorsoDiseno(canvas, t, assets, T, getHelpers(), opts);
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

// ------------------------------------------------------------------ Estado y UI del Módulo (App móvil)
function crearCapasDefecto() {
  return {
    logo: { dx: 0, dy: 0, scale: 1 },
    titulo: { dx: 0, dy: 0, scale: 1 },
    detalles: { dx: 0, dy: 0, scale: 1 },
    foto: { dx: 0, dy: 0, scale: 1 },
    tania: { dx: 0, dy: 0, scale: 1 },
  };
}

const state = {
  modo: 'flyer', // 'flyer' | 'tarjeta'
  tabFlyer: 'disenos', // 'disenos' | 'fotos' | 'textos' | 'ajustar' | 'exportar'
  tabTarjeta: 'disenos', // 'disenos' | 'datos' | 'estilo' | 'exportar'
  filtroDiseno: 'todos', // 'todos' | 'vogue' | 'clasicos'
  vistaTarjeta: 'frente', // 'frente' | 'dorso' | 'ambos'
  capaActiva: null, // 'logo' | 'titulo' | 'detalles' | 'foto' | 'tania' | null
  hitBoxes: {},
  servicios: [],
  albumes: [],
  fotosAlbum: [],
  albumSeleccionado: '',
  assets: { logo: null, tania: null, modelo: null, fotoPrincipal: null, fotoTaniaCustom: null },
  flyer: {
    tipo: 'servicio',
    itemId: '',
    formato: 'post', // 'post' | 'historia'
    categoria: 'social',
    layout: 'vogue_masthead',
    tema: 'bordo-dorado',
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
    capas: crearCapasDefecto(),
  },
  tarjeta: {
    layout: 'clasica',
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

function ensureCapa(id) {
  if (!state.flyer.capas) state.flyer.capas = crearCapasDefecto();
  if (!state.flyer.capas[id]) state.flyer.capas[id] = { dx: 0, dy: 0, scale: 1 };
  return state.flyer.capas[id];
}

function clampScale(s) {
  return Math.max(0.5, Math.min(2.2, Math.round(Number(s || 1) * 100) / 100));
}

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
      if (cv) {
        state.hitBoxes = await renderFlyer(cv, state.flyer, state.assets, {
          interactive: true,
          capaActiva: state.capaActiva,
        });
      }
      actualizarBarraEstado();
    } else {
      const cf = $('#fl-canvas-frente');
      const cd = $('#fl-canvas-dorso');
      if (cf) renderTarjetaFrente(cf, state.tarjeta, state.assets);
      if (cd) renderTarjetaDorso(cd, state.tarjeta, state.assets);
      actualizarBarraEstado();
    }
  });
}

async function renderFlyerLimpioParaExportar() {
  const base = await cargarAssetsBase();
  state.assets.logo = base.logo;
  state.assets.tania = base.tania;
  state.assets.modelo = base.modelo;
  const off = document.createElement('canvas');
  await renderFlyer(off, state.flyer, state.assets, { interactive: false, capaActiva: null });
  return off;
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
      if (!lista.length && esServ && fallbackItem) {
        const alb = albumParaItem(fallbackItem);
        const { data: d2 } = await base.sb.from('fotos').select('id,origen,ruta,anchos,formato,alt').eq('album_id', alb).order('orden').order('creado').limit(40);
        if (Array.isArray(d2)) {
          for (const f of d2) pushFoto(String(f.id), urlFotoAlta(f), urlFotoThumb(f), f.alt);
        }
      }
    } catch { /* fallback local */ }
  }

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
    cont.innerHTML = '<span class="fl-galeria-vacia">No hay fotos en este álbum. Elegí otro álbum o subí una foto propia.</span>';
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
  state.flyer.categoria = categoriaParaItem(item);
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

function htmlCategoriasFlyer(actual) {
  return Object.values(CATEGORIAS_META).map((c) => `
    <button type="button" class="fl-cat-btn" data-fl-cat="${c.id}" aria-pressed="${actual === c.id}">${esc(c.nombre)}</button>
  `).join('');
}

function htmlDisenosFlyer(categoria, layoutActual, filtro = 'todos') {
  const lista = CATEGORIAS_FLYER[categoria] || CATEGORIAS_FLYER.social;
  const filtrada = filtro === 'vogue'
    ? lista.filter((d) => d.vogue)
    : filtro === 'clasicos'
      ? lista.filter((d) => !d.nuevo)
      : lista;
  return filtrada.map((d) => {
    const sw = (TEMAS[d.tema] || TEMAS['editorial-marfil']).swatch;
    return `
      <button type="button" class="fl-diseno-btn${d.vogue ? ' is-vogue' : ''}" data-fl-layout="${d.layout}" data-fl-dtema="${d.tema}" aria-pressed="${layoutActual === d.layout}">
        <span class="fl-diseno-top">
          <span class="fl-diseno-num">${d.num}</span>
          ${d.nuevo ? '<span class="fl-vogue-tag">VOGUE</span>' : `<span class="fl-diseno-dot" style="background:${sw}"></span>`}
        </span>
        <span class="fl-diseno-ico">${miniSvgFlyer(d.layout)}</span>
        <span class="fl-diseno-nom">${esc(d.nombre)}</span>
      </button>
    `;
  }).join('');
}

function htmlDisenosTarjeta(layoutActual) {
  return DISENOS_TARJETA.map((d) => `
    <button type="button" class="fl-diseno-btn fl-diseno-tj" data-tj-layout="${d.id}" aria-pressed="${layoutActual === d.id}">
      <span class="fl-diseno-num">${d.num}</span>
      <span class="fl-diseno-ico">${miniSvgTarjeta(d.id)}</span>
      <span class="fl-diseno-nom">${esc(d.nombre)}</span>
    </button>
  `).join('');
}

function htmlCapasPills(activa) {
  return CAPAS_META.map((c) => `
    <button type="button" class="fl-capa-btn" data-fl-capa="${c.id}" aria-pressed="${activa === c.id}">${esc(c.corto)}</button>
  `).join('');
}

function actualizarBarraEstado() {
  const hint = $('#fl-stage-hint');
  const quick = $('#fl-stage-quick');
  if (!hint || !quick) return;
  if (state.modo === 'tarjeta') {
    const dim = state.tarjeta.marcasCorte ? '1050×600 px + 3 mm corte · 300 DPI' : '1050×600 px · 9×5 cm · 300 DPI';
    hint.innerHTML = `<strong>Tarjetas 9×5 cm</strong> · ${dim}`;
    quick.innerHTML = '';
    return;
  }
  const dim = state.flyer.formato === 'historia' ? '1080×1920' : '1080×1350';
  if (state.capaActiva) {
    const meta = CAPAS_META.find((c) => c.id === state.capaActiva);
    const c = ensureCapa(state.capaActiva);
    hint.innerHTML = `<strong>${esc(meta ? meta.corto : state.capaActiva)}</strong> · ${Math.round(c.scale * 100)}% · Arrastrá o pellizcá`;
    quick.innerHTML = '<button type="button" class="fl-chip-btn" id="fl-quick-reset">↺</button><button type="button" class="fl-chip-btn" id="fl-quick-done">Listo</button>';
  } else {
    hint.innerHTML = `Tocá el logo, título o foto para mover · <strong>${dim}</strong>`;
    quick.innerHTML = '';
  }
}

function sincronizarControlesCapa() {
  const id = state.capaActiva || 'logo';
  const c = ensureCapa(id);
  document.querySelectorAll('[data-fl-capa]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.flCapa === state.capaActiva));
  });
  const meta = CAPAS_META.find((x) => x.id === id);
  const lbl = $('#fl-capa-nombre');
  if (lbl) lbl.textContent = state.capaActiva ? (meta ? meta.nombre : id) : 'Tocá una capa arriba o en el diseño';
  const rng = $('#fl-capa-scale');
  const val = $('#fl-capa-scale-val');
  if (rng) rng.value = String(Math.round(c.scale * 100));
  if (val) val.textContent = `${Math.round(c.scale * 100)}%`;
  const pos = $('#fl-capa-pos');
  if (pos) pos.textContent = `Posición X: ${Math.round(c.dx)} · Y: ${Math.round(c.dy)}`;
}

function setCapaActiva(id, abrirTab = false) {
  state.capaActiva = id || null;
  if (abrirTab && id && state.modo === 'flyer') {
    setTabFlyer('ajustar');
  }
  sincronizarControlesCapa();
  programarRender();
}

function setTabFlyer(tab) {
  state.tabFlyer = tab;
  document.querySelectorAll('[data-fl-tab]').forEach((b) => {
    b.setAttribute('aria-selected', String(b.dataset.flTab === tab));
  });
  document.querySelectorAll('[data-fl-pane]').forEach((p) => {
    p.hidden = p.dataset.flPane !== tab;
  });
  const body = $('#fl-dock-body');
  if (body) body.scrollTop = 0;
}

function setTabTarjeta(tab) {
  state.tabTarjeta = tab;
  document.querySelectorAll('[data-tj-tab]').forEach((b) => {
    b.setAttribute('aria-selected', String(b.dataset.tjTab === tab));
  });
  document.querySelectorAll('[data-tj-pane]').forEach((p) => {
    p.hidden = p.dataset.tjPane !== tab;
  });
  const body = $('#fl-dock-body');
  if (body) body.scrollTop = 0;
}

function aplicarVistaTarjeta() {
  const sf = $('#fl-slot-frente');
  const sd = $('#fl-slot-dorso');
  if (sf) sf.hidden = state.vistaTarjeta === 'dorso';
  if (sd) sd.hidden = state.vistaTarjeta === 'frente';
  document.querySelectorAll('[data-tj-vista]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.tjVista === state.vistaTarjeta));
  });
}

function setModo(m) {
  state.modo = m;
  document.querySelectorAll('[data-fl-modo]').forEach((x) => {
    x.setAttribute('aria-selected', String(x.dataset.flModo === m));
  });
  const esFlyer = m === 'flyer';
  if ($('#fl-stage-flyer')) $('#fl-stage-flyer').hidden = !esFlyer;
  if ($('#fl-stage-tarjeta')) $('#fl-stage-tarjeta').hidden = esFlyer;
  if ($('#fl-tools-flyer')) $('#fl-tools-flyer').hidden = !esFlyer;
  if ($('#fl-tools-tarjeta')) $('#fl-tools-tarjeta').hidden = esFlyer;
  if ($('#fl-panes-flyer')) $('#fl-panes-flyer').hidden = !esFlyer;
  if ($('#fl-panes-tarjeta')) $('#fl-panes-tarjeta').hidden = esFlyer;
  if ($('#fl-tabs-flyer')) $('#fl-tabs-flyer').hidden = !esFlyer;
  if ($('#fl-tabs-tarjeta')) $('#fl-tabs-tarjeta').hidden = esFlyer;
  if (!esFlyer) aplicarVistaTarjeta();
  programarRender();
}

function construirUI() {
  const root = $('#flyers-contenido');
  if (!root) return;
  root.innerHTML = `
    <div class="fl-app" id="fl-app">
      <!-- ==================== VISTA PREVIA FIJA ARRIBA ==================== -->
      <div class="fl-stage">
        <div class="fl-topbar">
          <div class="fl-modo" role="tablist" aria-label="Tipo de diseño">
            <button type="button" role="tab" data-fl-modo="flyer" aria-selected="true">✨ Flyers</button>
            <button type="button" role="tab" data-fl-modo="tarjeta" aria-selected="false">🪪 Tarjetas</button>
          </div>
          <div class="fl-top-tools" id="fl-tools-flyer">
            <div class="fl-mini-seg" role="group" aria-label="Formato del flyer">
              <button type="button" data-fl-formato="post" aria-pressed="true">4:5</button>
              <button type="button" data-fl-formato="historia" aria-pressed="false">9:16</button>
            </div>
            <button type="button" class="fl-top-dl" id="fl-top-descargar" title="Descargar PNG">⬇ PNG</button>
          </div>
          <div class="fl-top-tools" id="fl-tools-tarjeta" hidden>
            <div class="fl-mini-seg" role="group" aria-label="Cara de tarjeta">
              <button type="button" data-tj-vista="frente" aria-pressed="true">Frente</button>
              <button type="button" data-tj-vista="dorso" aria-pressed="false">Dorso</button>
              <button type="button" data-tj-vista="ambos" aria-pressed="false">Ambos</button>
            </div>
            <button type="button" class="fl-top-dl" id="tj-top-descargar" title="Descargar Frente PNG">⬇ PNG</button>
          </div>
        </div>

        <div class="fl-stage-canvas" id="fl-stage-flyer">
          <canvas id="fl-canvas-flyer" width="1080" height="1350"></canvas>
        </div>

        <div class="fl-stage-canvas" id="fl-stage-tarjeta" hidden>
          <div class="fl-tarjetas-stage">
            <div class="fl-tarjeta-slot" id="fl-slot-frente">
              <span class="fl-tarjeta-slot-label">Frente</span>
              <canvas id="fl-canvas-frente" width="1122" height="672"></canvas>
            </div>
            <div class="fl-tarjeta-slot" id="fl-slot-dorso" hidden>
              <span class="fl-tarjeta-slot-label">Dorso</span>
              <canvas id="fl-canvas-dorso" width="1122" height="672"></canvas>
            </div>
          </div>
        </div>

        <div class="fl-stage-bar">
          <span class="fl-stage-hint" id="fl-stage-hint">Tocá el logo, título o foto para mover</span>
          <span class="fl-stage-quick" id="fl-stage-quick"></span>
        </div>
      </div>

      <!-- ==================== PANEL INFERIOR CON SCROLL + PESTAÑAS ==================== -->
      <div class="fl-dock">
        <div class="fl-dock-body" id="fl-dock-body">

          <!-- ========== PESTAÑAS DE FLYER ========== -->
          <div id="fl-panes-flyer">
            <!-- 1. DISEÑOS -->
            <div class="fl-pane" data-fl-pane="disenos">
              <div class="fl-card">
                <div class="fl-sec-head">
                  <p class="fl-sec-title">20 Diseños por categoría</p>
                  <div class="fl-hscroll" role="group" aria-label="Filtrar estilo">
                    <button type="button" class="fl-filtro-btn" data-fl-filtro="todos" aria-pressed="true">Todos (20)</button>
                    <button type="button" class="fl-filtro-btn" data-fl-filtro="vogue" aria-pressed="false">★ Estilo Vogue (11)</button>
                    <button type="button" class="fl-filtro-btn" data-fl-filtro="clasicos" aria-pressed="false">Clásicos (10)</button>
                  </div>
                </div>
                <div class="fl-hscroll" id="fl-cats-flyer">${htmlCategoriasFlyer(state.flyer.categoria)}</div>
                <div class="fl-disenos-strip" id="fl-disenos-flyer">${htmlDisenosFlyer(state.flyer.categoria, state.flyer.layout, state.filtroDiseno)}</div>
              </div>

              <div class="fl-card">
                <p class="fl-sec-title">Paleta de colores</p>
                <div class="fl-temas" id="fl-temas-flyer">${htmlTemas(state.flyer.tema, 'fl-tema')}</div>
              </div>

              <div class="fl-card">
                <p class="fl-sec-title">Cargar datos de un servicio o curso</p>
                <div class="fl-seg" role="group" aria-label="Tipo de contenido">
                  <button type="button" data-fl-tipo="servicio" aria-pressed="true">💄 Servicio</button>
                  <button type="button" data-fl-tipo="curso" aria-pressed="false">🎓 Curso</button>
                </div>
                <div class="fl-campo">
                  <select id="fl-item-sel" aria-label="Elegir servicio o curso"></select>
                </div>
              </div>
            </div>

            <!-- 2. FOTOS -->
            <div class="fl-pane" data-fl-pane="fotos" hidden>
              <div class="fl-card">
                <p class="fl-sec-title">Foto principal (galería o propia)</p>
                <div class="fl-campo">
                  <select id="fl-album-sel" aria-label="Álbum de fotos"></select>
                </div>
                <div class="fl-galeria-strip" id="fl-galeria-strip"></div>
                <div class="fl-upload-row">
                  <label class="fl-upload-btn">📷 Subir foto propia<input type="file" id="fl-subir-foto" accept="image/*"></label>
                  <label class="fl-upload-btn">👩 Cambiar foto de Tania<input type="file" id="fl-subir-tania" accept="image/*"></label>
                </div>
              </div>

              <div class="fl-card">
                <p class="fl-sec-title">Encuadre y visibilidad</p>
                <div class="fl-grid-2">
                  <div class="fl-campo">
                    <label for="fl-foto-fy">Encuadre vertical</label>
                    <input type="range" id="fl-foto-fy" min="0" max="100" value="25">
                  </div>
                  <div class="fl-campo">
                    <label for="fl-foto-zoom">Zoom foto</label>
                    <input type="range" id="fl-foto-zoom" min="100" max="180" value="100">
                  </div>
                </div>
                <div class="fl-checks">
                  <label class="fl-check"><input type="checkbox" id="fl-mostrar-logo" checked> Logo de Tania</label>
                  <label class="fl-check"><input type="checkbox" id="fl-mostrar-tania" checked> Foto de Tania</label>
                </div>
                <div class="fl-campo">
                  <label for="fl-etiqueta-tania">Texto bajo la foto de Tania</label>
                  <input type="text" id="fl-etiqueta-tania" placeholder="Ej. Prof. Tania Sanabria">
                </div>
              </div>
            </div>

            <!-- 3. TEXTOS -->
            <div class="fl-pane" data-fl-pane="textos" hidden>
              <div class="fl-card">
                <p class="fl-sec-title">Textos principales</p>
                <div class="fl-campo">
                  <label for="fl-etiqueta">Etiqueta / Banda superior</label>
                  <input type="text" id="fl-etiqueta">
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
              </div>

              <div class="fl-card">
                <p class="fl-sec-title">Precio, botón y contacto</p>
                <div class="fl-grid-2">
                  <div class="fl-campo">
                    <label for="fl-precio">Precio / Inversión</label>
                    <input type="text" id="fl-precio" placeholder="Ej. Gs. 250.000">
                  </div>
                  <div class="fl-campo">
                    <label for="fl-sena">Seña / Pago</label>
                    <input type="text" id="fl-sena" placeholder="Ej. Seña: Gs. 100.000">
                  </div>
                </div>
                <div class="fl-grid-2">
                  <div class="fl-campo">
                    <label for="fl-modalidad">Modalidad / Cupos</label>
                    <input type="text" id="fl-modalidad">
                  </div>
                  <div class="fl-campo">
                    <label for="fl-cta">Botón CTA</label>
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
            </div>

            <!-- 4. AJUSTAR (MOVER Y AGRANDAR CON LOS DEDOS O CONTROLES) -->
            <div class="fl-pane" data-fl-pane="ajustar" hidden>
              <div class="fl-card">
                <div class="fl-sec-head">
                  <p class="fl-sec-title">Elegí la capa a mover o agrandar</p>
                  <span class="fl-pos-readout" id="fl-capa-nombre">Tocá una capa arriba o en el diseño</span>
                </div>
                <div class="fl-capas-pills" id="fl-capas-pills">${htmlCapasPills(state.capaActiva)}</div>
              </div>

              <div class="fl-card">
                <p class="fl-sec-title">Tamaño (50% – 220%) · también pellizcá con 2 dedos</p>
                <div class="fl-scale-row">
                  <button type="button" class="fl-step-btn" id="fl-scale-menos" aria-label="Achicar">−</button>
                  <div class="fl-campo" style="flex:1">
                    <input type="range" id="fl-capa-scale" min="50" max="220" step="2" value="100" aria-label="Tamaño de la capa">
                  </div>
                  <button type="button" class="fl-step-btn" id="fl-scale-mas" aria-label="Agrandar">+</button>
                  <span class="fl-scale-val" id="fl-capa-scale-val">100%</span>
                </div>

                <div class="fl-nudge-row">
                  <span class="fl-pos-readout" id="fl-capa-pos">Posición X: 0 · Y: 0</span>
                  <div class="fl-nudge-pad" role="group" aria-label="Mover capa">
                    <button type="button" class="fl-nudge-btn" data-nudge="-18,0" aria-label="Mover izquierda">←</button>
                    <button type="button" class="fl-nudge-btn" data-nudge="0,-18" aria-label="Mover arriba">↑</button>
                    <button type="button" class="fl-nudge-btn" data-nudge="0,18" aria-label="Mover abajo">↓</button>
                    <button type="button" class="fl-nudge-btn" data-nudge="18,0" aria-label="Mover derecha">→</button>
                  </div>
                </div>

                <div class="fl-reset-row">
                  <button type="button" class="btn btn-borde" id="fl-reset-capa">↺ Restablecer posición</button>
                  <button type="button" class="btn btn-borde" id="fl-reset-todo">↺ Restablecer todo</button>
                </div>
              </div>
            </div>

            <!-- 5. EXPORTAR -->
            <div class="fl-pane" data-fl-pane="exportar" hidden>
              <div class="fl-card">
                <p class="fl-sec-title">Descargar Flyer en Alta Resolución</p>
                <div class="fl-seg" role="group" aria-label="Formato de exportación">
                  <button type="button" data-fl-formato="post" aria-pressed="true">📱 Post 4:5 (1080×1350)</button>
                  <button type="button" data-fl-formato="historia" aria-pressed="false">📲 Historia 9:16 (1080×1920)</button>
                </div>
                <div class="fl-acciones">
                  <button type="button" class="btn fl-btn-oro" id="fl-btn-descargar">⬇ Descargar Flyer PNG (Alta calidad)</button>
                </div>
              </div>

              <div class="fl-card">
                <p class="fl-sec-title">Descripción y Hashtags para redes</p>
                <div class="fl-copy-box">
                  <textarea id="fl-copy-redes" rows="6"></textarea>
                  <div class="fl-copy-actions">
                    <button type="button" class="btn btn-principal" id="fl-btn-copiar">📋 Copiar texto</button>
                    <button type="button" class="btn btn-borde" id="fl-btn-regenerar-copy">↻ Regenerar</button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- ========== PESTAÑAS DE TARJETA ========== -->
          <div id="fl-panes-tarjeta" hidden>
            <!-- 1. DISEÑOS TARJETA -->
            <div class="fl-pane" data-tj-pane="disenos">
              <div class="fl-card">
                <p class="fl-sec-title">6 Modelos de Tarjeta (9 × 5 cm)</p>
                <div class="fl-disenos-strip" id="fl-disenos-tarjeta">${htmlDisenosTarjeta(state.tarjeta.layout)}</div>
              </div>
              <div class="fl-card">
                <p class="fl-sec-title">Paleta de colores</p>
                <div class="fl-temas" id="fl-temas-tarjeta">${htmlTemas(state.tarjeta.tema, 'tj-tema')}</div>
              </div>
            </div>

            <!-- 2. DATOS TARJETA -->
            <div class="fl-pane" data-tj-pane="datos" hidden>
              <div class="fl-card">
                <p class="fl-sec-title">Datos del Frente</p>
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

              <div class="fl-card">
                <p class="fl-sec-title">Datos del Dorso y Código QR</p>
                <div class="fl-campo">
                  <label for="tj-especialidades">Especialidades (una por línea)</label>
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
                    <label for="tj-web">Sitio web</label>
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
                    <label for="tj-qr-url">Enlace del QR</label>
                    <input type="url" id="tj-qr-url">
                  </div>
                  <div class="fl-campo">
                    <label for="tj-qr-etiqueta">Texto bajo el QR</label>
                    <input type="text" id="tj-qr-etiqueta">
                  </div>
                </div>
              </div>
            </div>

            <!-- 3. ESTILO TARJETA -->
            <div class="fl-pane" data-tj-pane="estilo" hidden>
              <div class="fl-card">
                <p class="fl-sec-title">Elementos visibles e imprenta</p>
                <div class="fl-checks">
                  <label class="fl-check"><input type="checkbox" id="tj-mostrar-tania" checked> Foto sutil de Tania (frente)</label>
                  <label class="fl-check"><input type="checkbox" id="tj-mostrar-qr" checked> Código QR al sitio web (dorso)</label>
                  <label class="fl-check"><input type="checkbox" id="tj-marcas-corte" checked> Marcas de corte 3 mm (imprenta)</label>
                </div>
                <div class="fl-upload-row">
                  <label class="fl-upload-btn">👩 Cambiar foto de Tania<input type="file" id="tj-subir-tania" accept="image/*"></label>
                </div>
              </div>
            </div>

            <!-- 4. EXPORTAR TARJETA -->
            <div class="fl-pane" data-tj-pane="exportar" hidden>
              <div class="fl-card">
                <p class="fl-sec-title">Descargar Tarjetas (300 DPI · Imprenta)</p>
                <div class="fl-acciones dos">
                  <button type="button" class="btn fl-btn-oro" id="tj-desc-frente">⬇ Frente PNG</button>
                  <button type="button" class="btn fl-btn-oro" id="tj-desc-dorso">⬇ Dorso PNG</button>
                  <button type="button" class="btn fl-btn-oscuro" id="tj-desc-a4-frente">🖨 Planilla A4 Frente (×10)</button>
                  <button type="button" class="btn fl-btn-oscuro" id="tj-desc-a4-dorso">🖨 Planilla A4 Dorso (×10)</button>
                </div>
              </div>
            </div>
          </div>

        </div>

        <!-- BARRA DE PESTAÑAS INFERIOR (FLYER) -->
        <nav class="fl-dock-tabs" id="fl-tabs-flyer" role="tablist" aria-label="Herramientas de flyer">
          <button type="button" role="tab" data-fl-tab="disenos" aria-selected="true"><span class="fl-tab-ic" aria-hidden="true">🎨</span>Diseños</button>
          <button type="button" role="tab" data-fl-tab="fotos" aria-selected="false"><span class="fl-tab-ic" aria-hidden="true">🖼️</span>Fotos</button>
          <button type="button" role="tab" data-fl-tab="textos" aria-selected="false"><span class="fl-tab-ic" aria-hidden="true">✍️</span>Textos</button>
          <button type="button" role="tab" data-fl-tab="ajustar" aria-selected="false"><span class="fl-tab-ic" aria-hidden="true">✋</span>Ajustar</button>
          <button type="button" role="tab" data-fl-tab="exportar" aria-selected="false"><span class="fl-tab-ic" aria-hidden="true">⬇</span>Exportar</button>
        </nav>

        <!-- BARRA DE PESTAÑAS INFERIOR (TARJETA) -->
        <nav class="fl-dock-tabs is-tarjeta" id="fl-tabs-tarjeta" role="tablist" aria-label="Herramientas de tarjeta" hidden>
          <button type="button" role="tab" data-tj-tab="disenos" aria-selected="true"><span class="fl-tab-ic" aria-hidden="true">🎨</span>Diseños</button>
          <button type="button" role="tab" data-tj-tab="datos" aria-selected="false"><span class="fl-tab-ic" aria-hidden="true">✍️</span>Datos</button>
          <button type="button" role="tab" data-tj-tab="estilo" aria-selected="false"><span class="fl-tab-ic" aria-hidden="true">✨</span>Estilo</button>
          <button type="button" role="tab" data-tj-tab="exportar" aria-selected="false"><span class="fl-tab-ic" aria-hidden="true">⬇</span>Exportar</button>
        </nav>
      </div>
    </div>
  `;

  enlazarEventos();
  enlazarInteraccionCanvas();
}

function sincronizarInputsFlyer() {
  const f = state.flyer;
  const set = (id, v) => { const el = $(id); if (el) el.value = v ?? ''; };
  set('#fl-etiqueta', f.etiqueta);
  set('#fl-titulo', f.titulo);
  set('#fl-subtitulo', f.subtitulo);
  set('#fl-beneficios', f.beneficios);
  set('#fl-precio', f.precio);
  set('#fl-sena', f.sena);
  set('#fl-modalidad', f.modalidad);
  set('#fl-cta', f.cta);
  set('#fl-whatsapp', f.whatsapp);
  set('#fl-instagram', f.instagram);
  set('#fl-web', f.web);
  set('#fl-ubicacion', f.ubicacion);
  set('#fl-etiqueta-tania', f.etiquetaTania);
  set('#fl-copy-redes', f.copyRedes);
  const fy = $('#fl-foto-fy'); if (fy) fy.value = String(Math.round((f.fotoFy ?? 0.25) * 100));
  const zm = $('#fl-foto-zoom'); if (zm) zm.value = String(Math.round((f.fotoZoom ?? 1) * 100));
  const ml = $('#fl-mostrar-logo'); if (ml) ml.checked = Boolean(f.mostrarLogo);
  const mt = $('#fl-mostrar-tania'); if (mt) mt.checked = Boolean(f.mostrarTania);

  document.querySelectorAll('[data-fl-tipo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.flTipo === f.tipo)));
  document.querySelectorAll('[data-fl-formato]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.flFormato === f.formato)));
  document.querySelectorAll('[data-fl-tema]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.flTema === f.tema)));
  document.querySelectorAll('[data-fl-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.flCat === f.categoria)));
  document.querySelectorAll('[data-fl-filtro]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.flFiltro === state.filtroDiseno)));

  const grid = $('#fl-disenos-flyer');
  if (grid) grid.innerHTML = htmlDisenosFlyer(f.categoria, f.layout, state.filtroDiseno);

  const sel = $('#fl-item-sel');
  if (sel) {
    sel.innerHTML = opcionesServiciosFiltrados(f.tipo);
    if (f.itemId) sel.value = f.itemId;
  }
  sincronizarControlesCapa();
}

function sincronizarInputsTarjeta() {
  const t = state.tarjeta;
  const set = (id, v) => { const el = $(id); if (el) el.value = v ?? ''; };
  set('#tj-nombre', t.nombre);
  set('#tj-subtitulo', t.subtitulo);
  set('#tj-frase', t.fraseFrente);
  set('#tj-especialidades', t.especialidades);
  set('#tj-whatsapp', t.whatsapp);
  set('#tj-instagram', t.instagram);
  set('#tj-web', t.web);
  set('#tj-direccion', t.direccion);
  set('#tj-horario', t.horario);
  set('#tj-qr-url', t.qrUrl);
  set('#tj-qr-etiqueta', t.qrEtiqueta);
  const mt = $('#tj-mostrar-tania'); if (mt) mt.checked = Boolean(t.mostrarTania);
  const mq = $('#tj-mostrar-qr'); if (mq) mq.checked = Boolean(t.mostrarQr);
  const mc = $('#tj-marcas-corte'); if (mc) mc.checked = Boolean(t.marcasCorte);
  document.querySelectorAll('[data-tj-tema]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tjTema === t.tema)));
  document.querySelectorAll('[data-tj-layout]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tjLayout === t.layout)));
}

// ------------------------------------------------------------------ Interacción directa (arrastrar + pellizcar)
function puntoEnCanvas(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return { x: 0, y: 0, sx: 1, sy: 1 };
  const sx = canvas.width / rect.width;
  const sy = canvas.height / rect.height;
  return {
    x: (clientX - rect.left) * sx,
    y: (clientY - rect.top) * sy,
    sx,
    sy,
  };
}

function hitTestCapa(x, y) {
  const orden = ['logo', 'tania', 'titulo', 'detalles', 'foto'];
  for (const id of orden) {
    const b = state.hitBoxes && state.hitBoxes[id];
    if (!b) continue;
    const pad = id === 'logo' || id === 'tania' ? 18 : 10;
    if (x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad) {
      return id;
    }
  }
  return null;
}

function enlazarInteraccionCanvas() {
  const cv = $('#fl-canvas-flyer');
  if (!cv) return;

  // --- Touch (1 dedo arrastre + 2 dedos pellizco) ---
  let touchState = null;

  cv.addEventListener('touchstart', (e) => {
    if (state.modo !== 'flyer') return;
    if (e.touches.length === 1) {
      const t0 = e.touches[0];
      const pt = puntoEnCanvas(cv, t0.clientX, t0.clientY);
      const hit = hitTestCapa(pt.x, pt.y);
      if (hit) {
        state.capaActiva = hit;
        sincronizarControlesCapa();
        const c = ensureCapa(hit);
        touchState = {
          mode: 'drag',
          capa: hit,
          startX: t0.clientX,
          startY: t0.clientY,
          origDx: c.dx,
          origDy: c.dy,
          sx: pt.sx,
          sy: pt.sy,
        };
        cv.classList.add('dragging');
        programarRender();
      } else {
        state.capaActiva = null;
        touchState = null;
        sincronizarControlesCapa();
        programarRender();
      }
      e.preventDefault();
    } else if (e.touches.length === 2) {
      const a = e.touches[0];
      const b = e.touches[1];
      const midX = (a.clientX + b.clientX) / 2;
      const midY = (a.clientY + b.clientY) / 2;
      const pt = puntoEnCanvas(cv, midX, midY);
      const target = state.capaActiva || hitTestCapa(pt.x, pt.y) || 'logo';
      state.capaActiva = target;
      sincronizarControlesCapa();
      const c = ensureCapa(target);
      const dist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) || 1;
      touchState = {
        mode: 'pinch',
        capa: target,
        startDist: dist,
        origScale: c.scale,
        startMidX: midX,
        startMidY: midY,
        origDx: c.dx,
        origDy: c.dy,
        sx: pt.sx,
        sy: pt.sy,
      };
      e.preventDefault();
    }
  }, { passive: false });

  cv.addEventListener('touchmove', (e) => {
    if (!touchState || state.modo !== 'flyer') return;
    if (touchState.mode === 'drag' && e.touches.length === 1) {
      const t0 = e.touches[0];
      const c = ensureCapa(touchState.capa);
      c.dx = Math.round(touchState.origDx + (t0.clientX - touchState.startX) * touchState.sx);
      c.dy = Math.round(touchState.origDy + (t0.clientY - touchState.startY) * touchState.sy);
      sincronizarControlesCapa();
      programarRender();
      e.preventDefault();
    } else if (e.touches.length === 2) {
      const a = e.touches[0];
      const b = e.touches[1];
      const dist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) || 1;
      const midX = (a.clientX + b.clientX) / 2;
      const midY = (a.clientY + b.clientY) / 2;
      if (touchState.mode !== 'pinch') {
        const c0 = ensureCapa(touchState.capa);
        touchState = {
          mode: 'pinch',
          capa: touchState.capa,
          startDist: dist,
          origScale: c0.scale,
          startMidX: midX,
          startMidY: midY,
          origDx: c0.dx,
          origDy: c0.dy,
          sx: touchState.sx,
          sy: touchState.sy,
        };
      }
      const c = ensureCapa(touchState.capa);
      c.scale = clampScale(touchState.origScale * (dist / touchState.startDist));
      c.dx = Math.round(touchState.origDx + (midX - touchState.startMidX) * touchState.sx);
      c.dy = Math.round(touchState.origDy + (midY - touchState.startMidY) * touchState.sy);
      sincronizarControlesCapa();
      programarRender();
      e.preventDefault();
    }
  }, { passive: false });

  cv.addEventListener('touchend', (e) => {
    if (e.touches.length === 0) {
      touchState = null;
      cv.classList.remove('dragging');
    }
  });

  // --- Mouse (PC) ---
  let mouseDrag = null;
  cv.addEventListener('mousedown', (e) => {
    if (state.modo !== 'flyer' || e.button !== 0) return;
    const pt = puntoEnCanvas(cv, e.clientX, e.clientY);
    const hit = hitTestCapa(pt.x, pt.y);
    if (hit) {
      state.capaActiva = hit;
      sincronizarControlesCapa();
      const c = ensureCapa(hit);
      mouseDrag = {
        capa: hit,
        startX: e.clientX,
        startY: e.clientY,
        origDx: c.dx,
        origDy: c.dy,
        sx: pt.sx,
        sy: pt.sy,
      };
      cv.classList.add('dragging');
      programarRender();
    } else {
      state.capaActiva = null;
      mouseDrag = null;
      sincronizarControlesCapa();
      programarRender();
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (!mouseDrag) return;
    const c = ensureCapa(mouseDrag.capa);
    c.dx = Math.round(mouseDrag.origDx + (e.clientX - mouseDrag.startX) * mouseDrag.sx);
    c.dy = Math.round(mouseDrag.origDy + (e.clientY - mouseDrag.startY) * mouseDrag.sy);
    sincronizarControlesCapa();
    programarRender();
  });

  window.addEventListener('mouseup', () => {
    if (!mouseDrag) return;
    mouseDrag = null;
    cv.classList.remove('dragging');
  });

  // Rueda de mouse sobre capa seleccionada para escalar en PC
  cv.addEventListener('wheel', (e) => {
    if (state.modo !== 'flyer' || !state.capaActiva) return;
    e.preventDefault();
    const c = ensureCapa(state.capaActiva);
    const delta = e.deltaY < 0 ? 0.06 : -0.06;
    c.scale = clampScale(c.scale + delta);
    sincronizarControlesCapa();
    programarRender();
  }, { passive: false });
}

function enlazarEventos() {
  // Modo Flyer / Tarjeta
  document.querySelectorAll('[data-fl-modo]').forEach((btn) => {
    btn.addEventListener('click', () => setModo(btn.dataset.flModo));
  });

  // Pestañas inferiores Flyer
  document.querySelectorAll('[data-fl-tab]').forEach((btn) => {
    btn.addEventListener('click', () => setTabFlyer(btn.dataset.flTab));
  });

  // Pestañas inferiores Tarjeta
  document.querySelectorAll('[data-tj-tab]').forEach((btn) => {
    btn.addEventListener('click', () => setTabTarjeta(btn.dataset.tjTab));
  });

  // Vista Frente / Dorso / Ambos en tarjeta
  document.querySelectorAll('[data-tj-vista]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.vistaTarjeta = btn.dataset.tjVista;
      aplicarVistaTarjeta();
      programarRender();
    });
  });

  // Botones rápidos en la barra del stage (reset / listo)
  $('#fl-stage-quick')?.addEventListener('click', (e) => {
    if (e.target.closest('#fl-quick-reset') && state.capaActiva) {
      state.flyer.capas[state.capaActiva] = { dx: 0, dy: 0, scale: 1 };
      sincronizarControlesCapa();
      programarRender();
    } else if (e.target.closest('#fl-quick-done')) {
      setCapaActiva(null);
    }
  });

  // Tipo Servicio / Curso
  document.querySelectorAll('[data-fl-tipo]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.flyer.tipo = btn.dataset.flTipo;
      const sel = $('#fl-item-sel');
      if (sel) {
        sel.innerHTML = opcionesServiciosFiltrados(state.flyer.tipo);
        if (sel.options.length) await aplicarItem(sel.options[0].value);
        else { sincronizarInputsFlyer(); programarRender(); }
      }
    });
  });

  $('#fl-item-sel')?.addEventListener('change', (e) => aplicarItem(e.target.value));

  // Formato Post / Historia (en topbar y en pestaña Exportar)
  document.querySelectorAll('[data-fl-formato]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.flyer.formato = btn.dataset.flFormato;
      document.querySelectorAll('[data-fl-formato]').forEach((x) => {
        x.setAttribute('aria-pressed', String(x.dataset.flFormato === state.flyer.formato));
      });
      programarRender();
    });
  });

  // Filtro Todos / Estilo Vogue / Clásicos
  document.querySelectorAll('[data-fl-filtro]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filtroDiseno = btn.dataset.flFiltro;
      document.querySelectorAll('[data-fl-filtro]').forEach((x) => {
        x.setAttribute('aria-pressed', String(x.dataset.flFiltro === state.filtroDiseno));
      });
      const grid = $('#fl-disenos-flyer');
      if (grid) grid.innerHTML = htmlDisenosFlyer(state.flyer.categoria, state.flyer.layout, state.filtroDiseno);
    });
  });

  // Categoría de flyer
  $('#fl-cats-flyer')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fl-cat]');
    if (!btn) return;
    state.flyer.categoria = btn.dataset.flCat;
    const meta = CATEGORIAS_META[state.flyer.categoria];
    if (meta && meta.temaBase) state.flyer.tema = meta.temaBase;
    document.querySelectorAll('[data-fl-cat]').forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
    document.querySelectorAll('[data-fl-tema]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.flTema === state.flyer.tema)));
    const grid = $('#fl-disenos-flyer');
    if (grid) grid.innerHTML = htmlDisenosFlyer(state.flyer.categoria, state.flyer.layout, state.filtroDiseno);
    programarRender();
  });

  // Elegir uno de los 20 diseños
  $('#fl-disenos-flyer')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fl-layout]');
    if (!btn) return;
    state.flyer.layout = btn.dataset.flLayout;
    if (btn.dataset.flDtema && TEMAS[btn.dataset.flDtema]) {
      state.flyer.tema = btn.dataset.flDtema;
      document.querySelectorAll('[data-fl-tema]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.flTema === state.flyer.tema)));
    }
    document.querySelectorAll('#fl-disenos-flyer [data-fl-layout]').forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
    programarRender();
  });

  // Tema visual Flyer
  $('#fl-temas-flyer')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fl-tema]');
    if (!btn) return;
    state.flyer.tema = btn.dataset.flTema;
    document.querySelectorAll('[data-fl-tema]').forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
    programarRender();
  });

  // Álbum / Galería
  $('#fl-album-sel')?.addEventListener('change', (e) => {
    if (e.target.value) cargarFotosDeDestino(e.target.value);
  });
  $('#fl-galeria-strip')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-foto-url]');
    if (btn) seleccionarFotoUrl(btn.dataset.fotoUrl);
  });

  // Subir fotos propias
  $('#fl-subir-foto')?.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = await cargarImagen(url);
    if (img) {
      state.assets.fotoPrincipal = img;
      state.flyer.fotoUrl = '';
      pintarGaleriaStrip();
      programarRender();
    }
  });
  const handleSubirTania = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = await cargarImagen(url);
    if (img) {
      state.assets.fotoTaniaCustom = img;
      programarRender();
    }
  };
  $('#fl-subir-tania')?.addEventListener('change', handleSubirTania);
  $('#tj-subir-tania')?.addEventListener('change', handleSubirTania);

  // Encuadre foto + checkboxes
  $('#fl-foto-fy')?.addEventListener('input', (e) => { state.flyer.fotoFy = Number(e.target.value) / 100; programarRender(); });
  $('#fl-foto-zoom')?.addEventListener('input', (e) => { state.flyer.fotoZoom = Number(e.target.value) / 100; programarRender(); });
  $('#fl-mostrar-logo')?.addEventListener('change', (e) => { state.flyer.mostrarLogo = e.target.checked; programarRender(); });
  $('#fl-mostrar-tania')?.addEventListener('change', (e) => { state.flyer.mostrarTania = e.target.checked; programarRender(); });

  // Campos de texto del Flyer
  const bindFlyer = (sel, key) => {
    $(sel)?.addEventListener('input', (e) => { state.flyer[key] = e.target.value; programarRender(); });
  };
  bindFlyer('#fl-etiqueta', 'etiqueta');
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
  bindFlyer('#fl-etiqueta-tania', 'etiquetaTania');
  $('#fl-copy-redes')?.addEventListener('input', (e) => { state.flyer.copyRedes = e.target.value; });

  // Controles de pestaña Ajustar (capas)
  $('#fl-capas-pills')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fl-capa]');
    if (!btn) return;
    setCapaActiva(btn.dataset.flCapa);
  });
  $('#fl-capa-scale')?.addEventListener('input', (e) => {
    if (!state.capaActiva) state.capaActiva = 'logo';
    const c = ensureCapa(state.capaActiva);
    c.scale = clampScale(Number(e.target.value) / 100);
    sincronizarControlesCapa();
    programarRender();
  });
  $('#fl-scale-menos')?.addEventListener('click', () => {
    if (!state.capaActiva) state.capaActiva = 'logo';
    const c = ensureCapa(state.capaActiva);
    c.scale = clampScale(c.scale - 0.08);
    sincronizarControlesCapa();
    programarRender();
  });
  $('#fl-scale-mas')?.addEventListener('click', () => {
    if (!state.capaActiva) state.capaActiva = 'logo';
    const c = ensureCapa(state.capaActiva);
    c.scale = clampScale(c.scale + 0.08);
    sincronizarControlesCapa();
    programarRender();
  });
  document.querySelectorAll('[data-nudge]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.capaActiva) state.capaActiva = 'logo';
      const [dx, dy] = btn.dataset.nudge.split(',').map(Number);
      const c = ensureCapa(state.capaActiva);
      c.dx += dx;
      c.dy += dy;
      sincronizarControlesCapa();
      programarRender();
    });
  });
  $('#fl-reset-capa')?.addEventListener('click', () => {
    const id = state.capaActiva || 'logo';
    state.flyer.capas[id] = { dx: 0, dy: 0, scale: 1 };
    sincronizarControlesCapa();
    programarRender();
  });
  $('#fl-reset-todo')?.addEventListener('click', () => {
    state.flyer.capas = crearCapasDefecto();
    sincronizarControlesCapa();
    programarRender();
  });

  // Descargar Flyer PNG limpio (sin marco de selección)
  const descargarFlyer = async () => {
    const clean = await renderFlyerLimpioParaExportar();
    descargarCanvas(clean, `flyer-${slug(state.flyer.titulo)}-${state.flyer.formato}.png`);
    if (B()?.toast) B().toast('✨ Flyer PNG descargado');
  };
  $('#fl-btn-descargar')?.addEventListener('click', descargarFlyer);
  $('#fl-top-descargar')?.addEventListener('click', descargarFlyer);

  // Copy redes
  $('#fl-btn-regenerar-copy')?.addEventListener('click', () => {
    state.flyer.copyRedes = generarCopyRedes(state.flyer);
    const el = $('#fl-copy-redes');
    if (el) el.value = state.flyer.copyRedes;
    if (B()?.toast) B().toast('Descripción regenerada');
  });
  $('#fl-btn-copiar')?.addEventListener('click', async () => {
    const txt = ($('#fl-copy-redes')?.value || state.flyer.copyRedes || '').trim();
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(txt);
      if (B()?.toast) B().toast('📋 Descripción y hashtags copiados');
    } catch {
      const el = $('#fl-copy-redes');
      if (el) { el.select(); document.execCommand('copy'); }
      if (B()?.toast) B().toast('📋 Copiado');
    }
  });

  // Tarjeta: diseño, tema y datos
  $('#fl-disenos-tarjeta')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tj-layout]');
    if (!btn) return;
    state.tarjeta.layout = btn.dataset.tjLayout;
    document.querySelectorAll('#fl-disenos-tarjeta [data-tj-layout]').forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
    programarRender();
  });
  $('#fl-temas-tarjeta')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tj-tema]');
    if (!btn) return;
    state.tarjeta.tema = btn.dataset.tjTema;
    document.querySelectorAll('[data-tj-tema]').forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
    programarRender();
  });
  $('#tj-mostrar-tania')?.addEventListener('change', (e) => { state.tarjeta.mostrarTania = e.target.checked; programarRender(); });
  $('#tj-mostrar-qr')?.addEventListener('change', (e) => { state.tarjeta.mostrarQr = e.target.checked; programarRender(); });
  $('#tj-marcas-corte')?.addEventListener('change', (e) => { state.tarjeta.marcasCorte = e.target.checked; programarRender(); });

  const bindTj = (sel, key) => {
    $(sel)?.addEventListener('input', (e) => { state.tarjeta[key] = e.target.value; programarRender(); });
  };
  bindTj('#tj-nombre', 'nombre');
  bindTj('#tj-subtitulo', 'subtitulo');
  bindTj('#tj-frase', 'fraseFrente');
  bindTj('#tj-especialidades', 'especialidades');
  bindTj('#tj-whatsapp', 'whatsapp');
  bindTj('#tj-instagram', 'instagram');
  bindTj('#tj-web', 'web');
  bindTj('#tj-direccion', 'direccion');
  bindTj('#tj-horario', 'horario');
  bindTj('#tj-qr-url', 'qrUrl');
  bindTj('#tj-qr-etiqueta', 'qrEtiqueta');

  const descFrente = () => {
    const cf = $('#fl-canvas-frente');
    if (!cf) return;
    renderTarjetaFrente(cf, state.tarjeta, state.assets);
    descargarCanvas(cf, 'tarjeta-tania-sanabria-frente-300dpi.png');
    if (B()?.toast) B().toast('🪪 Frente de tarjeta descargado');
  };
  $('#tj-desc-frente')?.addEventListener('click', descFrente);
  $('#tj-top-descargar')?.addEventListener('click', () => {
    if (state.vistaTarjeta === 'dorso') $('#tj-desc-dorso')?.click();
    else descFrente();
  });
  $('#tj-desc-dorso')?.addEventListener('click', () => {
    const cd = $('#fl-canvas-dorso');
    if (!cd) return;
    renderTarjetaDorso(cd, state.tarjeta, state.assets);
    descargarCanvas(cd, 'tarjeta-tania-sanabria-dorso-300dpi.png');
    if (B()?.toast) B().toast('🪪 Dorso de tarjeta descargado');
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
  CATEGORIAS_FLYER,
  DISENOS_TARJETA,
  CAPAS_META,
  aplicarItem,
  generarCopyRedes,
  setModo,
  setTabFlyer,
  setTabTarjeta,
  setCapaActiva,
  async renderAhora(opts = {}) {
    const base = await cargarAssetsBase();
    state.assets.logo = base.logo;
    state.assets.tania = base.tania;
    state.assets.modelo = base.modelo;
    const cf = $('#fl-canvas-flyer');
    if (cf) {
      state.hitBoxes = await renderFlyer(cf, state.flyer, state.assets, {
        interactive: opts.interactive !== false,
        capaActiva: opts.capaActiva !== undefined ? opts.capaActiva : state.capaActiva,
      });
    }
    const tf = $('#fl-canvas-frente');
    if (tf) renderTarjetaFrente(tf, state.tarjeta, state.assets);
    const td = $('#fl-canvas-dorso');
    if (td) renderTarjetaDorso(td, state.tarjeta, state.assets);
    actualizarBarraEstado();
    return state.hitBoxes;
  },
  async exportarFlyerLimpio() {
    return renderFlyerLimpioParaExportar();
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
