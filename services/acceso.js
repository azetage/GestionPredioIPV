import {randomBytes,scrypt as derivar,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import session from 'express-session';
import { Op } from '../config/sequelize.js';
import {Sesion} from '../models/Sistema.js';
const scrypt=promisify(derivar);
export async function hashClave(clave,sal=randomBytes(16).toString('hex')){
  return sal+':'+(await scrypt(clave,sal,64)).toString('hex');
}
export async function verifica(clave,hash){
  const calculado=await hashClave(clave,hash.split(':')[0]);
  const a=Buffer.from(calculado),b=Buffer.from(hash);return a.length===b.length && timingSafeEqual(a,b);
}
export class AlmacenSesiones extends session.Store {
  get(sid,cb){Sesion.findOne({where:{sid,vence:{[Op.gt]:new Date()}}}).then(r=>r?JSON.parse(r.datos):null).then(s=>cb(null,s),cb);}
  set(sid,s,cb=()=>{}){const vals={sid,datos:JSON.stringify(s),vence:new Date(s.cookie.expires || Date.now()+3600000)};
    Sesion.findByPk(sid).then(r=>r?r.update(vals):Sesion.create(vals)).then(()=>cb(null),cb);}
  destroy(sid,cb=()=>{}){Sesion.destroy({where:{sid}}).then(()=>cb(null),cb);}
  purgar(){return Sesion.destroy({where:{vence:{[Op.lt]:new Date()}}});}
}
