import { Router } from 'express';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { nuevo, guardar, listar, ver, anular, entregar } from '../controllers/recibosController.js';
import { ErrorRecibo } from '../services/recibosService.js';

const router = Router();
const ruta = fn => (req,res,next) => Promise.resolve(fn(req,res)).catch(next);
router.use((req,res,next) => {
  res.set('Cache-Control','no-store');
  // Si ya tenés autorización de caja, adaptá esta comprobación a tu middleware.
  const u = req.session?.usuario;
  const operador = typeof u === 'string' ? u : (u?.nombre || u?.username || (u?.id != null ? String(u.id) : ''));
  if (typeof operador !== 'string' || !operador.trim()) return res.status(401).send('Iniciá sesión con un usuario de caja.');
  const permisos = u?.permisos ?? req.session.permisos;
  if (!Array.isArray(permisos) || !permisos.includes('caja:operar')) return res.status(403).send('Tu usuario no tiene permiso de caja.');
  res.locals.operadorCaja = operador.trim().slice(0,100);
  req.session.csrfRecibos ??= randomBytes(32).toString('hex');
  res.locals.csrfRecibos = req.session.csrfRecibos;
  if (req.method === 'POST') {
    const token = req.body?._csrf;
    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token) ||
        !timingSafeEqual(Buffer.from(token), Buffer.from(req.session.csrfRecibos)))
      return res.status(403).send('Formulario vencido. Volvé a abrir la pantalla.');
  }
  next();
});
router.param('id', (req,res,next,v) => {
  if (!/^[1-9]\d{0,9}$/.test(v) || Number(v) > 2147483647) return res.status(404).send('Recibo no encontrado.');
  next();
});
router.get('/', ruta(listar));
router.get('/nuevo', ruta(nuevo));
router.post('/', ruta(guardar));
router.get('/:id', ruta(ver));
router.post('/:id/entregar', ruta(entregar));
router.post('/:id/anular', ruta(anular));
router.use((err,req,res,next) => {
  if (res.headersSent) return next(err);
  if (err instanceof ErrorRecibo) return res.status(err.status).render('recibos/aviso',{titulo:'Recibos',aviso:err.message, destino:'/recibos',boton:'Ver recibos'});
  console.error('Recibos:', err.name);
  return res.status(500).send('No pudimos completar la operación. Consultá el listado antes de reintentar.');
});
export default router;
