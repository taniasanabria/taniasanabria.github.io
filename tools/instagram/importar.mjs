// Importador automatico: fotos nuevas del Instagram de Tania -> galeria del sitio (Supabase).
// Corre en GitHub Actions (.github/workflows/instagram-galeria.yml). Sin secretos no hace nada y termina bien.
//
// Secretos (GitHub -> Settings -> Secrets and variables -> Actions):
//   IG_ACCESS_TOKEN            token de "Instagram API with Instagram Login" (IGAA..., se renueva solo) o token de usuario
//                              del sistema de Meta "API setup with Unified login" (EAA..., no vence, usa graph.facebook.com)
//   GEMINI_API_KEY             clave de Google AI Studio (modelo de vision)
//   SUPABASE_SERVICE_ROLE_KEY  clave secreta/service_role del proyecto de Tania
// Opcionales: SUPABASE_URL (por defecto el proyecto de Tania), GEMINI_MODEL, IG_MAX_POR_CORRIDA, IG_USER_ID (ID de la cuenta profesional de Instagram, solo token EAA).
//
// Dos modos independientes:
//  * AUTOMATICO (una vez a fin de mes): solo publicaciones NUEVAS (desde ig_estado.desde, nunca antes de DESDE_MINIMO_AUTO). De a 12 por corrida.
//  * MANUAL (boton "Importar ahora" del panel -> Edge Function ig-importar -> workflow_dispatch con IG_MODO=manual):
//    importa SOLO las publicaciones entre ig_estado.manual_desde y ig_estado.manual_hasta, todas en la misma corrida,
//    esperando si Gemini pide pausa, y deja el avance en ig_estado.manual_* para que el panel lo muestre.
//    Si el workflow no pudo lanzarse, la corrida automatica siguiente toma el pedido pendiente.
//    Prueba directa desde GitHub (sin panel): IG_MODO=manual + IG_DESDE / IG_HASTA (ISO) + opcional IG_SOLO_CONTAR=1 (solo cuenta, no importa).
//  * AHORA (boton "Analizar Instagram ahora" del panel -> Edge Function ig-importar con modo=ahora -> workflow_dispatch con IG_MODO=ahora):
//    hace en ese momento la misma revision que el automatico (solo publicaciones NUEVAS + las marcadas "Importar igual"), todas en la misma
//    corrida, y deja el avance en ig_estado.manual_* para que el panel lo muestre. Funciona aunque el automatico este apagado.
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { marcarFalloManual } from './marcar-fallo.mjs';
import { destinos, textoPrompt, esquemaRespuesta, decidir, pistaLeyenda, aplicarLogo, optimizar, paraModelo, ALBUM_OTROS } from './lib.mjs';

const URL_POR_DEFECTO = 'https://wfngdgqihtiqkokhxjqv.supabase.co';
const LOGO = fileURLToPath(new URL('../../img/logo-marca.png', import.meta.url));
const MODELOS = ['gemini-flash-latest', 'gemini-3.5-flash-lite'];
const MAX_INTENTOS = 5;
const DIA = 864e5;
// El importador automatico nunca mira publicaciones anteriores a esta fecha (momento en que se activo); lo anterior es solo manual.
const DESDE_MINIMO_AUTO = '2026-12-13T16:54:18.440Z';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function ejecutarInterno({ env = process.env, fetch = globalThis.fetch, log = console.log, logoPath = LOGO, alProcesar = null, pausa = 4000, esperaLimite = 65000, ctx = { manual: false } } = {}) {
  const KEY = env.SUPABASE_SERVICE_ROLE_KEY, IG0 = env.IG_ACCESS_TOKEN, GKEY = env.GEMINI_API_KEY;
  const faltan = [['SUPABASE_SERVICE_ROLE_KEY', KEY], ['IG_ACCESS_TOKEN', IG0], ['GEMINI_API_KEY', GKEY]].filter(([, v]) => !v).map(([n]) => n);
  if (faltan.length) { log('Importador de Instagram sin configurar (faltan: ' + faltan.join(', ') + '). No se hace nada.'); return { omitido: 'sin-secretos', faltan }; }
  const SB = (env.SUPABASE_URL || URL_POR_DEFECTO).replace(/\/$/, '');
  const cab = { apikey: KEY, ...(KEY.startsWith('eyJ') ? { Authorization: 'Bearer ' + KEY } : {}) };

  async function rest(metodo, ruta, cuerpo, prefer) {
    const r = await fetch(SB + '/rest/v1/' + ruta, { method: metodo, headers: { ...cab, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
    const txt = await r.text();
    if (!r.ok) { const e = new Error('Supabase ' + r.status + ' en ' + ruta.split('?')[0] + ': ' + txt.slice(0, 300)); e.status = r.status; e.cuerpo = txt; throw e; }
    return txt ? JSON.parse(txt) : null;
  }
  const subir = async (nombre, buf, tipo) => {
    const r = await fetch(SB + '/storage/v1/object/fotos/' + nombre, { method: 'POST', headers: { ...cab, 'Content-Type': tipo, 'cache-control': 'max-age=31536000', 'x-upsert': 'false' }, body: buf });
    if (!r.ok) throw new Error('Storage ' + r.status + ': ' + (await r.text()).slice(0, 200));
  };
  const borrarArchivos = async (nombres) => {
    if (!nombres.length) return;
    await fetch(SB + '/storage/v1/object/fotos', { method: 'DELETE', headers: { ...cab, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: nombres }) }).catch(() => {});
  };
  const estadoUpd = (campos) => rest('PATCH', 'ig_estado?id=eq.1', { ...campos, actualizado: new Date().toISOString() }).catch((e) => log('aviso: ' + e.message));

  // 1) Configuracion (si falta la migracion, no se hace nada)
  let cfg;
  try { cfg = (await rest('GET', 'ig_estado?id=eq.1&select=*'))[0]; }
  catch (e) { if (e.status === 404 || /PGRST205|does not exist|schema cache/.test(e.cuerpo || '')) { log('Falta aplicar la migracion supabase/migracion-instagram-galeria-2026-12-13.sql. No se hace nada.'); return { omitido: 'sin-migracion' }; } throw e; }
  if (!cfg) { log('Falta la fila de ig_estado. No se hace nada.'); return { omitido: 'sin-config' }; }
  const inicio = new Date().toISOString();
  const hace = (min) => new Date(Date.now() - min * 60000).toISOString();
  const pideManual = String(env.IG_MODO || '') === 'manual';
  const pideAhora = String(env.IG_MODO || '') === 'ahora';
  let manual = null; // { desde, hasta } en ms: solo si esta corrida hace la importacion manual
  let ahora = false; // boton "Analizar Instagram ahora": revision de lo nuevo, con avance en manual_*
  if ('manual_estado' in cfg) {
    const arranque = { manual_estado: 'en_curso', manual_inicio: inicio, manual_fin: null, manual_actualizado: inicio, manual_total: null, manual_hechas: 0, manual_importadas: 0, manual_revisar: 0, manual_omitidas: 0, manual_errores: 0, manual_mensaje: null };
    // Toma el pedido de forma atomica: si dos corridas llegan a la vez, solo una lo consigue.
    const reclamar = async (filtro, extra = {}) => {
      try { const r = await rest('PATCH', 'ig_estado?id=eq.1&' + filtro, { ...arranque, ...extra }, 'return=representation'); return (r && r[0]) || null; }
      catch (e) { log('aviso: ' + e.message); return null; }
    };
    let fila = null;
    if (pideManual) {
      fila = await reclamar('manual_estado=eq.pendiente');
      if (!fila && env.IG_DESDE) { // lanzada a mano desde GitHub con sus propias fechas
        const d0 = Date.parse(env.IG_DESDE), h0 = Date.parse(env.IG_HASTA || '');
        if (Number.isFinite(d0)) fila = await reclamar('or=(manual_estado.not.in.(pendiente,en_curso),manual_actualizado.lt.' + hace(10) + ')', { manual_desde: new Date(d0).toISOString(), manual_hasta: new Date(Number.isFinite(h0) ? h0 : Date.now()).toISOString() });
      }
      if (!fila) { log('No hay una importacion manual pendiente (ya la tomo otra corrida o no se pidio). No se hace nada.'); return { omitido: 'manual-sin-pedido' }; }
    } else if (pideAhora) {
      // "Analizar Instagram ahora": toma su propio pedido; si se lanzo directo desde GitHub, toma el turno si esta libre.
      fila = await reclamar('manual_estado=eq.pendiente');
      if (!fila) fila = await reclamar('or=(manual_estado.not.in.(pendiente,en_curso),manual_actualizado.lt.' + hace(10) + ')', { manual_desde: null, manual_hasta: null });
      if (!fila) { log('Ya hay una importacion en marcha. No se hace nada.'); return { omitido: 'ahora-ocupado' }; }
      ctx.manual = true;
      ahora = true;
    } else if (cfg.manual_estado === 'pendiente' && Date.now() - new Date(cfg.manual_actualizado || 0).getTime() > 3 * 60000) {
      // Respaldo: el pedido quedo sin lanzarse (por ejemplo, GitHub no respondio). La corrida automatica lo hace.
      fila = await reclamar('manual_estado=eq.pendiente&manual_actualizado=lt.' + hace(3));
      if (fila) log('Habia una importacion manual pendiente: se hace ahora.');
    }
    if (fila && ahora) ctx.manual = true; // el boton "Analizar Instagram ahora" no usa rango de fechas
    else if (fila) {
      ctx.manual = true;
      const d = Date.parse(fila.manual_desde), h = fila.manual_hasta ? Date.parse(fila.manual_hasta) : Date.now();
      if (!Number.isFinite(d) || !Number.isFinite(h) || h < d) {
        await rest('PATCH', 'ig_estado?id=eq.1', { manual_estado: 'error', manual_fin: new Date().toISOString(), manual_actualizado: new Date().toISOString(), manual_mensaje: 'Las fechas pedidas no son válidas.' }).catch(() => {});
        return { error: 'fechas-invalidas' };
      }
      manual = { desde: d, hasta: h };
    }
  } else if (pideManual || pideAhora) { log('Falta aplicar la migracion supabase/migracion-instagram-importar-manual-2026-12-13.sql. No se hace nada.'); return { omitido: 'sin-migracion-manual' }; }
  const mUpd = (campos) => rest('PATCH', 'ig_estado?id=eq.1', { ...campos, manual_actualizado: new Date().toISOString() }).catch((e) => log('aviso: ' + e.message));
  if (!manual && !ahora && !cfg.activo) { await estadoUpd({ ultima_ejecucion: inicio, ultimo_resultado: 'Apagado desde el panel: no se importo nada.' }); log('Importacion apagada desde el panel.'); return { omitido: 'apagado' }; }

  // 2) Token de Instagram: el ultimo renovado se guarda en ig_privado (solo lo lee el servicio).
  const semilla = createHash('sha256').update(IG0).digest('hex');
  let priv = null;
  try { priv = (await rest('GET', 'ig_privado?id=eq.1&select=*'))[0] || null; } catch (e) { log('aviso: ' + e.message); }
  // Token de usuario del sistema de Meta (empieza con EAA): no vence, no se renueva y se usa tal cual.
  const esSistema = String(IG0).startsWith('EAA');
  let token = !esSistema && priv && priv.semilla === semilla && priv.token ? priv.token : IG0;
  if (!priv || priv.semilla !== semilla) {
    priv = { id: 1, token: IG0, semilla, renovado: null, expira: null };
    await rest('POST', 'ig_privado?on_conflict=id', priv, 'resolution=merge-duplicates,return=minimal').catch((e) => log('aviso: ' + e.message));
  }
  if (!esSistema && (!priv.renovado || Date.now() - new Date(priv.renovado).getTime() > 7 * DIA)) {
    try {
      const r = await fetch('https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=' + encodeURIComponent(token));
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.access_token) {
        token = j.access_token;
        const expira = new Date(Date.now() + (Number(j.expires_in) || 60 * 86400) * 1000).toISOString();
        await rest('PATCH', 'ig_privado?id=eq.1', { token, renovado: new Date().toISOString(), expira }, 'return=minimal');
        await estadoUpd({ token_expira: expira });
        log('Token de Instagram renovado.');
      } else log('aviso: no se pudo renovar el token todavia (' + ((j.error && j.error.message) || r.status) + ').');
    } catch (e) { log('aviso: renovar token: ' + e.message); }
  }

  // 3) Publicaciones recientes
  // Con token IGAA: graph.instagram.com/me/media. Con token EAA: graph.facebook.com/v21.0/{IG_USER_ID}/media.
  const GFB = 'https://graph.facebook.com/v21.0';
  const campos = 'id,caption,media_type,media_url,permalink,timestamp,children{id,media_type,media_url}';
  const pedir = async (url) => { const r = await fetch(url); return { r, j: await r.json().catch(() => ({})) }; };
  let rIg, jIg;
  if (esSistema) {
    const q = '&limit=25&access_token=' + encodeURIComponent(token);
    let igUser = String(env.IG_USER_ID || '17841402634977109').trim();
    ({ r: rIg, j: jIg } = await pedir(GFB + '/' + encodeURIComponent(igUser) + '/media?fields=' + encodeURIComponent(campos) + q));
    if (!rIg.ok) { // respaldo: buscar la cuenta de Instagram en las paginas de Facebook vinculadas
      const { r: rAcc, j: jAcc } = await pedir(GFB + '/me/accounts?fields=instagram_business_account&access_token=' + encodeURIComponent(token));
      const hallado = rAcc.ok ? ((jAcc.data || []).map((p) => p.instagram_business_account && p.instagram_business_account.id).find(Boolean)) : null;
      if (hallado && String(hallado) !== igUser) {
        log('Cuenta de Instagram encontrada desde las paginas vinculadas: ' + hallado);
        ({ r: rIg, j: jIg } = await pedir(GFB + '/' + encodeURIComponent(hallado) + '/media?fields=' + encodeURIComponent(campos) + q));
      }
    }
  } else ({ r: rIg, j: jIg } = await pedir('https://graph.instagram.com/me/media?fields=' + encodeURIComponent(campos) + '&limit=25&access_token=' + encodeURIComponent(token)));
  if (!rIg.ok) {
    const msg = 'Instagram respondio ' + rIg.status + ': ' + ((jIg.error && jIg.error.message) || 'error');
    if (manual || ahora) await mUpd({ manual_estado: 'error', manual_fin: new Date().toISOString(), manual_mensaje: msg.slice(0, 300) });
    else await estadoUpd({ ultima_ejecucion: inicio, ultimo_error: msg.slice(0, 400) });
    log('::warning::' + msg); return { error: msg };
  }
  // Automatico: solo lo nuevo (corte guardado, nunca antes del minimo). Manual: exactamente el rango pedido.
  const desde = manual ? manual.desde : Math.max(new Date(cfg.desde).getTime(), Date.parse(env.IG_DESDE_MINIMO_AUTO || DESDE_MINIMO_AUTO));
  const hasta = manual ? manual.hasta : Infinity;
  // Paginas siguientes (paging.next) mientras la pagina tenga alguna publicacion posterior a "desde":
  // asi una fecha mas vieja elegida en el panel trae tambien las fotos anteriores. Tope: IG_MAX_PUBLICACIONES (500).
  const publicaciones = [...(jIg.data || [])];
  const tope = Math.max(1, Number(env.IG_MAX_PUBLICACIONES || (manual || ahora ? 1000 : 500)));
  const vistas = new Set(publicaciones.map((m) => m.id));
  let siguiente = jIg.paging && jIg.paging.next, paginas = 1, ultimaPagina = jIg.data || [];
  // Se sigue mientras la pagina tenga alguna publicacion posterior a "desde" (una publicacion fijada vieja al principio no corta la lectura).
  const masNuevaDe = (lista) => Math.max(...lista.map((m) => new Date(m.timestamp).getTime()));
  while (siguiente && paginas < (manual || ahora ? 80 : 40) && publicaciones.length < tope && ultimaPagina.length && masNuevaDe(ultimaPagina) >= desde) {
    let u; try { u = new URL(siguiente); } catch { break; }
    if (u.protocol !== 'https:' || !['graph.facebook.com', 'graph.instagram.com'].includes(u.hostname)) break; // la URL siguiente trae el token: solo a Meta
    const { r: rSig, j: jSig } = await pedir(siguiente);
    if (!rSig.ok) { log('aviso: no se pudo leer la pagina siguiente de Instagram (' + rSig.status + ': ' + ((jSig.error && jSig.error.message) || 'error') + '). Se sigue con lo ya leido.'); break; }
    paginas++;
    ultimaPagina = jSig.data || [];
    for (const m of ultimaPagina) if (!vistas.has(m.id)) { vistas.add(m.id); publicaciones.push(m); }
    siguiente = jSig.paging && jSig.paging.next;
  }
  if (publicaciones.length > tope) publicaciones.length = tope;
  log('Instagram: ' + publicaciones.length + ' publicaciones leidas en ' + paginas + (paginas === 1 ? ' pagina' : ' paginas') + ' (desde ' + new Date(desde).toISOString() + (manual ? ' hasta ' + new Date(hasta).toISOString() : '') + ').');
  const items = [];
  for (const m of publicaciones.slice().reverse()) {          // de la mas vieja a la mas nueva
    const tm = new Date(m.timestamp).getTime();
    if (tm < desde || tm > hasta) continue;
    const base = { publicacion_id: m.id, permalink: m.permalink, publicado: m.timestamp, leyenda: m.caption || '' };
    if (m.media_type === 'IMAGE') items.push({ ...base, media_id: m.id, url: m.media_url });
    else if (m.media_type === 'CAROUSEL_ALBUM') for (const c of (m.children && m.children.data) || []) { if (c.media_type === 'IMAGE') items.push({ ...base, media_id: c.id, url: c.media_url }); }
    // VIDEO / REELS: se saltean
  }

  // 4) Que falta procesar
  const ids = items.map((i) => i.media_id);
  const previos = ids.length ? await rest('GET', 'ig_importados?select=media_id,estado,intentos&media_id=in.(' + ids.map((x) => '"' + x + '"').join(',') + ')') : [];
  const prev = new Map(previos.map((p) => [p.media_id, p]));
  const forzados = manual ? [] : await rest('GET', 'ig_importados?select=*&estado=eq.forzar&order=creado');
  const cola = [];
  for (const f of forzados) cola.push({ media_id: f.media_id, publicacion_id: f.publicacion_id, permalink: f.permalink, publicado: f.publicado, leyenda: f.leyenda, forzado: f });
  for (const it of items) { const p = prev.get(it.media_id); if (!p || (p.estado === 'error' && (p.intentos || 0) < MAX_INTENTOS)) cola.push({ ...it, intentos: p ? p.intentos || 0 : 0 }); }
  const max = manual || ahora ? Infinity : Number(env.IG_MAX_POR_CORRIDA || 300); // fin de mes: todas las del mes en la misma corrida // boton "Analizar Instagram ahora": todas en la misma corrida
  const seg = manual || ahora; // deja el avance en manual_* (lo muestra el panel)
  if (ahora) await mUpd({ manual_total: cola.length, manual_mensaje: null });
  if (!cola.length) {
    if (manual) await mUpd({ manual_estado: 'listo', manual_fin: new Date().toISOString(), manual_total: 0, manual_hechas: 0, manual_mensaje: 'No había fotos nuevas para importar en ese período.' });
    else if (ahora) {
      await mUpd({ manual_estado: 'listo', manual_fin: new Date().toISOString(), manual_total: 0, manual_hechas: 0, manual_mensaje: 'No había publicaciones nuevas en Instagram.' });
      await estadoUpd({ ultima_ejecucion: inicio, ultimo_resultado: 'Sin publicaciones nuevas.', ultimo_error: null });
    }
    else await estadoUpd({ ultima_ejecucion: inicio, ultimo_resultado: 'Sin publicaciones nuevas.', ultimo_error: null });
    log('Sin publicaciones nuevas.'); return { importadas: 0 };
  }
  if (manual && String(env.IG_SOLO_CONTAR || '') === '1') {
    await mUpd({ manual_estado: 'listo', manual_fin: new Date().toISOString(), manual_total: cola.length, manual_hechas: 0, manual_mensaje: 'Solo se contaron: hay ' + cola.length + ' fotos para importar en ese período (no se importó nada).' });
    log('Solo conteo: ' + cola.length + ' fotos para importar.'); return { contadas: cola.length };
  }
  if (manual) await mUpd({ manual_total: cola.length, manual_mensaje: null });

  const [servicios, albumes] = await Promise.all([rest('GET', 'servicios?select=id,categoria,nombre,descripcion,activo,extra'), rest('GET', 'albumes?select=id,titulo,activo')]);
  const lista = destinos(servicios, albumes);
  const logo = await readFile(logoPath);
  const logoChico = await paraModelo(logo, 400);
  const nombreDe = (d) => (d.servicio_id ? (servicios.find((s) => s.id === d.servicio_id) || {}).nombre : (albumes.find((a) => a.id === d.album_id) || {}).titulo) || 'Galeria';

  // Manual: si Gemini pide esperar (limite por minuto), se espera y se reintenta la misma foto (hasta 6 veces).
  async function preguntarModelo(fotoChica, leyenda) {
    for (let intento = 0; ; intento++) {
      try { return await preguntarUnaVez(fotoChica, leyenda); }
      catch (e) {
        if (!(/Gemini 429/.test(e.message) && intento < 6)) throw e;
        log('Gemini pide esperar: se reintenta en un momento (' + (intento + 1) + '/6).');
        if (seg) await mUpd({ manual_mensaje: 'Esperando a la IA (límite de uso)…' });
        await espera(esperaLimite);
      }
    }
  }
  async function preguntarUnaVez(fotoChica, leyenda) {
    const cuerpo = {
      contents: [{ role: 'user', parts: [
        { text: textoPrompt(lista, leyenda) },
        { inline_data: { mime_type: 'image/jpeg', data: fotoChica.toString('base64') } },
        { inline_data: { mime_type: 'image/jpeg', data: logoChico.toString('base64') } },
      ] }],
      generationConfig: { temperature: 0.1, responseMimeType: 'application/json', responseSchema: esquemaRespuesta(lista) },
    };
    let ultimo;
    for (const modelo of env.GEMINI_MODEL ? [env.GEMINI_MODEL] : MODELOS) {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GKEY }, body: JSON.stringify(cuerpo) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        const txt = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map((p) => p.text || '').join('');
        try { return { ...JSON.parse(txt), modelo }; } catch { ultimo = 'respuesta no valida del modelo'; continue; }
      }
      ultimo = 'Gemini ' + r.status + ': ' + ((j.error && j.error.message) || '').slice(0, 200);
      if (r.status === 429) break; // sin cuota: se reintenta en la proxima corrida
    }
    throw new Error(ultimo || 'modelo sin respuesta');
  }

  async function siguienteOrden(campo, valor) {
    const f = await rest('GET', 'fotos?select=orden&' + campo + '=eq.' + encodeURIComponent(valor) + '&order=orden.desc&limit=1');
    return ((f[0] && f[0].orden) || 0) + 10;
  }

  const res = { importadas: 0, revisar: 0, omitidas: 0, errores: 0 };
  let cortadoPorCuota = false;
  const avance = () => seg ? mUpd({ manual_hechas: res.importadas + res.revisar + res.omitidas + res.errores, manual_importadas: res.importadas, manual_revisar: res.revisar, manual_omitidas: res.omitidas, manual_errores: res.errores, manual_mensaje: null }) : null;
  for (const it of cola.slice(0, max)) {
    const subidos = [];
    const fila = { media_id: it.media_id, publicacion_id: it.publicacion_id, permalink: it.permalink, publicado: it.publicado, leyenda: (it.leyenda || '').slice(0, 2000), actualizado: new Date().toISOString() };
    try {
      let url = it.url;
      if (!url) { // forzado desde el panel: se pide la URL de nuevo (las URL de Instagram vencen)
        const tok = '&access_token=' + encodeURIComponent(token);
        let { r, j } = await pedir(esSistema
          ? GFB + '/' + encodeURIComponent(it.media_id) + '?fields=' + encodeURIComponent('media_type,media_url,children{id,media_type,media_url}') + tok
          : 'https://graph.instagram.com/' + encodeURIComponent(it.media_id) + '?fields=media_type,media_url' + tok);
        if (esSistema && !r.ok) ({ r, j } = await pedir(GFB + '/' + encodeURIComponent(it.media_id) + '?fields=media_type,media_url' + tok)); // por si la foto no admite children
        if (!r.ok || !j.media_url) throw new Error('Instagram ya no entrega esta foto'); url = j.media_url;
      }
      const rImg = await fetch(url); if (!rImg.ok) throw new Error('descarga ' + rImg.status);
      const original = Buffer.from(await rImg.arrayBuffer());
      const ia = await preguntarModelo(await paraModelo(original), it.leyenda);
      if (pausa) await espera(pausa);
      if (!lista.some((d) => d.clave === ia.destino) && ia.destino !== 'ninguno') ia.destino = pistaLeyenda(it.leyenda) || 'ninguno';
      fila.motivo = String(ia.motivo || '').slice(0, 300); fila.tenia_logo = !!ia.tiene_logo;
      let dest;
      if (it.forzado) {
        dest = { album_id: it.forzado.album_id || ALBUM_OTROS, servicio_id: it.forzado.servicio_id || null, estado: 'importada', confianza: 1 };
        fila.motivo = 'Importada a pedido desde el panel. ' + fila.motivo;
      } else if (!ia.es_trabajo) {
        await rest('POST', 'ig_importados?on_conflict=media_id', { ...fila, estado: 'omitida', confianza: Number(ia.confianza) || 0, intentos: 0, error: null }, 'resolution=merge-duplicates,return=minimal');
        res.omitidas++; log('omitida (no es un trabajo): ' + it.media_id); await avance(); continue;
      } else dest = decidir(lista, ia, { umbral: Number(cfg.umbral) || 0.75, albumes });
      if (!dest.album_id) throw new Error('no hay album de destino');

      const conLogo = ia.tiene_logo ? original : await aplicarLogo(original, logo);
      fila.logo_aplicado = !ia.tiene_logo;
      if (alProcesar) await alProcesar({ item: it, ia, dest, imagen: conLogo });
      const { salidas, formato, ancho, alto } = await optimizar(conLogo);
      const ruta = randomUUID();
      for (const s of salidas) { const n = ruta + '-' + s.w + '.' + formato; await subir(n, s.buf, 'image/webp'); subidos.push(n); }
      const comun = { origen: 'storage', ruta, anchos: salidas.map((s) => s.w), formato, ancho, alto, activo: true };
      const albumTit = (albumes.find((a) => a.id === dest.album_id) || {}).titulo || 'Galeria';
      const [g] = await rest('POST', 'fotos?select=id', { ...comun, album_id: dest.album_id, servicio_id: null, alt: albumTit + ': trabajo de Tania Sanabria', orden: await siguienteOrden('album_id', dest.album_id) }, 'return=representation');
      let sId = null;
      if (dest.servicio_id) {
        const [s] = await rest('POST', 'fotos?select=id', { ...comun, album_id: null, servicio_id: dest.servicio_id, alt: nombreDe(dest) + ': trabajo de Tania Sanabria', orden: await siguienteOrden('servicio_id', dest.servicio_id) }, 'return=representation');
        sId = s.id;
      }
      await rest('POST', 'ig_importados?on_conflict=media_id', { ...fila, estado: dest.estado, ruta, foto_galeria_id: g.id, foto_servicio_id: sId, album_id: dest.album_id, servicio_id: dest.servicio_id, sugerido_servicio_id: dest.sugerido || null, confianza: dest.confianza, intentos: 0, error: null }, 'resolution=merge-duplicates,return=minimal');
      if (dest.estado === 'revisar') res.revisar++; else res.importadas++;
      log((dest.estado === 'revisar' ? 'para revisar' : 'importada') + ': ' + it.media_id + ' -> ' + dest.album_id + (dest.servicio_id ? ' + ' + dest.servicio_id : '') + (fila.logo_aplicado ? ' (logo aplicado)' : ' (ya tenia logo)'));
      await avance();
    } catch (e) {
      await borrarArchivos(subidos);
      res.errores++;
      log('error con ' + it.media_id + ': ' + e.message);
      await rest('POST', 'ig_importados?on_conflict=media_id', { ...fila, estado: it.forzado ? 'forzar' : 'error', intentos: (it.intentos || 0) + 1, error: String(e.message).slice(0, 400) }, 'resolution=merge-duplicates,return=minimal').catch(() => {});
      await avance();
      if (/Gemini 429/.test(e.message)) { cortadoPorCuota = true; break; }
    }
  }
  const partes = [];
  if (res.importadas) partes.push(res.importadas + (res.importadas === 1 ? ' foto importada' : ' fotos importadas'));
  if (res.revisar) partes.push(res.revisar + ' para revisar');
  if (res.omitidas) partes.push(res.omitidas + ' omitidas (no eran trabajos)');
  if (res.errores) partes.push(res.errores + ' con error (se reintenta)');
  if (seg) {
    await mUpd({ manual_estado: cortadoPorCuota ? 'error' : 'listo', manual_fin: new Date().toISOString(), manual_hechas: res.importadas + res.revisar + res.omitidas + res.errores, manual_importadas: res.importadas, manual_revisar: res.revisar, manual_omitidas: res.omitidas, manual_errores: res.errores,
      manual_mensaje: cortadoPorCuota ? 'Se alcanzó el límite de uso de la IA. Volvé a tocar «' + (ahora ? 'Analizar Instagram ahora' : 'Importar ahora') + '» más tarde: sigue con las fotos que faltan y no repite ninguna.' : res.errores ? res.errores + (res.errores === 1 ? ' foto tuvo un error' : ' fotos tuvieron un error') + '; se reintentan al volver a importar.' : null });
  }
  if (!manual) await estadoUpd({ ultima_ejecucion: inicio, ultimo_resultado: partes.join(', ') || 'Sin cambios.', ultimo_error: res.errores ? 'Hubo fotos con error; se reintentan solas.' : null });
  log('Resultado: ' + (partes.join(', ') || 'sin cambios'));
  return res;
}

/** Punto de entrada: si una importacion manual se cae por un error inesperado, queda marcada para que el panel no se quede "importando". */
export async function ejecutar(op = {}) {
  const ctx = { manual: false };
  try { return await ejecutarInterno({ ...op, ctx }); }
  catch (e) {
    if (ctx.manual) await marcarFalloManual({ env: op.env || process.env, fetch: op.fetch || globalThis.fetch, mensaje: 'La importación se interrumpió por un error. Volvé a intentarlo.' }).catch(() => {});
    throw e;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  ejecutar().catch((e) => { console.log('::warning::' + e.message); process.exitCode = 0; });
}
