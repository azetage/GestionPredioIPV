import {Router} from 'express';
import * as c from '../controllers/sociosController.js';
import {ruta} from '../services/web.js';
const r=Router();
r.get('/',ruta(c.listar));r.get('/nuevo',ruta(c.nuevo));r.post('/',ruta(c.guardar));
r.get('/:dni',ruta(c.ver));r.get('/:dni/editar',ruta(c.editar));r.post('/:dni/editar',ruta(c.editar));r.post('/:dni/eliminar',ruta(c.baja));
r.get('/:dni/familiares',ruta(c.grupo));r.post('/:dni/familiares',ruta(c.agregar));
r.get('/:dni/familiares/:fam/editar',ruta(c.editarFam));r.post('/:dni/familiares/:fam/editar',ruta(c.editarFam));r.post('/:dni/familiares/:fam/eliminar',ruta(c.bajaFam));
export default r;
