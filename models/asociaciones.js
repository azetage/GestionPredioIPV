import Socios from './Socios.js';
import GrupoFamiliar from './GrupoFamiliar.js';
import Movimiento from './Movimiento.js';
const fk = foreignKey=>({foreignKey,onDelete:'NO ACTION',onUpdate:'NO ACTION'});
Socios.hasMany(GrupoFamiliar,{...fk('DNI_TIT'),as:'grupoFamiliar'});
GrupoFamiliar.belongsTo(Socios,{...fk('DNI_TIT'),as:'titular'});
Socios.hasMany(Movimiento,{...fk('DNI_SOCIO'),as:'movimientos'});
Movimiento.belongsTo(Socios,{...fk('DNI_SOCIO'),as:'socio'});
export { Socios, GrupoFamiliar, Movimiento };
