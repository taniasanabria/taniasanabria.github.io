// Marca como "con error" una importacion manual que quedo en curso (se usa si el workflow falla o se cancela).
// Sin dependencias: solo fetch. No toca nada si no hay una importacion en curso.
import { fileURLToPath } from 'node:url';

const URL_POR_DEFECTO = 'https://wfngdgqihtiqkokhxjqv.supabase.co';

export async function marcarFalloManual({ env = process.env, fetch = globalThis.fetch, mensaje = 'La importación se interrumpió. Volvé a intentarlo.' } = {}) {
  const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!KEY) return false;
  const SB = (env.SUPABASE_URL || URL_POR_DEFECTO).replace(/\/$/, '');
  const ahora = new Date().toISOString();
  const r = await fetch(SB + '/rest/v1/ig_estado?id=eq.1&manual_estado=in.(pendiente,en_curso)', {
    method: 'PATCH',
    headers: { apikey: KEY, ...(KEY.startsWith('eyJ') ? { Authorization: 'Bearer ' + KEY } : {}), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ manual_estado: 'error', manual_fin: ahora, manual_actualizado: ahora, manual_mensaje: mensaje }),
  });
  return r.ok;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  marcarFalloManual().then((ok) => console.log(ok ? 'Importacion manual marcada como interrumpida (si estaba en curso).' : 'No se pudo marcar.')).catch((e) => console.log('aviso: ' + e.message));
}
