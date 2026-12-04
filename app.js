import 'dotenv/config';
import express from 'express';
import session from 'express-session';
import {rateLimit} from 'express-rate-limit';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {AlmacenSesiones,verifica,hashClave} from './services/acceso.js';
import {Usuario} from './models/Sistema.js';
import {Aviso,ruta,texto} from './services/web.js';
import socios from './routes/sociosRoutes.js';
import movimientos from './routes/movimientosRoutes.js';
import proteccion from './routes/proteccionMovimientosCuotas.js';
import recibos from './routes/recibosRoutes.js';

export function crearApp(){
 const app=express(),secret=process.env.SESSION_SECRET||'';
 if(secret.length<32)throw new Error('Falta SESSION_SECRET. Ejecutá npm run preparar.');
 const prod=process.env.NODE_ENV==='production';
 if(process.env.TRUST_PROXY==='1')app.set('trust proxy',1);
 app.disable('x-powered-by');
 app.set('view engine','pug');app.set('views',fileURLToPath(new URL('./views/',import.meta.url)));
 const carpeta=p=>fileURLToPath(new URL(p,import.meta.url));
 app.use('/estilos',express.static(carpeta('./public/')));
 app.use('/bootstrap',express.static(carpeta('./node_modules/bootstrap/dist/css/')));
 app.use(express.urlencoded({extended:false,limit:'24kb',parameterLimit:40}));
 const store=new AlmacenSesiones();app.locals.almacen=store;
 app.use(session({name:'predio.sid',secret,store,resave:false,saveUninitialized:false,
   cookie:{httpOnly:true,sameSite:'lax',secure:prod,maxAge:3600000}}));
 app.use(express.static('public'));
 app.use((req,res,next)=>{
   res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin'});
   res.locals.usuario=req.session.usuario;req.session.csrfRecibos??=randomBytes(32).toString('hex');
   res.locals.csrfRecibos=req.session.csrfRecibos;
   if(req.method==='POST'){const v=req.body?._csrf;
     if(typeof v!=='string'||!/^[0-9a-f]{64}$/.test(v)||!timingSafeEqual(Buffer.from(v),Buffer.from(req.session.csrfRecibos)))return res.status(403).render('aviso',{titulo:'Formulario vencido',aviso:'Volvé a abrir la página antes de enviar.'});}
   return next();
 });
 const falso=hashClave(randomBytes(24).toString('hex'));
 app.get('/login',(req,res)=>res.render('login',{titulo:'Ingresar',error:''}));
 app.post('/login',rateLimit({windowMs:15*60000,limit:30,skipSuccessfulRequests:true,standardHeaders:'draft-7',legacyHeaders:false,message:'Demasiados intentos. Esperá 15 minutos.'}),ruta(async(req,res)=>{
   const u=await Usuario.findByPk(texto(req.body.login).slice(0,64));
   const ok=await verifica(texto(req.body.clave).slice(0,256),u?.hash||await falso);
   if(!ok||!u)return res.status(401).render('login',{titulo:'Ingresar',error:'Usuario o contraseña incorrectos.'});
   await new Promise((a,b)=>req.session.regenerate(e=>e?b(e):a()));
   req.session.usuario={nombre:u.login,permisos:['caja:operar']};
   await new Promise((a,b)=>req.session.save(e=>e?b(e):a()));
   res.redirect(303,'/socios');
 }));
 app.use((req,res,next)=>req.session.usuario?next():res.redirect(303,'/login'));
 app.post('/salir',ruta(async(req,res)=>{await new Promise((a,b)=>req.session.destroy(e=>e?b(e):a()));res.clearCookie('predio.sid');res.redirect(303,'/login');}));
 app.get('/',(req,res)=>res.redirect('/socios'));
 app.use('/socios',socios);app.use('/movimientos',proteccion,movimientos);app.use('/recibos',recibos);
 app.use((req,res)=>res.status(404).render('aviso',{titulo:'Página no encontrada',aviso:'La dirección solicitada no existe.'}));
 app.use((err,req,res,next)=>{
   if(res.headersSent)return next(err);
   if(err instanceof Aviso)return res.status(err.status).render('aviso',{titulo:'Revisá la operación',aviso:err.message});
   console.error('Operación fallida:',err.name);res.status(500).render('aviso',{titulo:'No se pudo completar',aviso:'Consultá el listado antes de reintentar.'});
 });
 return app;
}
