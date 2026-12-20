// Prueba t197u/t198u: reservas multipersona (precio, peinado, duracion 30/60 min, choques, grupo grande).
import fs from 'node:fs';
import vm from 'node:vm';
const raiz = new URL('..', import.meta.url).pathname;
const src = fs.readFileSync(raiz + 'agenda/app.js', 'utf8');
const cat = fs.readFileSync(raiz + 'agenda/catalogo.js', 'utf8');
const bloque = src.slice(src.indexOf('const BLOQUE_MAQUILLAJE_MIN'), src.indexOf('function fueraHorario'));
const ctx = { DB: { turnos: [], alumnas: [] }, clases: [], console }; ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(cat, ctx);
vm.runInContext(`
const num=v=>parseInt(String(v||'').replace(/\D/g,''))||0;
const mins=h=>{const[a,b]=(h||'0:0').split(':').map(Number);return a*60+b};
const svc=id=>SERVICIOS.find(s=>s.id===id)||{nombre:'Servicio',cat:'maquillaje',dur:60,precio:0,sena:0};
const activos=()=>DB.turnos.filter(t=>t.estado!=='cancelada');
const pagadoT=t=>(t.pagos||[]).reduce((a,p)=>a+num(p.monto),0);
const saldoT=t=>Math.max(0,num(t.precio)-pagadoT(t));
function clasesDel(){return clases}
const cur=id=>({nombre:id});
` + bloque + `
this.choques=choques; this.durOcupa=durOcupa; this.conflictos=conflictos;
this.calcMultipersona=calcMultipersona; this.normDetallePersonas=normDetallePersonas;
this.fmtDurMin=fmtDurMin; this.pagadoT=pagadoT; this.saldoT=saldoT;
`, ctx);

let fallos = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + m); if (!c) fallos++; };

// 1) 1 persona sin peinado -> 30 min, Gs. 200.000
const c1 = ctx.calcMultipersona({ servicio: 'maquillaje-social', personas: 1, ondas: 0 });
ok(c1.dur === 30 && c1.total === 200000 && c1.personas === 1, '1 persona sin peinado: 30 min, Gs. 200.000');

// 2) 1 persona con peinado -> 60 min, Gs. 330.000
const c2 = ctx.calcMultipersona({ servicio: 'maquillaje-social', personas: 1, ondas: 130000 });
ok(c2.dur === 60 && c2.total === 330000 && c2.ondas === 130000, '1 persona con peinado: 60 min, Gs. 330.000');

// 3) 2 personas: Social sin peinado + Alta Gama con peinado -> 90 min, Gs. 580.000, sena 200.000
const det2 = [
  { servicio_id: 'maquillaje-social', cantidad: 1, ondas: false },
  { servicio_id: 'maquillaje-alta-gama', cantidad: 1, ondas: true },
];
const c3 = ctx.calcMultipersona({ servicio: 'maquillaje-social', detallePersonas: det2, recargo: 0 });
ok(c3.personas === 2 && c3.dur === 90 && c3.base === 450000 && c3.ondas === 130000 && c3.total === 580000 && c3.sena === 200000,
  '2 personas (Social + Alta Gama c/ peinado): 90 min, Gs. 580.000, sena Gs. 200.000');

// 3b) Con recargo domingo/fuera de horario (+50.000 UNA sola vez) -> Gs. 630.000
const c3r = ctx.calcMultipersona({ servicio: 'maquillaje-social', detallePersonas: det2, recargo: 50000 });
ok(c3r.total === 630000, '2 personas + recargo fuera de horario (1 sola vez): Gs. 630.000');

// 4) Edicion en agenda: agregar 3ra persona (Social sin peinado) manteniendo pago previo de Gs. 100.000
const turnoEdit = {
  id: 'edit1', servicio: 'maquillaje-social', fecha: '2026-12-22', hora: '14:00', estado: 'confirmada',
  pagos: [{ monto: 100000, tipo: 'Seña', metodo: 'Transferencia', fecha: '2026-12-20' }],
  detallePersonas: [...det2, { servicio_id: 'maquillaje-social', cantidad: 1, ondas: false }],
};
const c4 = ctx.calcMultipersona(turnoEdit);
turnoEdit.personas = c4.personas; turnoEdit.dur = c4.dur; turnoEdit.precio = c4.total; turnoEdit.sena = c4.sena; turnoEdit.ondas = c4.ondas;
ok(c4.personas === 3 && c4.dur === 120 && c4.total === 780000 && ctx.pagadoT(turnoEdit) === 100000 && ctx.saldoT(turnoEdit) === 680000,
  'edicion agenda (+3ra persona): 120 min, total Gs. 780.000, pagado Gs. 100.000, saldo Gs. 680.000');

// 5) Grupo grande de 37 personas (Patin) sin desglose y con desglose
const c37 = ctx.calcMultipersona({ servicio: 'maquillaje-social', personas: 37, ondas: 0 });
ok(c37.personas === 37 && c37.dur === 1110 && c37.total === 7400000 && c37.sena === 3700000,
  'grupo grande 37 personas (Patin): 1110 min (18 h 30 min), total Gs. 7.400.000, sena Gs. 3.700.000');
ok(ctx.fmtDurMin(1110) === '18 h 30 min', 'fmtDurMin(1110) = 18 h 30 min');

// 6) Eventos (Neon Party, 30 invitados): NO multiplica precio ni duracion
const cEv = ctx.calcMultipersona({ servicio: 'neon-party', personas: 30, dur: 120 });
ok(cEv.total === 850000 && cEv.dur === 120, 'evento (Neon Party 30 invitados): mantiene Gs. 850.000 y 120 min');

// 7) Choques con bloques continuos
const T = (id, props) => ({ id, fecha: '2026-12-22', estado: 'confirmada', nombre: id, ...props });
ctx.DB.turnos = [
  T('M2', { servicio: 'maquillaje-social', hora: '14:00', detallePersonas: det2 }), // 14:00 - 15:30 (90 min)
  T('P1', { servicio: 'maquillaje-social', hora: '10:00', personas: 1, ondas: 130000 }), // 10:00 - 11:00 (60 min)
];
ok(ctx.durOcupa(ctx.DB.turnos[0]) === 90, 'durOcupa turno 2 personas (sin + con peinado) = 90 min');
ok(ctx.durOcupa(ctx.DB.turnos[1]) === 60, 'durOcupa turno 1 persona con peinado = 60 min');
ok(ctx.choques(T('X1', { servicio: 'maquillaje-social', hora: '14:30', personas: 1 })).length === 1, '14:30 choca con reserva multipersona 14:00-15:30');
ok(ctx.choques(T('X2', { servicio: 'maquillaje-social', hora: '15:00', personas: 1 })).length === 1, '15:00 choca con reserva multipersona 14:00-15:30');
ok(ctx.choques(T('X3', { servicio: 'maquillaje-social', hora: '15:30', personas: 1 })).length === 0, '15:30 queda libre justo despues de 14:00-15:30');
ok(ctx.choques(T('X4', { servicio: 'maquillaje-social', hora: '10:30', personas: 1 })).length === 1, '10:30 choca con turno con peinado 10:00-11:00');
ok(ctx.choques(T('X5', { servicio: 'maquillaje-social', hora: '11:00', personas: 1 })).length === 0, '11:00 queda libre despues de turno con peinado 10:00-11:00');

// 8) Web ocupacion.js
const oc = await import(raiz + 'js/ocupacion.js');
const smap = {
  'maquillaje-social': { categoria: 'maquillaje', duracionMin: 60 },
  'maquillaje-alta-gama': { categoria: 'maquillaje', duracionMin: 90 },
  'cejas': { categoria: 'estetica', duracionMin: 45 },
};
ok(oc.duracionBloqueo(smap['maquillaje-social'], null, { ondas: false, personas: 1 }) === 30, 'web: 1 maquillaje sin peinado = 30 min');
ok(oc.duracionBloqueo(smap['maquillaje-social'], null, { ondas: true, personas: 1 }) === 60, 'web: 1 maquillaje con peinado = 60 min');
ok(oc.duracionBloqueo(smap['maquillaje-social'], null, { detallePersonas: det2, serviciosMap: smap }) === 90, 'web: 2 personas (Social + Alta Gama c/ peinado) = 90 min');
ok(oc.duracionBloqueo(smap['maquillaje-social'], null, { personas: 37, ondas: false }) === 1110, 'web: 37 personas maquillaje = 1110 min');
ok(oc.duracionBloqueo(smap['cejas'], null, { ondas: false, personas: 1 }) === 45, 'web: cejas mantiene 45 min');

// 9) Migracion SQL ASCII check
const sqlTxt = fs.readFileSync('/workspace/sql-tania/migracion-reservas-multipersona-2026-12-20.txt');
const nonAscii = [...sqlTxt].filter(b => b >= 128).length;
ok(nonAscii === 0, 'SQL copia /workspace/sql-tania/migracion-reservas-multipersona-2026-12-20.txt tiene 0 bytes no-ASCII');

console.log(fallos ? `FALLAS: ${fallos}` : 'TODO OK');
process.exit(fallos ? 1 : 0);
