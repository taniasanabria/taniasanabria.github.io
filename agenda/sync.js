'use strict';
/* ---------- 1.7.0 · Sincronización entre celulares (y con el panel) ----------
   Fuente de verdad: tabla public.app_docs del servidor (RPC app_docs_subir / app_docs_bajar, sync-dispositivos.sql).
   · Cada turno/clienta ('r') y alumna ('i') se sube COMPLETO (pagos, cuotas, horario, notas, comprobante, vínculo web).
   · Cambio local → ítem "sucio" (su firma ≠ _ds). Persiste en localStorage: sin red queda pendiente y se sube al volver.
   · Ciclo: subir pendientes (y borrados) → bajar todo lo cambiado desde el cursor (rev del servidor) → fusionar.
   · Gana el último cambio que llega al servidor (hora del servidor). Un borrado gana siempre.
   · Primera vez (o alta nueva): si el servidor ya tiene el mismo registro (uuid, id web o nombre+curso/servicio+teléfono)
     responde 'duplicado' y el celular FUSIONA las dos versiones (no se pierde nada) y vuelve a subir.
   · Cuándo: al abrir, al volver a la app, cada 30 s abierta, tras cada cambio, al volver internet, por tiempo real
     (Supabase Realtime sobre app_docs) y con el botón "Sincronizar ahora". */
const SK='taniaAgenda.sync';
const SM=(()=>{try{return Object.assign({rev:0,del:{},last:0,err:''},JSON.parse(localStorage.getItem(SK)||'{}'))}catch(e){return{rev:0,del:{},last:0,err:''}}})();
const smSave=()=>localStorage.setItem(SK,JSON.stringify(SM));
const META={_sig:1,_mod:1,_ds:1,_rev:1,_base:1};
function limpio(x){const o={};for(const k in x)if(!META[k])o[k]=x[k];return o}
function estable(v){if(Array.isArray(v))return '['+v.map(estable).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+estable(v[k])).join(',')+'}';return JSON.stringify(v===undefined?null:v)}
const sigD=x=>estable(limpio(x));
const LISTA={r:'turnos',i:'alumnas'};
const sucio=x=>sigD(x)!==x._ds;
function pendientesDocs(){let n=Object.keys(SM.del).length;for(const tp in LISTA)for(const x of DB[LISTA[tp]]||[])if(sucio(x))n++;return n}
const vacio=v=>v===undefined||v===null||v===''||(Array.isArray(v)&&!v.length);
/** Fusiona dos versiones del mismo registro (primera sincronización): nada se pierde. */
function fusionar(s,l){const o=JSON.parse(JSON.stringify(s));
 for(const k in l){if(META[k])continue;const a=o[k],b=l[k];
  if(vacio(a)){if(!vacio(b))o[k]=b;continue}if(vacio(b))continue;
  if(k==='cuotas'&&Array.isArray(a)&&Array.isArray(b)){const n=Math.max(a.length,b.length);o[k]=Array.from({length:n},(_,i)=>{const p=a[i],q=b[i];if(!p)return q;if(!q)return p;const r=Object.assign({},q,p);if(q.pagado&&!p.pagado){r.pagado=true;r.fp=q.fp||r.fp;if(q.metodo)r.metodo=q.metodo}return r})}
  else if(k==='pagos'&&Array.isArray(a)&&Array.isArray(b)){const ks=new Set(a.map(estable));o[k]=a.concat(b.filter(p=>!ks.has(estable(p))))}
  else if(k==='notas'&&typeof a==='string'&&typeof b==='string'&&a!==b){o[k]=a.includes(b)?a:b.includes(a)?b:a+'\n'+b}
  else if(typeof a==='boolean'&&typeof b==='boolean')o[k]=a||b}
 return o}
/** Conflicto (dos celulares cambiaron lo mismo): por campo, gana lo que cambió este celular; lo demás, lo del servidor. */
function fusion3(base,srv,loc){const o=JSON.parse(JSON.stringify(srv));const ks=new Set([...Object.keys(srv||{}),...Object.keys(loc||{})]);
 for(const k of ks){if(META[k])continue;if(estable(loc[k])!==estable(base?base[k]:undefined)){if(loc[k]===undefined)delete o[k];else o[k]=loc[k]}}return o}
function marcarBorrado(tp,x){DB.borradosApp=DB.borradosApp||{};DB.borradosApp[x.id]=DB.borradosApp[x.id]||Date.now();
 if(x.webId){DB.borradosWeb=DB.borradosWeb||{};DB.borradosWeb[tp+':'+x.webId]=DB.borradosWeb[tp+':'+x.webId]||Date.now()}}
/** Aplica una fila del servidor. Devuelve true si cambió algo visible. */
function aplicarDoc(f){const L=LISTA[f.tipo];if(!L)return false;const arr=DB[L];
 let x=arr.find(y=>y.id===f.uuid)||(f.web_id?arr.find(y=>y.webId===f.web_id):null);
 if(f.borrado){if(!x){marcarBorrado(f.tipo,Object.assign({},f.data||{},{id:f.uuid,webId:f.web_id||(f.data||{}).webId}));return false}
  if(x.id===f.uuid&&x._rev!=null&&x._rev>=f.rev)return false;DB[L]=arr.filter(y=>y!==x);marcarBorrado(f.tipo,x);return true}
 if(x&&x.id===f.uuid&&x._rev!=null&&x._rev>=f.rev)return false;
 let d=Object.assign({},f.data,{id:f.uuid});
 if(x&&sucio(x)){ if(x.id===f.uuid&&x._rev!=null)return false;          // cambio local pendiente: se sube y gana (último que llega)
  d=fusionar(d,x); }                                                    // copia local nunca subida: fusionar
 const n=Object.assign(d,{_rev:f.rev,_base:JSON.parse(JSON.stringify(f.data||{}))});n._ds=sigD(Object.assign({},f.data,{id:f.uuid}));
 try{n._sig=LISTA[f.tipo]==='turnos'?sigT(n):sigA(n)}catch(e){}           // ya está en la web: no re-subir a reservas/inscripciones
 if(x&&x._sig!==undefined&&n._sig===undefined)n._sig=x._sig;
 if(x){const i=DB[L].indexOf(x);DB[L][i]=n}else DB[L].push(n);
 if(x&&x.id!==f.uuid){DB.borradosApp=DB.borradosApp||{};}
 return true}
/** La copia local que se fusionó en otra ya no debe quedar como inscripción/reserva aparte en la web. */
function descartarCopia(tp,x,m){if(x.id===m.id)return;DB.borradosApp=DB.borradosApp||{};DB.borradosApp[x.id]=Date.now();
 try{if(x.webId&&x.webId!==m.webId){DB.borradosWeb=DB.borradosWeb||{};DB.borradosWeb[tp+':'+x.webId]=Date.now();N.webCancel(tp==='r'?'reservas':'inscripciones',x.webId)}
  else if(!x.webId)N.webPush(JSON.stringify([{tipo:tp,app_id:x.id,web_id:null,mod:Date.now(),borrado:true}]))}catch(e){}}
/* ----- Red ----- */
let _tokW=null;
function tokenYa(){let t='';try{t=N.webToken()}catch(e){}if(t)return Promise.resolve(t);
 return new Promise(res=>{_tokW=_tokW||[];_tokW.push(res);if(_tokW.length===1){try{N.webTokenAsync()}catch(e){res('')}}setTimeout(()=>res(''),15000)})}
const _onTok=window.onWebToken;window.onWebToken=tok=>{const w=_tokW;_tokW=null;if(w)w.forEach(r=>r(tok));_onTok&&_onTok(tok)};
async function rpcDoc(fn,body,tok){const s=WEB.st();const r=await fetch(s.url+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:s.anon,Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify(body)});
 const t=await r.text();if(!r.ok){const e=new Error(fn+' HTTP '+r.status+' '+t.slice(0,120));e.code=r.status;throw e}return JSON.parse(t)}
const SY={run:null,again:false,estado:'',timer:null};
/** Un ciclo completo. Nunca bloquea la interfaz; si ya corre, se repite al terminar. */
function docSync(motivo){if(SY.run){SY.again=true;return SY.run}
 SY.run=(async()=>{let cambios=0;await null;try{
  if(!N||!N.webStatus||!WEB.st().conectado){SY.estado='nc';return}
  if(!enLinea()){SY.estado='off';return}
  const tok=await tokenYa();if(!tok){SY.estado='err';SM.err='sin sesión';return}
  for(let vuelta=0;vuelta<4;vuelta++){
   // 1) Subir
   const items=[],ref={};
   for(const tp in LISTA)for(const x of DB[LISTA[tp]]){const s=sigD(x);if(s===x._ds)continue;items.push({tipo:tp,uuid:x.id,web_id:x.webId||null,borrado:false,data:limpio(x),base_rev:x._rev==null?null:x._rev});ref[tp+':'+x.id]={x,s,d:limpio(x)}}
   for(const k in SM.del){const b=SM.del[k];items.push({tipo:b.tipo,uuid:b.uuid,web_id:b.web_id||null,borrado:true,data:b.data||{},base_rev:b.base_rev==null?null:b.base_rev});ref[k]={del:1}}
   let otraVuelta=false;
   for(let i=0;i<items.length;i+=100){const res=await rpcDoc('app_docs_subir',{p_items:items.slice(i,i+100)},tok);
    for(const r of res){const k=r.tipo+':'+r.uuid_in,e=ref[k];if(!e)continue;
     if(!r.ok){SM.err=r.error||'error';continue}
     if(e.del){delete SM.del[k];continue}
     const L=LISTA[r.tipo],x=e.x;if(!DB[L].includes(x))continue;
     if(r.resultado==='ok'){x._rev=r.rev;x._ds=e.s;x._base=e.d;if(r.uuid!==x.id){x.id=r.uuid}}
     else if(r.resultado==='borrado'){DB[L]=DB[L].filter(y=>y!==x);marcarBorrado(r.tipo,Object.assign({},x,{webId:x.webId||r.web_id}));cambios++}
     else if(r.resultado==='conflicto'){const m=fusion3(x._base,Object.assign({},r.data,{id:r.uuid}),limpio(x));m.id=r.uuid;m._rev=r.rev;m._base=r.data;
      m._ds=sigD(Object.assign({},r.data,{id:r.uuid}));if(x._sig!==undefined)m._sig=x._sig;DB[L][DB[L].indexOf(x)]=m;cambios++;otraVuelta=true}
     else if(r.resultado==='duplicado'){const m=fusionar(Object.assign({},r.data,{id:r.uuid}),x);m.id=r.uuid;m._rev=r.rev;m._ds=sigD(Object.assign({},r.data,{id:r.uuid}));m._base=r.data;
      descartarCopia(r.tipo,x,m);
      const otro=DB[L].find(y=>y!==x&&y.id===r.uuid);DB[L]=DB[L].filter(y=>y!==x&&y!==otro);if(x.id!==r.uuid){DB.borradosApp=DB.borradosApp||{};}
      try{m._sig=x._sig}catch(e){}DB[L].push(m);cambios++;otraVuelta=true}}}
   // 2) Bajar
   for(let pag=0;pag<50;pag++){const r=await rpcDoc('app_docs_bajar',{p_desde:SM.rev,p_limite:500},tok);const F=r.filas||[];
    for(const f of F){if(aplicarDoc(f))cambios++;if(f.rev>SM.rev)SM.rev=f.rev}if(F.length<500)break}
   SM.last=Date.now();SM.err='';
   if(vuelta===0){try{const s=WEB.st(),r=await fetch(s.url+'/rest/v1/ajustes_privados?select=datos_pago,mensaje_aprobacion,mensaje_deposito,mensaje_rechazo&id=eq.1',{headers:{apikey:s.anon,Authorization:'Bearer '+tok}});
    if(r.ok){const j=await r.json();if(j[0])localStorage.setItem('taniaAgenda.pago',JSON.stringify(j[0]))}}catch(e){}}   // datos de pago (se guardan para usar sin red)
   if(!otraVuelta&&!pendientesDocs())break}
  SY.estado='ok';
 }catch(e){SY.estado='err';SM.err=String(e.message||e);console.log('sync docs',SM.err)}
 finally{_save0b();smSave();SY.run=null;pintarSync();
  if(cambios){try{schedule()}catch(e){}try{calSync(false)}catch(e){}}   // 1.8.0: lo borrado/editado en el otro celular o el panel también sale del calendario y de los avisos
  if(cambios&&$('#sheet').classList.contains('hidden'))render();
  if(SY.again){SY.again=false;setTimeout(()=>docSync('again'),300)}}})();
 return SY.run}
window.docSync=docSync;
/* ----- Guardar: los cambios locales disparan la sincronización ----- */
const _saveW=save;function _save0b(){localStorage.setItem(KEY,JSON.stringify(DB))}
save=function(){_saveW();clearTimeout(SY.timer);SY.timer=setTimeout(()=>docSync('cambio'),1200);pintarSync()};
/* Borrar: se guarda una lápida que viaja a los demás celulares. */
const _borrar=borrarItem;
borrarItem=function(tipo,o){const r=_borrar(tipo,o);if(r){SM.del[tipo+':'+o.id]={tipo,uuid:o.id,web_id:o.webId||null,base_rev:o._rev==null?null:o._rev,data:limpio(o)};smSave();docSync('borrado')}return r};
/* ----- Indicador de estado + "Sincronizar ahora" ----- */
function textoSync(){const s=N&&N.webStatus?WEB.st():{conectado:false};if(!s.conectado)return null;
 const p=Math.max(pendientesDocs(),s.pendientes||0);
 if(!enLinea())return{c:'off',t:'📴 Sin conexión · '+(p?p+' pendiente'+(p>1?'s':''):'todo guardado')};
 if(SY.run)return{c:'run',t:'🔄 Sincronizando…'};
 if(SY.estado==='err')return{c:'err',t:'⚠️ No se pudo sincronizar'+(p?' · '+p+' pendientes':'')};
 if(!SM.last)return{c:'run',t:'🔄 Sincronizando…'};
 const sg=Math.max(0,Math.round((Date.now()-SM.last)/1000));
 return{c:p?'run':'ok',t:(p?'⏳ '+p+' pendiente'+(p>1?'s':'')+' · ':'✓ ')+'Sincronizado hace '+(sg<60?sg+' s':Math.round(sg/60)+' min')}}
function pintarSync(){let b=$('#syncBar');if(!b){b=document.createElement('div');b.id='syncBar';b.className='syncbar';b.innerHTML='<span></span><button type="button" id="syncNow">Sincronizar ahora</button>';
  $('#offline').after(b);b.querySelector('#syncNow').onclick=()=>{if(!enLinea())return toast('📴 Sin conexión: se sincroniza sola al volver internet');_syncT=0;toast('Sincronizando…');try{N.webSync()}catch(e){}docSync('manual')}}
 const t=textoSync();b.classList.toggle('hidden',!t);if(t){b.dataset.c=t.c;b.firstChild.textContent=t.t}
 const o=$('#offline');if(o&&t)o.classList.add('hidden')}
window.pintarSync=pintarSync;
/* ----- Disparadores ----- */
const _onWS=window.onWebSync;window.onWebSync=r=>{_onWS(r);docSync('web')};
const _onNet=window.onNet;window.onNet=(on,v)=>{_onNet(on,v);pintarSync();if(on)docSync('red')};
const _onRes=window.onWebResume;window.onWebResume=()=>{_onRes();docSync('resume');pollDocs()};
const _onPau=window.onWebPause;window.onWebPause=()=>{_onPau();clearInterval(SY.poll)};
const _onLog=window.onWebLogin;window.onWebLogin=r=>{_onLog(r);if(!r.error){SM.rev=0;smSave();docSync('login')}};
function pollDocs(){clearInterval(SY.poll);SY.poll=setInterval(()=>{if(WEB.st().conectado&&enLinea()){try{N.webSync()}catch(e){docSync('poll')}}else pintarSync()},30000)}
setInterval(pintarSync,5000);
/* Tiempo real: además de reservas, escuchar app_docs → sincroniza al instante (si falla, queda el sondeo de 30 s). */
const _WS=window.WebSocket;
if(_WS)window.WebSocket=function(u,p){const ws=p?new _WS(u,p):new _WS(u);const snd=ws.send.bind(ws);
 ws.send=m=>{try{const o=JSON.parse(m);if(o.event==='phx_join'&&o.payload&&o.payload.config&&o.payload.config.postgres_changes){o.payload.config.postgres_changes.push({event:'*',schema:'public',table:'app_docs'});m=JSON.stringify(o)}}catch(e){}return snd(m)};
return ws};   // los avisos postgres_changes ya llaman a N.webSync() → onWebSync → docSync
if(_WS){window.WebSocket.prototype=_WS.prototype;Object.assign(window.WebSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3})}
pintarSync();
if(N&&N.webReady)setTimeout(()=>{docSync('inicio');pollDocs()},120);
