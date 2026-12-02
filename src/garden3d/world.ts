// 3B bahçe sahnesi. Preact tarafı sync() ile durumu verir; dokunuşlar olaylar ile geri bildirilir.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as M from './models';
import { freeze } from './models';
import { Kid } from './kid';

export type GardenView = { garden: { slot: number; kind: string }[]; slots: number; toys: string[]; sel: string | null };
export type GardenEvents = {
  plot: (slot: number) => void;
  plant: (slot: number) => void;
  kid: (name: string) => void;
  cat: () => void;
  watered: (name: string) => void;
};

export function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const PITCH = 1.42; // parseller arası
const PLOT = 1.08;
const Z0 = -3.3; // ilk sıra
const HOUSE = new THREE.Vector3(-2.3, 0, -6.9);
const BARN = new THREE.Vector3(3.5, 0, -7.0);
const SWING_TREE = new THREE.Vector3(-4.35, 0, 0.3);
const KITTY = new THREE.Vector3(3.05, 0, -1.6);
const POND = new THREE.Vector3(3.55, 0, 2.3);

type PlantSlot = { group: THREE.Group; kind: string; born: number; wiggle: number };

export class World {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
  private controls: OrbitControls;
  private raf = 0;
  private last = performance.now();
  private time = 0;
  private ro: ResizeObserver;
  private fx: HTMLDivElement;

  private field = new THREE.Group();
  private plots: { group: THREE.Group; soil: THREE.MeshStandardMaterial; pos: THREE.Vector3; marker: THREE.Mesh }[] = [];
  private plants = new Map<number, PlantSlot>();
  private cols = 3;
  private slots = 0;
  private sel: string | null = null;
  private first = true;

  private kids: Kid[] = [];
  private nextWaterer = 1;
  private swing!: { pivot: THREE.Group; seat: THREE.Group };
  private cat!: ReturnType<typeof M.kitten>;
  private catJump = -1;
  private toys = new Map<string, THREE.Group>();
  private ducks: THREE.Group[] = [];
  private flies: ReturnType<typeof M.butterfly>[] = [];
  private clouds: THREE.Group[] = [];
  private smoke: THREE.Mesh[] = [];
  private chimney = new THREE.Vector3();
  private drops: { m: THREE.Mesh; v: THREE.Vector3; life: number }[] = [];
  private dropGeo = new THREE.SphereGeometry(0.03, 6, 4);
  private dropMat = M.mat(0x4fc3f7, { rough: 0.2, emissive: 0x1e88e5, ei: 0.3 });
  private ray = new THREE.Raycaster();
  private down: { x: number; y: number; t: number } | null = null;

  constructor(private host: HTMLElement, private ev: GardenEvents) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.classList.add('g3d-canvas');
    this.fx = document.createElement('div');
    this.fx.className = 'g3d-fx';
    host.appendChild(this.fx);
    (host as unknown as { world: World }).world = this;

    this.camera.position.set(0, 8.4, 10.6);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.4, -3.1);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 9;
    this.controls.maxDistance = 20;
    this.controls.minPolarAngle = 0.55;
    this.controls.maxPolarAngle = 1.2;
    this.controls.minAzimuthAngle = -0.85;
    this.controls.maxAzimuthAngle = 0.85;
    this.controls.rotateSpeed = 0.6;
    this.controls.update();

    this.build();
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerup', this.onUp);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    document.addEventListener('visibilitychange', this.onVis);
    this.loop();
  }

  // ---------------- Sahne kurulumu ----------------
  private build() {
    const sc0 = this.scene;
    const s = new THREE.Group(); // hareketsiz parçalar: sonunda birleştirilir
    sc0.fog = new THREE.Fog(0xd9f0fb, 26, 55);
    sc0.add(new THREE.HemisphereLight(0xe8f6ff, 0x6f9e4f, 1.25));
    const sun = new THREE.DirectionalLight(0xfff1d8, 2.4);
    sun.position.set(7, 13, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -11;
    sc.right = 11;
    sc.top = 11;
    sc.bottom = -11;
    sc.near = 2;
    sc.far = 40;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sc0.add(sun, sun.target);

    // Zemin, çim lekeleri, tepeler
    s.add(M.mesh(new THREE.CircleGeometry(60, 64), M.mat(M.C.grass), { rx: -Math.PI / 2, shadow: false }));
    const rnd = mulberry(7);
    for (let i = 0; i < 14; i++) {
      const r = 1 + rnd() * 2.5;
      s.add(M.mesh(new THREE.CircleGeometry(r, 18), M.mat(i % 2 ? 0x86ca60 : 0x9bd878), { x: (rnd() - 0.5) * 22, y: 0.005, z: (rnd() - 0.6) * 18, rx: -Math.PI / 2, shadow: false }));
    }
    // çim tutamları
    const tuft = new THREE.InstancedMesh(new THREE.ConeGeometry(0.06, 0.28, 4), M.mat(M.C.grassD, { flat: true }), 260);
    const d = new THREE.Object3D();
    for (let i = 0; i < 260; i++) {
      let x = 0;
      let z = 0;
      do {
        x = (rnd() - 0.5) * 20;
        z = (rnd() - 0.65) * 18;
      } while (Math.abs(x) < 2.7 && z > -4.4 && z < 1.8); // tarlanın içine değil
      d.position.set(x, 0.12, z);
      d.rotation.set((rnd() - 0.5) * 0.4, rnd() * 3, (rnd() - 0.5) * 0.4);
      d.scale.setScalar(0.7 + rnd() * 0.7);
      d.updateMatrix();
      tuft.setMatrixAt(i, d.matrix);
    }
    tuft.receiveShadow = true;
    sc0.add(tuft);
    // kır çiçekleri
    const wild = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 4), M.mat(0xffffff), 90);
    const wc = [0xffffff, 0xffe066, 0xff8fab, 0xb39ddb];
    for (let i = 0; i < 90; i++) {
      let x = 0;
      let z = 0;
      do {
        x = (rnd() - 0.5) * 22;
        z = (rnd() - 0.6) * 20;
      } while (Math.abs(x) < 2.8 && z > -4.5 && z < 2);
      d.position.set(x, 0.07, z);
      d.scale.setScalar(1);
      d.rotation.set(0, 0, 0);
      d.updateMatrix();
      wild.setMatrixAt(i, d.matrix);
      wild.setColorAt(i, new THREE.Color(wc[i % 4]));
    }
    sc0.add(wild);
    // uzak tepeler ve çam ağaçları
    const hills: [number, number, number, number, number][] = [
      [-16, -24, 9, 0x8cc66c, 0.38], [0, -30, 12, 0x7fbe63, 0.32], [17, -25, 10, 0x8cc66c, 0.36], [-27, -12, 8, 0x93cb73, 0.34], [27, -12, 8, 0x93cb73, 0.34],
    ];
    for (const [x, z, r, c, sy] of hills) s.add(M.mesh(M.sph(r, 24, 12), M.mat(c, { flat: true }), { x, z, sy, shadow: false }));
    const pines: [number, number, number][] = [[-9, -11, 1.3], [-7.5, -13, 1.1], [8.5, -11.5, 1.25], [10, -9, 1], [-11, -7, 1.1], [11.5, -6, 1.2], [6.5, -14, 1], [-5, -14, 1.2]];
    for (const [x, z, sc2] of pines) {
      const p = M.pine(sc2);
      p.position.set(x, 0, z);
      s.add(p);
    }
    for (const [x, z, sc2] of [[-7.5, -4.5, 0.9], [7.6, -3.8, 0.85], [-8, 2.5, 0.8], [7.8, 4.5, 0.9]] as [number, number, number][]) {
      const t = M.tree({ s: sc2, dark: x > 0 });
      t.position.set(x, 0, z);
      t.rotation.y = x;
      s.add(t);
    }

    // Ev, ahır, gölet, salıncaklı ağaç, yol
    const h = M.house();
    h.group.position.copy(HOUSE);
    h.group.rotation.y = 0.12;
    s.add(h.group);
    h.group.updateMatrixWorld(true);
    this.chimney = h.group.localToWorld(h.chimney.clone());
    const b = M.barn();
    b.position.copy(BARN);
    b.rotation.y = -0.38;
    s.add(b);
    const pd = M.pond();
    pd.position.copy(POND);
    s.add(pd);
    const st = M.swingTree();
    st.group.position.copy(SWING_TREE);
    s.add(st.group);
    this.swing = { pivot: st.pivot, seat: st.seat };
    s.add(M.stonePath([[-2.15, -4.6], [-2.45, -3.85], [-2.95, -3.15], [-3.25, -2.4], [-3.35, -1.6], [-3.3, -0.8], [-3.1, 0], [-2.7, 0.8], [-2.1, 1.5], [-1.3, 2.1], [-0.4, 2.5], [0.5, 2.75]]));
    // ahır önündeki çit
    const f1 = M.fence(3.2);
    f1.position.set(5.6, 0, -4.2);
    f1.rotation.y = -0.9;
    s.add(f1);

    // Duman
    for (let i = 0; i < 6; i++) {
      const m = M.mesh(M.ico(0.22, 1), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, transparent: true, opacity: 0.7, roughness: 1, flatShading: true }), { shadow: false });
      m.userData.phase = i / 6;
      this.smoke.push(m);
      sc0.add(m);
    }
    // Bulutlar
    for (let i = 0; i < 4; i++) {
      const c = M.cloud();
      c.position.set(-14 + i * 9, 7.5 + (i % 2) * 1.5, -17 - (i % 2) * 4);
      c.scale.setScalar(1.1 + (i % 3) * 0.3);
      this.clouds.push(freeze(c) as THREE.Group);
      sc0.add(c);
    }
    // Ördekler
    for (let i = 0; i < 2; i++) {
      const dk = M.duck();
      dk.scale.setScalar(i ? 0.75 : 1);
      this.ducks.push(freeze(dk) as THREE.Group);
      sc0.add(dk);
    }
    // Kelebekler
    [0xffb74d, 0x81d4fa, 0xf48fb1].forEach((c) => {
      const bf = M.butterfly(c);
      this.flies.push(bf);
      sc0.add(bf.group);
    });

    // Kedicik
    this.cat = M.kitten();
    this.cat.group.position.copy(KITTY);
    this.cat.group.rotation.y = -0.6;
    this.cat.group.traverse((o) => (o.userData.tap = { type: 'cat' }));
    sc0.add(this.cat.group);

    // Çocuklar
    const elif = new Kid('Elif', { girl: true, shirt: 0xff8fab, pants: 0xffffff, hair: 0x4a2c1a, accent: 0xffd54f });
    const yusuf = new Kid('Yusuf', { girl: false, shirt: 0x4fc3f7, pants: 0x3949ab, hair: 0x2b1a10, accent: 0xff7043 });
    elif.group.position.set(-3.4, 0, 1.4);
    yusuf.group.position.set(0.8, 0, 2.6);
    for (const k of [elif, yusuf]) {
      k.drip = (p) => this.addDrop(p);
      sc0.add(k.group);
    }
    this.kids = [elif, yusuf];
    sc0.add(this.field);
    sc0.add(s);
    freeze(s, new Set([st.pivot]));
    freeze(st.pivot, new Set([st.seat]));
  }

  // ---------------- Tarla ----------------
  private plotPos(slot: number) {
    const c = slot % this.cols;
    const r = Math.floor(slot / this.cols);
    return new THREE.Vector3((c - (this.cols - 1) / 2) * PITCH, 0, Z0 + r * PITCH);
  }
  private get fieldEndZ() {
    return Z0 + (Math.ceil(Math.max(this.slots, 9) / this.cols) - 1) * PITCH + PLOT / 2;
  }
  private get fieldHalfW() {
    return (this.cols * PITCH) / 2 + 0.25;
  }

  /** Çitin içinden geçmeden yürü: yol tarlayı kesiyorsa önce ön köşeden dolaş. */
  private route(k: Kid, to: THREE.Vector3) {
    const from = new THREE.Vector3();
    k.group.getWorldPosition(from);
    const w = this.fieldHalfW + 0.25;
    const z1 = Z0 - PLOT / 2 - 0.6;
    const z2 = this.fieldEndZ + 0.7;
    const inside = (x: number, z: number) => Math.abs(x) < w && z > z1 && z < z2;
    let cross = false;
    for (let i = 1; i < 20 && !cross; i++) {
      const f = i / 20;
      cross = inside(from.x + (to.x - from.x) * f, from.z + (to.z - from.z) * f);
    }
    const tasks: { t: 'walk'; to: THREE.Vector3 }[] = [];
    if (cross) {
      const sx = from.x < 0 ? -1 : 1;
      if (from.z < z2) tasks.push({ t: 'walk', to: new THREE.Vector3(sx * (w + 0.35), 0, from.z) });
      tasks.push({ t: 'walk', to: new THREE.Vector3(sx * (w + 0.35), 0, z2 + 0.3) });
    }
    tasks.push({ t: 'walk', to });
    return tasks;
  }

  private buildField() {
    for (const p of this.plants.values()) p.group.removeFromParent();
    disposeTree(this.field);
    this.field.clear();
    this.plots = [];
    const ring = new THREE.TorusGeometry(0.28, 0.035, 6, 24);
    for (let i = 0; i < this.slots; i++) {
      const p = M.plot(PLOT);
      const pos = this.plotPos(i);
      p.group.position.copy(pos);
      p.group.traverse((o) => (o.userData.tap = { type: 'plot', slot: i }));
      const marker = M.mesh(ring, M.mat(0xffd54f, { emissive: 0xffc107, ei: 0.8 }), { y: 0.55, rx: Math.PI / 2, shadow: false });
      marker.visible = false;
      marker.userData.keep = true;
      marker.userData.tap = { type: 'plot', slot: i };
      p.group.add(marker);
      this.field.add(p.group);
      this.plots.push({ group: p.group, soil: p.soil, pos, marker });
    }
    // Tarlanın çiti (önde giriş boşluğu)
    const w = this.fieldHalfW;
    const z1 = Z0 - PLOT / 2 - 0.35;
    const z2 = this.fieldEndZ + 0.45;
    const add = (len: number, x: number, z: number, ry: number) => {
      const f = M.fence(len);
      f.position.set(x, 0, z);
      f.rotation.y = ry;
      this.field.add(f);
    };
    add(w * 2, 0, z1, 0);
    add(z2 - z1, -w, (z1 + z2) / 2, Math.PI / 2);
    add(z2 - z1, w, (z1 + z2) / 2, Math.PI / 2);
    // önde, çocukların geçtiği yollar kadar açık bırak
    const gap = ((this.cols - 1) / 2) * PITCH - PITCH / 2 + 0.35;
    add(w - gap, -(w + gap) / 2, z2, 0);
    add(w - gap, (w + gap) / 2, z2, 0);
    freeze(this.field);
    for (const [slot, p] of this.plants) {
      p.group.position.copy(this.plotPos(slot)).setY(0.2);
      this.field.add(p.group);
    }
  }

  // ---------------- Durum eşitleme ----------------
  sync(v: GardenView) {
    const cols = v.slots <= 12 ? 3 : 4;
    const relayout = cols !== this.cols || v.slots !== this.slots;
    this.cols = cols;
    this.slots = v.slots;
    if (relayout) this.buildField();
    this.sel = v.sel;
    for (const pl of this.plots) pl.marker.visible = false;

    const born: number[] = [];
    for (const g of v.garden) {
      const have = this.plants.get(g.slot);
      if (have && have.kind === g.kind) continue;
      if (have) have.group.removeFromParent();
      const grp = new THREE.Group();
      grp.add(freeze(M.plantModel(g.kind)));
      grp.position.copy(this.plotPos(g.slot)).setY(0.2);
      grp.rotation.y = (g.slot * 1.7) % 1 - 0.5;
      grp.traverse((o) => (o.userData.tap = { type: 'plant', slot: g.slot }));
      this.field.add(grp);
      const p: PlantSlot = { group: grp, kind: g.kind, born: this.first ? -10 : this.time, wiggle: -10 };
      if (!this.first) {
        grp.scale.setScalar(0.001);
        born.push(g.slot);
      }
      this.plants.set(g.slot, p);
    }
    // Yeni oyuncaklar
    const newToys: string[] = [];
    v.toys.forEach((t, i) => {
      if (this.toys.has(t)) return;
      const m = t === '🦋' ? M.toyModel(t) : (freeze(M.toyModel(t)) as THREE.Group);
      const a = -0.9 + i * 0.55;
      m.position.set(KITTY.x + Math.sin(a) * 0.95, 0, KITTY.z + Math.cos(a) * 0.95);
      m.rotation.y = a + Math.PI;
      m.userData.base = m.position.clone();
      m.traverse((o) => (o.userData.tap = { type: 'cat' }));
      this.scene.add(m);
      this.toys.set(t, m);
      if (!this.first) {
        newToys.push(t);
        m.scale.setScalar(0.001);
        m.userData.born = this.time;
      }
    });

    if (born.length) {
      for (const slot of born) {
        this.sparkle(this.plotPos(slot).setY(0.8), '✨');
        this.sendWaterer(slot);
      }
    }
    if (newToys.length) {
      this.heart(KITTY.clone().setY(1), '💕');
      for (const k of this.kids) k.react('cheer');
      this.catJump = this.time;
    }
    this.first = false;
  }

  private sendWaterer(slot: number) {
    const k = this.kids[this.nextWaterer];
    this.nextWaterer = 1 - this.nextWaterer;
    const pos = this.plotPos(slot);
    const col = slot % this.cols;
    const side = col === this.cols - 1 ? -1 : 1;
    const ax = pos.x + (side * PITCH) / 2;
    const frontZ = this.fieldEndZ + 0.9;
    k.plan(
      [
        ...this.route(k, new THREE.Vector3(ax, 0, frontZ)),
        { t: 'walk', to: new THREE.Vector3(ax, 0, pos.z) },
        { t: 'water', at: pos, dur: 2.6 },
        { t: 'cheer', dur: 1.3 },
        { t: 'walk', to: new THREE.Vector3(ax, 0, frontZ) },
      ],
      true
    );
    this.ev.watered(k.name);
    const other = this.kids.find((x) => x !== k)!;
    other.react('cheer');
  }

  // ---------------- Çocukların boş zaman davranışı ----------------
  private idleFor(k: Kid) {
    const rnd = Math.random;
    const front = this.fieldEndZ + 1.2;
    if (k.name === 'Elif') {
      const spot = new THREE.Vector3(SWING_TREE.x + 1.15, 0, SWING_TREE.z + 0.25);
      if (rnd() < 0.75)
        return [...this.route(k, spot), { t: 'face' as const, at: spot.clone().setZ(spot.z + 5) }, { t: 'swing' as const }];
      const p = new THREE.Vector3(-1.5 + rnd() * 2, 0, front + rnd() * 1.4);
      return [...this.route(k, p), { t: 'face' as const, at: this.camera.position }, { t: 'wave' as const, dur: 1.6 }, { t: 'idle' as const, dur: 2 }];
    }
    const r = rnd();
    if (r < 0.35) {
      const p = KITTY.clone().add(new THREE.Vector3(0.2, 0, 0.95));
      return [...this.route(k, p), { t: 'face' as const, at: KITTY }, { t: 'idle' as const, dur: 3 + rnd() * 2 }];
    }
    if (r < 0.6) {
      const p = POND.clone().add(new THREE.Vector3(-1.55, 0, 0.4));
      return [...this.route(k, p), { t: 'face' as const, at: POND }, { t: 'idle' as const, dur: 3 }];
    }
    const p = new THREE.Vector3(-1.8 + rnd() * 3.6, 0, front + rnd() * 1.5);
    return [...this.route(k, p), { t: 'face' as const, at: this.camera.position }, { t: 'idle' as const, dur: 2 + rnd() * 2 }];
  }

  // ---------------- Efektler ----------------
  private addDrop(p: THREE.Vector3) {
    const m = new THREE.Mesh(this.dropGeo, this.dropMat);
    m.position.copy(p);
    this.scene.add(m);
    this.drops.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 0.4, -0.2, (Math.random() - 0.5) * 0.4), life: 0.9 });
  }

  private screen(p: THREE.Vector3) {
    const v = p.clone().project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height };
  }
  private floatText(p: THREE.Vector3, txt: string, cls: string) {
    const { x, y } = this.screen(p);
    const e = document.createElement('span');
    e.className = `g3d-float ${cls}`;
    e.textContent = txt;
    e.style.left = `${x}px`;
    e.style.top = `${y}px`;
    this.fx.appendChild(e);
    setTimeout(() => e.remove(), 1600);
  }
  private sparkle(p: THREE.Vector3, t = '✨') {
    for (let i = 0; i < 3; i++) setTimeout(() => this.floatText(p.clone().add(new THREE.Vector3((i - 1) * 0.4, i * 0.15, 0)), t, 'sp'), i * 120);
  }
  private heart(p: THREE.Vector3, t = '💕') {
    this.floatText(p, t, 'heart');
  }

  // ---------------- Dokunma ----------------
  private onDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY, t: performance.now() };
  };
  private onUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || performance.now() - d.t > 600) return;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const hits = this.ray.intersectObjects(this.scene.children, true);
    // Kocaman sahnede küçük hedefleri kaçırmamak için önce çocuk/kedi, sonra parsel
    const tapOf = (h: THREE.Intersection) => h.object.userData.tap as { type: string; slot?: number; name?: string } | undefined;
    const first = hits.find((h) => tapOf(h));
    if (!first) return;
    const tap = tapOf(first)!;
    if (tap.type === 'kid') {
      const k = this.kids.find((x) => x.name === tap.name)!;
      k.react(Math.random() < 0.5 ? 'cheer' : 'wave');
      const p = new THREE.Vector3();
      k.group.getWorldPosition(p);
      this.heart(p.setY(p.y + 1.6), '💖');
      this.ev.kid(k.name);
    } else if (tap.type === 'cat') {
      this.catJump = this.time;
      this.heart(this.cat.group.position.clone().setY(1), '💕');
      this.ev.cat();
    } else if (tap.type === 'plot' && tap.slot !== undefined) {
      if (this.plants.has(tap.slot)) this.tapPlant(tap.slot);
      else this.ev.plot(tap.slot);
    } else if (tap.type === 'plant' && tap.slot !== undefined) {
      this.tapPlant(tap.slot);
    }
  };
  private tapPlant(slot: number) {
    const p = this.plants.get(slot);
    if (!p) return;
    p.wiggle = this.time;
    this.sparkle(this.plotPos(slot).setY(1.1), '✨');
    this.ev.plant(slot);
  }

  // ---------------- Döngü ----------------
  private onVis = () => {
    if (document.hidden) cancelAnimationFrame(this.raf);
    else {
      this.last = performance.now();
      this.loop();
    }
  };

  private resize() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Dar (dikey) ekranda biraz geri çekil ki ev ve ahır sığsın
    this.camera.fov = w / h < 0.9 ? 46 : 40;
    this.camera.updateProjectionMatrix();
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.tick(dt);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  private tick(dt: number) {
    const t = this.time;
    // Bitkiler: doğuş (zıplayarak büyüme), hafif rüzgâr, dokununca sallanma
    for (const p of this.plants.values()) {
      const age = t - p.born;
      if (age < 1) p.group.scale.setScalar(elastic(Math.max(0.001, age)));
      else if (p.group.scale.x !== 1) p.group.scale.setScalar(1);
      const w = t - p.wiggle;
      const wig = w < 1 ? Math.sin(w * 20) * 0.25 * (1 - w) : 0;
      p.group.rotation.z = Math.sin(t * 1.6 + p.group.position.x) * 0.03 + wig;
    }
    // Ekilecek yerler parlasın
    const glow = 0.35 + Math.sin(t * 4) * 0.25;
    this.plots.forEach((pl, i) => {
      const empty = !this.plants.has(i);
      const on = !!this.sel && empty;
      pl.marker.visible = on;
      if (on) {
        pl.marker.rotation.z = t * 1.5;
        pl.marker.position.y = 0.55 + Math.sin(t * 3 + i) * 0.06;
      }
      pl.soil.emissive.setHex(on ? 0xffc94d : 0x000000);
      pl.soil.emissiveIntensity = on ? glow : 0;
    });
    // Çocuklar
    for (const k of this.kids) {
      k.update(dt, t, () => this.idleFor(k) as never);
      const cur = k.current;
      if (cur === 'swing' && !k.onSwing) {
        this.swing.seat.attach(k.group);
        k.group.position.set(0, -0.3, -0.06);
        k.group.rotation.set(0, 0, 0);
        k.onSwing = true;
      } else if (k.onSwing && cur !== 'swing' && cur !== 'cheer' && cur !== 'wave') {
        this.scene.attach(k.group);
        k.group.position.set(SWING_TREE.x + 1.15, 0, SWING_TREE.z + 0.75);
        k.group.rotation.set(0, 0, 0);
        k.onSwing = false;
      }
    }
    const swinging = this.kids.some((k) => k.onSwing);
    const target = swinging ? Math.sin(t * 2.1) * 0.38 : 0;
    this.swing.pivot.rotation.x += (target - this.swing.pivot.rotation.x) * Math.min(1, dt * (swinging ? 6 : 2));
    // Su damlaları
    this.drops = this.drops.filter((d) => {
      d.life -= dt;
      d.v.y -= 9 * dt;
      d.m.position.addScaledVector(d.v, dt);
      if (d.life <= 0 || d.m.position.y < 0.2) {
        d.m.removeFromParent();
        return false;
      }
      return true;
    });
    // Kedicik
    const c = this.cat;
    c.tail.rotation.y = Math.sin(t * 3) * 0.4;
    c.head.rotation.z = Math.sin(t * 0.9) * 0.12;
    const cj = t - this.catJump;
    if (cj < 0.9) {
      c.group.position.y = Math.sin((cj / 0.9) * Math.PI) * 0.45;
      c.group.rotation.y = -0.6 + (cj / 0.9) * Math.PI * 2;
    } else {
      c.group.position.y = 0;
      c.body.scale.y = 1 + Math.sin(t * 2.5) * 0.02;
    }
    // Oyuncaklar
    for (const [k, m] of this.toys) {
      const born = m.userData.born as number | undefined;
      if (born !== undefined) {
        const a = t - born;
        m.scale.setScalar(a < 1 ? elastic(Math.max(0.001, a)) : 1);
      }
      if (k === '🦋') {
        const base = m.userData.base as THREE.Vector3;
        m.position.set(base.x + Math.sin(t * 0.9) * 0.6, 0.6 + Math.sin(t * 2.3) * 0.15, base.z + Math.cos(t * 0.9) * 0.6);
        m.rotation.y = -t * 0.9;
        const [L, R] = m.userData.wings as THREE.Group[];
        L.rotation.z = Math.sin(t * 18) * 0.7;
        R.rotation.z = -Math.sin(t * 18) * 0.7;
      } else if (k === '🧶') {
        m.rotation.x = Math.sin(t * 0.8) * 0.4;
      }
    }
    // Ördekler gölette döner
    this.ducks.forEach((dk, i) => {
      const a = t * (0.35 + i * 0.1) + i * 2.5;
      const r = 0.75 - i * 0.25;
      dk.position.set(POND.x + Math.cos(a) * r, 0.08 + Math.sin(t * 3 + i) * 0.015, POND.z + Math.sin(a) * r);
      dk.rotation.y = -a;
    });
    // Kelebekler çiçeklerin üstünde
    this.flies.forEach((f, i) => {
      const a = t * (0.4 + i * 0.13) + i * 2;
      f.group.position.set(Math.sin(a) * (1.8 + i * 0.5), 1.1 + Math.sin(t * 2 + i) * 0.3, -1.5 + Math.cos(a * 1.3) * 2);
      f.group.rotation.y = a + Math.PI / 2;
      f.L.rotation.z = Math.sin(t * 16 + i) * 0.8;
      f.R.rotation.z = -Math.sin(t * 16 + i) * 0.8;
    });
    // Bulutlar ve baca dumanı
    for (const cl of this.clouds) {
      cl.position.x += dt * 0.25;
      if (cl.position.x > 22) cl.position.x = -22;
    }
    for (const m of this.smoke) {
      const ph = ((t * 0.25 + (m.userData.phase as number)) % 1 + 1) % 1;
      m.position.set(this.chimney.x + Math.sin(ph * 5) * 0.2 + ph * 0.6, this.chimney.y + ph * 2.2, this.chimney.z);
      m.scale.setScalar(0.5 + ph * 1.4);
      (m.material as THREE.MeshStandardMaterial).opacity = 0.75 * (1 - ph);
    }
  }

  /** Bir parselin / çocuğun ekrandaki yeri (testler için). */
  screenOf(what: 'plot' | 'Elif' | 'Yusuf' | 'cat', slot = 0) {
    const p = new THREE.Vector3();
    if (what === 'plot') p.copy(this.plotPos(slot)).setY(0.2);
    else if (what === 'cat') p.copy(this.cat.group.position).setY(0.3);
    else this.kids.find((k) => k.name === what)!.group.getWorldPosition(p).setY(p.y + 0.6);
    const r = this.renderer.domElement.getBoundingClientRect();
    const v = this.screen(p);
    return { x: r.left + v.x, y: r.top + v.y };
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    document.removeEventListener('visibilitychange', this.onVis);
    this.ro.disconnect();
    this.controls.dispose();
    disposeTree(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.fx.remove();
  }
}

function disposeTree(o: THREE.Object3D) {
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
  });
}

function elastic(x: number) {
  if (x >= 1) return 1;
  return Math.pow(2, -10 * x) * Math.sin(((x * 10 - 0.75) * (2 * Math.PI)) / 3) + 1;
}

function mulberry(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
