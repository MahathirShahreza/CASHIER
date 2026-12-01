/**
 * PRIMA HOUSEWARE — Express.js Localhost & WiFi LAN 2-Way Sync Server
 * Jalankan: npm install && npm run bundle-vendor && npm start
 */
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'database.json');
const WWW_DIR = path.join(ROOT, 'www');

fs.mkdirSync(DATA_DIR, { recursive: true });
app.use(cors());
app.use(express.json({ limit: '50mb' }));

function readDB() {
  if (!fs.existsSync(DB_FILE)) {
    return { products: [], transactions: [], stockLogs: [], settings: null, updatedAt: 0 };
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
  } catch (err) {
    return { products: [], transactions: [], stockLogs: [], settings: null, updatedAt: 0 };
  }
}

function writeDB(data) {
  data.updatedAt = Date.now();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
  return data;
}

function mergeCollection(serverArr = [], clientArr = []) {
  const map = new Map();
  for (const item of serverArr) if (item && item.id) map.set(item.id, item);
  for (const item of clientArr) {
    if (!item || !item.id) continue;
    const existing = map.get(item.id);
    if (!existing || (item.updatedAt || 0) >= (existing.updatedAt || 0)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

app.get('/api/health', (req, res) => {
  const db = readDB();
  res.json({
    ok: true,
    app: 'PRIMA HOUSEWARE Express LAN Server',
    version: '1.0.0',
    serverTime: new Date().toISOString(),
    counts: {
      products: (db.products || []).filter(p => !p.deleted).length,
      transactions: (db.transactions || []).length,
      stockLogs: (db.stockLogs || []).length
    },
    updatedAt: db.updatedAt || 0
  });
});

app.get('/api/data', (req, res) => res.json(readDB()));
app.get('/api/products', (req, res) => res.json((readDB().products || []).filter(p => !p.deleted)));
app.get('/api/transactions', (req, res) => res.json(readDB().transactions || []));

app.post('/api/sync', (req, res) => {
  try {
    const incoming = req.body || {};
    const current = readDB();
    const merged = {
      products: mergeCollection(current.products, incoming.products || []),
      transactions: mergeCollection(current.transactions, incoming.transactions || []),
      stockLogs: mergeCollection(current.stockLogs, incoming.stockLogs || []),
      settings: (incoming.settings && (!current.settings || (incoming.settings.updatedAt || 0) >= (current.settings.updatedAt || 0)))
        ? incoming.settings : (current.settings || incoming.settings || null),
      updatedAt: Date.now()
    };
    writeDB(merged);
    res.json({ ok: true, syncedAt: new Date().toISOString(), data: merged });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.use(express.static(WWW_DIR));
app.get('*', (req, res) => res.sendFile(path.join(WWW_DIR, 'index.html')));

function getLocalIPs() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) ips.push({ iface: name, ip: net.address });
    }
  }
  return ips;
}

app.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalIPs();
  console.log('==============================================================');
  console.log('   PRIMA HOUSEWARE — Express.js Server & WiFi LAN Sync Aktif  ');
  console.log('==============================================================');
  console.log(`   Buka di Laptop     : http://localhost:${PORT}`);
  if (ips.length > 0) {
    ips.forEach(i => console.log(`   Hubungkan dari HP  : http://${i.ip}:${PORT}  (${i.iface})`));
  }
  console.log('   Login Admin        : username "prima" | password "houseware"');
  console.log('==============================================================');
});
