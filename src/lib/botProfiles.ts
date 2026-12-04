export interface BotProfile {
  elo: number;
  name: string;
  title: string;
  badge: string;
  description: string;
}

export const BOT_PRESETS: BotProfile[] = [
  {
    elo: 100,
    name: 'Acemi Çaylak',
    title: '100 ELO',
    badge: '🐣',
    description: 'Taşları yeni tanıyan, sık hata yapan başlangıç botu.',
  },
  {
    elo: 200,
    name: 'Minik Piyon',
    title: '200 ELO',
    badge: '♟️',
    description: 'Temel kuralları bilen ama taktikleri kolayca kaçıran bot.',
  },
  {
    elo: 400,
    name: 'Hızlı Başlangıç',
    title: '400 ELO',
    badge: '🌱',
    description: 'Yeni başlayanlar için ideal ısınma rakibi.',
  },
  {
    elo: 800,
    name: 'Kulüp Adayı',
    title: '800 ELO',
    badge: '🛡️',
    description: 'Basit taş düşürmeleri yakalayan temel seviye bot.',
  },
  {
    elo: 1200,
    name: 'Orta Seviye',
    title: '1200 ELO',
    badge: '⚔️',
    description: 'Açılış prensiplerini uygulayan dengeli kulüp rakibi.',
  },
  {
    elo: 1600,
    name: 'Güçlü Taktikçi',
    title: '1600 ELO',
    badge: '🎯',
    description: 'Çatal ve şiş gibi taktikleri affetmeyen sağlam rakip.',
  },
  {
    elo: 2000,
    name: 'Aday Usta (CM)',
    title: '2000 ELO',
    badge: '🏅',
    description: 'Konumsal oyun ve oyunsonu bilgisi güçlü usta adayı.',
  },
  {
    elo: 2400,
    name: 'Uluslararası Usta (IM)',
    title: '2400 ELO',
    badge: '🎖️',
    description: 'Çok az hata yapan yüksek seviyeli turnuva oyuncusu.',
  },
  {
    elo: 2800,
    name: 'Süper GM',
    title: '2800 ELO',
    badge: '👑',
    description: 'Dünya şampiyonluğu düzeyinde elit büyükusta.',
  },
  {
    elo: 3200,
    name: 'Magnus Carlsen (Max)',
    title: '3200 ELO',
    badge: '🐐',
    description: 'Stockfish tam gücü — neredeyse kusursuz büyükusta seviyesi.',
  },
];

export function getBotLabelForElo(elo: number): string {
  const exact = BOT_PRESETS.find((b) => b.elo === elo);
  if (exact) return `${exact.badge} ${exact.name} (${elo} ELO)`;
  if (elo >= 3000) return `🐐 Süper Motor (${elo} ELO)`;
  if (elo >= 2500) return `👑 Büyükusta Seviyesi (${elo} ELO)`;
  if (elo >= 2000) return `🏅 Usta Seviyesi (${elo} ELO)`;
  if (elo >= 1400) return `🎯 Kulüp Seviyesi (${elo} ELO)`;
  if (elo >= 800) return `⚔️ Orta-Alt Seviye (${elo} ELO)`;
  return `🐣 Başlangıç Seviyesi (${elo} ELO)`;
}

export interface TimeControlOption {
  id: string;
  label: string;
  initialSeconds: number; // 0 means unlimited
  incrementSeconds: number;
}

export const TIME_CONTROL_OPTIONS: TimeControlOption[] = [
  { id: 'unlimited', label: 'Süresiz', initialSeconds: 0, incrementSeconds: 0 },
  { id: '1+0', label: '1+0 Bullet', initialSeconds: 60, incrementSeconds: 0 },
  { id: '3+0', label: '3+0 Blitz', initialSeconds: 180, incrementSeconds: 0 },
  { id: '3+2', label: '3+2 Blitz', initialSeconds: 180, incrementSeconds: 2 },
  { id: '5+0', label: '5+0 Blitz', initialSeconds: 300, incrementSeconds: 0 },
  { id: '10+0', label: '10+0 Rapid', initialSeconds: 600, incrementSeconds: 0 },
  { id: '15+10', label: '15+10 Rapid', initialSeconds: 900, incrementSeconds: 10 },
];
