import { DataTypes as T } from '../config/sequelize.js';
import {db} from '../config/db.js';
const modelo=(nombre,campos)=>db.define(nombre,campos,{tableName:nombre,timestamps:false});
export const Usuario=modelo('PredioOperadores',{login:{type:T.STRING(64),primaryKey:true},hash:{type:T.STRING(180),allowNull:false}});
export const Version=modelo('PredioVersion',{version:{type:T.INTEGER,primaryKey:true}});
export const Sesion=modelo('PredioSesiones',{sid:{type:T.STRING(128),primaryKey:true},datos:{type:T.TEXT,allowNull:false},vence:{type:T.DATE,allowNull:false}});
