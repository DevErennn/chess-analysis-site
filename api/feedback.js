const TYPES = { suggestion: '💡 Yeni Özellik / Öneri', bug: '🐛 Hata Bildirimi', praise: '✨ Beğeni / Teşekkür', other: '💬 Genel Görüş' };
const COLORS = { suggestion: 0x81b64c, bug: 0xfa412d, praise: 0x26c2a3, other: 0x5c8bb0 };
const ALLOWED_ORIGINS = ['https://chess-analysis-site.vercel.app', 'http://localhost:3000'];
const hits = new Map();

const clip = (v, n) => String(v ?? '').trim().slice(0, n);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const origin = req.headers.origin || '';
  if (!ALLOWED_ORIGINS.includes(origin)) return res.status(403).json({ error: 'Forbidden' });

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 3) return res.status(429).json({ error: 'Too many requests' });
  hits.set(ip, [...recent, now]);

  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return res.status(500).json({ error: 'Server not configured' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const type = TYPES[body?.type] ? body.type : 'other';
    const message = clip(body?.message, 1500);
    if (!message) return res.status(400).json({ error: 'Message is required' });

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Chess Review Bildirim',
        allowed_mentions: { parse: [] },
        embeds: [{
          title: `♟️ ${TYPES[type]}`,
          description: message,
          color: COLORS[type],
          fields: [
            { name: '👤 İsim', value: clip(body?.name, 80) || 'Belirtilmedi', inline: true },
            { name: '📧 E-posta', value: clip(body?.email, 120) || 'Belirtilmedi', inline: true },
          ],
          timestamp: new Date().toISOString(),
        }],
      }),
    });

    return response.ok
      ? res.status(200).json({ success: true })
      : res.status(502).json({ error: 'Failed to deliver feedback' });
  } catch {
    return res.status(500).json({ error: 'Internal server error' });
  }
}