import 'dotenv/config';
import { once } from 'node:events';

let db;
const host = process.env.HOST || '127.0.0.1';
const textoPuerto = process.env.PORT || '3008';
const port = Number(textoPuerto);

async function iniciar() {
  if (!/^\d+$/.test(textoPuerto) || !Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error('PORT debe ser un número entre 0 y 65535.');
  }
  ({ db } = await import('./config/db.js'));
  const { inspeccionarBase } = await import('./services/esquema.js');
  const estado = await inspeccionarBase();
  if (estado.codigo !== 'lista') throw new Error(estado.mensaje + ' Diagnóstico: npm run db:estado.');
  const { crearApp } = await import('./app.js');
  const app = crearApp();
  const servidor = app.listen(port, host);
  await once(servidor, 'listening');
  console.log('Predio IPV en http://' + (host.includes(':') ? '[' + host + ']' : host) + ':' + servidor.address().port);

  const limpieza = setInterval(() => {
    app.locals.almacen.purgar().catch(() => console.error('No se pudieron depurar las sesiones.'));
  }, 15 * 60 * 1000);
  limpieza.unref();
  const cerrar = () => {
    clearInterval(limpieza);
    servidor.close(() => db.close().catch(() => { process.exitCode = 1; }));
  };
  process.once('SIGINT', cerrar);
  process.once('SIGTERM', cerrar);
}
try { await iniciar(); }
catch (error) {
  if (error.code === 'EADDRINUSE') {
    const otro = port === 3008 ? 3009 : 3008;
    console.error('El puerto ' + port + ' está ocupado. Probá con otro, por ejemplo: PORT=' + otro + ' npm start');
  } else { console.error('No se pudo iniciar:', error.message); }
  if (db) await db.close().catch(() => {});
  process.exitCode = 1;
}
