// Compatibility entry point. Definitions and serving now belong to diagrams/.
import {resourceServer} from '../../../diagrams/server.mjs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export {resourceServer};
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))resourceServer().listen(Number(process.env.PORT||32003),'127.0.0.1',()=>console.log('Diagram resources: http://127.0.0.1:'+(process.env.PORT||32003)+'/interactive-models/catalog.json'));
