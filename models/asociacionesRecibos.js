// Importar una sola vez antes de db.sync(). No reemplaza tus asociaciones.
import { Socios, Movimiento } from './asociaciones.js';
import Recibo from './Recibo.js';

const vinculo = foreignKey => ({foreignKey, onUpdate:'NO ACTION', onDelete:'NO ACTION'});
Movimiento.hasOne(Recibo, { ...vinculo('ID_MOVIMIENTO'), as:'recibo' });
Recibo.belongsTo(Movimiento, { ...vinculo('ID_MOVIMIENTO'), as:'movimiento' });
Socios.hasMany(Recibo, { ...vinculo('DNI_SOCIO'), as:'recibos' });
Recibo.belongsTo(Socios, { ...vinculo('DNI_SOCIO'), as:'socio' });
export { Recibo, Movimiento, Socios };
