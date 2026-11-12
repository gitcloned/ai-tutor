import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
// @ts-expect-error Node middleware shared with the compatibility resource server.
import {resourcesMiddleware} from './resources.mjs';
export default defineConfig({plugins:[react(),{name:'diagram-resources',configureServer(server){server.middlewares.use(resourcesMiddleware);},configurePreviewServer(server){server.middlewares.use(resourcesMiddleware);}}],resolve:{dedupe:['react','react-dom']},server:{host:'127.0.0.1',port:32003,strictPort:true},preview:{host:'127.0.0.1',port:32003,strictPort:true}});
