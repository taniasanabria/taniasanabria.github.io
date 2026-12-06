/*
 * qr.js: QR de pago (imagen que Tania sube en /admin/ → Ajustes → QR de pago).
 * Se muestra SOLO en el paso de pago de la propia persona (después de reservar o inscribirse, o dentro del aula),
 * nunca en una tabla pública: la ruta llega por funciones de Supabase (qr_pago_reserva / qr_pago_inscripcion).
 * Si no hay QR cargado, o la función todavía no existe, no se muestra nada (cero imágenes rotas).
 * "Descargar QR" usa el parámetro ?download= de Supabase Storage: el archivo llega como descarga real
 * (Content-Disposition: attachment), y funciona igual en Android, iPhone y escritorio.
 */
import { SUPABASE } from './config.js';
import { rpc } from './datos.js';

const escH = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const RUTA_OK = /^qr-[0-9a-f-]{36}\.(webp|jpg|png)$/;

export const urlQr = (ruta) => `${SUPABASE.url}/storage/v1/object/public/fotos/${encodeURIComponent(ruta)}`;
export const urlDescargaQr = (ruta) => `${urlQr(ruta)}?download=${encodeURIComponent('QR-pago-Tania-Sanabria.' + ruta.split('.').pop())}`;

/** Ruta del QR para un turno ('r') o una inscripción ('i') recién creados; null si no hay o no está disponible. */
export async function rutaQr(tipo, id) {
  try {
    const r = await rpc(tipo === 'r' ? 'qr_pago_reserva' : 'qr_pago_inscripcion', { p_id: id });
    return typeof r === 'string' && RUTA_OK.test(r) ? r : null;
  } catch { return null; }
}

/** HTML del QR con su botón de descarga ('' si no hay QR). */
export function bloqueQr(ruta, { titulo = 'O pagá con QR' } = {}) {
  if (!ruta || !RUTA_OK.test(ruta)) return '';
  return `<div class="qr-bloque">
    ${titulo ? `<p class="ins-pago-sub">${escH(titulo)}</p>` : ''}
    <img class="ins-qr" src="${escH(urlQr(ruta))}" alt="Código QR para pagar a Tania Sanabria" width="240" height="240" loading="lazy" onerror="this.closest('.qr-bloque').hidden=true">
    <a class="btn btn-secundario btn-ancho qr-descargar" href="${escH(urlDescargaQr(ruta))}" download="QR-pago-Tania-Sanabria.${escH(ruta.split('.').pop())}" rel="noopener">⬇️ Descargar QR</a>
    <p class="qr-ayuda">Guardalo en tu celular y abrilo desde la app de tu banco o billetera para pagar.</p>
  </div>`;
}

/**
 * Selector "Alias y cuenta" / "QR" del paso de pago (2026-12-05, pedido de Harold).
 * Con las dos formas de pago disponibles muestra dos botones (aria-pressed) y un solo panel a la vez.
 * Queda elegido "Alias y cuenta" de entrada: los datos se ven sin tocar nada y un toque cambia al QR.
 * Si falta una de las dos (no hay datos o no hay QR), no hay selector: se muestra solo la que existe.
 * `datosHtml` = HTML de la transferencia (datos + botones de copiar), ya armado por quien llama.
 */
let _nSel = 0;
export function pagoConSelector(datosHtml, ruta) {
  const hayQr = !!(ruta && RUTA_OK.test(ruta));
  if (!datosHtml || !hayQr) return `${datosHtml || ''}${hayQr ? bloqueQr(ruta) : ''}`;
  const n = ++_nSel;
  return `<div class="pago-selector" role="group" aria-label="Elegí cómo querés pagar">
      <button type="button" class="pago-opcion" data-pago-op="datos" aria-pressed="true" aria-controls="pago-datos-${n}">🏦 Alias y cuenta</button>
      <button type="button" class="pago-opcion" data-pago-op="qr" aria-pressed="false" aria-controls="pago-qr-${n}">▦ QR</button>
    </div>
    <div class="pago-panel" id="pago-datos-${n}" data-pago-panel="datos">${datosHtml}</div>
    <div class="pago-panel" id="pago-qr-${n}" data-pago-panel="qr" hidden>${bloqueQr(ruta, { titulo: '' })}</div>`;
}
if (typeof document !== 'undefined' && !window.__pagoSelector) {
  window.__pagoSelector = true;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pago-op]'); if (!b) return;
    const grupo = b.closest('.pago-selector'); const caja = grupo.parentElement;
    for (const o of grupo.querySelectorAll('[data-pago-op]')) o.setAttribute('aria-pressed', String(o === b));
    for (const pn of caja.querySelectorAll(':scope > [data-pago-panel]')) pn.hidden = pn.dataset.pagoPanel !== b.dataset.pagoOp;
  });
}
