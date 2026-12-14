'use strict';
/* solicitudes.js · Pedidos de las alumnas para cambiar UNA clase de día (desde su aula) · 2026-12-14
 * Tania ve los pedidos pendientes en la agenda (y la app), y puede Aprobar, Pasar a otro día o Rechazar.
 * Aprobar / pasar a otro día crea la clase de recuperación (reagendada), que ya va al calendario del celular.
 * Nada se envía solo: el WhatsApp queda preparado para que Tania lo mande. Sin la migración no aparece nada. */
(function(){
const BASE0='https://wfngdgqihtiqkokhxjqv.supabase.co';
let lista=[], falta=false, cargando=false, vistos=null, abierto=null;
const st=()=>{try{return JSON.parse(N.webStatus())}catch(e){return{}}};
const conectado=()=>!!st().conectado;
async function token(){if(window.agendaSesion){try{const t=await agendaSesion.token();if(t)return t}catch(e){}}let t='';try{t=N.webToken()}catch(e){}return t||''}
async function rpc(fn,args){
  if(!conectado())throw{cod:'sin-web'};
  const t=await token();if(!t)throw{cod:'sin-sesion'};const s=st();let r;
  try{r=await fetch((s.url||BASE0)+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:s.anon||window.SUPABASE_ANON_KEY||'',Authorization:'Bearer '+t,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(args||{})})}catch(e){throw{cod:'offline'}}
  const txt=await r.text();let j=null;try{j=txt?JSON.parse(txt):null}catch(e){}
  if(!r.ok){const m=String((j&&(j.message||j.msg))||txt||'');if(r.status===404||/PGRST202|42883|schema cache/.test(m))throw{cod:'falta',msg:m};throw{cod:'http',msg:m}}
  return j}
const ERRM=m=>/HORARIO_NO_DISPONIBLE/.test(m)?'Ese horario ya no está libre. Elegí otro día u hora.':/PEDIDO_YA_RESUELTO/.test(m)?'Ese pedido ya fue respondido.':/CLASE_YA_RECUPERADA/.test(m)?'Esa clase ya figura como recuperada.':/PEDIDO_NO_EXISTE/.test(m)?'Ese pedido ya no existe.':'No se pudo guardar. Probá de nuevo.';
function aviso(e){if(e&&e.cod==='sin-web')return toast('Primero conectá la agenda con la web.');if(e&&e.cod==='offline')return toast('Sin conexión: probá cuando vuelva internet.');toast(ERRM((e&&e.msg)||''))}
const alumnaDe=s=>DB.alumnas.find(a=>a.webId===s.inscripcion_id);
const nombre=s=>{const a=alumnaDe(s);return (a&&a.nombre)||s.alumna||'Alumna'};
const pend=()=>lista.filter(s=>s.estado==='pendiente');

async function leer(){
  if(cargando||falta||!conectado())return;cargando=true;
  try{const j=await rpc('admin_solicitudes_reagendar');const antes=pend().map(s=>s.id).join(',');lista=Array.isArray(j)?j:[];
    const ahora=pend();
    if(vistos){const nuevos=ahora.filter(s=>!vistos.has(s.id));if(nuevos.length){try{N.notify&&N.notify('🔁 Pedido de cambio de clase',nuevos.map(s=>nombre(s)+' pide el '+fCorta(s.fecha_pedida)+' '+s.hora_pedida).join(' · '))}catch(e){}}}
    vistos=new Set(ahora.map(s=>s.id));
    if(antes!==ahora.map(s=>s.id).join(',')||ahora.length)pintar();
    if(window.RC&&antes!==ahora.map(s=>s.id).join(','))RC.leer();
  }catch(e){if(e&&e.cod==='falta'){falta=true;lista=[]}}finally{cargando=false}}

function banner(){const P=pend();if(!P.length)return '';
  return '<div class="sol-banner" data-sol-ver="1" role="button" tabindex="0"><b>🔁 '+P.length+' pedido'+(P.length>1?'s':'')+' de cambio de clase</b><small>'+P.slice(0,3).map(s=>esc(nombre(s))+' · '+esc(fCorta(s.fecha_pedida))+' '+esc(s.hora_pedida)).join(' · ')+'</small><span>Ver ›</span></div>'}
function pintar(){const v=$('#view');if(!v||(V!=='hoy'&&V!=='agenda'))return;const viejo=v.querySelector('.sol-banner');const h=banner();
  if(viejo){if(h)viejo.outerHTML=h;else viejo.remove();return}
  if(h)v.insertAdjacentHTML('afterbegin',h)}
const obs=new MutationObserver(()=>{const v=$('#view');if(v&&!v.querySelector('.sol-banner')&&pend().length&&(V==='hoy'||V==='agenda'))pintar()});
obs.observe(document.getElementById('view'),{childList:true});

function filaHTML(s){const libre=s.libre!==false;
  return '<div class="sol-fila"><div class="rc-head"><b>'+esc(nombre(s))+'</b><span>'+esc(s.curso_nombre)+(s.clase_nro?' – clase '+s.clase_nro:'')+'</span><span class="rc-h">Clase original: '+esc(fLarga(s.fecha_original))+(s.hora_original?' · '+esc(s.hora_original):'')+'</span></div>'
   +'<p class="sol-pide">Pide: <b>'+esc(fLarga(s.fecha_pedida))+' · '+esc(s.hora_pedida)+' a '+esc(s.hora_fin_pedida)+' hs</b></p>'
   +(s.nota?'<p class="rc-nota">Nota de la alumna: '+esc(s.nota)+'</p>':'')
   +(libre?'<div class="alert ok">✓ Ese horario sigue libre</div>':'<div class="alert bad">⚠️ Ese horario ya está ocupado. Usá "Pasar a otro día".</div>')
   +'<div class="row sol-acc"><button type="button" class="btn gold" data-sol-ok="'+s.id+'"'+(libre?'':' disabled')+'>✓ Aprobar</button><button type="button" class="btn ghost" data-sol-otro="'+s.id+'">📅 Pasar a otro día</button><button type="button" class="btn ghost" data-sol-no="'+s.id+'">✗ Rechazar</button></div></div>'}
function verPedidos(){const P=pend();
  sheet('Pedidos de cambio de clase',P.length?P.map(filaHTML).join(''):'<p>No hay pedidos pendientes.</p>',b=>{b.onclick=e=>{const x=e.target.closest('button');if(!x)return;
    if(x.dataset.solOk)resolver(x.dataset.solOk,'aprobar');else if(x.dataset.solOtro)otroDia(x.dataset.solOtro);else if(x.dataset.solNo)rechazar(x.dataset.solNo)}})}

function msgWA(s,fecha,hora,fin){const a=alumnaDe(s);const c=s.curso_nombre||'';
  return '¡Hola '+String(nombre(s)).split(/\s+/)[0]+'! 💄 Soy Tania Sanabria. Tu clase de *'+c+'*'+(s.clase_nro?' (clase '+s.clase_nro+')':'')+' del '+fLarga(s.fecha_original)+' queda para el *'+fLarga(fecha)+'* de *'+hora+' a '+fin+' hs*.\n📍 '+NEGOCIO.direccion+'.'+(NEGOCIO.mapa?'\n🗺️ Ubicación: '+NEGOCIO.mapa:'')+'\n¡Te espero! ✨'}
function hecho(s,r,accion){
  const tel=(alumnaDe(s)||{}).tel||s.telefono||'';
  sheet(accion==='aprobar'?'Pedido aprobado':'Nuevo día guardado','<div class="alert ok">✓ '+esc(nombre(s))+' tiene su clase el <b>'+esc(fLarga(r.fecha))+'</b> de '+esc(r.hora)+' a '+esc(r.hora_fin)+' hs. Ya aparece en el calendario y la alumna lo ve en su aula.</div>'
   +(tel?'<button type="button" class="btn gold" id="sol-wa">✆ Preparar WhatsApp para '+esc(nombre(s))+'</button><p class="chico" style="color:var(--suave)">Se abre WhatsApp con el mensaje escrito; lo enviás vos.</p>':'')+'<button type="button" class="btn ghost" data-close2>Listo</button>',b=>{b.onclick=e=>{
    if(e.target.closest('#sol-wa'))wa(tel,msgWA(s,r.fecha,r.hora,r.hora_fin));else if(e.target.closest('[data-close2]'))close()}})}
async function resolver(id,accion,dia,hora){
  const s=lista.find(x=>x.id===id);if(!s)return;
  try{const r=await rpc('admin_resolver_solicitud',{p_id:id,p_accion:accion,p_dia:dia||null,p_hora:hora||null,p_respuesta:null});
    await leer();if(window.RC)await RC.leer();try{schedule()}catch(e){}try{calSync(false)}catch(e){}
    hecho(s,r,accion);
  }catch(e){aviso(e);await leer();if($('#sheet').classList.contains('hidden')===false&&accion!=='x')verPedidos()}}
function rechazar(id){const s=lista.find(x=>x.id===id);if(!s)return;
  const m=prompt('¿Rechazar el pedido de '+nombre(s)+'? Podés escribirle un motivo (opcional):','');if(m===null)return;
  rpc('admin_resolver_solicitud',{p_id:id,p_accion:'rechazar',p_dia:null,p_hora:null,p_respuesta:m}).then(async()=>{await leer();toast('Pedido rechazado. La alumna lo ve en su aula.');verPedidos()}).catch(aviso)}

async function otroDia(id){
  const s=lista.find(x=>x.id===id);if(!s)return;abierto={id:id,dia:'',hora:''};
  let dias='';for(let i=0;i<28;i++){const f=addD(today(),i);dias+='<option value="'+f+'">'+esc(fLarga(f))+'</option>'}
  sheet('Pasar a otro día','<div class="rc-head"><b>'+esc(nombre(s))+'</b><span>Pidió el '+esc(fLarga(s.fecha_pedida))+' · '+esc(s.hora_pedida)+'</span></div><p class="rc-ayuda">Elegí el día y la hora. Solo se muestran horarios libres. La clase queda reagendada en ese día y la alumna lo ve en su aula como "Tania propuso…".</p><label class="f">Día<select id="sol-dia"><option value="">Elegí un día</option>'+dias+'</select></label><div id="sol-horas"></div><div class="row"><button type="button" class="btn ghost" id="sol-volver">‹ Volver</button><button type="button" class="btn gold" id="sol-guardar" disabled>Guardar este día</button></div>',function(b){
    b.onchange=async function(e){
      if(e.target.id!=='sol-dia')return;
      abierto.dia=e.target.value;abierto.hora='';b.querySelector('#sol-guardar').disabled=true;
      const box=b.querySelector('#sol-horas');if(!abierto.dia){box.innerHTML='';return}
      box.innerHTML='<p>Buscando horarios libres…</p>';
      try{const H=await rpc('admin_horarios_libres_solicitud',{p_id:id,p_dia:abierto.dia});
        box.innerHTML=(H&&H.length)?'<div class="sol-horas">'+H.map(h=>'<button type="button" class="sol-hora" data-h="'+esc(h.hora)+'">'+esc(h.hora)+'–'+esc(h.hora_fin)+'</button>').join('')+'</div>':'<p>Ese día no tiene horarios libres.</p>';
      }catch(er){box.innerHTML='';aviso(er)}
    };
    b.onclick=function(e){
      const h=e.target.closest('.sol-hora');
      if(h){b.querySelectorAll('.sol-hora').forEach(x=>x.classList.toggle('on',x===h));abierto.hora=h.dataset.h;b.querySelector('#sol-guardar').disabled=false;return}
      if(e.target.closest('#sol-volver'))return verPedidos();
      if(e.target.closest('#sol-guardar')){if(!abierto.dia||!abierto.hora)return toast('Elegí día y hora');resolver(id,'proponer',abierto.dia,abierto.hora)}
    };
  });
}

document.addEventListener('click',e=>{const x=e.target.closest&&e.target.closest('[data-sol-ver]');if(!x)return;e.preventDefault();
  leer().then(verPedidos,verPedidos)});
setInterval(()=>{if(!document.hidden)leer()},60000);
{const s0=window.onWebSync;window.onWebSync=function(){const x=s0&&s0.apply(this,arguments);leer();return x}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)leer()});
setTimeout(leer,1500);
window.SOL={leer,get lista(){return lista}};
})();
