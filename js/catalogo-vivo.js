/*
 * catalogo-vivo.js: servicios en vivo para la agenda (/agenda/ y la app tania-agenda).
 * Lee la MISMA tabla `servicios` que usan el sitio y el panel (lo que Tania agrega/edita en /admin/ → Servicios)
 * y lo devuelve con la forma de window.SERVICIOS de la agenda: {id, cat, nombre, precio, sena, dur, txt, evento?, extra?}.
 * Script clásico (sin módulos): <script src="../js/catalogo-vivo.js"></script> y después
 *   CatalogoVivo.cargar().then(lista => { window.SERVICIOS = lista; (repintar los selectores) });
 *   CatalogoVivo.vigilar(lista => {...}, 60000)   // vuelve a leer cada 60 s y avisa solo si cambió algo
 * Solo lee servicios activos (la política pública ya los filtra). Los cursos (categoria 'academia') se omiten:
 * la agenda los maneja con su propio catálogo de cursos.
 */
(function (g) {
  const U = 'https://wfngdgqihtiqkokhxjqv.supabase.co';
  const clave = () => CatalogoVivo.clave || g.SUPABASE_ANON_KEY || null;   // clave pública (anon) de js/config.js
  const enNumero = (t) => { const m = String(t || '').match(/\d{1,3}(?:\.\d{3})+|\d+/); return m ? Number(m[0].replace(/\./g, '')) : 0; };
  function aForma(r) {
    const ex = r.extra || {};
    return Object.assign({ id: r.id, cat: r.categoria, nombre: r.nombre, precio: r.precio_gs || enNumero(r.precio_texto), sena: r.sena_gs || 0,
      dur: r.duracion_min || 60, txt: r.precio_texto || '' }, ex.esEvento ? { evento: true } : {}, ex.pdf ? { pdf: ex.pdf.ruta } : {});
  }
  const CatalogoVivo = {
    clave: null,
    async cargar() {
      const k = clave(); if (!k) throw new Error('Falta CatalogoVivo.clave (anon key pública de Supabase)');
      const r = await fetch(`${U}/rest/v1/servicios?select=id,categoria,nombre,precio_texto,precio_gs,sena_gs,duracion_min,orden,extra&categoria=neq.academia&order=orden.asc,nombre.asc`,
        { headers: { apikey: k, Authorization: 'Bearer ' + k } });
      if (!r.ok) throw new Error('No se pudo leer el catálogo (' + r.status + ')');
      return (await r.json()).map(aForma);
    },
    vigilar(cb, cadaMs) {
      let ultimo = null;
      const paso = () => CatalogoVivo.cargar().then((l) => { const h = JSON.stringify(l); if (h !== ultimo) { ultimo = h; cb(l); } }).catch(() => {});
      paso(); return setInterval(paso, cadaMs || 60000);
    },
  };
  g.CatalogoVivo = CatalogoVivo;
})(typeof window !== 'undefined' ? window : globalThis);
