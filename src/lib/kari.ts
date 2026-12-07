import BITIS from '../data/kari-bitis.json';
import type { AyahItem } from './data';

// Husarî muallim ve Minşâvî öğretici kayıtlarında kârinin okuyuşundan sonra bir kuyruk var (tekrar için bekleme ya da
// çocukların tekrarı). Dinle ekranı ayeti kâri bitirince "dinlendi" sayar; son ayette kuyruğu beklemeden kutlar.
// Ölçüm: scripts/kari-bitis.py (GitHub Actions, .github/workflows/kari-bitis.yml).

const OLCUM = BITIS as unknown as Record<string, Record<string, number> | undefined>;

/** Kârinin bu ayeti okumayı bitirdiği an (ms, dosyanın başından). Bilinmiyorsa null: dosyanın sonu beklenir. */
export function kariBitis(reciter: string, item: AyahItem): number | null {
  const olc = OLCUM[reciter]?.[item.audio];
  if (typeof olc === 'number') return olc;
  // Ölçülmemiş dosya (ör. yeni eklenen sayfa): Husarî'de son kelimenin bitişi
  const tm = reciter === 'husary' ? item.words[item.words.length - 1]?.tm : undefined;
  return tm ? tm[1] + 300 : null;
}
