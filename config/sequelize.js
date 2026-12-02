// Sequelize 6 publica CommonJS. No dependemos de que Node detecte exports nombrados.
import paquete from 'sequelize';

const { Sequelize, DataTypes, Op, Model, QueryTypes, Transaction } = paquete;
if (!String(Sequelize?.version).startsWith('6.') ||
    typeof Model?.findOne !== 'function' || typeof Model?.findByPk !== 'function') {
  throw new Error('Gestión Predio IPV requiere Sequelize 6. En la carpeta del ZIP ejecutá npm ci y luego npm ls sequelize.');
}
export { Sequelize, DataTypes, Op, QueryTypes, Transaction };
