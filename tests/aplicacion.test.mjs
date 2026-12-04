import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

test('flujo HTTP completo contra SQLite descartable', async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'predio-test-'));
 Object.assign(process.env,{DB_DIALECT:'sqlite',SQLITE_FILE:path.join(dir,'prueba.sqlite'),NODE_ENV:'test',SESSION_SECRET:randomBytes(48).toString('hex')});
 const {crearApp}=await import('../app.js'),{db}=await import('../config/db.js');
 const {Usuario}=await import('../models/Sistema.js'),{hashClave}=await import('../services/acceso.js');
 const {Movimiento,Socios}=await import('../models/asociaciones.js');
 const {default:Recibo}=await import('../models/Recibo.js');
 let server;
 try{
  await writeFile(process.env.SQLITE_FILE, '', {flag:'wx',mode:0o600});
  await db.sync();
  const clave=randomBytes(18).toString('hex');await Usuario.create({login:'prueba',hash:await hashClave(clave)});
  server=crearApp().listen(0,'127.0.0.1');
  await new Promise((a,b)=>{server.once('listening',a);server.once('error',b);});
  let cookie='',csrf='';
  async function visita(url,body,expected=200){
   const headers=cookie?{cookie}:{};
   const res=await fetch('http://127.0.0.1:'+server.address().port+url,{headers,redirect:'manual',
    ...(body?{method:'POST',body:new URLSearchParams({_csrf:csrf,...body})}:{})});
   const sc=res.headers.get('set-cookie');if(sc)cookie=sc.split(';')[0];
   const html=await res.text();assert.equal(res.status,expected,url+': '+html.slice(-1200));
   const m=html.match(/name="_csrf" value="([a-f0-9]{64})"/);if(m)csrf=m[1];return html;
  }
  const socio={DNI:'31234567',APE_NOM:'TITULAR DEMO',FEC_NAC:'1980-03-10',DOMICILIO:'Calle demo',TELEFONO:'000',
   CORREO:'titular@example.test',EST_CIVIL:'SOLTERO',LUGAR_DESEMP:'Prueba',SITUACION:'ACTIVO'};
  await visita('/recibos',null,303);await visita('/login');await visita('/login',{login:'prueba',clave},303);
  await visita('/socios');await visita('/socios/nuevo');await visita('/socios',socio,303);
  await visita('/socios/'+socio.DNI+'/editar');
  await visita('/socios/'+socio.DNI+'/editar',{...socio,DOMICILIO:'Nuevo domicilio'},303);
  const grupo='/socios/'+socio.DNI+'/familiares';
  assert.match(await visita(grupo),/0 de 4/);
  for(let i=1;i<=5;i++)await visita(grupo,{DNI_FAM:'4123456'+i,APE_NOM:'Familiar '+i,FEC_NAC:'2010-01-01',PARENTESCO:'HIJO'},i<5?303:422);
  await visita(grupo+'/41234561/editar');await visita(grupo+'/41234561/eliminar',{},303);
  assert.match(await visita(grupo),/3 de 4/);await visita('/socios/'+socio.DNI);
  const pago={DNI_SOCIO:socio.DNI,IMPORTE:'12500,50',PERIODO:'2025-01',FECHA_PAGO:'2025-01-15',MEDIO_PAGO:'EFECTIVO'};
  await visita('/recibos/nuevo?dni='+socio.DNI);
  await visita('/recibos',pago,303);await visita('/recibos',pago,409);
  const r=await Recibo.findOne();assert.equal(await Movimiento.count(),1);
  const link='/recibos/'+r.ID_RECIBO;
  assert.match(await visita(link),/00000001/);await visita(link+'/entregar',{},303);assert.match(await visita(link),/Entrega registrada/);
  await visita('/movimientos/'+r.ID_MOVIMIENTO+'/editar',null,409);
  await visita('/movimientos/'+r.ID_MOVIMIENTO+'/eliminar',{},409);
  assert.match(await visita('/movimientos'),/12.500,50/);
  await visita(link+'/anular',{motivo:'Prueba'},303);assert.match(await visita(link),/Sin efecto/);
  assert.equal(await Movimiento.count({where:{ESTADO:true}}),0);await visita('/recibos?dni='+socio.DNI);
  const m={FECHA:'2025-01-15',TIPO:'EGRESO',MONTO:'500,50',CONCEPTO:'Pintura',CATEGORIA:'MANTENIMIENTO'};
  await visita('/movimientos/nuevo');await visita('/movimientos',{...m,CATEGORIA:'CUOTA SOCIAL'},409);
  await visita('/movimientos',m,303);const eg=await Movimiento.findOne({where:{TIPO:'EGRESO'}});
  await visita('/movimientos/'+eg.ID_MOVIMIENTO+'/editar');await visita('/movimientos/'+eg.ID_MOVIMIENTO+'/editar',{...m,MONTO:'850'},303);
  assert.match(await visita('/movimientos?tipo=EGRESO'),/850,00/);
  await visita('/movimientos/'+eg.ID_MOVIMIENTO+'/eliminar',{_csrf:'no'},403);
  await visita('/movimientos/'+eg.ID_MOVIMIENTO+'/eliminar',{},303);
  // Ingresos generales y de socios producen un solo comprobante y no duplican caja.
  const ingreso={FECHA:'2025-01-15',TIPO:'INGRESO',MONTO:'1500',CONCEPTO:'Alquiler',CATEGORIA:'ALQUILER'};
  await visita('/movimientos',ingreso,422);
  await visita('/movimientos',{...ingreso,NOMBRE_PAGADOR:'María Ejemplo'},303);
  const general=await Recibo.findOne({where:{NOMBRE_SOCIO:'María Ejemplo'}});
  assert.ok(general);assert.equal(general.PERIODO,null);assert.equal(general.DNI_SOCIO,null);
  assert.match(await visita('/recibos/'+general.ID_RECIBO),/María Ejemplo/);
  await visita('/movimientos',{...ingreso,DNI_SOCIO:socio.DNI},303);
  const asociado=await Recibo.findOne({where:{DNI_SOCIO:socio.DNI,PERIODO:null}});
  assert.ok(asociado);assert.equal(asociado.NOMBRE_SOCIO,socio.APE_NOM);
  const anterior=await Movimiento.create({...ingreso,MONTO:'100',ESTADO:true,USUARIO:'prueba'});
  await visita('/movimientos/'+anterior.ID_MOVIMIENTO+'/recibo',{NOMBRE_PAGADOR:'Persona anterior'},303);
  await visita('/movimientos/'+anterior.ID_MOVIMIENTO+'/recibo',{NOMBRE_PAGADOR:'Otra persona'},303);
  assert.equal(await Recibo.count({where:{ID_MOVIMIENTO:anterior.ID_MOVIMIENTO}}),1);
  assert.equal((await Recibo.findOne({where:{ID_MOVIMIENTO:anterior.ID_MOVIMIENTO}})).NOMBRE_SOCIO,'Persona anterior');
  await visita('/movimientos/'+general.ID_MOVIMIENTO+'/editar',null,409);
  await visita('/recibos/'+general.ID_RECIBO+'/anular',{motivo:'Error'},303);
  assert.equal((await Movimiento.findByPk(general.ID_MOVIMIENTO)).ESTADO,false);
  await visita('/socios/'+socio.DNI+'/eliminar',{},303);assert.equal((await Socios.findByPk(socio.DNI)).ESTADO,false);
  await visita('/recibos',{...pago,PERIODO:'2025-02'},404);await visita(link);
  await visita('/salir',{},303);await visita('/movimientos',null,303);
 }finally{
  if(server)await new Promise(r=>server.close(r));
  await db.close();await rm(dir,{recursive:true,force:true});
 }
});
