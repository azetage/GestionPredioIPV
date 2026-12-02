# Gestión Predio IPV · 1.0.1

Aplicación en español con Node.js, Express, Pug y Sequelize 6. Incluye socios, grupo familiar, caja y recibos de cuotas. Se instala en una carpeta independiente: no descomprimas este proyecto encima de la versión anterior. El ZIP contiene el código y el archivo de dependencias; no incluye datos, contraseñas ni archivos de configuración de una instalación real.

## Ya tengo socios, movimientos o una base inicializada

1. **Conservá el proyecto anterior y hacé un respaldo verificable de la base y del .env.** Para las primeras pruebas usá una copia de la base. En SQLite podés usar el mecanismo de backup de SQLite o copiar el archivo con todas las conexiones cerradas y el diario consolidado; no copies un archivo SQLite abierto sin sus datos pendientes. En SQL Server usá una base restaurada para pruebas.
2. Descomprimí el ZIP, entrá en la carpeta **GestionPredioIPV-1.0.1** y ejecutá `npm ci`. No reutilices la carpeta node_modules anterior.
3. Copiá tu **.env** anterior dentro de la carpeta nueva. Si usás SQLite, apuntá **SQLITE_FILE** a la ruta **absoluta de la copia**. Una ruta como `./var/predio.sqlite` en la nueva carpeta **no** apunta al archivo de la carpeta vieja. Si usás SQL Server, revisá DB_DIALECT, DB_HOST y DB_NAME antes de continuar.
4. Desde la carpeta nueva, ejecutá:

   ```bash
   npm run db:estado
   ```

   Mirá primero el destino que imprime. Si dice **«Base inicializada y compatible»**, iniciá con:

   ```bash
   PORT=3008 npm start
   ```

   Usá el mismo usuario y contraseña de esa base. Si dice «no existe», «vacía» o faltan tablas, columnas, índices o versión, **no inicialices esa base para recuperar los datos**. Comprobá la ruta y el respaldo. Una base del prototipo con un esquema distinto necesita una migración aparte. El proyecto no migra datos automáticamente.

## Quiero instalar desde cero

Necesitás npm, Node.js 22.13 o posterior (verificado con **24.11.0** en Linux) y acceso para descargar dependencias. SQLite es el valor por defecto; para SQL Server leé la sección correspondiente **antes** de inicializar.

```bash
cd GestionPredioIPV-1.0.1
npm ci
npm run preparar
npm run db:init
npm start
```

Abrí **http://127.0.0.1:3008**. El usuario inicial es **caja**. Guardá la contraseña aleatoria que imprime la primera instalación: no viene en el ZIP ni se vuelve a mostrar. Después, para volver a abrir el sistema solo necesitás `npm start`.

| Comando | Qué hace |
| --- | --- |
| npm ci | Instala las versiones de package-lock.json, incluida Sequelize 6.37.8. |
| npm run preparar | Crea .env con un secreto de sesión aleatorio si no existe; conserva cualquier .env anterior. |
| npm run db:estado | Diagnóstico de solo lectura. Muestra el destino, las versiones de Node/Sequelize y verifica tablas, columnas, presencia de índices únicos esperados, versión de esquema y existencia de un operador. No crea archivos de datos. |
| npm run db:init | Solo instala en una base vacía. Si la reconoce como instalada, termina sin cambiar datos ni contraseña. Se detiene ante un esquema desconocido o incompleto. |
| npm start | Comprueba el esquema y abre el servidor. No sincroniza, crea ni borra tablas. |

Por defecto se escucha solo en 127.0.0.1 y los datos se guardan en `var/predio.sqlite`. Si el 3008 también está ocupado, probá `PORT=3009 npm start` y abrí la dirección que imprima la terminal. Para dejarlo fijo, cambiá PORT en .env. Si tu npm necesita compilar sqlite3, instalá Python 3, make y un compilador C++; si solicita aprobación de scripts nativos, revisá el instalador de sqlite3 antes de permitirlo.

## Operaciones incluidas

| Módulo | Ruta | Operaciones |
| --- | --- | --- |
| Acceso | /login | Inicio y cierre de sesión. Claves con hash y sesiones persistentes. |
| Socios | /socios | Alta, búsqueda por DNI/nombre, consulta, edición y baja sin borrar el historial. |
| Familia | /socios/:dni/familiares | El titular puede guardarse solo; desde su ficha se agregan, editan o dan de baja hasta cuatro familiares activos además del titular. |
| Caja | /movimientos | Ingresos y egresos generales o asociados a un socio. Filtros y saldo en pesos argentinos. |
| Recibos | /recibos | Registro de cuota, impresión o guardado como PDF desde el navegador, confirmación de entrega y anulación con motivo. |

**Para probar un cobro:** registrá un titular sin familiares. En Recibos cobrá un período por 12.500,50 (ingresá `12500,50`, sin separador de miles). En Caja verás un único ingreso por ese importe. Imprimir o reimprimir no genera otro cobro ni marca el recibo como entregado: usá «Confirmar entrega» para dejar constancia.

El recibo y el ingreso se registran juntos. Solo puede haber un recibo vigente por titular y período; su número puede tener saltos y no se reutiliza. Anular conserva el documento y el motivo, libera el período para un nuevo cobro y quita el ingreso del saldo. Los movimientos vinculados a recibos no se editan directamente. No incluye facturación fiscal, cuotas parciales, envío por correo, carga histórica automática ni un ABM de operadores.

## SQL Server / AWS RDS

El proyecto incluye el controlador tedious. Para una instalación nueva, creá una base de desarrollo vacía y usá una cuenta con esquema predeterminado **dbo**, visibilidad del esquema y permisos para crear tablas e índices. Tras `npm run preparar`, configurá el .env antes de ejecutar `db:init`. Para una copia de una instalación previa compatible, ejecutá `db:estado` en lugar de reinstalar.

```dotenv
DB_DIALECT=mssql
DB_HOST=tu-servidor
DB_PORT=1433
DB_NAME=GestionPredioIPV_Desarrollo
DB_USER=tu_usuario
DB_PASSWORD="tu_clave"
DB_TRUST_CERT=false
```

No copies un SQLite a SQL Server: son motores distintos. No ejecutes scripts sueltos de versiones anteriores sobre esta entrega. Las pruebas de este paquete se hicieron con SQLite, **no contra tu instancia SQL Server**. Antes de habilitar cobros reales en tu servidor, probá alta, cobro, reimpresión, entrega y anulación sobre la copia; verificá saldos y un respaldo restaurado. Para un despliegue en red configurá HTTPS, NODE_ENV=production y permisos mínimos. TRUST_PROXY=1 solo si hay un único proxy propio delante y no se admite acceso directo. Las cookies de producción requieren HTTPS.

## Diagnóstico y pruebas

- **«Named export ... not found» / «Version.findByPk is not a function»**: comprobá que estés en la carpeta de esta entrega. Ejecutá `node -v`, `npm ci` y `npm ls sequelize --depth=0`: debe indicar **6.37.8**. Se usa una sola importación compatible con CommonJS en config/sequelize.js; la versión del esquema se lee con Version.findOne.
- **«La base no está vacía» o falta una tabla**: usá `npm run db:estado`. No borres la base ni fuerces una sincronización. Los controles de estructura no reemplazan un respaldo ni una auditoría de datos.
- **Pruebas**: `npm test` usa archivos SQLite temporales aislados, no la base de .env. Incluye vistas Pug, pedidos HTTP completos, alta sin familia, límites de familia, cobros, doble cobro, anulación, entrega y casos de arranque/instalación.

El código está en config, models, controllers, routes, services, views, public, scripts y tests. Es un proyecto autónomo basado en los modelos y flujos compartidos.
