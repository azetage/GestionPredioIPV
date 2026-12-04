import { Op } from '../config/sequelize.js';
import {Movimiento,Socios,Recibo} from '../models/asociacionesRecibos.js';
import {campo,fecha,importe,dni,texto,Aviso,centavos,pesosCent} from '../services/web.js';
import {hoy,medios,crearServicio,ErrorRecibo} from '../services/recibosService.js';
import {db} from '../config/db.js';
const servicio=crearServicio({db,Socios,Movimiento,Recibo});

const buscar=async id=>{const m=await Movimiento.findOne({where:{ID_MOVIMIENTO:id,ESTADO:true}});if(!m)throw new Aviso('Movimiento no encontrado.',404);return m;};
const formulario=async (res,d,a,error='',status=200)=>res.status(status).render('movimientos/form',{titulo:d.ID_MOVIMIENTO?'Editar movimiento':'Registrar movimiento',d,a,error,medios,
 socios:await Socios.findAll({where:d.DNI_SOCIO && /^\d{7,11}$/.test(String(d.DNI_SOCIO))?{[Op.or]:[{ESTADO:true},{DNI:d.DNI_SOCIO}]}:{ESTADO:true},attributes:['DNI','APE_NOM'],order:[['APE_NOM','ASC']]})});
export async function listar(req,res){
 const q=texto(req.query.buscar),tipo=texto(req.query.tipo),desde=texto(req.query.desde),hasta=texto(req.query.hasta);
 const where={ESTADO:true};
 if(tipo){if(!['INGRESO','EGRESO'].includes(tipo))throw new Aviso('Tipo inválido.');where.TIPO=tipo;}
 if(desde||hasta){where.FECHA={};if(desde)where.FECHA[Op.gte]=fecha(desde);if(hasta)where.FECHA[Op.lte]=fecha(hasta);if(desde&&hasta&&desde>hasta)throw new Aviso('Revisá el rango de fechas.');}
 if(q)where[Op.or]=['CONCEPTO','CATEGORIA','NRO_COMPROBANTE'].map(k=>({[k]:{[Op.like]:'%'+q+'%'}}));
 const lista=await Movimiento.findAll({where,include:[{model:Socios,as:'socio',attributes:['APE_NOM']},{model:Recibo,as:'recibo',attributes:['ID_RECIBO']}],order:[['FECHA','DESC'],['ID_MOVIMIENTO','DESC']]});
 let ing=0n,eg=0n;for(const m of lista){if(m.TIPO==='INGRESO')ing+=centavos(m.MONTO);else eg+=centavos(m.MONTO);}
 return res.render('movimientos/index',{titulo:'Caja',lista,q,tipo,desde,hasta,ing:pesosCent(ing),eg:pesosCent(eg),saldo:pesosCent(ing-eg)});
}
export const nuevo=(req,res)=>formulario(res,{FECHA:hoy()},'/movimientos');
export async function editar(req,res){const m=await buscar(req.params.id);return formulario(res,m,'/movimientos/'+m.ID_MOVIMIENTO+'/editar');}
export async function guardar(req,res){
 const b=req.body,m=req.params.id?await buscar(req.params.id):null;
 try{
  const d={FECHA:fecha(b.FECHA),MONTO:importe(b.MONTO),TIPO:texto(b.TIPO),CATEGORIA:campo(b.CATEGORIA,100,'Categoría').toUpperCase(),
   CONCEPTO:campo(b.CONCEPTO,250,'Concepto'),DNI_SOCIO:texto(b.DNI_SOCIO)?dni(b.DNI_SOCIO):null,
   MEDIO_PAGO:campo(b.MEDIO_PAGO,50,'Medio',false)||null,NRO_COMPROBANTE:campo(b.NRO_COMPROBANTE,100,'Comprobante',false)||null,
   OBSERVACIONES:campo(b.OBSERVACIONES,500,'Observaciones',false)||null,USUARIO:req.session.usuario.nombre};
  if(!['INGRESO','EGRESO'].includes(d.TIPO))throw new Aviso('Elegí ingreso o egreso.');
  if(d.DNI_SOCIO){const s=await Socios.findByPk(d.DNI_SOCIO);if(!s||(!s.ESTADO&&String(m?.DNI_SOCIO)!==d.DNI_SOCIO))throw new Aviso('Socio inexistente o inactivo.');}
  {
   const recibo = await db.transaction(async transaction => {
    const mov = m ? await m.update(d,{transaction}) : await Movimiento.create(d,{transaction});
    return d.TIPO === 'INGRESO' ? servicio.reciboDeMovimiento(mov,req.session.usuario.nombre,transaction,b.NOMBRE_PAGADOR) : null;
   });
   if(recibo) return res.redirect(303,'/recibos/'+recibo.ID_RECIBO);
  }
  return res.redirect(303,'/movimientos');
 }catch(e){if(!(e instanceof Aviso) && !(e instanceof ErrorRecibo))throw e;return formulario(res,{...b,ID_MOVIMIENTO:m?.ID_MOVIMIENTO},m?'/movimientos/'+m.ID_MOVIMIENTO+'/editar':'/movimientos',e.message,422);}
}
export async function baja(req,res){const m=await buscar(req.params.id);await m.update({ESTADO:false,USUARIO:req.session.usuario.nombre});return res.redirect(303,'/movimientos');}

export async function emitirRecibo(req,res){
 try {const r=await servicio.emitirIngresoExistente(req.params.id,req.session.usuario.nombre,req.body.NOMBRE_PAGADOR);return res.redirect(303,'/recibos/'+r.ID_RECIBO);}
 catch(e){if(e instanceof ErrorRecibo)throw new Aviso(e.message,e.status);throw e;}
}
