/**
 * Local LAN / Hotspot Relay Server cho GNav Nội Bộ <-> Xiaomi Smart Band 9 (Vela QuickApp)
 * Không cần cài đặt thư viện ngoài. Chạy bằng lệnh: node local-lan-relay.js
 */
const http = require('http');
const os = require('os');

const PORT = process.env.PORT || 18990;
const rooms = new Map();

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const match = (req.url || '').match(/^\/room\/([a-zA-Z0-9_-]+)/);
  if (!match) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, service: 'GNav Vela Map Relay', activeRooms: rooms.size }));
    return;
  }

  const pin = match[1];

  if (req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 32000) req.destroy();
    });
    req.on('end', () => {
      rooms.set(pin, { payload: body, updatedAt: Date.now() });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":1}');
    });
    return;
  }

  if (req.method === 'GET') {
    const item = rooms.get(pin);
    if (!item) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end('{"error":"empty"}');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(item.payload);
    return;
  }

  res.writeHead(405);
  res.end();
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('====================================================');
  console.log(`🚀 GNav Vela Map Relay đang chạy tại cổng ${PORT}`);
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`👉 Nhập URL này vào App điện thoại & Đồng hồ: http://${net.address}:${PORT}`);
      }
    }
  }
  console.log('====================================================');
});
