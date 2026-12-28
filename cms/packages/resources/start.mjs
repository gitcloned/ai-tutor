// PM2 invokes modules via its own entry point, so use an explicit server launcher.
import { resourceServer } from './server.mjs';
const port = Number(process.env.PORT || 32003);
resourceServer().listen(port, '127.0.0.1', () => console.log('Diagram resources listening on', port));
