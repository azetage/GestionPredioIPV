import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { execFile, spawn } from 'node:child_process';
import { randomBytes, createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import sqlite3 from 'sqlite3';

const raiz = fileURLToPath(new URL('../', import.meta.url));
const ejecutar = promisify(execFile);
const inicializar = 'scripts/inicializar.js', estado = 'scripts/estado.js', inicio = 'index.js';

async function entorno(t) {
  const dir = await mkdtemp(join(tmpdir(), 'predio-inicio-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return { ...process.env, NODE_ENV: 'test', DB_DIALECT: 'sqlite', SQLITE_FILE: join(dir, 'base.sqlite'),
    SESSION_SECRET: randomBytes(32).toString('hex'), HOST: '127.0.0.1', PORT: '0', PREDIO_DIAGNOSTICO: '0' };
}
async function cli(archivo, env) {
  try {
    const { stdout, stderr } = await ejecutar(process.execPath, [archivo], { cwd: raiz, env, timeout: 15000 });
    return { code: 0, out: stdout, err: stderr };
  } catch (e) {
    if (typeof e.code !== 'number') throw e;
    return { code: e.code, out: e.stdout, err: e.stderr };
  }
}
const huella = async archivo => createHash('sha256').update(await readFile(archivo)).digest('hex');
async function sqlPrueba(archivo, sentencia) {
  const db = new sqlite3.Database(archivo);
  try { await promisify(db.exec.bind(db))(sentencia); }
  finally { await promisify(db.close.bind(db))(); }
}

test('diagnóstico y arranque no crean una base cuando la ruta no existe', async t => {
  const env = await entorno(t);
  for (const script of [estado, inicio]) {
    const r = await cli(script, env);
    assert.equal(r.code, 1);
    assert.match(r.out + r.err, /No existe el archivo SQLite/);
    await assert.rejects(stat(env.SQLITE_FILE), { code: 'ENOENT' });
  }
});

test('instalación repetida conserva la contraseña y los datos; arranque y puerto ocupado', async t => {
  const env = await entorno(t);
  const primera = await cli(inicializar, env); assert.equal(primera.code, 0, primera.err);
  assert.ok(/^Contraseña: \S+/m.test(primera.out));
  const antes = await huella(env.SQLITE_FILE);
  const diagnostico = await cli(estado, env);
  assert.equal(diagnostico.code, 0, diagnostico.err); assert.match(diagnostico.out, /compatible/);
  const repetida = await cli(inicializar, env);
  assert.equal(repetida.code, 0, repetida.err); assert.doesNotMatch(repetida.out, /^Contraseña:/m);
  assert.equal(await huella(env.SQLITE_FILE), antes);

  const hijo = spawn(process.execPath, [inicio], { cwd: raiz, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const salida = once(hijo, 'exit');
  const lector = createInterface({ input: hijo.stdout });
  try {
    const [linea] = await Promise.race([
      once(lector, 'line', { signal: AbortSignal.timeout(10000) }),
      salida.then(() => { throw new Error('El servidor finalizó antes de escuchar.'); })
    ]);
    const url = new URL(linea.match(/http:\/\/[^ ]+/)[0]);
    const pagina = await fetch(new URL('/login', url));
    assert.equal(pagina.status, 200); assert.match(await pagina.text(), /Ingresar/);
    const ocupado = await cli(inicio, { ...env, PORT: url.port });
    assert.equal(ocupado.code, 1); assert.match(ocupado.err, /puerto \d+ está ocupado/i);
  } finally {
    lector.close();
    if (hijo.exitCode === null && hijo.signalCode === null) hijo.kill('SIGTERM');
    await salida;
  }
});

test('una base ajena con datos no se inicializa ni se modifica', async t => {
  const env = await entorno(t);
  await sqlPrueba(env.SQLITE_FILE, "CREATE TABLE Testigo (valor TEXT); INSERT INTO Testigo VALUES ('conservar');");
  const antes = await huella(env.SQLITE_FILE);
  for (const archivo of [estado, inicializar, inicio]) {
    const r = await cli(archivo, env);
    assert.equal(r.code, 1); assert.match(r.out + r.err, /Faltan tablas/);
    assert.equal(await huella(env.SQLITE_FILE), antes);
  }
});

test('un índice ausente o una versión posterior se informan sin alterar las tablas', async t => {
  const env = await entorno(t);
  const init = await cli(inicializar, env); assert.equal(init.code, 0, init.err);
  await sqlPrueba(env.SQLITE_FILE, 'INSERT INTO PredioVersion (version) VALUES (2);');
  let antes = await huella(env.SQLITE_FILE);
  const futura = await cli(inicializar, env); assert.equal(futura.code, 1); assert.match(futura.err, /Versión de esquema no compatible/);
  assert.equal(await huella(env.SQLITE_FILE), antes);
  await sqlPrueba(env.SQLITE_FILE, 'DELETE FROM PredioVersion WHERE version=2; DROP INDEX UX_Recibos_CuotaVigente;');
  antes = await huella(env.SQLITE_FILE);
  const parcial = await cli(estado, env); assert.equal(parcial.code, 1);
  assert.match(parcial.out, /Faltan índices únicos en Recibos/); assert.equal(await huella(env.SQLITE_FILE), antes);
});
