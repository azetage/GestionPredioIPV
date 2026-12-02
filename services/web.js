import {hoy} from './recibosService.js';
export const ruta=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res)).catch(next);
export class Aviso extends Error {constructor(msg,status=422){super(msg);this.status=status;}}
export const texto=v=>typeof v==='string'?v.trim():'';
export function campo(v,n,etiqueta,obligatorio=true){
 const s=texto(v);if((obligatorio&&!s)||s.length>n)throw new Aviso('Revisá el campo '+etiqueta+' (máximo '+n+' caracteres).');return s;
}
export function dni(v){const d=texto(v);if(!/^[1-9]\d{6,10}$/.test(d))throw new Aviso('El DNI debe tener de 7 a 11 dígitos, sin puntos ni ceros iniciales.');return d;}
export function fecha(v){
 const d=texto(v),t=new Date(d+'T12:00:00Z');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||isNaN(t.getTime())||t.toISOString().slice(0,10)!==d||d>hoy())throw new Aviso('Ingresá una fecha válida que no sea futura.');return d;
}
export function importe(v){
 const s=texto(v).replace(',','.');
 if(!/^\d{1,10}(\.\d{1,2})?$/.test(s)||!/[1-9]/.test(s))throw new Aviso('El importe debe ser positivo, sin separadores de miles y con hasta dos decimales.');return s;
}
export const centavos=v=>{const [n,c='']=String(v).split('.');return BigInt(n)*100n+BigInt(c.padEnd(2,'0'));};
export function pesosCent(c){
 const a=c<0n?-c:c;
 return (c<0n?'-':'')+'$ '+(a/100n).toLocaleString('es-AR')+','+(a%100n).toString().padStart(2,'0');
}
