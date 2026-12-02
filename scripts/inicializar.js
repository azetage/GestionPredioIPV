import { randomBytes } from 'node:crypto';
import { mkdir, open } from 'node:fs/promises';
import { dirname } from 'node:path';

let db;
async function inicializar() {
  const config = await import('../config/db.js');
  db = config.db;
  const { inspeccionarBase, VERSION_ESQUEMA } = await import('../services/esquema.js');
  const { Transaction } = await import('../config/sequelize.js');
  const { Usuario, Version } = await import('../models/Sistema.js');
  const { hashClave } = await import('../services/acceso.js');
  const lista = () => console.log('Esta base ya está inicializada. Se conservaron los datos y la contraseña. Para iniciar: npm start');
  const previa = await inspeccionarBase();
  if (previa.codigo === 'lista') return lista();
  if (previa.codigo === 'incompatible') throw new Error(previa.mensaje);
  if ((process.env.SESSION_SECRET || '').length < 32) throw new Error('Ejecutá npm run preparar o configurá SESSION_SECRET (32 caracteres o más) en tu .env.');
  if (previa.codigo === 'sin-archivo') {
    await mkdir(dirname(config.archivoSQLite), { recursive: true, mode: 0o700 });
    try { const f = await open(config.archivoSQLite, 'wx', 0o600); await f.close(); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
  const opciones = config.dialecto === 'sqlite'
    ? { type: Transaction.TYPES.IMMEDIATE }
    : { isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE };
  const clave = await db.transaction(opciones, async transaction => {
    const actual = await inspeccionarBase(transaction);
    if (actual.codigo === 'lista') return null;
    if (actual.codigo !== 'vacia') throw new Error(actual.mensaje);
    // Instalación explícita: nunca alter/force ni sincronización al arrancar.
    await db.sync({ transaction });
    const nueva = randomBytes(18).toString('base64url');
    await Usuario.create({ login: 'caja', hash: await hashClave(nueva) }, { transaction });
    await Version.create({ version: VERSION_ESQUEMA }, { transaction });
    return nueva;
  });
  if (!clave) return lista();
  console.log('Instalación lista. Guardá esta contraseña privada: se muestra una sola vez.');
  console.log('Usuario: caja\nContraseña: ' + clave + '\nPara iniciar: npm start');
}
try { await inicializar(); }
catch (error) { console.error('No se pudo inicializar:', error.message); process.exitCode = 1; }
finally { if (db) await db.close(); }
