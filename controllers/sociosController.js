import { Op } from '../config/sequelize.js';
import {db} from '../config/db.js';
import {Socios,GrupoFamiliar} from '../models/asociaciones.js';
import {campo,dni,fecha,texto,Aviso} from '../services/web.js';

const familia='/familiares';
export const camposSocio = [
 ['DNI','DNI','text',11],['APE_NOM','Apellido y nombre','text',150],['FEC_NAC','Fecha de nacimiento','date'],
 ['DOMICILIO','Domicilio','text',200],['TELEFONO','Teléfono','tel',30],['CORREO','Correo electrónico','email',150],
 ['EST_CIVIL','Estado civil','text',30],['LUGAR_DESEMP','Lugar de desempeño','text',150],['SITUACION','Situación laboral','text',50]
];
export const camposFam=[['DNI_FAM','DNI del familiar','text',11],camposSocio[1],camposSocio[2],
 ['DOMICILIO','Domicilio (si queda vacío se usa el del titular)','text',200],['PARENTESCO','Parentesco','text',50]];
function datos(body,campos,id,dom=''){
 const d={};
 for(const [k,n,,l] of campos){
   const s=texto(body[k]);
   if(k==='DNI'||k==='DNI_FAM') d[k]=dni(id||s);
   else if(k==='FEC_NAC')d[k]=fecha(s);
   else d[k]=campo(s||(k==='DOMICILIO'?dom:''),l,n);
 }
 if(d.CORREO && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.CORREO))throw new Aviso('Revisá el correo electrónico.');
 return d;
}
export async function titular(id,opts={}){const s=await Socios.findOne({...opts,where:{DNI:dni(id),ESTADO:true}});if(!s)throw new Aviso('Socio no encontrado o dado de baja.',404);return s;}
const base=s=>'/socios/'+s.DNI;
const familiares=s=>GrupoFamiliar.findAll({where:{DNI_TIT:s.DNI,ESTADO:true},order:[['APE_NOM','ASC']]});
async function familiar(s,id){
 const f=await GrupoFamiliar.findOne({where:{DNI_TIT:s.DNI,DNI_FAM:dni(id),ESTADO:true}});
 if(!f)throw new Aviso('No se encontró el integrante.',404);return f;
}
export async function listar(req,res){
 const q=texto(req.query.buscar),where={ESTADO:true};
 if(q)where[Op.or]=[{APE_NOM:{[Op.like]:'%'+q+'%'}},...(/^\d{7,11}$/.test(q)?[{DNI:q}]:[])];
 return res.render('socios/index',{titulo:'Socios',socios:await Socios.findAll({where,order:[['APE_NOM','ASC']]}),q});
}
function form(res,titulo,campos,d,accion,editando=false,error='',status=200){
 return res.status(status).render('socios/form',{titulo,campos,d,accion,editando,error});
}
const esperable=e=>e instanceof Aviso || ['SequelizeValidationError','SequelizeUniqueConstraintError'].includes(e.name);
const detalleError=e=>e instanceof Aviso?e.message:e.name==='SequelizeUniqueConstraintError'?'DNI ya registrado o cupo ocupado. Actualizá el grupo antes de reintentar.':'Revisá los valores ingresados.';
export const nuevo=(req,res)=>form(res,'Registrar socio',camposSocio,{},'/socios');
export async function guardar(req,res){
 try{const s=await Socios.create(datos(req.body,camposSocio));return res.redirect(303,base(s)+familia);}
 catch(e){if(!esperable(e))throw e;return form(res,'Registrar socio',camposSocio,req.body,'/socios',false,detalleError(e),422);}
}
export async function ver(req,res){
 const s=await titular(req.params.dni);return res.render('socios/detalle',{titulo:s.APE_NOM,s,campos:camposSocio,lista:await familiares(s)});
}
export async function editar(req,res){
 const s=await titular(req.params.dni),a=base(s)+'/editar',t='Modificar socio';
 if(req.method==='GET')return form(res,t,camposSocio,s,a,true);
 try{const {DNI,...d}=datos(req.body,camposSocio,String(s.DNI));await s.update(d);return res.redirect(303,base(s));}
 catch(e){if(!esperable(e))throw e;return form(res,t,camposSocio,{...req.body,DNI:s.DNI},a,true,detalleError(e),422);}
}
export async function baja(req,res){
 const s=await titular(req.params.dni);await s.update({ESTADO:false});return res.redirect(303,'/socios');
}
export async function grupo(req,res){
 const s=await titular(req.params.dni);
 return res.render('socios/familia',{titulo:'Grupo familiar',s,lista:await familiares(s),campos:camposFam,d:{},error:''});
}
export async function agregar(req,res){
 const s=await titular(req.params.dni);
 try {
   const d=datos(req.body,camposFam,null,s.DOMICILIO);
   if(d.DNI_FAM===String(s.DNI))throw new Aviso('El familiar no puede ser el titular.');
   await db.transaction(async transaction=>{
     const lista=await GrupoFamiliar.findAll({where:{DNI_TIT:s.DNI,ESTADO:true},transaction});
     const cupo=[1,2,3,4].find(n=>!lista.some(f=>f.CUPO===n));
     if(!cupo)throw new Aviso('El titular ya tiene cuatro familiares activos.');
     const anterior=await GrupoFamiliar.findOne({where:{DNI_TIT:s.DNI,DNI_FAM:d.DNI_FAM},transaction});
     if(anterior?.ESTADO)throw new Aviso('Este familiar ya está activo.');
     const valores={...d,DNI_TIT:s.DNI,CUPO:cupo,ESTADO:true};
     if(anterior)await anterior.update(valores,{transaction});else await GrupoFamiliar.create(valores,{transaction});
   });
   return res.redirect(303,base(s)+familia);
 }catch(e){if(!esperable(e))throw e;return res.status(422).render('socios/familia',{titulo:'Grupo familiar',s,lista:await familiares(s),campos:camposFam,d:req.body,error:detalleError(e)});}
}
export async function editarFam(req,res){
 const s=await titular(req.params.dni),f=await familiar(s,req.params.fam),a=base(s)+familia+'/'+f.DNI_FAM+'/editar';
 if(req.method==='GET')return form(res,'Modificar familiar',camposFam,f,a,true);
 try {const {DNI_FAM,...d}=datos(req.body,camposFam,String(f.DNI_FAM),s.DOMICILIO);await f.update(d);return res.redirect(303,base(s)+familia);}
 catch(e){if(!esperable(e))throw e;return form(res,'Modificar familiar',camposFam,{...req.body,DNI_FAM:f.DNI_FAM},a,true,detalleError(e),422);}
}
export async function bajaFam(req,res){
 const s=await titular(req.params.dni),f=await familiar(s,req.params.fam);await f.update({ESTADO:false});return res.redirect(303,base(s)+familia);
}
