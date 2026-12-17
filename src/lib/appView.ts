export type AppView = 'landing' | 'analysis' | 'play';

/**
 * Tarayıcının geri/ileri kaydından açılacak ekranı bulur. Yüklü maç yoksa analiz ekranı çizilemez
 * (eskiden boş, siyah bir sayfa kalıyordu); bu durumda ana sayfaya dönülür.
 */
export function resolveHistoryView(requested: unknown, hasGame: boolean): AppView {
  if (requested === 'play') return 'play';
  if (requested === 'analysis' && hasGame) return 'analysis';
  return 'landing';
}
