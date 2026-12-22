// Servidor local do BRASFC Online para a auditoria visual: o Worker de verdade (Miniflare, o mesmo dos
// testes do servidor) atrás de um HTTP comum, com WebSocket. Nada aqui fala com a produção.
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const serverRequire = createRequire(path.join(root, 'server/package.json'));

export async function startServer(port = 8799) {
  const { WebSocketServer } = serverRequire('ws');
  const { start } = await import(path.join(root, 'server/test/helpers.mjs'));
  const env = await start({ GOOGLE_CLIENT_IDS: '', ALLOWED_ORIGINS: '*', LIVE_CLOCK: process.env.LIVE_CLOCK || '200' });
  await env.seedCatalog();
  const wss = new WebSocketServer({ noServer: true });
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS', 'Access-Control-Expose-Headers': '*' };
  const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
    const chunks = []; for await (const chunk of req) chunks.push(chunk);
    const headers = { ...req.headers }; delete headers.host; headers['CF-Connecting-IP'] ||= '10.9.9.9';
    try {
      const reply = await env.mf.dispatchFetch('https://api.example' + req.url, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
      const out = Object.fromEntries(reply.headers);
      for (const name of ['content-encoding', 'content-length', 'transfer-encoding']) delete out[name];
      res.writeHead(reply.status, { ...out, ...cors }); res.end(Buffer.from(await reply.arrayBuffer()));
    } catch (error) { res.writeHead(500, cors); res.end(String(error)); }
  });
  server.on('upgrade', async (req, socket, head) => {
    try {
      const reply = await env.mf.dispatchFetch('https://api.example' + req.url, { headers: { Upgrade: 'websocket', 'CF-Connecting-IP': '10.9.9.9' } });
      const inner = reply.webSocket; if (!inner) { socket.destroy(); return; }
      inner.accept();
      wss.handleUpgrade(req, socket, head, client => {
        inner.addEventListener('message', event => { try { client.send(typeof event.data === 'string' ? event.data : Buffer.from(event.data)); } catch { /* cliente saiu */ } });
        inner.addEventListener('close', () => { try { client.close(); } catch { /* já fechado */ } });
        client.on('message', (data, binary) => { try { inner.send(binary ? data : data.toString()); } catch { /* sala fechou */ } });
        client.on('close', () => { try { inner.close(1000); } catch { /* já fechado */ } });
      });
    } catch { socket.destroy(); }
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  return { url: 'http://127.0.0.1:' + port, async close() { wss.close(); server.closeAllConnections?.(); await new Promise(r => server.close(r)); await env.mf.dispose?.(); } };
}
