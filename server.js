require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY;

// Eğer .env'de API_KEY yoksa uyar
if (!API_KEY) {
  console.warn('⚠️  WARNING: API_KEY is not set in .env! Write endpoints are unprotected.');
}

// CORS: GET istekeleri herkese açık, POST'lar da accept etsin (client-side'dan da çağrılabilsin)
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Middleware: API Key Doğrulama ─────────────────────────────────────────
function requireApiKey(req, res, next) {
  if (!API_KEY) return next(); // .env yoksa geçir (development kolaylığı)

  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: API key required. Send as "Authorization: Bearer <key>"' });
  }

  const providedKey = authHeader.slice('Bearer '.length).trim();

  // Timing-safe karşılaştırma (timing attack koruması)
  const keyBuffer = Buffer.from(API_KEY);
  const providedBuffer = Buffer.from(providedKey);
  if (keyBuffer.length !== providedBuffer.length || !crypto.timingSafeEqual(keyBuffer, providedBuffer)) {
    return res.status(403).json({ error: 'Forbidden: Invalid API key.' });
  }

  next();
}

// ─── Yardımcı: bins dizinini oluştur ─────────────────────────────────────
const ensureBinsDir = () => {
  const binsDir = path.join(__dirname, 'public', 'bins');
  if (!fs.existsSync(binsDir)) fs.mkdirSync(binsDir, { recursive: true });
};

// ─── Yardımcı: bins/index.json dosyasını oku ──────────────────────────────
const binsIndexPath = path.join(__dirname, 'public', 'bins', 'index.json');

function readBinsIndex() {
  ensureBinsDir();
  if (fs.existsSync(binsIndexPath)) {
    try {
      return JSON.parse(fs.readFileSync(binsIndexPath, 'utf8')) || [];
    } catch (e) {
      console.error('Error reading index.json:', e);
      return [];
    }
  }
  // Default index if file doesn't exist
  const defaultIndex = [{ id: 'welcome', name: 'Welcome Bin' }];
  fs.writeFileSync(binsIndexPath, JSON.stringify(defaultIndex, null, 2), 'utf8');
  return defaultIndex;
}

// ─── Yardımcı: bins/index.json dosyasını güncelle ────────────────────────
function writeBinsIndex(binsArray) {
  ensureBinsDir();
  const indexData = binsArray.map(b => ({ id: b.id, name: b.name }));
  fs.writeFileSync(binsIndexPath, JSON.stringify(indexData, null, 2), 'utf8');
}

// ─── GET: Mevcut bins listesini döndür (okuma, key gerekmez) ──────────────
app.get('/api/bins', (req, res) => {
  try {
    const bins = readBinsIndex();
    res.json({ bins });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET: API Key'i döndür (SADECE localhost'tan erişilebilir) ─────────────
app.get('/api/key', (req, res) => {
  const ip = req.ip || req.connection.remoteAddress || '';
  const isLocal = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
  if (!isLocal) {
    return res.status(403).json({ error: 'Forbidden: This endpoint is only accessible from localhost.' });
  }
  res.json({ key: API_KEY || null });
});

// ─── POST: Bin kaydet (API key gerekli) ───────────────────────────────────
app.post('/api/save', requireApiKey, (req, res) => {
  try {
    const { id, name, content } = req.body;
    if (!id || !name || content === undefined) {
      return res.status(400).json({ error: 'id, name ve content zorunludur.' });
    }

    let parsedContent = typeof content === 'string' ? JSON.parse(content) : content;
    const contentString = JSON.stringify(parsedContent, null, 2);

    // 1. Statik dosyayı yaz
    ensureBinsDir();
    fs.writeFileSync(path.join(__dirname, 'public', 'bins', `${id}.json`), contentString, 'utf8');

    // 2. index.json'u güncelle
    let bins = readBinsIndex();
    const idx = bins.findIndex(b => b.id === id);
    const binMetadata = { id, name };
    if (idx > -1) {
      bins[idx] = binMetadata;
    } else {
      bins.push(binMetadata);
    }

    writeBinsIndex(bins);

    return res.json({ success: true, bins });
  } catch (err) {
    console.error('Save error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// ─── POST: Bin sil (API key gerekli) ──────────────────────────────────────
app.post('/api/delete', requireApiKey, (req, res) => {
  try {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: 'id zorunludur.' });

    const filePath = path.join(__dirname, 'public', 'bins', `${id}.json`);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    let bins = readBinsIndex().filter(b => b.id !== id);
    writeBinsIndex(bins);

    return res.json({ success: true, bins });
  } catch (err) {
    console.error('Delete error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// ─── Sunucuyu başlat ──────────────────────────────────────────────────────
app.listen(PORT, async () => {
  console.log(`\n🗃️  StaticBin Server → http://localhost:${PORT}`);
  console.log(`📂  Bins API          → http://localhost:${PORT}/bins/`);
  console.log(`🔑  API Key           → ${API_KEY || '(not set — write endpoints are open!)'}`);

  // ─── Public Tunnel (--public flag ile) ──────────────────────────────────
  if (process.argv.includes('--public')) {
    console.log('\n🌐 Starting public tunnel...');
    try {
      const localtunnel = require('localtunnel');
      const tunnel = await localtunnel({ port: PORT });

      console.log('\n╔════════════════════════════════════════════════════╗');
      console.log(`║  🌍 PUBLIC URL: ${tunnel.url.padEnd(35)}║`);
      console.log(`║  📡 Anyone can READ your bins at:                  ║`);
      console.log(`║     ${(tunnel.url + '/bins/<id>.json').padEnd(47)}║`);
      console.log(`║  ✍️  To WRITE, send Authorization header with key   ║`);
      console.log('╚════════════════════════════════════════════════════╝\n');

      // Public URL'i public/tunnel-info.json'a yaz (arayüz okuyabilsin)
      fs.writeFileSync(
        path.join(__dirname, 'public', 'tunnel-info.json'),
        JSON.stringify({ url: tunnel.url, active: true }, null, 2),
        'utf8'
      );

      tunnel.on('close', () => {
        console.log('⚠️  Tunnel closed.');
        fs.writeFileSync(
          path.join(__dirname, 'public', 'tunnel-info.json'),
          JSON.stringify({ url: null, active: false }, null, 2),
          'utf8'
        );
      });

      tunnel.on('error', (err) => {
        console.error('Tunnel error:', err.message);
      });

    } catch (err) {
      console.error('❌ Tunnel failed to start:', err.message);
    }
  } else {
    console.log('\n💡 Tip: Dışarıdan erişim için:  node server.js --public\n');
  }
});
