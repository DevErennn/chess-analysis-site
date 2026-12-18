const TYPES = { suggestion: '💡 Yeni Özellik / Öneri', bug: '🐛 Hata Bildirimi', praise: '✨ Beğeni / Teşekkür', other: '💬 Genel Görüş' };
const COLORS = { suggestion: 0x81b64c, bug: 0xfa412d, praise: 0x26c2a3, other: 0x5c8bb0 };
const ALLOWED_ORIGINS = ['https://chess-analysis-site.vercel.app', 'http://localhost:3000'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WINDOW_MS = 60_000;
const MAX_PER_IP = 3;
const MAX_TOTAL = 20;

// Best effort: bu sayaç yalnızca tek bir sunucu örneğinde geçerlidir.
// Kalıcı limit Vercel Firewall'daki rate limit kuralıyla sağlanmalıdır.
let hits = [];

const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
// Discord markdown'ını etkisizleştirir (ör. [sahte metin](https://kotu.site) linkleri)
const escapeMd = (s) => s.replace(/[\\`*_~|<>[\]()#]/g, '\\$&');

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const origin = req.headers.origin || '';
  if (!ALLOWED_ORIGINS.includes(origin)) return res.status(403).json({ error: 'Forbidden' });

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  hits = hits.filter((h) => now - h.time < WINDOW_MS);
  if (hits.length >= MAX_TOTAL || hits.filter((h) => h.ip === ip).length >= MAX_PER_IP) {
    console.warn('feedback: rate limited');
    return res.status(429).json({ error: 'Too many requests' });
  }
  hits.push({ ip, time: now });

  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    console.error('feedback: DISCORD_WEBHOOK_URL is not set');
    return res.status(500).json({ error: 'Server not configured' });
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    return res.status(400).json({ error: 'Invalid JSON' });
  }

  try {
    const type = Object.hasOwn(TYPES, body?.type) ? body.type : 'other';
    const message = clip(body?.message, 1500);
    if (!message) return res.status(400).json({ error: 'Message is required' });
    const name = clip(body?.name, 80);
    const email = clip(body?.email, 120);
    if (email && !EMAIL_RE.test(email)) return res.status(400).json({ error: 'Invalid email' });

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        username: 'Chess Review Bildirim',
        allowed_mentions: { parse: [] },
        embeds: [{
          title: `♟️ ${TYPES[type]}`,
          description: escapeMd(message),
          color: COLORS[type],
          fields: [
            { name: '👤 İsim', value: escapeMd(name) || 'Belirtilmedi', inline: true },
            { name: '📧 E-posta', value: escapeMd(email) || 'Belirtilmedi', inline: true },
          ],
          timestamp: new Date().toISOString(),
        }],
      }),
    });

    if (!response.ok) {
      console.error('feedback: Discord responded with', response.status);
      return res.status(502).json({ error: 'Failed to deliver feedback' });
    }
    return res.status(200).json({ success: true });
  } catch (err) {
    // Yalnızca hata türü loglanır: mesaj webhook URL'sini veya kişisel veri içerebilir
    console.error('feedback: delivery failed', err?.name);
    return res.status(500).json({ error: 'Internal server error' });
  }
}