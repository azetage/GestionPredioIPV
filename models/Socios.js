import { DataTypes as T } from '../config/sequelize.js';
import {db} from '../config/db.js';
const cadena = n => ({type:T.STRING(n),allowNull:false,validate:{notEmpty:true,len:[1,n]}});
export default db.define('Socios',{
  DNI:{type:T.BIGINT,primaryKey:true,allowNull:false},
  APE_NOM:cadena(150),FEC_NAC:{type:T.DATEONLY,allowNull:false},DOMICILIO:cadena(200),
  TELEFONO:cadena(30),CORREO:{...cadena(150),validate:{isEmail:true,len:[1,150]}},EST_CIVIL:cadena(30),
  LUGAR_DESEMP:cadena(150),SITUACION:cadena(50),ESTADO:{type:T.BOOLEAN,allowNull:false,defaultValue:true}
},{tableName:'Socios',timestamps:false});
