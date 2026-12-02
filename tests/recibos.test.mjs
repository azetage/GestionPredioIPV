import test from 'node:test';
import assert from 'node:assert/strict';
import { validarCuota, hoy, crearServicio } from '../services/recibosService.js';

const cuota = {DNI_SOCIO:'12345678',PERIODO:'2025-01',FECHA_PAGO:'2025-01-10',IMPORTE:'3000,25',MEDIO_PAGO:'EFECTIVO'};
test('valida y normaliza el importe sin usar punto flotante', () => {
  assert.equal(validarCuota(cuota).IMPORTE,'3000.25');
  for (const v of ['0','0,00','-1','1.000,00','2,999','Infinity','', '1e3']) {
    assert.throws(()=>validarCuota({...cuota,IMPORTE:v}),{status:422});
  }
});
test('valida fecha real, fecha futura, mes y medio de pago', () => {
  for (const cambio of [{FECHA_PAGO:'2025-02-30'},{FECHA_PAGO:'2099-03-02'},{PERIODO:'2025-13'},{MEDIO_PAGO:'??'}]) {
    assert.throws(()=>validarCuota({...cuota,...cambio},'2025-03-02'),{status:422});
  }
  assert.equal(hoy(new Date('2025-03-03T01:00:00Z')),'2025-03-02');
});

// Adaptador en memoria: prueba el contrato de transacción y la lógica del servicio, no el dialecto MSSQL.
function entorno() {
  const estado = {mov:[], recibos:[]};
  const cumple = (r,w) => Object.entries(w).every(([k,v])=>r[k]===v);
  const actualizar = (tipo,datos,{where,transaction}) => {
    let n=0;
    for (const r of (transaction||estado)[tipo]) if(cumple(r,where)) {Object.assign(r,datos);n++;}
    return [n];
  };
  const db = {transaction:async f=>{const t=structuredClone(estado);const r=await f(t);Object.assign(estado,t);return r;}};
  const Socios = {findByPk:dni=>dni===cuota.DNI_SOCIO ? {DNI:dni,APE_NOM:'SOCIO DE PRUEBA'} : null};
  const Movimiento = {create:(d,{transaction:t})=>{const r={...d,ID_MOVIMIENTO:t.mov.length+1};t.mov.push(r);return r;},
    update:(...args)=>actualizar('mov',...args)};
  const Recibo = {create:(d,{transaction:t})=>{
    if(t.recibos.some(r=>r.DNI_SOCIO===d.DNI_SOCIO && r.PERIODO===d.PERIODO && r.ESTADO==='EMITIDO')) {
      const e=new Error(); e.name='SequelizeUniqueConstraintError';throw e;
    }
    const id=t.recibos.length+1;
    const r={...d,ID_RECIBO:id,NRO_RECIBO:String(id).padStart(8,'0'),FECHA_ENTREGA:null};t.recibos.push(r);return r;
  },findOne:({where})=>estado.recibos.find(r=>cumple(r,where)),
    findByPk:(id,{transaction:t})=>t.recibos.find(r=>r.ID_RECIBO===id),
    update:(...args)=>actualizar('recibos',...args)};
  return {s:crearServicio({db,Socios,Movimiento,Recibo}),estado};
}
test('emite recibo, vincula el ingreso y conserva nombre, importe y referencia',async()=>{
  const {s,estado}=entorno();const r=await s.emitir({...cuota,NRO_COMPROBANTE:'TR-91'},'caja1');
  assert.equal(estado.mov.length,1);assert.equal(r.ID_MOVIMIENTO,estado.mov[0].ID_MOVIMIENTO);
  assert.equal(estado.mov[0].TIPO,'INGRESO');assert.equal(estado.mov[0].MONTO,r.IMPORTE);
  assert.equal(r.NOMBRE_SOCIO,'SOCIO DE PRUEBA');assert.equal(r.NRO_COMPROBANTE,'TR-91');
});
test('el mismo período no crea otro ingreso',async()=>{
  const {s,estado}=entorno();await s.emitir(cuota,'caja1');
  await assert.rejects(()=>s.emitir(cuota,'caja1'),{status:409});
  assert.equal(estado.mov.length,1);assert.equal(estado.recibos.length,1);
});
test('no se cobra a un socio inexistente', async()=>{
  const {s,estado}=entorno();await assert.rejects(()=>s.emitir({...cuota,DNI_SOCIO:'87654321'},'caja'),{status:404});assert.equal(estado.mov.length,0);
});
test('una sola entrega por recibo y ninguna entrega tras anular',async()=>{
  const {s,estado}=entorno();await s.emitir(cuota,'caja');await s.entregar(1,'mesa');
  assert.equal(estado.recibos[0].ENTREGADO_POR,'mesa');
  await assert.rejects(()=>s.entregar(1,'otra'),{status:409});
  await s.anular(1,'Error de mes','caja');await assert.rejects(()=>s.entregar(1,'mesa'),{status:409});
  assert.equal(estado.recibos[0].ENTREGADO_POR,'mesa');
});
test('anular libera el período y el nuevo recibo no reutiliza número',async()=>{
  const {s,estado}=entorno();await s.emitir(cuota,'caja');
  await assert.rejects(()=>s.anular(1,' ','caja'),{status:422});
  await s.anular(1,'Importe incorrecto','caja');
  await assert.rejects(()=>s.anular(1,'Otra vez','caja'),{status:409});
  const nuevo=await s.emitir(cuota,'caja');
  assert.equal(nuevo.ID_RECIBO,2);assert.equal(estado.recibos[0].ESTADO,'ANULADO');
  assert.deepEqual(estado.mov.map(r=>r.ESTADO),[false,true]);
});
test('si falla la baja del ingreso, se revierte la anulación',async()=>{
  const {s,estado}=entorno();await s.emitir(cuota,'caja');estado.mov[0].ESTADO=false;
  await assert.rejects(()=>s.anular(1,'Revisión','caja'),{status:409});assert.equal(estado.recibos[0].ESTADO,'EMITIDO');
});
