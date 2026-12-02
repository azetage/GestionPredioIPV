import { DataTypes as T } from '../config/sequelize.js';
import {db} from '../config/db.js';
export default db.define('Movimiento',{
 ID_MOVIMIENTO:{type:T.INTEGER,primaryKey:true,autoIncrement:true},DNI_SOCIO:{type:T.BIGINT,allowNull:true},
 FECHA:{type:T.DATEONLY,allowNull:false},TIPO:{type:T.STRING(10),allowNull:false,validate:{isIn:[['INGRESO','EGRESO']]}},
 CATEGORIA:{type:T.STRING(100),allowNull:false},CONCEPTO:{type:T.STRING(250),allowNull:false},
 MONTO:{type:T.DECIMAL(18,2),allowNull:false,validate:{min:0.01}},
 MEDIO_PAGO:T.STRING(50),NRO_COMPROBANTE:T.STRING(100),OBSERVACIONES:T.STRING(500),USUARIO:T.STRING(100),
 ESTADO:{type:T.BOOLEAN,allowNull:false,defaultValue:true}
},{tableName:'Movimientos',timestamps:true,createdAt:'FECHA_CREACION',updatedAt:'FECHA_MODIFICACION'});
