// Local static preview. Explicit allowlist prevents serving backend secrets.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg' };
const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let pathname;
    try { pathname = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname); }
    catch { res.writeHead(400).end(); return; }
    if (!/^\/(?:[\w-]+\.html|(?:js|css|assets|shared)\/[\w./-]+)$/.test(pathname)) { res.writeHead(404).end(); return; }
    const file = path.resolve(root, '.' + pathname);
    if (!file.startsWith(root + path.sep) || !mime[path.extname(file)] || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
    res.setHeader('Content-Type', mime[path.extname(file)]);
    res.setHeader('Cache-Control', 'no-store');
    fs.createReadStream(file).pipe(res);
});
server.listen(5500, '127.0.0.1', () => console.log('Local: http://127.0.0.1:5500'));
