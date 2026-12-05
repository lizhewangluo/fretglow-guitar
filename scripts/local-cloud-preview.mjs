import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PREVIEW_PORT || 4173);
const HOST = process.env.PREVIEW_HOST || '0.0.0.0';
const UPSTREAM = new URL(process.env.CLOUD_API_UPSTREAM || 'https://fretglow-guitar.pages.dev');
const PROXY_URL = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || process.env.ALL_PROXY || 'http://127.0.0.1:7897';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

function createProxyAgent(proxyUrlStr) {
  if (!proxyUrlStr) return undefined;
  let proxyUrl;
  try {
    proxyUrl = new URL(proxyUrlStr);
  } catch {
    return undefined;
  }
  const agent = new https.Agent({ keepAlive: false });
  agent.createConnection = (options, cb) => {
    const targetHost = options.host || options.hostname || UPSTREAM.hostname;
    const targetPort = options.port || 443;
    const sock = net.connect(Number(proxyUrl.port) || 80, proxyUrl.hostname, () => {
      sock.write(`CONNECT ${targetHost}:${targetPort} HTTP/1.1\r\nHost: ${targetHost}:${targetPort}\r\n\r\n`);
    });
    let buf = '';
    const onData = (chunk) => {
      buf += chunk.toString('latin1');
      const idx = buf.indexOf('\r\n\r\n');
      if (idx === -1) return;
      sock.off('data', onData);
      const statusLine = buf.slice(0, buf.indexOf('\r\n'));
      if (!statusLine.includes(' 200 ')) {
        sock.destroy();
        cb(new Error(`Proxy CONNECT failed: ${statusLine}`));
        return;
      }
      const tlsSock = tls.connect({
        socket: sock,
        servername: targetHost,
      });
      cb(null, tlsSock);
    };
    sock.on('data', onData);
    sock.once('error', (err) => cb(err));
  };
  return agent;
}

const proxyAgent = createProxyAgent(PROXY_URL);

function proxyApi(req, res) {
  const headers = { ...req.headers, host: UPSTREAM.host };
  delete headers['accept-encoding'];
  if (!headers['user-agent']) headers['user-agent'] = 'Mozilla/5.0 FretGlow-LocalBridge';

  const upstreamReq = https.request(
    {
      hostname: UPSTREAM.hostname,
      port: 443,
      path: req.url,
      method: req.method,
      headers,
      agent: proxyAgent,
      timeout: 15_000,
    },
    (upstreamRes) => {
      res.writeHead(upstreamRes.statusCode || 502, upstreamRes.headers);
      upstreamRes.pipe(res);
    }
  );

  upstreamReq.on('timeout', () => {
    upstreamReq.destroy(new Error('Upstream timeout'));
  });
  upstreamReq.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    }
    res.end(JSON.stringify({ ok: false, error: `本地代理转发失败: ${err.message}` }));
  });

  req.pipe(upstreamReq);
}

function serveStatic(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  const safePath = path.normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);
  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' || path.basename(filePath) === 'sw.js' ? 'no-cache' : 'public, max-age=31536000',
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  if ((req.url || '').startsWith('/api/')) {
    proxyApi(req, res);
  } else {
    serveStatic(req, res);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`FretGlow Cloud-Bridged Preview listening on http://127.0.0.1:${PORT} -> API ${UPSTREAM.origin} (via ${PROXY_URL || 'direct'})`);
});
