import 'dotenv/config';
// La conexión SQLite se abre después de activar el modo de solo lectura.
process.env.PREDIO_DIAGNOSTICO = '1';
let db;
try {
  const config = await import('../config/db.js');
  db = config.db;
  const { Sequelize } = await import('../config/sequelize.js');
  const { inspeccionarBase } = await import('../services/esquema.js');
  console.log('Node ' + process.version + ' | Sequelize ' + Sequelize.version);
  console.log('Base (' + config.dialecto + '): ' + config.destino);
  const estado = await inspeccionarBase();
  console.log(estado.mensaje);
  if (estado.codigo !== 'lista') process.exitCode = 1;
} catch (error) {
  console.error('No se pudo consultar la base:', error.message);
  process.exitCode = 1;
} finally { if (db) await db.close(); }
