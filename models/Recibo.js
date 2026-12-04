import { DataTypes as T } from '../config/sequelize.js';
import { db } from '../config/db.js';

const obligatorio = type => ({ type, allowNull: false });
const Recibo = db.define('Recibo', {
  ID_RECIBO: { type: T.INTEGER, primaryKey: true, autoIncrement: true },
  // Representación pública del ID: no hay un segundo contador que sincronizar.
  NRO_RECIBO: { type: T.VIRTUAL, get() { return String(this.ID_RECIBO).padStart(8, '0'); } },
  ID_MOVIMIENTO: obligatorio(T.INTEGER),
  DNI_SOCIO: { type: T.BIGINT, allowNull: true },
  NOMBRE_SOCIO: obligatorio(T.STRING(150)),
  PERIODO: { type: T.STRING(7), allowNull: true },
  FECHA_PAGO: obligatorio(T.DATEONLY),
  FECHA_EMISION: obligatorio(T.DATE),
  IMPORTE: obligatorio(T.DECIMAL(18, 2)),
  MEDIO_PAGO: obligatorio(T.STRING(50)),
  CONCEPTO: obligatorio(T.STRING(250)),
  NRO_COMPROBANTE: T.STRING(100),
  OBSERVACIONES: T.STRING(500),
  EMITIDO_POR: obligatorio(T.STRING(100)),
  ESTADO: obligatorio(T.STRING(8)),
  FECHA_ANULACION: T.DATE,
  ANULADO_POR: T.STRING(100),
  MOTIVO_ANULACION: T.STRING(250),
  FECHA_ENTREGA: T.DATE,
  ENTREGADO_POR: T.STRING(100)
}, {
  tableName: 'Recibos', timestamps: false,
  indexes: [
    { name: 'UX_Recibos_Movimiento', unique: true, fields: ['ID_MOVIMIENTO'] },
    { name: 'UX_Recibos_CuotaVigente', unique: true, fields: ['DNI_SOCIO', 'PERIODO'], where: { ESTADO: 'EMITIDO' } }
  ]
});
export default Recibo;
