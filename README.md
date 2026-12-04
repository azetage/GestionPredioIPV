# Gestión Predio IPV — versión con recibos de ingresos

Proyecto completo basado en el archivo compartido. Incluye socios, movimientos, cuotas, recibos de ingresos y el PDF de precios. Requiere Node.js 22.13 o posterior y Python 3 para migrar SQLite.

## Base existente

1. Detené la aplicación y cerrá las conexiones a SQLite. Hacé un respaldo del proyecto, del .env y de la base de datos. Probá primero sobre una copia.
2. Descomprimí este archivo en una carpeta nueva; no sobrescribas la instalación anterior. Copiá tu .env a la nueva carpeta y configurá SQLITE_FILE con la ruta absoluta a la copia de la base. Una ruta relativa se interpreta desde la nueva carpeta del proyecto.
3. Ejecutá `npm install` desde la carpeta del proyecto. El archivo package-lock original no está sincronizado y `npm ci` puede fallar.
4. Con la aplicación detenida, ejecutá `python3 scripts/migrar-recibos-ingresos.py /ruta/absoluta/a/la/copia.sqlite`. La migración genera un respaldo adicional junto al archivo SQLite. Si falla, no continúes hasta revisar el error.
5. Ejecutá `npm run db:estado` y verificá el destino y la compatibilidad. Después ejecutá `npm start` y probá la copia.
6. Una vez verificadas las pruebas, realizá el mismo procedimiento sobre una copia respaldada de la base que vayas a utilizar. No uses `npm run db:init` en bases existentes.

## Instalación nueva sin datos anteriores

Desde la carpeta del proyecto ejecutá `npm install`, `npm run preparar`, `npm run db:init` y `npm start`. Guardá la contraseña inicial que se muestra durante la inicialización.

## Recibos

Cada ingreso nuevo produce un recibo. Si no se asocia un socio, debe indicarse el nombre de quien paga. Los ingresos anteriores sin recibo se pueden emitir desde Caja. Anular el recibo también da de baja el ingreso vinculado. Para corregir un movimiento con recibo, anulá el recibo y registrá otro ingreso.

Esta entrega no incluye node_modules, .env, la base de datos ni credenciales. La migración suministrada es exclusivamente para SQLite. Para desplegar por Internet con datos reales configurá HTTPS.
