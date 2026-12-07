// Resimli Hüdhüd: Canva çiziminden hazırlanmış karelerle çizgi film gibi hareket eden kuş.
// Kareler scripts/hudhud-kareler.py ile hazırlanır (src/assets/hudhud/). 3B çizim yok; hareketler CSS dönüşümleri
// ve kare değiştirmeyle yapılır, bu yüzden telefonu çok az yorar.
// Özellikleri 3B Hüdhüd'le aynıdır: size, talking, flip, fly (uçarak gelsin / dokununca havalansın), flying.
// Sesler (src/lib/audio.ts › efekt): uçarak gelip konunca öter; dokununca öter, havalanırsa kanadı pırpırlanır.
// Kutlamadaki neşeli seri Celebrate'te (UI.tsx). Ne zaman susacağına efekt() kendisi karar verir (konuşma, kıraat, kayıt, ayar).
import { useEffect, useRef } from 'preact/hooks';
import { otus, efekt } from '../lib/audio';
import durUrl from '../assets/hudhud/dur.webp';
import konusUrl from '../assets/hudhud/konus.webp';
import kirpUrl from '../assets/hudhud/kirp.webp';
import uc1Url from '../assets/hudhud/uc1.webp';
import uc2Url from '../assets/hudhud/uc2.webp';
import olcu from '../assets/hudhud/olcu.json';

type Kare = 'dur' | 'konus' | 'kirp' | 'uc1' | 'uc2';
const KARELER: [Kare, string][] = [
  ['dur', durUrl],
  ['konus', konusUrl],
  ['kirp', kirpUrl],
  ['uc1', uc1Url],
  ['uc2', uc2Url],
];
/** Kuşun boyu, kutunun yüksekliğine göre (tepelik kutunun biraz üstüne taşar). */
const BOY = 1.14;
let lastFly = -1e9; // en son ne zaman uçarak geldi (art arda ekranlarda sürekli uçmasın)

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Bir kuşun bütün hareketleri. Preact yeniden çizmeden doğrudan öğelerle çalışır. */
class Kus {
  private timers = new Set<number>();
  private anims: Animation[] = [];
  private talking = false;
  private flying = false;
  private busy = false; // uçuş/zıplama sürüyor
  private zipla: Animation | null = null; // kendiliğinden küçük zıplama (dokununca yarıda kesilir)
  private kare: Kare = 'dur';
  private flapT = 0;
  private alive = true;

  constructor(
    private host: HTMLElement,
    private g: HTMLElement, // yer değiştirme (uçuş, zıplama)
    private b: HTMLElement, // gövde hareketi (nefes, konuşurken baş sallama)
    private o: { size: number; fly: boolean; flip: boolean }
  ) {
    this.blinkLater();
    this.hopLater();
    const reduce = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = performance.now();
    if (o.fly && !reduce && t - lastFly > 10000) {
      lastFly = t;
      this.flyIn();
    }
  }

  private later(fn: () => void, ms: number) {
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      if (this.alive) fn();
    }, ms);
    this.timers.add(id);
  }

  private show(k: Kare) {
    if (k === this.kare) return;
    this.kare = k;
    this.b.dataset.f = k;
  }

  private anim(el: HTMLElement, kf: Keyframe[], opt: KeyframeAnimationOptions) {
    const a = el.animate(kf, opt);
    this.anims.push(a);
    a.finished.then(
      () => (this.anims = this.anims.filter((x) => x !== a)),
      () => {}
    );
    return a;
  }

  // ---- göz kırpma ----
  private blinkLater() {
    this.later(() => {
      if (this.kare === 'dur') {
        this.show('kirp');
        this.later(() => {
          if (this.kare === 'kirp') this.show('dur');
          // ara sıra iki kez kırpar
          if (Math.random() < 0.25) this.later(() => this.kare === 'dur' && (this.show('kirp'), this.later(() => this.kare === 'kirp' && this.show('dur'), 110)), 160);
        }, 120);
      }
      this.blinkLater();
    }, rnd(2200, 5200));
  }

  // ---- konuşma: gaga açılıp kapanır ----
  private mouth() {
    if (!this.talking || this.flying || this.busy) {
      if (this.kare === 'konus') this.show('dur');
      return;
    }
    const open = this.kare !== 'konus' && Math.random() < 0.8;
    this.show(open ? 'konus' : 'dur');
    this.later(() => this.mouth(), open ? rnd(90, 170) : rnd(70, 150));
  }

  // ---- kanat çırpma (uçarken) ----
  private flap() {
    if (!this.flying && !this.busy) return;
    if (this.kare === 'uc1' || this.kare === 'uc2') this.show(this.kare === 'uc1' ? 'uc2' : 'uc1');
    this.flapT = window.setTimeout(() => this.alive && this.flap(), 105);
  }
  private startFlap() {
    this.show('uc1');
    clearTimeout(this.flapT);
    this.flap();
  }
  private stopFlap() {
    clearTimeout(this.flapT);
    this.show('dur');
  }

  // ---- ara sıra küçük bir zıplama ----
  private hopLater() {
    this.later(() => {
      if (!this.talking && !this.flying && !this.busy && this.o.fly) this.hop();
      this.hopLater();
    }, rnd(7000, 13000));
  }
  private hop() {
    if (this.busy) return;
    this.busy = true;
    const a = (this.zipla = this.anim(
      this.g,
      [
        { transform: 'translateY(0) scale(1, 1)' },
        { transform: 'translateY(0) scale(1.04, 0.94)', offset: 0.18 },
        { transform: 'translateY(-13%) scale(0.97, 1.04)', offset: 0.5 },
        { transform: 'translateY(0) scale(1.04, 0.95)', offset: 0.85 },
        { transform: 'translateY(0) scale(1, 1)' },
      ],
      { duration: 520, easing: 'ease-in-out' }
    ));
    const bitti = () => {
      if (this.zipla !== a) return; // dokununca kesildi: kuş artık havalanıyor
      this.zipla = null;
      this.busy = false;
    };
    a.finished.then(bitti, bitti);
  }

  /** Ekranın kenarından uçarak gelip konar. */
  private flyIn() {
    const r = this.host.getBoundingClientRect();
    const S = this.o.size;
    const dir = this.o.flip ? 1 : -1; // sola bakan kuş sağdan gelir
    const dx = dir < 0 ? -(r.left + S * 1.3) : innerWidth - r.left + S * 0.4;
    const dy = -Math.min(r.top + S, S * 2.2);
    this.busy = true;
    this.startFlap();
    this.anim(
      this.g,
      [
        { transform: `translate(${dx}px, ${dy}px)` },
        { transform: `translate(${dx * 0.3}px, ${dy * 0.55}px)`, offset: 0.55 },
        { transform: `translate(${-dir * S * 0.04}px, ${-S * 0.12}px)`, offset: 0.88 },
        { transform: 'translate(0, 0)' },
      ],
      { duration: 1500, easing: 'cubic-bezier(.3,.1,.4,1)' }
    ).finished.then(
      () => this.landed(true),
      () => {}
    );
  }

  private landed(ot = false) {
    this.busy = false;
    if (this.flying) return this.hover();
    if (ot) otus();
    this.stopFlap();
    this.anim(
      this.g,
      [{ transform: 'scale(1.05, 0.93)' }, { transform: 'scale(0.98, 1.02)', offset: 0.5 }, { transform: 'scale(1, 1)' }],
      { duration: 360, easing: 'ease-out' }
    );
    if (this.talking) this.mouth();
  }

  /** Havada kalır (kutlama): yukarı kalkar, hafifçe iner-çıkar, kanat çırpar. */
  private hover() {
    this.startFlap();
    const up = this.anim(this.g, [{ transform: 'translateY(0)' }, { transform: 'translateY(-34%)' }], {
      duration: 450,
      easing: 'ease-out',
      fill: 'forwards',
    });
    up.finished.then(
      () => {
        if (!this.flying) return;
        this.anim(this.g, [{ transform: 'translateY(-34%)' }, { transform: 'translateY(-42%)' }], {
          duration: 620,
          easing: 'ease-in-out',
          direction: 'alternate',
          iterations: Infinity,
        });
      },
      () => {}
    );
  }

  private land() {
    for (const a of this.anims.filter((a) => (a.effect as KeyframeEffect)?.target === this.g)) a.cancel();
    this.busy = true;
    this.anim(this.g, [{ transform: 'translateY(-38%)' }, { transform: 'translateY(0)' }], { duration: 520, easing: 'ease-in' }).finished.then(
      () => this.landed(),
      () => {}
    );
  }

  set(o: { talking?: boolean; flying?: boolean }) {
    if (o.talking !== undefined && o.talking !== this.talking) {
      this.talking = o.talking;
      this.b.classList.toggle('talk', this.talking);
      this.mouth();
    }
    if (o.flying !== undefined && o.flying !== this.flying) {
      this.flying = o.flying;
      if (this.busy) return; // uçarak gelirken: inince karar verilir
      if (this.flying) this.hover();
      else this.land();
    }
  }

  /** Dokunuldu: havalanıp küçük bir tur atar (ya da zıplar). */
  poke() {
    // küçük zıplamanın ortasında dokununca da karşılık versin (çocuk dokundu, bir şey olmadı demesin)
    if (this.zipla) {
      const a = this.zipla;
      this.zipla = null;
      this.busy = false;
      a.cancel();
    }
    if (this.busy || this.flying) return;
    otus();
    if (!this.o.fly) return this.hop();
    efekt('kanat');
    this.busy = true;
    this.startFlap();
    const d = this.o.flip ? -1 : 1;
    this.anim(
      this.g,
      [
        { transform: 'translate(0, 0)' },
        { transform: `translate(${d * 12}%, -45%)`, offset: 0.3 },
        { transform: `translate(${d * -10}%, -62%)`, offset: 0.65 },
        { transform: 'translate(0, 0)' },
      ],
      { duration: 1700, easing: 'ease-in-out' }
    ).finished.then(
      () => this.landed(),
      () => {}
    );
  }

  dispose() {
    this.alive = false;
    for (const id of this.timers) clearTimeout(id);
    clearTimeout(this.flapT);
    for (const a of this.anims) a.cancel();
  }
}

export function HudhudResim({
  size = 110,
  talking = false,
  flip = false,
  fly,
  flying = false,
}: {
  size?: number;
  talking?: boolean;
  flip?: boolean;
  fly?: boolean;
  flying?: boolean;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const g = useRef<HTMLSpanElement>(null);
  const b = useRef<HTMLSpanElement>(null);
  const kus = useRef<Kus | null>(null);
  const canFly = fly ?? size >= 100;

  useEffect(() => {
    kus.current = new Kus(host.current!, g.current!, b.current!, { size, fly: canFly, flip });
    kus.current.set({ talking, flying });
    (host.current as HTMLElement & { kus?: Kus }).kus = kus.current; // testler için (bahçedeki .g3d.world gibi)
    return () => {
      kus.current?.dispose();
      kus.current = null;
    };
  }, [size, flip, canFly]);

  useEffect(() => {
    kus.current?.set({ talking, flying });
  }, [talking, flying]);

  const h = size * 0.9 * BOY;
  const w = h * olcu.oran;
  const u = olcu.uc;
  return (
    <span
      class="hh2d"
      data-look="resim"
      ref={host}
      style={{ width: `${size}px`, height: `${size * 0.9}px` }}
      onPointerDown={() => kus.current?.poke()}
      role="img"
      aria-label="Hüdhüd"
    >
      <span class="hh2d-s" style={{ width: `${w * 1.15}px`, left: `${(size - w * 1.15) / 2}px` }} />
      <span class="hh2d-g" ref={g} style={{ width: `${w}px`, height: `${h}px`, left: `${(size - w) / 2}px` }}>
        <span class="hh2d-b" ref={b} data-f="dur">
          <span class="hh2d-f" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
            {KARELER.map(([k, src]) => (
              <img
                key={k}
                class={`k-${k}`}
                src={src}
                alt=""
                draggable={false}
                decoding="async"
                style={k.startsWith('uc') ? { left: `${u.sol}%`, top: `${u.ust}%`, width: `${u.gen}%`, height: `${u.yuk}%` } : undefined}
              />
            ))}
          </span>
        </span>
      </span>
    </span>
  );
}
