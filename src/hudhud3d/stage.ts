// Hüdhüd'ün 3B sahnesi. Tek bir WebGL çizicisi bütün Hüdhüd'leri sırayla çizer ve her birini
// kendi küçük tuvaline kopyalar (ekranda aynı anda birden çok Hüdhüd olabilir, tek WebGL bağlamı yeter).
import * as THREE from 'three';
import { buildHoopoe, HEIGHT, poseWings, shadowBlob, REST_CREST, type Look, type Rig } from './model';
export type { Look } from './model';

export type BirdOpts = {
  size: number; // yerleşimdeki kutunun genişliği (px); yükseklik 0.9 katı
  fly: boolean; // ekrana uçarak gelsin, dokununca havalansın
  flip?: boolean; // sola baksın
  look?: Look; // görünüm (varsayılan: oyundaki klasik Hüdhüd)
};
export type BirdHandle = {
  set: (o: { talking?: boolean; flying?: boolean }) => void;
  poke: () => void;
  dispose: () => void;
};

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene;
let failed = false;
const birds = new Set<Bird>();
let raf = 0;
let lastFly = -1e9; // en son ne zaman uçarak geldi (art arda ekranlarda sürekli uçmasın)

function init() {
  if (renderer || failed) return !!renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  } catch {
    failed = true;
    return false;
  }
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.addEventListener('webglcontextlost', () => {
    failed = true;
    for (const b of birds) b.fallback();
  });
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff4e8, 0x8a6650, 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 2.3);
  key.position.set(-2.5, 4, 5);
  const rim = new THREE.DirectionalLight(0xd6ecff, 1.9);
  rim.position.set(3, 2.5, -4);
  const fill = new THREE.DirectionalLight(0xffe2c4, 0.7);
  fill.position.set(4, -1, 3);
  scene.add(key, rim, fill);
  return true;
}

/** WebGL yoksa false: çağıran 2B çizimi gösterir. */
export function available() {
  return init();
}

export function createBird(host: HTMLElement, opts: BirdOpts): BirdHandle | null {
  if (!init()) return null;
  const b = new Bird(host, opts);
  birds.add(b);
  if (!raf) raf = requestAnimationFrame(loop);
  return { set: (o) => b.set(o), poke: () => b.poke(), dispose: () => b.dispose() };
}

let prev = performance.now();
function loop(now: number) {
  raf = birds.size ? requestAnimationFrame(loop) : 0;
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  if (document.hidden || !renderer) return;
  for (const b of birds) b.frame(now / 1000, dt);
}

const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));
const angDamp = (a: number, b: number, rate: number, dt: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-rate * dt));
};

type Flight = { kind: 'in' | 'loop'; t0: number; dur: number; path: (k: number) => THREE.Vector3 };

class Bird {
  private rig: Rig;
  private shadow = shadowBlob();
  private canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  private cam = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  private u = 1; // 1 dünya birimi kaç css pikseli
  private ext = { l: 0, r: 0, t: 0, b: 0 }; // kutunun dışına taşan tuval (kutu genişliği cinsinden)
  private w = 0; // tuval css boyutu
  private h = 0;
  private dpr = Math.min(2, devicePixelRatio || 1);
  private lastDraw = -1;
  private time = 0;

  // durum
  private talking = false;
  private flying = false; // kutlama: havada kalsın
  private flight: Flight | null = null;
  private pos = new THREE.Vector3();
  private yaw = 0.7;
  private pitch = 0;
  private bank = 0;
  private spread = 0; // 0 kapalı .. 1 açık kanat
  private flapPh = 0;
  private flapAmp = 0;
  private crest = 0.25;
  private restCrest = 0.25;
  private jaw = 0;
  private headYaw = -0.5;
  private headPitch = 0;
  private headTilt = 0;
  private lookYaw = -0.5;
  private lookT = 0;
  private blinkT = 2;
  private hopT = -9;
  private nextHop = 6;
  private gestureT = -9;
  private nextGesture = 3;
  private crestFlick = -9;
  private tuck = 0;

  constructor(private host: HTMLElement, private o: BirdOpts) {
    this.rig = buildHoopoe(o.look);
    this.restCrest = REST_CREST[o.look ?? 'klasik'];
    this.crest = this.restCrest;
    this.ctx = this.canvas.getContext('2d')!;
    this.canvas.className = 'hh3d-canvas';
    const e = o.fly ? { l: 0.75, r: 0.75, t: 0.7, b: 0.1 } : { l: 0.3, r: 0.3, t: 0.35, b: 0.08 };
    this.ext = e;
    const S = o.size;
    this.w = Math.round(S * (1 + e.l + e.r));
    this.h = Math.round(S * (0.9 + e.t + e.b));
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    Object.assign(this.canvas.style, {
      width: `${this.w}px`,
      height: `${this.h}px`,
      left: `${-e.l * S}px`,
      top: `${-e.t * S}px`,
    });
    host.appendChild(this.canvas);
    // ölçek: kuş (tepelik kapalı) kutunun yüksekliğine sığsın
    this.u = (0.9 * S) / (HEIGHT + 0.08);
    // kamera: z=0 düzleminde 1 birim = u piksel olacak uzaklıkta, tuvalin ortasına dik bakar
    const fov = THREE.MathUtils.degToRad(this.cam.fov);
    const Hw = this.h / this.u;
    const D = Hw / 2 / Math.tan(fov / 2);
    // kutunun alt-ortası = (0, 0); tuvalin ortası dünyada (kutunun altı tuvalin altından e.b*S yukarıda):
    const cx = (-e.l * S + this.w / 2 - S / 2) / this.u;
    const cy = (this.h / 2 - e.b * S) / this.u - 0.03;
    this.cam.aspect = this.w / this.h;
    this.cam.position.set(cx, cy, D);
    this.cam.lookAt(cx, cy, 0);
    this.cam.updateProjectionMatrix();
    this.yaw = o.flip ? -0.7 : 0.7;
    this.lookYaw = this.headYaw = o.flip ? 0.5 : -0.5;
    // uçarak gelsin (son 10 sn içinde geldiyse kısa bir kanat çırpışla belirsin)
    const reduce = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = performance.now() / 1000;
    if (o.fly && !reduce && t - lastFly > 10) {
      lastFly = t;
      this.flyIn();
    } else if (o.fly && !reduce) this.hopT = 0;
  }

  set(o: { talking?: boolean; flying?: boolean }) {
    if (o.talking !== undefined) this.talking = o.talking;
    if (o.flying !== undefined && o.flying !== this.flying) {
      this.flying = o.flying;
      if (!o.flying && !this.flight) this.land();
    }
  }

  /** Dokunuldu: tepeliğini açıp havalansın, bir tur atıp konsun. */
  poke() {
    this.crestFlick = this.time;
    if (!this.o.fly || this.flight || this.flying) {
      this.hopT = this.time;
      return;
    }
    const from = this.pos.clone();
    const dir = this.o.flip ? -1 : 1;
    this.flight = {
      kind: 'loop',
      t0: this.time,
      dur: 2.6,
      path: (k) => {
        const a = k * Math.PI * 2;
        return new THREE.Vector3(from.x + Math.sin(a) * 0.55 * dir, from.y + Math.sin(k * Math.PI) * 0.75, from.z + (Math.cos(a) - 1) * 1.3);
      },
    };
  }

  private flyIn() {
    // uzaktan (arka plandan, yukarıdan) süzülerek konar
    const fromX = this.o.flip ? 3.2 : -3.2;
    const start = new THREE.Vector3(fromX, 2.6, -9);
    const c1 = new THREE.Vector3(fromX * 0.2, 2.4, -4);
    const c2 = new THREE.Vector3(-fromX * 0.25, 1.1, 0.6);
    const end = new THREE.Vector3(0, 0, 0);
    const curve = new THREE.CubicBezierCurve3(start, c1, c2, end);
    this.pos.copy(start);
    this.flight = { kind: 'in', t0: 0, dur: 1.9, path: (k) => curve.getPoint(k) };
  }

  private land() {
    const from = this.pos.clone();
    this.flight = { kind: 'in', t0: this.time, dur: 0.9, path: (k) => from.clone().lerp(new THREE.Vector3(0, 0, 0), ease(k)) };
  }

  fallback() {
    this.host.classList.add('svg');
    this.canvas.remove();
  }

  dispose() {
    birds.delete(this);
    this.canvas.remove();
  }

  frame(now: number, dt: number) {
    this.time += dt;
    this.animate(dt);
    // görünmüyorsa çizme; sakinken saniyede 30 kare yeter
    const busy = !!this.flight || this.flying || this.talking || this.time - this.hopT < 1.2 || this.time - this.gestureT < 1.6;
    if (now - this.lastDraw < (busy ? 0 : 1 / 32)) return;
    const r = this.canvas.getBoundingClientRect();
    if (!this.canvas.isConnected || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return;
    this.lastDraw = now;
    this.draw();
  }

  private animate(dt: number) {
    const t = this.time;
    const R = this.rig;
    let wantSpread = 0;
    let wantFlap = 0;
    let flapSpeed = 0;
    let wantCrest = this.talking ? 0.85 : this.restCrest;
    let wantPitch = 0;
    let wantTuck = 0;
    let hover = 0;
    const baseYaw = this.o.flip ? -0.7 : 0.7;
    let wantYaw = baseYaw;

    if (this.flight) {
      const f = this.flight;
      if (f.kind === 'in' && f.t0 === 0) f.t0 = t;
      const k = Math.min(1, (t - f.t0) / f.dur);
      const p = f.path(f.kind === 'in' ? 1 - Math.pow(1 - k, 1.6) : ease(k));
      const v = p.clone().sub(this.pos);
      this.pos.copy(p);
      const sp = v.length() / Math.max(dt, 1e-3);
      if (sp > 0.05) {
        wantYaw = Math.atan2(v.x, v.z);
        // kameraya tam sırtını dönmesin
        if (Math.abs(wantYaw) > 2.2) wantYaw = Math.sign(wantYaw) * 2.2;
        // tam önden de gelmesin (gaga kısalır, bıyık gibi görünür); konmadan önce dinlenme açısına dönsün
        const sgn = Math.sign(this.yaw || baseYaw);
        if (Math.abs(wantYaw) < 0.5) wantYaw = sgn * 0.5;
      }
      const settle = f.kind === 'in' || k > 0.6 ? Math.min(1, Math.max(0, (k - 0.62) / 0.3)) : 0;
      if (settle > 0) wantYaw += (baseYaw - wantYaw) * settle;
      wantPitch = THREE.MathUtils.clamp(-v.y / Math.max(dt, 1e-3) * 0.15, -0.5, 0.5);
      wantSpread = 1;
      const landing = k > 0.78;
      wantFlap = landing ? 0.75 : 1;
      flapSpeed = landing ? 9 : 7.5;
      wantTuck = landing ? 0 : 1;
      wantCrest = landing ? 1 : 0.5;
      if (landing) wantPitch = -0.45; // inerken göğsünü kaldırır, kanatla fren yapar
      if (k >= 1) {
        this.flight = null;
        this.pos.set(0, 0, 0);
        this.hopT = t - 0.35; // konunca küçük bir sekme
        this.crestFlick = t;
      }
    } else if (this.flying) {
      // kutlama: yerinde, sekiz çizerek uçar
      const a = t * 1.3;
      const target = new THREE.Vector3(Math.sin(a) * 0.35, 0.75 + Math.sin(a * 2) * 0.15, Math.sin(a * 2) * 0.25);
      this.pos.lerp(target, 1 - Math.exp(-4 * dt));
      wantYaw = baseYaw * 0.95 + Math.cos(a) * 0.3;
      wantSpread = 1;
      wantFlap = 1;
      flapSpeed = 8;
      wantTuck = 1;
      wantCrest = 0.9;
      hover = 1;
    } else {
      // konmuş: zıplama, konuşurken kanat hareketi
      const h = t - this.hopT;
      this.pos.y = h < 0.6 ? Math.sin((h / 0.6) * Math.PI) * 0.16 : 0;
      if (h < 0.6) {
        wantSpread = 0.45;
        wantFlap = 0.6;
        flapSpeed = 10;
      }
      if (t > this.nextHop) {
        this.nextHop = t + 7 + Math.random() * 7;
        if (!this.talking) this.hopT = t;
      }
      if (this.talking && t > this.nextGesture) {
        this.gestureT = t;
        this.nextGesture = t + 2.5 + Math.random() * 2.5;
      }
      const g = t - this.gestureT;
      if (g < 1.4) {
        // konuşurken kanatlarını yarı açıp anlatır
        const w = Math.sin((g / 1.4) * Math.PI);
        wantSpread = Math.max(wantSpread, 0.55 * w);
        wantFlap = Math.max(wantFlap, 0.35 * w);
        flapSpeed = flapSpeed || 4;
      }
    }

    // pürüzsüz geçişler
    this.spread = damp(this.spread, wantSpread, 7, dt);
    this.flapAmp = damp(this.flapAmp, wantFlap, 6, dt);
    if (flapSpeed) this.flapPh += dt * Math.PI * 2 * flapSpeed;
    else this.flapPh = damp(this.flapPh, Math.ceil(this.flapPh / (Math.PI * 2)) * Math.PI * 2 - Math.PI / 2, 4, dt);
    this.yaw = angDamp(this.yaw, wantYaw, this.flight ? 6 : 3, dt);
    this.pitch = damp(this.pitch, wantPitch, 5, dt);
    this.tuck = damp(this.tuck, wantTuck, 6, dt);
    const flick = t - this.crestFlick;
    if (flick < 0.8) wantCrest = 1;
    else if (!this.talking && Math.sin(t * 0.37) > 0.97) wantCrest = 0.9; // ara sıra tepeliğini açar
    this.crest = damp(this.crest, wantCrest, this.talking ? 4 : 6, dt);

    // gaga: konuşurken açılıp kapanır
    const talkJaw = this.talking ? Math.max(0, Math.sin(t * 15) * 0.6 + Math.sin(t * 6.3) * 0.5) * 0.3 : 0;
    this.jaw = damp(this.jaw, talkJaw, 25, dt);

    // baş: çoğunlukla çocuğa (kameraya) bakar, arada etrafa bakınır
    if (t > this.lookT) {
      this.lookT = t + 1.5 + Math.random() * 2.5;
      const toCam = -this.yaw * 0.45;
      this.lookYaw = Math.random() < (this.talking ? 0.85 : 0.65) ? toCam : toCam + (Math.random() - 0.5) * 1.2;
    }
    let wantHeadYaw = this.flight ? 0 : THREE.MathUtils.clamp(this.lookYaw, -1.2, 1.2);
    // gaga uzun ve kıvrık: tam önden bakınca bıyık gibi görünür, başı hep biraz yanlamasına tut
    const face = this.yaw + wantHeadYaw;
    const side = this.o.flip ? -1 : 1;
    if (!this.flight && Math.abs(face) < 0.45) wantHeadYaw = side * 0.45 - this.yaw;
    this.headYaw = angDamp(this.headYaw, wantHeadYaw, 6, dt);
    this.headPitch = damp(this.headPitch, this.talking ? Math.sin(t * 3.1) * 0.12 : Math.sin(t * 0.8) * 0.05, 6, dt);
    this.headTilt = damp(this.headTilt, this.talking ? Math.sin(t * 1.7) * 0.18 : Math.sin(t * 0.5) * 0.1, 3, dt);

    // ---- iskelete uygula ----
    const breathe = 1 + Math.sin(t * 2.6) * 0.012;
    R.root.position.copy(this.pos);
    R.root.position.y += hover ? Math.sin(this.flapPh) * 0.03 : 0;
    R.root.rotation.set(0, this.yaw, 0);
    R.bodyG.rotation.x = this.pitch + (this.flight || this.flying ? 0 : Math.sin(t * 2.6) * 0.015);
    R.bodyG.rotation.z = this.bank;
    R.body.scale.set(breathe, breathe, 1);
    R.headG.rotation.set(this.headPitch, this.headYaw, this.headTilt, 'YXZ');
    R.jaw.rotation.x = this.jaw;
    // göz kırpma
    if (t > this.blinkT) this.blinkT = t + 2.5 + Math.random() * 3.5;
    const bl = this.blinkT - t;
    const lid = bl < 0.12 ? 0.15 : 1;
    for (const e of R.eyes) e.scale.set(1, lid, 1);
    for (const c of R.crest) c.g.rotation.x = lerp(c.down, c.up, this.crest) + (flick < 0.8 ? Math.sin(flick * 25) * 0.08 * (1 - flick / 0.8) : 0);
    // kanatlar
    const s = this.spread;
    const flap = Math.sin(this.flapPh) * 1.05 * this.flapAmp + 0.2 * this.flapAmp;
    const fore = Math.sin(this.flapPh - 0.9) * 0.45 * this.flapAmp;
    poseWings(R, s, flap, fore, 0.25 * (1 - this.flapAmp));
    R.tailG.rotation.x = -0.25 + (this.flight || this.flying ? 0.15 + Math.sin(this.flapPh) * 0.05 : Math.sin(t * 1.3) * 0.04) + (this.talking ? Math.sin(t * 2.2) * 0.05 : 0);
    R.tailG.scale.x = 1 + s * 0.6;
    for (const l of R.legs) l.rotation.x = this.tuck * 1.3;

    // gölge yerde, yükseldikçe küçülür
    const hgt = Math.max(0, this.pos.y);
    this.shadow.position.set(this.pos.x, 0.005, this.pos.z);
    const sc = Math.max(0.25, 0.85 - hgt * 0.4) * (this.pos.z < -2 ? 0 : 1);
    this.shadow.scale.set(sc * 1.1, 1, sc * 0.75);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - hgt * 0.7);
  }

  private draw() {
    const r = renderer!;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const size = r.getSize(new THREE.Vector2());
    if (size.x < W || size.y < H) r.setSize(Math.max(size.x, W), Math.max(size.y, H), false);
    const full = r.getSize(new THREE.Vector2());
    scene.add(this.rig.root, this.shadow);
    r.setViewport(0, full.y - H, W, H);
    r.setScissor(0, full.y - H, W, H);
    r.setScissorTest(true);
    r.clear();
    r.render(scene, this.cam);
    scene.remove(this.rig.root, this.shadow);
    this.ctx.clearRect(0, 0, W, H);
    this.ctx.drawImage(r.domElement, 0, 0, W, H, 0, 0, W, H);
  }
}
