import { useEffect, useRef, useState } from 'preact/hooks';
import type { World, GardenView, Focus } from '../garden3d/world';
import { useStore, update } from '../lib/store';
import { say } from '../lib/voice';
import { sfx, efekt } from '../lib/audio';
import { Kitten } from '../components/Art';
import { FarmScene } from '../components/Farm';
import { Guide, TopBar, Screen } from '../components/UI';

const PLANTS = [
  { kind: '🌷', cost: 1 },
  { kind: '🌻', cost: 1 },
  { kind: '🌹', cost: 1 },
  { kind: '🌼', cost: 1 },
  { kind: '🌳', cost: 3 },
  { kind: '🍎', cost: 3 },
];
/** Kediciğin hediyeleri (her biri bahçede ayrı bir 3B model). cost: kaç altın yıldız. */
const TOYS = [
  { k: '🧶', name: 'Yün yumağı', cost: 1 },
  { k: '🐟', name: 'Peluş balık', cost: 1 },
  { k: '🎀', name: 'Kurdele', cost: 1 },
  { k: '🐭', name: 'Oyuncak fare', cost: 1 },
  { k: '⚽', name: 'Zilli top', cost: 1 },
  { k: '🦋', name: 'Kelebek', cost: 1 },
  { k: '🪶', name: 'Tüylü olta', cost: 1 },
  { k: '🧸', name: 'Ayıcık', cost: 1 },
  { k: '🥣', name: 'Mama kabı', cost: 1 },
  { k: '🎈', name: 'Balonlar', cost: 1 },
  { k: '🛏️', name: 'Yatak', cost: 2 },
  { k: '🧺', name: 'Sepet', cost: 2 },
  { k: '🌈', name: 'Tünel', cost: 2 },
  { k: '🏰', name: 'Kedi şatosu', cost: 3 },
];
const SPOTS: { f: Focus; ico: string; label: string }[] = [
  { f: 'field', ico: '🌷', label: 'Tarla' },
  { f: 'cat', ico: '🐱', label: 'Kedicik' },
  { f: 'pond', ico: '🦆', label: 'Gölet' },
  { f: 'swing', ico: '🌳', label: 'Salıncak' },
  { f: 'all', ico: '🏡', label: 'Bütün bahçe' },
];

/** 3B bahçe (three.js ayrı parça olarak yüklenir). Yüklenemezse null döner, 2B bahçe gösterilir. */
function Garden3D({ view, onPlot, onCat, use3d }: { view: GardenView; onPlot: (slot: number) => void; onCat: () => void; use3d: (ok: boolean) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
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
  }, [view.garden.length, view.slots, view.toys.length, view.sel]);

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

export function Garden() {
  const s = useStore();
  const [sel, setSel] = useState<string | null>(null);
  const [happy, setHappy] = useState(false);
  const [is3d, setIs3d] = useState(true);
  const slots = Math.max(9, Math.ceil((s.garden.length + 3) / 3) * 3);

  const canli = useRef(true); // bahçeden çıkınca geciken cümleler söylenmesin
  useEffect(() => {
    say(s.gold > 0 ? 'altin' : 'bahce');
    return () => void (canli.current = false);
  }, []);
  /** Önce efekt (kedi sesi vb.), bitince Hüdhüd konuşur. */
  const sesSonra = (ad: Parameters<typeof efekt>[0], line: Parameters<typeof say>[0], bekle = 0) =>
    setTimeout(() => canli.current && efekt(ad).then((ok) => void (ok && canli.current && say(line))), bekle);

  const cost = (k: string) => PLANTS.find((p) => p.kind === k)!.cost;

  function plant(slot: number) {
    if (!sel || s.garden.some((g) => g.slot === slot)) return;
    if (s.seeds < cost(sel)) return;
    update((d) => {
      d.seeds -= cost(sel);
      d.garden.push({ slot, kind: sel });
    });
    sfx.pop();
    if (!is3d) {
      efekt('su'); // 3B'de su sesi çocuk sulamaya başlayınca gelir
      say('ekildi'); // 3B'de çocuk sulamaya gelince Hüdhüd onu söyler
    }
    if (s.seeds - cost(sel) < cost(sel)) setSel(null);
  }

  function buyToy(t: string) {
    const toy = TOYS.find((x) => x.k === t)!;
    if (s.gold < toy.cost || s.toys.includes(t)) return;
    update((d) => {
      d.gold -= toy.cost;
      d.toys.push(t);
    });
    sfx.star();
    if (is3d) {
      sesSonra('mirr', 'oyuncak', 700); // kedi hediyesine sevinir, sonra Hüdhüd konuşur
      // hediyenin bahçede belirdiğini görsün
      document.querySelector('.g3d')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else pet();
  }

  function pet() {
    setHappy(true);
    sesSonra('miyav', 'kedi');
    setTimeout(() => setHappy(false), 1800);
  }

  return (
    <Screen class="garden">
      <TopBar back={{ name: 'home' }} title="🌷 Bahçem" />
      <Guide />

      {is3d ? (
        <Garden3D view={{ garden: s.garden, slots, toys: s.toys, sel }} onPlot={plant} onCat={pet} use3d={setIs3d} />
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
          <div class="toys">{s.toys.map((t) => <span>{t}</span>)}</div>
        </div>
      </div>
      )}

      <div class="seed-bag">
        <h3 class="sub">🌱 Ne ekelim?</h3>
        <div class="shop">
          {PLANTS.map((p) => (
            <button
              class={`shop-item ${sel === p.kind ? 'sel' : ''}`}
              disabled={s.seeds < p.cost}
              onClick={() => setSel(sel === p.kind ? null : p.kind)}
            >
              <span class="shop-ico">{p.kind}</span>
              <span class="shop-cost">{'⭐'.repeat(p.cost)}</span>
            </button>
          ))}
        </div>
        {sel ? <p class="hint big-hint">Toprakta parlayan bir yere dokun 👆</p> : s.seeds === 0 && <p class="hint">Yıldız kazandıkça buraya tohum gelir ⭐</p>}
      </div>

      <h3 class="sub">🌟 Kediciğe hediye {s.gold > 0 && <span class="gold-left">({s.gold} 🌟 var)</span>}</h3>
      <div class="shop toy-shop">
        {TOYS.map((t) => {
          const owned = s.toys.includes(t.k);
          return (
            <button class={`shop-item gold ${owned ? 'owned' : ''}`} disabled={s.gold < t.cost || owned} onClick={() => buyToy(t.k)} aria-label={t.name}>
              <span class="shop-ico">{t.k}</span>
              <span class="shop-name">{t.name}</span>
              <span class="shop-cost">{owned ? '✔️' : '🌟'.repeat(t.cost)}</span>
            </button>
          );
        })}
      </div>
    </Screen>
  );
}
