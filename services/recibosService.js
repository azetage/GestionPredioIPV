// Funciones puras y operaciones de caja; los modelos se inyectan para poder probarlas.
export class ErrorRecibo extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const medios = ['EFECTIVO', 'TRANSFERENCIA', 'DEBITO', 'CREDITO', 'CHEQUE', 'OTRO'];
const campo = v => typeof v === 'string' ? v.trim() : '';
const rechazar = mensaje => { throw new ErrorRecibo(422, mensaje); };
export const zona = 'America/Argentina/Catamarca';
export function hoy(fecha = new Date()) {
  const partes = new Intl.DateTimeFormat('es-AR', {year:'numeric', month:'2-digit', day:'2-digit', timeZone:zona}).formatToParts(fecha);
  const p = Object.fromEntries(partes.map(x => [x.type, x.value]));
  return [p.year, p.month, p.day].join('-');
}

export function validarCuota(body = {}, dia = hoy()) {
  const dni = campo(body.DNI_SOCIO), periodo = campo(body.PERIODO), fecha = campo(body.FECHA_PAGO);
  if (!/^\d{7,11}$/.test(dni)) rechazar('Seleccioná un socio válido.');
  if (!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(periodo)) rechazar('Indicá el mes y año de la cuota.');
  const f = new Date(fecha + 'T12:00:00Z');
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(fecha) || isNaN(f.getTime()) || f.toISOString().slice(0,10) !== fecha || fecha > dia)
    rechazar('La fecha de pago debe existir y no puede ser futura.');
  const monto = campo(body.IMPORTE).replace(',', '.');
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(monto) || !/[1-9]/.test(monto))
    rechazar('Ingresá un importe positivo sin separador de miles y con hasta dos decimales.');
  const [pesos, centavos = ''] = monto.split('.');
  const medio = campo(body.MEDIO_PAGO), comprobante = campo(body.NRO_COMPROBANTE), notas = campo(body.OBSERVACIONES);
  if (!medios.includes(medio)) rechazar('Seleccioná un medio de pago.');
  if (comprobante.length > 100 || notas.length > 500) rechazar('El comprobante o las observaciones superan su longitud máxima.');
  return { DNI_SOCIO:dni, PERIODO:periodo, FECHA_PAGO:fecha, IMPORTE:BigInt(pesos).toString()+'.'+centavos.padEnd(2,'0'),
    MEDIO_PAGO:medio, NRO_COMPROBANTE:comprobante || null, OBSERVACIONES:notas || null };
}

export function crearServicio({ db, Socios, Movimiento, Recibo }) {
  async function emitir(body, usuario) {
    const d = validarCuota(body);
    try {
      return await db.transaction(async transaction => {
        const opts = { transaction };
        const socio = await Socios.findByPk(d.DNI_SOCIO, { ...opts, attributes:['DNI','APE_NOM','ESTADO'] });
        if (!socio || socio.ESTADO === false) throw new ErrorRecibo(404, 'El socio seleccionado no existe o está dado de baja.');
        const concepto = 'CUOTA SOCIAL ' + d.PERIODO;
        const mov = await Movimiento.create({ DNI_SOCIO:socio.DNI, FECHA:d.FECHA_PAGO, TIPO:'INGRESO',
          CATEGORIA:'CUOTA SOCIAL', CONCEPTO:concepto, MONTO:d.IMPORTE, MEDIO_PAGO:d.MEDIO_PAGO,
          NRO_COMPROBANTE:d.NRO_COMPROBANTE, OBSERVACIONES:d.OBSERVACIONES, USUARIO:usuario, ESTADO:true }, opts);
        return Recibo.create({ ...d, DNI_SOCIO:socio.DNI, ID_MOVIMIENTO:mov.ID_MOVIMIENTO,
          NOMBRE_SOCIO:socio.APE_NOM, CONCEPTO:concepto, ESTADO:'EMITIDO',
          FECHA_EMISION:new Date(), EMITIDO_POR:usuario }, opts);
      });
    } catch (e) {
      if (e.name === 'SequelizeUniqueConstraintError' || [2601,2627].includes(e.original?.number)) {
        const anterior = await Recibo.findOne({where:{DNI_SOCIO:d.DNI_SOCIO, PERIODO:d.PERIODO, ESTADO:'EMITIDO'}});
        if (anterior) throw new ErrorRecibo(409, 'La cuota ya tiene el recibo N.º ' + anterior.NRO_RECIBO + '. Podés reimprimirlo desde el listado.');
      }
      throw e;
    }
  }

  // Se llama dentro de la misma transacción que crea o bloquea el movimiento.
  async function reciboDeMovimiento(mov, usuario, transaction, nombrePagador) {
    if (mov.TIPO !== 'INGRESO' || !mov.ESTADO) throw new ErrorRecibo(422, 'Solo se emiten recibos de ingresos activos.');
    const previo = await Recibo.findOne({where:{ID_MOVIMIENTO:mov.ID_MOVIMIENTO}, transaction});
    if (previo) return previo;
    const socio = mov.DNI_SOCIO ? await Socios.findByPk(mov.DNI_SOCIO, {transaction}) : null;
    if (mov.DNI_SOCIO && !socio) throw new ErrorRecibo(422, 'No se encontró el socio asociado.');
    const nombre = socio?.APE_NOM || campo(nombrePagador);
    if (!nombre || nombre.length > 150) throw new ErrorRecibo(422, 'Ingresá el nombre de quien realiza el pago (máximo 150 caracteres).');
    return Recibo.create({ID_MOVIMIENTO:mov.ID_MOVIMIENTO, DNI_SOCIO:mov.DNI_SOCIO || null,
      NOMBRE_SOCIO:nombre, PERIODO:null,
      FECHA_PAGO:mov.FECHA, FECHA_EMISION:new Date(), IMPORTE:mov.MONTO,
      MEDIO_PAGO:mov.MEDIO_PAGO || 'Sin especificar', CONCEPTO:mov.CONCEPTO,
      NRO_COMPROBANTE:mov.NRO_COMPROBANTE || null, OBSERVACIONES:mov.OBSERVACIONES || null,
      EMITIDO_POR:usuario, ESTADO:'EMITIDO'}, {transaction});
  }
  async function emitirIngresoExistente(id, usuario, nombrePagador) {
    try {
      return await db.transaction(async transaction => {
        const mov = await Movimiento.findOne({where:{ID_MOVIMIENTO:id,ESTADO:true},transaction});
        if (!mov) throw new ErrorRecibo(404, 'Movimiento no encontrado.');
        return reciboDeMovimiento(mov, usuario, transaction, nombrePagador);
      });
    } catch (e) {
      if (e.name === 'SequelizeUniqueConstraintError') {
        const r = await Recibo.findOne({where:{ID_MOVIMIENTO:id}});
        if (r) return r;
      }
      throw e;
    }
  }

  async function anular(id, motivo, usuario) {
    motivo = campo(motivo);
    if (!motivo || motivo.length > 250) rechazar('Indicá un motivo de anulación de hasta 250 caracteres.');
    return db.transaction(async transaction => {
      const r = await Recibo.findByPk(id, {transaction});
      if (!r) throw new ErrorRecibo(404, 'Recibo no encontrado.');
      const [cambios] = await Recibo.update({ ESTADO:'ANULADO', FECHA_ANULACION:new Date(), ANULADO_POR:usuario,
        MOTIVO_ANULACION:motivo }, {where:{ID_RECIBO:id, ESTADO:'EMITIDO'}, transaction});
      if (cambios !== 1) throw new ErrorRecibo(409, 'El recibo ya está anulado.');
      const [movs] = await Movimiento.update({ESTADO:false}, {where:{ID_MOVIMIENTO:r.ID_MOVIMIENTO, ESTADO:true}, transaction});
      if (movs !== 1) throw new ErrorRecibo(409, 'El ingreso vinculado no está activo. No se aplicó la anulación; revisá la caja.');
    });
  }
  async function entregar(id, usuario) {
    const [n] = await Recibo.update({FECHA_ENTREGA:new Date(), ENTREGADO_POR:usuario},
      {where:{ID_RECIBO:id, ESTADO:'EMITIDO', FECHA_ENTREGA:null}});
    if (!n) throw new ErrorRecibo(409, 'El recibo no está disponible para entrega o ya fue entregado.');
  }
  return { emitir, anular, entregar, reciboDeMovimiento, emitirIngresoExistente };
}
