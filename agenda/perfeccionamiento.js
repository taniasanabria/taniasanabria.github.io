/* perfeccionamiento.js · Cursos de UN día (Perfeccionamiento y Actualización) en el calendario de la agenda.
 * Lee los cursos activos de `servicios` (extra.tipo = 'perfeccionamiento') con la clave pública anon, igual que servicios-vivo.js.
 * Se actualiza al instante (Supabase Realtime sobre `servicios`), cada 60 s y al volver a la app. Sin internet usa la última lista guardada.
 * Expone window.CURSOS_1DIA = [{id,nombre,fecha:'AAAA-MM-DD',ini:'HH:MM',fin:'HH:MM',cupo,precio}] y window.datosCurso1Dia(id) → {fecha,hora}. */
(function(){
  const CACHE='taniaAgenda.web.cursos1dia', URL_SB='https://wfngdgqihtiqkokhxjqv.supabase.co';
  const DIAS=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'], MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  window.CURSOS_1DIA=[]; try{window.CURSOS_1DIA=JSON.parse(localStorage.getItem(CACHE)||'[]')||[]}catch(e){}
  const clave=()=>(window.CatalogoVivo&&CatalogoVivo.clave)||window.SUPABASE_ANON_KEY||'';
  window.datosCurso1Dia=id=>{const c=(window.CURSOS_1DIA||[]).find(x=>x.id===id);if(!c)return null;
    const d=new Date(c.fecha+'T12:00:00Z');return {fecha:`${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`,hora:`${c.ini} a ${c.fin}`}};
  let ultimo=null;
  function aplicar(filas){
    const L=(filas||[]).map(r=>{const e=r.extra||{};return {id:r.id,nombre:r.nombre,fecha:e.fecha,ini:e.hora_inicio,fin:e.hora_fin,cupo:e.cupo_max||10,precio:r.precio_texto||''}})
      .filter(c=>/^\d{4}-\d{2}-\d{2}$/.test(c.fecha||'')&&/^\d{2}:\d{2}$/.test(c.ini||'')&&/^\d{2}:\d{2}$/.test(c.fin||''));
    const h=JSON.stringify(L);if(h===ultimo)return;ultimo=h;window.CURSOS_1DIA=L;
    try{localStorage.setItem(CACHE,h)}catch(e){}
    try{if(typeof render==='function')render()}catch(e){}
  }
  let cargando=false;
  function leer(){const k=clave();if(!k||cargando)return;cargando=true;
    fetch(URL_SB+'/rest/v1/servicios?select=id,nombre,precio_texto,extra&categoria=eq.academia&activo=eq.true&extra-%3E%3Etipo=eq.perfeccionamiento',{headers:{apikey:k,Authorization:'Bearer '+k}})
      .then(r=>r.ok?r.json():Promise.reject(r.status)).then(aplicar).catch(()=>{}).then(()=>{cargando=false})}
  window.cursos1DiaRecargar=leer;
  let ws=null,hb=null,ref=0,reint=0;
  function conectar(){const k=clave();if(!k||!window.WebSocket)return;
    try{ws=new WebSocket(URL_SB.replace(/^http/,'ws')+'/realtime/v1/websocket?apikey='+encodeURIComponent(k)+'&vsn=1.0.0')}catch(e){return}
    const send=(topic,event,payload)=>{try{ws.send(JSON.stringify({topic,event,payload,ref:String(++ref)}))}catch(e){}};
    ws.onopen=()=>{reint=0;send('realtime:agenda-cursos1dia','phx_join',{config:{broadcast:{self:false},presence:{key:''},postgres_changes:[{event:'*',schema:'public',table:'servicios'}]},access_token:k});
      clearInterval(hb);hb=setInterval(()=>send('phoenix','heartbeat',{}),25000)};
    ws.onmessage=e=>{try{if(JSON.parse(e.data).event==='postgres_changes')setTimeout(leer,400)}catch(x){}};
    ws.onclose=()=>{clearInterval(hb);ws=null;setTimeout(conectar,Math.min(60000,2000*Math.pow(2,reint++)))};
  }
  setTimeout(()=>{leer();conectar()},800);
  setInterval(()=>{if(!document.hidden)leer()},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)leer()});
})();
