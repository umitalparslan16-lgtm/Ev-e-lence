import data from '../data/ezber.json';
import { getState, update, bugun, type State, type EzDurum } from './store';
import type { DuaAgac, Asama } from '../garden3d/duaYolu';

// Ezber: dualar ve kısa sureler. Metinler data/ezber-metin.json, uygulama verisi src/data/ezber.json
// (scripts/ezber-ses.py üretir). Kurallar (kullanıcı onayladı, 8 Aralık 2026):
// - 3 adım: 1 dinle ve söyle (parça parça), 2 saklı kelimeler (4 tur), 3 ezbere oku (kayıt, anne-babaya gönder).
// - Her biten tur (bir parça öğrenmek, bir saklı tur, gönderilen okuma, ezberlenmiş duanın tekrarı): 1 ⭐, uzun duada 2 ⭐.
//   Günlük sınır yok.
// - Ebeveyn onaylayınca: kısa 3 🌟 + 3 ⭐, orta 5 + 5, uzun 7 + 7, büyük 8 + 8. "Biliyor" denen duada yarısı.
//   (8 Aralık 2026: kullanıcı "çok yıldız veriyor" dedi, ilk değerler tur 2/3, onay 4/6/9/10 idi; birer ikişer azaltıldı.)
// - Pekiştirme (💧 ağacı sula): onaydan 1, 3, 7, 15, 30, 60 gün sonra; her sulama 1 ⭐. Gecikince ceza yok.

export type Ses = 'cocuk' | 'hoca';
export type Boy = 'kisa' | 'orta' | 'uzun' | 'buyuk';
/** Bir parçanın sesi: [dosya ("ezber/..." ya da "husary:SSSAAA"), başlangıç sn, bitiş sn]. */
export type SesParca = [string, number, number];
export type Dua = {
  id: string;
  ad: string;
  bolum: string;
  boy: Boy;
  p: string[][]; // parçaların kelimeleri
  ay?: string[]; // Kur'an'dan olanlarda her parçanın ayeti
  ses: Partial<Record<Ses, SesParca[]>>;
};

export const DUALAR = data.dualar as unknown as Dua[];
export const BOLUMLER = data.bolumler as [string, string][];
export const dua = (id: string) => DUALAR.find((d) => d.id === id);
export const kelimeSayisi = (d: Dua) => d.p.reduce((n, p) => n + p.length, 0);

export const ODUL: Record<Boy, number> = { kisa: 3, orta: 5, uzun: 7, buyuk: 8 };
export const onayOdulu = (d: Dua, e?: EzDurum) => (e?.biliyor ? Math.ceil(ODUL[d.boy] / 2) : ODUL[d.boy]);
export const turOdulu = (d: Dua) => (d.boy === 'uzun' || d.boy === 'buyuk' ? 2 : 1);
/** Sulamalar arası gün: onaydan 1, 3, 7, 15, 30, 60 gün sonra; sonra iki ayda bir. */
export const ARALIK = [1, 2, 4, 8, 15, 30, 60];
export const SAKLI_TUR = 4;
/** Çok kısa dualarda (Eûzü-Besmele, Kelime-i tevhid gibi) saklı kelimeler adımı atlanır. */
export const sakliVar = (d: Dua) => kelimeSayisi(d) >= 10;

export function gunEkle(gun: string, n: number) {
  const [y, m, d] = gun.split('-').map(Number);
  return new Date(y, m - 1, d + n).toLocaleDateString('sv');
}

/** Bu duada çalınacak ses: seçilen (duaya özel ya da genel ayar), yoksa öbürü, hiç yoksa null. */
export function sesi(s: State, d: Dua): { ses: Ses; p: SesParca[]; secilen: Ses } | null {
  const secilen = s.ezberSesi[d.id] ?? s.settings.ezberSes;
  const obur: Ses = secilen === 'cocuk' ? 'hoca' : 'cocuk';
  if (d.ses[secilen]) return { ses: secilen, p: d.ses[secilen]!, secilen };
  if (d.ses[obur]) return { ses: obur, p: d.ses[obur]!, secilen };
  return null;
}

// ---- Sıra ve hâller ----
export type Hal = 'sira' | 'calisiyor' | 'bekliyor' | 'bitti';

/** Ebeveynin sırasıyla bütün dualar (günlük dualar yalnız açıksa). */
export function sira(s: State): Dua[] {
  const ids = s.ezberSira.filter((id) => dua(id));
  const hepsi = [...ids, ...DUALAR.map((d) => d.id).filter((id) => !ids.includes(id))];
  return hepsi.map((id) => dua(id)!).filter((d) => d.bolum !== 'gunluk' || s.settings.gunlukDua || s.ezber[d.id]);
}

export function hal(s: State, id: string): Hal {
  const e = s.ezber[id];
  if (!e) return 'sira';
  if (e.onay) return 'bitti';
  if (e.gonderildi) return 'bekliyor';
  return 'calisiyor';
}

/** Şu an ezberlenen: sırada yarım kalmış ilk dua, yoksa sırada bekleyen ilk dua. */
export function simdiki(s: State): Dua | undefined {
  const l = sira(s);
  return l.find((d) => hal(s, d.id) === 'calisiyor') ?? l.find((d) => hal(s, d.id) === 'sira');
}

/** Çocuk bu duayı açabilir mi (sıradaki dualar şimdikinden önce açılmaz). */
export const acilir = (s: State, id: string) => hal(s, id) !== 'sira' || simdiki(s)?.id === id;

export const bekleyenler = (s: State) => sira(s).filter((d) => hal(s, d.id) === 'bekliyor');
export const ezberlenenler = (s: State) =>
  DUALAR.filter((d) => s.ezber[d.id]?.onay).sort((a, b) => (s.ezber[a.id].onay! < s.ezber[b.id].onay! ? -1 : 1));
/** Sulama zamanı gelmiş (susamış) dualar. */
export const susayanlar = (s: State) => ezberlenenler(s).filter((d) => (s.ezber[d.id].sula?.gun ?? '9999') <= bugun());
export const torenBekleyen = (s: State) => DUALAR.find((d) => s.ezber[d.id]?.toren);

// ---- Değişiklikler (yıldız yalnız eklenir, hiç azaltılmaz) ----
const yeni = (yer?: number): EzDurum => ({ adim: 1, parca: 0, tur: 0, bas: bugun(), zor: [], yer });

/** Dua yolunda sıradaki boş ağaç yeri (kapıya en yakından dolar). */
function bosYer(s: State) {
  const dolu = new Set(agaclar(s).map((a) => a.yer));
  let i = 0;
  while (dolu.has(i)) i++;
  return i;
}

function yildiz(d: State, n: number) {
  d.seeds += n;
  d.totalStars += n;
}

/** Duaya başla (ilk açılışta). */
export function basla(id: string) {
  if (!dua(id) || getState().ezber[id]) return;
  update((d) => void (d.ezber[id] = yeni(bosYer(d))));
}

/** 1. adım: bir parça öğrenildi (ısınma + yeni parça + hepsi birlikte bitti). Kazanılan ⭐ döner. */
export function parcaOgrendi(id: string) {
  const du = dua(id)!;
  const e = getState().ezber[id];
  if (!e || e.adim !== 1 || e.gonderildi || e.onay) return 0;
  const g = turOdulu(du);
  update((d) => {
    const x = d.ezber[id];
    x.parca = Math.min(du.p.length, x.parca + 1);
    x.son = bugun();
    if (x.parca >= du.p.length) x.adim = sakliVar(du) ? 2 : 3;
    yildiz(d, g);
  });
  return g;
}

/** 2. adım: bir saklı kelimeler turu bitti. */
export function sakliTur(id: string) {
  const du = dua(id)!;
  const e = getState().ezber[id];
  if (!e || e.adim !== 2 || e.gonderildi || e.onay) return 0;
  const g = turOdulu(du);
  update((d) => {
    const x = d.ezber[id];
    x.tur = Math.min(SAKLI_TUR, x.tur + 1);
    x.son = bugun();
    if (x.tur >= SAKLI_TUR) x.adim = 3;
    yildiz(d, g);
  });
  return g;
}

/** Ezberlenmiş ya da onay bekleyen bir duanın tekrar turu. */
export function tekrarTur(id: string) {
  const du = dua(id)!;
  const h = hal(getState(), id);
  if (h !== 'bitti' && h !== 'bekliyor') return 0;
  const g = turOdulu(du);
  update((d) => {
    d.ezber[id].son = bugun();
    yildiz(d, g);
  });
  return g;
}

/** 3. adım: ezbere okuma anne-babaya gönderildi (kayıt ezbKey ile saklanır). */
export function gonder(id: string) {
  const du = dua(id)!;
  const e = getState().ezber[id];
  if (!e || e.adim !== 3 || e.gonderildi || e.onay) return 0;
  const g = turOdulu(du);
  update((d) => {
    const x = d.ezber[id];
    x.gonderildi = Date.now();
    x.son = bugun();
    yildiz(d, g);
  });
  return g;
}

/** Ebeveyn onayı: ezberlendi. 🌟 + ⭐ ödülü, tören, sulama takvimi. Verilen ödül döner (0: onaylanamadı). */
export function onayla(id: string) {
  const du = dua(id);
  const e = getState().ezber[id];
  if (!du || !e?.gonderildi || e.onay) return 0;
  const n = onayOdulu(du, e);
  update((d) => {
    const x = d.ezber[id];
    x.onay = bugun();
    x.gonderildi = undefined;
    x.toren = true;
    x.zor = [];
    x.sula = { n: 0, gun: gunEkle(bugun(), ARALIK[0]) };
    d.gold += n;
    d.totalGold += n;
    yildiz(d, n);
  });
  return n;
}

/** Ebeveyn: "Biraz daha çalışsın" (zorlandığı parçalar ısınmada daha sık gelir). */
export function birazDaha(id: string, zor: number[]) {
  const e = getState().ezber[id];
  if (!e?.gonderildi || e.onay) return;
  update((d) => {
    const x = d.ezber[id];
    x.gonderildi = undefined;
    x.zor = [...new Set(zor)].sort((a, b) => a - b);
  });
}

/** Ebeveyn: çocuk bu duayı zaten biliyor → doğrudan 3. adım (ödülün yarısı). Geri alınınca baştan başlar. */
export function biliyor(id: string, on: boolean) {
  const du = dua(id);
  const e = getState().ezber[id];
  if (!du || e?.onay || e?.gonderildi) return;
  update((d) => {
    if (on) d.ezber[id] = { ...(d.ezber[id] ?? yeni(bosYer(d))), biliyor: true, adim: 3, parca: du.p.length, tur: SAKLI_TUR };
    else if (d.ezber[id]?.biliyor) d.ezber[id] = yeni(d.ezber[id].yer);
  });
}

/** 💧 Sulama (pekiştirme) bitti: 1 ⭐. Kolaysa aralık uzar, zorlandıysa kısalır. */
export function sulandi(id: string, kolay: boolean) {
  const e = getState().ezber[id];
  if (!e?.onay || !e.sula || e.sula.gun > bugun()) return 0;
  update((d) => {
    const x = d.ezber[id];
    const n = kolay ? x.sula!.n + 1 : Math.max(0, x.sula!.n - 1);
    x.sula = { n, gun: gunEkle(bugun(), ARALIK[Math.min(n, ARALIK.length - 1)]) };
    x.son = bugun();
    yildiz(d, 1);
  });
  return 1;
}

export const torenBitti = (id: string) => update((d) => void (d.ezber[id] && (d.ezber[id].toren = false)));

export function sesSec(id: string, ses: Ses) {
  update((d) => void (d.ezberSesi[id] = ses));
}

/** Ebeveyn sırayı değiştirir (yon: -1 yukarı, 1 aşağı). */
export function siraTasi(id: string, yon: -1 | 1) {
  const l = DUALAR.map((d) => d.id);
  const cur = getState().ezberSira.filter((x) => l.includes(x));
  const tam = [...cur, ...l.filter((x) => !cur.includes(x))];
  const i = tam.indexOf(id);
  const j = i + yon;
  if (i < 0 || j < 0 || j >= tam.length) return;
  [tam[i], tam[j]] = [tam[j], tam[i]];
  update((d) => void (d.ezberSira = tam));
}

/** Ebeveynin sırası varsayılandan farklı mı (farklıysa "varsayılan sıraya dön" düğmesi görünür). */
export const siraDegisti = (s: State) => {
  const l = DUALAR.map((d) => d.id);
  const cur = s.ezberSira.filter((x) => l.includes(x));
  return cur.some((x, i) => x !== l[i]);
};

/** Ebeveyn varsayılan sıraya döner (Temel, Namaz duaları, Sureler, Büyük dualar, Günlük dualar). İlerleme değişmez. */
export const siraSifirla = () => update((d) => void (d.ezberSira = []));

/** Ezber kayıtlarının anahtarları (IndexedDB). ezb: çocuğun gönderdiği ezbere okuma (albüm), ezs: ebeveynin parça kaydı. */
export const ezbKey = (id: string) => `ezb:${id}`;
export const ezsKey = (id: string, k: number) => `ezs:${id}:${k}`;

// ---- Dua yolu (bahçe) ----
/** Ağacın aşaması: başladı tohum, 1. adım fidan, 2. adım genç, 3. adım (ve onay beklerken) büyük, onay çiçek. */
export function agacAsamasi(d: Dua, e: EzDurum): { asama: Asama; boy: number } {
  if (e.onay) return { asama: 'cicek', boy: 1 };
  if (e.adim === 3) return { asama: 'buyuk', boy: 1 };
  if (e.adim === 2) return { asama: 'genc', boy: 0.86 + (0.14 * e.tur) / SAKLI_TUR };
  if (e.parca > 0) return { asama: 'fidan', boy: 0.82 + (0.18 * e.parca) / d.p.length };
  return { asama: 'tohum', boy: 1 };
}

/** Dua yolunun ağaçları: başlanan her dua. Yeri başlarken verilir; yeri olmayan (eski) kayıtlar başlama sırasıyla boşlara. */
export function agaclar(s: State): DuaAgac[] {
  const l = DUALAR.filter((d) => s.ezber[d.id]);
  const dolu = new Set(l.map((d) => s.ezber[d.id].yer).filter((y): y is number => y !== undefined));
  let bos = 0;
  const siradaki = () => {
    while (dolu.has(bos)) bos++;
    dolu.add(bos);
    return bos;
  };
  const yersiz = l.filter((d) => s.ezber[d.id].yer === undefined).sort((a, b) => (s.ezber[a.id].bas < s.ezber[b.id].bas ? -1 : s.ezber[a.id].bas > s.ezber[b.id].bas ? 1 : 0));
  const yeri = new Map(yersiz.map((d) => [d.id, siradaki()]));
  const bugunku = bugun();
  return l.map((d) => {
    const e = s.ezber[d.id];
    return { id: d.id, ad: d.ad, yer: e.yer ?? yeri.get(d.id)!, ...agacAsamasi(d, e), susadi: !!e.onay && (e.sula?.gun ?? '9999') <= bugunku };
  });
}
