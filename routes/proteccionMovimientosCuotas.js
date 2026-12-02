// Montar ANTES del router actual de movimientos. No reemplaza sus endpoints.
import { Router } from 'express';
import Recibo from '../models/Recibo.js';
const router = Router();
const cuota = v => typeof v === 'string' && v.trim().toUpperCase() === 'CUOTA SOCIAL';
const aviso = (res,texto,destino,boton) => res.status(409).render('recibos/aviso',{titulo:'Caja',aviso:texto,destino,boton});
const altaCuota = (req,res,next) => cuota(req.body?.CATEGORIA)
  ? aviso(res,'No se guardó el movimiento. Registrá la cuota desde Cobrar cuota para emitir su recibo y contabilizar el ingreso una sola vez.','/recibos/nuevo','Cobrar cuota')
  : next();
async function proteger(req,res,next) {
  try {
    if (!/^[1-9]\d{0,9}$/.test(req.params.id) || Number(req.params.id)>2147483647) return res.status(404).send('Movimiento no encontrado.');
    const r = await Recibo.findOne({where:{ID_MOVIMIENTO:req.params.id},attributes:['ID_RECIBO']});
    if (r) return aviso(res,'Este movimiento pertenece a un recibo. Para corregirlo, anulá el recibo y emití uno nuevo.','/recibos/'+r.ID_RECIBO,'Ver recibo');
    return next();
  } catch (e) { return next(e); }
}
router.post('/', altaCuota);
router.get('/:id/editar', proteger);
router.post('/:id/editar', proteger, altaCuota);
router.post('/:id/eliminar', proteger);
export default router;
