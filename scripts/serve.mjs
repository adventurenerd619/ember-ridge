// Tiny static server for testing in a normal browser: node scripts/serve.mjs [folder] [port]
//   main game:        node scripts/serve.mjs                 (app/renderer on 5173)
//   Cluster Edition:  node scripts/serve.mjs app/cluster 5174
import http from 'http';
import fs from 'fs';
import path from 'path';

const root = path.resolve(process.argv[2] || 'app/renderer');
const port = Number(process.argv[3] || process.env.PORT || 5173);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.map': 'application/json', '.png': 'image/png' };
http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = path.join(root, url === '/' ? 'index.html' : url);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Ember Ridge (${path.basename(root)}) at http://localhost:${port}`));
