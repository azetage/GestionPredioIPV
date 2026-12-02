// Ejecutar ya integrado en tu proyecto, donde está instalado Pug y existe views/layout.pug.
import test from 'node:test';
import assert from 'node:assert/strict';
import pug from 'pug';
import {fileURLToPath} from 'node:url';
const render=(vista,locals)=>pug.renderFile(fileURLToPath(new URL('../views/recibos/'+vista+'.pug',import.meta.url)),{titulo:'Prueba',csrfRecibos:'test',...locals});
const r={ID_RECIBO:25,NRO_RECIBO:'00000025',ESTADO:'EMITIDO',FECHA_EMISION:new Date(),FECHA_PAGO:'2025-03-11',PERIODO:'2025-03',DNI_SOCIO:'12345678',NOMBRE_SOCIO:'Prueba <A>',IMPORTE:'12300.25',MEDIO_PAGO:'EFECTIVO'};
const moneda=new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS'}),fechaHora=new Intl.DateTimeFormat('es-AR');
test('cobro, listado y avisos',()=>{
  assert.match(render('nuevo',{datos:{},medios:['EFECTIVO'],socios:[{DNI:'12345678',APE_NOM:'Prueba'}],error:'',hoy:'2025-03-11'}),/name="PERIODO"/);
  assert.match(render('index',{recibos:[r],dni:'',periodo:'',moneda,anterior:null,siguiente:null}),/00000025/);
  assert.match(render('aviso',{aviso:'Ya registrado',destino:'/recibos',boton:'Volver'}),/Ya registrado/);
});
test('recibo vigente y anulado; datos de texto escapados',()=>{
  const html=render('ver',{r,moneda,fechaHora});
  assert.match(html,/\/recibos\/25\/entregar/);assert.match(html,/Prueba &lt;A&gt;/);
  const anulado=render('ver',{r:{...r,ESTADO:'ANULADO',FECHA_ANULACION:new Date()},moneda,fechaHora});
  assert.match(anulado,/Sin efecto/);assert.doesNotMatch(anulado,/action="\/recibos\/25\/entregar"/);
});
