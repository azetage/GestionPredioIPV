import { DataTypes as T } from '../config/sequelize.js';
import {db} from '../config/db.js';
export default db.define('GrupoFamiliar',{
  DNI_TIT:{type:T.BIGINT,allowNull:false,primaryKey:true},DNI_FAM:{type:T.BIGINT,allowNull:false,primaryKey:true},
  APE_NOM:{type:T.STRING(150),allowNull:false},FEC_NAC:{type:T.DATEONLY,allowNull:false},
  DOMICILIO:{type:T.STRING(200),allowNull:false},PARENTESCO:{type:T.STRING(50),allowNull:false},
  CUPO:{type:T.INTEGER,allowNull:false,validate:{isIn:[[1,2,3,4]]}},
  ESTADO:{type:T.BOOLEAN,allowNull:false,defaultValue:true}
},{tableName:'GrupoFamiliar',timestamps:false,indexes:[
  {name:'UX_Familia_Activo',unique:true,fields:['DNI_FAM'],where:{ESTADO:true}},
  {name:'UX_Cupo_Activo',unique:true,fields:['DNI_TIT','CUPO'],where:{ESTADO:true}}
]});
