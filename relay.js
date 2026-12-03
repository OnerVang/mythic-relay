const http = require('http');
const https = require('https');
const WebSocket = require('ws');

const port = process.env.PORT || 8080;
const GITHUB_RAW = 'https://githubusercontent.com';

function proxyUrl(targetUrl, res, depth = 0) {
  if (depth > 5) { res.writeHead(502); res.end('Too many redirects'); return; }
  https.get(targetUrl, { headers: { 'User-Agent': 'MythicRelay/1.0' } }, ghRes => {
    if ((ghRes.statusCode === 301 || ghRes.statusCode === 302) && ghRes.headers.location) {
      proxyUrl(ghRes.headers.location, res, depth + 1);
      return;
    }
    if (ghRes.statusCode === 200) {
      res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
      ghRes.pipe(res);
    } else {
      res.writeHead(ghRes.statusCode || 404);
      res.end('GitHub status: ' + ghRes.statusCode);
    }
  }).on('error', err => {
    res.writeHead(500);
    res.end('Fetch error: ' + err.message);
  });
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const cleanUrl = req.url.split('?')[0];

  if (cleanUrl === '/version.txt' || cleanUrl === '/update.pck') {
    proxyUrl(GITHUB_RAW + cleanUrl + '?t=' + Date.now(), res);
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Mythic Relay & Updater Online');
});

const wss = new WebSocket.Server({ server });
const rooms = new Map();

wss.on('connection', ws => {
  let currentRoom = null;
  ws.on('message', raw => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.room) {
        if (currentRoom !== msg.room) {
          if (currentRoom && rooms.has(currentRoom)) rooms.get(currentRoom).delete(ws);
          currentRoom = msg.room;
          if (!rooms.has(currentRoom)) rooms.set(currentRoom, new Set());
          rooms.get(currentRoom).add(ws);
        }
        for (const client of rooms.get(currentRoom)) {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(raw.toString());
          }
        }
      }
    } catch (e) {}
  });

  ws.on('close', () => {
    if (currentRoom && rooms.has(currentRoom)) {
      rooms.get(currentRoom).delete(ws);
      if (rooms.get(currentRoom).size === 0) rooms.delete(currentRoom);
    }
  });
});

server.listen(port, '0.0.0.0', () => console.log('Mythic Server running on port', port));
