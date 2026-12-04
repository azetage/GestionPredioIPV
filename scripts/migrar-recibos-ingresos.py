#!/usr/bin/env python3
"""Ejecutar con la aplicación detenida: python3 scripts/migrar-recibos-ingresos.py /ruta/base.sqlite"""
import os, re, sqlite3, sys
from datetime import datetime
from pathlib import Path

if len(sys.argv) != 2:
    sys.exit('Indicá la ruta de la base SQLite como único argumento.')
path = Path(sys.argv[1]).resolve()
if not path.is_file():
    sys.exit('No existe el archivo de base de datos indicado.')
con = sqlite3.connect(path.as_uri() + '?mode=rw', uri=True, isolation_level=None)
backup = path.with_name(path.name + '.respaldo-' + datetime.now().strftime('%Y%m%d-%H%M%S'))
if backup.exists(): sys.exit('Ya existe el archivo de respaldo; reintentá en un momento.')
try:
    # El backup de SQLite incluye las transacciones confirmadas en WAL.
    target = sqlite3.connect(str(backup))
    try: con.backup(target)
    finally: target.close()
    os.chmod(backup, 0o600)
    con.execute('PRAGMA foreign_keys=OFF')
    con.execute('BEGIN IMMEDIATE')
    row = con.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='Recibos'").fetchone()
    if not row or not row[0]: raise RuntimeError('No se encontró la tabla Recibos.')
    columns = {r[1]:r for r in con.execute('PRAGMA table_info(Recibos)')}
    if not all(c in columns for c in ('DNI_SOCIO','PERIODO','ID_RECIBO','ID_MOVIMIENTO')):
        raise RuntimeError('La tabla Recibos no tiene la estructura esperada.')
    if not columns['DNI_SOCIO'][3] and not columns['PERIODO'][3]:
        con.execute('ROLLBACK'); print('La base ya permite ingresos generales. Respaldo:', backup); sys.exit(0)
    ddl = row[0]
    for name in ('DNI_SOCIO','PERIODO'):
        if columns[name][3]:
            pattern = r'([`"\[]?' + name + r'[`"\]]?\s+[^,]*?)\s+NOT\s+NULL'
            ddl, n = re.subn(pattern, r'\1', ddl, count=1, flags=re.I)
            if n != 1: raise RuntimeError('No se pudo adaptar la columna '+name)
    ddl,n = re.subn(r'^(CREATE\s+TABLE\s+)(?:`Recibos`|"Recibos"|\[Recibos\]|Recibos)', r'\1"Recibos_migracion"', ddl, count=1, flags=re.I)
    if n != 1: raise RuntimeError('No se pudo reconocer el SQL de la tabla.')
    objects = [r[0] for r in con.execute("SELECT sql FROM sqlite_master WHERE tbl_name='Recibos' AND type IN ('index','trigger') AND sql IS NOT NULL")]
    seq = con.execute("SELECT seq FROM sqlite_sequence WHERE name='Recibos'").fetchone()
    con.execute(ddl)
    names = ','.join('"'+name.replace('"','""')+'"' for name in columns)
    con.execute('INSERT INTO Recibos_migracion ('+names+') SELECT '+names+' FROM Recibos')
    con.execute('DROP TABLE Recibos')
    con.execute('ALTER TABLE Recibos_migracion RENAME TO Recibos')
    for sql in objects: con.execute(sql)
    if seq:
        con.execute("DELETE FROM sqlite_sequence WHERE name='Recibos'")
        con.execute("INSERT INTO sqlite_sequence(name,seq) VALUES ('Recibos',?)", (seq[0],))
    problems = con.execute('PRAGMA foreign_key_check').fetchall()
    if problems: raise RuntimeError('Hay referencias inválidas; no se aplicó la migración.')
    con.execute('COMMIT')
    print('Migración completada. Respaldo:', backup)
except Exception as e:
    if con.in_transaction: con.execute('ROLLBACK')
    print('Error: '+str(e)+'\nRespaldo: '+str(backup), file=sys.stderr)
    sys.exit(1)
finally:
    con.close()
