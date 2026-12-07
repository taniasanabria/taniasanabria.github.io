'use strict';
/* Agenda web (2026-12) · Reemplazo en el navegador del puente Android "Native".
   - Dentro de la app puente (APK 2.0.0) window.Native ya existe (Java): este archivo no hace nada y se usan las
     funciones del celular (Google Calendar, notificaciones, sincronización en segundo plano, contactos).
   - En el navegador / acceso directo implementa lo mismo con fetch: sesión de administradora guardada en este
     navegador, bandeja de reservas/inscripciones de la web (mismo algoritmo que WebSync.java), cola de cambios
     hacia la web (app_sincronizar), cancelaciones, comprobantes y verificación de pagos.
   - Lo que solo existe en Android (leer/escribir el Google Calendar del celular, alarmas con la app cerrada,
     ventana de seña a pantalla completa, elegir contacto) no se ofrece en el navegador. */
(function(){
if(window.Native) return;
const URL0='https://wfngdgqihtiqkokhxjqv.supabase.co', ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndmbmdkZ3FpaHRpcWtva2h4anF2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIyNDkzNTgsImV4cCI6MjEwNzgyNTM1OH0.sDz0p3GDcLaxOueUqTPa_iN04RZ1bT192CZyvmp9VFQ';
const P='taniaAgenda.web.';
const g=(k,d)=>{try{const v=localStorage.getItem(P+k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const s=(k,v)=>{try{if(v==null)localStorage.removeItem(P+k);else localStorage.setItem(P+k,JSON.stringify(v))}catch(e){}};
const cb=(fn,...a)=>setTimeout(()=>{try{window[fn]&&window[fn](...a)}catch(e){console.log(fn,e)}},0);
const url=()=>g('url',URL0), anon=()=>g('anon',ANON);
async function http(method,path,tok,body){
  const r=await fetch(url()+path,{method,headers:Object.assign({apikey:anon(),Authorization:'Bearer '+(tok||anon()),Accept:'application/json'},body!=null?{'Content-Type':'application/json'}:{}),body:body!=null?JSON.stringify(body):undefined});
  const t=await r.text();let j=null;try{j=t?JSON.parse(t):null}catch(e){}return{code:r.status,body:t,json:j};}
// ---------- sesión ----------
const ses=()=>g('ses',null);
function guardarSes(o){const exp=o.expires_at||Math.floor(Date.now()/1000)+(o.expires_in||3600);s('ses',{access:o.access_token,refresh:o.refresh_token,exp});}
function tokenCache(){const x=ses();return x&&x.access&&x.exp-60>Date.now()/1000?x.access:null}
let tokP=null;
function token(){const t=tokenCache();if(t&&ses().exp-120>Date.now()/1000)return Promise.resolve(t);if(tokP)return tokP;
  tokP=(async()=>{const x=ses();if(!x||!x.refresh)return null;
    try{const r=await http('POST','/auth/v1/token?grant_type=refresh_token',null,{refresh_token:x.refresh});
      if(r.code===200){guardarSes(r.json);return r.json.access_token}
      if(r.code===400||r.code===401){const y=ses();if(y&&y.refresh!==x.refresh)return y.access;s('ses',null);s('expired',true);}
    }catch(e){}return tokenCache();})().finally(()=>{tokP=null});return tokP;}
const conectado=()=>!!(ses()&&ses().refresh);
// ---------- colas (funcionan sin red) ----------
function queuePush(json){const a=JSON.parse(json),q=g('push',{});for(const o of a){const k=o.tipo+':'+o.app_id,prev=q[k];if(prev&&prev.mod>o.mod&&!o.borrado)continue;q[k]=o}s('push',q);}
function queueCancel(tabla,id){const a=g('outbox',[]);if(a.some(o=>o.tabla===tabla&&o.id===id))return;a.push({tabla,id,t:Date.now()});s('outbox',a);}
const outboxSize=()=>g('outbox',[]).length+Object.keys(g('push',{})).length;
async function flush(tok){let n=0;const a=g('outbox',[]),hechos=new Set();
  for(const o of a){try{const r=await http('POST','/rest/v1/rpc/admin_cancelar_desde_app',tok,{p_tabla:o.tabla,p_id:o.id});
      if(r.code===200){hechos.add(o.tabla+':'+o.id);n++}else if((r.code===400||r.code===422)&&!r.body.includes('PGRST202'))hechos.add(o.tabla+':'+o.id);}catch(e){break}}
  if(hechos.size)s('outbox',g('outbox',[]).filter(o=>!hechos.has(o.tabla+':'+o.id)));return n;}
async function flushPush(tok){const out=[],q=g('push',{}),keys=Object.keys(q);if(!keys.length)return out;const hechos={};
  for(let i=0;i<keys.length;i+=100){const lk=keys.slice(i,i+100);
    try{const r=await http('POST','/rest/v1/rpc/app_sincronizar',tok,{p_items:lk.map(k=>q[k])});
      if(r.code!==200){if((r.code===400||r.code===422)&&!r.body.includes('PGRST20')){lk.forEach(k=>hechos[k]=q[k].mod);s('pushErr',g('pushErr',0)+lk.length)}break}
      for(const x of r.json||[]){const k=x.tipo+':'+x.app_id;if(!q[k])continue;hechos[k]=q[k].mod;
        if(!x.ok){s('pushErr',g('pushErr',0)+1);out.push({tipo:'e',de:x.tipo,app_id:x.app_id,error:x.error});continue}
        if(!x.fila)continue;out.push({tipo:x.tipo,fila:x.fila,eco:x.resultado!=='conflicto',conflicto:x.resultado==='conflicto',app_id:x.app_id});}
    }catch(e){break}}
  const cur=g('push',{});for(const k in hechos)if(cur[k]&&cur[k].mod<=hechos[k])delete cur[k];s('push',cur);return out;}
// ---------- sincronización con las tablas del sitio (mismo algoritmo que WebSync.java) ----------
let corriendo=null;
async function sync(){
  if(!navigator.onLine)return conectado()?{error:'sin conexión',offline:true}:{error:'no conectado'};
  const tok=await token();if(!tok)return conectado()?{error:'sin conexión'}:{error:'no conectado'};
  const first=g('first',true);let nuevas=0,cambios=0,enviados=await flush(tok);const seen=g('seen',{}),inbox=[];
  try{
    for(const it of await flushPush(tok)){inbox.push(it);enviados++}
    {const cur=g('curX','1970-01-01T00:00:00Z');const r=await http('GET','/rest/v1/eliminados?select=*&eliminado=gte.'+encodeURIComponent(cur)+'&order=eliminado.asc&limit=1000',tok);
      if(r.code===200){let max=cur;for(const o of r.json){if(String(o.eliminado)>max)max=o.eliminado;inbox.push({tipo:'x',fila:o});cambios++}s('curX',max)}}
    for(const tabla of ['inscripciones','reservas']){const ck=tabla==='reservas'?'curR':'curI';let max=g(ck,'1970-01-01T00:00:00Z');
      for(let page=0;page<20;page++){const r=await http('GET','/rest/v1/'+tabla+'?select=*&actualizado=gte.'+encodeURIComponent(max)+'&order=actualizado.asc,id.asc&limit=500',tok);
        if(r.code!==200)return{error:tabla+' HTTP '+r.code};let nuevasPag=0;
        for(const o of r.json){const sk=tabla[0]+':'+o.id,act=String(o.actualizado||'');if(act>max)max=act;if(seen[sk]===act)continue;
          const nueva=!(sk in seen);seen[sk]=act;nuevasPag++;if(tabla==='reservas'&&o.inscripcion_id)continue;
          inbox.push({tipo:tabla==='reservas'?'r':'i',fila:o});if(nueva)nuevas++;else cambios++;if(o.origen==='app'&&nueva){nuevas--;cambios++}}
        if(r.json.length<500||!nuevasPag)break}
      s(ck,max)}
    try{const r=await http('GET','/rest/v1/servicios?select=id,nombre,extra,precio_texto,sena_gs,duracion_texto&categoria=eq.academia&order=orden.asc',tok);
      if(r.code===200){const m=r.json.map(o=>{const ex=o.extra||{},vs=ex.variantes||null;return{id:o.id,ids:[o.id].concat(vs?vs.map(v=>v.id):[]),nombre:o.nombre||'',horarios:ex.horarios||[],cupo:ex.cupo_max==null?null:ex.cupo_max,clases:ex.clases_semana||1,precio_texto:o.precio_texto||'',matricula:o.sena_gs||0,duracion:o.duracion_texto||'',meses:ex.meses_total||0,variantes:vs||[]}});
        const ms=JSON.stringify(m);if(ms!==g('cursosMeta','')){inbox.push({tipo:'c',fila:m});s('cursosMeta',ms)}}}catch(e){}
    const cur=g('inbox',[]);let s0=g('seq',0);for(const it of inbox){it.seq=++s0;cur.push(it)}s('inbox',cur);s('seq',s0);
    s('seen',seen);s('first',false);s('last',Date.now());s('expired',null);
    if(nuevas+cambios>0)cb('onWebInbox');
  }catch(e){return{error:String(e&&e.message||e)}}
  return{nuevas,cambios,enviados,pendientes:outboxSize()};}
function syncCb(){if(!corriendo)corriendo=sync().finally(()=>{corriendo=null});corriendo.then(r=>cb('onWebSync',r));}
// ---------- archivos ----------
function descargar(n,data){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download=n;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
function elegirArchivo(){const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=()=>{const f=i.files[0];if(!f)return;const r=new FileReader();r.onload=()=>cb('onImport',String(r.result));r.readAsText(f)};i.click()}
const toastW=m=>{try{window.toast?window.toast(m):alert(m)}catch(e){}};
window.Native={
  web:true,
  // Recordatorios: en el navegador no hay alarmas con la app cerrada (las da la app puente). Se cuentan igual.
  schedule:j=>{try{return JSON.parse(j).length}catch(e){return 0}},
  whatsapp:(phone,text)=>window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(text),'_blank','noopener'),
  call:phone=>{location.href='tel:'+phone},
  exportFile:(n,data)=>descargar(n,data), importFile:()=>elegirArchivo(),
  pickContact:()=>toastW('Elegir contacto: disponible en la app del celular'),
  calOk:()=>false, calAsk:()=>toastW('El Google Calendar del celular se usa desde la app del celular'),
  calReadOk:()=>false, calReadAsk:()=>{}, fsiOk:()=>true, fsiAjustes:()=>{},
  notifOk:()=>true, toast:m=>toastW(m),
  webReady:()=>{}, webOnline:()=>navigator.onLine!==false,
  webStatus:()=>JSON.stringify({conectado:conectado(),email:g('email',''),url:url(),anon:anon(),last:g('last',0),pendientes:outboxSize(),errores:g('pushErr',0),expirada:!!g('expired',false)}),
  webLogin:(u,a,email,pass)=>{(async()=>{try{
      u=(u||'').trim().replace(/\/+$/,'')||URL0;a=(a||'').trim()||ANON;const otro=u!==url()||email.trim().toLowerCase()!==g('email','');s('url',u);s('anon',a);
      const r=await http('POST','/auth/v1/token?grant_type=password',null,{email:email.trim().toLowerCase(),password:pass});
      if(r.code!==200){const m=r.json&&(r.json.error_code||r.json.msg)||'No se pudo entrar';return cb('onWebLogin',{error:m==='invalid_credentials'?'Correo o contraseña incorrectos':m})}
      const ad=await http('POST','/rest/v1/rpc/es_admin',r.json.access_token,{});
      if(ad.code!==200||ad.body.trim()!=='true')return cb('onWebLogin',{error:'Esta cuenta no es administradora del sitio'});
      if(otro)['curR','curI','curX','outbox','seen','cursosMeta','inbox'].forEach(k=>s(k,null)),s('first',true);
      s('email',email.trim().toLowerCase());guardarSes(r.json);s('expired',null);
      await sync();cb('onWebLogin',{ok:true});
    }catch(e){cb('onWebLogin',{error:'Sin conexión: '+(e&&e.message||e)})}})()},
  webLogout:()=>{const x=ses();s('ses',null);if(x)http('POST','/auth/v1/logout',x.access,{}).catch(()=>{});},
  webSync:()=>syncCb(),
  webToken:()=>tokenCache()||'',
  webTokenAsync:()=>{token().then(t=>cb('onWebToken',t||''))},
  webPeek:()=>JSON.stringify(g('inbox',[])),
  webAck:seq=>{const n=Number(seq);s('inbox',g('inbox',[]).filter(o=>o.seq>n))},
  webPush:j=>{try{queuePush(j)}catch(e){}},
  webCancel:(tabla,id)=>{queueCancel(tabla,id);syncCb()},
  webComprobante:ruta=>{const w=window.open('about:blank','_blank');(async()=>{
      if(!/^[ri]\/[0-9a-f-]{36}\/[0-9]{10,16}\.(jpg|webp|png|pdf)$/.test(ruta||'')){w&&w.close();return cb('onWebComp',{error:'Comprobante inválido'})}
      const tok=await token();if(!tok){w&&w.close();return cb('onWebComp',{error:'Sin sesión con la web: conectate en Ajustes'})}
      try{const r=await http('POST','/storage/v1/object/sign/comprobantes/'+ruta,tok,{expiresIn:600});const su=r.json&&r.json.signedURL;
        if(r.code!==200||!su){w&&w.close();return cb('onWebComp',{error:'No se pudo abrir el comprobante (HTTP '+r.code+')'})}
        const full=su.startsWith('http')?su:url()+'/storage/v1'+(su.startsWith('/')?'':'/')+su;if(w)w.location.href=full;else location.href=full;
      }catch(e){w&&w.close();cb('onWebComp',{error:'Sin conexión: el comprobante se abre con internet'})}})()},
  webVerificar:(tabla,id)=>{(async()=>{const tok=await token();if(!tok)return cb('onWebVerificado',{error:'Sin sesión con la web'});
      try{const r=await http('POST','/rest/v1/rpc/admin_pago_verificado',tok,{p_tabla:tabla,p_id:id,p_ok:true});cb('onWebVerificado',r.code===200?{ok:true}:{error:'No se pudo marcar (HTTP '+r.code+')'})}catch(e){cb('onWebVerificado',{error:'Sin conexión'})}})()},
  webDeposito:(tabla,id)=>{(async()=>{const tok=await token();if(!tok)return cb('onWebDeposito',{error:'Sin sesión con la web'});
      try{const r=await http('POST','/rest/v1/rpc/admin_deposito_no_recibido',tok,{p_tabla:tabla,p_id:id});cb('onWebDeposito',r.code===200?{ok:true}:{error:'No se pudo marcar (HTTP '+r.code+'). Si falta la migración, el mensaje de WhatsApp igual se envió.'})}catch(e){cb('onWebDeposito',{error:'Sin conexión'})}})()}
};
// Ciclo de vida del navegador = el de la app (volver a la pestaña, red).
document.addEventListener('visibilitychange',()=>cb(document.hidden?'onWebPause':'onWebResume'));
addEventListener('online',()=>cb('onNet',true,true));addEventListener('offline',()=>cb('onNet',false,false));
})();
