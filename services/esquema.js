import { stat } from 'node:fs/promises';
import { db, dialecto, archivoSQLite } from '../config/db.js';
import { QueryTypes } from '../config/sequelize.js';
import '../models/asociacionesRecibos.js';
import { Usuario, Version } from '../models/Sistema.js';

export const VERSION_ESQUEMA = 1;
const estado = (codigo, mensaje) => ({ codigo, mensaje });
const incompatible = detalle => estado('incompatible', detalle +
  ' No se cambió el esquema. Revisá .env; si es una base anterior, trabajá sobre un respaldo y migrala por separado.');

export async function inspeccionarBase(transaction) {
  if (dialecto === 'sqlite') {
    if (archivoSQLite === ':memory:') throw new Error('Configurá un SQLITE_FILE persistente en .env.');
    try {
      if (!(await stat(archivoSQLite)).isFile()) throw new Error('SQLITE_FILE no es un archivo.');
    } catch (error) {
      if (error.code === 'ENOENT') return estado('sin-archivo', 'No existe el archivo SQLite. Para una instalación nueva: npm run db:init.');
      throw error;
    }
  }
  const opciones = { transaction, type: QueryTypes.SELECT };
  const objetos = dialecto === 'sqlite'
    ? await db.query("SELECT name AS nombre, type AS tipo FROM sqlite_master WHERE substr(name,1,7) <> 'sqlite_'", opciones)
    : await db.query("SELECT o.name AS nombre, CASE WHEN o.type='U' THEN 'table' ELSE 'otro' END AS tipo, s.name AS esquema FROM sys.objects o JOIN sys.schemas s ON s.schema_id=o.schema_id WHERE o.is_ms_shipped=0 AND o.type IN ('U','V','P','FN','IF','TF','SN','SO')", opciones);
  if (!objetos.length) return estado('vacia', 'La base está vacía. Para instalar: npm run db:init.');

  const tablas = new Set(objetos.filter(o => o.tipo === 'table' && (dialecto === 'sqlite' || o.esquema === 'dbo')).map(o => o.nombre));
  const modelos = Object.values(db.models);
  const faltan = modelos.map(m => m.tableName).filter(t => !tablas.has(t));
  if (faltan.length) return incompatible('Base no vacía. Faltan tablas: ' + faltan.join(', ') + '.');
  const qi = db.getQueryInterface();
  for (const modelo of modelos) {
    const columnas = await qi.describeTable(modelo.tableName, { transaction });
    const ausentes = Object.values(modelo.getAttributes()).filter(a => a.type.key !== 'VIRTUAL' && !Object.hasOwn(columnas, a.field)).map(a => a.field);
    if (ausentes.length) return incompatible('Faltan columnas en ' + modelo.tableName + ': ' + ausentes.join(', ') + '.');
    const esperados = modelo.options.indexes.filter(i => i.unique && i.name);
    if (esperados.length) {
      const indices = await qi.showIndex(modelo.tableName, { transaction });
      const sinIndice = esperados.filter(i => !indices.some(j => j.name === i.name && j.unique));
      if (sinIndice.length) return incompatible('Faltan índices únicos en ' + modelo.tableName + ': ' + sinIndice.map(i => i.name).join(', ') + '.');
    }
  }
  const version = await Version.findOne({ attributes: ['version'], order: [['version', 'DESC']], raw: true, transaction });
  if (Number(version?.version) !== VERSION_ESQUEMA) return incompatible('Versión de esquema no compatible (esperada: ' + VERSION_ESQUEMA + ').');
  if (!await Usuario.findOne({ attributes: ['login'], raw: true, transaction })) return incompatible('No hay un operador registrado.');
  return estado('lista', 'Base inicializada y compatible (esquema ' + VERSION_ESQUEMA + ').');
}
