import { useEffect, useState } from 'preact/hooks';
import { PAGES, ayahsOf, pageByNo, doneLine } from './data';
import { listRecKeys } from './recorder';
import { urun, OYUN_YER, type Urun } from './katalog';

/** Oku bölümünün yıldızı: okumanın tamamı 3 yıldız, en uzun okumalarda (bu kadar kelime ve üstü) 4. */
const LONG_READ_WORDS = 36;
export function readTarget(no: number) {
  const words = ayahsOf(pageByNo(no)).reduce((n, a) => n + a.words.length, 0);
  return words >= LONG_READ_WORDS ? 4 : 3;
}
/**
 * Okunan ayet sayısına göre o ana kadar hak edilen okuma yıldızı. Yıldızlar okurken parça parça gelir
 * (ör. 5 ayette 1., 3. ve 5. ayetten sonra), sonuncusu hep son ayette.
 */
function readDue(has: (key: string) => boolean, no: number) {
  const keys = ayahsOf(pageByNo(no)).map((a) => a.key);
  const c = keys.filter(has).length;
  const t = readTarget(no);
  if (!c) return 0;
  return c >= keys.length ? t : Math.min(t - 1, Math.round((c * t) / keys.length));
}

export type Section = 'listen' | 'read' | 'play';
export const SECTIONS: Section[] = ['listen', 'read', 'play'];

export type PageProg = Record<Section, boolean> & { heard: string[] };

export type GardenThing = { slot: number; kind: string };

export type Settings = {
  reciter: 'husary' | 'minshawy';
  slow: boolean;
  help: boolean; // şedde/cezim renklendirme
  sessionMin: number;
  voiceName: string;
  fontScale: number;
  readyVoice: boolean; // hazır (Emel) sesi kullan
  needApproval: boolean; // yeni durak için ebeveynin kayıtları onaylaması gereksin
  kusSesi: boolean; // ses efektleri: Hüdhüd'ün ötüşü ve kanadı, kedi, su (adı ilk ses kuşun ötüşü olduğu için böyle kaldı)
  ezberSes: 'cocuk' | 'hoca'; // ezberde okuyucunun sesi (duada o ses yoksa öbürü)
  gunlukDua: boolean; // ezber rafında günlük dualar (yemek, uyku) görünsün
};

/** Bir duanın ezber durumu (src/lib/ezber.ts). */
export type EzDurum = {
  adim: 1 | 2 | 3; // 1 dinle ve söyle, 2 saklı kelimeler, 3 ezbere oku
  parca: number; // 1. adımda öğrenilen parça sayısı
  tur: number; // 2. adımda biten tur
  bas: string; // başladığı gün
  son?: string; // en son çalıştığı gün
  gonderildi?: number; // 3. adımın kaydı anne-babaya gönderildi (zaman), onay bekliyor
  onay?: string; // ebeveynin onayladığı gün: ezberlendi
  zor: number[]; // ebeveynin "zorlandı" dediği parçalar (ısınmada daha sık gelir)
  biliyor?: boolean; // ebeveyn "biliyor" dedi: doğrudan 3. adım, ödülün yarısı
  sula?: { n: number; gun: string }; // pekiştirme: kaçıncı sulama, ne zaman
  toren?: boolean; // onaylandı, tören henüz gösterilmedi
  yer?: number; // dua yolundaki ağacının yeri (başlarken verilir, hiç değişmez)
};

/** Oyun alanında bir eşya: yer 0..OYUN_YER-1 (-1: henüz konmadı), yon 0..3 (90°'lik dönüş). */
export type OyunEsya = { id: string; yer: number; yon: number };

export type State = {
  v: number; // veri sürümü
  childName: string;
  setupDone: boolean;
  prog: Record<number, PageProg>;
  seeds: number; // harcanabilir yıldız
  gold: number; // harcanabilir altın yıldız
  totalStars: number;
  totalGold: number;
  approved: string[]; // altın yıldız verilen (ebeveynin onayladığı) ayetler
  ayahStars: string[]; // ilk kez okunup kaydedilmiş ayetler (okuma yıldızları bunlara göre verilir)
  readStars: Record<number, number>; // durak başına kazanılmış okuma yıldızı (en çok readTarget)
  recSynced: boolean; // eski kayıtların ayet yıldızları verildi mi (bir kez; sıfırlamadan sonra yeniden verilmez)
  redo: string[]; // ebeveynin "tekrar okusun" dediği ayetler
  unlocked: number; // açılmış en büyük durak (bir kez açılan bir daha kilitlenmez)
  news: number; // onayla yeni açılan durak: ana ekranda müjdelenecek (0 = yok)
  garden: GardenThing[];
  toys: string[]; // kedinin oyuncakları
  susler: string[]; // kedinin alınmış süsleri
  giyili: string[]; // kedinin şu an taktığı süsler (her yuvada en çok bir)
  dostlar: string[]; // bahçeye gelen yeni hayvanlar
  oyun: OyunEsya[]; // oyun alanının eşyaları (yer -1: alındı, henüz yerine konmadı)
  cit: string[]; // oyun alanının çit süsleri, alındıkları sırayla (aynı süs birden çok kez; n. tanesi o süsün n. yerinde)
  avlu: string[]; // bahçe süsleri (çeşme, lavanta, fener…), alındıkları sırayla; çit süsleri gibi n. tanesi n. yerinde
  ezber: Record<string, EzDurum>; // başlanan dualar
  ezberSira: string[]; // ebeveynin belirlediği sıra (boşsa varsayılan sıra; listede olmayanlar sona)
  ezberSesi: Record<string, 'cocuk' | 'hoca'>; // duaya özel seçilen ses (yoksa genel ayar)
  settings: Settings;
  day: { date: string; seconds: number; repeats: string[]; breakShown: boolean };
};

const KEY = 'hudhud-v1';
const today = () => new Date().toLocaleDateString('sv'); // YYYY-MM-DD
export const bugun = today;

const fresh = (): State => ({
  v: 5,
  childName: '',
  setupDone: false,
  prog: {},
  seeds: 0,
  gold: 0,
  totalStars: 0,
  totalGold: 0,
  approved: [],
  ayahStars: [],
  readStars: {},
  recSynced: true,
  redo: [],
  unlocked: 1,
  news: 0,
  garden: [],
  toys: [],
  susler: [],
  giyili: [],
  dostlar: [],
  oyun: [],
  cit: [],
  avlu: [],
  ezber: {},
  ezberSira: [],
  ezberSesi: {},
  settings: { reciter: 'husary', slow: false, help: true, sessionMin: 15, voiceName: '', fontScale: 1, readyVoice: true, needApproval: true, kusSesi: true,
    ezberSes: 'cocuk', gunlukDua: false },
  day: { date: today(), seconds: 0, repeats: [], breakShown: false },
});

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s) {
      // v2: eski 3. durak (Bakara 6-16 tam sayfa) artık 4 parçaya bölündü. Kazanılmış yıldızlar,
      // tohumlar ve bahçe kalır; yeni parçalar sıfırdan başlar.
      if (!s.v) {
        if (s.prog) delete s.prog[3];
        s.v = 2;
      }
      // v3: yeni durak için ebeveyn onayı. O ana kadar açılmış duraklar açık kalır.
      if (s.v < 3) {
        const full = (no: number) => {
          const p = s.prog?.[no];
          return !!(p && p.listen && p.read && p.play);
        };
        let m = 1;
        for (const p of PAGES) if (p.no > 1 && full(p.no - 1)) m = p.no;
        else if (p.no > 1) break;
        s.unlocked = m;
        s.v = 3;
      }
      // v5: Oku bölümü 3 yıldız (en uzun okumalarda 4); okurken parça parça verilir.
      // Okuması bitmiş duraklarda o bölüm için 1 yıldız almıştı: eksiği eklensin.
      if (s.v < 4) {
        const got = new Set<string>(s.ayahStars ?? []);
        s.readStars = {};
        for (const p of PAGES) {
          if (!s.prog?.[p.no]?.read) continue;
          ayahsOf(p).forEach((a) => got.add(a.key));
          const t = readTarget(p.no);
          s.seeds = (s.seeds ?? 0) + t - 1;
          s.totalStars = (s.totalStars ?? 0) + t - 1;
          s.readStars[p.no] = t;
        }
        s.ayahStars = [...got];
        s.recSynced = false; // yarım kalan duraklardaki kayıtlı ayetler: açılışta syncAyahStars
        s.v = 5;
      }
      // v4'te kısa bir süre her ayete ayrı yıldız verildi. Verilenler geri alınmaz; durağın okuma
      // yıldızı dolduysa o duraktan artık okuma yıldızı gelmez.
      if (s.v < 5) {
        const got = new Set<string>(s.ayahStars ?? []);
        s.readStars = {};
        for (const p of PAGES) {
          const c = ayahsOf(p).filter((a) => got.has(a.key)).length;
          if (c) s.readStars[p.no] = Math.min(readTarget(p.no), c);
        }
        s.v = 5;
      }
      const f = fresh();
      return { ...f, ...s, settings: { ...f.settings, ...s.settings } };
    }
  } catch {
    /* boş başla */
  }
  return fresh();
}

let state: State = load();
save(); // sürüm geçişi hemen kaydedilsin
const subs = new Set<() => void>();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* depolama dolu/kapalı olabilir */
  }
}

export const getState = () => state;

export function update(fn: (s: State) => void) {
  const next = structuredClone(state);
  fn(next);
  state = next;
  save();
  subs.forEach((f) => f());
}

/** Yedekten geri yükleme: ham durumu yazar ve sürüm geçişlerinden geçirerek yükler. */
export function adoptState(raw: unknown) {
  localStorage.setItem(KEY, JSON.stringify(raw));
  state = load();
  save();
  subs.forEach((f) => f());
}

export function useStore(): State {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((x) => x + 1);
    subs.add(f);
    return () => void subs.delete(f);
  }, []);
  return state;
}

export function resetAll() {
  const keep = { childName: state.childName, setupDone: state.setupDone, settings: state.settings };
  state = { ...fresh(), ...keep };
  save();
  subs.forEach((f) => f());
}

// ---- İlerleme kuralları ----
export const progOf = (s: State, no: number): PageProg =>
  s.prog[no] ?? { listen: false, read: false, play: false, heard: [] };
export const starsOf = (s: State, no: number) => SECTIONS.filter((k) => progOf(s, no)[k]).length;
/** Duraktaki bütün ayet kayıtları ebeveynce onaylandı mı? */
export const stopApproved = (s: State, no: number) => ayahsOf(pageByNo(no)).every((a) => s.approved.includes(a.key));

/** Kurallara göre açılabilecek en büyük durak: önceki durak 3 yıldız (+ onay gerekiyorsa tüm kayıtları onaylı). */
function unlockedMax(s: State) {
  let m = 1;
  for (const p of PAGES) {
    if (p.no === 1) continue;
    const prev = p.no - 1;
    const ok = p.no <= s.unlocked || (starsOf(s, prev) === 3 && (!s.settings.needApproval || stopApproved(s, prev)));
    if (!ok) break;
    m = p.no;
  }
  return m;
}
export const isUnlocked = (s: State, no: number) => no <= unlockedMax(s);

/** Durak bitti (3 yıldız) ama sonraki durak ebeveyn onayını bekliyor. */
export const waitingApproval = (s: State, no: number) =>
  no < PAGES.length && starsOf(s, no) === 3 && isUnlocked(s, no) && !isUnlocked(s, no + 1);

/** Ebeveyn onayı bekleyen duraklar. */
export const pendingStops = (s: State) => PAGES.filter((p) => waitingApproval(s, p.no)).map((p) => p.no);

/** Açılan durakları kalıcı kaydet; onayla açıldıysa ana ekranda müjdelensin. */
function bumpUnlocked(byApproval: boolean) {
  const m = unlockedMax(getState());
  if (m > getState().unlocked)
    update((d) => {
      d.unlocked = m;
      if (byApproval) d.news = m;
    });
}

/** Şu anki durak: açılmış ama tamamlanmamış (ya da onay bekleyen) ilk durak. */
export function currentPage(s: State) {
  for (const p of PAGES) if (isUnlocked(s, p.no) && (starsOf(s, p.no) < 3 || waitingApproval(s, p.no))) return p.no;
  return PAGES[PAGES.length - 1].no;
}

/** Durak bitince söylenecek cümle: sonraki durak açıldıysa kutlama, açılmadıysa "onay bekleniyor". */
export function doneLineFor(no: number) {
  if (waitingApproval(getState(), no)) return 'onayBekle' as const;
  return doneLine(no);
}

export type AwardResult = { kind: 'new' | 'repeat' | 'none'; pageDone: boolean };

/** Dinle/Oyna bölümü bitince yıldız ver. İlk sefer: kalıcı yıldız + 1 tohum. Tekrar: günde bölüm başına 1 tohum. */
export function award(no: number, sec: Section): AwardResult {
  const s = getState();
  const p = progOf(s, no);
  if (!p[sec]) {
    update((d) => {
      d.prog[no] = { ...progOf(d, no), [sec]: true };
      d.seeds += 1;
      d.totalStars += 1;
    });
    bumpUnlocked(false);
    return { kind: 'new', pageDone: starsOf(getState(), no) === 3 };
  }
  return repeatStar(`${no}:${sec}`);
}

/** Aynı iş gün içinde tekrar yapılınca bir kez 1 tohum. */
function repeatStar(tag: string): AwardResult {
  rollDay();
  if (getState().day.repeats.includes(tag)) return { kind: 'none', pageDone: false };
  update((d) => {
    d.day.repeats.push(tag);
    d.seeds += 1;
  });
  return { kind: 'repeat', pageDone: false };
}

/** Durağın okuma yıldızlarından hak edilip verilmemiş olanları ver (taslak durum üzerinde). */
function payReadStars(d: State, no: number) {
  const got = new Set(d.ayahStars);
  const gain = readDue((k) => got.has(k), no) - (d.readStars[no] ?? 0);
  if (gain <= 0) return 0;
  d.readStars[no] = (d.readStars[no] ?? 0) + gain;
  d.seeds += gain;
  d.totalStars += gain;
  return gain;
}

/**
 * Oku: bir ayet ilk kez kaydedildi. Okuma yıldızları (3, uzun okumada 4) okurken parça parça gelir.
 * gain: bu kayıtla kazanılan yıldız (çoğu zaman 0 ya da 1).
 */
export function awardAyah(no: number, key: string): AwardResult & { gain: number } {
  if (getState().ayahStars.includes(key)) return { kind: 'none', pageDone: false, gain: 0 };
  let gain = 0;
  update((d) => {
    d.ayahStars.push(key);
    gain = payReadStars(d, no);
  });
  return { kind: gain ? 'new' : 'none', pageDone: false, gain };
}

/** Okuması bitmiş durağın bütün ayetleri yeniden okundu: günde bir kez 1 yıldız. */
export const repeatRead = (no: number) => repeatStar(`${no}:read`);

/** Durağın bütün ayetleri okundu: Oku bölümü tamam (yıldızları ayet ayet verildi). Durak bitti mi? */
export function completeRead(no: number): boolean {
  if (progOf(getState(), no).read) return false;
  update((d) => void (d.prog[no] = { ...progOf(d, no), read: true }));
  bumpUnlocked(false);
  return starsOf(getState(), no) === 3;
}

/** Bu cihazda kaydı olan ama yıldız hesabına girmemiş ayetleri say, hak edilen okuma yıldızlarını ver (geçişte bir kez). */
export async function syncAyahStars() {
  if (getState().recSynced) return 0;
  const all = new Set(PAGES.flatMap((p) => ayahsOf(p).map((a) => a.key)));
  const recs = (await listRecKeys('rec:')).map((k) => k.slice(4)).filter((k) => all.has(k));
  const missing = [...new Set(recs)].filter((k) => !getState().ayahStars.includes(k));
  let gain = 0;
  update((d) => {
    d.recSynced = true;
    d.ayahStars.push(...missing);
    for (const p of PAGES) gain += payReadStars(d, p.no);
  });
  return gain;
}

export function markHeard(no: number, key: string) {
  const p = progOf(getState(), no);
  if (p.heard.includes(key)) return;
  update((d) => {
    const q = progOf(d, no);
    d.prog[no] = { ...q, heard: [...q.heard, key] };
  });
}

/** Ebeveyn bir ayet kaydını onaylar: 🌟 altın yıldız + yeni durak açılabilir. */
export function approve(key: string) {
  if (getState().approved.includes(key)) return false;
  update((d) => {
    d.approved.push(key);
    d.redo = d.redo.filter((k) => k !== key);
    d.gold += 1;
    d.totalGold += 1;
  });
  bumpUnlocked(true);
  return true;
}

/** Ebeveyn "tekrar okusun" der: ayet turuncu işaretlenir, çocuk yeniden kaydedince kalkar. */
export function requestRedo(key: string) {
  update((d) => {
    if (!d.redo.includes(key)) d.redo.push(key);
    d.approved = d.approved.filter((k) => k !== key);
  });
}
export function clearRedo(key: string) {
  if (getState().redo.includes(key)) update((d) => void (d.redo = d.redo.filter((k) => k !== key)));
}
export const clearNews = () => update((d) => void (d.news = 0));
/** Ayar değişince (ör. onay şartı kapatılınca) açılabilecek durakları aç. */
export const refreshUnlocked = () => bumpUnlocked(false);
/**
 * Açılışta: yeni sürümle gelen durak, önceki durak bitmiş (ve onaylanmış) ise açılır. Onay şartı açıksa ana ekranda
 * "Yeni durak açıldı" diye müjdelenir (8 Aralık 2026: 10 durağı bitiren çocuğa 11. durak böyle gelir).
 */
export const yeniDuraklar = () => bumpUnlocked(getState().settings.needApproval);

export function rollDay() {
  if (getState().day.date !== today()) {
    update((d) => {
      d.day = { date: today(), seconds: 0, repeats: [], breakShown: false };
    });
  }
}

// ---- Bahçe dükkânı ----
// Bütün satın almalar buradan geçer: yıldız asla eksiye düşmez, bir şey iki kez alınmaz, iki kez dokunmak
// iki kez ödetmez (kontrol ve ödeme aynı anda, güncel durum üzerinde yapılır).

export type AlSonuc = 'tamam' | 'yok' | 'yetmez' | 'var' | 'yer' | 'doydu';

/** İkram uygulama her açıldığında bir kez verilir (kaydedilmez: yeniden açılınca yine verilebilir). */
let ikramVerildi = false;
export const ikramVar = () => !ikramVerildi;

/** Ürün alınmış mı (tekrar alınabilenler için hep false). */
export function sahip(s: State, u: Urun) {
  if (u.bolum === 'oyuncak') return s.toys.includes(u.id);
  if (u.bolum === 'sus') return s.susler.includes(u.id);
  if (u.bolum === 'dost') return s.dostlar.includes(u.id);
  if (u.bolum === 'oyun') return s.oyun.some((o) => o.id === u.id);
  if (u.bolum === 'cit' || u.bolum === 'avlu') return kacTane(s, u.id) >= (u.adet ?? 1); // bütün yerleri dolunca "alınmış"
  return false;
}

/** Çit ya da bahçe süslerinden bir tanesinden kaç tane alınmış. */
export const kacTane = (s: State, id: string) => (urun(id)?.bolum === 'avlu' ? s.avlu : s.cit).filter((c) => c === id).length;

/** Alınabilir mi? 'tamam' ya da neden alınamadığı. */
export function alinir(s: State, u: Urun, yer?: number): AlSonuc {
  if (sahip(s, u)) return 'var';
  if (u.bolum === 'ikram' && ikramVerildi) return 'doydu';
  if (u.bolum === 'bitki' && (yer === undefined || yer < 0 || s.garden.some((g) => g.slot === yer))) return 'yer';
  if (u.bolum === 'oyun' && s.oyun.length >= OYUN_YER) return 'yer';
  if (s[u.para] < u.fiyat) return 'yetmez';
  return 'tamam';
}

/** Tek satın alma noktası. yer: bitkinin ekileceği parsel. */
export function satinAl(id: string, yer?: number): AlSonuc {
  const u = urun(id);
  if (!u) return 'yok';
  const r = alinir(getState(), u, yer);
  if (r !== 'tamam') return r;
  if (u.bolum === 'ikram') ikramVerildi = true;
  update((d) => {
    d[u.para] -= u.fiyat;
    if (u.bolum === 'bitki') d.garden.push({ slot: yer!, kind: u.id });
    else if (u.bolum === 'oyuncak') d.toys.push(u.id);
    else if (u.bolum === 'dost') d.dostlar.push(u.id);
    else if (u.bolum === 'oyun') d.oyun.push({ id: u.id, yer: -1, yon: 0 }); // yerini çocuk seçer: yerlestir()
    else if (u.bolum === 'cit') d.cit.push(u.id); // sıradaki yerine kendiliğinden konur
    else if (u.bolum === 'avlu') d.avlu.push(u.id); // yeri belli (world.ts › AVLU_YER)
    else if (u.bolum === 'sus') {
      d.susler.push(u.id);
      giyDraft(d, u.id); // yeni süs hemen takılsın
    }
  });
  return 'tamam';
}

function giyDraft(d: State, id: string) {
  const u = urun(id);
  if (!u?.yuva) return;
  d.giyili = d.giyili.filter((g) => urun(g)?.yuva !== u.yuva);
  d.giyili.push(id);
}

/** Alınmış bir süsü tak; takılıysa çıkar (ücretsiz). */
export function giy(id: string) {
  const s = getState();
  if (!s.susler.includes(id)) return;
  update((d) => {
    if (d.giyili.includes(id)) d.giyili = d.giyili.filter((g) => g !== id);
    else giyDraft(d, id);
  });
}

/** Oyun alanında bir eşyayı bir yere koy ya da taşı (ücretsiz). Yerde başka eşya varsa ikisi yer değiştirir;
 * henüz konmamış bir eşya yalnız boş yere konur. Olduysa true. */
export function yerlestir(id: string, yer: number) {
  const s = getState();
  const a = s.oyun.find((o) => o.id === id);
  if (!a || !Number.isInteger(yer) || yer < 0 || yer >= OYUN_YER || a.yer === yer) return false;
  const b = s.oyun.find((o) => o.yer === yer);
  if (b && a.yer < 0) return false;
  update((d) => {
    const da = d.oyun.find((o) => o.id === id)!;
    const db = d.oyun.find((o) => o.yer === yer);
    if (db) db.yer = da.yer;
    da.yer = yer;
  });
  return true;
}

/** Oyun alanındaki bir eşyayı 90° çevir (ücretsiz). */
export function cevir(id: string) {
  if (!getState().oyun.some((o) => o.id === id && o.yer >= 0)) return;
  update((d) => {
    const a = d.oyun.find((o) => o.id === id)!;
    a.yon = (a.yon + 1) % 4;
  });
}

// ---- Gezinme (kaydedilmez) ----
export type Route =
  | { name: 'home' }
  | { name: 'station'; page: number }
  | { name: 'listen'; page: number }
  | { name: 'read'; page: number }
  | { name: 'play'; page: number }
  | { name: 'garden'; bak?: string }
  | { name: 'parent'; sekme?: string }
  | { name: 'ezber' }
  | { name: 'ezberCalis'; id: string; is?: 'tekrar' | 'sula' };

let route: Route = { name: 'home' };
export const getRoute = () => route;
const navSubs = new Set<() => void>();
export function go(r: Route) {
  route = r;
  navSubs.forEach((f) => f());
  window.scrollTo(0, 0);
}
export function useRoute(): Route {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((x) => x + 1);
    navSubs.add(f);
    return () => void navSubs.delete(f);
  }, []);
  return route;
}
