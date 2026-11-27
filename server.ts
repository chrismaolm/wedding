import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Generous payload limit for high-resolution wedding photos and audio
app.use(express.json({ limit: '60mb' }));
app.use(express.urlencoded({ extended: true, limit: '60mb' }));

// Persistent data directory
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'wedding-data.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Serve uploaded photos with cache control so other browsers fetch them rapidly
app.use('/api/uploads', express.static(UPLOADS_DIR, {
  maxAge: '30d',
  immutable: true,
}));

// Default initial data fallback
const INITIAL_COUPLE = {
  partner1: '毛路明',
  partner2: '扶莹莹',
  date: '2026.11.13 农历十月初五',
  venue: '安阳市汤阴县中翊酒店水晶厅',
  quote: '执子之手，与子偕老',
  vowSnippet: '愿以柴米油盐之温情，共度往后每一个日出日落。',
};

const INITIAL_PHOTOS = [
  {
    id: 'photo-1',
    url: '/assets/images/wedding_ceremony_kiss_1793610176434.jpg',
    title: '晨光誓约',
    caption: '“在众山与晨曦的见证下，我将余生托付于你。”',
    date: '2026.10.18',
    location: '海景庄园 · 誓言长廊',
    likes: 128,
  },
  {
    id: 'photo-2',
    url: '/assets/images/wedding_bouquet_portrait_1793610193222.jpg',
    title: '纯白捧花',
    caption: '“微风轻拂过白裙与花枝，心动在此刻定格。”',
    date: '2026.10.18',
    location: '庄园后花园 · 阳光草坪',
    likes: 96,
  },
  {
    id: 'photo-3',
    url: '/assets/images/wedding_champagne_toast_1793610193307.jpg',
    title: '香槟欢庆',
    caption: '“杯盏轻碰的清脆声，是挚友亲朋最真挚的祝福。”',
    date: '2026.10.18',
    location: '橄榄树林 · 晚宴长桌',
    likes: 152,
  },
  {
    id: 'photo-4',
    url: '/assets/images/wedding_reception_dance_1793610177843.jpg',
    title: '第一支舞',
    caption: '“星光垂落在旋转的裙摆上，世界只剩下彼此的呼吸。”',
    date: '2026.10.18',
    location: '石筑礼堂 · 晚宴舞池',
    likes: 214,
  },
  {
    id: 'photo-5',
    url: '/assets/images/wedding_rings_minimal_1793610178202.jpg',
    title: '信物相牵',
    caption: '“执子之手，从青丝到白首的无言承诺。”',
    date: '2026.10.18',
    location: '晨光仪式台',
    likes: 177,
  },
];

function saveBase64Image(dataUrl: string, prefix = 'photo'): string {
  try {
    if (!dataUrl || typeof dataUrl !== 'string') return dataUrl;
    if (!dataUrl.startsWith('data:image/')) return dataUrl;

    const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
    if (!match) return dataUrl;

    let ext = match[1].toLowerCase();
    if (ext === 'jpeg') ext = 'jpg';
    if (!['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext)) {
      ext = 'jpg';
    }

    const filename = `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${ext}`;
    const filePath = path.join(UPLOADS_DIR, filename);
    const buffer = Buffer.from(match[2], 'base64');
    fs.writeFileSync(filePath, buffer);
    return `/api/uploads/${filename}`;
  } catch (err) {
    console.error('Failed to save base64 image to disk', err);
    return dataUrl;
  }
}

function getStoredData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const content = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed && Array.isArray(parsed.photos) && parsed.photos.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to read wedding data file', err);
  }
  const defaultData = {
    isDefault: true,
    photos: INITIAL_PHOTOS,
    couple: INITIAL_COUPLE,
    music: {
      source: 'builtin',
      title: 'Serenade of Love (浪漫钢琴曲)',
      artist: 'Wedding Acoustic Melody',
      volume: 0.7,
    },
  };
  saveStoredData(defaultData);
  return defaultData;
}

function saveStoredData(data: Record<string, unknown>) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save wedding data file', err);
  }
}

// --- API Endpoints ---

// Get wedding shared state
app.get('/api/wedding-data', (req, res) => {
  const data = getStoredData();
  if (fs.existsSync(AUDIO_FILE) || data.hasCustomAudio) {
    data.hasCustomAudio = true;
    data.customAudioUrl = '/api/music/audio';
  }
  res.json(data);
});

// Direct photo upload endpoint - saves file to disk and returns fast static URL
app.post('/api/photos/upload', (req, res) => {
  try {
    const { dataUrl, filename } = req.body;
    if (!dataUrl || typeof dataUrl !== 'string') {
      return res.status(400).json({ error: 'dataUrl is required' });
    }

    const savedUrl = saveBase64Image(dataUrl, 'user_photo');
    res.json({ success: true, url: savedUrl, originalName: filename });
  } catch (err) {
    console.error('Photo upload error', err);
    res.status(500).json({ error: 'Failed to process photo upload' });
  }
});

// Save or sync photos
app.post('/api/photos', (req, res) => {
  const { photos } = req.body;
  if (!Array.isArray(photos)) {
    return res.status(400).json({ error: 'photos must be an array' });
  }

  // Convert any base64 URLs to static files so wedding-data.json stays lightweight (<10KB)
  const sanitizedPhotos = photos.map((p: any, idx: number) => {
    if (p && typeof p.url === 'string' && p.url.startsWith('data:image/')) {
      const savedUrl = saveBase64Image(p.url, `photo_${idx}`);
      return { ...p, url: savedUrl };
    }
    return p;
  });

  const current = getStoredData();
  delete current.isDefault;
  current.photos = sanitizedPhotos;
  saveStoredData(current);
  res.json({ success: true, count: sanitizedPhotos.length, photos: sanitizedPhotos });
});

// Save or sync couple info
app.post('/api/couple', (req, res) => {
  const couple = (req.body && req.body.couple) ? req.body.couple : req.body;
  if (!couple || (!couple.partner1 && !couple.partner2 && !couple.venue)) {
    return res.status(400).json({ error: 'couple info required' });
  }
  const current = getStoredData();
  delete current.isDefault;
  current.couple = {
    partner1: couple.partner1 || current.couple?.partner1 || '毛路明',
    partner2: couple.partner2 || current.couple?.partner2 || '扶莹莹',
    date: couple.date || current.couple?.date || '2026.11.13 农历十月初五',
    venue: couple.venue || current.couple?.venue || '安阳市汤阴县中翊酒店水晶厅',
    quote: couple.quote || current.couple?.quote || '执子之手，与子偕老',
    vowSnippet: couple.vowSnippet || current.couple?.vowSnippet || '',
  };
  saveStoredData(current);
  res.json({ success: true, couple: current.couple });
});

// Save or sync music
const AUDIO_FILE = path.join(DATA_DIR, 'uploaded-music.mp3');

app.get('/api/music/audio', (req, res) => {
  if (fs.existsSync(AUDIO_FILE)) {
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(AUDIO_FILE, { acceptRanges: true });
  }

  // Fallback: check if stored in JSON
  const current = getStoredData();
  if (current.customAudio?.data) {
    try {
      const match = current.customAudio.data.match(/^data:([^;]+);base64,(.*)$/);
      if (match) {
        const buffer = Buffer.from(match[2], 'base64');
        fs.writeFileSync(AUDIO_FILE, buffer);
        res.setHeader('Content-Type', match[1] || 'audio/mpeg');
        return res.sendFile(AUDIO_FILE, { acceptRanges: true });
      }
    } catch (e) {
      console.error('Failed to parse stored audio', e);
    }
  }

  res.status(404).send('No audio file found');
});

// Binary / raw audio upload endpoint for large MP3 files without base64 overhead
app.post('/api/music/upload', express.raw({ type: 'audio/*', limit: '60mb' }), (req, res) => {
  try {
    const fileName = (req.query.fileName as string) || 'custom_wedding_song.mp3';
    const buffer = req.body as Buffer;
    if (!buffer || buffer.length === 0) {
      return res.status(400).json({ error: 'Empty audio buffer' });
    }

    fs.writeFileSync(AUDIO_FILE, buffer);

    const current = getStoredData();
    current.music = {
      source: 'uploaded',
      title: fileName.replace(/\.[^/.]+$/, ''),
      artist: '自选婚礼背景音乐',
      fileName: fileName,
      volume: current.music?.volume ?? 0.7,
    };
    current.hasCustomAudio = true;
    current.customAudioFileName = fileName;
    // Remove giant base64 from JSON to keep wedding-data.json lightweight
    delete current.customAudio;
    saveStoredData(current);

    const audioUrl = `/api/music/audio?t=${Date.now()}`;
    res.json({ success: true, audioUrl, fileName });
  } catch (err) {
    console.error('Failed to upload audio file', err);
    res.status(500).json({ error: 'Failed to save audio file' });
  }
});

app.post('/api/music', (req, res) => {
  const { music, customAudioDataUrl, fileName } = req.body;
  const current = getStoredData();
  if (music) {
    current.music = music;
  }
  if (customAudioDataUrl) {
    try {
      const match = customAudioDataUrl.match(/^data:([^;]+);base64,(.*)$/);
      if (match) {
        const buffer = Buffer.from(match[2], 'base64');
        fs.writeFileSync(AUDIO_FILE, buffer);
        current.hasCustomAudio = true;
        current.customAudioFileName = fileName || 'custom-music.mp3';
        delete current.customAudio;
      }
    } catch (err) {
      console.warn('Failed to write audio buffer from JSON', err);
    }
  } else if (customAudioDataUrl === null) {
    current.hasCustomAudio = false;
    delete current.customAudioFileName;
    if (fs.existsSync(AUDIO_FILE)) {
      try { fs.unlinkSync(AUDIO_FILE); } catch {}
    }
  }
  saveStoredData(current);
  res.json({ success: true, hasCustomAudio: !!current.hasCustomAudio });
});

// Like photo endpoint (increments likes on server so all guests see real-time blessings!)
app.post('/api/photos/:id/like', (req, res) => {
  const { id } = req.params;
  const current = getStoredData();
  let updatedPhoto = null;
  if (Array.isArray(current.photos)) {
    current.photos = current.photos.map((p: { id: string; likes?: number }) => {
      if (p.id === id) {
        p.likes = (p.likes || 0) + 1;
        updatedPhoto = p;
      }
      return p;
    });
    saveStoredData(current);
  }
  res.json({ success: true, photo: updatedPhoto });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
