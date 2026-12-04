import {Router} from 'express';
import * as c from '../controllers/movimientosController.js';
import {ruta} from '../services/web.js';
const r=Router();
r.get('/',ruta(c.listar));r.get('/nuevo',ruta(c.nuevo));r.post('/',ruta(c.guardar));
r.post('/:id/recibo',ruta(c.emitirRecibo));
r.get('/:id/editar',ruta(c.editar));r.post('/:id/editar',ruta(c.guardar));r.post('/:id/eliminar',ruta(c.baja));
export default r;
