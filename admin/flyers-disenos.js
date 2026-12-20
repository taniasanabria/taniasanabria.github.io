/* flyers-disenos.js · 10 composiciones estructurales por categoría (Flyers) + 6 diseños de Tarjetas */

export const LAYOUTS_FLYER = [
  'clasico', 'portada', 'editorial', 'arco', 'duo',
  'minimal', 'diagonal', 'flotante', 'tipografico', 'especial',
];

export const CATEGORIAS_META = {
  social: { id: 'social', nombre: 'Social & Alta Gama', temaBase: 'editorial-marfil' },
  novias: { id: 'novias', nombre: 'Novias & Quince', temaBase: 'novias-champagne' },
  academia: { id: 'academia', nombre: 'Cursos & Academia', temaBase: 'academia-noir' },
  artistico: { id: 'artistico', nombre: 'Artístico & FX', temaBase: 'artistico-fx' },
  eventos: { id: 'eventos', nombre: 'Eventos & Glitter', temaBase: 'eventos-neon' },
  bordo: { id: 'bordo', nombre: 'Bordó Editorial', temaBase: 'bordo-dorado' },
};

const NOMBRES_CAT = {
  social: [
    ['Marco Clásico', 'editorial-marfil'],
    ['Portada Vogue', 'bordo-dorado'],
    ['Editorial Dúo', 'editorial-marfil'],
    ['Arco Glamour', 'novias-champagne'],
    ['Autora & Obra', 'editorial-marfil'],
    ['Galería Minimal', 'editorial-marfil'],
    ['Corte Moderno', 'bordo-dorado'],
    ['Tarjeta Cristal', 'academia-noir'],
    ['Titular Revista', 'editorial-marfil'],
    ['Insignia Studio', 'bordo-dorado'],
  ],
  novias: [
    ['Bridal Clásico', 'novias-champagne'],
    ['Portada Novia', 'novias-champagne'],
    ['Editorial Seda', 'editorial-marfil'],
    ['Arco Nupcial', 'novias-champagne'],
    ['Novia & Tania', 'novias-champagne'],
    ['Perla Minimal', 'editorial-marfil'],
    ['Diagonal Oro', 'novias-champagne'],
    ['Velo Flotante', 'novias-champagne'],
    ['Monograma Real', 'bordo-dorado'],
    ['Filigrana Luxe', 'novias-champagne'],
  ],
  academia: [
    ['Diploma Noir', 'academia-noir'],
    ['Masterclass Full', 'academia-noir'],
    ['Temario 2 Col', 'editorial-marfil'],
    ['Arco Maestro', 'academia-noir'],
    ['Profe & Práctica', 'academia-noir'],
    ['Cátedra Minimal', 'editorial-marfil'],
    ['Diagonal Pro', 'bordo-dorado'],
    ['Ficha Flotante', 'academia-noir'],
    ['Póster Academia', 'academia-noir'],
    ['Sello Certificado', 'academia-noir'],
  ],
  artistico: [
    ['Marco FX', 'artistico-fx'],
    ['Portada Impacto', 'artistico-fx'],
    ['Editorial Arte', 'artistico-fx'],
    ['Arco Fantasía', 'artistico-fx'],
    ['Artista & Obra', 'artistico-fx'],
    ['Galería Dark', 'academia-noir'],
    ['Corte Neón FX', 'artistico-fx'],
    ['Cristal Escena', 'artistico-fx'],
    ['Cartel FX', 'eventos-neon'],
    ['Insignia FX', 'artistico-fx'],
  ],
  eventos: [
    ['VIP Clásico', 'eventos-neon'],
    ['Portada Party', 'eventos-neon'],
    ['Editorial Glam', 'bordo-dorado'],
    ['Arco Destello', 'eventos-neon'],
    ['Show & Tania', 'eventos-neon'],
    ['Glow Minimal', 'academia-noir'],
    ['Diagonal Neón', 'eventos-neon'],
    ['Pase Flotante', 'eventos-neon'],
    ['Cartel Evento', 'eventos-neon'],
    ['Ticket VIP', 'eventos-neon'],
  ],
  bordo: [
    ['Bordó Clásico', 'bordo-dorado'],
    ['Portada Rubí', 'bordo-dorado'],
    ['Editorial Bordó', 'bordo-dorado'],
    ['Arco Dorado', 'bordo-dorado'],
    ['Dúo Studio', 'bordo-dorado'],
    ['Atelier Minimal', 'editorial-marfil'],
    ['Diagonal Bordó', 'bordo-dorado'],
    ['Tarjeta Rubí', 'bordo-dorado'],
    ['Titular Atelier', 'bordo-dorado'],
    ['Insignia Bordó', 'bordo-dorado'],
  ],
};

export const CATEGORIAS_FLYER = Object.fromEntries(
  Object.entries(NOMBRES_CAT).map(([cat, items]) => [
    cat,
    items.map(([nombre, tema], idx) => ({
      id: `${cat}-${String(idx + 1).padStart(2, '0')}`,
      num: String(idx + 1).padStart(2, '0'),
      nombre,
      layout: LAYOUTS_FLYER[idx],
      tema,
    })),
  ])
);

export const DISENOS_TARJETA = [
  { id: 'clasica', num: '01', nombre: 'Clásica Studio' },
  { id: 'editorial', num: '02', nombre: 'Banda Editorial' },
  { id: 'arco', num: '03', nombre: 'Arco Boutique' },
  { id: 'minimal', num: '04', nombre: 'Minimal Galería' },
  { id: 'diagonal', num: '05', nombre: 'Corte Diagonal' },
  { id: 'luxe', num: '06', nombre: 'Insignia Luxe' },
];

export function categoriaParaItem(item) {
  if (!item) return 'social';
  const id = String(item.id || '').toLowerCase();
  const nom = String(item.nombre || '').toLowerCase();
  const cat = String(item.categoria || '').toLowerCase();
  if (id.includes('artistico') || id.includes('fx') || nom.includes('artístico') || nom.includes('artistico') || nom.includes('halloween')) return 'artistico';
  if (cat === 'eventos' || id.includes('neon') || id.includes('glitter') || id.includes('caritas')) return 'eventos';
  if (id.includes('novia') || id.includes('quince') || id.includes('tocado') || nom.includes('novia') || nom.includes('quince')) return 'novias';
  if (cat === 'academia' || id.startsWith('curso-')) return 'academia';
  return 'social';
}

export function categoriaParaTema(temaId) {
  const m = {
    'editorial-marfil': 'social',
    'novias-champagne': 'novias',
    'academia-noir': 'academia',
    'artistico-fx': 'artistico',
    'eventos-neon': 'eventos',
    'bordo-dorado': 'bordo',
  };
  return m[temaId] || 'social';
}

export function miniSvgFlyer(layout) {
  const s = 'stroke="currentColor" fill="none" stroke-width="1.5"';
  const f = 'fill="currentColor" opacity="0.22"';
  const a = 'fill="currentColor" opacity="0.65"';
  const inner = {
    clasico: `<rect x="3" y="3" width="38" height="48" rx="3" ${s}/><rect x="7" y="10" width="30" height="19" rx="2" ${f}/><rect x="11" y="33" width="22" height="3" rx="1" ${a}/><rect x="9" y="39" width="26" height="2" rx="1" opacity="0.4" fill="currentColor"/><rect x="13" y="44" width="18" height="4" rx="2" ${a}/>`,
    portada: `<rect x="2" y="2" width="40" height="50" rx="2" ${f}/><rect x="2" y="30" width="40" height="22" rx="2" fill="currentColor" opacity="0.42"/><rect x="7" y="34" width="30" height="4.5" rx="1" fill="#fff" opacity="0.9"/><rect x="10" y="41" width="24" height="2" rx="1" fill="#fff" opacity="0.7"/><rect x="12" y="46" width="20" height="3.5" rx="1.5" fill="#fff" opacity="0.85"/>`,
    editorial: `<rect x="2" y="2" width="40" height="24" ${f}/><line x1="2" y1="26" x2="42" y2="26" ${s}/><rect x="5" y="30" width="20" height="3.5" rx="1" ${a}/><rect x="5" y="36" width="17" height="11" rx="1" opacity="0.22" fill="currentColor"/><rect x="25" y="36" width="14" height="11" rx="2" ${s}/>`,
    arco: `<rect x="3" y="3" width="38" height="48" rx="2" ${s}/><path d="M11 31 V19 A11 11 0 0 1 33 19 V31 Z" ${f} stroke="currentColor" stroke-width="1.3"/><rect x="10" y="35" width="24" height="3" rx="1" ${a}/><rect x="14" y="41" width="16" height="2" rx="1" opacity="0.45" fill="currentColor"/><rect x="13" y="45" width="18" height="3.5" rx="1.5" ${a}/>`,
    duo: `<rect x="4" y="9" width="21" height="22" rx="2" ${f}/><rect x="27" y="9" width="13" height="22" rx="2" fill="currentColor" opacity="0.38"/><rect x="5" y="35" width="28" height="3.5" rx="1" ${a}/><rect x="5" y="41" width="34" height="2" rx="1" opacity="0.4" fill="currentColor"/><rect x="5" y="45" width="18" height="4" rx="2" ${a}/>`,
    minimal: `<rect x="12" y="12" width="24" height="20" ${s} opacity="0.5"/><rect x="9" y="9" width="24" height="20" ${f}/><rect x="9" y="35" width="26" height="2.8" rx="1" ${a}/><line x1="15" y1="40" x2="29" y2="40" ${s}/><rect x="12" y="44" width="20" height="3.5" rx="1" ${s}/>`,
    diagonal: `<polygon points="2,2 42,2 42,22 2,31" ${f}/><line x1="2" y1="31" x2="42" y2="22" stroke="currentColor" stroke-width="2"/><rect x="6" y="34" width="26" height="3.5" rx="1" ${a}/><rect x="6" y="40" width="20" height="2" rx="1" opacity="0.4" fill="currentColor"/><rect x="6" y="45" width="32" height="4" rx="2" ${a}/>`,
    flotante: `<rect x="2" y="2" width="40" height="50" rx="2" ${f}/><rect x="6" y="17" width="32" height="30" rx="3" fill="#fff" opacity="0.88" stroke="currentColor" stroke-width="1.3"/><rect x="11" y="22" width="22" height="3" rx="1" ${a}/><rect x="10" y="28" width="24" height="2" rx="1" opacity="0.4" fill="currentColor"/><rect x="13" y="39" width="18" height="4" rx="2" ${a}/>`,
    tipografico: `<rect x="5" y="6" width="34" height="5" rx="1" ${a}/><rect x="9" y="13" width="26" height="2" rx="1" opacity="0.45" fill="currentColor"/><rect x="5" y="18" width="34" height="17" rx="2" ${f}/><rect x="5" y="38" width="16" height="10" rx="1" opacity="0.22" fill="currentColor"/><rect x="23" y="38" width="16" height="10" rx="2" ${a}/>`,
    especial: `<polygon points="7,3 41,3 41,47 37,51 3,51 3,7" ${s}/><polygon points="10,10 36,10 36,27 32,31 8,31 8,14" ${f}/><circle cx="35" cy="36" r="5" ${a}/><rect x="7" y="35" width="20" height="3.5" rx="1" ${a}/><rect x="7" y="42" width="26" height="4" rx="2" ${a}/>`,
  };
  return `<svg viewBox="0 0 44 54" aria-hidden="true">${inner[layout] || inner.clasico}</svg>`;
}

export function miniSvgTarjeta(layout) {
  const s = 'stroke="currentColor" fill="none" stroke-width="1.5"';
  const f = 'fill="currentColor" opacity="0.25"';
  const a = 'fill="currentColor" opacity="0.7"';
  const inner = {
    clasica: `<rect x="2" y="2" width="54" height="30" rx="2" ${s}/><rect x="4" y="4" width="16" height="26" ${f}/><rect x="26" y="11" width="24" height="3" rx="1" ${a}/><rect x="29" y="18" width="18" height="2" rx="1" opacity="0.45" fill="currentColor"/>`,
    editorial: `<rect x="2" y="2" width="54" height="30" rx="2" ${s}/><rect x="2" y="2" width="14" height="30" fill="currentColor" opacity="0.45"/><rect x="20" y="10" width="22" height="3.5" rx="1" ${a}/><rect x="20" y="17" width="18" height="2" rx="1" opacity="0.45" fill="currentColor"/>`,
    arco: `<rect x="2" y="2" width="54" height="30" rx="2" ${s}/><path d="M19 30 V15 A10 10 0 0 1 39 15 V30 Z" ${f} stroke="currentColor" stroke-width="1.2"/><rect x="22" y="16" width="14" height="2.5" rx="1" ${a}/>`,
    minimal: `<rect x="2" y="2" width="54" height="30" rx="2" ${s}/><line x1="10" y1="8" x2="48" y2="8" ${s} opacity="0.5"/><rect x="16" y="14" width="26" height="3" rx="1" ${a}/><line x1="10" y1="26" x2="48" y2="26" ${s} opacity="0.5"/>`,
    diagonal: `<rect x="2" y="2" width="54" height="30" rx="2" ${s}/><polygon points="2,2 25,2 17,32 2,32" ${f}/><line x1="25" y1="2" x2="17" y2="32" stroke="currentColor" stroke-width="1.8"/><rect x="26" y="12" width="24" height="3" rx="1" ${a}/>`,
    luxe: `<rect x="2" y="2" width="54" height="30" rx="2" ${s}/><rect x="5" y="5" width="48" height="24" rx="1" ${s} opacity="0.55"/><circle cx="29" cy="12" r="4" ${f}/><rect x="15" y="19" width="28" height="3" rx="1" ${a}/>`,
  };
  return `<svg viewBox="0 0 58 34" aria-hidden="true">${inner[layout] || inner.clasica}</svg>`;
}

// ================================================================== Helpers internos de dibujo
function parseBullets(txt, max = 4) {
  return String(txt || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, max);
}

function drawPill(ctx, text, x, y, bg, ink, font, h = 44, padX = 26, align = 'center', border = null) {
  const txt = String(text || '').trim().toUpperCase();
  if (!txt) return 0;
  ctx.save();
  ctx.font = font;
  const tw = Math.min(ctx.measureText(txt).width, 760);
  const pw = tw + padX * 2;
  const px = align === 'center' ? x - pw / 2 : align === 'right' ? x - pw : x;
  const r = h / 2;
  ctx.beginPath();
  ctx.moveTo(px + r, y);
  ctx.arcTo(px + pw, y, px + pw, y + h, r);
  ctx.arcTo(px + pw, y + h, px, y + h, r);
  ctx.arcTo(px, y + h, px, y, r);
  ctx.arcTo(px, y, px + pw, y, r);
  ctx.closePath();
  if (bg) { ctx.fillStyle = bg; ctx.fill(); }
  if (border) { ctx.strokeStyle = border; ctx.lineWidth = 1.6; ctx.stroke(); }
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, px + pw / 2, y + h / 2 + 1, pw - padX);
  ctx.restore();
  return pw;
}

function drawTaniaCircle(ctx, img, cx, cy, r, T, label, helpers) {
  if (!img || !img.naturalWidth) return;
  const { gradiente, drawCoverImage, roundRectPath } = helpers;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.38)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.fillStyle = gradiente(ctx, cx - r, cy - r, cx + r, cy + r, T.accentGrad);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  drawCoverImage(ctx, img, cx - r, cy - r, r * 2, r * 2, 0.5, 0.14, 1.06);
  ctx.restore();

  if (label && label.trim()) {
    ctx.save();
    ctx.font = '700 15px "FL Montserrat", sans-serif';
    const txt = label.trim();
    const tw = Math.min(ctx.measureText(txt).width, r * 2.5);
    const pw = tw + 24;
    const ph = 28;
    const px = cx - pw / 2;
    const py = cy + r - 12;
    roundRectPath(ctx, px, py, pw, ph, 14);
    ctx.fillStyle = T.badgeBg;
    ctx.fill();
    ctx.strokeStyle = T.accent;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = T.badgeInk;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, cx, py + ph / 2 + 1, pw - 16);
    ctx.restore();
  }
}

function drawCtaButton(ctx, text, x, y, w, h, T, helpers, outline = false) {
  const txt = String(text || 'Reservá tu turno').trim().toUpperCase();
  const { gradiente, roundRectPath } = helpers;
  ctx.save();
  roundRectPath(ctx, x, y, w, h, h / 2);
  if (outline) {
    ctx.strokeStyle = gradiente(ctx, x, y, x + w, y, T.accentGrad);
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = T.ink;
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = gradiente(ctx, x, y, x + w, y + h, T.ctaBg);
    ctx.fill();
    ctx.fillStyle = T.ctaInk;
  }
  ctx.shadowColor = 'transparent';
  ctx.font = '700 20px "FL Montserrat", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, x + w / 2, y + h / 2 + 1, w - 28);
  ctx.restore();
}

function drawFooter(ctx, f, T, W, y, padX = 64, forceLight = false) {
  const ink = forceLight ? '#f7f1e8' : T.muted;
  const accent = forceLight ? '#f0c987' : T.accent;
  const partes = [f.whatsapp, f.instagram, f.web].map((s) => String(s || '').trim()).filter(Boolean);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (partes.length) {
    ctx.font = '600 19px "FL Montserrat", sans-serif';
    ctx.fillStyle = ink;
    ctx.fillText(partes.join('   ·   '), W / 2, y, W - padX * 2);
  }
  if (f.ubicacion && f.ubicacion.trim()) {
    ctx.font = '500 15px "FL Montserrat", sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(f.ubicacion.trim(), W / 2, y + 26, W - padX * 2);
  }
  ctx.restore();
}

function drawBulletsList(ctx, bullets, x, y, maxW, T, opts = {}) {
  const {
    fontSize = 21,
    lineH = 34,
    bullet = '✦',
    align = 'left',
    ink = T.ink,
    accent = T.accent,
    maxLines = 4,
  } = opts;
  const list = bullets.slice(0, maxLines);
  ctx.save();
  ctx.textBaseline = 'top';
  let cy = y;
  for (const b of list) {
    if (align === 'center') {
      ctx.textAlign = 'center';
      ctx.font = `500 ${fontSize}px "FL Montserrat", sans-serif`;
      ctx.fillStyle = ink;
      ctx.fillText(`${bullet}  ${b}`, x, cy, maxW);
    } else {
      ctx.textAlign = 'left';
      ctx.font = `700 ${Math.round(fontSize * 0.85)}px "FL Cinzel", serif`;
      ctx.fillStyle = accent;
      ctx.fillText(bullet, x, cy + 2);
      ctx.font = `500 ${fontSize}px "FL Montserrat", sans-serif`;
      ctx.fillStyle = ink;
      ctx.fillText(b, x + 28, cy, maxW - 32);
    }
    cy += lineH;
  }
  ctx.restore();
  return cy;
}

function drawPhotoBox(ctx, img, x, y, w, h, f, T, helpers, opts = {}) {
  const { radius = 24, chamfer = 0, arch = false, borderW = 2.4, shadow = true } = opts;
  const { gradiente, roundRectPath, chamferRectPath, drawCoverImage } = helpers;
  const trace = () => {
    if (arch) {
      const r = w / 2;
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + r);
      ctx.arc(x + r, y + r, r, Math.PI, 0, false);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
    } else if (chamfer > 0) {
      chamferRectPath(ctx, x, y, w, h, chamfer);
    } else if (radius > 0) {
      roundRectPath(ctx, x, y, w, h, radius);
    } else {
      ctx.beginPath();
      ctx.rect(x, y, w, h);
    }
  };
  ctx.save();
  if (shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
  }
  trace();
  ctx.fillStyle = T.oscuro ? '#1b141a' : '#e9dfd2';
  ctx.fill();
  ctx.restore();

  ctx.save();
  trace();
  ctx.clip();
  if (img && img.naturalWidth) {
    drawCoverImage(ctx, img, x, y, w, h, 0.5, Number(f.fotoFy ?? 0.25), Number(f.fotoZoom ?? 1));
  }
  ctx.restore();

  if (borderW > 0) {
    ctx.save();
    trace();
    ctx.strokeStyle = gradiente(ctx, x, y, x + w, y + h, T.accentGrad);
    ctx.lineWidth = borderW;
    ctx.stroke();
    ctx.restore();
  }
}

function drawPriceRibbon(ctx, f, T, x, y, w, h, helpers, opts = {}) {
  const { roundRectPath, gradiente } = helpers;
  const { darkGlass = false, ctaOutline = false } = opts;
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 20);
  ctx.fillStyle = darkGlass ? 'rgba(14,10,16,0.74)' : T.cardBg;
  ctx.fill();
  ctx.strokeStyle = darkGlass ? 'rgba(240,201,135,0.52)' : T.cardBorder;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  const ctaW = Math.min(310, Math.round(w * 0.37));
  const leftW = w - ctaW - 44;
  const lx = x + 26;
  const ink = darkGlass ? '#ffffff' : T.ink;
  const sub = darkGlass ? '#f3d49b' : T.sub;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const hasPrecio = Boolean(f.precio && f.precio.trim());
  const hasSena = Boolean(f.sena && f.sena.trim());
  const hasMod = Boolean(f.modalidad && f.modalidad.trim());

  if (hasPrecio) {
    ctx.font = '700 32px "FL Cinzel", Georgia, serif';
    ctx.fillStyle = ink;
    ctx.fillText(f.precio.trim(), lx, y + (hasSena || hasMod ? h * 0.34 : h * 0.5), leftW);
  }
  const subLine = [hasSena ? f.sena.trim() : '', hasMod ? f.modalidad.trim() : ''].filter(Boolean).join('  ·  ');
  if (subLine) {
    ctx.font = '600 17px "FL Montserrat", sans-serif';
    ctx.fillStyle = sub;
    ctx.fillText(subLine, lx, y + (hasPrecio ? h * 0.7 : h * 0.5), leftW);
  }
  ctx.restore();

  drawCtaButton(ctx, f.cta, x + w - ctaW - 18, y + (h - 54) / 2, ctaW, 54, T, helpers, ctaOutline);
}

// ================================================================== 10 COMPOSICIONES DE FLYER
function layoutClasico(ctx, W, H, f, assets, T, helpers) {
  const { drawFondoTema, drawMarcoExterior, drawLogo, fitTitle, wrapText } = helpers;
  const esHist = H > 1500;
  drawFondoTema(ctx, W, H, T);
  drawMarcoExterior(ctx, W, H, T, 28);

  let y = esHist ? 78 : 60;
  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, W / 2, y + 48, 220, 96, T.logoBright, false);
    y += 108;
  } else {
    y += 16;
  }
  if (f.etiqueta) {
    drawPill(ctx, f.etiqueta, W / 2, y, T.badgeBg, T.badgeInk, '700 16px "FL Montserrat", sans-serif', 38, 26, 'center');
    y += 54;
  }

  const photoH = esHist ? 740 : 495;
  const photoX = 68;
  const photoW = W - 136;
  const foto = assets.fotoPrincipal || assets.modelo;
  drawPhotoBox(ctx, foto, photoX, y, photoW, photoH, f, T, helpers, {
    radius: T.frameStyle === 'artistico' ? 0 : 26,
    chamfer: T.frameStyle === 'artistico' ? 32 : 0,
  });

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, photoX + photoW - 82, y + photoH - (esHist ? 88 : 78), esHist ? 72 : 62, T, f.etiquetaTania, helpers);
  }

  y += photoH + (esHist ? 48 : 34);
  const tit = fitTitle(ctx, f.titulo || 'Tania Sanabria Makeup', W - 140, esHist ? 60 : 52, 34, 'FL Cinzel', 700, 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
  for (const ln of tit.lines) {
    ctx.fillText(ln, W / 2, y, W - 136);
    y += tit.size * 1.14;
  }

  if (f.subtitulo) {
    y += 6;
    ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
    ctx.fillStyle = T.sub;
    const subLines = wrapText(ctx, f.subtitulo, W - 160, 2);
    for (const ln of subLines) {
      ctx.fillText(ln, W / 2, y, W - 150);
      y += esHist ? 34 : 29;
    }
  }

  const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
  if (bullets.length) {
    y += esHist ? 24 : 14;
    drawBulletsList(ctx, bullets, 96, y, W - 192, T, {
      fontSize: esHist ? 23 : 20,
      lineH: esHist ? 42 : 33,
      maxLines: esHist ? 4 : 3,
    });
  }

  const footerY = H - (esHist ? 96 : 80);
  const ribH = esHist ? 116 : 102;
  drawPriceRibbon(ctx, f, T, 68, footerY - ribH - (esHist ? 34 : 22), W - 136, ribH, helpers);
  drawFooter(ctx, f, T, W, footerY, 68);
}

function layoutPortada(ctx, W, H, f, assets, T, helpers) {
  const { drawCoverImage, drawLogo, fitTitle, wrapText, gradiente } = helpers;
  const esHist = H > 1500;
  const foto = assets.fotoPrincipal || assets.modelo;

  // Foto full-bleed
  ctx.fillStyle = '#0d090c';
  ctx.fillRect(0, 0, W, H);
  if (foto && foto.naturalWidth) {
    drawCoverImage(ctx, foto, 0, 0, W, H, 0.5, Number(f.fotoFy ?? 0.25), Number(f.fotoZoom ?? 1));
  }

  // Viñeta superior editorial
  const topG = ctx.createLinearGradient(0, 0, 0, 320);
  topG.addColorStop(0, 'rgba(10,7,11,0.72)');
  topG.addColorStop(1, 'rgba(10,7,11,0)');
  ctx.fillStyle = topG;
  ctx.fillRect(0, 0, W, 320);

  // Degradado profundo inferior estilo revista
  const botStart = Math.round(H * (esHist ? 0.42 : 0.36));
  const botG = ctx.createLinearGradient(0, botStart, 0, H);
  botG.addColorStop(0, 'rgba(10,7,12,0)');
  botG.addColorStop(0.32, 'rgba(12,8,14,0.68)');
  botG.addColorStop(0.62, 'rgba(12,8,14,0.92)');
  botG.addColorStop(1, 'rgba(10,6,12,0.97)');
  ctx.fillStyle = botG;
  ctx.fillRect(0, botStart, W, H - botStart);

  // Borde sutil interior revista
  ctx.save();
  ctx.strokeStyle = 'rgba(240,208,150,0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(30, 30, W - 60, H - 60);
  ctx.restore();

  // Cabecera revista
  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, 138, 96, 170, 84, 1.38, false);
  }
  if (f.etiqueta) {
    drawPill(ctx, f.etiqueta, W - 56, 74, 'rgba(15,10,16,0.65)', '#f6dfb2', '700 15px "FL Montserrat", sans-serif', 38, 22, 'right', 'rgba(240,201,135,0.65)');
  }

  // Retrato de Tania flotante arriba a la derecha (debajo de etiqueta)
  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, W - 126, esHist ? 245 : 220, 68, T, f.etiquetaTania, helpers);
  }

  // Bloque tipográfico gigante inferior
  const footerY = H - (esHist ? 88 : 74);
  const ribH = esHist ? 114 : 102;
  const ribY = footerY - ribH - (esHist ? 32 : 24);

  const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
  const bulletsH = bullets.length * (esHist ? 38 : 32);

  let y = ribY - bulletsH - (esHist ? 235 : 210);
  // Línea de acento
  ctx.save();
  ctx.strokeStyle = gradiente(ctx, 64, y, 280, y, T.accentGrad);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, y);
  ctx.lineTo(240, y);
  ctx.stroke();
  ctx.restore();
  y += 20;

  const tit = fitTitle(ctx, f.titulo || 'Tania Sanabria Makeup', W - 128, esHist ? 74 : 66, 40, 'FL Cinzel', 700, 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
  ctx.fillStyle = '#ffffff';
  for (const ln of tit.lines) {
    ctx.fillText(ln, 64, y, W - 128);
    y += tit.size * 1.1;
  }

  if (f.subtitulo) {
    y += 6;
    ctx.font = `italic 500 ${esHist ? 31 : 27}px "FL Cormorant", Georgia, serif`;
    ctx.fillStyle = '#f3d49b';
    const subLines = wrapText(ctx, f.subtitulo, W - 128, 2);
    for (const ln of subLines) {
      ctx.fillText(ln, 64, y, W - 128);
      y += esHist ? 35 : 30;
    }
  }

  if (bullets.length) {
    y += 14;
    drawBulletsList(ctx, bullets, 64, y, W - 128, T, {
      fontSize: esHist ? 22 : 20,
      lineH: esHist ? 38 : 32,
      ink: '#f7f1ea',
      accent: '#f0c987',
      maxLines: esHist ? 4 : 3,
    });
  }

  drawPriceRibbon(ctx, f, T, 64, ribY, W - 128, ribH, helpers, { darkGlass: true });
  drawFooter(ctx, f, T, W, footerY, 64, true);
}

function layoutEditorial(ctx, W, H, f, assets, T, helpers) {
  const { drawFondoTema, drawCoverImage, drawLogo, fitTitle, wrapText, gradiente, roundRectPath } = helpers;
  const esHist = H > 1500;
  drawFondoTema(ctx, W, H, T);

  const splitY = Math.round(H * (esHist ? 0.48 : 0.46));
  const foto = assets.fotoPrincipal || assets.modelo;

  // Foto superior a sangre completa
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, splitY);
  ctx.clip();
  if (foto && foto.naturalWidth) {
    drawCoverImage(ctx, foto, 0, 0, W, splitY, 0.5, Number(f.fotoFy ?? 0.25), Number(f.fotoZoom ?? 1));
  }
  const topG = ctx.createLinearGradient(0, 0, 0, 180);
  topG.addColorStop(0, 'rgba(0,0,0,0.48)');
  topG.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topG;
  ctx.fillRect(0, 0, W, 180);
  ctx.restore();

  // Línea metálica divisoria
  ctx.save();
  ctx.fillStyle = gradiente(ctx, 0, splitY, W, splitY, T.accentGrad);
  ctx.fillRect(0, splitY - 3, W, 6);
  ctx.restore();

  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, 128, 72, 165, 76, 1.35, false);
  }
  if (f.etiqueta) {
    drawPill(ctx, f.etiqueta, W / 2, splitY - 22, T.badgeBg, T.badgeInk, '700 15px "FL Montserrat", sans-serif', 44, 28, 'center');
  }

  // Mitad inferior estructurada
  let y = splitY + (esHist ? 56 : 42);
  const tania = assets.fotoTaniaCustom || assets.tania;
  const conTania = Boolean(f.mostrarTania && tania);
  const headW = conTania ? W - 290 : W - 120;

  if (conTania) {
    drawTaniaCircle(ctx, tania, W - 132, y + 66, 68, T, f.etiquetaTania, helpers);
  }

  const tit = fitTitle(ctx, f.titulo || 'Tania Sanabria Makeup', headW, esHist ? 56 : 48, 32, 'FL Cinzel', 700, 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
  for (const ln of tit.lines) {
    ctx.fillText(ln, 60, y, headW);
    y += tit.size * 1.14;
  }

  if (f.subtitulo) {
    y += 6;
    ctx.font = `italic 500 ${esHist ? 29 : 25}px "FL Cormorant", Georgia, serif`;
    ctx.fillStyle = T.sub;
    const subLines = wrapText(ctx, f.subtitulo, headW, 2);
    for (const ln of subLines) {
      ctx.fillText(ln, 60, y, headW);
      y += esHist ? 34 : 28;
    }
  }

  // Dos columnas debajo
  const colY = Math.max(y + (esHist ? 36 : 24), splitY + (esHist ? 260 : 210));
  const footerY = H - (esHist ? 88 : 74);
  const colH = Math.max(240, footerY - colY - (esHist ? 44 : 28));
  const leftW = 540;
  const rightX = 60 + leftW + 30;
  const rightW = W - rightX - 60;

  // Columna izquierda: Destacados
  ctx.save();
  ctx.font = '700 14px "FL Montserrat", sans-serif';
  ctx.fillStyle = T.accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('QUÉ INCLUYE', 60, colY);
  ctx.restore();

  const bullets = parseBullets(f.beneficios, 4);
  drawBulletsList(ctx, bullets, 60, colY + 32, leftW, T, {
    fontSize: esHist ? 21 : 19,
    lineH: esHist ? 44 : 36,
    maxLines: 4,
  });

  if (f.modalidad) {
    ctx.save();
    ctx.font = '600 16px "FL Montserrat", sans-serif';
    ctx.fillStyle = T.sub;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`●  ${f.modalidad.trim()}`, 60, colY + colH - 6, leftW);
    ctx.restore();
  }

  // Columna derecha: Tarjeta de Precio + Seña + CTA
  ctx.save();
  roundRectPath(ctx, rightX, colY, rightW, colH, 22);
  ctx.fillStyle = T.cardBg;
  ctx.fill();
  ctx.strokeStyle = T.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  const rcx = rightX + rightW / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 13px "FL Montserrat", sans-serif';
  ctx.fillStyle = T.accent;
  ctx.fillText('INVERSIÓN', rcx, colY + 34);

  ctx.font = '700 32px "FL Cinzel", Georgia, serif';
  ctx.fillStyle = T.ink;
  ctx.fillText(f.precio || 'Consultar', rcx, colY + colH * 0.36, rightW - 36);

  if (f.sena) {
    ctx.font = '600 18px "FL Montserrat", sans-serif';
    ctx.fillStyle = T.sub;
    ctx.fillText(f.sena.trim(), rcx, colY + colH * 0.56, rightW - 36);
  }
  ctx.restore();

  drawCtaButton(ctx, f.cta, rightX + 24, colY + colH - 76, rightW - 48, 52, T, helpers);
  drawFooter(ctx, f, T, W, footerY, 60);
}

function layoutArco(ctx, W, H, f, assets, T, helpers) {
  const { drawFondoTema, drawMarcoExterior, drawLogo, fitTitle, wrapText, gradiente } = helpers;
  const esHist = H > 1500;
  drawFondoTema(ctx, W, H, T);
  drawMarcoExterior(ctx, W, H, T, 28);

  let y = esHist ? 74 : 56;
  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, W / 2, y + 42, 200, 86, T.logoBright, false);
    y += 96;
  } else {
    y += 12;
  }

  // Etiqueta con filetes simétricos
  if (f.etiqueta) {
    ctx.save();
    ctx.font = '700 16px "FL Montserrat", sans-serif';
    const txt = f.etiqueta.trim().toUpperCase();
    const tw = Math.min(ctx.measureText(txt).width, 520);
    ctx.fillStyle = T.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, W / 2, y + 12, 520);
    ctx.strokeStyle = gradiente(ctx, 100, y + 12, W - 100, y + 12, T.accentGrad);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(100, y + 12);
    ctx.lineTo(W / 2 - tw / 2 - 20, y + 12);
    ctx.moveTo(W / 2 + tw / 2 + 20, y + 12);
    ctx.lineTo(W - 100, y + 12);
    ctx.stroke();
    ctx.restore();
    y += 38;
  }

  // Arco arquitectónico centrado con doble filete
  const archW = esHist ? 640 : 540;
  const archH = esHist ? 740 : 500;
  const archX = (W - archW) / 2;
  const foto = assets.fotoPrincipal || assets.modelo;

  // Filete exterior del arco
  ctx.save();
  const rOut = (archW + 24) / 2;
  ctx.beginPath();
  ctx.moveTo(archX - 12, y + archH + 12);
  ctx.lineTo(archX - 12, y + rOut - 12);
  ctx.arc(W / 2, y + rOut - 12, rOut, Math.PI, 0, false);
  ctx.lineTo(archX + archW + 12, y + archH + 12);
  ctx.closePath();
  ctx.strokeStyle = gradiente(ctx, archX, y, archX + archW, y + archH, T.accentGrad);
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.7;
  ctx.stroke();
  ctx.restore();

  drawPhotoBox(ctx, foto, archX, y, archW, archH, f, T, helpers, { arch: true, borderW: 3 });

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, archX + archW - 22, y + archH - (esHist ? 92 : 82), esHist ? 70 : 60, T, f.etiquetaTania, helpers);
  }

  y += archH + (esHist ? 52 : 34);

  const tit = fitTitle(ctx, f.titulo || 'Tania Sanabria Makeup', W - 140, esHist ? 60 : 50, 32, 'FL Cinzel', 700, 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
  for (const ln of tit.lines) {
    ctx.fillText(ln, W / 2, y, W - 140);
    y += tit.size * 1.14;
  }

  if (f.subtitulo) {
    y += 6;
    ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
    ctx.fillStyle = T.sub;
    const subLines = wrapText(ctx, f.subtitulo, W - 180, 2);
    for (const ln of subLines) {
      ctx.fillText(ln, W / 2, y, W - 170);
      y += esHist ? 34 : 28;
    }
  }

  const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
  if (bullets.length) {
    y += esHist ? 24 : 14;
    drawBulletsList(ctx, bullets, W / 2, y, W - 160, T, {
      fontSize: esHist ? 22 : 19,
      lineH: esHist ? 40 : 32,
      align: 'center',
      bullet: '◆',
      maxLines: esHist ? 4 : 3,
    });
  }

  const footerY = H - (esHist ? 96 : 80);
  const ribH = esHist ? 114 : 100;
  drawPriceRibbon(ctx, f, T, 76, footerY - ribH - (esHist ? 32 : 22), W - 152, ribH, helpers);
  drawFooter(ctx, f, T, W, footerY, 76);
}

function layoutDuo(ctx, W, H, f, assets, T, helpers) {
  const { drawFondoTema, drawMarcoExterior, drawLogo, fitTitle, wrapText, gradiente, roundRectPath } = helpers;
  const esHist = H > 1500;
  drawFondoTema(ctx, W, H, T);
  drawMarcoExterior(ctx, W, H, T, 26);

  // Cabecera izquierda logo + derecha pill
  const topY = esHist ? 78 : 60;
  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, 165, topY + 26, 185, 82, T.logoBright, false);
  }
  if (f.etiqueta) {
    drawPill(ctx, f.etiqueta, W - 64, topY + 6, T.badgeBg, T.badgeInk, '700 15px "FL Montserrat", sans-serif', 40, 22, 'right');
  }

  // Zona Dúo: 2 marcos protagonistas lado a lado
  const heroY = topY + (esHist ? 98 : 82);
  const heroH = esHist ? 740 : 495;
  const padX = 64;
  const gap = 22;
  const totalW = W - padX * 2;
  const tania = assets.fotoTaniaCustom || assets.tania;
  const conTania = Boolean(f.mostrarTania && tania);
  const leftW = conTania ? Math.round(totalW * 0.58) : totalW;
  const rightW = totalW - leftW - gap;
  const foto = assets.fotoPrincipal || assets.modelo;

  drawPhotoBox(ctx, foto, padX, heroY, leftW, heroH, f, T, helpers, { radius: 22, borderW: 2.5 });

  if (conTania) {
    const rx = padX + leftW + gap;
    drawPhotoBox(ctx, tania, rx, heroY, rightW, heroH, { fotoFy: 0.14, fotoZoom: 1.04 }, T, helpers, { radius: 22, borderW: 2.5 });
    // Etiqueta elegante de Tania al pie de su retrato
    ctx.save();
    roundRectPath(ctx, rx + 14, heroY + heroH - 64, rightW - 28, 48, 14);
    ctx.fillStyle = 'rgba(15,10,14,0.78)';
    ctx.fill();
    ctx.strokeStyle = gradiente(ctx, rx, heroY, rx + rightW, heroY, T.accentGrad);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#faf0e2';
    ctx.font = '700 16px "FL Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(f.etiquetaTania || 'Tania Sanabria').toUpperCase(), rx + rightW / 2, heroY + heroH - 40, rightW - 44);
    ctx.restore();
  }

  let y = heroY + heroH + (esHist ? 48 : 34);
  const tit = fitTitle(ctx, f.titulo || 'Tania Sanabria Makeup', W - 128, esHist ? 58 : 50, 32, 'FL Cinzel', 700, 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
  for (const ln of tit.lines) {
    ctx.fillText(ln, 64, y, W - 128);
    y += tit.size * 1.14;
  }

  if (f.subtitulo) {
    y += 4;
    ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
    ctx.fillStyle = T.sub;
    const subLines = wrapText(ctx, f.subtitulo, W - 128, 2);
    for (const ln of subLines) {
      ctx.fillText(ln, 64, y, W - 128);
      y += esHist ? 34 : 28;
    }
  }

  const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
  if (bullets.length) {
    y += esHist ? 26 : 16;
    drawBulletsList(ctx, bullets, 64, y, W - 128, T, {
      fontSize: esHist ? 23 : 20,
      lineH: esHist ? 42 : 33,
      maxLines: esHist ? 4 : 3,
    });
  }

  const footerY = H - (esHist ? 92 : 76);
  const ribH = esHist ? 114 : 100;
  drawPriceRibbon(ctx, f, T, 64, footerY - ribH - (esHist ? 32 : 22), W - 128, ribH, helpers);
  drawFooter(ctx, f, T, W, footerY, 64);
}

function layoutMinimal(ctx, W, H, f, assets, T, helpers) {
  const { drawFondoTema, drawLogo, fitTitle, wrapText, gradiente } = helpers;
  const esHist = H > 1500;
  drawFondoTema(ctx, W, H, T);

  // Galería minimalista: aire generoso y filetes sobrios
  let y = esHist ? 78 : 56;
  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, W / 2, y + 36, 175, 76, T.logoBright, false);
    y += 88;
  } else {
    y += 14;
  }

  ctx.save();
  ctx.strokeStyle = gradiente(ctx, 110, y, W - 110, y, T.accentGrad);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(110, y);
  ctx.lineTo(W - 110, y);
  ctx.stroke();
  ctx.restore();
  y += 22;

  if (f.etiqueta) {
    ctx.save();
    ctx.font = '600 15px "FL Montserrat", sans-serif';
    ctx.fillStyle = T.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(f.etiqueta.trim().toUpperCase().split('').join(' '), W / 2, y, W - 180);
    ctx.restore();
    y += 38;
  }

  // Foto centrada con marco fino desplazado estilo póster de galería
  const pW = esHist ? 760 : 720;
  const pH = esHist ? 740 : 480;
  const pX = (W - pW) / 2;
  const foto = assets.fotoPrincipal || assets.modelo;

  ctx.save();
  ctx.strokeStyle = gradiente(ctx, pX + 18, y + 18, pX + pW + 18, y + pH + 18, T.accentGrad);
  ctx.lineWidth = 2;
  ctx.strokeRect(pX + 18, y + 18, pW, pH);
  ctx.restore();

  drawPhotoBox(ctx, foto, pX, y, pW, pH, f, T, helpers, { radius: 0, borderW: 1.5, shadow: false });

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, pX + pW - 72, y + pH - (esHist ? 82 : 74), esHist ? 64 : 56, T, f.etiquetaTania, helpers);
  }

  y += pH + (esHist ? 58 : 42);

  const tit = fitTitle(ctx, f.titulo || 'Tania Sanabria Makeup', W - 180, esHist ? 56 : 48, 32, 'FL Cormorant', 600, 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `600 ${tit.size}px "FL Cormorant", Georgia, serif`;
  for (const ln of tit.lines) {
    ctx.fillText(ln, W / 2, y, W - 170);
    y += tit.size * 1.1;
  }

  if (f.subtitulo) {
    y += 8;
    ctx.font = `italic 400 ${esHist ? 28 : 24}px "FL Cormorant", Georgia, serif`;
    ctx.fillStyle = T.sub;
    const subLines = wrapText(ctx, f.subtitulo, W - 210, 2);
    for (const ln of subLines) {
      ctx.fillText(ln, W / 2, y, W - 200);
      y += esHist ? 33 : 27;
    }
  }

  const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
  if (bullets.length) {
    y += esHist ? 26 : 16;
    drawBulletsList(ctx, bullets, W / 2, y, W - 200, T, {
      fontSize: esHist ? 20 : 18,
      lineH: esHist ? 38 : 31,
      align: 'center',
      bullet: '—',
      maxLines: esHist ? 4 : 3,
    });
  }

  const footerY = H - (esHist ? 88 : 74);
  const ribH = esHist ? 108 : 96;
  drawPriceRibbon(ctx, f, T, 110, footerY - ribH - (esHist ? 32 : 22), W - 220, ribH, helpers, { ctaOutline: true });
  drawFooter(ctx, f, T, W, footerY, 110);
}

function layoutDiagonal(ctx, W, H, f, assets, T, helpers) {
  const { drawFondoTema, drawCoverImage, drawLogo, fitTitle, wrapText, gradiente } = helpers;
  const esHist = H > 1500;
  drawFondoTema(ctx, W, H, T);

  const splitLeft = Math.round(H * (esHist ? 0.52 : 0.51));
  const splitRight = splitLeft - (esHist ? 150 : 120);
  const foto = assets.fotoPrincipal || assets.modelo;

  // Foto superior recortada en diagonal
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, splitRight);
  ctx.lineTo(0, splitLeft);
  ctx.closePath();
  ctx.clip();
  if (foto && foto.naturalWidth) {
    drawCoverImage(ctx, foto, 0, 0, W, splitLeft + 20, 0.5, Number(f.fotoFy ?? 0.25), Number(f.fotoZoom ?? 1));
  }
  const topG = ctx.createLinearGradient(0, 0, 0, 190);
  topG.addColorStop(0, 'rgba(0,0,0,0.52)');
  topG.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topG;
  ctx.fillRect(0, 0, W, 190);
  ctx.restore();

  // Banda metálica diagonal en el corte
  ctx.save();
  ctx.strokeStyle = gradiente(ctx, 0, splitLeft, W, splitRight, T.accentGrad);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-10, splitLeft + 2);
  ctx.lineTo(W + 10, splitRight - 2);
  ctx.stroke();
  ctx.restore();

  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, 134, 78, 170, 80, 1.38, false);
  }
  if (f.etiqueta) {
    drawPill(ctx, f.etiqueta, W - 52, 58, T.badgeBg, T.badgeInk, '700 15px "FL Montserrat", sans-serif', 40, 22, 'right');
  }

  // Retrato de Tania apoyado sobre la pendiente diagonal derecha
  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, W - 142, splitRight + 32, esHist ? 84 : 74, T, f.etiquetaTania, helpers);
  }

  let y = splitLeft + (esHist ? 24 : 16);
  const titW = W - 130;
  const tit = fitTitle(ctx, f.titulo || 'Tania Sanabria Makeup', titW, esHist ? 62 : 52, 34, 'FL Cinzel', 700, 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
  for (const ln of tit.lines) {
    ctx.fillText(ln, 64, y, titW);
    y += tit.size * 1.13;
  }

  if (f.subtitulo) {
    y += 6;
    ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
    ctx.fillStyle = T.sub;
    const subLines = wrapText(ctx, f.subtitulo, W - 130, 2);
    for (const ln of subLines) {
      ctx.fillText(ln, 64, y, W - 130);
      y += esHist ? 34 : 28;
    }
  }

  const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
  if (bullets.length) {
    y += esHist ? 28 : 16;
    drawBulletsList(ctx, bullets, 64, y, W - 128, T, {
      fontSize: esHist ? 23 : 20,
      lineH: esHist ? 42 : 33,
      bullet: '▸',
      maxLines: esHist ? 4 : 3,
    });
  }

  const footerY = H - (esHist ? 92 : 76);
  const ribH = esHist ? 116 : 102;
  drawPriceRibbon(ctx, f, T, 64, footerY - ribH - (esHist ? 32 : 22), W - 128, ribH, helpers);
  drawFooter(ctx, f, T, W, footerY, 64);
}

function layoutFlotante(ctx, W, H, f, assets, T, helpers) {
  const { drawCoverImage, drawLogo, fitTitle, wrapText, gradiente, roundRectPath } = helpers;
  const esHist = H > 1500;
  const foto = assets.fotoPrincipal || assets.modelo;

  // Fondo foto a sangre con leve oscurecimiento para enmarcar la tarjeta
  ctx.fillStyle = '#120d11';
  ctx.fillRect(0, 0, W, H);
  if (foto && foto.naturalWidth) {
    drawCoverImage(ctx, foto, 0, 0, W, H, 0.5, Number(f.fotoFy ?? 0.25), Number(f.fotoZoom ?? 1));
  }
  ctx.fillStyle = T.oscuro ? 'rgba(10,6,14,0.48)' : 'rgba(24,16,12,0.34)';
  ctx.fillRect(0, 0, W, H);

  // Logo flotante arriba sobre la foto
  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, W / 2, esHist ? 130 : 94, 230, 100, 1.38, false);
  }

  // Tarjeta flotante central/inferior dejando ventana limpia arriba
  const cardX = 68;
  const cardW = W - 136;
  const cardY = esHist ? 580 : 395;
  const cardH = H - cardY - (esHist ? 78 : 58);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 30);
  ctx.fillStyle = T.oscuro ? 'rgba(18,11,20,0.90)' : 'rgba(253,249,243,0.94)';
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 30);
  ctx.strokeStyle = gradiente(ctx, cardX, cardY, cardX + cardW, cardY + cardH, T.accentGrad);
  ctx.lineWidth = 2.4;
  ctx.stroke();
  roundRectPath(ctx, cardX + 10, cardY + 10, cardW - 20, cardH - 20, 22);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.45;
  ctx.stroke();
  ctx.restore();

  // Retrato de Tania asomando en el borde superior derecho de la tarjeta
  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, cardX + cardW - 92, cardY - 6, esHist ? 78 : 68, T, f.etiquetaTania, helpers);
  }

  let y = cardY + 38;
  if (f.etiqueta) {
    drawPill(ctx, f.etiqueta, cardX + 44, y, T.badgeBg, T.badgeInk, '700 15px "FL Montserrat", sans-serif', 38, 22, 'left');
    y += 58;
  }

  const titMaxW = f.mostrarTania && tania ? cardW - 190 : cardW - 88;
  const tit = fitTitle(ctx, f.titulo || 'Tania Sanabria Makeup', titMaxW, esHist ? 56 : 48, 32, 'FL Cinzel', 700, 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
  for (const ln of tit.lines) {
    ctx.fillText(ln, cardX + 44, y, titMaxW);
    y += tit.size * 1.14;
  }

  if (f.subtitulo) {
    y += 6;
    ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
    ctx.fillStyle = T.sub;
    const subLines = wrapText(ctx, f.subtitulo, cardW - 88, 2);
    for (const ln of subLines) {
      ctx.fillText(ln, cardX + 44, y, cardW - 88);
      y += esHist ? 34 : 28;
    }
  }

  const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
  if (bullets.length) {
    y += esHist ? 28 : 16;
    drawBulletsList(ctx, bullets, cardX + 44, y, cardW - 88, T, {
      fontSize: esHist ? 22 : 19,
      lineH: esHist ? 42 : 34,
      maxLines: esHist ? 4 : 3,
    });
  }

  const footY = cardY + cardH - 58;
  const ribH = esHist ? 110 : 98;
  drawPriceRibbon(ctx, f, T, cardX + 36, footY - ribH - 26, cardW - 72, ribH, helpers);
  drawFooter(ctx, f, T, W, footY, cardX + 36);
}

function layoutTipografico(ctx, W, H, f, assets, T, helpers) {
  const { drawFondoTema, drawMarcoExterior, drawLogo, fitTitle, wrapText, gradiente, roundRectPath } = helpers;
  const esHist = H > 1500;
  drawFondoTema(ctx, W, H, T);
  drawMarcoExterior(ctx, W, H, T, 24);

  // Arriba: Logo pequeño + Etiqueta + TÍTULO MONUMENTAL antes de la foto
  let y = esHist ? 68 : 52;
  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, W / 2, y + 32, 175, 70, T.logoBright, false);
    y += 76;
  }
  if (f.etiqueta) {
    ctx.save();
    ctx.font = '700 16px "FL Montserrat", sans-serif';
    ctx.fillStyle = T.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(f.etiqueta.trim().toUpperCase(), W / 2, y, W - 140);
    ctx.restore();
    y += 30;
  }

  const tit = fitTitle(ctx, f.titulo || 'Tania Sanabria Makeup', W - 120, esHist ? 74 : 64, 38, 'FL Cinzel', 700, 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
  for (const ln of tit.lines) {
    ctx.fillText(ln, W / 2, y, W - 120);
    y += tit.size * 1.1;
  }

  if (f.subtitulo) {
    y += 4;
    ctx.font = `italic 500 ${esHist ? 29 : 25}px "FL Cormorant", Georgia, serif`;
    ctx.fillStyle = T.sub;
    const subLines = wrapText(ctx, f.subtitulo, W - 160, 2);
    for (const ln of subLines) {
      ctx.fillText(ln, W / 2, y, W - 160);
      y += esHist ? 33 : 27;
    }
  }

  // Línea fina divisoria
  y += 14;
  ctx.save();
  ctx.strokeStyle = gradiente(ctx, 180, y, W - 180, y, T.accentGrad);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(180, y);
  ctx.lineTo(W - 180, y);
  ctx.stroke();
  ctx.restore();
  y += 24;

  // Foto panorámica en el centro
  const footerY = H - (esHist ? 88 : 74);
  const bottomBlockH = esHist ? 310 : 250;
  const photoH = Math.max(360, footerY - bottomBlockH - y - 34);
  const foto = assets.fotoPrincipal || assets.modelo;
  drawPhotoBox(ctx, foto, 58, y, W - 116, photoH, f, T, helpers, { radius: 18, borderW: 2.2 });

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, W - 138, y + photoH - (esHist ? 84 : 74), esHist ? 66 : 58, T, f.etiquetaTania, helpers);
  }

  // Banda inferior de 2 columnas: izquierda destacados, derecha precio + CTA
  const bandY = y + photoH + 26;
  const leftW = 540;
  const rightX = 58 + leftW + 26;
  const rightW = W - rightX - 58;
  const bandH = footerY - bandY - 30;

  const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
  drawBulletsList(ctx, bullets, 58, bandY + 12, leftW, T, {
    fontSize: esHist ? 21 : 19,
    lineH: esHist ? 44 : 36,
    maxLines: esHist ? 4 : 3,
  });

  ctx.save();
  roundRectPath(ctx, rightX, bandY, rightW, bandH, 20);
  ctx.fillStyle = T.cardBg;
  ctx.fill();
  ctx.strokeStyle = T.cardBorder;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const rcx = rightX + rightW / 2;
  ctx.font = '700 30px "FL Cinzel", Georgia, serif';
  ctx.fillStyle = T.ink;
  ctx.fillText(f.precio || 'Consultar', rcx, bandY + bandH * 0.27, rightW - 28);
  if (f.sena || f.modalidad) {
    ctx.font = '600 16px "FL Montserrat", sans-serif';
    ctx.fillStyle = T.sub;
    ctx.fillText((f.sena || f.modalidad).trim(), rcx, bandY + bandH * 0.48, rightW - 28);
  }
  ctx.restore();

  drawCtaButton(ctx, f.cta, rightX + 20, bandY + bandH - 68, rightW - 40, 50, T, helpers);
  drawFooter(ctx, f, T, W, footerY, 58);
}

function layoutEspecial(ctx, W, H, f, assets, T, helpers) {
  const { drawFondoTema, drawMarcoExterior, drawLogo, fitTitle, wrapText, gradiente, chamferRectPath, roundRectPath } = helpers;
  const esHist = H > 1500;
  const cat = f.categoria || 'social';
  drawFondoTema(ctx, W, H, T);

  // Adorno insignia según categoría
  ctx.save();
  if (cat === 'artistico' || T.frameStyle === 'artistico') {
    // Pinceladas dinámicas de color y cortes biselados
    ctx.fillStyle = 'rgba(240,75,132,0.16)';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.28); ctx.lineTo(W, H * 0.14); ctx.lineTo(W, H * 0.26); ctx.lineTo(0, H * 0.40);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(247,194,124,0.12)';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.78); ctx.lineTo(W, H * 0.68); ctx.lineTo(W, H * 0.74); ctx.lineTo(0, H * 0.84);
    ctx.closePath(); ctx.fill();
  } else if (cat === 'novias') {
    // Halo champagne nupcial
    const halo = ctx.createRadialGradient(W / 2, H * 0.34, 40, W / 2, H * 0.34, W * 0.56);
    halo.addColorStop(0, 'rgba(218,181,105,0.28)');
    halo.addColorStop(1, 'rgba(218,181,105,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
  } else if (cat === 'academia') {
    // Banda académica superior
    ctx.fillStyle = gradiente(ctx, 0, 0, W, 118, T.accentGrad);
    ctx.fillRect(0, 0, W, 16);
  } else if (cat === 'eventos') {
    // Anillos de luz neon
    ctx.strokeStyle = 'rgba(34,211,238,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(W * 0.88, H * 0.18, 170, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(236,72,153,0.22)';
    ctx.beginPath(); ctx.arc(W * 0.12, H * 0.62, 140, 0, Math.PI * 2); ctx.stroke();
  } else {
    // Banda lateral editorial dorada/bordó
    ctx.fillStyle = gradiente(ctx, 0, 0, 0, H, T.accentGrad);
    ctx.fillRect(0, 0, 18, H);
  }
  ctx.restore();

  drawMarcoExterior(ctx, W, H, T, 30);

  let y = esHist ? 78 : 58;
  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, W / 2, y + 40, 210, 88, T.logoBright, false);
    y += 96;
  } else {
    y += 12;
  }

  // Detalle caligráfico en Novias / Social, o cinta académica / FX
  if (cat === 'novias') {
    ctx.save();
    ctx.font = '400 40px "FL Vibes", Georgia, serif';
    ctx.fillStyle = T.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(f.etiqueta || 'Edición Especial', W / 2, y - 6, W - 160);
    ctx.restore();
    y += 46;
  } else if (f.etiqueta) {
    drawPill(ctx, f.etiqueta, W / 2, y, T.badgeBg, T.badgeInk, '700 15px "FL Montserrat", sans-serif', 38, 28, 'center');
    y += 52;
  }

  // Marco principal insignia (biselado en FX, arco en Novias, doble borde en Academia/Eventos/Social)
  const photoW = W - 152;
  const photoH = esHist ? 720 : 480;
  const photoX = 76;
  const foto = assets.fotoPrincipal || assets.modelo;

  drawPhotoBox(ctx, foto, photoX, y, photoW, photoH, f, T, helpers, {
    chamfer: (cat === 'artistico' || cat === 'eventos') ? 44 : 0,
    arch: cat === 'novias',
    radius: (cat === 'artistico' || cat === 'eventos' || cat === 'novias') ? 0 : 28,
    borderW: 3,
  });

  // Sello insignia en esquina superior izquierda de la foto
  const selloTxt = cat === 'academia' ? 'CERTIFICADO' : cat === 'artistico' ? 'ARTE & FX' : cat === 'novias' ? 'BRIDAL' : cat === 'eventos' ? 'VIP GLAM' : 'EXCLUSIVO';
  ctx.save();
  const sx = photoX + 74;
  const sy = y + 74;
  ctx.beginPath();
  ctx.arc(sx, sy, 52, 0, Math.PI * 2);
  ctx.fillStyle = T.badgeBg;
  ctx.fill();
  ctx.strokeStyle = gradiente(ctx, sx - 52, sy - 52, sx + 52, sy + 52, T.accentGrad);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = T.badgeInk;
  ctx.font = '700 12px "FL Montserrat", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', sx, sy - 16);
  ctx.fillText(selloTxt, sx, sy + 4, 88);
  ctx.fillText('STUDIO', sx, sy + 20, 88);
  ctx.restore();

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, photoX + photoW - 82, y + photoH - (esHist ? 88 : 78), esHist ? 72 : 62, T, f.etiquetaTania, helpers);
  }

  y += photoH + (esHist ? 48 : 34);
  const tit = fitTitle(ctx, f.titulo || 'Tania Sanabria Makeup', W - 140, esHist ? 60 : 50, 32, 'FL Cinzel', 700, 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
  for (const ln of tit.lines) {
    ctx.fillText(ln, W / 2, y, W - 140);
    y += tit.size * 1.13;
  }

  if (f.subtitulo) {
    y += 4;
    ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
    ctx.fillStyle = T.sub;
    const subLines = wrapText(ctx, f.subtitulo, W - 160, 2);
    for (const ln of subLines) {
      ctx.fillText(ln, W / 2, y, W - 160);
      y += esHist ? 34 : 28;
    }
  }

  const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
  if (bullets.length) {
    y += esHist ? 24 : 14;
    drawBulletsList(ctx, bullets, 96, y, W - 192, T, {
      fontSize: esHist ? 22 : 20,
      lineH: esHist ? 40 : 32,
      bullet: cat === 'artistico' ? '⚡' : '✦',
      maxLines: esHist ? 4 : 3,
    });
  }

  const footerY = H - (esHist ? 94 : 78);
  const ribH = esHist ? 114 : 100;
  // En eventos/artístico usamos tarjeta biselada para precio
  if (cat === 'artistico' || cat === 'eventos') {
    const rx = 72;
    const rw = W - 144;
    const ry = footerY - ribH - (esHist ? 32 : 22);
    ctx.save();
    chamferRectPath(ctx, rx, ry, rw, ribH, 22);
    ctx.fillStyle = T.cardBg;
    ctx.fill();
    ctx.strokeStyle = gradiente(ctx, rx, ry, rx + rw, ry + ribH, T.accentGrad);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    const ctaW = 300;
    const lw = rw - ctaW - 56;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '700 32px "FL Cinzel", Georgia, serif';
    ctx.fillStyle = T.ink;
    ctx.fillText(f.precio || 'Consultar', rx + 30, ry + ribH * 0.36, lw);
    const subL = [f.sena, f.modalidad].map((s) => String(s || '').trim()).filter(Boolean).join(' · ');
    if (subL) {
      ctx.font = '600 17px "FL Montserrat", sans-serif';
      ctx.fillStyle = T.sub;
      ctx.fillText(subL, rx + 30, ry + ribH * 0.72, lw);
    }
    ctx.restore();
    drawCtaButton(ctx, f.cta, rx + rw - ctaW - 22, ry + (ribH - 54) / 2, ctaW, 54, T, helpers);
  } else {
    drawPriceRibbon(ctx, f, T, 72, footerY - ribH - (esHist ? 32 : 22), W - 144, ribH, helpers);
  }
  drawFooter(ctx, f, T, W, footerY, 72);
}

const RENDERERS = {
  clasico: layoutClasico,
  portada: layoutPortada,
  editorial: layoutEditorial,
  arco: layoutArco,
  duo: layoutDuo,
  minimal: layoutMinimal,
  diagonal: layoutDiagonal,
  flotante: layoutFlotante,
  tipografico: layoutTipografico,
  especial: layoutEspecial,
};

export function renderFlyerConDiseno(canvas, f, assets, T, helpers) {
  const esHistoria = f.formato === 'historia';
  const W = 1080;
  const H = esHistoria ? 1920 : 1350;
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const fn = RENDERERS[f.layout] || layoutClasico;
  fn(ctx, W, H, f, assets, T, helpers);
}

// ================================================================== 6 DISEÑOS DE TARJETA (9×5 cm 300 DPI)
function drawTaniaFade(ctx, img, x, y, w, h, dir = 'right', alpha = 0.44, helpers) {
  if (!img || !img.naturalWidth) return;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  helpers.drawCoverImage(octx, img, 0, 0, w, h, 0.5, 0.14, 1.06);
  octx.globalCompositeOperation = 'destination-in';
  const mask = dir === 'right'
    ? octx.createLinearGradient(0, 0, w, 0)
    : octx.createLinearGradient(w, 0, 0, 0);
  mask.addColorStop(0, `rgba(0,0,0,${alpha})`);
  mask.addColorStop(0.55, `rgba(0,0,0,${alpha * 0.72})`);
  mask.addColorStop(0.85, `rgba(0,0,0,${alpha * 0.18})`);
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  octx.fillStyle = mask;
  octx.fillRect(0, 0, w, h);
  ctx.drawImage(off, x, y);
}

export function renderTarjetaFrenteDiseno(canvas, t, assets, T, helpers, { soloContenido = false } = {}) {
  const { CARD_W, CARD_H, BLEED, drawFondoTema, drawMarcoExterior, drawLogo, drawMarcasCorte, gradiente, drawCoverImage } = helpers;
  const conMarcas = !soloContenido && !!t.marcasCorte;
  const ox = conMarcas ? BLEED : 0;
  const oy = conMarcas ? BLEED : 0;
  const W = CARD_W + ox * 2;
  const H = CARD_H + oy * 2;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const ctx = canvas.getContext('2d');

  if (conMarcas) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath(); ctx.rect(ox - 18, oy - 18, CARD_W + 36, CARD_H + 36); ctx.clip();
    drawFondoTema(ctx, W, H, T);
    ctx.restore();
  } else {
    drawFondoTema(ctx, W, H, T);
  }

  ctx.save();
  ctx.translate(ox, oy);
  const metal = gradiente(ctx, 40, 0, CARD_W - 40, CARD_H, T.accentGrad);
  const fotoTania = assets.fotoTaniaCustom || assets.tania;
  const conFoto = Boolean(t.mostrarTania && fotoTania);
  const lay = t.layout || 'clasica';
  const nom = String(t.nombre || 'Tania Sanabria').toUpperCase();
  const sub = String(t.subtitulo || 'Makeup Studio Professional').toUpperCase();
  const frase = String(t.fraseFrente || '').trim();

  if (lay === 'editorial') {
    // Banda lateral sólida con acento metálico + texto limpio izquierda + foto derecha
    ctx.fillStyle = T.badgeBg;
    ctx.fillRect(0, 0, 128, CARD_H);
    ctx.fillStyle = metal;
    ctx.fillRect(128, 0, 4, CARD_H);
    if (assets.logo) drawLogo(ctx, assets.logo, 64, CARD_H / 2, 92, 160, 1.32, true);
    if (conFoto) drawTaniaFade(ctx, fotoTania, CARD_W - 380, 0, 380, CARD_H, 'left', 0.44, helpers);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '700 48px "FL Cinzel", Georgia, serif';
    ctx.fillStyle = T.ink;
    ctx.fillText(nom, 180, 232, conFoto ? 540 : 800);
    ctx.strokeStyle = metal; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(180, 282); ctx.lineTo(440, 282); ctx.stroke();
    ctx.font = '600 20px "FL Montserrat", sans-serif';
    ctx.fillStyle = T.sub;
    ctx.fillText(sub, 180, 326, conFoto ? 540 : 800);
    if (frase) {
      ctx.font = 'italic 500 25px "FL Cormorant", Georgia, serif';
      ctx.fillStyle = T.muted;
      ctx.fillText(frase, 180, 382, conFoto ? 540 : 800);
    }
  } else if (lay === 'arco') {
    drawMarcoExterior(ctx, CARD_W, CARD_H, T, 24);
    if (conFoto) drawTaniaFade(ctx, fotoTania, 0, 0, 360, CARD_H, 'right', 0.34, helpers);
    // Arco central sutil
    const cx = conFoto ? CARD_W * 0.61 : CARD_W / 2;
    const aw = 470, ah = 490, ax = cx - aw / 2, ay = 56;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ax, ay + ah); ctx.lineTo(ax, ay + 160);
    ctx.arc(cx, ay + 160, aw / 2, Math.PI, 0, false);
    ctx.lineTo(ax + aw, ay + ah); ctx.closePath();
    ctx.strokeStyle = metal; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    if (assets.logo) drawLogo(ctx, assets.logo, cx, 196, 180, 145, T.logoBright, true);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 44px "FL Cinzel", Georgia, serif';
    ctx.fillStyle = T.ink;
    ctx.fillText(nom, cx, 340, 420);
    ctx.font = '600 18px "FL Montserrat", sans-serif';
    ctx.fillStyle = T.sub;
    ctx.fillText(sub, cx, 396, 420);
    if (frase) {
      ctx.font = 'italic 500 22px "FL Cormorant", Georgia, serif';
      ctx.fillStyle = T.muted;
      ctx.fillText(frase, cx, 452, 420);
    }
  } else if (lay === 'minimal') {
    if (conFoto) drawTaniaFade(ctx, fotoTania, 0, 0, 340, CARD_H, 'right', 0.28, helpers);
    ctx.strokeStyle = metal; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(80, 74); ctx.lineTo(CARD_W - 80, 74);
    ctx.moveTo(80, CARD_H - 74); ctx.lineTo(CARD_W - 80, CARD_H - 74);
    ctx.stroke();
    const cx = conFoto ? CARD_W * 0.60 : CARD_W / 2;
    if (assets.logo) drawLogo(ctx, assets.logo, cx, 178, 160, 120, T.logoBright, true);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '600 46px "FL Cormorant", Georgia, serif';
    ctx.fillStyle = T.ink;
    ctx.fillText(nom, cx, 310, 620);
    ctx.font = '600 17px "FL Montserrat", sans-serif';
    ctx.fillStyle = T.accent;
    ctx.fillText(sub.split('').join(' '), cx, 372, 620);
    if (frase) {
      ctx.font = 'italic 400 23px "FL Cormorant", Georgia, serif';
      ctx.fillStyle = T.muted;
      ctx.fillText(frase, cx, 434, 620);
    }
  } else if (lay === 'diagonal') {
    if (conFoto) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(430, 0); ctx.lineTo(310, CARD_H); ctx.lineTo(0, CARD_H);
      ctx.closePath(); ctx.clip();
      drawCoverImage(ctx, fotoTania, 0, 0, 440, CARD_H, 0.48, 0.14, 1.06);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, 0, 440, CARD_H);
      ctx.restore();
    } else {
      ctx.fillStyle = T.badgeBg;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(340, 0); ctx.lineTo(220, CARD_H); ctx.lineTo(0, CARD_H);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = metal; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(conFoto ? 430 : 340, 0); ctx.lineTo(conFoto ? 310 : 220, CARD_H); ctx.stroke();
    const cx = conFoto ? 705 : 640;
    if (assets.logo) drawLogo(ctx, assets.logo, cx, 178, 200, 145, T.logoBright, true);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 46px "FL Cinzel", Georgia, serif';
    ctx.fillStyle = T.ink;
    ctx.fillText(nom, cx, 336, 540);
    ctx.font = '600 19px "FL Montserrat", sans-serif';
    ctx.fillStyle = T.sub;
    ctx.fillText(sub, cx, 396, 540);
    if (frase) {
      ctx.font = 'italic 500 23px "FL Cormorant", Georgia, serif';
      ctx.fillStyle = T.muted;
      ctx.fillText(frase, cx, 456, 540);
    }
  } else if (lay === 'luxe') {
    if (conFoto) drawTaniaFade(ctx, fotoTania, 0, 0, 380, CARD_H, 'right', 0.36, helpers);
    drawMarcoExterior(ctx, CARD_W, CARD_H, T, 22);
    // Esquinas ornamentales extra
    ctx.strokeStyle = metal; ctx.lineWidth = 2.4;
    const L = 44;
    [[44, 44, 1, 1], [CARD_W - 44, 44, -1, 1], [44, CARD_H - 44, 1, -1], [CARD_W - 44, CARD_H - 44, -1, -1]].forEach(([x0, y0, dx, dy]) => {
      ctx.beginPath(); ctx.moveTo(x0, y0 + dy * L); ctx.lineTo(x0, y0); ctx.lineTo(x0 + dx * L, y0); ctx.stroke();
    });
    const cx = conFoto ? CARD_W * 0.62 : CARD_W / 2;
    ctx.beginPath(); ctx.arc(cx, 176, 86, 0, Math.PI * 2);
    ctx.strokeStyle = metal; ctx.lineWidth = 2; ctx.stroke();
    if (assets.logo) drawLogo(ctx, assets.logo, cx, 176, 150, 125, T.logoBright, true);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 50px "FL Cinzel", Georgia, serif';
    ctx.fillStyle = T.ink;
    ctx.fillText(nom, cx, 336, 560);
    ctx.font = '400 38px "FL Vibes", Georgia, serif';
    ctx.fillStyle = T.accent;
    ctx.fillText(String(t.subtitulo || 'Makeup Studio'), cx, 404, 560);
    if (frase) {
      ctx.font = '500 18px "FL Montserrat", sans-serif';
      ctx.fillStyle = T.muted;
      ctx.fillText(frase.toUpperCase(), cx, 476, 560);
    }
  } else {
    // 'clasica'
    if (conFoto) drawTaniaFade(ctx, fotoTania, 0, 0, 420, CARD_H, 'right', 0.42, helpers);
    drawMarcoExterior(ctx, CARD_W, CARD_H, T, 28);
    const cx = conFoto ? CARD_W * 0.63 : CARD_W / 2;
    const maxW = conFoto ? 560 : 840;
    if (assets.logo) drawLogo(ctx, assets.logo, cx, 188, 220, 170, T.logoBright, true);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 50px "FL Cinzel", Georgia, serif';
    ctx.fillStyle = T.ink;
    ctx.fillText(nom, cx, 356, maxW);
    ctx.strokeStyle = metal; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(cx - 180, 404); ctx.lineTo(cx - 18, 404); ctx.moveTo(cx + 18, 404); ctx.lineTo(cx + 180, 404); ctx.stroke();
    ctx.fillStyle = T.accent; ctx.font = '700 16px "FL Cinzel", serif'; ctx.fillText('✦', cx, 405);
    ctx.font = '600 21px "FL Montserrat", sans-serif'; ctx.fillStyle = T.sub; ctx.fillText(sub, cx, 448, maxW);
    if (frase) {
      ctx.font = 'italic 500 24px "FL Cormorant", Georgia, serif'; ctx.fillStyle = T.muted; ctx.fillText(frase, cx, 502, maxW);
    }
  }

  ctx.restore();
  if (conMarcas) drawMarcasCorte(ctx, ox, oy, CARD_W, CARD_H);
}

export function renderTarjetaDorsoDiseno(canvas, t, assets, T, helpers, { soloContenido = false } = {}) {
  const { CARD_W, CARD_H, BLEED, drawFondoTema, drawMarcoExterior, drawLogo, drawQr, drawMarcasCorte, gradiente, roundRectPath } = helpers;
  const conMarcas = !soloContenido && !!t.marcasCorte;
  const ox = conMarcas ? BLEED : 0;
  const oy = conMarcas ? BLEED : 0;
  const W = CARD_W + ox * 2;
  const H = CARD_H + oy * 2;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const ctx = canvas.getContext('2d');

  if (conMarcas) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath(); ctx.rect(ox - 18, oy - 18, CARD_W + 36, CARD_H + 36); ctx.clip();
    drawFondoTema(ctx, W, H, T);
    ctx.restore();
  } else {
    drawFondoTema(ctx, W, H, T);
  }

  ctx.save();
  ctx.translate(ox, oy);
  const metal = gradiente(ctx, 40, 0, CARD_W - 40, CARD_H, T.accentGrad);
  const lay = t.layout || 'clasica';
  const esps = parseBullets(t.especialidades, 4);
  const datos = [
    ['WhatsApp', t.whatsapp],
    ['Instagram', t.instagram],
    ['Web', t.web],
    ['Estudio', t.direccion],
    ['Horarios', t.horario],
  ].filter(([, v]) => String(v || '').trim());

  const drawQrCol = (colCX, qrY = 124, qrSz = 220) => {
    if (t.mostrarQr && t.qrUrl && t.qrUrl.trim()) {
      const qrX = colCX - qrSz / 2;
      ctx.save();
      roundRectPath(ctx, qrX - 8, qrY - 8, qrSz + 16, qrSz + 16, 16);
      ctx.strokeStyle = metal; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
      drawQr(ctx, t.qrUrl.trim(), qrX, qrY, qrSz, T.oscuro);
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.font = '700 15px "FL Cinzel", Georgia, serif'; ctx.fillStyle = T.ink;
      ctx.fillText(String(t.qrEtiqueta || 'ESCANEÁ Y RESERVÁ').toUpperCase(), colCX, qrY + qrSz + 22, 260);
      ctx.font = 'italic 500 19px "FL Cormorant", Georgia, serif'; ctx.fillStyle = T.sub;
      ctx.fillText('Turnos & Academia Online', colCX, qrY + qrSz + 48, 260);
    } else if (assets.logo) {
      drawLogo(ctx, assets.logo, colCX, CARD_H / 2 - 18, 210, 210, T.logoBright);
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.font = 'italic 500 21px "FL Cormorant", Georgia, serif'; ctx.fillStyle = T.sub;
      ctx.fillText(String(t.fraseFrente || 'Atención con turno previo'), colCX, CARD_H / 2 + 96, 260);
    }
  };

  if (lay === 'editorial') {
    // Banda superior de encabezado
    ctx.fillStyle = T.badgeBg;
    ctx.fillRect(0, 0, CARD_W, 118);
    ctx.fillStyle = metal;
    ctx.fillRect(0, 118, CARD_W, 4);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = '700 32px "FL Cinzel", Georgia, serif'; ctx.fillStyle = T.badgeInk;
    ctx.fillText(String(t.nombre || 'Tania Sanabria').toUpperCase(), 64, 48, 620);
    ctx.font = '600 15px "FL Montserrat", sans-serif'; ctx.fillStyle = T.badgeInk; ctx.globalAlpha = 0.85;
    ctx.fillText(String(t.subtitulo || 'Makeup Studio Professional').toUpperCase(), 64, 86, 620);
    ctx.globalAlpha = 1;
    let y = 152;
    for (const esp of esps) {
      ctx.font = '700 15px "FL Cinzel", serif'; ctx.fillStyle = T.accent; ctx.fillText('✦', 64, y + 8);
      ctx.font = '600 18px "FL Montserrat", sans-serif'; ctx.fillStyle = T.ink; ctx.fillText(esp, 90, y + 8, 560);
      y += 34;
    }
    let cy = 312;
    for (const [k, v] of datos) {
      ctx.font = '700 13px "FL Montserrat", sans-serif'; ctx.fillStyle = T.accent; ctx.fillText(k.toUpperCase(), 64, cy + 6);
      ctx.font = '500 17px "FL Montserrat", sans-serif'; ctx.fillStyle = T.ink; ctx.fillText(String(v).trim(), 174, cy + 6, 490);
      cy += 38;
    }
    drawQrCol(860, 166, 210);
  } else if (lay === 'minimal') {
    ctx.strokeStyle = metal; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(64, 62); ctx.lineTo(CARD_W - 64, 62);
    ctx.moveTo(64, CARD_H - 62); ctx.lineTo(CARD_W - 64, CARD_H - 62);
    ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '600 34px "FL Cormorant", Georgia, serif'; ctx.fillStyle = T.ink;
    ctx.fillText(String(t.nombre || 'Tania Sanabria').toUpperCase(), 68, 86, 560);
    let y = 148;
    for (const esp of esps) {
      ctx.font = '500 18px "FL Montserrat", sans-serif'; ctx.fillStyle = T.sub;
      ctx.fillText(`—  ${esp}`, 68, y, 560);
      y += 32;
    }
    let cy = 304;
    for (const [k, v] of datos) {
      ctx.font = '700 13px "FL Montserrat", sans-serif'; ctx.fillStyle = T.accent; ctx.fillText(k.toUpperCase(), 68, cy + 3);
      ctx.font = '500 17px "FL Montserrat", sans-serif'; ctx.fillStyle = T.ink; ctx.fillText(String(v).trim(), 176, cy, 480);
      cy += 36;
    }
    drawQrCol(848, 128, 210);
  } else if (lay === 'diagonal') {
    ctx.fillStyle = T.badgeBg;
    ctx.beginPath(); ctx.moveTo(CARD_W - 140, 0); ctx.lineTo(CARD_W, 0); ctx.lineTo(CARD_W, 140); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = metal; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(CARD_W - 140, 0); ctx.lineTo(CARD_W, 140); ctx.stroke();
    drawMarcoExterior(ctx, CARD_W, CARD_H, T, 24);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '700 32px "FL Cinzel", Georgia, serif'; ctx.fillStyle = T.ink;
    ctx.fillText(String(t.nombre || 'Tania Sanabria').toUpperCase(), 70, 62, 560);
    ctx.font = '600 15px "FL Montserrat", sans-serif'; ctx.fillStyle = T.accent;
    ctx.fillText(String(t.subtitulo || 'Makeup Studio Professional').toUpperCase(), 70, 106, 560);
    let y = 156;
    for (const esp of esps) {
      ctx.font = '600 18px "FL Montserrat", sans-serif'; ctx.fillStyle = T.ink;
      ctx.fillText(`▸  ${esp}`, 70, y, 560);
      y += 33;
    }
    let cy = 320;
    for (const [k, v] of datos) {
      ctx.font = '700 13px "FL Montserrat", sans-serif'; ctx.fillStyle = T.accent; ctx.fillText(k.toUpperCase(), 70, cy + 3);
      ctx.font = '500 17px "FL Montserrat", sans-serif'; ctx.fillStyle = T.ink; ctx.fillText(String(v).trim(), 180, cy, 480);
      cy += 38;
    }
    drawQrCol(848, 134, 212);
  } else {
    // 'clasica', 'arco', 'luxe' (panel diferenciado en luxe/arco)
    drawMarcoExterior(ctx, CARD_W, CARD_H, T, lay === 'luxe' ? 22 : 28);
    if (lay === 'luxe' || lay === 'arco') {
      roundRectPath(ctx, 690, 62, 306, CARD_H - 124, 20);
      ctx.fillStyle = T.cardBg; ctx.fill();
      ctx.strokeStyle = T.cardBorder; ctx.lineWidth = 1.6; ctx.stroke();
    } else {
      ctx.strokeStyle = T.cardBorder; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(696, 74); ctx.lineTo(696, CARD_H - 74); ctx.stroke();
    }
    const leftX = 72, leftW = 585;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '700 32px "FL Cinzel", Georgia, serif'; ctx.fillStyle = T.ink;
    ctx.fillText(String(t.nombre || 'Tania Sanabria').toUpperCase(), leftX, 66, leftW);
    ctx.font = '600 15px "FL Montserrat", sans-serif'; ctx.fillStyle = T.accent;
    ctx.fillText(String(t.subtitulo || 'Makeup Studio Professional').toUpperCase(), leftX, 110, leftW);
    ctx.strokeStyle = metal; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(leftX, 142); ctx.lineTo(leftX + 260, 142); ctx.stroke();
    let y = 164;
    for (const esp of esps) {
      ctx.font = '700 16px "FL Cinzel", serif'; ctx.fillStyle = T.accent; ctx.fillText('✦', leftX, y + 2);
      ctx.font = '600 19px "FL Montserrat", sans-serif'; ctx.fillStyle = T.ink; ctx.fillText(esp, leftX + 26, y, leftW - 30);
      y += 33;
    }
    let cy = 328;
    for (const [k, v] of datos) {
      ctx.font = '700 14px "FL Montserrat", sans-serif'; ctx.fillStyle = T.accent; ctx.fillText(k.toUpperCase(), leftX, cy + 3);
      ctx.font = '500 18px "FL Montserrat", sans-serif'; ctx.fillStyle = T.ink; ctx.fillText(String(v).trim(), leftX + 112, cy, leftW - 114);
      cy += 38;
    }
    drawQrCol(843, 124, 220);
  }

  ctx.restore();
  if (conMarcas) drawMarcasCorte(ctx, ox, oy, CARD_W, CARD_H);
}
