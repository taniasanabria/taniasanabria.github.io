# Instagram automatico (galeria)

Cada 30 minutos el workflow `.github/workflows/instagram-galeria.yml` corre `importar.mjs`:

1. Lee las ultimas 25 publicaciones de la cuenta profesional de Instagram (Instagram API with Instagram Login, o Graph API con token de sistema de Meta).
   Solo fotos (IMAGE y las fotos de un carrusel). Videos/reels se saltean. Solo publicaciones posteriores a `ig_estado.desde`.
   Si la fecha es mas vieja, sigue las paginas siguientes (`paging.next`) hasta pasar esa fecha (tope 500 publicaciones / 40 paginas).
   La fecha se cambia en el panel: Fotos -> Instagram automatico -> "Importar desde" (se guarda como las 00:00 de ese dia, hora de Paraguay).
   Cada corrida procesa hasta IG_MAX_POR_CORRIDA fotos (12); si hay muchas o Gemini llega a su limite, la corrida siguiente continua.
2. No repite: cada foto queda registrada en `ig_importados` (media_id unico).
3. Gemini (vision) mira la foto + el logo de referencia + la leyenda y responde: si es un trabajo, el servicio/album, la confianza y si ya tiene el logo.
4. Si no tiene el logo, se aplica `img/logo-marca.png` abajo a la derecha (22% del ancho, 90% opacidad: lo mismo que el editor del panel).
5. Se sube a Storage `fotos` (480/960/1440 WebP) y se crean las filas en `fotos`: album de la galeria + copia en el album del servicio.
   Confianza >= 0.75: galeria + servicio. Entre 0.45 y 0.75: solo galeria, "Para revisar". Menos: album "Otros", "Para revisar".
   Flyers / placas de texto: no se importan ("No importada"), pero se pueden importar igual desde el panel.
6. El token de Instagram se renueva solo (cada 7 dias) y se guarda en `ig_privado` (sin acceso desde el navegador).
   Si IG_ACCESS_TOKEN es un token de usuario del sistema de Meta (empieza con EAA, "API setup with Unified login"),
   se usa graph.facebook.com/v21.0/{IG_USER_ID}/media (IG_USER_ID opcional, por defecto 17841402634977109) y no se renueva (no vence).

Panel: Fotos -> "Instagram automatico" (encender/apagar, ultima revision, mover, aprobar, quitar, importar igual).

Requiere `supabase/migracion-instagram-galeria-2026-12-13.sql` y los secretos IG_ACCESS_TOKEN, GEMINI_API_KEY, SUPABASE_SERVICE_ROLE_KEY.
Sin ellos el workflow termina sin hacer nada.

Prueba local sin credenciales (todo simulado): `npm install && node probar.mjs /ruta/salida`.
