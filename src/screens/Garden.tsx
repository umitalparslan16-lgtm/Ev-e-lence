import { useEffect, useRef, useState } from 'preact/hooks';
import type { World, GardenView, Focus } from '../garden3d/world';
import { useStore, satinAl, alinir, sahip, giy, ikramVar, type State } from '../lib/store';
import { bolumu, urun, PARA_ICO, type Urun } from '../lib/katalog';
import { say, type LineId } from '../lib/voice';
import { sfx, efekt } from '../lib/audio';
import { Kitten } from '../components/Art';
import { FarmScene } from '../components/Farm';
import { Guide, TopBar, Screen } from '../components/UI';

const SPOTS: { f: Focus; ico: string; label: string }[] = [
  { f: 'field', ico: '🌷', label: 'Tarla' },
  { f: 'cat', ico: '🐱', label: 'Kedicik' },
  { f: 'dost', ico: '🐰', label: 'Dostlar' },
  { f: 'pond', ico: '🦆', label: 'Gölet' },
  { f: 'swing', ico: '🌳', label: 'Salıncak' },
  { f: 'all', ico: '🏡', label: 'Bütün bahçe' },
];

type Sekme = 'tohum' | 'kedi' | 'dost';
const SEKMELER: { k: Sekme; ico: string; ad: string; f: Focus }[] = [
  { k: 'tohum', ico: '🌱', ad: 'Tohum', f: 'field' },
  { k: 'kedi', ico: '🐱', ad: 'Kedicik', f: 'cat' },
  { k: 'dost', ico: '🐰', ad: 'Dostlar', f: 'dost' },
];

/** Dost gelince Hüdhüd'ün cümlesi. */
const DOST_CUMLE: Record<string, LineId> = { kaplumbaga: 'dostKaplumbaga', tavsan: 'dostTavsan', civciv: 'dostCivciv', kuzu: 'dostKuzu' };

/** 3B bahçe (three.js ayrı parça olarak yüklenir). Yüklenemezse 2B bahçe gösterilir. */
function Garden3D({ view, world, onPlot, onCat, use3d }: { view: GardenView; world: { current: World | null }; onPlot: (slot: number) => void; onCat: () => void; use3d: (ok: boolean) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef({ onPlot, onCat });
  cb.current = { onPlot, onCat };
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
        });
        world.current.sync(viewRef.current);
        setReady(true);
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
  }, [view.garden.length, view.slots, view.toys.length, view.sel, view.giyili.join(), view.dostlar.length]);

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
  useEffect(() => {
    say(r === 'tamam' ? 'alalimMi' : r === 'doydu' ? 'doydu' : 'biriktir');
  }, []);
  return (
    <div class="overlay" onClick={onKapat}>
      <div class="celebrate al-pencere" role="dialog" aria-label={u.ad} onClick={(e) => e.stopPropagation()}>
        <div class="al-ico">{u.ico}</div>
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
              <button class="btn primary big al-evet" onClick={onAl} aria-label="Al">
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
      <span class="shop-ico">{u.ico}</span>
      <span class="shop-name">{u.ad}</span>
      <span class="shop-cost">{durum ?? (var_ ? '✔️' : u.fiyat <= 3 ? PARA_ICO[u.para].repeat(u.fiyat) : `${u.fiyat} ${PARA_ICO[u.para]}`)}</span>
    </button>
  );
}

/** Alınmamışlar önde, alınmışlar sonda (dükkân hiç "tükenmiş" görünmesin). */
const sirala = (s: State, list: Urun[]) => [...list.filter((u) => !sahip(s, u)), ...list.filter((u) => sahip(s, u))];

export function Garden() {
  const s = useStore();
  const [sel, setSel] = useState<string | null>(null);
  const [happy, setHappy] = useState(false);
  const [is3d, setIs3d] = useState(true);
  const [sekme, setSekme] = useState<Sekme>('tohum');
  const [pencere, setPencere] = useState<Urun | null>(null);
  const world = useRef<World | null>(null);
  const slots = Math.max(9, Math.ceil((s.garden.length + 3) / 3) * 3);

  const canli = useRef(true); // bahçeden çıkınca geciken cümleler söylenmesin
  useEffect(() => {
    say(s.gold > 0 ? 'altin' : 'bahce');
    return () => void (canli.current = false);
  }, []);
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
    if (is3d) bahceyeBak(); // yeni şeyin bahçede belirdiğini görsün
  }

  function pet() {
    setHappy(true);
    sesSonra('miyav', 'kedi');
    setTimeout(() => setHappy(false), 1800);
  }

  function sekmeSec(k: Sekme) {
    setSekme(k);
    if (k !== 'tohum') setSel(null);
    world.current?.focus(SEKMELER.find((x) => x.k === k)!.f);
  }

  const oyuncaklar = sirala(s, bolumu('oyuncak'));
  const susler = sirala(s, bolumu('sus'));
  const doydu = !ikramVar();

  return (
    <Screen class="garden">
      <TopBar back={{ name: 'home' }} title="🌷 Bahçem" />
      <Guide />

      {is3d ? (
        <Garden3D view={{ garden: s.garden, slots, toys: s.toys, sel, giyili: s.giyili, dostlar: s.dostlar }} world={world} onPlot={plant} onCat={pet} use3d={setIs3d} />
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
              {[...s.toys, ...s.giyili.map((g) => urun(g)?.ico ?? ''), ...s.dostlar.map((d) => urun(d)?.ico ?? '')].map((t) => (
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
      </div>

      {pencere && <AlPenceresi u={pencere} s={s} onAl={() => al(pencere)} onKapat={() => setPencere(null)} />}
    </Screen>
  );
}
