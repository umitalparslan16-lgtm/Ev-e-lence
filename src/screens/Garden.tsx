import { useEffect, useRef, useState } from 'preact/hooks';
import type { World, GardenView, Focus } from '../garden3d/world';
import { useStore, satinAl, alinir, sahip, kacTane, giy, ikramVar, yerlestir, cevir, getState, go, type State } from '../lib/store';
import { agaclar, dua as duaBul, hal, sesi } from '../lib/ezber';
import { sirayla, ezSus } from '../lib/ezberSes';
import { setBubble } from '../lib/voice';
import { bolumu, urun, PARA_ICO, OYUN_YER, type Urun } from '../lib/katalog';
import { say, type LineId } from '../lib/voice';
import { sfx, efekt, stopAll } from '../lib/audio';
import { Kitten } from '../components/Art';
import { FarmScene } from '../components/Farm';
import { Guide, TopBar, Screen } from '../components/UI';

const SPOTS: { f: Focus; ico: string; label: string }[] = [
  { f: 'field', ico: '🌷', label: 'Tarla' },
  { f: 'cat', ico: '🐱', label: 'Kedicik' },
  { f: 'dost', ico: '🐰', label: 'Dostlar' },
  { f: 'pond', ico: '🦆', label: 'Gölet' },
  { f: 'swing', ico: '🌳', label: 'Salıncak' },
  { f: 'oyun', ico: '🛝', label: 'Oyun alanı' },
  { f: 'dua', ico: '📿', label: 'Dua yolu' },
  { f: 'all', ico: '🏡', label: 'Bütün bahçe' },
];

type Sekme = 'tohum' | 'kedi' | 'dost' | 'oyun' | 'dua';
const SEKMELER: { k: Sekme; ico: string; ad: string; f: Focus }[] = [
  { k: 'tohum', ico: '🌱', ad: 'Tohum', f: 'field' },
  { k: 'kedi', ico: '🐱', ad: 'Kedicik', f: 'cat' },
  { k: 'dost', ico: '🐰', ad: 'Dostlar', f: 'dost' },
  { k: 'oyun', ico: '🛝', ad: 'Oyun', f: 'oyun' },
  { k: 'dua', ico: '📿', ad: 'Dua', f: 'dua' },
];
/** Dua ağacının aşamasının simgesi ve adı. */
const AGAC: Record<string, [string, string]> = {
  tohum: ['🌱', 'tohum'],
  fidan: ['🌿', 'fidan'],
  genc: ['🪴', 'genç ağaç'],
  buyuk: ['🌳', 'onay bekliyor'],
  cicek: ['🌸', 'çiçek açtı'],
};

/** Emojisi olmayan oyun eşyalarının küçük resimleri. */
const IKON: Record<string, preact.JSX.Element> = {
  salincak: (
    <svg viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true">
      <path d="M8 6 4 36M8 6l4 30M32 6l-4 30M32 6l4 30" stroke="#ef5350" stroke-width="3" fill="none" stroke-linecap="round" />
      <path d="M5 6h30" stroke="#ffca28" stroke-width="3.5" stroke-linecap="round" />
      <path d="M13.5 7v18M18.5 7v18M21.5 7v18M26.5 7v18" stroke="#a1887f" stroke-width="1.3" />
      <rect x="12" y="24.5" width="8" height="3.2" rx="1.2" fill="#66bb6a" />
      <rect x="20" y="24.5" width="8" height="3.2" rx="1.2" fill="#42a5f5" />
    </svg>
  ),
  tahterevalli: (
    <svg viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true">
      <path d="M14 35l6-12 6 12z" fill="#42a5f5" />
      <g transform="rotate(-16 20 22)">
        <rect x="2" y="19.5" width="36" height="4" rx="2" fill="#ffca28" />
        <rect x="3" y="16.5" width="7" height="3" rx="1" fill="#ef5350" />
        <rect x="30" y="16.5" width="7" height="3" rx="1" fill="#ef5350" />
        <path d="M12.5 19.5v-6M27.5 19.5v-6" stroke="#ef5350" stroke-width="2.2" stroke-linecap="round" />
      </g>
    </svg>
  ),
  trambolin: (
    <svg viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true">
      <path d="M8 27 6 37M32 27l2 10M20 30v7" stroke="#78909c" stroke-width="2.5" stroke-linecap="round" />
      <path d="M6 13v13M34 13v13" stroke="#42a5f5" stroke-width="2.2" />
      <path d="M6 13q14-5 28 0" stroke="#90a4ae" stroke-width="1.2" fill="none" />
      <ellipse cx="20" cy="27" rx="15" ry="4.6" fill="#26a69a" />
      <ellipse cx="20" cy="26.6" rx="12" ry="3.1" fill="#263238" />
      <circle cx="20" cy="12" r="3.6" fill="#ff8a65" />
      <path d="M17 18.5q3 2.5 6 0" stroke="#ff8a65" stroke-width="1.8" fill="none" stroke-linecap="round" />
    </svg>
  ),
  tophavuzu: (
    <svg viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true">
      <ellipse cx="20" cy="27" rx="17" ry="8" fill="#1e88e5" />
      <ellipse cx="20" cy="24" rx="17" ry="8" fill="#42a5f5" />
      <ellipse cx="20" cy="24" rx="13" ry="5.4" fill="#0d47a1" />
      <circle cx="12" cy="22" r="3" fill="#ef5350" />
      <circle cx="18" cy="20" r="3" fill="#ffca28" />
      <circle cx="24" cy="21" r="3" fill="#66bb6a" />
      <circle cx="29" cy="23" r="3" fill="#ab47bc" />
      <circle cx="15" cy="25.5" r="3" fill="#ff7043" />
      <circle cx="22" cy="26" r="3" fill="#29b6f6" />
      <circle cx="27" cy="13" r="3" fill="#ec407a" />
    </svg>
  ),
  kumhavuzu: (
    <svg viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true">
      <path d="M3 27l7-9h20l7 9-7 6H10z" fill="#a1887f" />
      <path d="M6.5 26.5 11.5 20h17l5 6.5-4.5 4H11z" fill="#ffe082" />
      <path d="M14 26v-5h2v1.5h1.5V21h2v1.5H21V21h2v5z" fill="#ffb74d" />
      <path d="M26 19.5l1.2 6.5h4.6l1.2-6.5z" fill="#ef5350" />
      <path d="M26.5 19.5q3.5-4 6 0" stroke="#e53935" stroke-width="1.3" fill="none" />
    </svg>
  ),
  firildak: (
    <svg viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true">
      <path d="M20 18v20" stroke="#8d6e63" stroke-width="2.5" stroke-linecap="round" />
      <path d="M20 17 20 3l9 7z" fill="#ef5350" />
      <path d="M20 17h14l-7 9z" fill="#ffca28" />
      <path d="M20 17v14l-9-7z" fill="#42a5f5" />
      <path d="M20 17H6l7-9z" fill="#66bb6a" />
      <circle cx="20" cy="17" r="2" fill="#fff" />
    </svg>
  ),
  lavanta: (
    <svg viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true">
      <path d="M4 33h32l-3 5H7z" fill="#8d6e63" />
      <path d="M10 33V17M16 33V12M22 33V14M28 33V11M33 33V18" stroke="#689f38" stroke-width="1.8" />
      <g fill="#9c6ade">
        <ellipse cx="10" cy="15" rx="2.6" ry="5.5" />
        <ellipse cx="16" cy="10" rx="2.8" ry="6" />
        <ellipse cx="22" cy="12" rx="2.6" ry="5.5" />
        <ellipse cx="28" cy="9" rx="2.8" ry="6" />
        <ellipse cx="33" cy="16" rx="2.5" ry="5" />
      </g>
      <g fill="#c9a7f5">
        <circle cx="16" cy="7" r="1.3" />
        <circle cx="28" cy="6" r="1.3" />
        <circle cx="10" cy="12" r="1.1" />
      </g>
    </svg>
  ),
  lamba: (
    <svg viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true">
      <circle cx="20" cy="12" r="9" fill="#ffe082" opacity=".45" />
      <path d="M19 17h2v19h-2z" fill="#546e7a" />
      <path d="M15 37h10v-2H15z" fill="#455a64" />
      <path d="M15 8h10l-2 9h-6z" fill="#fff3c4" stroke="#455a64" stroke-width="1.6" />
      <path d="M13.5 8.5 20 3l6.5 5.5z" fill="#7e57c2" />
    </svg>
  ),
  degirmen: (
    <svg viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true">
      <path d="M14 38l2.5-20h7L26 38z" fill="#f5e6c8" stroke="#a1887f" stroke-width="1.2" />
      <path d="M15 19l5-6 5 6z" fill="#c8553d" />
      <path d="M18 38v-6a2 2 0 0 1 4 0v6z" fill="#8d6e63" />
      <g transform="rotate(20 20 15)" fill="#fffdf5" stroke="#8d6e63" stroke-width="1">
        <path d="M20 15 17.5 2h5z" />
        <path d="M20 15l13 -2.5v5z" />
        <path d="M20 15l2.5 13h-5z" />
        <path d="M20 15 7 17.5v-5z" />
      </g>
      <circle cx="20" cy="15" r="1.8" fill="#6d4c41" />
    </svg>
  ),
  ucanbalon: (
    <svg viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true">
      <path d="M20 2C11 2 6 9 6 15.5c0 6 5.5 10.5 9.5 13.5h9c4-3 9.5-7.5 9.5-13.5C34 9 29 2 20 2z" fill="#9c6ade" />
      <path d="M20 2c-4 0-6.5 6-6.5 13.5 0 6 1.6 10.5 2 13.5h9c.4-3 2-7.5 2-13.5C26.5 8 24 2 20 2z" fill="#fff6e8" />
      <path d="M20 2c-1.6 0-2.4 6-2.4 13.5 0 6 .8 10.5 1 13.5h2.8c.2-3 1-7.5 1-13.5C22.4 8 21.6 2 20 2z" fill="#ff8fc8" />
      <path d="M15.5 29l1.5 4.5M24.5 29 23 33.5" stroke="#8d6e63" stroke-width="1.2" />
      <rect x="15.5" y="33" width="9" height="5.5" rx="1.2" fill="#a1683a" />
    </svg>
  ),
  yildizgoz: (
    <svg viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true">
      <path d="M11 9l2.6 5.4 5.9.8-4.3 4.1 1 5.9L11 22.4l-5.2 2.8 1-5.9L2.5 15.2l5.9-.8zM29 9l2.6 5.4 5.9.8-4.3 4.1 1 5.9L29 22.4l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill="#ffca28" stroke="#ab47bc" stroke-width="2" stroke-linejoin="round" />
      <circle cx="11" cy="17" r="3.4" fill="#b3e5fc" />
      <circle cx="29" cy="17" r="3.4" fill="#b3e5fc" />
      <path d="M16.5 16q2.5-2 7 0" stroke="#ab47bc" stroke-width="2" fill="none" />
    </svg>
  ),
};
const Ikon = ({ u }: { u: Urun }) => IKON[u.id] ?? <>{u.ico}</>;

/** Dost gelince Hüdhüd'ün cümlesi. */
const DOST_CUMLE: Record<string, LineId> = {
  kaplumbaga: 'dostKaplumbaga',
  tavsan: 'dostTavsan',
  civciv: 'dostCivciv',
  kuzu: 'dostKuzu',
  japon: 'dostJapon',
  kirpi: 'dostKirpi',
  sincap: 'dostSincap',
  keci: 'dostKeci',
};
/** Bahçe süsü gelince Hüdhüd'ün cümlesi (listede olmayanlarda genel cümle). */
const AVLU_CUMLE: Record<string, LineId> = { cesme: 'avluCesme', piknik: 'avluPiknik', degirmen: 'avluDegirmen', ucanbalon: 'avluBalon' };

/** 3B bahçe (three.js ayrı parça olarak yüklenir). Yüklenemezse 2B bahçe gösterilir. */
function Garden3D({
  view,
  world,
  onPlot,
  onCat,
  onPed,
  onDua,
  onReady,
  use3d,
}: {
  view: GardenView;
  world: { current: World | null };
  onPlot: (slot: number) => void;
  onCat: () => void;
  onPed: (yer: number) => void;
  onDua: (id: string) => void;
  onReady: () => void;
  use3d: (ok: boolean) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef({ onPlot, onCat, onPed, onDua, onReady });
  cb.current = { onPlot, onCat, onPed, onDua, onReady };
  const viewRef = useRef(view);
  viewRef.current = view;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let dead = false;
    import('../garden3d/world')
      .then(({ World, webglOK }) => {
        if (dead) return;
        if (!webglOK()) return use3d(false);
        world.current = new World(host.current!, {
          plot: (slot) => cb.current.onPlot(slot),
          cat: () => cb.current.onCat(),
          plant: () => sfx.pop(),
          kid: (name) => {
            sfx.correct();
            say(name === 'Elif' ? 'elif' : 'yusuf');
          },
          watered: (name) => say(name === 'Elif' ? 'sulamaElif' : 'sulamaYusuf'),
          dost: () => sfx.pop(),
          ped: (yer) => cb.current.onPed(yer),
          oyun: () => sfx.pop(),
          dua: (id) => cb.current.onDua(id),
        });
        world.current.sync(viewRef.current);
        setReady(true);
        cb.current.onReady();
      })
      .catch(() => use3d(false));
    return () => {
      dead = true;
      world.current?.dispose();
      world.current = null;
    };
  }, []);

  useEffect(() => {
    world.current?.sync(view);
  }, [view.garden.length, view.slots, view.toys.length, view.sel, view.giyili.join(), view.dostlar.length, view.oyun.map((o) => `${o.id}${o.yer}/${o.yon}`).join(), view.cit.length, view.avlu.length, view.yerSec?.id, view.yerSec?.mod, view.dua.map((d) => `${d.id}${d.asama}${d.boy}${d.susadi}`).join()]);

  return (
    <div class="g3d" ref={host}>
      {!ready && <div class="g3d-loading">🌱 Bahçe hazırlanıyor…</div>}
      {ready && (
        <div class="g3d-nav">
          {SPOTS.map((p) => (
            <button aria-label={p.label} title={p.label} onClick={() => world.current?.focus(p.f)}>
              {p.ico}
            </button>
          ))}
        </div>
      )}
      <span class="g3d-tip">👆 Kaydır · iki parmakla yaklaş</span>
    </div>
  );
}

/** Satın alma penceresi: yeterse "Al", yetmezse kaç yıldız daha biriktirileceği. */
function AlPenceresi({ u, s, onAl, onKapat }: { u: Urun; s: State; onAl: () => void; onKapat: () => void }) {
  const r = alinir(s, u);
  const var_ = s[u.para];
  const ico = PARA_ICO[u.para];
  // "Al" bir kez çalışır: hızlı iki dokunuş (pencere kapanmadan) iki kez ödetmesin. Tekrar alınabilen şeylerde
  // (çit süsleri) satinAl ikinci alışı kendisi durduramaz, bu yüzden burada da korunur.
  const alindi = useRef(false);
  const alBirKez = () => {
    if (alindi.current) return;
    alindi.current = true;
    onAl();
  };
  useEffect(() => {
    say(r === 'tamam' ? 'alalimMi' : r === 'doydu' ? 'doydu' : 'biriktir');
  }, []);
  return (
    <div class="overlay" onClick={onKapat}>
      <div class="celebrate al-pencere" role="dialog" aria-label={u.ad} onClick={(e) => e.stopPropagation()}>
        <div class="al-ico">
          <Ikon u={u} />
        </div>
        <h3 class="al-ad">{u.ad}</h3>
        {r === 'doydu' ? (
          <>
            <p class="al-not">😺 Kedicik doydu. Bir dahaki gelişinde yine ikram edebilirsin.</p>
            <button class="btn primary big" onClick={onKapat}>
              Tamam
            </button>
          </>
        ) : r === 'tamam' ? (
          <>
            <p class="al-fiyat">
              {u.fiyat} {ico}
            </p>
            <p class="al-not">
              Sende {var_} {ico} var, alınca {var_ - u.fiyat} {ico} kalır.
            </p>
            <div class="al-dugmeler">
              <button class="btn big" onClick={onKapat} aria-label="Vazgeç">
                ✖️
              </button>
              <button class="btn primary big al-evet" onClick={alBirKez} aria-label="Al">
                ✔️ Al
              </button>
            </div>
          </>
        ) : (
          <>
            <p class="al-fiyat">
              {u.fiyat} {ico}
            </p>
            <div class="al-bar" aria-label={`${var_} / ${u.fiyat}`}>
              <i style={{ width: `${Math.min(100, (var_ / u.fiyat) * 100)}%` }} />
            </div>
            <p class="al-not al-eksik">
              {u.fiyat - var_} {ico} daha biriktir
            </p>
            <button class="btn primary big" onClick={onKapat}>
              Tamam
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** Dükkândaki bir ürün düğmesi. */
function Kutu({ u, s, onClick, cls = '', durum }: { u: Urun; s: State; onClick: () => void; cls?: string; durum?: string }) {
  const var_ = sahip(s, u);
  const yetmez = !var_ && s[u.para] < u.fiyat;
  return (
    <button class={`shop-item ${u.para === 'gold' ? 'gold' : ''} ${var_ ? 'owned' : ''} ${yetmez ? 'az' : ''} ${cls}`} onClick={onClick} aria-label={u.ad}>
      <span class="shop-ico">
        <Ikon u={u} />
      </span>
      <span class="shop-name">{u.ad}</span>
      <span class="shop-cost">{durum ?? (var_ ? '✔️' : u.fiyat <= 3 ? PARA_ICO[u.para].repeat(u.fiyat) : `${u.fiyat} ${PARA_ICO[u.para]}`)}</span>
    </button>
  );
}

/** Alınmamışlar önde, alınmışlar sonda (dükkân hiç "tükenmiş" görünmesin). */
const sirala = (s: State, list: Urun[]) => [...list.filter((u) => !sahip(s, u)), ...list.filter((u) => sahip(s, u))];

/** bak: bahçe açılınca bakılacak yer ("dua:<id>" ağacı kutla, "sula:<id>" çocuklar ağacı sulasın). */
export function Garden({ bak }: { bak?: string } = {}) {
  const s = useStore();
  const [sel, setSel] = useState<string | null>(null);
  const [happy, setHappy] = useState(false);
  const [is3d, setIs3d] = useState(true);
  const [sekme, setSekme] = useState<Sekme>(bak ? 'dua' : 'tohum');
  const [duaSec, setDuaSec] = useState<string | null>(bak ? bak.split(':')[1] : null); // dua yolunda seçili ağaç
  const [calan, setCalan] = useState(-1);
  const [pencere, setPencere] = useState<Urun | null>(null);
  const [yerSec, setYerSec] = useState<GardenView['yerSec']>(null); // oyun alanında yer seçiliyor
  const [secili, setSecili] = useState<string | null>(null); // oyun alanında seçili eşya (taşı / çevir)
  const world = useRef<World | null>(null);
  const slots = Math.max(9, Math.ceil((s.garden.length + 3) / 3) * 3);

  const canli = useRef(true); // bahçeden çıkınca geciken cümleler söylenmesin
  useEffect(() => {
    if (!bak) say(s.gold > 0 ? 'altin' : 'bahce');
    return () => {
      canli.current = false;
      ezSus();
    };
  }, []);

  /** 3B bahçe hazır: "Ağacımı gör" / sulamadan gelindiyse ağaca bak. */
  function hazir() {
    if (!bak) return;
    const [ne, id] = bak.split(':');
    const d = duaBul(id);
    if (!d) return;
    if (ne === 'sula') {
      world.current?.duaBak(id);
      world.current?.duaSula(id);
      say('ezAgacSula');
    } else {
      world.current?.duaBak(id, true);
      say('ezAgacCicek');
    }
  }

  /** Dua yolunda bir ağaç seçildi (3B'de dokunuldu ya da listeden). */
  function agacSec(id: string, bak3d = true) {
    const d = duaBul(id);
    if (!d) return;
    ezSus();
    setCalan(-1);
    setSekme('dua');
    setSel(null);
    setDuaSec(id);
    if (bak3d) world.current?.duaBak(id);
    const a = agaclar(getState()).find((x) => x.id === id);
    if (a?.susadi) say('ezSula');
    else setBubble(`${AGAC[a?.asama ?? 'tohum'][0]} ${d.ad}${a?.asama === 'cicek' ? '' : ` · ${AGAC[a?.asama ?? 'tohum'][1]}`}`);
  }

  /** Seçili duayı dinle (hazır sesi varsa). */
  async function duaDinle(id: string) {
    const d = duaBul(id);
    const v = d && sesi(getState(), d);
    if (!v) return;
    if (calan >= 0) return ezSus(), setCalan(-1);
    stopAll();
    await sirayla(v.p, false, setCalan);
    setCalan(-1);
  }
  /** Önce efekt (kedi sesi vb.), bitince Hüdhüd konuşur. */
  const sesSonra = (ad: Parameters<typeof efekt>[0], line: LineId, bekle = 0) =>
    setTimeout(() => canli.current && efekt(ad).then((ok) => void (ok && canli.current && say(line))), bekle);
  const sonra = (line: LineId, bekle: number) => setTimeout(() => canli.current && say(line), bekle);
  const bahceyeBak = () => document.querySelector('.g3d')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  function plant(slot: number) {
    if (!sel) return;
    const fiyat = urun(sel)!.fiyat;
    if (satinAl(sel, slot) !== 'tamam') return;
    sfx.pop();
    if (!is3d) {
      efekt('su'); // 3B'de su sesi çocuk sulamaya başlayınca gelir
      say('ekildi'); // 3B'de çocuk sulamaya gelince Hüdhüd onu söyler
    }
    if (s.seeds - fiyat < fiyat) setSel(null);
  }

  /** Pencerede "Al" denince. */
  function al(u: Urun) {
    setPencere(null);
    if (satinAl(u.id) !== 'tamam') return;
    sfx.star();
    if (u.bolum === 'oyuncak') {
      if (is3d) sesSonra('mirr', 'oyuncak', 700); // kedi hediyesine sevinir, sonra Hüdhüd konuşur
      else pet();
    } else if (u.bolum === 'sus') sesSonra('mirr', 'sus', 700);
    else if (u.bolum === 'ikram') {
      world.current?.ikram(u.id);
      sesSonra('mirr', 'ikram', 1600);
    } else if (u.bolum === 'dost') sonra(DOST_CUMLE[u.id] ?? 'bahce', 900);
    else if (u.bolum === 'oyun') {
      if (is3d) koyBasla(u.id);
      else {
        // 3B yoksa ilk boş yere konur
        const dolu = new Set(getState().oyun.map((o) => o.yer));
        const yer = Array.from({ length: OYUN_YER }, (_, i) => i).find((i) => !dolu.has(i));
        if (yer !== undefined) yerlestir(u.id, yer);
      }
    } else if (u.bolum === 'cit') sonra('susGeldi', 1100); // süs çitte belirir, kamera ona bakar
    else if (u.bolum === 'avlu') sonra(AVLU_CUMLE[u.id] ?? 'avluGeldi', 1300); // kamera yerine bakar, süs belirir
    if (is3d) bahceyeBak(); // yeni şeyin bahçede belirdiğini görsün
  }

  /** Oyun alanı: alınmış eşyayı koymak için parlayan yerleri göster. */
  function koyBasla(id: string) {
    setSecili(null);
    setYerSec({ id, mod: 'koy' });
    world.current?.focus('oyun');
    sonra('nereyeKoyalim', 700);
  }

  /** Parlayan bir yere dokunuldu: eşya oraya konur (ya da taşınır; doluysa yer değiştirirler). */
  function pedSec(yer: number) {
    if (!yerSec || !yerlestir(yerSec.id, yer)) return;
    sfx.pop();
    if (yerSec.mod === 'koy') sonra('oyunGeldi', 600);
    setSecili(yerSec.id);
    setYerSec(null);
  }

  /** Oyun sekmesinde bir eşyaya basıldı. */
  function oyunTik(u: Urun) {
    const o = s.oyun.find((x) => x.id === u.id);
    if (!o) return setPencere(u);
    if (o.yer < 0) return koyBasla(u.id);
    setYerSec(null);
    setSecili(u.id);
    world.current?.oyna(u.id);
    if (is3d) bahceyeBak();
  }

  function pet() {
    setHappy(true);
    sesSonra('miyav', 'kedi');
    setTimeout(() => setHappy(false), 1800);
  }

  function sekmeSec(k: Sekme) {
    setSekme(k);
    if (k !== 'dua') ezSus();
    if (k !== 'tohum') setSel(null);
    if (k !== 'oyun') {
      setYerSec(null);
      setSecili(null);
    } else if (!s.oyun.length && sekme !== 'oyun') say('oyunAlani');
    world.current?.focus(SEKMELER.find((x) => x.k === k)!.f);
  }

  const oyuncaklar = sirala(s, bolumu('oyuncak'));
  const susler = sirala(s, bolumu('sus'));
  // oyun alanı: konmayı bekleyen önde, sonra alınmamışlar, yerindekiler sonda
  const sira = (u: Urun) => { const o = s.oyun.find((x) => x.id === u.id); return !o ? 1 : o.yer < 0 ? 0 : 2; };
  const oyunlar = bolumu('oyun').map((u, i) => ({ u, i })).sort((a, b) => sira(a.u) - sira(b.u) || a.i - b.i).map((x) => x.u);
  const doydu = !ikramVar();
  const seciliYerde = !!secili && s.oyun.some((o) => o.id === secili && o.yer >= 0);

  return (
    <Screen class="garden">
      <TopBar back={{ name: 'home' }} title="🌷 Bahçem" />
      <Guide />

      {is3d ? (
        <Garden3D
          view={{ garden: s.garden, slots, toys: s.toys, sel, giyili: s.giyili, dostlar: s.dostlar, oyun: s.oyun, cit: s.cit, avlu: s.avlu, yerSec, dua: agaclar(s) }}
          world={world}
          onPlot={plant}
          onCat={pet}
          onPed={pedSec}
          onDua={(id) => agacSec(id, false)}
          onReady={hazir}
          use3d={setIs3d}
        />
      ) : (
        <div class="farm">
          <FarmScene />
          <div class="field-wrap">
            <div class="field">
              {Array.from({ length: slots }, (_, i) => {
                const g = s.garden.find((x) => x.slot === i);
                return (
                  <button class={`plot ${g ? 'full' : ''} ${sel && !g ? 'ready' : ''}`} onClick={() => plant(i)} aria-label="Toprak">
                    {g ? <span class="grown">{g.kind}</span> : sel ? <span class="ghost" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
          <div class="kitty-zone">
            <button class="kitty" onClick={pet} aria-label="Kediyi sev">
              <Kitten size={96} happy={happy} />
              {happy && <span class="hearts">💕</span>}
            </button>
            <div class="toys">
              {[...s.toys, ...s.giyili.map((g) => urun(g)?.ico ?? ''), ...s.dostlar.map((d) => urun(d)?.ico ?? ''), ...s.oyun.map((o) => urun(o.id)?.ico ?? ''), ...s.cit.map((c) => urun(c)?.ico ?? ''), ...s.avlu.map((c) => urun(c)?.ico ?? '')].map((t) => (
                <span>{t}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      <div class="dukkan">
        <div class="dk-sekmeler" role="tablist">
          {SEKMELER.map((t) => (
            <button role="tab" aria-selected={sekme === t.k} class={`dk-sekme ${sekme === t.k ? 'on' : ''}`} onClick={() => sekmeSec(t.k)}>
              <span>{t.ico}</span> {t.ad}
            </button>
          ))}
        </div>

        {sekme === 'tohum' && (
          <div class="dk-bolum">
            <div class="shop">
              {bolumu('bitki').map((p) => (
                <button class={`shop-item ${sel === p.id ? 'sel' : ''}`} disabled={s.seeds < p.fiyat} onClick={() => setSel(sel === p.id ? null : p.id)} aria-label={p.ad}>
                  <span class="shop-ico">{p.ico}</span>
                  <span class="shop-cost">{'⭐'.repeat(p.fiyat)}</span>
                </button>
              ))}
            </div>
            {sel ? <p class="hint big-hint">Toprakta parlayan bir yere dokun 👆</p> : s.seeds === 0 && <p class="hint">Yıldız kazandıkça buraya tohum gelir ⭐</p>}

            <h4 class="dk-baslik">🏡 Bahçe süsleri</h4>
            <div class="shop toy-shop avlu-shop">
              {sirala(s, bolumu('avlu')).map((u) => {
                const n = kacTane(s, u.id);
                const dolu = sahip(s, u);
                const tek = (u.adet ?? 1) === 1;
                return (
                  <Kutu
                    u={u}
                    s={s}
                    durum={n && !tek ? `${dolu ? '✔️ ' : ''}${n}/${u.adet}` : undefined}
                    onClick={() => (dolu ? (world.current?.avluBak(u.id), is3d && bahceyeBak()) : setPencere(u))}
                  />
                );
              })}
            </div>
          </div>
        )}

        {sekme === 'kedi' && (
          <div class="dk-bolum">
            <h4 class="dk-baslik">🥣 İkram</h4>
            <div class="shop">
              {bolumu('ikram').map((u) => (
                <Kutu u={u} s={s} cls={doydu ? 'doydu' : ''} durum={doydu ? '😺' : undefined} onClick={() => setPencere(u)} />
              ))}
              {doydu && <p class="hint dk-yan">Kedicik doydu. Bir dahaki gelişinde yine ikram edebilirsin.</p>}
            </div>

            <h4 class="dk-baslik">🎀 Süsler {s.susler.length > 0 && <span class="dk-ipucu">(dokun: tak / çıkar)</span>}</h4>
            <div class="shop toy-shop">
              {susler.map((u) => {
                const takili = s.giyili.includes(u.id);
                return (
                  <Kutu
                    u={u}
                    s={s}
                    cls={takili ? 'takili' : ''}
                    durum={sahip(s, u) ? (takili ? '✔️ takılı' : 'tak') : undefined}
                    onClick={() => (sahip(s, u) ? giy(u.id) : setPencere(u))}
                  />
                );
              })}
            </div>

            <h4 class="dk-baslik">🎁 Oyuncaklar</h4>
            <div class="shop toy-shop">
              {oyuncaklar.map((u) => (
                <Kutu u={u} s={s} onClick={() => (sahip(s, u) ? world.current?.kediOyna(u.id) : setPencere(u))} />
              ))}
            </div>
          </div>
        )}

        {sekme === 'dost' && (
          <div class="dk-bolum">
            <div class="dost-liste">
              {bolumu('dost').map((u) => {
                const var_ = sahip(s, u);
                return (
                  <button class={`dost-kart ${var_ ? 'owned' : ''}`} onClick={() => (var_ ? world.current?.dostSev(u.id) : setPencere(u))} aria-label={u.ad}>
                    <span class="dost-ico">{u.ico}</span>
                    <span class="dost-ad">{u.ad}</span>
                    {var_ ? (
                      <span class="dost-durum">✔️ bahçede</span>
                    ) : (
                      <span class="dost-durum">
                        <span class="al-bar mini">
                          <i style={{ width: `${Math.min(100, (s.gold / u.fiyat) * 100)}%` }} />
                        </span>
                        {Math.min(s.gold, u.fiyat)} / {u.fiyat} 🌟
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {sekme === 'oyun' && (
          <div class="dk-bolum">
            {yerSec && (
              <div class="oyun-yer">
                <p class="hint big-hint">
                  <span class="oyun-yer-ico">{urun(yerSec.id) && <Ikon u={urun(yerSec.id)!} />}</span> {yerSec.mod === 'koy' ? 'Nereye koyalım?' : 'Yeni yeri neresi olsun?'} Parlayan bir yere dokun 👆
                </p>
                {yerSec.mod === 'tasi' && (
                  <button class="btn" onClick={() => setYerSec(null)}>
                    ✖️ Vazgeç
                  </button>
                )}
              </div>
            )}
            <div class="shop toy-shop">
              {oyunlar.map((u) => {
                const o = s.oyun.find((x) => x.id === u.id);
                return <Kutu u={u} s={s} cls={secili === u.id ? 'sel' : ''} durum={o ? (o.yer < 0 ? '📍 koy' : '✔️') : undefined} onClick={() => oyunTik(u)} />;
              })}
            </div>
            {seciliYerde && !yerSec && (
              <div class="oyun-araclar">
                <button class="btn" onClick={() => setYerSec({ id: secili!, mod: 'tasi' })}>
                  ✋ Yerini değiştir
                </button>
                <button class="btn" onClick={() => cevir(secili!)} aria-label="Çevir">
                  ↻ Çevir
                </button>
              </div>
            )}
            {!s.oyun.length && <p class="hint">Oyun alanına ⭐ ile kaydırak, salıncak, top havuzu, atlıkarınca… alabilirsin.</p>}

            <h4 class="dk-baslik">🎏 Çit süsleri</h4>
            <div class="shop toy-shop">
              {sirala(s, bolumu('cit')).map((u) => {
                const n = kacTane(s, u.id);
                const dolu = sahip(s, u);
                return (
                  <Kutu
                    u={u}
                    s={s}
                    durum={n ? `${dolu ? '✔️ ' : ''}${n}/${u.adet}` : undefined}
                    onClick={() => (dolu ? world.current?.focus('oyun') : setPencere(u))}
                  />
                );
              })}
            </div>
          </div>
        )}

        {sekme === 'dua' && <DuaPaneli s={s} sec={duaSec} calan={calan} onSec={agacSec} onDinle={duaDinle} />}
      </div>

      {pencere && <AlPenceresi u={pencere} s={s} onAl={() => al(pencere)} onKapat={() => setPencere(null)} />}
    </Screen>
  );
}

/** Bahçe › 📿 Dua: dua yolunun ağaçları. Ağaca dokununca kamera oraya gider; seçili ağaç dinlenir, susamışsa sulanır. */
function DuaPaneli({ s, sec, calan, onSec, onDinle }: { s: State; sec: string | null; calan: number; onSec: (id: string) => void; onDinle: (id: string) => void }) {
  const l = agaclar(s).sort((a, b) => a.yer - b.yer);
  if (!l.length)
    return (
      <div class="dk-bolum">
        <p class="hint big-hint">📿 Ezberlemeye başladığın her dua, dua yolunda bir ağaç olur. Ezberledikçe büyür, ezberleyince çiçek açar 🌸</p>
        <button class="btn mor" onClick={() => go({ name: 'ezber' })}>
          📿 Ezberime git
        </button>
      </div>
    );
  const a = l.find((x) => x.id === sec);
  const d = a && duaBul(a.id);
  const h = d ? hal(s, d.id) : null;
  return (
    <div class="dk-bolum">
      {a && d && (
        <div class="dua-sec">
          <span class="dua-sec-ico">{AGAC[a.asama][0]}</span>
          <span class="dua-sec-ad">
            {d.ad}
            <small>{a.susadi ? '💧 susadı' : AGAC[a.asama][1]}</small>
          </span>
          {sesi(s, d) && (
            <button class="btn round mid" aria-label="Dinle" onClick={() => onDinle(d.id)}>
              {calan >= 0 ? '⏸️' : '🎧'}
            </button>
          )}
          {a.susadi ? (
            <button class="btn su" onClick={() => go({ name: 'ezberCalis', id: d.id, is: 'sula' })}>
              💧 Sula
            </button>
          ) : h === 'calisiyor' ? (
            <button class="btn mor" onClick={() => go({ name: 'ezberCalis', id: d.id })}>
              📿 Çalış
            </button>
          ) : null}
        </div>
      )}
      <div class="shop toy-shop dua-agaclar">
        {l.map((x) => (
          <button class={`shop-item dua ${sec === x.id ? 'sel' : ''}`} onClick={() => onSec(x.id)} aria-label={x.ad} data-id={x.id}>
            {x.susadi && <span class="rozet">💧</span>}
            <span class="shop-ico">{AGAC[x.asama][0]}</span>
            <span class="shop-name">{x.ad}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
