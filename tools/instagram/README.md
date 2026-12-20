# Instagram (galeria)

Dos cosas independientes. Panel: Fotos -> "Instagram automatico".

## 1. Importacion AUTOMATICA (solo lo nuevo), una vez por dia
Una vez por dia (todos los dias a las 20:00 hora Paraguay) el workflow `.github/workflows/instagram-galeria.yml` corre `importar.mjs`:

1. Lee las ultimas publicaciones de la cuenta profesional de Instagram (Instagram API with Instagram Login, o Graph API con token de sistema de Meta, EAA).
   Solo fotos (IMAGE y las fotos de un carrusel). Videos/reels se saltean. Solo publicaciones posteriores a `ig_estado.desde` (nunca antes del 13/12/2026 13:54, hora de Paraguay).
2. No repite: cada foto queda registrada en `ig_importados` (media_id unico).
3. Gemini (vision) mira la foto + el logo de referencia + la leyenda y responde: si es un trabajo, el servicio/album, la confianza y si ya tiene el logo.
4. Si no tiene el logo, se aplica `img/logo-marca.png` abajo a la derecha (22% del ancho, 90% opacidad: lo mismo que el editor del panel).
5. Se sube a Storage `fotos` (480/960/1440 WebP) y se crean las filas en `fotos`: album de la galeria + copia en el album del servicio.
   Confianza >= 0.75: galeria + servicio. Entre 0.45 y 0.75: solo galeria, "Para revisar". Menos: album "Otros", "Para revisar".
   Flyers / placas de texto: no se importan ("No importada"), pero se pueden importar igual desde el panel.
6. De a 12 fotos por corrida; si Gemini llega a su limite, la corrida siguiente continua.
7. El token IGAA se renueva solo (cada 7 dias) y se guarda en `ig_privado`. El token EAA (usuario del sistema de Meta, graph.facebook.com/v21.0/{IG_USER_ID}/media) no vence y no se renueva.

## 2. Importacion MANUAL de fotos anteriores (rango Desde / Hasta + "Importar ahora")
Panel: tarjeta "Importar fotos anteriores" con los campos **Desde** y **Hasta** y el boton **Importar ahora**.
Desde = 00:00 del primer dia, Hasta = hasta las 23:59 del ultimo (hora de Paraguay, UTC-3). No pueden ser futuras ni Hasta < Desde.

1. El boton llama a la Edge Function `ig-importar` (`supabase/functions/ig-importar`), que verifica que sea la admin (es_admin), valida las fechas,
   toma el turno en `ig_estado` (si ya hay una importacion en marcha responde 409; una sin senales por 10 min se considera interrumpida)
   y lanza el workflow con `workflow_dispatch` (modo=manual) usando el secreto `IG_GITHUB_TOKEN` (token fino, solo Actions del repositorio; vive solo en Supabase).
2. El workflow lee el rango de `ig_estado.manual_desde / manual_hasta`, sigue las paginas de Instagram (paging.next; tope 1000 publicaciones / 80 paginas)
   e importa TODAS las del rango en la misma corrida (sin el limite de 12), con las mismas reglas: videos y flyers se saltean, mismo logo, mismos umbrales y albumes, sin repetir lo ya importado.
3. Si Gemini pide esperar, espera 65 s y reintenta (hasta 6 veces); si se acaba la cuota queda en error con aviso claro y al volver a tocar el boton sigue con lo que falto.
4. El avance se guarda en `ig_estado.manual_*` (estado, total, hechas, importadas, revisar, omitidas, errores) y el panel lo muestra en vivo ("Importando del X al Y... N de M fotos" -> "Listo: N fotos importadas").
5. Respaldo: si el lanzamiento inmediato falla (por ejemplo, token vencido), el pedido queda "pendiente" y la corrida automatica siguiente lo hace.
6. Si el workflow falla o se cancela, el paso final lo marca como interrumpido (`marcar-fallo.mjs`).
7. No toca `ultima_ejecucion` ni el interruptor del automatico (la manual funciona aunque el automatico este apagado).

## 3. Boton "Analizar Instagram ahora"
Panel: boton dorado **Analizar Instagram ahora**, debajo del interruptor del automatico. Llama a la Edge Function `ig-importar` con `{ modo: "ahora" }`, que toma el turno en `ig_estado` y lanza el workflow con `workflow_dispatch` modo=ahora. Esa corrida hace la misma revision que el automatico (solo publicaciones nuevas + las marcadas "Importar igual"), todas en la misma corrida, y deja el avance en `ig_estado.manual_*`. Funciona aunque el automatico este apagado. Requiere volver a desplegar la Edge Function `ig-importar`.

Instalacion (una vez): `supabase/migracion-instagram-importar-manual-2026-12-13.sql` + secreto IG_GITHUB_TOKEN + desplegar la funcion. Todo junto: `bash tools/instalar-importar-ig.sh` (ver el encabezado).
Prueba directa desde GitHub, sin panel: Actions -> "Instagram a la galeria" -> Run workflow con modo=manual, desde/hasta ISO y solo_contar=1 (cuenta las fotos sin importar nada).

Requiere `supabase/migracion-instagram-galeria-2026-12-13.sql` y los secretos IG_ACCESS_TOKEN, GEMINI_API_KEY, SUPABASE_SERVICE_ROLE_KEY. Sin ellos el workflow termina sin hacer nada.

Pruebas locales sin credenciales (todo simulado): `npm install && node probar.mjs /ruta/salida` y, para la funcion, `deno run --allow-env --allow-read tools/instagram/probar-funcion.ts`.
