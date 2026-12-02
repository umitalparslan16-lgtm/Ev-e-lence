import { useEffect, useRef, useState } from 'preact/hooks';
import type { World, GardenView } from '../garden3d/world';
import { useStore, update } from '../lib/store';
import { say } from '../lib/voice';
import { sfx } from '../lib/audio';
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
const TOYS = ['🧶', '🐟', '🎀', '🦋', '🧸', '🛏️'];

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
      <span class="g3d-tip">👆 Çevirmek için kaydır · çocuklara ve kediye dokun</span>
    </div>
  );
}

export function Garden() {
  const s = useStore();
  const [sel, setSel] = useState<string | null>(null);
  const [happy, setHappy] = useState(false);
  const [is3d, setIs3d] = useState(true);
  const slots = Math.max(9, Math.ceil((s.garden.length + 3) / 3) * 3);

  useEffect(() => {
    say(s.gold > 0 ? 'altin' : 'bahce');
  }, []);

  const cost = (k: string) => PLANTS.find((p) => p.kind === k)!.cost;

  function plant(slot: number) {
    if (!sel || s.garden.some((g) => g.slot === slot)) return;
    if (s.seeds < cost(sel)) return;
    update((d) => {
      d.seeds -= cost(sel);
      d.garden.push({ slot, kind: sel });
    });
    sfx.pop();
    if (!is3d) say('ekildi'); // 3B'de çocuk sulamaya gelince Hüdhüd onu söyler
    if (s.seeds - cost(sel) < cost(sel)) setSel(null);
  }

  function buyToy(t: string) {
    if (s.gold < 1 || s.toys.includes(t)) return;
    update((d) => {
      d.gold -= 1;
      d.toys.push(t);
    });
    sfx.star();
    if (is3d) {
      sfx.correct();
      say('oyuncak');
    } else pet();
  }

  function pet() {
    setHappy(true);
    sfx.correct();
    say('kedi');
    setTimeout(() => setHappy(false), 1800);
  }

  return (
    <Screen class="garden">
      <TopBar back={{ name: 'home' }} title="🌷 Bahçem" />
      <Guide line="bahce" />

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

      <h3 class="sub">🌟 Kediciğe hediye</h3>
      <div class="shop">
        {TOYS.map((t) => (
          <button class={`shop-item gold ${s.toys.includes(t) ? 'owned' : ''}`} disabled={s.gold < 1 || s.toys.includes(t)} onClick={() => buyToy(t)}>
            <span class="shop-ico">{t}</span>
            <span class="shop-cost">{s.toys.includes(t) ? '✔️' : '🌟'}</span>
          </button>
        ))}
      </div>
    </Screen>
  );
}
