import {defineConfig} from 'vite';
import {readFile, rename, writeFile} from 'node:fs/promises';
import {mergeDiagramEdits, validateDiagramEdits} from './src/japan-diagram-edits.js';

function sourceEditor() {
 const file = new URL('./src/japan-diagram-edits.json', import.meta.url);
 const temporary = new URL('./src/.japan-diagram-edits.tmp', import.meta.url);
 let writing = false;
 return {
  name: 'rail-diagram-source-editor',
  configureServer(server) {
   server.middlewares.use('/__rail/diagram-edits', async (request, response) => {
    const local = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
    const host = request.headers.host ?? '';
    const loopbackHost = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host);
    if (request.method === 'GET' && local.has(request.socket.remoteAddress) && loopbackHost) {
     response.statusCode = 204;
     response.end();
     return;
    }
    if (request.method !== 'POST' || !local.has(request.socket.remoteAddress) || !loopbackHost ||
        !['http', 'https'].some(protocol => request.headers.origin === `${protocol}://${host}`) ||
        request.headers['content-type'] !== 'application/json') {
     response.statusCode = 403;
     response.end();
     return;
    }
    if (writing) {
     response.statusCode = 409;
     response.end();
     return;
    }
    writing = true;
    try {
     let body = '';
     for await (const chunk of request) {
      body += chunk;
      if (body.length > 200000) throw new Error('Request too large');
     }
     const patch = validateDiagramEdits(JSON.parse(body));
     const current = validateDiagramEdits(JSON.parse(await readFile(file, 'utf8')));
     const data = mergeDiagramEdits(current, patch);
     await writeFile(temporary, JSON.stringify(data, null, 2) + '\n');
     await rename(temporary, file);
     response.statusCode = 204;
    } catch {
     response.statusCode = 400;
    } finally {
     writing = false;
     response.end();
    }
   });
  }
 };
}

export default defineConfig(({command}) => ({
 publicDir: 'public-japan',
 plugins: command === 'serve' && process.env.RAIL_DEV_WRITE === '1' ? [sourceEditor()] : []
}));
