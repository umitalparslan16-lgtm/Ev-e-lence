// Bahçe dükkânının bütün ürünleri tek yerde. Fiyatlar ve hangi yıldızla alındığı burada değişir.
// ⭐ (seeds) = yapılan şeyler (bitkiler, oyun alanı ve süsleri, bahçe süsleri); 🌟 (gold) = canlılar (kedinin hediyeleri,
// süsleri, ikramı, dostlar).
// Satın alma yalnızca store.ts › satinAl() ile yapılır.

export type Para = 'seeds' | 'gold';
export type Bolum = 'bitki' | 'oyuncak' | 'sus' | 'ikram' | 'dost' | 'oyun' | 'cit' | 'avlu';
/** Kedinin süslerinin takıldığı yer: her yerde aynı anda bir süs. */
export type Yuva = 'bas' | 'yuz' | 'boyun' | 'sirt' | 'ayak';

export type Urun = {
  id: string; // durumda saklanan ad (eski hediyelerde emojinin kendisi)
  ico: string;
  ad: string;
  para: Para;
  fiyat: number;
  bolum: Bolum;
  yuva?: Yuva;
  /** Tekrar alınabilenlerde en çok kaç tane (çit ve bahçe süsleri: her biri sıradaki yerine kendiliğinden konur). */
  adet?: number;
};

const bitki = (ico: string, ad: string, fiyat: number): Urun => ({ id: ico, ico, ad, para: 'seeds', fiyat, bolum: 'bitki' });
const oyuncak = (ico: string, ad: string, fiyat: number): Urun => ({ id: ico, ico, ad, para: 'gold', fiyat, bolum: 'oyuncak' });
const sus = (id: string, ico: string, ad: string, fiyat: number, yuva: Yuva): Urun => ({ id, ico, ad, para: 'gold', fiyat, bolum: 'sus', yuva });
const dost = (id: string, ico: string, ad: string, fiyat: number): Urun => ({ id, ico, ad, para: 'gold', fiyat, bolum: 'dost' });
const oyun = (id: string, ico: string, ad: string, fiyat: number): Urun => ({ id, ico, ad, para: 'seeds', fiyat, bolum: 'oyun' });
const cit = (id: string, ico: string, ad: string, fiyat: number, adet: number): Urun => ({ id, ico, ad, para: 'seeds', fiyat, bolum: 'cit', adet });
const avlu = (id: string, ico: string, ad: string, fiyat: number, adet = 1): Urun => ({ id, ico, ad, para: 'seeds', fiyat, bolum: 'avlu', adet });

/** Oyun alanındaki yer sayısı (3 sütun × 4 sıra). */
export const OYUN_YER = 12;

export const URUNLER: Urun[] = [
  bitki('🌷', 'Lale', 1),
  bitki('🌻', 'Ayçiçeği', 1),
  bitki('🌹', 'Gül', 1),
  bitki('🌼', 'Papatya', 1),
  bitki('🌳', 'Ağaç', 3),
  bitki('🍎', 'Elma ağacı', 3),

  oyuncak('🧶', 'Yün yumağı', 1),
  oyuncak('🐟', 'Peluş balık', 1),
  oyuncak('🎀', 'Kurdele', 1),
  oyuncak('🐭', 'Oyuncak fare', 1),
  oyuncak('⚽', 'Zilli top', 1),
  oyuncak('🦋', 'Kelebek', 1),
  oyuncak('🪶', 'Tüylü olta', 1),
  oyuncak('🧸', 'Ayıcık', 1),
  oyuncak('🥣', 'Mama kabı', 1),
  oyuncak('🎈', 'Balonlar', 1),
  oyuncak('🛏️', 'Yatak', 2),
  oyuncak('🧺', 'Sepet', 2),
  oyuncak('🌈', 'Tünel', 2),
  oyuncak('🏰', 'Kedi şatosu', 3),

  sus('tasma', '🔔', 'Çıngıraklı tasma', 1, 'boyun'),
  sus('atki', '🧣', 'Atkı', 1, 'boyun'),
  sus('cicek', '💐', 'Çiçek tacı', 1, 'bas'),
  sus('sapka', '🎩', 'Şapka', 2, 'bas'),
  sus('gozluk', '👓', 'Gözlük', 2, 'yuz'),
  sus('canta', '🎒', 'Sırt çantası', 2, 'sirt'),
  sus('patik', '🧦', 'Patikler', 2, 'ayak'),
  sus('tac', '👑', 'Taç', 3, 'bas'),
  // 8 Aralık 2026'da eklenenler
  sus('fiyonk', '🎀', 'Mor fiyonk', 1, 'bas'),
  sus('madalya', '🏅', 'Madalya', 2, 'boyun'),
  sus('yildizgoz', '🕶️', 'Yıldız gözlük', 2, 'yuz'),
  sus('hasir', '👒', 'Hasır şapka', 2, 'bas'),
  sus('cizme', '👢', 'Çizmeler', 2, 'ayak'),
  sus('pelerin', '🦸', 'Mor pelerin', 3, 'sirt'),
  sus('kanat', '🦋', 'Kelebek kanatları', 3, 'sirt'),

  { id: 'sut', ico: '🥛', ad: 'Süt', para: 'gold', fiyat: 1, bolum: 'ikram' },
  { id: 'balik', ico: '🐟', ad: 'Balık', para: 'gold', fiyat: 1, bolum: 'ikram' },

  // Yeni dostlar bilerek pahalı: birkaç sayfanın onaylı okuması (kullanıcının isteği).
  dost('kaplumbaga', '🐢', 'Kaplumbağa', 8),
  dost('tavsan', '🐰', 'Tavşan', 10),
  dost('civciv', '🐥', 'Tavuk ve civcivler', 12),
  dost('kuzu', '🐑', 'Kuzu', 15),
  // 8 Aralık 2026'da eklenenler
  dost('japon', '🐠', 'Japon balıkları', 6),
  dost('kirpi', '🦔', 'Kirpi', 8),
  dost('sincap', '🐿️', 'Sincap', 10),
  dost('keci', '🐐', 'Keçi yavrusu', 14),

  // Oyun alanı (⭐): alınınca çocuk parlayan bir yere koyar; yeri değiştirilir, çevrilir, satılmaz.
  oyun('yayliat', '🐴', 'Yaylı at', 3),
  oyun('kumhavuzu', '🪣', 'Kum havuzu', 4),
  oyun('tunel', '🐛', 'Tırtıl tünel', 4),
  oyun('trambolin', '🤸', 'Trambolin', 6),
  oyun('salincak', '🪢', 'Çift salıncak', 6),
  oyun('tahterevalli', '⚖️', 'Tahterevalli', 6),
  oyun('atlikarinca', '🎠', 'Atlıkarınca', 7),
  oyun('kaydirak', '🛝', 'Kaydırak', 8),
  oyun('tophavuzu', '🔴', 'Top havuzu', 8),
  oyun('oyunevi', '🏠', 'Oyun evi', 10),

  // Oyun alanının çit süsleri (⭐): tekrar tekrar alınır, her biri sıradaki yerine kendiliğinden konur (çitin üstü ve
  // dışı; çocukların yürüdüğü yollar boş kalır). adet = o süsün yer sayısı.
  cit('saksi', '🪴', 'Çiçek kutusu', 1, 6),
  cit('firildak', '🌀', 'Fırıldak', 1, 6),
  cit('balon', '🎈', 'Balonlar', 1, 4),
  cit('fener', '🏮', 'Fener', 2, 4),

  // Bahçe süsleri (⭐, 8 Aralık 2026): ev ile ahırın arasındaki avlu, ön bahçe ve evin arkası. Her birinin yeri
  // bellidir (world.ts › AVLU_YER); tekrar alınabilenler (adet > 1) sıradaki yerine kendiliğinden konur.
  avlu('lamba', '💡', 'Bahçe feneri', 1, 6),
  avlu('lavanta', '💐', 'Lavanta tarhı', 2, 4),
  avlu('piknik', '🧺', 'Piknik örtüsü', 5),
  avlu('ucanbalon', '🎈', 'Uçan balon', 8),
  avlu('cesme', '⛲', 'Çeşme', 12),
  avlu('degirmen', '🌬️', 'Yel değirmeni', 15),
];

const BY_ID = new Map(URUNLER.map((u) => [u.id, u]));
export const urun = (id: string) => BY_ID.get(id);
export const bolumu = (b: Bolum) => URUNLER.filter((u) => u.bolum === b);
export const PARA_ICO: Record<Para, string> = { seeds: '⭐', gold: '🌟' };
