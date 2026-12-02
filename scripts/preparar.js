import {randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
const plantilla=readFileSync(new URL('../.env.example',import.meta.url),'utf8');
try{
 writeFileSync(new URL('../.env',import.meta.url),plantilla.replace(/^SESSION_SECRET=$/m,'SESSION_SECRET='+randomBytes(48).toString('hex')),{flag:'wx',mode:0o600});
 console.log('.env creado. Por defecto se usa SQLite local. Ahora: npm run db:init');
}catch(e){if(e.code!=='EEXIST')throw e;console.log('.env ya existe: se conservó sin cambios.');}
