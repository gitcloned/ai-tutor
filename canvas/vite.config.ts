import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  resolve: {dedupe:['react','react-dom']},
  server: {
    host: '0.0.0.0', port: 32000, strictPort: true,
    allowedHosts: ['.leadschool.in', 'localhost'],
    proxy: {
      '/api/models': {target:'http://127.0.0.1:32003',rewrite:path=>path.replace('/api/models','/interactive-models')},
      '/api/content': {target:'http://127.0.0.1:32001',rewrite:path=>path.replace('/api/content','')},
    },
  },
  preview: {host:'0.0.0.0',port:32007,strictPort:true},
  test: {environment:'jsdom',include:['tests/**/*.test.ts']},
});
