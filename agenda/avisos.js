'use strict';
/* 1.10.0 · Avisos de sincronización:
   · Conflicto: la web/panel editó el mismo turno/alumna después → gana la web, pero se guarda TU versión para recuperarla.
   · Choque: un turno cargado sin internet se superpone con otro al sincronizar (la web lo guardó sin bloquear agenda).
   · Error: la web rechazó un cambio (se muestra el motivo).
   · Autor: si cada una entra con su propia cuenta, se ve quién hizo el último cambio. */
(function(){
const AK='taniaAgenda.avisos';
let AV=[];try{AV=JSON.parse(localStorage.getItem(AK)||'[]')}catch(e){AV=[]}
const guardar=()=>{AV=AV.slice(-30);localStorage.setItem(AK,JSON.stringify(AV));pintar()};
const NOMETA={web:1,_sig:1,_ds:1,_rev:1,_base:1,_mod:1,comp:1};
const copia=x=>{const o={};for(const k in x)if(!NOMETA[k])o[k]=JSON.parse(JSON.stringify(x[k]===undefined?null:x[k]));return o};
const lista=t=>t==='r'?DB.turnos:DB.alumnas;
const buscar=(t,fila,appId)=>lista(t).find(x=>x.webId===(fila&&fila.id))||(appId?lista(t).find(x=>x.id===appId):null);
const hora=()=>new Date().toLocaleString('es-PY',{timeZone:'America/Asuncion',day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const quien=x=>x?(x.nombre||'sin nombre'):'registro';
const yo=()=>{try{return(WEB.st().email||'').toLowerCase()}catch(e){return''}};
window.antesConflicto=it=>{const x=buscar(it.tipo,it.fila,it.app_id);return x?{it,x,antes:copia(x)}:null};
window.despuesConflicto=cf=>{const ahora=copia(cf.x);const dif=Object.keys(Object.assign({},cf.antes,ahora)).filter(k=>JSON.stringify(cf.antes[k])!==JSON.stringify(ahora[k]));
 if(!dif.length)return;
 AV.push({k:'conf',tipo:cf.it.tipo,id:cf.x.id,nombre:quien(cf.x),cuando:hora(),campos:dif,mia:cf.antes});guardar()};
window.trasEco=it=>{if(it.tipo!=='r'||!it.fila)return;const r=it.fila;
 if(r.inicio&&r.bloquea===false&&['pendiente','aprobada','pagada'].includes(r.estado)){const t=buscar('r',r,it.app_id);if(!t)return;
  let cf=[];try{cf=conflictos(t)}catch(e){}
  if(cf.length&&!AV.some(a=>a.k==='choque'&&a.id===t.id)){AV.push({k:'choque',tipo:'r',id:t.id,nombre:quien(t),cuando:hora(),
   txt:`El turno de ${quien(t)} (${t.fecha} ${t.hora}) que cargaste sin internet se superpone con ${cf.map(o=>quien(o)+' '+o.hora).join(', ')}. Quedó guardado pero NO bloquea la agenda: cambiá la hora o cancelá uno.`});guardar();
   try{N.notify&&N.notify('⚠️ Turno superpuesto',quien(t)+' '+t.fecha+' '+t.hora)}catch(e){}}}};
window.avisoErrorSync=it=>{const x=lista(it.de||'r').find(y=>y.id===it.app_id);
 AV.push({k:'err',tipo:it.de,id:it.app_id,nombre:quien(x),cuando:hora(),txt:'La web no aceptó el cambio de '+quien(x)+': '+(it.error||'error')});guardar()};
/* Autor del último cambio (app_docs.por, si el servidor lo envía) */
const AUT='taniaAgenda.autores';let AU={};try{AU=JSON.parse(localStorage.getItem(AUT)||'{}')}catch(e){}
if(typeof aplicarDoc==='function'){const _ap=aplicarDoc;aplicarDoc=function(f){const r=_ap(f);
 try{if(f&&f.por){AU[f.tipo+':'+f.uuid]={por:f.por,cuando:f.actualizado};localStorage.setItem(AUT,JSON.stringify(AU));
  if(r&&f.por.toLowerCase()!==yo()){const x=lista(f.tipo).find(y=>y.id===f.uuid);AV.push({k:'autor',tipo:f.tipo,id:f.uuid,nombre:x?quien(x):(f.data&&f.data.nombre)||'registro',cuando:hora(),txt:(f.borrado?'Borrado':'Cambiado')+' por '+f.por});guardar()}}}catch(e){}
 return r}}
window.autorDe=(tipo,id)=>AU[tipo+':'+id]||null;
function recuperar(i){const a=AV[i];if(!a||!a.mia)return;const x=lista(a.tipo).find(y=>y.id===a.id);
 if(!x){toast('Ese registro ya no existe');return}
 if(!confirm('¿Volver a tu versión de '+a.nombre+'? Se vuelve a enviar a la web y al otro celular.'))return;
 Object.assign(x,a.mia);AV.splice(i,1);guardar();save();try{N.webSync()}catch(e){}render();toast('✓ Tu versión se recuperó')}
function pintar(){let b=document.getElementById('syncAvisos');
 if(!b){b=document.createElement('div');b.id='syncAvisos';b.className='syncavisos';const s=document.getElementById('syncBar')||document.getElementById('offline');if(!s)return;s.after(b)}
 const vis=AV.map((a,i)=>({a,i})).filter(o=>o.a.k!=='autor').slice(-5);
 const aut=AV.filter(a=>a.k==='autor').slice(-5);
 if(!vis.length&&!aut.length){b.classList.add('hidden');b.innerHTML='';return}
 b.classList.remove('hidden');
 b.innerHTML=vis.map(({a,i})=>a.k==='conf'
  ?`<div class="av warn">⚠️ <b>${esc(a.nombre)}</b>: el panel web lo cambió al mismo tiempo (${esc(a.cuando)}) y quedó la versión de la web (${esc(a.campos.join(', '))}). <button data-rec="${i}">Recuperar mi versión</button> <button data-ok="${i}">Dejar la de la web</button></div>`
  :`<div class="av ${a.k==='err'||a.k==='choque'?'bad':''}">${esc(a.txt)} <small>${esc(a.cuando)}</small> <button data-ok="${i}">Entendido</button></div>`).join('')
  +(aut.length?`<details class="av"><summary>👤 Cambios hechos por otra cuenta (${aut.length})</summary>${aut.map(a=>`<div>${esc(a.nombre)}: ${esc(a.txt)} · ${esc(a.cuando)}</div>`).join('')}<button data-limpiar>Limpiar</button></details>`:'');
 b.querySelectorAll('[data-rec]').forEach(x=>x.onclick=()=>recuperar(+x.dataset.rec));
 b.querySelectorAll('[data-ok]').forEach(x=>x.onclick=()=>{AV.splice(+x.dataset.ok,1);guardar()});
 const l=b.querySelector('[data-limpiar]');if(l)l.onclick=()=>{AV=AV.filter(a=>a.k!=='autor');guardar()}}
window.pintarAvisos=pintar;setTimeout(pintar,300);
})();
