/* extraccion.js · Extracción mensual de la agenda (pedido t200u).
 * Módulo independiente: agrega el botón "📊 Extracción del mes" en el Menú, en la vista Agenda (mes)
 * y en Hoy, y abre una pantalla con selector de mes/año, resumen real del mes (turnos, clientas,
 * facturado, cobrado por medio de pago, señas, saldos, cursos/alumnas), desglose por servicio y
 * detalle de cada reserva. Exporta CSV (BOM UTF-8), PDF (impresión limpia) y copia el resumen.
 * Lee los datos con las mismas funciones de app.js (DB, pagadoT, saldoT, durOcupa, svc, cur). */
(function(){
'use strict';
if(window.ExtraccionMes)return;
const q=s=>document.querySelector(s);
const E=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const N_=v=>typeof num==='function'?num(v):(parseInt(String(v||'').replace(/\D/g,''))||0);
const GS=n=>'Gs. '+Math.round(n||0).toLocaleString('es-PY').replace(/,/g,'.');
const MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const EST={pendiente:'Pendiente',confirmada:'Confirmada',realizada:'Concluido',cancelada:'Cancelada'};
const pad2=n=>String(n).padStart(2,'0');
const mesActual=()=>today().slice(0,7);
const nombreMes=m=>{const[y,mm]=m.split('-').map(Number);return MESES[mm-1]+' '+y};
const moverMes=(m,d)=>{const[y,mm]=m.split('-').map(Number);const x=new Date(y,mm-1+d,1);return x.getFullYear()+'-'+pad2(x.getMonth()+1)};
const fechaCorta=f=>{if(!f)return '';const[y,mm,d]=f.split('-');return d+'/'+mm+'/'+y};
const durTxt=m=>typeof fmtDurMin==='function'?fmtDurMin(m):(Math.floor(m/60)?Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':''):m+' min');
const aviso=m=>{try{toast(m)}catch(e){}};
const pagado=t=>typeof pagadoT==='function'?pagadoT(t):(t.pagos||[]).reduce((a,p)=>a+N_(p.monto),0);
const saldo=t=>typeof saldoT==='function'?saldoT(t):Math.max(0,N_(t.precio)-pagado(t));
const duracion=t=>{try{return typeof durOcupa==='function'?durOcupa(t):(N_(t.dur)||60)}catch(e){return N_(t.dur)||60}};
const personas=t=>Math.max(1,N_(t.personas)||1);
function servicioTxt(t){
 try{const det=typeof normDetallePersonas==='function'?normDetallePersonas(t.detallePersonas,t.servicio):null;
  if(det&&det.length>1)return det.map(x=>(x.cantidad>1?x.cantidad+'× ':'')+x.nombre+(x.ondas?' + peinado':'')).join(' · ');
  const s=svc(t.servicio),base=SERVICIOS.find(x=>x.id===t.servicio)?s.nombre:(t.servicioNombre||s.nombre);
  return base+(N_(t.ondas)>0&&!det?' + peinado':'')}catch(e){return t.servicioNombre||t.servicio||'Servicio'}}
function servicioBase(t){try{const s=svc(t.servicio);return SERVICIOS.find(x=>x.id===t.servicio)?s.nombre:(t.servicioNombre||s.nombre)}catch(e){return t.servicioNombre||'Servicio'}}
const horaTxt=t=>{try{if(typeof sinHora==='function'&&sinHora(t))return 'A coordinar'}catch(e){}return t.hora||''};
const medio=p=>{const m=String(p.metodo||'').trim();return m||'Sin especificar'};

/* ---------- Cálculo del mes ---------- */
function calcular(m){
 const turnos=(DB.turnos||[]).filter(t=>String(t.fecha||'').startsWith(m)).sort((a,b)=>(a.fecha+(a.hora||'')).localeCompare(b.fecha+(b.hora||'')));
 const act=turnos.filter(t=>t.estado!=='cancelada');
 const cuenta=e=>turnos.filter(t=>(t.estado||'pendiente')===e).length;
 const filas=turnos.map(t=>({t,fecha:t.fecha,hora:horaTxt(t),clienta:t.nombre||'',tel:t.tel||'',servicio:servicioTxt(t),personas:personas(t),dur:duracion(t),
  estado:EST[t.estado]||EST.pendiente,cancelada:t.estado==='cancelada',total:N_(t.precio),pagado:pagado(t),saldo:t.estado==='cancelada'?0:saldo(t),
  sena:N_(t.sena),pagos:t.pagos||[]}));
 const tot={turnos:turnos.length,realizados:cuenta('realizada'),confirmados:cuenta('confirmada'),pendientes:turnos.filter(t=>!t.estado||t.estado==='pendiente').length,cancelados:cuenta('cancelada'),
  clientas:act.reduce((s,t)=>s+personas(t),0),clientasRealizadas:turnos.filter(t=>t.estado==='realizada').reduce((s,t)=>s+personas(t),0),
  facturado:act.reduce((s,t)=>s+N_(t.precio),0),pagadoTurnos:act.reduce((s,t)=>s+pagado(t),0),saldo:act.reduce((s,t)=>s+saldo(t),0),
  minutos:act.reduce((s,t)=>s+duracion(t),0)};
 // Cobros recibidos en el mes (por fecha del pago), de todos los turnos aunque el turno sea de otro mes
 const cobros=[];
 for(const t of DB.turnos||[])for(const p of t.pagos||[]){const f=p.fecha||t.fecha||'';if(String(f).startsWith(m))cobros.push({fecha:f,clienta:t.nombre||'',concepto:(p.tipo||'Pago')+' · '+servicioBase(t),tipo:p.tipo||'Pago',medio:medio(p),monto:N_(p.monto),cancelada:t.estado==='cancelada'})}
 // Cursos / alumnas: cuotas y matrículas cobradas en el mes
 const cursos=[];
 for(const a of DB.alumnas||[]){const cn=(()=>{try{return cur(a.curso).nombre}catch(e){return a.curso||'Curso'}})();
  if(a.matPagada&&String(a.matFp||'').startsWith(m))cursos.push({fecha:a.matFp,alumna:a.nombre||'',curso:cn,concepto:'Matrícula',monto:N_(a.matricula)});
  for(const c of a.cuotas||[])if(c.pagado&&String(c.fp||'').startsWith(m))cursos.push({fecha:c.fp,alumna:a.nombre||'',curso:cn,concepto:'Cuota'+(c.mes?' '+c.mes:''),monto:N_(c.monto)})}
 cursos.sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha)));
 const porMedio={};cobros.forEach(c=>{porMedio[c.medio]=(porMedio[c.medio]||0)+c.monto});
 const cobradoTurnos=cobros.reduce((s,c)=>s+c.monto,0),cobradoCursos=cursos.reduce((s,c)=>s+c.monto,0);
 const senas=cobros.filter(c=>/se(ñ|n)a/i.test(c.tipo)).reduce((s,c)=>s+c.monto,0);
 // Desglose por servicio (turnos no cancelados)
 const serv=new Map();
 for(const f of filas){if(f.cancelada)continue;const k=servicioBase(f.t);if(!serv.has(k))serv.set(k,{servicio:k,turnos:0,personas:0,total:0,pagado:0,saldo:0});
  const g=serv.get(k);g.turnos++;g.personas+=f.personas;g.total+=f.total;g.pagado+=f.pagado;g.saldo+=f.saldo}
 const servicios=[...serv.values()].sort((a,b)=>b.total-a.total||b.turnos-a.turnos);
 return{mes:m,turnos,filas,tot,cobros:cobros.sort((a,b)=>a.fecha.localeCompare(b.fecha)),cursos,porMedio,cobradoTurnos,cobradoCursos,cobradoTotal:cobradoTurnos+cobradoCursos,senas,servicios,
  vacio:!turnos.length&&!cobros.length&&!cursos.length};
}

/* ---------- Pantalla ---------- */
let mesSel=null,capa=null,abierto=false,ultimo=null;
function asegurar(){if(capa)return;capa=document.createElement('div');capa.id='extMes';capa.className='ext hidden';capa.setAttribute('role','dialog');capa.setAttribute('aria-modal','true');capa.setAttribute('aria-label','Extracción del mes');
 capa.innerHTML='<div class="ext-h"><button type="button" class="ic" id="extX" aria-label="Volver">←</button><h2>Extracción del mes</h2><span></span></div><div class="ext-b" id="extB"></div>';
 document.body.appendChild(capa);
 capa.querySelector('#extX').onclick=()=>cerrar(true);
 capa.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.extMv){mesSel=moverMes(mesSel,+b.dataset.extMv);pintar()}
  else if(b.id==='extHoy'){mesSel=mesActual();pintar()}
  else if(b.id==='extCsv')descargarCsv();
  else if(b.id==='extPdf')imprimirPdf();
  else if(b.id==='extCopy')copiarTexto()});
 capa.addEventListener('change',e=>{if(e.target.id==='extM'||e.target.id==='extY'){const mm=capa.querySelector('#extM').value,yy=capa.querySelector('#extY').value;mesSel=yy+'-'+mm;pintar()}});
}
function anios(){const ys=new Set([new Date().getFullYear(),+mesSel.slice(0,4)]);
 for(const t of DB.turnos||[]){const y=+String(t.fecha||'').slice(0,4);if(y>2000)ys.add(y)}
 for(const a of DB.alumnas||[]){const y=+String(a.inicio||'').slice(0,4);if(y>2000)ys.add(y)}
 const mn=Math.min(...ys)-1,mx=Math.max(...ys)+1,L=[];for(let y=mn;y<=mx;y++)L.push(y);return L}
function kpi(v,l,cls){return '<div class="ext-kpi'+(cls?' '+cls:'')+'"><b>'+v+'</b><span>'+l+'</span></div>'}
function pintar(){
 const R=calcular(mesSel);ultimo=R;const T=R.tot,[y,mm]=mesSel.split('-');
 let h='<div class="ext-sel"><div class="ext-nav"><button type="button" data-ext-mv="-1" aria-label="Mes anterior">‹</button><div class="ext-tit">'+E(nombreMes(mesSel))+'</div><button type="button" data-ext-mv="1" aria-label="Mes siguiente">›</button></div>'
  +'<div class="ext-campos"><label>Mes<select id="extM">'+MESES.map((n,i)=>'<option value="'+pad2(i+1)+'"'+(i+1===+mm?' selected':'')+'>'+n+'</option>').join('')+'</select></label>'
  +'<label>Año<select id="extY">'+anios().map(a=>'<option value="'+a+'"'+(a===+y?' selected':'')+'>'+a+'</option>').join('')+'</select></label>'
  +'<button type="button" class="ext-hoy" id="extHoy"'+(mesSel===mesActual()?' disabled':'')+'>Mes actual</button></div></div>';
 h+='<div class="ext-acc"><button type="button" class="ext-a gold" id="extCsv">⬇ Excel / CSV</button><button type="button" class="ext-a" id="extPdf">🖨 PDF / Imprimir</button><button type="button" class="ext-a" id="extCopy">⧉ Copiar resumen</button></div>';
 if(R.vacio){h+='<div class="ext-vacio"><div class="ext-vacio-i">🗓️</div><b>Sin movimientos en '+E(nombreMes(mesSel))+'</b><p>Este mes todavía no tiene turnos, cobros ni pagos de alumnas. Elegí otro mes con las flechas o los selectores.</p></div>';
  q('#extB').innerHTML=h;return}
 h+='<div class="ext-sec">Turnos de '+E(nombreMes(mesSel))+'</div><div class="ext-kpis">'
  +kpi(T.turnos,'turnos en total')+kpi(T.realizados,'realizados','ok')+kpi(T.confirmados,'confirmados','ok')+kpi(T.pendientes,'pendientes','warn')+kpi(T.cancelados,'cancelados','bad')
  +kpi(T.clientas,'clientas atendidas (personas)')+'</div>';
 h+='<div class="ext-sec">Dinero</div><div class="ext-kpis">'
  +kpi(GS(T.facturado),'facturado / estimado (turnos del mes, sin cancelados)','wide')
  +kpi(GS(R.cobradoTotal),'cobrado en el mes (por fecha de pago)','wide gold')
  +kpi(GS(T.pagadoTurnos),'pagado sobre los turnos del mes','wide')
  +kpi(GS(T.saldo),'saldo pendiente de los turnos del mes','wide'+(T.saldo?' warn':''))+'</div>';
 const medios=Object.keys(R.porMedio).sort();
 h+='<div class="ext-lista"><div class="ext-li"><span>Cobrado de turnos</span><b>'+GS(R.cobradoTurnos)+'</b></div>'
  +(medios.length?medios.map(k=>'<div class="ext-li sub"><span>↳ '+E(k)+'</span><b>'+GS(R.porMedio[k])+'</b></div>').join(''):'<div class="ext-li sub"><span>↳ Sin cobros registrados este mes</span><b>'+GS(0)+'</b></div>')
  +'<div class="ext-li sub"><span>↳ de eso, señas</span><b>'+GS(R.senas)+'</b></div>'
  +'<div class="ext-li"><span>Cobrado de cursos (cuotas y matrículas)</span><b>'+GS(R.cobradoCursos)+'</b></div>'
  +'<div class="ext-li tot"><span>Total cobrado en el mes</span><b>'+GS(R.cobradoTotal)+'</b></div>'
  +'<div class="ext-li"><span>Tiempo reservado (sin cancelados)</span><b>'+E(durTxt(T.minutos))+'</b></div></div>';
 if(R.servicios.length){h+='<div class="ext-sec">Desglose por servicio</div><div class="ext-lista">'+R.servicios.map(s=>'<div class="ext-srv"><div class="ext-srv-h"><b>'+E(s.servicio)+'</b><span>'+s.turnos+' turno'+(s.turnos>1?'s':'')+' · 👥 '+s.personas+'</span></div><div class="ext-card-m"><span>Total <b>'+GS(s.total)+'</b></span><span>Pagado <b>'+GS(s.pagado)+'</b></span><span>Saldo <b>'+GS(s.saldo)+'</b></span></div></div>').join('')+'</div>'}
 h+='<div class="ext-sec">Detalle de reservas ('+R.filas.length+')</div>';
 if(!R.filas.length)h+='<div class="ext-nota">No hay turnos con fecha en este mes (sí hay cobros o pagos de alumnas).</div>';
 else h+='<div class="ext-cards">'+R.filas.map(f=>'<div class="ext-card'+(f.cancelada?' canc':'')+'"><div class="ext-card-h"><b>'+E(fechaCorta(f.fecha))+' · '+E(f.hora)+'</b><span class="ext-est e-'+E(f.t.estado||'pendiente')+'">'+E(f.estado)+'</span></div>'
  +'<div class="ext-card-n">'+E(f.clienta)+'</div><div class="ext-card-s">'+E(f.servicio)+' · 👥 '+f.personas+' · ⏱ '+E(durTxt(f.dur))+'</div>'
  +'<div class="ext-card-m"><span>Total <b>'+GS(f.total)+'</b></span><span>Pagado <b>'+GS(f.pagado)+'</b></span><span>Saldo <b>'+GS(f.saldo)+'</b></span></div></div>').join('')+'</div>';
 if(R.cursos.length){h+='<div class="ext-sec">🎓 Cursos: pagos de alumnas en el mes</div><div class="ext-lista">'+R.cursos.map(c=>'<div class="ext-li"><span>'+E(fechaCorta(c.fecha))+' · '+E(c.alumna)+'<small>'+E(c.concepto)+' · '+E(c.curso)+'</small></span><b>'+GS(c.monto)+'</b></div>').join('')
  +'<div class="ext-li tot"><span>Total cursos</span><b>'+GS(R.cobradoCursos)+'</b></div></div>'}
 q('#extB').innerHTML=h;
}
function abrir(m){asegurar();mesSel=/^\d{4}-\d{2}$/.test(m||'')?m:mesActual();pintar();capa.classList.remove('hidden');document.body.classList.add('ext-on');q('#extB').scrollTop=0;
 if(!abierto){abierto=true;try{history.pushState({ext:1},'')}catch(e){}}}
function cerrar(desdeBoton){if(!abierto)return;if(desdeBoton&&history.state&&history.state.ext){history.back();return}abierto=false;capa.classList.add('hidden');document.body.classList.remove('ext-on');try{render()}catch(e){}}
addEventListener('popstate',()=>{if(abierto)cerrar(false)});
const _gb=window.goBack;window.goBack=function(){if(abierto){cerrar(true);return true}return _gb?_gb.apply(this,arguments):false};
document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>{if(abierto)cerrar(true)},true));

/* ---------- Botones de acceso ---------- */
const BTN_MENU='<div class="grp">Informes</div><button type="button" class="mp-it ext-menu" data-ext-abrir><span class="mp-i">📊</span><span class="mp-t"><b>Extracción del mes</b><small>Resumen de turnos, cobros, señas y saldos del mes que elijas · Excel, PDF</small></span><span class="mp-f">›</span></button>';
const BTN_AGENDA=m=>'<button type="button" class="ext-acceso" data-ext-abrir data-ext-mes="'+E(m||'')+'"><span>📊 Extracción del mes</span><small>'+E(m?nombreMes(m):'')+' ›</small></button>';
const BTN_HOY='<button type="button" class="ext-acceso ext-acceso-hoy" data-ext-abrir><span>📊 Extracción del mes</span><small>Excel · PDF ›</small></button>';
function envolver(nombre,fn){const orig=window[nombre];if(typeof orig!=='function')return;window[nombre]=function(){const h=orig.apply(this,arguments);try{return fn(h)}catch(e){return h}}}
envolver('vAjustes',h=>h.indexOf('data-ext-abrir')>=0?h:BTN_MENU+h);
envolver('vAgenda',h=>{if(h.indexOf('data-ext-abrir')>=0)return h;const m=(typeof calM==='string'&&calM)||mesActual();const i=h.indexOf('<div class="sec">');return i<0?h+BTN_AGENDA(m):h.slice(0,i)+BTN_AGENDA(m)+h.slice(i)});
envolver('vHoy',h=>{if(h.indexOf('data-ext-abrir')>=0)return h;const i=h.indexOf('<div class="sec">');return i<0?h+BTN_HOY:h.slice(0,i)+BTN_HOY+h.slice(i)});
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ext-abrir]');if(!b)return;e.preventDefault();abrir(b.dataset.extMes||'')});
try{render()}catch(e){}

/* ---------- Exportaciones ---------- */
function bajar(nombre,contenido,tipo){const blob=new Blob([contenido],{type:tipo});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nombre;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
const celda=v=>{const s=String(v==null?'':v);return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
function generarCsv(m){const R=calcular(m),T=R.tot,L=[];const fila=a=>L.push(a.map(celda).join(';'));
 fila(['Extracción mensual','Tania Sanabria · Makeup Studio']);fila(['Mes',nombreMes(m)]);fila(['Generado',new Date().toLocaleString('es-PY')]);L.push('');
 fila(['RESUMEN']);fila(['Turnos en total',T.turnos]);fila(['Realizados',T.realizados]);fila(['Confirmados',T.confirmados]);fila(['Pendientes',T.pendientes]);fila(['Cancelados',T.cancelados]);
 fila(['Clientas atendidas (personas)',T.clientas]);fila(['Facturado / estimado (Gs.)',T.facturado]);fila(['Pagado sobre los turnos del mes (Gs.)',T.pagadoTurnos]);fila(['Saldo pendiente de los turnos del mes (Gs.)',T.saldo]);
 fila(['Cobrado de turnos en el mes (Gs.)',R.cobradoTurnos]);Object.keys(R.porMedio).sort().forEach(k=>fila(['  Cobrado por '+k+' (Gs.)',R.porMedio[k]]));fila(['  Señas cobradas (Gs.)',R.senas]);
 fila(['Cobrado de cursos en el mes (Gs.)',R.cobradoCursos]);fila(['Total cobrado en el mes (Gs.)',R.cobradoTotal]);fila(['Tiempo reservado',durTxt(T.minutos)]);L.push('');
 fila(['DESGLOSE POR SERVICIO']);fila(['Servicio','Turnos','Personas','Total (Gs.)','Pagado (Gs.)','Saldo (Gs.)']);R.servicios.forEach(s=>fila([s.servicio,s.turnos,s.personas,s.total,s.pagado,s.saldo]));L.push('');
 fila(['DETALLE DE RESERVAS']);fila(['Fecha','Hora','Clienta','Teléfono','Servicio','Personas','Duración','Estado','Total (Gs.)','Pagado (Gs.)','Saldo (Gs.)']);
 R.filas.forEach(f=>fila([fechaCorta(f.fecha),f.hora,f.clienta,f.tel,f.servicio,f.personas,durTxt(f.dur),f.estado,f.total,f.pagado,f.saldo]));L.push('');
 fila(['COBROS DE TURNOS RECIBIDOS EN EL MES']);fila(['Fecha','Clienta','Concepto','Medio de pago','Monto (Gs.)']);R.cobros.forEach(c=>fila([fechaCorta(c.fecha),c.clienta,c.concepto,c.medio,c.monto]));L.push('');
 fila(['PAGOS DE ALUMNAS (CURSOS) EN EL MES']);fila(['Fecha','Alumna','Curso','Concepto','Monto (Gs.)']);R.cursos.forEach(c=>fila([fechaCorta(c.fecha),c.alumna,c.curso,c.concepto,c.monto]));
 return '\ufeff'+L.join('\r\n')+'\r\n'}
function descargarCsv(){const n='extraccion-tania-'+mesSel+'.csv';bajar(n,generarCsv(mesSel),'text/csv;charset=utf-8');aviso('Excel / CSV descargado ✓')}
function resumenTexto(m){const R=calcular(m),T=R.tot,L=['📊 Extracción de '+nombreMes(m)+' · Tania Sanabria Studio',''];
 if(R.vacio){L.push('Sin turnos, cobros ni pagos de alumnas en este mes.');return L.join('\n')}
 L.push('Turnos: '+T.turnos+' (realizados '+T.realizados+', confirmados '+T.confirmados+', pendientes '+T.pendientes+', cancelados '+T.cancelados+')');
 L.push('Clientas atendidas (personas): '+T.clientas);L.push('Facturado / estimado: '+GS(T.facturado));L.push('Pagado sobre los turnos del mes: '+GS(T.pagadoTurnos));L.push('Saldo pendiente: '+GS(T.saldo));
 L.push('Cobrado en el mes: '+GS(R.cobradoTotal)+' (turnos '+GS(R.cobradoTurnos)+', cursos '+GS(R.cobradoCursos)+')');
 Object.keys(R.porMedio).sort().forEach(k=>L.push('  · '+k+': '+GS(R.porMedio[k])));L.push('  · Señas: '+GS(R.senas));
 if(R.servicios.length){L.push('','Por servicio:');R.servicios.forEach(s=>L.push('  · '+s.servicio+': '+s.turnos+' turno'+(s.turnos>1?'s':'')+', '+s.personas+' pers., '+GS(s.total)))}
 if(R.filas.length){L.push('','Reservas:');R.filas.forEach(f=>L.push('  · '+fechaCorta(f.fecha)+' '+f.hora+' · '+f.clienta+' · '+f.servicio+' · '+f.personas+' pers. · '+durTxt(f.dur)+' · '+f.estado+' · '+GS(f.total)+' · pagado '+GS(f.pagado)+' · saldo '+GS(f.saldo)))}
 return L.join('\n')}
async function copiarTexto(){const t=resumenTexto(mesSel);try{await navigator.clipboard.writeText(t);aviso('Resumen copiado ✓')}
 catch(e){const a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}a.remove();aviso(ok?'Resumen copiado ✓':'No se pudo copiar')}}
function htmlPdf(m){const R=calcular(m),T=R.tot;const medios=Object.keys(R.porMedio).sort();
 let h='<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Extracción '+E(nombreMes(m))+' · Tania Sanabria</title><style>'
  +'@page{size:A4;margin:14mm}body{font-family:Montserrat,Arial,sans-serif;color:#2e2a25;font-size:11px;margin:0}'
  +'header{display:flex;align-items:center;gap:12px;border-bottom:2px solid #c9a24a;padding-bottom:8px;margin-bottom:12px}header img{width:52px;height:52px;border-radius:50%}'
  +'h1{font-family:Cinzel,Georgia,serif;font-size:20px;margin:0;color:#1b1610}header small{color:#7a5b16;letter-spacing:.08em;text-transform:uppercase;font-size:10px}'
  +'h2{font-family:Cinzel,Georgia,serif;font-size:13px;margin:14px 0 6px;color:#1b1610}'
  +'.k{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.k div{border:1px solid #ece3d4;border-radius:6px;padding:6px 8px}.k b{display:block;font-size:13px;color:#1b1610}.k span{font-size:9.5px;color:#7a7064}'
  +'table{width:100%;border-collapse:collapse;font-size:10px}th,td{border:1px solid #e3d9c6;padding:4px 5px;text-align:left;vertical-align:top}th{background:#f6eedc;color:#1b1610}td.n,th.n{text-align:right;white-space:nowrap}tr.canc td{color:#999;text-decoration:line-through}'
  +'.vacio{padding:30px;text-align:center;border:1px dashed #c9a24a;border-radius:8px;margin-top:16px}footer{margin-top:14px;font-size:9px;color:#7a7064;text-align:center}</style></head><body>'
  +'<header><img src="'+new URL('logo.png',location.href).href+'" alt=""><div><h1>Tania Sanabria Studio</h1><small>Extracción mensual · '+E(nombreMes(m))+'</small></div></header>';
 if(R.vacio)h+='<div class="vacio">Sin turnos, cobros ni pagos de alumnas en '+E(nombreMes(m))+'.</div>';
 else{h+='<h2>Resumen del mes</h2><div class="k"><div><b>'+T.turnos+'</b><span>Turnos en total</span></div><div><b>'+T.realizados+'</b><span>Realizados</span></div><div><b>'+T.confirmados+'</b><span>Confirmados</span></div><div><b>'+T.pendientes+'</b><span>Pendientes</span></div>'
  +'<div><b>'+T.cancelados+'</b><span>Cancelados</span></div><div><b>'+T.clientas+'</b><span>Clientas atendidas (personas)</span></div><div><b>'+GS(T.facturado)+'</b><span>Facturado / estimado</span></div><div><b>'+GS(T.saldo)+'</b><span>Saldo pendiente</span></div>'
  +'<div><b>'+GS(R.cobradoTotal)+'</b><span>Total cobrado en el mes</span></div><div><b>'+GS(R.cobradoTurnos)+'</b><span>Cobrado de turnos</span></div><div><b>'+GS(R.senas)+'</b><span>Señas cobradas</span></div><div><b>'+GS(R.cobradoCursos)+'</b><span>Cobrado de cursos</span></div></div>';
  h+='<h2>Cobrado por medio de pago</h2><table><tbody>'+(medios.length?medios.map(k=>'<tr><td>'+E(k)+'</td><td class="n">'+GS(R.porMedio[k])+'</td></tr>').join(''):'<tr><td>Sin cobros de turnos este mes</td><td class="n">'+GS(0)+'</td></tr>')+'</tbody></table>';
  if(R.servicios.length)h+='<h2>Desglose por servicio</h2><table><thead><tr><th>Servicio</th><th class="n">Turnos</th><th class="n">Personas</th><th class="n">Total</th><th class="n">Pagado</th><th class="n">Saldo</th></tr></thead><tbody>'+R.servicios.map(s=>'<tr><td>'+E(s.servicio)+'</td><td class="n">'+s.turnos+'</td><td class="n">'+s.personas+'</td><td class="n">'+GS(s.total)+'</td><td class="n">'+GS(s.pagado)+'</td><td class="n">'+GS(s.saldo)+'</td></tr>').join('')+'</tbody></table>';
  if(R.filas.length)h+='<h2>Detalle de reservas</h2><table><thead><tr><th>Fecha</th><th>Hora</th><th>Clienta</th><th>Servicio</th><th class="n">Pers.</th><th>Duración</th><th>Estado</th><th class="n">Total</th><th class="n">Pagado</th><th class="n">Saldo</th></tr></thead><tbody>'
   +R.filas.map(f=>'<tr'+(f.cancelada?' class="canc"':'')+'><td>'+E(fechaCorta(f.fecha))+'</td><td>'+E(f.hora)+'</td><td>'+E(f.clienta)+'</td><td>'+E(f.servicio)+'</td><td class="n">'+f.personas+'</td><td>'+E(durTxt(f.dur))+'</td><td>'+E(f.estado)+'</td><td class="n">'+GS(f.total)+'</td><td class="n">'+GS(f.pagado)+'</td><td class="n">'+GS(f.saldo)+'</td></tr>').join('')+'</tbody></table>';
  if(R.cursos.length)h+='<h2>Cursos: pagos de alumnas</h2><table><thead><tr><th>Fecha</th><th>Alumna</th><th>Curso</th><th>Concepto</th><th class="n">Monto</th></tr></thead><tbody>'+R.cursos.map(c=>'<tr><td>'+E(fechaCorta(c.fecha))+'</td><td>'+E(c.alumna)+'</td><td>'+E(c.curso)+'</td><td>'+E(c.concepto)+'</td><td class="n">'+GS(c.monto)+'</td></tr>').join('')+'</tbody></table>'}
 h+='<footer>Generado el '+E(new Date().toLocaleString('es-PY'))+' · Tania Sanabria · Makeup Studio</footer></body></html>';return h}
function imprimirPdf(){let f=document.getElementById('extPrintF');if(f)f.remove();f=document.createElement('iframe');f.id='extPrintF';f.setAttribute('aria-hidden','true');f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
 document.body.appendChild(f);const d=f.contentDocument;d.open();d.write(htmlPdf(mesSel));d.close();
 const ir=()=>{try{f.contentWindow.focus();f.contentWindow.print()}catch(e){aviso('No se pudo abrir la impresión')}};
 const img=d.querySelector('img');if(img&&!img.complete){img.onload=ir;img.onerror=ir;setTimeout(ir,1500)}else setTimeout(ir,150)}

window.ExtraccionMes={abrir,cerrar,calcular,generarCsv,resumenTexto,htmlPdf,get mes(){return mesSel}};
})();
