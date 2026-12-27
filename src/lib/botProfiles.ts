import { t, msg } from '../i18n';
export interface BotProfile {
  elo: number;
  name: string;
  title: string;
  description: string;
}

export const BOT_PRESETS: BotProfile[] = [
  {
    elo: 100,
    name: msg('Acemi Çaylak'),
    title: '100 ELO',
    description: msg('Taşları yeni tanıyan, sık hata yapan başlangıç botu.'),
  },
  {
    elo: 200,
    name: msg('Minik Piyon'),
    title: '200 ELO',
    description: msg('Temel kuralları bilen ama taktikleri kolayca kaçıran bot.'),
  },
  {
    elo: 400,
    name: msg('Hızlı Başlangıç'),
    title: '400 ELO',
    description: msg('Yeni başlayanlar için ideal ısınma rakibi.'),
  },
  {
    elo: 800,
    name: msg('Kulüp Adayı'),
    title: '800 ELO',
    description: msg('Basit taş düşürmeleri yakalayan temel seviye bot.'),
  },
  {
    elo: 1200,
    name: msg('Orta Seviye'),
    title: '1200 ELO',
    description: msg('Açılış prensiplerini uygulayan dengeli kulüp rakibi.'),
  },
  {
    elo: 1600,
    name: msg('Güçlü Taktikçi'),
    title: '1600 ELO',
    description: msg('Çatal ve şiş gibi taktikleri affetmeyen sağlam rakip.'),
  },
  {
    elo: 2000,
    name: msg('Aday Usta (CM)'),
    title: '2000 ELO',
    description: msg('Konumsal oyun ve oyunsonu bilgisi güçlü usta adayı.'),
  },
  {
    elo: 2400,
    name: msg('Uluslararası Usta (IM)'),
    title: '2400 ELO',
    description: msg('Çok az hata yapan yüksek seviyeli turnuva oyuncusu.'),
  },
  {
    elo: 2800,
    name: msg('Süper GM'),
    title: '2800 ELO',
    description: msg('Dünya şampiyonluğu düzeyinde elit büyükusta.'),
  },
  {
    elo: 3200,
    name: 'Magnus Carlsen (Max)',
    title: '3200 ELO',
    description: msg('Stockfish tam gücü — neredeyse kusursuz büyükusta seviyesi.'),
  },
];

export function getBotLabelForElo(elo: number): string {
  const exact = BOT_PRESETS.find((b) => b.elo === elo);
  if (exact) return `${t(exact.name)} (${elo} ELO)`;
  if (elo >= 3000) return t('Süper Motor ({elo} ELO)', { elo });
  if (elo >= 2500) return t('Büyükusta Seviyesi ({elo} ELO)', { elo });
  if (elo >= 2000) return t('Usta Seviyesi ({elo} ELO)', { elo });
  if (elo >= 1400) return t('Kulüp Seviyesi ({elo} ELO)', { elo });
  if (elo >= 800) return t('Orta-Alt Seviye ({elo} ELO)', { elo });
  return t('Başlangıç Seviyesi ({elo} ELO)', { elo });
}

export interface TimeControlOption {
  id: string;
  label: string;
  initialSeconds: number; // 0 means unlimited
  incrementSeconds: number;
}

export const TIME_CONTROL_OPTIONS: TimeControlOption[] = [
  { id: 'unlimited', label: msg('Süresiz'), initialSeconds: 0, incrementSeconds: 0 },
  { id: '1+0', label: '1+0 Bullet', initialSeconds: 60, incrementSeconds: 0 },
  { id: '3+0', label: '3+0 Blitz', initialSeconds: 180, incrementSeconds: 0 },
  { id: '3+2', label: '3+2 Blitz', initialSeconds: 180, incrementSeconds: 2 },
  { id: '5+0', label: '5+0 Blitz', initialSeconds: 300, incrementSeconds: 0 },
  { id: '10+0', label: '10+0 Rapid', initialSeconds: 600, incrementSeconds: 0 },
  { id: '15+10', label: '15+10 Rapid', initialSeconds: 900, incrementSeconds: 10 },
];
