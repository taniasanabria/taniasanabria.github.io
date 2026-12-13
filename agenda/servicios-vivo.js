/* servicios-vivo.js · La agenda usa los servicios EN VIVO de la tabla `servicios` (lo que Tania agrega/edita en /admin/ → Servicios).
 * - Lee con ../js/catalogo-vivo.js (clave pública anon de js/config.js).
 * - Se actualiza al instante (Supabase Realtime sobre `servicios`), además cada 60 s y al volver a la app.
 * - Sin internet: usa la última lista guardada; si nunca se leyó, la lista fija de catalogo.js (respaldo).
 * - Servicios viejos que ya no están (p. ej. turnos con un servicio eliminado) se siguen reconociendo por nombre, pero no se ofrecen. */
(function(){
  const FIJOS=(window.SERVICIOS||[]).slice(), CACHE='taniaAgenda.web.servicios';
  const URL_SB='https://wfngdgqihtiqkokhxjqv.supabase.co';
  const ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndmbmdkZ3FpaHRpcWtva2h4anF2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIyNDkzNTgsImV4cCI6MjEwNzgyNTM1OH0.sDz0p3GDcLaxOueUqTPa_iN04RZ1bT192CZyvmp9VFQ';
  window.SERVICIOS_FIJOS=FIJOS;
  if(window.CatalogoVivo&&!CatalogoVivo.clave) CatalogoVivo.clave=window.SUPABASE_ANON_KEY||ANON;
  let ultimo=null;
  function aplicar(lista,desde){
    if(!Array.isArray(lista)||!lista.length) return false;
    const m=lista.map(s=>{const f=FIJOS.find(x=>x.id===s.id)||{};const o=Object.assign({},s);
      if(f.porHora&&o.porHora===undefined)o.porHora=true; if(typeof f.extra==='string'&&!o.extra)o.extra=f.extra; if(f.evento&&s.cat==='eventos')o.evento=true; return o});
    // Cursos de un día a coordinar: categoría propia en el selector de turnos + ids para que no se mezclen con las alumnas de cursos
    if(m.some(s=>s.cat==='perfeccionamiento')&&window.CATEGORIAS&&!CATEGORIAS.some(c=>c.id==='perfeccionamiento')) CATEGORIAS.push({id:'perfeccionamiento',titulo:'Perfeccionamiento',desc:'Cursos de un día con certificado (fecha a coordinar)',color:'#7a5b16'});
    window.PERF_COORD_IDS=m.filter(s=>s.cat==='perfeccionamiento').flatMap(s=>[s.id,s.curso1d]).filter(Boolean);
    const h=JSON.stringify(m); if(h===ultimo) return false; ultimo=h;
    window.SERVICIOS=m; window.SERVICIOS_FUENTE=desde;
    if(desde==='vivo') try{localStorage.setItem(CACHE,h)}catch(e){}
    try{ if(typeof render==='function') render() }catch(e){}
    return true;
  }
  // Para nombres de turnos viejos: si el id ya no está en vivo, se busca en la lista fija
  window.svcFijo=id=>FIJOS.find(s=>s.id===id);
  try{const c=JSON.parse(localStorage.getItem(CACHE)||'null'); if(c) aplicar(c,'guardado')}catch(e){}
  let cargando=false;
  function leer(){ if(!window.CatalogoVivo||cargando) return; cargando=true;
    CatalogoVivo.cargar().then(l=>aplicar(l,'vivo')).catch(()=>{}).then(()=>{cargando=false}); }
  window.serviciosRecargar=leer;
  // Realtime
  let ws=null,hb=null,ref=0,reint=0;
  function conectar(){
    const k=CatalogoVivo&&CatalogoVivo.clave; if(!k||!window.WebSocket) return;
    try{ws=new WebSocket(URL_SB.replace(/^http/,'ws')+'/realtime/v1/websocket?apikey='+encodeURIComponent(k)+'&vsn=1.0.0')}catch(e){return}
    const send=(topic,event,payload)=>{try{ws.send(JSON.stringify({topic,event,payload,ref:String(++ref)}))}catch(e){}};
    ws.onopen=()=>{reint=0;send('realtime:agenda-servicios','phx_join',{config:{broadcast:{self:false},presence:{key:''},postgres_changes:[{event:'*',schema:'public',table:'servicios'}]},access_token:k});
      clearInterval(hb);hb=setInterval(()=>send('phoenix','heartbeat',{}),25000)};
    ws.onmessage=e=>{try{const m=JSON.parse(e.data);if(m.event==='postgres_changes'){window.SERVICIOS_RT=(window.SERVICIOS_RT||0)+1;setTimeout(leer,400)}
      else if(m.event==='system'&&m.payload)window.SERVICIOS_RT_ESTADO=m.payload.status+': '+(m.payload.message||'')}catch(x){}};
    ws.onclose=()=>{clearInterval(hb);ws=null;setTimeout(conectar,Math.min(60000,2000*Math.pow(2,reint++)))};
  }
  leer(); conectar(); setInterval(leer,60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)leer()});
  addEventListener('online',leer);
})();
