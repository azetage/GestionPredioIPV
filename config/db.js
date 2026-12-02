import 'dotenv/config';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Sequelize } from './sequelize.js';

export const dialecto = process.env.DB_DIALECT || 'sqlite';
if (!['sqlite', 'mssql'].includes(dialecto)) throw new Error('DB_DIALECT debe ser sqlite o mssql.');
const raiz = fileURLToPath(new URL('../', import.meta.url));
const ruta = process.env.SQLITE_FILE || './var/predio.sqlite';
export const archivoSQLite = ruta === ':memory:' ? ruta : resolve(raiz, ruta);

function conectar() {
  if (dialecto === 'sqlite') {
    const sqlite = createRequire(import.meta.url)('sqlite3');
    // Solo db:init crea el archivo, de forma explícita. Una ruta equivocada no crea otra caja.
    const mode = process.env.PREDIO_DIAGNOSTICO === '1' ? sqlite.OPEN_READONLY : sqlite.OPEN_READWRITE;
    return new Sequelize({ dialect: dialecto, storage: archivoSQLite, logging: false, dialectOptions: { mode } });
  }
  if (['DB_NAME', 'DB_USER', 'DB_PASSWORD', 'DB_HOST'].some(k => !process.env[k])) {
    throw new Error('Completá DB_NAME, DB_USER, DB_PASSWORD y DB_HOST en .env.');
  }
  return new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASSWORD, {
    dialect: 'mssql', host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 1433), logging: false,
    dialectOptions: { options: { encrypt: true, trustServerCertificate: process.env.DB_TRUST_CERT === 'true', enableArithAbort: true } }
  });
}
export const db = conectar();
export const destino = dialecto === 'sqlite' ? archivoSQLite : (process.env.DB_HOST + ' / ' + process.env.DB_NAME);
