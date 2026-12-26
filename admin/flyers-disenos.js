/* flyers-disenos.js · 20 composiciones por categoría (10 clásicos + 10 estilo Portada Vogue) + 6 Tarjetas
 * Incluye soporte de capas interactivas (Logo, Título, Subtítulo/Precio/Detalles, Foto Modelo, Foto de Tania)
 * con arrastre (dx, dy) y escala (scale) en tiempo real y exportación PNG limpia en alta resolución.
 */

export const LAYOUTS_FLYER = [
  'clasico', 'portada', 'editorial', 'arco', 'duo',
  'minimal', 'diagonal', 'flotante', 'tipografico', 'especial',
  'vogue_masthead', 'vogue_bazaar', 'vogue_elle', 'vogue_noir', 'vogue_marfil',
  'vogue_asimetrica', 'vogue_marco_fino', 'vogue_monocromo', 'vogue_doble_titular', 'vogue_lujo_dorado',
];

export const VOGUE_LAYOUTS = new Set([
  'portada',
  'vogue_masthead', 'vogue_bazaar', 'vogue_elle', 'vogue_noir', 'vogue_marfil',
  'vogue_asimetrica', 'vogue_marco_fino', 'vogue_monocromo', 'vogue_doble_titular', 'vogue_lujo_dorado',
]);

export const CAPAS_META = [
  { id: 'logo', nombre: 'Logo', corto: 'Logo' },
  { id: 'titulo', nombre: 'Título / Encabezado', corto: 'Título' },
  { id: 'detalles', nombre: 'Subtítulo / Precio / Detalles', corto: 'Detalles' },
  { id: 'foto', nombre: 'Foto Modelo', corto: 'Foto' },
  { id: 'tania', nombre: 'Foto de Tania', corto: 'Tania' },
];

export const CATEGORIAS_META = {
  social: { id: 'social', nombre: 'Social & Alta Gama', temaBase: 'editorial-marfil' },
  novias: { id: 'novias', nombre: 'Novias & Quince', temaBase: 'novias-champagne' },
  academia: { id: 'academia', nombre: 'Cursos & Academia', temaBase: 'academia-noir' },
  artistico: { id: 'artistico', nombre: 'Artístico & FX', temaBase: 'artistico-fx' },
  eventos: { id: 'eventos', nombre: 'Eventos & Glitter', temaBase: 'eventos-neon' },
  bordo: { id: 'bordo', nombre: 'Bordó Editorial', temaBase: 'bordo-dorado' },
};

const NOMBRES_VOGUE_CAT = {
  social: [
    ['Vogue Masthead', 'bordo-dorado'],
    ['Harper\'s Bazaar', 'editorial-marfil'],
    ['Elle Editorial', 'academia-noir'],
    ['Vogue Noir & Oro', 'academia-noir'],
    ['Atelier Marfil', 'editorial-marfil'],
    ['Portada Asimétrica', 'bordo-dorado'],
    ['L\'Officiel Marco', 'novias-champagne'],
    ['Edición Monocromo', 'academia-noir'],
    ['Doble Titular', 'bordo-dorado'],
    ['Vogue Oro Puro', 'academia-noir'],
  ],
  novias: [
    ['Vogue Novias', 'novias-champagne'],
    ['Bazaar Bridal', 'editorial-marfil'],
    ['Elle Couture', 'novias-champagne'],
    ['Noir Nupcial', 'academia-noir'],
    ['Marfil Alta Costura', 'editorial-marfil'],
    ['Asimétrica Novia', 'novias-champagne'],
    ['L\'Officiel Velo', 'novias-champagne'],
    ['Monocromo Bridal', 'academia-noir'],
    ['Doble Titular Novia', 'novias-champagne'],
    ['Oro Champagne', 'novias-champagne'],
  ],
  academia: [
    ['Vogue Academia', 'academia-noir'],
    ['Bazaar Master', 'editorial-marfil'],
    ['Elle Formación', 'academia-noir'],
    ['Noir Cátedra', 'academia-noir'],
    ['Marfil Diploma', 'editorial-marfil'],
    ['Espina Editorial', 'bordo-dorado'],
    ['L\'Officiel Pro', 'academia-noir'],
    ['Monocromo Pro', 'academia-noir'],
    ['Doble Titular Pro', 'academia-noir'],
    ['Oro Maestro', 'academia-noir'],
  ],
  artistico: [
    ['Vogue Art FX', 'artistico-fx'],
    ['Bazaar Fantasía', 'artistico-fx'],
    ['Elle Escena', 'artistico-fx'],
    ['Noir Impacto', 'artistico-fx'],
    ['Galería Couture', 'editorial-marfil'],
    ['Asimétrica FX', 'artistico-fx'],
    ['L\'Officiel Arte', 'artistico-fx'],
    ['Monocromo FX', 'artistico-fx'],
    ['Doble Titular FX', 'eventos-neon'],
    ['Oro Escénico', 'artistico-fx'],
  ],
  eventos: [
    ['Vogue Night', 'eventos-neon'],
    ['Bazaar Glitter', 'eventos-neon'],
    ['Elle Party VIP', 'bordo-dorado'],
    ['Noir Fiesta', 'academia-noir'],
    ['Atelier Gala', 'editorial-marfil'],
    ['Asimétrica Glow', 'eventos-neon'],
    ['L\'Officiel Gala', 'bordo-dorado'],
    ['Monocromo Night', 'eventos-neon'],
    ['Doble Titular VIP', 'eventos-neon'],
    ['Oro Gala', 'academia-noir'],
  ],
  bordo: [
    ['Vogue Bordó', 'bordo-dorado'],
    ['Bazaar Rubí', 'bordo-dorado'],
    ['Elle Burdeos', 'bordo-dorado'],
    ['Noir & Rubí', 'bordo-dorado'],
    ['Marfil & Bordó', 'editorial-marfil'],
    ['Espina Bordó', 'bordo-dorado'],
    ['L\'Officiel Rubí', 'bordo-dorado'],
    ['Monocromo Rubí', 'bordo-dorado'],
    ['Doble Titular Rubí', 'bordo-dorado'],
    ['Oro & Bordó', 'bordo-dorado'],
  ],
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
    ...NOMBRES_VOGUE_CAT.social,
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
    ...NOMBRES_VOGUE_CAT.novias,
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
    ...NOMBRES_VOGUE_CAT.academia,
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
    ...NOMBRES_VOGUE_CAT.artistico,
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
    ...NOMBRES_VOGUE_CAT.eventos,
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
    ...NOMBRES_VOGUE_CAT.bordo,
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
      vogue: VOGUE_LAYOUTS.has(LAYOUTS_FLYER[idx]),
      nuevo: idx >= 10,
    })),
  ])
);

export const DISENOS_TARJETA = [
  { id: 'clasica', num: '01', nombre: 'Clásica Studio' },
  { id: 'editorial', num: '02', nombre: 'Banda Editorial' },
  { id: 'arco', num: '03', nombre: 'Arco Boutique' },
  { id: 'minimal', num: '04', nombre: 'Minimalista' },
  { id: 'diagonal', num: '05', nombre: 'Corte Diagonal' },
  { id: 'luxe', num: '06', nombre: 'Luxe Oro' },
];

export function categoriaParaItem(item) {
  if (!item) return 'social';
  const id = String(item.id || '').toLowerCase();
  const cat = String(item.categoria || '').toLowerCase();
  const txt = `${id} ${item.nombre || ''}`.toLowerCase();
  if (cat === 'academia' || id.startsWith('curso-') || /curso|perfeccionamiento|automaquillaje|academia/.test(txt)) return 'academia';
  if (/novia|quince|15/.test(txt)) return 'novias';
  if (/artistico|fx|caracteriz|halloween|fantas/.test(txt)) return 'artistico';
  if (/glitter|neon|evento|fiesta/.test(txt)) return 'eventos';
  return 'social';
}

export function categoriaParaTema(temaId) {
  if (temaId === 'novias-champagne') return 'novias';
  if (temaId === 'academia-noir') return 'academia';
  if (temaId === 'artistico-fx') return 'artistico';
  if (temaId === 'eventos-neon') return 'eventos';
  if (temaId === 'bordo-dorado') return 'bordo';
  return 'social';
}

export function miniSvgFlyer(layout) {
  const s = 'stroke="currentColor" fill="none" stroke-width="1.5"';
  const f = 'fill="currentColor" opacity="0.22"';
  const a = 'fill="currentColor" opacity="0.65"';
  const w = 'fill="#fff" opacity="0.9"';
  const inner = {
    clasico: `<rect x="3" y="3" width="38" height="48" rx="3" ${s}/><rect x="7" y="10" width="30" height="19" rx="2" ${f}/><rect x="11" y="33" width="22" height="3" rx="1" ${a}/><rect x="9" y="39" width="26" height="2" rx="1" opacity="0.4" fill="currentColor"/><rect x="13" y="44" width="18" height="4" rx="2" ${a}/>`,
    portada: `<rect x="2" y="2" width="40" height="50" rx="2" ${f}/><rect x="2" y="30" width="40" height="22" rx="2" fill="currentColor" opacity="0.42"/><rect x="7" y="34" width="30" height="4.5" rx="1" ${w}/><rect x="10" y="41" width="24" height="2" rx="1" fill="#fff" opacity="0.7"/><rect x="12" y="46" width="20" height="3.5" rx="1.5" fill="#fff" opacity="0.85"/>`,
    editorial: `<rect x="2" y="2" width="40" height="24" ${f}/><line x1="2" y1="26" x2="42" y2="26" ${s}/><rect x="5" y="30" width="20" height="3.5" rx="1" ${a}/><rect x="5" y="36" width="17" height="11" rx="1" opacity="0.22" fill="currentColor"/><rect x="25" y="36" width="14" height="11" rx="2" ${s}/>`,
    arco: `<rect x="3" y="3" width="38" height="48" rx="2" ${s}/><path d="M11 31 V19 A11 11 0 0 1 33 19 V31 Z" ${f} stroke="currentColor" stroke-width="1.3"/><rect x="10" y="35" width="24" height="3" rx="1" ${a}/><rect x="14" y="41" width="16" height="2" rx="1" opacity="0.45" fill="currentColor"/><rect x="13" y="45" width="18" height="3.5" rx="1.5" ${a}/>`,
    duo: `<rect x="4" y="9" width="21" height="22" rx="2" ${f}/><rect x="27" y="9" width="13" height="22" rx="2" fill="currentColor" opacity="0.38"/><rect x="5" y="35" width="28" height="3.5" rx="1" ${a}/><rect x="5" y="41" width="34" height="2" rx="1" opacity="0.4" fill="currentColor"/><rect x="5" y="45" width="18" height="4" rx="2" ${a}/>`,
    minimal: `<rect x="12" y="12" width="24" height="20" ${s} opacity="0.5"/><rect x="9" y="9" width="24" height="20" ${f}/><rect x="9" y="35" width="26" height="2.8" rx="1" ${a}/><line x1="15" y1="40" x2="29" y2="40" ${s}/><rect x="12" y="44" width="20" height="3.5" rx="1" ${s}/>`,
    diagonal: `<polygon points="2,2 42,2 42,22 2,31" ${f}/><line x1="2" y1="31" x2="42" y2="22" stroke="currentColor" stroke-width="2"/><rect x="6" y="34" width="26" height="3.5" rx="1" ${a}/><rect x="6" y="40" width="20" height="2" rx="1" opacity="0.4" fill="currentColor"/><rect x="6" y="45" width="32" height="4" rx="2" ${a}/>`,
    flotante: `<rect x="2" y="2" width="40" height="50" rx="2" ${f}/><rect x="6" y="17" width="32" height="30" rx="3" fill="#fff" opacity="0.88" stroke="currentColor" stroke-width="1.3"/><rect x="11" y="22" width="22" height="3" rx="1" ${a}/><rect x="10" y="28" width="24" height="2" rx="1" opacity="0.4" fill="currentColor"/><rect x="13" y="39" width="18" height="4" rx="2" ${a}/>`,
    tipografico: `<rect x="5" y="6" width="34" height="5" rx="1" ${a}/><rect x="9" y="13" width="26" height="2" rx="1" opacity="0.45" fill="currentColor"/><rect x="5" y="18" width="34" height="17" rx="2" ${f}/><rect x="5" y="38" width="16" height="10" rx="1" opacity="0.22" fill="currentColor"/><rect x="23" y="38" width="16" height="10" rx="2" ${a}/>`,
    especial: `<polygon points="7,3 41,3 41,47 37,51 3,51 3,7" ${s}/><polygon points="10,10 36,10 36,27 32,31 8,31 8,14" ${f}/><circle cx="35" cy="36" r="5" ${a}/><rect x="7" y="35" width="20" height="3.5" rx="1" ${a}/><rect x="7" y="42" width="26" height="4" rx="2" ${a}/>`,
    // 10 nuevos diseños estilo Vogue
    vogue_masthead: `<rect x="2" y="2" width="40" height="50" rx="2" ${f}/><rect x="5" y="5" width="34" height="7" rx="1" ${a}/><line x1="5" y1="14" x2="39" y2="14" ${s} opacity="0.7"/><rect x="5" y="34" width="24" height="4" rx="1" ${w}/><rect x="5" y="40" width="34" height="3" rx="1" fill="#fff" opacity="0.6"/><rect x="5" y="45" width="34" height="4" rx="1" ${a}/>`,
    vogue_bazaar: `<rect x="2" y="2" width="40" height="50" rx="1" ${s}/><rect x="5" y="5" width="34" height="44" ${f}/><rect x="7" y="7" width="20" height="6" rx="1" ${a}/><line x1="36" y1="12" x2="36" y2="34" ${s} opacity="0.7"/><rect x="7" y="36" width="26" height="4" rx="1" ${w}/><rect x="7" y="42" width="28" height="4" rx="1" ${a}/>`,
    vogue_elle: `<rect x="2" y="2" width="40" height="50" rx="2" ${f}/><line x1="6" y1="7" x2="38" y2="7" ${s}/><rect x="2" y="31" width="40" height="21" fill="currentColor" opacity="0.52"/><rect x="6" y="27" width="32" height="6" rx="1" ${w}/><rect x="6" y="37" width="14" height="10" rx="1" fill="#fff" opacity="0.4"/><rect x="23" y="37" width="15" height="10" rx="1" ${a}/>`,
    vogue_noir: `<rect x="2" y="2" width="40" height="50" rx="2" fill="currentColor" opacity="0.75"/><rect x="5" y="5" width="34" height="6" rx="1" ${w}/><rect x="6" y="14" width="32" height="25" ${f} stroke="#fff" stroke-width="1"/><rect x="18" y="33" width="22" height="14" rx="1" fill="#fff" opacity="0.85"/><rect x="6" y="42" width="10" height="5" rx="1" ${w}/>`,
    vogue_marfil: `<rect x="2" y="2" width="40" height="50" rx="1" fill="currentColor" opacity="0.08" stroke="currentColor" stroke-width="1.4"/><rect x="6" y="5" width="32" height="5" rx="1" ${a}/><rect x="7" y="13" width="30" height="24" ${f}/><line x1="7" y1="40" x2="37" y2="40" ${s}/><rect x="9" y="43" width="26" height="4" rx="1" ${a}/>`,
    vogue_asimetrica: `<rect x="2" y="2" width="14" height="50" fill="currentColor" opacity="0.65"/><rect x="16" y="2" width="26" height="50" ${f}/><line x1="8" y1="8" x2="8" y2="26" stroke="#fff" stroke-width="1.8"/><rect x="6" y="30" width="30" height="6" rx="1" ${w}/><rect x="6" y="41" width="32" height="6" rx="1" ${a}/>`,
    vogue_marco_fino: `<rect x="2" y="2" width="40" height="50" rx="2" ${f}/><rect x="5" y="5" width="34" height="44" ${s}/><rect x="7" y="7" width="30" height="40" stroke="currentColor" fill="none" stroke-width="0.8" opacity="0.6"/><rect x="11" y="9" width="22" height="4" rx="1" ${w}/><rect x="9" y="34" width="26" height="4" rx="1" ${w}/><rect x="10" y="41" width="24" height="4" rx="1" ${a}/>`,
    vogue_monocromo: `<rect x="2" y="2" width="40" height="50" rx="2" fill="currentColor" opacity="0.45"/><rect x="6" y="6" width="22" height="5" rx="1" ${w}/><rect x="29" y="6" width="9" height="12" rx="1" fill="#fff" opacity="0.35"/><rect x="6" y="33" width="32" height="6" rx="1" ${a}/><rect x="6" y="42" width="32" height="5" rx="1" ${w}/>`,
    vogue_doble_titular: `<rect x="2" y="2" width="40" height="50" rx="2" ${f}/><rect x="5" y="5" width="34" height="6" rx="1" ${w}/><circle cx="35" cy="17" r="4" ${a}/><rect x="5" y="32" width="34" height="5" rx="1" ${w}/><rect x="5" y="40" width="34" height="8" rx="1" fill="currentColor" opacity="0.55"/>`,
    vogue_lujo_dorado: `<rect x="2" y="2" width="40" height="50" rx="2" ${f}/><rect x="5" y="5" width="34" height="6" rx="1" ${a}/><line x1="5" y1="13" x2="39" y2="13" stroke="currentColor" stroke-width="1.4"/><rect x="6" y="33" width="32" height="15" rx="2" fill="currentColor" opacity="0.55" stroke="currentColor" stroke-width="1"/><rect x="10" y="36" width="24" height="3.5" rx="1" ${w}/><rect x="12" y="42" width="20" height="3.5" rx="1" ${a}/>`,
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

// ================================================================== Helpers de capas interactivas
function getCapa(f, id) {
  const c = f && f.capas && f.capas[id];
  return {
    dx: Number(c?.dx || 0),
    dy: Number(c?.dy || 0),
    scale: Math.max(0.5, Math.min(2.2, Number(c?.scale || 1))),
  };
}

function mergeBox(tracker, id, box) {
  if (!tracker || !id || !box) return;
  const prev = tracker[id];
  if (!prev) {
    tracker[id] = { ...box };
  } else {
    const x1 = Math.min(prev.x, box.x);
    const y1 = Math.min(prev.y, box.y);
    const x2 = Math.max(prev.x + prev.w, box.x + box.w);
    const y2 = Math.max(prev.y + prev.h, box.y + box.h);
    tracker[id] = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
}

function withLayer(ctx, f, id, baseBox, drawFn, helpers) {
  const tracker = helpers && helpers._hitBoxes;
  const activeStack = helpers && helpers._activeLayers;
  if (activeStack && activeStack.has(id)) {
    drawFn();
    return;
  }
  const t = getCapa(f, id);
  const cx = baseBox.x + baseBox.w / 2;
  const cy = baseBox.y + baseBox.h / 2;
  if (activeStack) activeStack.add(id);
  ctx.save();
  if (t.dx || t.dy || t.scale !== 1) {
    ctx.translate(cx + t.dx, cy + t.dy);
    ctx.scale(t.scale, t.scale);
    ctx.translate(-cx, -cy);
  }
  try {
    drawFn();
  } finally {
    ctx.restore();
    if (activeStack) activeStack.delete(id);
  }
  const sw = baseBox.w * t.scale;
  const sh = baseBox.h * t.scale;
  mergeBox(tracker, id, {
    x: cx + t.dx - sw / 2,
    y: cy + t.dy - sh / 2,
    w: sw,
    h: sh,
  });
}

function drawSelectionOverlay(ctx, hitBoxes, capaActiva, f, W, H) {
  const box = hitBoxes && capaActiva ? hitBoxes[capaActiva] : null;
  if (!box) return;
  const pad = 10;
  const x = Math.max(6, Math.min(W - 20, box.x - pad));
  const y = Math.max(6, Math.min(H - 20, box.y - pad));
  const w = Math.min(W - x - 6, box.w + pad * 2);
  const h = Math.min(H - y - 6, box.h + pad * 2);

  ctx.save();
  // Marco dorado punteado sutil
  ctx.strokeStyle = 'rgba(20, 15, 10, 0.55)';
  ctx.lineWidth = 6;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(x, y, w, h);

  ctx.strokeStyle = '#f0cc75';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(x, y, w, h);
  ctx.setLineDash([]);

  // 4 tiradores de esquina
  const hs = 14;
  const corners = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#fff9ec';
    ctx.strokeStyle = '#b4832c';
    ctx.lineWidth = 2.5;
    ctx.fillRect(cx - hs / 2, cy - hs / 2, hs, hs);
    ctx.strokeRect(cx - hs / 2, cy - hs / 2, hs, hs);
  }

  // Etiqueta flotante con nombre de capa y porcentaje
  const meta = CAPAS_META.find((c) => c.id === capaActiva);
  const t = getCapa(f, capaActiva);
  const label = `${meta ? meta.corto : capaActiva} · ${Math.round(t.scale * 100)}%`;
  ctx.font = '700 22px "FL Montserrat", sans-serif';
  const tw = ctx.measureText(label).width;
  const pw = tw + 28;
  const ph = 38;
  const px = Math.max(12, Math.min(W - pw - 12, x + w / 2 - pw / 2));
  const py = y >= ph + 16 ? y - ph - 10 : Math.min(H - ph - 12, y + 12);
  ctx.fillStyle = 'rgba(20, 15, 10, 0.88)';
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 19);
  ctx.fill();
  ctx.strokeStyle = '#f0cc75';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f7e2aa';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, px + pw / 2, py + ph / 2 + 1);
  ctx.restore();
}

// ================================================================== Helpers tipográficos editoriales (Vogue)
function drawTrackedText(ctx, text, x, y, tracking = 8, align = 'center', maxW = 0) {
  const str = String(text || '');
  if (!str) return 0;
  const chars = Array.from(str);
  let totalW = 0;
  const widths = chars.map((ch) => {
    const w = ctx.measureText(ch).width;
    totalW += w;
    return w;
  });
  totalW += tracking * Math.max(0, chars.length - 1);
  const scaleX = maxW > 0 && totalW > maxW ? maxW / totalW : 1;
  ctx.save();
  ctx.translate(x, y);
  if (scaleX < 1) ctx.scale(scaleX, 1);
  let cx = align === 'center' ? -totalW / 2 : align === 'right' ? -totalW : 0;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cx, 0);
    cx += widths[i] + tracking;
  }
  ctx.restore();
  return totalW * scaleX;
}

function drawEditorialBarcode(ctx, x, y, w, h, color = 'rgba(255,255,255,0.75)') {
  ctx.save();
  ctx.fillStyle = color;
  const pattern = [2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 2];
  const total = pattern.reduce((a, b) => a + b, 0) + pattern.length;
  const unit = w / total;
  let cx = x;
  for (let i = 0; i < pattern.length; i++) {
    const bw = pattern[i] * unit;
    ctx.fillRect(cx, y, bw, h);
    cx += bw + unit;
  }
  ctx.restore();
}

function drawEditorialSeal(ctx, cx, cy, r, line1, line2, accent, bg = 'rgba(18,14,10,0.78)') {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 7, 0, Math.PI * 2);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 13px "FL Montserrat", sans-serif';
  ctx.fillText(line1.toUpperCase(), cx, cy - 10, r * 1.6);
  ctx.font = '700 18px "FL Cinzel", Georgia, serif';
  ctx.fillText(line2.toUpperCase(), cx, cy + 12, r * 1.6);
  ctx.restore();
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
  const { gradiente, drawCoverImageRaw, drawCoverImage, roundRectPath } = helpers;
  const cover = drawCoverImageRaw || drawCoverImage;
  const f = helpers._flyer || {};
  const box = { x: cx - r - 6, y: cy - r - 6, w: (r + 6) * 2, h: (r + 6) * 2 + (label && label.trim() ? 22 : 0) };
  withLayer(ctx, f, 'tania', box, () => {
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
    cover(ctx, img, cx - r, cy - r, r * 2, r * 2, 0.5, 0.14, 1.06);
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
  }, helpers);
}

function drawCtaButton(ctx, text, x, y, w, h, T, helpers, outline = false) {
  const txt = String(text || 'Reservá tu turno').trim().toUpperCase();
  const { gradiente, roundRectPath } = helpers;
  ctx.save();
  roundRectPath(ctx, x, y, w, h, h / 2);
  if (outline) {
    ctx.fillStyle = 'transparent';
    ctx.strokeStyle = T.accent;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  } else {
    ctx.fillStyle = gradiente(ctx, x, y, x + w, y + h, T.ctaBg);
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    ctx.fill();
  }
  ctx.shadowColor = 'transparent';
  ctx.font = '700 18px "FL Montserrat", sans-serif';
  ctx.fillStyle = outline ? T.ink : T.ctaInk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, x + w / 2, y + h / 2 + 1, w - 28);
  ctx.restore();
}

function drawFooter(ctx, f, T, W, y, padX = 64, forceLight = false) {
  const parts = [];
  if (f.whatsapp) parts.push(`WhatsApp ${f.whatsapp}`);
  if (f.instagram) parts.push(f.instagram);
  if (f.web) parts.push(f.web);
  ctx.save();
  ctx.font = '600 17px "FL Montserrat", sans-serif';
  ctx.fillStyle = forceLight ? 'rgba(255,250,245,0.88)' : T.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(parts.join('   ·   '), W / 2, y, W - padX * 2);
  if (f.ubicacion) {
    ctx.font = '500 15px "FL Montserrat", sans-serif';
    ctx.globalAlpha = 0.82;
    ctx.fillText(f.ubicacion, W / 2, y + 26, W - padX * 2);
  }
  ctx.restore();
}

function drawBulletsList(ctx, bullets, x, y, maxW, T, opts = {}) {
  if (!bullets || !bullets.length) return y;
  const {
    fontSize = 21,
    lineH = 36,
    ink = T.ink,
    accent = T.accent,
    align = 'left',
    bullet = '✦',
    maxLines = 4,
    helpers = null,
  } = opts;
  const list = bullets.slice(0, maxLines);
  const h = list.length * lineH;
  const boxX = align === 'center' ? x - maxW / 2 : x;
  const drawBody = () => {
    ctx.save();
    ctx.font = `500 ${fontSize}px "FL Montserrat", sans-serif`;
    ctx.textBaseline = 'middle';
    let cy = y;
    for (const b of list) {
      if (align === 'center') {
        ctx.textAlign = 'center';
        ctx.fillStyle = ink;
        ctx.fillText(`${bullet}  ${b}`, x, cy + lineH / 2, maxW);
      } else {
        ctx.textAlign = 'left';
        ctx.fillStyle = accent;
        ctx.fillText(bullet, x, cy + lineH / 2);
        ctx.fillStyle = ink;
        ctx.fillText(b, x + 26, cy + lineH / 2, maxW - 26);
      }
      cy += lineH;
    }
    ctx.restore();
  };
  const hlp = helpers || ctx._flHelpers;
  if (hlp && hlp._flyer) {
    withLayer(ctx, hlp._flyer, 'detalles', { x: boxX, y, w: maxW, h }, drawBody, hlp);
  } else {
    drawBody();
  }
  return y + h;
}

function drawPhotoBox(ctx, img, x, y, w, h, f, T, helpers, opts = {}) {
  const { radius = 24, chamfer = 0, arch = false, borderW = 2.4, shadow = true, layerId = 'foto', overrideFy = null, overrideZoom = null, filter = '' } = opts;
  const { gradiente, roundRectPath, chamferRectPath, drawCoverImageRaw, drawCoverImage } = helpers;
  const cover = drawCoverImageRaw || drawCoverImage;
  const capa = getCapa(f, layerId);
  const drawInner = () => {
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
      if (filter) ctx.filter = filter;
      const baseFy = overrideFy != null ? overrideFy : Number(f.fotoFy ?? 0.25);
      const baseZoom = overrideZoom != null ? overrideZoom : Number(f.fotoZoom ?? 1);
      if (layerId === 'foto') {
        cover(ctx, img, x, y, w, h, 0.5, baseFy, baseZoom * capa.scale, capa.dx, capa.dy);
      } else {
        cover(ctx, img, x, y, w, h, 0.5, baseFy, baseZoom);
      }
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
  };

  if (layerId === 'tania') {
    withLayer(ctx, f, 'tania', { x, y, w, h }, drawInner, helpers);
  } else {
    drawInner();
    mergeBox(helpers && helpers._hitBoxes, layerId, { x, y, w, h });
  }
}

function drawPriceRibbon(ctx, f, T, x, y, w, h, helpers, opts = {}) {
  const { roundRectPath } = helpers;
  const { darkGlass = false, ctaOutline = false } = opts;
  withLayer(ctx, f, 'detalles', { x, y, w, h }, () => {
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
  }, helpers);
}

// ================================================================== 10 COMPOSICIONES CLÁSICAS DE FLYER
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
  const _titY0 = y;
  const _titH = Math.max(tit.size * 1.15, tit.lines.length * tit.size * 1.14);
  withLayer(ctx, f, 'titulo', { x: (W / 2) - (W - 136) / 2, y: _titY0 - 6, w: W - 136, h: _titH + 12 }, () => {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
      let _ty = _titY0;
    for (const ln of tit.lines) {
      ctx.fillText(ln, W / 2, _ty, W - 136);
      _ty += tit.size * 1.14;
    }
  }, helpers);
  y += _titH;

  if (f.subtitulo) {
    y += 6;
    ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
    const subLines = wrapText(ctx, f.subtitulo, W - 160, 2);
    const _subY0 = y;
    const _subStep = esHist ? 34 : 29;
    const _subH = Math.max(_subStep, subLines.length * _subStep);
    withLayer(ctx, f, 'detalles', { x: W / 2 - (W - 150) / 2, y: _subY0 - 4, w: W - 150, h: _subH + 8 }, () => {
      ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = T.sub;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      let _sy = _subY0;
      for (const ln of subLines) {
        ctx.fillText(ln, W / 2, _sy, W - 150);
        _sy += _subStep;
      }
    }, helpers);
    y += _subH;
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
  const _titY0 = y;
  const _titH = Math.max(tit.size * 1.15, tit.lines.length * tit.size * 1.1);
  withLayer(ctx, f, 'titulo', { x: (64), y: _titY0 - 6, w: W - 128, h: _titH + 12 }, () => {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
  ctx.fillStyle = '#ffffff';
      let _ty = _titY0;
    for (const ln of tit.lines) {
      ctx.fillText(ln, 64, _ty, W - 128);
      _ty += tit.size * 1.1;
    }
  }, helpers);
  y += _titH;

  if (f.subtitulo) {
    y += 6;
    ctx.font = `italic 500 ${esHist ? 31 : 27}px "FL Cormorant", Georgia, serif`;
    const subLines = wrapText(ctx, f.subtitulo, W - 128, 2);
    const _subY0 = y;
    const _subStep = esHist ? 35 : 30;
    const _subH = Math.max(_subStep, subLines.length * _subStep);
    withLayer(ctx, f, 'detalles', { x: (64), y: _subY0 - 4, w: W - 128, h: _subH + 8 }, () => {
      ctx.font = `italic 500 ${esHist ? 31 : 27}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = '#f3d49b';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      let _sy = _subY0;
      for (const ln of subLines) {
        ctx.fillText(ln, 64, _sy, W - 128);
        _sy += _subStep;
      }
    }, helpers);
    y += _subH;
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
  const _titY0 = y;
  const _titH = Math.max(tit.size * 1.15, tit.lines.length * tit.size * 1.14);
  withLayer(ctx, f, 'titulo', { x: (60), y: _titY0 - 6, w: headW, h: _titH + 12 }, () => {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
      let _ty = _titY0;
    for (const ln of tit.lines) {
      ctx.fillText(ln, 60, _ty, headW);
      _ty += tit.size * 1.14;
    }
  }, helpers);
  y += _titH;

  if (f.subtitulo) {
    y += 6;
    ctx.font = `italic 500 ${esHist ? 29 : 25}px "FL Cormorant", Georgia, serif`;
    const subLines = wrapText(ctx, f.subtitulo, headW, 2);
    const _subY0 = y;
    const _subStep = esHist ? 34 : 28;
    const _subH = Math.max(_subStep, subLines.length * _subStep);
    withLayer(ctx, f, 'detalles', { x: (60), y: _subY0 - 4, w: headW, h: _subH + 8 }, () => {
      ctx.font = `italic 500 ${esHist ? 29 : 25}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = T.sub;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      let _sy = _subY0;
      for (const ln of subLines) {
        ctx.fillText(ln, 60, _sy, headW);
        _sy += _subStep;
      }
    }, helpers);
    y += _subH;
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
  const _titY0 = y;
  const _titH = Math.max(tit.size * 1.15, tit.lines.length * tit.size * 1.14);
  withLayer(ctx, f, 'titulo', { x: (W / 2) - (W - 140) / 2, y: _titY0 - 6, w: W - 140, h: _titH + 12 }, () => {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
      let _ty = _titY0;
    for (const ln of tit.lines) {
      ctx.fillText(ln, W / 2, _ty, W - 140);
      _ty += tit.size * 1.14;
    }
  }, helpers);
  y += _titH;

  if (f.subtitulo) {
    y += 6;
    ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
    const subLines = wrapText(ctx, f.subtitulo, W - 180, 2);
    const _subY0 = y;
    const _subStep = esHist ? 34 : 28;
    const _subH = Math.max(_subStep, subLines.length * _subStep);
    withLayer(ctx, f, 'detalles', { x: W / 2 - (W - 170) / 2, y: _subY0 - 4, w: W - 170, h: _subH + 8 }, () => {
      ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = T.sub;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      let _sy = _subY0;
      for (const ln of subLines) {
        ctx.fillText(ln, W / 2, _sy, W - 170);
        _sy += _subStep;
      }
    }, helpers);
    y += _subH;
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
    drawPhotoBox(ctx, tania, rx, heroY, rightW, heroH, f, T, helpers, { radius: 22, borderW: 2.5, layerId: 'tania', overrideFy: 0.14, overrideZoom: 1.04 });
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
  const _titY0 = y;
  const _titH = Math.max(tit.size * 1.15, tit.lines.length * tit.size * 1.14);
  withLayer(ctx, f, 'titulo', { x: (64), y: _titY0 - 6, w: W - 128, h: _titH + 12 }, () => {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
      let _ty = _titY0;
    for (const ln of tit.lines) {
      ctx.fillText(ln, 64, _ty, W - 128);
      _ty += tit.size * 1.14;
    }
  }, helpers);
  y += _titH;

  if (f.subtitulo) {
    y += 4;
    ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
    const subLines = wrapText(ctx, f.subtitulo, W - 128, 2);
    const _subY0 = y;
    const _subStep = esHist ? 34 : 28;
    const _subH = Math.max(_subStep, subLines.length * _subStep);
    withLayer(ctx, f, 'detalles', { x: (64), y: _subY0 - 4, w: W - 128, h: _subH + 8 }, () => {
      ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = T.sub;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      let _sy = _subY0;
      for (const ln of subLines) {
        ctx.fillText(ln, 64, _sy, W - 128);
        _sy += _subStep;
      }
    }, helpers);
    y += _subH;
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
  const _titY0 = y;
  const _titH = Math.max(tit.size * 1.15, tit.lines.length * tit.size * 1.1);
  withLayer(ctx, f, 'titulo', { x: (W / 2) - (W - 170) / 2, y: _titY0 - 6, w: W - 170, h: _titH + 12 }, () => {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `600 ${tit.size}px "FL Cormorant", Georgia, serif`;
      let _ty = _titY0;
    for (const ln of tit.lines) {
      ctx.fillText(ln, W / 2, _ty, W - 170);
      _ty += tit.size * 1.1;
    }
  }, helpers);
  y += _titH;

  if (f.subtitulo) {
    y += 8;
    ctx.font = `italic 400 ${esHist ? 28 : 24}px "FL Cormorant", Georgia, serif`;
    const subLines = wrapText(ctx, f.subtitulo, W - 210, 2);
    const _subY0 = y;
    const _subStep = esHist ? 33 : 27;
    const _subH = Math.max(_subStep, subLines.length * _subStep);
    withLayer(ctx, f, 'detalles', { x: W / 2 - (W - 200) / 2, y: _subY0 - 4, w: W - 200, h: _subH + 8 }, () => {
      ctx.font = `italic 400 ${esHist ? 28 : 24}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = T.sub;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      let _sy = _subY0;
      for (const ln of subLines) {
        ctx.fillText(ln, W / 2, _sy, W - 200);
        _sy += _subStep;
      }
    }, helpers);
    y += _subH;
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
  const _titY0 = y;
  const _titH = Math.max(tit.size * 1.15, tit.lines.length * tit.size * 1.13);
  withLayer(ctx, f, 'titulo', { x: (64), y: _titY0 - 6, w: titW, h: _titH + 12 }, () => {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
      let _ty = _titY0;
    for (const ln of tit.lines) {
      ctx.fillText(ln, 64, _ty, titW);
      _ty += tit.size * 1.13;
    }
  }, helpers);
  y += _titH;

  if (f.subtitulo) {
    y += 6;
    ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
    const subLines = wrapText(ctx, f.subtitulo, W - 130, 2);
    const _subY0 = y;
    const _subStep = esHist ? 34 : 28;
    const _subH = Math.max(_subStep, subLines.length * _subStep);
    withLayer(ctx, f, 'detalles', { x: (64), y: _subY0 - 4, w: W - 130, h: _subH + 8 }, () => {
      ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = T.sub;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      let _sy = _subY0;
      for (const ln of subLines) {
        ctx.fillText(ln, 64, _sy, W - 130);
        _sy += _subStep;
      }
    }, helpers);
    y += _subH;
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
  const _titY0 = y;
  const _titH = Math.max(tit.size * 1.15, tit.lines.length * tit.size * 1.14);
  withLayer(ctx, f, 'titulo', { x: (cardX + 44), y: _titY0 - 6, w: titMaxW, h: _titH + 12 }, () => {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
      let _ty = _titY0;
    for (const ln of tit.lines) {
      ctx.fillText(ln, cardX + 44, _ty, titMaxW);
      _ty += tit.size * 1.14;
    }
  }, helpers);
  y += _titH;

  if (f.subtitulo) {
    y += 6;
    ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
    const subLines = wrapText(ctx, f.subtitulo, cardW - 88, 2);
    const _subY0 = y;
    const _subStep = esHist ? 34 : 28;
    const _subH = Math.max(_subStep, subLines.length * _subStep);
    withLayer(ctx, f, 'detalles', { x: (cardX + 44), y: _subY0 - 4, w: cardW - 88, h: _subH + 8 }, () => {
      ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = T.sub;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      let _sy = _subY0;
      for (const ln of subLines) {
        ctx.fillText(ln, cardX + 44, _sy, cardW - 88);
        _sy += _subStep;
      }
    }, helpers);
    y += _subH;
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
  const _titY0 = y;
  const _titH = Math.max(tit.size * 1.15, tit.lines.length * tit.size * 1.1);
  withLayer(ctx, f, 'titulo', { x: (W / 2) - (W - 120) / 2, y: _titY0 - 6, w: W - 120, h: _titH + 12 }, () => {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
      let _ty = _titY0;
    for (const ln of tit.lines) {
      ctx.fillText(ln, W / 2, _ty, W - 120);
      _ty += tit.size * 1.1;
    }
  }, helpers);
  y += _titH;

  if (f.subtitulo) {
    y += 4;
    ctx.font = `italic 500 ${esHist ? 29 : 25}px "FL Cormorant", Georgia, serif`;
    const subLines = wrapText(ctx, f.subtitulo, W - 160, 2);
    const _subY0 = y;
    const _subStep = esHist ? 33 : 27;
    const _subH = Math.max(_subStep, subLines.length * _subStep);
    withLayer(ctx, f, 'detalles', { x: W / 2 - (W - 160) / 2, y: _subY0 - 4, w: W - 160, h: _subH + 8 }, () => {
      ctx.font = `italic 500 ${esHist ? 29 : 25}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = T.sub;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      let _sy = _subY0;
      for (const ln of subLines) {
        ctx.fillText(ln, W / 2, _sy, W - 160);
        _sy += _subStep;
      }
    }, helpers);
    y += _subH;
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
  const _titY0 = y;
  const _titH = Math.max(tit.size * 1.15, tit.lines.length * tit.size * 1.13);
  withLayer(ctx, f, 'titulo', { x: (W / 2) - (W - 140) / 2, y: _titY0 - 6, w: W - 140, h: _titH + 12 }, () => {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = T.ink;
  ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
      let _ty = _titY0;
    for (const ln of tit.lines) {
      ctx.fillText(ln, W / 2, _ty, W - 140);
      _ty += tit.size * 1.13;
    }
  }, helpers);
  y += _titH;

  if (f.subtitulo) {
    y += 4;
    ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
    const subLines = wrapText(ctx, f.subtitulo, W - 160, 2);
    const _subY0 = y;
    const _subStep = esHist ? 34 : 28;
    const _subH = Math.max(_subStep, subLines.length * _subStep);
    withLayer(ctx, f, 'detalles', { x: W / 2 - (W - 160) / 2, y: _subY0 - 4, w: W - 160, h: _subH + 8 }, () => {
      ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = T.sub;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      let _sy = _subY0;
      for (const ln of subLines) {
        ctx.fillText(ln, W / 2, _sy, W - 160);
        _sy += _subStep;
      }
    }, helpers);
    y += _subH;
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

// ================================================================== 10 NUEVOS DISEÑOS EDITORIALES ESTILO PORTADA VOGUE

// 11. VOGUE MASTHEAD — Portada clásica de revista de alta moda con cabecera serif gigante y cover-lines
function layoutVogueMasthead(ctx, W, H, f, assets, T, helpers) {
  const { drawCoverImage, drawLogo, fitTitle, wrapText, gradiente } = helpers;
  const esHist = H > 1500;
  const foto = assets.fotoPrincipal || assets.modelo;
  ctx.fillStyle = '#0e0a0c';
  ctx.fillRect(0, 0, W, H);
  drawCoverImage(ctx, foto, 0, 0, W, H, 0.5, Number(f.fotoFy ?? 0.22), Number(f.fotoZoom ?? 1));

  // Viñetas editoriales arriba y abajo
  const topG = ctx.createLinearGradient(0, 0, 0, esHist ? 420 : 320);
  topG.addColorStop(0, 'rgba(10,6,9,0.78)');
  topG.addColorStop(0.65, 'rgba(10,6,9,0.28)');
  topG.addColorStop(1, 'rgba(10,6,9,0)');
  ctx.fillStyle = topG;
  ctx.fillRect(0, 0, W, esHist ? 420 : 320);

  const botG = ctx.createLinearGradient(0, H * 0.44, 0, H);
  botG.addColorStop(0, 'rgba(10,6,9,0)');
  botG.addColorStop(0.45, 'rgba(10,6,9,0.68)');
  botG.addColorStop(1, 'rgba(10,6,9,0.96)');
  ctx.fillStyle = botG;
  ctx.fillRect(0, H * 0.44, W, H * 0.56);

  // Barra de edición superior
  ctx.save();
  ctx.font = '600 15px "FL Montserrat", sans-serif';
  ctx.fillStyle = 'rgba(247,232,196,0.9)';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText((f.etiqueta || 'EDICIÓN DE LUJO').toUpperCase(), 58, esHist ? 48 : 34, 460);
  ctx.textAlign = 'right';
  ctx.fillText('STUDIO · ASUNCIÓN', W - 58, esHist ? 48 : 34);
  ctx.restore();

  // Masthead gigante estilo VOGUE (capa título)
  const mastY = esHist ? 88 : 66;
  const mastH = esHist ? 148 : 124;
  withLayer(ctx, f, 'titulo', { x: 46, y: mastY, w: W - 92, h: mastH + (esHist ? 120 : 100) }, () => {
    ctx.save();
    ctx.font = `700 ${esHist ? 126 : 112}px "FL Cinzel", Georgia, serif`;
    ctx.fillStyle = 'rgba(255,250,242,0.95)';
    ctx.textBaseline = 'top';
    drawTrackedText(ctx, 'TANIA SANABRIA', W / 2, mastY, 10, 'center', W - 92);

    // Línea fina dorada debajo del masthead
    ctx.strokeStyle = gradiente(ctx, 58, mastY + mastH, W - 58, mastY + mastH, T.accentGrad);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(58, mastY + mastH);
    ctx.lineTo(W - 58, mastY + mastH);
    ctx.stroke();

    // Titular principal abajo
    const titY = H - (esHist ? 590 : 470);
    const tit = fitTitle(ctx, f.titulo || 'Maquillaje Alta Gama', W - 120, esHist ? 70 : 60, 36, 'FL Cinzel', 700, 2);
    ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    let ty = titY;
    for (const ln of tit.lines) {
      ctx.fillText(ln, 58, ty, W - 116);
      ty += tit.size * 1.08;
    }
    ctx.restore();
  }, helpers);

  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, 128, mastY + mastH + (esHist ? 64 : 52), 146, 68, 1.38, false);
  }

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, W - 126, mastY + mastH + (esHist ? 92 : 76), esHist ? 68 : 58, T, f.etiquetaTania, helpers);
  }

  // Cover-lines editoriales + precio + código de barras revista (capa detalles)
  const detY = H - (esHist ? 430 : 340);
  const footerY = H - (esHist ? 84 : 70);
  const ribH = esHist ? 112 : 98;
  const ribY = footerY - ribH - (esHist ? 26 : 18);

  withLayer(ctx, f, 'detalles', { x: 58, y: detY, w: W - 116, h: ribY + ribH - detY }, () => {
    let y = detY;
    if (f.subtitulo) {
      ctx.save();
      ctx.font = `italic 500 ${esHist ? 32 : 27}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = '#f3d49b';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (const ln of wrapText(ctx, f.subtitulo, W - 140, 2)) {
        ctx.fillText(ln, 58, y, W - 140);
        y += esHist ? 36 : 30;
      }
      ctx.restore();
    }
    const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
    if (bullets.length) {
      y += 12;
      drawBulletsList(ctx, bullets, 58, y, W - 160, T, {
        fontSize: esHist ? 22 : 19,
        lineH: esHist ? 38 : 31,
        ink: '#f9f3eb',
        accent: '#f0cc75',
        bullet: '—',
        maxLines: esHist ? 4 : 3,
      });
    }
    drawPriceRibbon(ctx, f, T, 58, ribY, W - 116, ribH, helpers, { darkGlass: true });
  }, helpers);

  drawEditorialBarcode(ctx, W - 148, footerY - 2, 90, 34, 'rgba(255,250,242,0.55)');
  drawFooter(ctx, f, T, W, footerY, 58, true);
}

// 12. HARPER'S BAZAAR — Marco editorial marfil/blanco, titular apilado asimétrico y fecha vertical
function layoutVogueBazaar(ctx, W, H, f, assets, T, helpers) {
  const { drawCoverImage, drawLogo, fitTitle, wrapText, gradiente } = helpers;
  const esHist = H > 1500;
  const pad = 28;
  ctx.fillStyle = T.oscuro ? '#16110e' : '#faf5ed';
  ctx.fillRect(0, 0, W, H);

  const foto = assets.fotoPrincipal || assets.modelo;
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad, pad, W - pad * 2, H - pad * 2);
  ctx.clip();
  drawCoverImage(ctx, foto, pad, pad, W - pad * 2, H - pad * 2, 0.5, Number(f.fotoFy ?? 0.22), Number(f.fotoZoom ?? 1));

  // Degradado superior izquierdo + inferior
  const gTop = ctx.createLinearGradient(0, pad, 0, esHist ? 440 : 340);
  gTop.addColorStop(0, 'rgba(15,10,8,0.68)');
  gTop.addColorStop(1, 'rgba(15,10,8,0)');
  ctx.fillStyle = gTop;
  ctx.fillRect(pad, pad, W - pad * 2, esHist ? 440 : 340);

  const gBot = ctx.createLinearGradient(0, H * 0.48, 0, H - pad);
  gBot.addColorStop(0, 'rgba(15,10,8,0)');
  gBot.addColorStop(0.5, 'rgba(15,10,8,0.72)');
  gBot.addColorStop(1, 'rgba(15,10,8,0.95)');
  ctx.fillStyle = gBot;
  ctx.fillRect(pad, H * 0.48, W - pad * 2, H * 0.52);
  ctx.restore();

  // Hairline interior
  ctx.save();
  ctx.strokeStyle = 'rgba(245,222,175,0.62)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad + 14, pad + 14, W - (pad + 14) * 2, H - (pad + 14) * 2);
  ctx.restore();

  // Texto vertical en borde derecho
  ctx.save();
  ctx.translate(W - pad - 34, esHist ? 240 : 190);
  ctx.rotate(Math.PI / 2);
  ctx.font = '600 14px "FL Montserrat", sans-serif';
  ctx.fillStyle = 'rgba(255,248,238,0.82)';
  ctx.textBaseline = 'middle';
  drawTrackedText(ctx, (f.etiqueta || 'EDICIÓN STUDIO · ALTA GAMA').toUpperCase(), 0, 0, 6, 'left');
  ctx.restore();

  // Encabezado BAZAAR arriba izquierda + título (capa título)
  const titBoxY = pad + 44;
  withLayer(ctx, f, 'titulo', { x: pad + 38, y: titBoxY, w: W - pad * 2 - 120, h: esHist ? 230 : 190 }, () => {
    ctx.save();
    ctx.font = '600 16px "FL Montserrat", sans-serif';
    ctx.fillStyle = '#f2d394';
    ctx.textBaseline = 'top';
    drawTrackedText(ctx, 'TANIA SANABRIA · STUDIO', pad + 42, titBoxY, 7, 'left');

    const tit = fitTitle(ctx, f.titulo || 'Maquillaje Alta Gama', W - pad * 2 - 140, esHist ? 76 : 64, 38, 'FL Cinzel', 700, 2);
    ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    let ty = titBoxY + 34;
    for (const ln of tit.lines) {
      ctx.fillText(ln, pad + 40, ty, W - pad * 2 - 130);
      ty += tit.size * 1.06;
    }
    ctx.restore();
  }, helpers);

  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, W - pad - 126, pad + 92, 148, 68, 1.35, false);
  }

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, W - pad - 110, H - (esHist ? 430 : 340), esHist ? 66 : 56, T, f.etiquetaTania, helpers);
  }

  // Bloque inferior editorial (capa detalles)
  const footerY = H - pad - (esHist ? 76 : 64);
  const ribH = esHist ? 110 : 96;
  const ribY = footerY - ribH - (esHist ? 24 : 18);
  const detY = ribY - (esHist ? 245 : 196);

  withLayer(ctx, f, 'detalles', { x: pad + 40, y: detY, w: W - (pad + 40) * 2, h: ribY + ribH - detY }, () => {
    let y = detY;
    ctx.save();
    ctx.strokeStyle = gradiente(ctx, pad + 40, y, pad + 210, y, T.accentGrad);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(pad + 40, y);
    ctx.lineTo(pad + 210, y);
    ctx.stroke();
    ctx.restore();
    y += 18;

    if (f.subtitulo) {
      ctx.save();
      ctx.font = `italic 500 ${esHist ? 33 : 28}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = '#fff5e4';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (const ln of wrapText(ctx, f.subtitulo, W - 260, 2)) {
        ctx.fillText(ln, pad + 40, y, W - 260);
        y += esHist ? 36 : 30;
      }
      ctx.restore();
    }
    const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
    if (bullets.length) {
      y += 12;
      drawBulletsList(ctx, bullets, pad + 40, y, W - 260, T, {
        fontSize: esHist ? 21 : 19,
        lineH: esHist ? 36 : 30,
        ink: '#f5eee5',
        accent: '#f0cc75',
        bullet: '✦',
        maxLines: esHist ? 4 : 3,
      });
    }
    drawPriceRibbon(ctx, f, T, pad + 38, ribY, W - (pad + 38) * 2, ribH, helpers, { darkGlass: true });
  }, helpers);

  drawFooter(ctx, f, T, W, footerY, pad + 38, true);
}

// 13. ELLE EDITORIAL — Panel cristal oscuro inferior, titular que rompe la línea y 2 columnas
function layoutVogueElle(ctx, W, H, f, assets, T, helpers) {
  const { drawCoverImage, drawLogo, fitTitle, wrapText, gradiente, roundRectPath } = helpers;
  const esHist = H > 1500;
  const foto = assets.fotoPrincipal || assets.modelo;
  ctx.fillStyle = '#110d10';
  ctx.fillRect(0, 0, W, H);
  drawCoverImage(ctx, foto, 0, 0, W, H, 0.5, Number(f.fotoFy ?? 0.2), Number(f.fotoZoom ?? 1));

  // Header editorial superior
  const topG = ctx.createLinearGradient(0, 0, 0, 220);
  topG.addColorStop(0, 'rgba(12,9,11,0.72)');
  topG.addColorStop(1, 'rgba(12,9,11,0)');
  ctx.fillStyle = topG;
  ctx.fillRect(0, 0, W, 220);

  ctx.save();
  ctx.strokeStyle = 'rgba(245,222,175,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(56, esHist ? 64 : 48);
  ctx.lineTo(W - 56, esHist ? 64 : 48);
  ctx.stroke();
  ctx.font = '700 15px "FL Montserrat", sans-serif';
  ctx.fillStyle = '#f5e1b5';
  ctx.textBaseline = 'top';
  drawTrackedText(ctx, 'TANIA SANABRIA · MAKEUP EDITORIAL', W / 2, esHist ? 78 : 60, 7, 'center', W - 120);
  ctx.restore();

  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, 128, esHist ? 156 : 126, 150, 68, 1.38, false);
  }

  // Banda cristal oscura inferior
  const bandY = Math.round(H * (esHist ? 0.60 : 0.58));
  ctx.save();
  ctx.fillStyle = 'rgba(14,10,13,0.84)';
  ctx.fillRect(0, bandY, W, H - bandY);
  ctx.strokeStyle = gradiente(ctx, 0, bandY, W, bandY, T.accentGrad);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, bandY);
  ctx.lineTo(W, bandY);
  ctx.stroke();
  ctx.restore();

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, W - 118, bandY - (esHist ? 78 : 68), esHist ? 66 : 56, T, f.etiquetaTania, helpers);
  }

  // Titular rompiendo el borde del panel (capa título)
  const titW = f.mostrarTania && tania ? W - 270 : W - 116;
  const tit = fitTitle(ctx, f.titulo || 'Maquillaje Alta Gama', titW, esHist ? 68 : 58, 36, 'FL Cinzel', 700, 2);
  const titY0 = bandY - Math.round(tit.size * 0.65);
  withLayer(ctx, f, 'titulo', { x: 56, y: titY0 - 6, w: titW, h: tit.lines.length * tit.size * 1.12 + 16 }, () => {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 18;
    ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let ty = titY0;
    for (const ln of tit.lines) {
      ctx.fillText(ln, 56, ty, titW);
      ty += tit.size * 1.1;
    }
    ctx.restore();
  }, helpers);

  // 2 columnas debajo (capa detalles)
  const footerY = H - (esHist ? 82 : 68);
  const colY = titY0 + tit.lines.length * tit.size * 1.1 + (esHist ? 24 : 16);
  const colH = Math.max(190, footerY - colY - 22);
  const leftW = 530;
  const rightX = 56 + leftW + 26;
  const rightW = W - rightX - 56;

  withLayer(ctx, f, 'detalles', { x: 56, y: colY, w: W - 112, h: colH }, () => {
    let ly = colY;
    if (f.subtitulo) {
      ctx.save();
      ctx.font = `italic 500 ${esHist ? 29 : 25}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = '#f3d49b';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (const ln of wrapText(ctx, f.subtitulo, leftW, 2)) {
        ctx.fillText(ln, 56, ly, leftW);
        ly += esHist ? 33 : 28;
      }
      ctx.restore();
      ly += 10;
    }
    const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
    drawBulletsList(ctx, bullets, 56, ly, leftW, T, {
      fontSize: esHist ? 20 : 18,
      lineH: esHist ? 36 : 30,
      ink: '#f7f1ea',
      accent: '#f0cc75',
      maxLines: esHist ? 4 : 3,
    });

    // Tarjeta precio derecha
    ctx.save();
    roundRectPath(ctx, rightX, colY, rightW, colH, 18);
    ctx.fillStyle = 'rgba(255,250,242,0.07)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,204,117,0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let ry = colY + 22;
    ctx.font = '700 13px "FL Montserrat", sans-serif';
    ctx.fillStyle = '#f0cc75';
    ctx.fillText((f.etiqueta || 'EDICIÓN STUDIO').toUpperCase(), rightX + rightW / 2, ry, rightW - 24);
    ry += 28;
    if (f.precio) {
      ctx.font = '700 32px "FL Cinzel", Georgia, serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(f.precio, rightX + rightW / 2, ry, rightW - 24);
      ry += 42;
    }
    if (f.sena) {
      ctx.font = '600 16px "FL Montserrat", sans-serif';
      ctx.fillStyle = '#f3d49b';
      ctx.fillText(f.sena, rightX + rightW / 2, ry, rightW - 24);
      ry += 26;
    }
    if (f.modalidad) {
      ctx.font = '500 14px "FL Montserrat", sans-serif';
      ctx.fillStyle = 'rgba(255,250,242,0.78)';
      ctx.fillText(f.modalidad, rightX + rightW / 2, ry, rightW - 24);
    }
    ctx.restore();
    drawCtaButton(ctx, f.cta, rightX + 18, colY + colH - 66, rightW - 36, 48, T, helpers);
  }, helpers);

  drawFooter(ctx, f, T, W, footerY, 56, true);
}

// 14. VOGUE NOIR & ORO — Fondo obsidiana de lujo, retrato enmarcado en oro fino y tarjeta flotante
function layoutVogueNoir(ctx, W, H, f, assets, T, helpers) {
  const { drawLogo, fitTitle, wrapText, gradiente, roundRectPath } = helpers;
  const esHist = H > 1500;
  // Fondo negro editorial profundo
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#14100d');
  bg.addColorStop(0.5, '#0b0807');
  bg.addColorStop(1, '#18120c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Líneas de margen oro
  ctx.save();
  ctx.strokeStyle = 'rgba(218,178,94,0.38)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  ctx.restore();

  // Masthead dorado gigante arriba (capa título)
  const mastY = esHist ? 64 : 46;
  withLayer(ctx, f, 'titulo', { x: 54, y: mastY, w: W - 108, h: esHist ? 210 : 172 }, () => {
    ctx.save();
    ctx.font = '600 14px "FL Montserrat", sans-serif';
    ctx.fillStyle = '#d9b566';
    ctx.textBaseline = 'top';
    drawTrackedText(ctx, (f.etiqueta || 'HAUTE BEAUTÉ · EXCLUSIVO').toUpperCase(), W / 2, mastY, 8, 'center', W - 120);

    const tit = fitTitle(ctx, f.titulo || 'Maquillaje Alta Gama', W - 116, esHist ? 74 : 62, 36, 'FL Cinzel', 700, 2);
    ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
    ctx.fillStyle = gradiente(ctx, 80, mastY + 30, W - 80, mastY + 140, T.accentGrad);
    ctx.textAlign = 'center';
    let ty = mastY + 32;
    for (const ln of tit.lines) {
      ctx.fillText(ln, W / 2, ty, W - 116);
      ty += tit.size * 1.08;
    }
    ctx.restore();
  }, helpers);

  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, W / 2, esHist ? 268 : 210, 170, 68, 1.38, false);
  }

  // Retrato grande enmarcado en oro fino
  const photoY = esHist ? 322 : 254;
  const photoH = esHist ? 960 : 620;
  const photoX = 68;
  const photoW = W - 136;
  const foto = assets.fotoPrincipal || assets.modelo;
  drawPhotoBox(ctx, foto, photoX, photoY, photoW, photoH, f, T, helpers, { radius: 4, borderW: 2.2 });

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, photoX + 94, photoY + photoH - 64, esHist ? 68 : 58, T, f.etiquetaTania, helpers);
  }

  // Bloque editorial inferior + caja precio dorada solapada (capa detalles)
  const footerY = H - (esHist ? 88 : 74);
  const detY = photoY + photoH - (esHist ? 40 : 32);
  const ribH = esHist ? 114 : 100;
  const ribY = footerY - ribH - (esHist ? 26 : 18);

  withLayer(ctx, f, 'detalles', { x: 68, y: detY, w: W - 136, h: ribY + ribH - detY }, () => {
    // Callout flotante sobre la esquina inferior derecha de la foto
    if (f.subtitulo) {
      const boxW = Math.min(640, W - 240);
      const boxX = W - 68 - boxW;
      ctx.save();
      roundRectPath(ctx, boxX, detY, boxW, esHist ? 94 : 82, 8);
      ctx.fillStyle = '#14100d';
      ctx.fill();
      ctx.strokeStyle = gradiente(ctx, boxX, detY, boxX + boxW, detY + 80, T.accentGrad);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.font = `italic 500 ${esHist ? 28 : 24}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = '#f5e2b5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = wrapText(ctx, f.subtitulo, boxW - 44, 2);
      const startY = detY + (esHist ? 47 : 41) - ((lines.length - 1) * 14);
      lines.forEach((ln, i) => ctx.fillText(ln, boxX + boxW / 2, startY + i * 28, boxW - 36));
      ctx.restore();
    }

    const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
    if (bullets.length) {
      const by = photoY + photoH + (esHist ? 74 : 62);
      drawBulletsList(ctx, bullets, 78, by, W - 156, T, {
        fontSize: esHist ? 22 : 19,
        lineH: esHist ? 38 : 31,
        ink: '#f6efe4',
        accent: '#e2bd6a',
        bullet: '◆',
        maxLines: esHist ? 4 : 3,
      });
    }
    drawPriceRibbon(ctx, f, T, 68, ribY, W - 136, ribH, helpers, { darkGlass: true });
  }, helpers);

  drawFooter(ctx, f, T, W, footerY, 68, true);
}

// 15. ATELIER MARFIL — Portada Vogue Italia minimalista en marfil puro con tipografía negra editorial
function layoutVogueMarfil(ctx, W, H, f, assets, T, helpers) {
  const { drawLogo, fitTitle, wrapText } = helpers;
  const esHist = H > 1500;
  ctx.fillStyle = '#f8f3ea';
  ctx.fillRect(0, 0, W, H);

  // Líneas editoriales finas arriba y abajo
  ctx.save();
  ctx.strokeStyle = '#1b1610';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(56, esHist ? 58 : 42);
  ctx.lineTo(W - 56, esHist ? 58 : 42);
  ctx.stroke();
  ctx.restore();

  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, W / 2, esHist ? 108 : 84, 175, 72, 1, false);
  }

  // Titular italiano gigante (capa título)
  const titY = esHist ? 160 : 126;
  const tit = fitTitle(ctx, f.titulo || 'Maquillaje Alta Gama', W - 112, esHist ? 78 : 66, 38, 'FL Cinzel', 700, 2);
  const titH = tit.lines.length * tit.size * 1.06;
  withLayer(ctx, f, 'titulo', { x: 56, y: titY - 6, w: W - 112, h: titH + 42 }, () => {
    ctx.save();
    ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
    ctx.fillStyle = '#17120d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let ty = titY;
    for (const ln of tit.lines) {
      ctx.fillText(ln, W / 2, ty, W - 112);
      ty += tit.size * 1.06;
    }
    ctx.font = '600 14px "FL Montserrat", sans-serif';
    ctx.fillStyle = '#8b6a35';
    drawTrackedText(ctx, (f.etiqueta || 'EDICIÓN STUDIO · ALTA GAMA').toUpperCase(), W / 2, ty + 8, 7, 'center', W - 140);
    ctx.restore();
  }, helpers);

  // Gran retrato centrado con margen limpio de galería
  const photoY = titY + titH + (esHist ? 54 : 42);
  const footerY = H - (esHist ? 82 : 68);
  const detBlockH = esHist ? 345 : 275;
  const photoH = Math.max(380, footerY - detBlockH - photoY - 24);
  const foto = assets.fotoPrincipal || assets.modelo;
  drawPhotoBox(ctx, foto, 74, photoY, W - 148, photoH, f, T, helpers, { radius: 0, borderW: 1.5, shadow: false });

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, W - 134, photoY + photoH - 64, esHist ? 64 : 54, T, f.etiquetaTania, helpers);
  }

  // Bloque inferior marfil limpio (capa detalles)
  const detY = photoY + photoH + (esHist ? 28 : 20);
  const ribH = esHist ? 108 : 94;
  const ribY = footerY - ribH - (esHist ? 24 : 16);
  const lightT = { ...T, oscuro: false, ink: '#17120d', sub: '#5c4a38', muted: '#6b5b4a', cardBg: '#ffffff', cardBorder: 'rgba(23,18,13,0.22)' };

  withLayer(ctx, f, 'detalles', { x: 74, y: detY, w: W - 148, h: ribY + ribH - detY }, () => {
    let y = detY;
    if (f.subtitulo) {
      ctx.save();
      ctx.font = `italic 500 ${esHist ? 30 : 25}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = '#5c4a38';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const ln of wrapText(ctx, f.subtitulo, W - 180, 2)) {
        ctx.fillText(ln, W / 2, y, W - 180);
        y += esHist ? 34 : 28;
      }
      ctx.restore();
    }
    const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
    if (bullets.length) {
      y += 10;
      drawBulletsList(ctx, bullets, W / 2, y, W - 180, lightT, {
        fontSize: esHist ? 20 : 18,
        lineH: esHist ? 34 : 28,
        ink: '#221a13',
        accent: '#8b6a35',
        align: 'center',
        bullet: '—',
        maxLines: esHist ? 4 : 3,
      });
    }
    drawPriceRibbon(ctx, f, lightT, 74, ribY, W - 148, ribH, helpers, { ctaOutline: true });
  }, helpers);

  drawFooter(ctx, f, lightT, W, footerY, 74, false);
}

// 16. PORTADA ASIMÉTRICA — Espina lateral editorial con texto vertical + foto 68% derecha + titular cruzado
function layoutVogueAsimetrica(ctx, W, H, f, assets, T, helpers) {
  const { drawCoverImage, drawLogo, fitTitle, wrapText, gradiente } = helpers;
  const esHist = H > 1500;
  const spineW = 310;

  // Foto en 72% derecho a sangre
  const foto = assets.fotoPrincipal || assets.modelo;
  ctx.save();
  ctx.beginPath();
  ctx.rect(spineW, 0, W - spineW, H);
  ctx.clip();
  drawCoverImage(ctx, foto, spineW, 0, W - spineW, H, 0.5, Number(f.fotoFy ?? 0.22), Number(f.fotoZoom ?? 1));
  const gBot = ctx.createLinearGradient(0, H * 0.52, 0, H);
  gBot.addColorStop(0, 'rgba(12,8,10,0)');
  gBot.addColorStop(0.55, 'rgba(12,8,10,0.68)');
  gBot.addColorStop(1, 'rgba(12,8,10,0.95)');
  ctx.fillStyle = gBot;
  ctx.fillRect(spineW, H * 0.52, W - spineW, H * 0.48);
  ctx.restore();

  // Espina editorial izquierda
  ctx.save();
  ctx.fillStyle = T.oscuro ? T.bg[0] : '#1c1411';
  ctx.fillRect(0, 0, spineW, H);
  ctx.strokeStyle = gradiente(ctx, spineW, 0, spineW, H, T.accentGrad);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(spineW, 0);
  ctx.lineTo(spineW, H);
  ctx.stroke();

  // Texto vertical en la espina (centrado entre etiqueta y titular)
  ctx.translate(spineW / 2, esHist ? 1040 : 730);
  ctx.rotate(-Math.PI / 2);
  ctx.font = '700 32px "FL Cinzel", Georgia, serif';
  ctx.fillStyle = 'rgba(243,212,155,0.24)';
  ctx.textBaseline = 'middle';
  drawTrackedText(ctx, 'TANIA SANABRIA', 0, 0, 8, 'left');
  ctx.restore();

  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, spineW / 2, esHist ? 116 : 92, 180, 82, 1.38, false);
  }

  // Etiqueta vertical pequeña
  ctx.save();
  ctx.font = '700 14px "FL Montserrat", sans-serif';
  ctx.fillStyle = '#f0cc75';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText((f.etiqueta || 'EDICIÓN STUDIO').toUpperCase(), spineW / 2, esHist ? 182 : 148, spineW - 32);
  ctx.restore();

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, W - 118, esHist ? 148 : 118, esHist ? 70 : 60, T, f.etiquetaTania, helpers);
  }

  // Titular grande cruzando de la espina sobre la foto (capa título)
  const titY = H - (esHist ? 660 : 510);
  const tit = fitTitle(ctx, f.titulo || 'Maquillaje Alta Gama', W - 108, esHist ? 76 : 64, 38, 'FL Cinzel', 700, 2);
  withLayer(ctx, f, 'titulo', { x: 48, y: titY - 6, w: W - 96, h: tit.lines.length * tit.size * 1.08 + 16 }, () => {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 18;
    ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let ty = titY;
    for (const ln of tit.lines) {
      ctx.fillText(ln, 48, ty, W - 96);
      ty += tit.size * 1.08;
    }
    ctx.restore();
  }, helpers);

  // Detalles y precio (capa detalles)
  const footerY = H - (esHist ? 84 : 70);
  const ribH = esHist ? 112 : 98;
  const ribY = footerY - ribH - (esHist ? 24 : 18);
  const detY = titY + tit.lines.length * tit.size * 1.08 + 18;

  withLayer(ctx, f, 'detalles', { x: 48, y: detY, w: W - 96, h: ribY + ribH - detY }, () => {
    let y = detY;
    if (f.subtitulo) {
      ctx.save();
      ctx.font = `italic 500 ${esHist ? 31 : 26}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = '#f3d49b';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (const ln of wrapText(ctx, f.subtitulo, W - 120, 2)) {
        ctx.fillText(ln, 48, y, W - 120);
        y += esHist ? 35 : 29;
      }
      ctx.restore();
    }
    const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
    if (bullets.length) {
      y += 12;
      drawBulletsList(ctx, bullets, 48, y, W - 120, T, {
        fontSize: esHist ? 21 : 19,
        lineH: esHist ? 37 : 31,
        ink: '#faf4ec',
        accent: '#f0cc75',
        bullet: '✦',
        maxLines: esHist ? 4 : 3,
      });
    }
    drawPriceRibbon(ctx, f, T, 48, ribY, W - 96, ribH, helpers, { darkGlass: true });
  }, helpers);

  drawFooter(ctx, f, T, W, footerY, 48, true);
}

// 17. L'OFFICIEL MARCO — Foto a sangre con doble marco fino de pasarela y marcas de registro en esquinas
function layoutVogueMarcoFino(ctx, W, H, f, assets, T, helpers) {
  const { drawCoverImage, drawLogo, fitTitle, wrapText, gradiente } = helpers;
  const esHist = H > 1500;
  const foto = assets.fotoPrincipal || assets.modelo;
  ctx.fillStyle = '#120e0b';
  ctx.fillRect(0, 0, W, H);
  drawCoverImage(ctx, foto, 0, 0, W, H, 0.5, Number(f.fotoFy ?? 0.22), Number(f.fotoZoom ?? 1));

  // Degradados sutiles
  const gTop = ctx.createLinearGradient(0, 0, 0, 300);
  gTop.addColorStop(0, 'rgba(12,8,6,0.78)');
  gTop.addColorStop(1, 'rgba(12,8,6,0)');
  ctx.fillStyle = gTop;
  ctx.fillRect(0, 0, W, 300);

  const gBot = ctx.createLinearGradient(0, H * 0.45, 0, H);
  gBot.addColorStop(0, 'rgba(12,8,6,0)');
  gBot.addColorStop(0.5, 'rgba(12,8,6,0.74)');
  gBot.addColorStop(1, 'rgba(12,8,6,0.96)');
  ctx.fillStyle = gBot;
  ctx.fillRect(0, H * 0.45, W, H * 0.55);

  // Doble marco fino editorial + marcas de esquina
  const m = 36;
  ctx.save();
  ctx.strokeStyle = 'rgba(242,213,152,0.75)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(m, m, W - m * 2, H - m * 2);
  ctx.strokeStyle = 'rgba(242,213,152,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(m + 10, m + 10, W - (m + 10) * 2, H - (m + 10) * 2);
  // Marcas en las 4 esquinas
  ctx.strokeStyle = '#f2d598';
  ctx.lineWidth = 2.6;
  const tk = 24;
  [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * tk);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * tk, cy);
    ctx.stroke();
  });
  ctx.restore();

  // Cabecera centrada
  ctx.save();
  ctx.font = '700 22px "FL Cinzel", Georgia, serif';
  ctx.fillStyle = '#f6e2b4';
  ctx.textBaseline = 'top';
  drawTrackedText(ctx, 'L\'ATELIER · TANIA SANABRIA', W / 2, m + 28, 9, 'center', W - 160);
  ctx.restore();

  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, W / 2, m + 102, 160, 68, 1.38, false);
  }

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, W - m - 96, m + 124, esHist ? 64 : 54, T, f.etiquetaTania, helpers);
  }

  // Titular escultórico centrado abajo (capa título)
  const titY = H - (esHist ? 620 : 485);
  const tit = fitTitle(ctx, f.titulo || 'Maquillaje Alta Gama', W - 160, esHist ? 70 : 58, 36, 'FL Cinzel', 700, 2);
  withLayer(ctx, f, 'titulo', { x: 80, y: titY - 6, w: W - 160, h: tit.lines.length * tit.size * 1.12 + 46 }, () => {
    ctx.save();
    ctx.font = '600 14px "FL Montserrat", sans-serif';
    ctx.fillStyle = '#f2d598';
    ctx.textBaseline = 'top';
    drawTrackedText(ctx, (f.etiqueta || 'EDICIÓN EXCLUSIVA').toUpperCase(), W / 2, titY - 26, 7, 'center', W - 180);

    ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    let ty = titY + 6;
    for (const ln of tit.lines) {
      ctx.fillText(ln, W / 2, ty, W - 160);
      ty += tit.size * 1.1;
    }
    ctx.restore();
  }, helpers);

  // Detalles centrados + cinta precio (capa detalles)
  const footerY = H - m - (esHist ? 78 : 66);
  const ribH = esHist ? 110 : 96;
  const ribY = footerY - ribH - (esHist ? 24 : 18);
  const detY = titY + tit.lines.length * tit.size * 1.1 + 22;

  withLayer(ctx, f, 'detalles', { x: m + 36, y: detY, w: W - (m + 36) * 2, h: ribY + ribH - detY }, () => {
    let y = detY;
    ctx.save();
    ctx.strokeStyle = gradiente(ctx, W / 2 - 90, y, W / 2 + 90, y, T.accentGrad);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 90, y);
    ctx.lineTo(W / 2 + 90, y);
    ctx.stroke();
    ctx.restore();
    y += 16;

    if (f.subtitulo) {
      ctx.save();
      ctx.font = `italic 500 ${esHist ? 31 : 26}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = '#f5dfb0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const ln of wrapText(ctx, f.subtitulo, W - 200, 2)) {
        ctx.fillText(ln, W / 2, y, W - 200);
        y += esHist ? 35 : 29;
      }
      ctx.restore();
    }
    const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
    if (bullets.length) {
      y += 10;
      drawBulletsList(ctx, bullets, W / 2, y, W - 200, T, {
        fontSize: esHist ? 20 : 18,
        lineH: esHist ? 35 : 29,
        ink: '#faf3ea',
        accent: '#f2d598',
        align: 'center',
        bullet: '✦',
        maxLines: esHist ? 4 : 3,
      });
    }
    drawPriceRibbon(ctx, f, T, m + 36, ribY, W - (m + 36) * 2, ribH, helpers, { darkGlass: true });
  }, helpers);

  drawFooter(ctx, f, T, W, footerY, m + 36, true);
}

// 18. EDICIÓN MONOCROMO — Retrato editorial en alto contraste B&N con acento dorado/temático protagonista
function layoutVogueMonocromo(ctx, W, H, f, assets, T, helpers) {
  const { drawCoverImage, drawLogo, fitTitle, wrapText, gradiente } = helpers;
  const esHist = H > 1500;
  const foto = assets.fotoPrincipal || assets.modelo;
  ctx.fillStyle = '#0c0b0b';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.filter = 'grayscale(100%) contrast(1.16) brightness(0.92)';
  drawCoverImage(ctx, foto, 0, 0, W, H, 0.5, Number(f.fotoFy ?? 0.22), Number(f.fotoZoom ?? 1));
  ctx.restore();

  // Lavado dramático inferior + superior
  const gTop = ctx.createLinearGradient(0, 0, 0, 320);
  gTop.addColorStop(0, 'rgba(8,8,8,0.82)');
  gTop.addColorStop(1, 'rgba(8,8,8,0)');
  ctx.fillStyle = gTop;
  ctx.fillRect(0, 0, W, 320);

  const gBot = ctx.createLinearGradient(0, H * 0.44, 0, H);
  gBot.addColorStop(0, 'rgba(8,8,8,0)');
  gBot.addColorStop(0.5, 'rgba(8,8,8,0.78)');
  gBot.addColorStop(1, 'rgba(8,8,8,0.97)');
  ctx.fillStyle = gBot;
  ctx.fillRect(0, H * 0.44, W, H * 0.56);

  // Masthead monocromo con acento metálico
  const topY = esHist ? 56 : 42;
  ctx.save();
  ctx.font = '700 16px "FL Montserrat", sans-serif';
  ctx.fillStyle = T.accent;
  ctx.textBaseline = 'top';
  drawTrackedText(ctx, 'MONOCHROME EDITION · STUDIO', 60, topY, 6, 'left', W - 260);
  ctx.restore();

  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, 134, topY + 76, 156, 70, 1.4, false);
  }

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, W - 122, topY + 98, esHist ? 68 : 58, T, f.etiquetaTania, helpers);
  }

  // Titular enorme en acento dorado/temático (capa título)
  const titY = H - (esHist ? 610 : 480);
  const tit = fitTitle(ctx, f.titulo || 'Maquillaje Alta Gama', W - 120, esHist ? 78 : 66, 38, 'FL Cinzel', 700, 2);
  withLayer(ctx, f, 'titulo', { x: 60, y: titY - 6, w: W - 120, h: tit.lines.length * tit.size * 1.08 + 20 }, () => {
    ctx.save();
    ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
    ctx.fillStyle = gradiente(ctx, 60, titY, W - 60, titY + 120, T.accentGrad);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let ty = titY;
    for (const ln of tit.lines) {
      ctx.fillText(ln, 60, ty, W - 120);
      ty += tit.size * 1.08;
    }
    ctx.restore();
  }, helpers);

  // Detalles en blanco puro sobre negro (capa detalles)
  const footerY = H - (esHist ? 84 : 70);
  const ribH = esHist ? 112 : 98;
  const ribY = footerY - ribH - (esHist ? 24 : 18);
  const detY = titY + tit.lines.length * tit.size * 1.08 + 16;

  withLayer(ctx, f, 'detalles', { x: 60, y: detY, w: W - 120, h: ribY + ribH - detY }, () => {
    let y = detY;
    if (f.subtitulo) {
      ctx.save();
      ctx.font = `italic 500 ${esHist ? 31 : 26}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (const ln of wrapText(ctx, f.subtitulo, W - 130, 2)) {
        ctx.fillText(ln, 60, y, W - 130);
        y += esHist ? 35 : 29;
      }
      ctx.restore();
    }
    const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
    if (bullets.length) {
      y += 12;
      drawBulletsList(ctx, bullets, 60, y, W - 130, T, {
        fontSize: esHist ? 21 : 19,
        lineH: esHist ? 37 : 31,
        ink: '#ececec',
        accent: T.accent,
        bullet: '▪',
        maxLines: esHist ? 4 : 3,
      });
    }
    drawPriceRibbon(ctx, f, T, 60, ribY, W - 120, ribH, helpers, { darkGlass: true });
  }, helpers);

  drawFooter(ctx, f, T, W, footerY, 60, true);
}

// 19. DOBLE TITULAR — Gran cabecera superior + sello editorial circular + segundo titular itálico abajo
function layoutVogueDobleTitular(ctx, W, H, f, assets, T, helpers) {
  const { drawCoverImage, drawLogo, fitTitle, wrapText, gradiente } = helpers;
  const esHist = H > 1500;
  const foto = assets.fotoPrincipal || assets.modelo;
  ctx.fillStyle = '#120d10';
  ctx.fillRect(0, 0, W, H);
  drawCoverImage(ctx, foto, 0, 0, W, H, 0.5, Number(f.fotoFy ?? 0.22), Number(f.fotoZoom ?? 1));

  const gTop = ctx.createLinearGradient(0, 0, 0, esHist ? 380 : 300);
  gTop.addColorStop(0, 'rgba(14,9,11,0.84)');
  gTop.addColorStop(1, 'rgba(14,9,11,0)');
  ctx.fillStyle = gTop;
  ctx.fillRect(0, 0, W, esHist ? 380 : 300);

  const gBot = ctx.createLinearGradient(0, H * 0.5, 0, H);
  gBot.addColorStop(0, 'rgba(14,9,11,0)');
  gBot.addColorStop(0.45, 'rgba(14,9,11,0.75)');
  gBot.addColorStop(1, 'rgba(14,9,11,0.96)');
  ctx.fillStyle = gBot;
  ctx.fillRect(0, H * 0.5, W, H * 0.5);

  // Doble titular (arriba masthead + etiqueta) (capa título)
  const topY = esHist ? 56 : 40;
  const tit = fitTitle(ctx, f.titulo || 'Maquillaje Alta Gama', W - 120, esHist ? 74 : 62, 36, 'FL Cinzel', 700, 2);
  withLayer(ctx, f, 'titulo', { x: 56, y: topY, w: W - 112, h: tit.lines.length * tit.size * 1.08 + 56 }, () => {
    ctx.save();
    ctx.font = '700 15px "FL Montserrat", sans-serif';
    ctx.fillStyle = '#f3d49b';
    ctx.textBaseline = 'top';
    drawTrackedText(ctx, (f.etiqueta || 'EDICIÓN ESPECIAL · STUDIO').toUpperCase(), W / 2, topY, 8, 'center', W - 140);

    ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    let ty = topY + 32;
    for (const ln of tit.lines) {
      ctx.fillText(ln, W / 2, ty, W - 120);
      ty += tit.size * 1.08;
    }
    ctx.restore();
  }, helpers);

  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, 128, esHist ? 290 : 230, 152, 68, 1.38, false);
  }

  // Sello circular editorial
  drawEditorialSeal(ctx, W - 116, esHist ? 292 : 234, 62, 'EDICIÓN', '2026', '#f2cf82');

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, W - 118, H - (esHist ? 470 : 375), esHist ? 68 : 58, T, f.etiquetaTania, helpers);
  }

  // Segundo titular itálico grande + detalles y precio (capa detalles)
  const footerY = H - (esHist ? 84 : 70);
  const ribH = esHist ? 112 : 98;
  const ribY = footerY - ribH - (esHist ? 24 : 18);
  const detY = ribY - (esHist ? 275 : 218);

  withLayer(ctx, f, 'detalles', { x: 58, y: detY, w: W - 116, h: ribY + ribH - detY }, () => {
    let y = detY;
    if (f.subtitulo) {
      ctx.save();
      ctx.font = `italic 600 ${esHist ? 42 : 34}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = '#fff6e8';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (const ln of wrapText(ctx, f.subtitulo, W - 250, 2)) {
        ctx.fillText(ln, 58, y, W - 250);
        y += esHist ? 46 : 38;
      }
      ctx.restore();
    }
    ctx.save();
    ctx.strokeStyle = gradiente(ctx, 58, y + 6, 260, y + 6, T.accentGrad);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(58, y + 6);
    ctx.lineTo(260, y + 6);
    ctx.stroke();
    ctx.restore();
    y += 20;

    const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
    if (bullets.length) {
      drawBulletsList(ctx, bullets, 58, y, W - 250, T, {
        fontSize: esHist ? 21 : 19,
        lineH: esHist ? 36 : 30,
        ink: '#f6efe7',
        accent: '#f2cf82',
        bullet: '✦',
        maxLines: esHist ? 4 : 3,
      });
    }
    drawPriceRibbon(ctx, f, T, 58, ribY, W - 116, ribH, helpers, { darkGlass: true });
  }, helpers);

  drawFooter(ctx, f, T, W, footerY, 58, true);
}

// 20. VOGUE ORO PURO — Masthead metálico oro, líneas geométricas de alta costura y panel cristal oro
function layoutVogueLujoDorado(ctx, W, H, f, assets, T, helpers) {
  const { drawCoverImage, drawLogo, fitTitle, wrapText, gradiente, roundRectPath } = helpers;
  const esHist = H > 1500;
  const foto = assets.fotoPrincipal || assets.modelo;
  ctx.fillStyle = '#0f0b07';
  ctx.fillRect(0, 0, W, H);
  drawCoverImage(ctx, foto, 0, 0, W, H, 0.5, Number(f.fotoFy ?? 0.22), Number(f.fotoZoom ?? 1));

  // Degradado cinematográfico cálido
  const gTop = ctx.createLinearGradient(0, 0, 0, esHist ? 380 : 300);
  gTop.addColorStop(0, 'rgba(15,10,6,0.85)');
  gTop.addColorStop(1, 'rgba(15,10,6,0)');
  ctx.fillStyle = gTop;
  ctx.fillRect(0, 0, W, esHist ? 380 : 300);

  const gBot = ctx.createLinearGradient(0, H * 0.48, 0, H);
  gBot.addColorStop(0, 'rgba(15,10,6,0)');
  gBot.addColorStop(0.45, 'rgba(15,10,6,0.72)');
  gBot.addColorStop(1, 'rgba(15,10,6,0.96)');
  ctx.fillStyle = gBot;
  ctx.fillRect(0, H * 0.48, W, H * 0.52);

  // Líneas geométricas doradas
  const gold = gradiente(ctx, 48, 0, W - 48, H, ['#8e6a26', '#e2bc68', '#f9e7b8', '#c69a40', '#7e5a1c']);
  ctx.save();
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, esHist ? 196 : 158);
  ctx.lineTo(W - 48, esHist ? 196 : 158);
  ctx.stroke();
  ctx.restore();

  // Masthead metálico oro puro (capa título)
  const mastY = esHist ? 52 : 36;
  withLayer(ctx, f, 'titulo', { x: 48, y: mastY, w: W - 96, h: esHist ? 132 : 112 }, () => {
    ctx.save();
    ctx.font = '600 14px "FL Montserrat", sans-serif';
    ctx.fillStyle = '#f5dfb0';
    ctx.textBaseline = 'top';
    drawTrackedText(ctx, (f.etiqueta || 'GOLD EDITION · TANIA SANABRIA').toUpperCase(), W / 2, mastY, 8, 'center', W - 120);

    const tit = fitTitle(ctx, f.titulo || 'Maquillaje Alta Gama', W - 104, esHist ? 78 : 66, 36, 'FL Cinzel', 700, 1);
    ctx.font = `700 ${tit.size}px "FL Cinzel", Georgia, serif`;
    ctx.fillStyle = gold;
    ctx.textAlign = 'center';
    ctx.fillText(tit.lines[0] || f.titulo, W / 2, mastY + 32, W - 104);
    ctx.restore();
  }, helpers);

  if (f.mostrarLogo && assets.logo) {
    drawLogo(ctx, assets.logo, W / 2, esHist ? 252 : 206, 178, 76, 1.4, false);
  }

  // Tarjeta cristal oro inferior (capa detalles)
  const footerY = H - (esHist ? 82 : 68);
  const cardH = esHist ? 430 : 340;
  const cardY = footerY - cardH - (esHist ? 24 : 18);

  const tania = assets.fotoTaniaCustom || assets.tania;
  if (f.mostrarTania && tania) {
    drawTaniaCircle(ctx, tania, W - 122, cardY - 8, esHist ? 70 : 60, T, f.etiquetaTania, helpers);
  }

  withLayer(ctx, f, 'detalles', { x: 52, y: cardY, w: W - 104, h: cardH }, () => {
    ctx.save();
    roundRectPath(ctx, 52, cardY, W - 104, cardH, 22);
    ctx.fillStyle = 'rgba(16,11,8,0.82)';
    ctx.fill();
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();

    let y = cardY + (esHist ? 34 : 26);
    if (f.subtitulo) {
      ctx.save();
      ctx.font = `italic 500 ${esHist ? 32 : 27}px "FL Cormorant", Georgia, serif`;
      ctx.fillStyle = '#f6e1b2';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (const ln of wrapText(ctx, f.subtitulo, W - 260, 2)) {
        ctx.fillText(ln, 84, y, W - 260);
        y += esHist ? 36 : 30;
      }
      ctx.restore();
    }
    const bullets = parseBullets(f.beneficios, esHist ? 4 : 3);
    if (bullets.length) {
      y += 12;
      drawBulletsList(ctx, bullets, 84, y, W - 168, T, {
        fontSize: esHist ? 21 : 19,
        lineH: esHist ? 36 : 30,
        ink: '#fbf5ec',
        accent: '#e8c474',
        bullet: '✦',
        maxLines: esHist ? 4 : 3,
      });
    }
    const ribH = esHist ? 106 : 92;
    drawPriceRibbon(ctx, f, T, 76, cardY + cardH - ribH - 22, W - 152, ribH, helpers, { darkGlass: true });
  }, helpers);

  drawFooter(ctx, f, T, W, footerY, 52, true);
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
  vogue_masthead: layoutVogueMasthead,
  vogue_bazaar: layoutVogueBazaar,
  vogue_elle: layoutVogueElle,
  vogue_noir: layoutVogueNoir,
  vogue_marfil: layoutVogueMarfil,
  vogue_asimetrica: layoutVogueAsimetrica,
  vogue_marco_fino: layoutVogueMarcoFino,
  vogue_monocromo: layoutVogueMonocromo,
  vogue_doble_titular: layoutVogueDobleTitular,
  vogue_lujo_dorado: layoutVogueLujoDorado,
};

export function renderFlyerConDiseno(canvas, f, assets, T, helpers, opts = {}) {
  const esHistoria = f.formato === 'historia';
  const W = 1080;
  const H = esHistoria ? 1920 : 1350;
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const hitBoxes = {};
  const activeLayers = new Set();
  const rawDrawLogo = helpers.drawLogo;
  const rawDrawCover = helpers.drawCoverImage;

  const wrappedHelpers = {
    ...helpers,
    _hitBoxes: hitBoxes,
    _activeLayers: activeLayers,
    _flyer: f,
    drawCoverImageRaw: rawDrawCover,
    drawLogo(c, logo, cx, cy, maxW, maxH, bright = 1, monogramOnly = false) {
      if (!logo || !logo.naturalWidth) return;
      const sw = logo.naturalWidth;
      const sh = monogramOnly ? Math.round(logo.naturalHeight * 0.72) : logo.naturalHeight;
      const s = Math.min(maxW / sw, maxH / sh);
      const dw = sw * s;
      const dh = sh * s;
      const box = { x: cx - dw / 2, y: cy - dh / 2, w: dw, h: dh };
      withLayer(c, f, 'logo', box, () => {
        rawDrawLogo(c, logo, cx, cy, maxW, maxH, bright, monogramOnly);
      }, wrappedHelpers);
    },
    drawCoverImage(c, img, x, y, w, h, fx = 0.5, fy = 0.25, zoom = 1) {
      const capa = getCapa(f, 'foto');
      rawDrawCover(c, img, x, y, w, h, fx, fy, zoom * capa.scale, capa.dx, capa.dy);
      mergeBox(hitBoxes, 'foto', { x, y, w, h });
    },
  };

  ctx._flHelpers = wrappedHelpers;
  const fn = RENDERERS[f.layout] || layoutClasico;
  fn(ctx, W, H, f, assets, T, wrappedHelpers);
  delete ctx._flHelpers;

  if (opts.interactive && opts.capaActiva) {
    drawSelectionOverlay(ctx, hitBoxes, opts.capaActiva, f, W, H);
  }
  return hitBoxes;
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

