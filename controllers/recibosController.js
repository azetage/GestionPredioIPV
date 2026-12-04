import { db } from '../config/db.js';
import { Socios, Movimiento, Recibo } from '../models/asociacionesRecibos.js';
import { crearServicio, ErrorRecibo, medios, hoy, zona } from '../services/recibosService.js';

const servicio = crearServicio({db, Socios, Movimiento, Recibo});
const base = '/recibos';
const qs = v => typeof v === 'string' ? v.trim() : '';
const moneda = new Intl.NumberFormat('es-AR', {style:'currency', currency:'ARS'});
const fechaHora = new Intl.DateTimeFormat('es-AR', {dateStyle:'short', timeStyle:'short', timeZone:zona});
const cargarSocios = () => Socios.findAll({where:{ESTADO:true},attributes:['DNI','APE_NOM'], order:[['APE_NOM','ASC'],['DNI','ASC']], raw:true});
const nuevaVista = async (res, datos, error = '', status = 200) => res.status(status).render('recibos/nuevo',
  {titulo:'Cobrar cuota', socios:await cargarSocios(), datos, medios, error, hoy:hoy()});

export async function nuevo(req, res) {
  const fecha = hoy();
  return nuevaVista(res, { DNI_SOCIO:qs(req.query.dni), FECHA_PAGO:fecha, PERIODO:fecha.slice(0,7) });
}
export async function guardar(req, res) {
  try {
    const r = await servicio.emitir(req.body, res.locals.operadorCaja);
    return res.redirect(303, base + '/' + r.ID_RECIBO);
  } catch (e) {
    if (e instanceof ErrorRecibo) return nuevaVista(res, req.body, e.message, e.status);
    throw e;
  }
}
export async function listar(req, res) {
  const dni = qs(req.query.dni), periodo = qs(req.query.periodo);
  if (dni && !/^\d{7,11}$/.test(dni)) throw new ErrorRecibo(400,'Filtro DNI inválido.');
  if (periodo && !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(periodo)) throw new ErrorRecibo(400,'Período inválido.');
  const pag = Number(req.query.pag || 1);
  if (!Number.isInteger(pag) || pag < 1 || pag > 1000000) throw new ErrorRecibo(400,'Página inválida.');
  const where = {};
  if (dni) where.DNI_SOCIO = dni;
  if (periodo) where.PERIODO = periodo;
  const tam = 30;
  const {count,rows} = await Recibo.findAndCountAll({where, order:[['ID_RECIBO','DESC']], offset:(pag-1)*tam, limit:tam});
  const url = n => base + '?' + new URLSearchParams({dni, periodo, pag:String(n)});
  return res.render('recibos/index',{titulo:'Recibos de ingresos',recibos:rows,dni,periodo,moneda,
    anterior:pag>1 ? url(pag-1) : null, siguiente:pag*tam<count ? url(pag+1) : null});
}
export async function ver(req,res) {
  const r = await Recibo.findByPk(req.params.id);
  if (!r) throw new ErrorRecibo(404,'Recibo no encontrado.');
  return res.render('recibos/ver',{titulo:'Recibo '+r.NRO_RECIBO,r,moneda,fechaHora});
}
export async function anular(req,res) {
  await servicio.anular(req.params.id, req.body?.motivo, res.locals.operadorCaja);
  return res.redirect(303,base+'/'+req.params.id);
}
export async function entregar(req,res) {
  await servicio.entregar(req.params.id, res.locals.operadorCaja);
  return res.redirect(303,base+'/'+req.params.id);
}
