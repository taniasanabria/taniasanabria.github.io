// Funciones puras del importador de Instagram (sin red): destinos, prompt, decision de album y logo.
import sharp from 'sharp';

// Album de la galeria principal que recibe cada servicio (la copia va al album propio del servicio).
// Un servicio nuevo puede fijar el suyo con servicios.extra.album_galeria; si no, se usa el de su categoria.
export const ALBUM_DE_SERVICIO = {
  'maquillaje-social': 'social',
  'maquillaje-alta-gama': 'social',
  'maquillaje-alta-gama-blindado': 'social',
  'maquillaje-novias': 'novias',
  'maquillaje-novia-plata': 'novias',
  'maquillaje-quinceaneras': 'novias',
  'maquillaje-artistico-fx': 'fx',
  'caritas-pintadas': 'fx',
  'maquillaje-delineados': 'delineados',
  'delineado-artistico': 'delineados',
  cejas: 'cejas-hair',
  trenzas: 'cejas-hair',
  tocados: 'cejas-hair',
  'glitter-bar': 'neon',
  'neon-party': 'neon',
  'combo-glitter-neon': 'neon',
};
const ALBUM_DE_CATEGORIA = { maquillaje: 'social', estetica: 'cejas-hair', eventos: 'neon', academia: 'academia' };
export const ALBUM_OTROS = 'instagram'; // "Otros": va lo que no se pudo reconocer con seguridad

// Pistas para distinguir servicios parecidos (se suman a la descripcion de cada uno).
const PISTAS = {
  'maquillaje-social': 'maquillaje social de dia o noche, acabado natural o glam suave, sin vestido de novia',
  'maquillaje-alta-gama': 'maquillaje social glam mas elaborado (semi blindado), piel perfecta, ojos ahumados o glitter sutil',
  'maquillaje-alta-gama-blindado': 'maquillaje profesional de larga duracion, piel blindada, look de gala muy pulido; la leyenda suele decir blindado o resistente',
  'maquillaje-novias': 'novia con vestido blanco, velo, tocado o ramo; la leyenda suele decir novia o boda (paquete Golden)',
  'maquillaje-novia-plata': 'novia (paquete Plata); solo si la leyenda dice Plata',
  'maquillaje-quinceaneras': 'quinceanera o debutante, vestido de fiesta juvenil, corona o tiara',
  'maquillaje-artistico-fx': 'maquillaje artistico, fantasia, efectos especiales, heridas, Halloween, catrina, personajes',
  'caritas-pintadas': 'pintacaritas infantil en ninos',
  'maquillaje-delineados': 'foco en el delineado de ojos (graphic liner, delineado de color)',
  'delineado-artistico': 'delineado artistico creativo, formas graficas muy marcadas',
  cejas: 'diseno o perfilado de cejas, primer plano de cejas',
  trenzas: 'trenzas con kanekalon, peinado trenzado',
  tocados: 'tocados, accesorios o peinado nupcial',
  'glitter-bar': 'glitter o brillos en rostro/cabello en un evento',
  'neon-party': 'pintura neon o fluorescente con luz negra',
  'combo-glitter-neon': 'evento con glitter y neon juntos',
  'piel-madura': 'maquillaje en piel madura (mujer mayor)',
  'maquillaje-atletas-f-culturismo': 'atleta de fisicoculturismo o fitness en competencia, bronceado de escenario',
  aerografo: 'maquillaje con aerografo (airbrush)',
  academia: 'clases, cursos, alumnas practicando, entrega de certificados',
};

const limpiar = (t, n = 180) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);

/** Lista de destinos posibles: servicios (copia en su album + album de la galeria) y albumes solo de galeria. */
export function destinos(servicios, albumes) {
  const activos = new Map((albumes || []).filter((a) => a.activo !== false).map((a) => [a.id, a]));
  const elegirAlbum = (s) => {
    const pedido = (s.extra && s.extra.album_galeria) || ALBUM_DE_SERVICIO[s.id] || ALBUM_DE_CATEGORIA[s.categoria];
    return activos.has(pedido) ? pedido : activos.has(ALBUM_OTROS) ? ALBUM_OTROS : [...activos.keys()][0] || null;
  };
  const lista = [];
  for (const s of servicios || []) {
    if (s.activo === false || s.categoria === 'academia') continue; // los cursos no se adivinan por la foto
    lista.push({ clave: 's:' + s.id, servicio_id: s.id, album_id: elegirAlbum(s), nombre: s.nombre, pista: PISTAS[s.id] || limpiar(s.descripcion, 140) });
  }
  const conServicio = new Set(lista.map((d) => d.album_id));
  for (const a of activos.values()) {
    if (a.id === ALBUM_OTROS || conServicio.has(a.id)) continue;
    lista.push({ clave: 'a:' + a.id, servicio_id: null, album_id: a.id, nombre: a.titulo, pista: PISTAS[a.id] || '' });
  }
  return lista;
}

export function textoPrompt(lista, leyenda) {
  return [
    'Sos asistente del estudio de maquillaje de Tania Sanabria (Paraguay). Te paso DOS imagenes:',
    '1) una foto publicada en su Instagram; 2) el LOGO de la marca (monograma dorado "TS" con el texto "TANIA SANABRIA / MAKEUP STUDIO PROFESSIONAL").',
    '',
    'Responde SOLO el JSON pedido:',
    '- es_trabajo: true si la foto muestra un trabajo real de maquillaje, peinado, cejas o un evento/clase del estudio. false si es un flyer, una placa con mucho texto, un anuncio, una captura de pantalla, un producto solo o algo sin relacion.',
    '- destino: la clave del servicio o album que MEJOR corresponde (de la lista de abajo). Si no corresponde ninguno, "ninguno".',
    '- confianza: de 0 a 1, que tan seguro estas del destino. Usa menos de 0.6 si dudas entre dos opciones parecidas.',
    '- tiene_logo: true SOLO si en la foto ya se ve el logo de Tania Sanabria (el monograma TS o el texto Tania Sanabria, aunque sea chico o transparente, como marca de agua). Otro texto, otra marca o una firma distinta NO cuentan.',
    '- motivo: una frase corta en espanol explicando la eleccion.',
    '',
    'Destinos posibles (clave: nombre - pista):',
    ...lista.map((d) => '- ' + d.clave + ': ' + d.nombre + (d.pista ? ' - ' + d.pista : '')),
    '',
    'Leyenda de la publicacion (puede ayudar; puede estar vacia): ' + JSON.stringify(limpiar(leyenda, 1200)),
  ].join('\n');
}

export function esquemaRespuesta(lista) {
  return {
    type: 'OBJECT',
    properties: {
      es_trabajo: { type: 'BOOLEAN' },
      destino: { type: 'STRING', enum: [...lista.map((d) => d.clave), 'ninguno'] },
      confianza: { type: 'NUMBER' },
      tiene_logo: { type: 'BOOLEAN' },
      motivo: { type: 'STRING' },
    },
    required: ['es_trabajo', 'destino', 'confianza', 'tiene_logo', 'motivo'],
    propertyOrdering: ['es_trabajo', 'destino', 'confianza', 'tiene_logo', 'motivo'],
  };
}

/**
 * Decide donde va la foto segun la respuesta del modelo.
 *  - confianza >= umbral: album de la galeria + copia en el album del servicio (estado importada)
 *  - entre umbral_galeria y umbral: solo album de la galeria (estado revisar)
 *  - menos (o "ninguno"): album Otros (estado revisar)
 */
export function decidir(lista, r, { umbral = 0.75, umbralGaleria = 0.45, albumes = [] } = {}) {
  const d = lista.find((x) => x.clave === r.destino);
  const conf = Math.max(0, Math.min(1, Number(r.confianza) || 0));
  const otros = albumes.some((a) => a.id === ALBUM_OTROS) ? ALBUM_OTROS : (d && d.album_id) || null;
  if (d && conf >= umbral) return { album_id: d.album_id, servicio_id: d.servicio_id, estado: 'importada', confianza: conf };
  if (d && conf >= umbralGaleria) return { album_id: d.album_id, servicio_id: null, estado: 'revisar', confianza: conf, sugerido: d.servicio_id };
  return { album_id: otros, servicio_id: null, estado: 'revisar', confianza: conf, sugerido: d ? d.servicio_id : null };
}

/** Pista por palabras de la leyenda (respaldo si el modelo no responde una clave valida). */
export function pistaLeyenda(leyenda) {
  const t = String(leyenda || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const reglas = [
    [/blindad|resistente/, 's:maquillaje-alta-gama-blindado'], [/novia|boda|bride|wedding/, 's:maquillaje-novias'],
    [/quince|15 anos|debutante/, 's:maquillaje-quinceaneras'], [/halloween|catrina|\bfx\b|artistic/, 's:maquillaje-artistico-fx'],
    [/neon/, 's:neon-party'], [/glitter/, 's:glitter-bar'], [/ceja/, 's:cejas'], [/trenza/, 's:trenzas'],
    [/delineado/, 's:maquillaje-delineados'], [/aerografo|airbrush/, 'a:aerografo'], [/piel madura/, 'a:piel-madura'],
    [/alta gama|gama media/, 's:maquillaje-alta-gama'], [/social/, 's:maquillaje-social'],
  ];
  for (const [re, clave] of reglas) if (re.test(t)) return clave;
  return null;
}

/**
 * Pone el logo igual que el editor del panel por defecto: abajo a la derecha (centro en 82% / 86%),
 * ancho 22% de la foto, opacidad 90%, sin salirse de los bordes.
 */
export async function aplicarLogo(foto, logo, { escala = 0.22, cx = 0.82, cy = 0.86, opacidad = 0.9 } = {}) {
  const base = sharp(foto, { failOn: 'none' }).rotate();
  const { data: plano, info } = await base.toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const lw = Math.max(48, Math.round(escala * Math.min(W, H * 0.9)));
  const { data, info: li } = await sharp(logo).resize({ width: lw }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) data[i] = Math.round(data[i] * opacidad);
  const capa = await sharp(data, { raw: { width: li.width, height: li.height, channels: 4 } }).png().toBuffer();
  const margen = Math.round(Math.min(W, H) * 0.025);
  const left = Math.max(margen, Math.min(W - li.width - margen, Math.round(cx * W - li.width / 2)));
  const top = Math.max(margen, Math.min(H - li.height - margen, Math.round(cy * H - li.height / 2)));
  return sharp(plano).composite([{ input: capa, left, top }]).jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toBuffer();
}

/** Mismas medidas y formato que el panel: 480 / 960 / 1440 px de ancho en WebP calidad 82. */
export async function optimizar(foto) {
  const meta = await sharp(foto, { failOn: 'none' }).rotate().metadata();
  const ancho0 = meta.autoOrient ? meta.autoOrient.width : meta.width;
  let anchos = [480, 960, 1440].filter((w) => w <= ancho0);
  if (!anchos.length) anchos = [ancho0];
  const salidas = [];
  for (const w of anchos) {
    const { data, info } = await sharp(foto, { failOn: 'none' }).rotate().resize({ width: w }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    salidas.push({ w, h: info.height, buf: data });
  }
  const mayor = salidas[salidas.length - 1];
  return { salidas, formato: 'webp', ancho: mayor.w, alto: mayor.h };
}

/** Version chica para mandar al modelo (ahorra cuota y tiempo). */
export const paraModelo = (buf, lado = 1024) => sharp(buf, { failOn: 'none' }).rotate().resize({ width: lado, height: lado, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
