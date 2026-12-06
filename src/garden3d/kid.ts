// Bahçedeki çocuklar: Elif ve Yusuf. Basit "görev sırası" ile hareket ederler:
// yürü, sula, sevin, el salla, salıncakta sallan, bekle.
import * as THREE from 'three';
import { mat, mesh, sph, cyl, box, C, wateringCan, freeze } from './models';

export type KidLook = { girl: boolean; shirt: number; pants: number; hair: number; accent: number };

type Task =
  | { t: 'walk'; to: THREE.Vector3 }
  | { t: 'water'; at: THREE.Vector3; dur: number }
  | { t: 'cheer'; dur: number }
  | { t: 'wave'; dur: number }
  | { t: 'idle'; dur: number }
  | { t: 'face'; at: THREE.Vector3 }
  | { t: 'swing' }
  | { t: 'sit'; at: THREE.Vector3; look: THREE.Vector3; dur: number };

export class Kid {
  group = new THREE.Group();
  private root = new THREE.Group(); // zıplama için iç grup
  private legL: THREE.Group;
  private legR: THREE.Group;
  private armL: THREE.Group;
  private armR: THREE.Group;
  private head: THREE.Group;
  private can: THREE.Group;
  private tasks: Task[] = [];
  private tt = 0; // görevdeki süre
  private walkPhase = 0;
  private cur: Task | undefined; // şu anki görev (yeni göreve geçişi anlamak için)
  onSwing = false;
  /** Sulamaya başlayınca (su sesi için). */
  onSula?: () => void;
  /** Sulama sırasında damla üretmek için (sahne bağlar). */
  drip?: (from: THREE.Vector3) => void;

  constructor(public name: string, look: KidLook) {
    const r = this.root;
    this.group.add(r);
    const skin = mat(C.skin);
    // bacaklar
    const leg = (x: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0.36, 0);
      g.add(mesh(cyl(0.065, 0.06, 0.3, 8), look.girl ? skin : mat(look.pants), { y: -0.16 }));
      g.add(mesh(box(0.12, 0.08, 0.18), mat(look.girl ? 0xe84a7f : 0x5d4037), { y: -0.31, z: 0.03 }));
      r.add(g);
      return g;
    };
    this.legL = leg(-0.08);
    this.legR = leg(0.08);
    // gövde
    if (look.girl) {
      r.add(mesh(cyl(0.12, 0.27, 0.44, 16), mat(look.shirt), { y: 0.55 }));
      r.add(mesh(cyl(0.272, 0.272, 0.05, 16), mat(C.white), { y: 0.35 }));
    } else {
      r.add(mesh(cyl(0.17, 0.19, 0.34, 14), mat(look.shirt), { y: 0.6 }));
      r.add(mesh(cyl(0.19, 0.19, 0.12, 14), mat(look.pants), { y: 0.4 }));
      r.add(mesh(box(0.06, 0.12, 0.02), mat(C.white), { y: 0.65, z: 0.18 })); // cep/yaka
    }
    // kollar (omuzdan döner)
    const arm = (x: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0.74, 0);
      g.add(mesh(new THREE.CapsuleGeometry(0.05, 0.2, 4, 8), mat(look.shirt), { y: -0.14 }));
      g.add(mesh(sph(0.055, 10, 8), skin, { y: -0.3 }));
      r.add(g);
      return g;
    };
    this.armL = arm(-0.21);
    this.armR = arm(0.21);
    // baş
    const h = new THREE.Group();
    h.position.y = 1.02;
    h.add(mesh(sph(0.27, 20, 16), skin));
    for (const s of [-1, 1]) {
      h.add(mesh(sph(0.036, 10, 8), mat(0x2b2118, { rough: 0.3 }), { x: s * 0.09, y: 0.01, z: 0.245, sy: 1.25, shadow: false }));
      h.add(mesh(sph(0.012, 6, 4), mat(C.white), { x: s * 0.08, y: 0.03, z: 0.276, shadow: false }));
      h.add(mesh(sph(0.045, 10, 8), mat(0xff9aa2), { x: s * 0.16, y: -0.07, z: 0.2, sz: 0.4, shadow: false }));
      h.add(mesh(sph(0.05, 8, 6), skin, { x: s * 0.265, y: 0 })); // kulak
    }
    h.add(mesh(new THREE.TorusGeometry(0.06, 0.013, 6, 12, Math.PI), mat(0xc0392b), { y: -0.08, z: 0.245, rz: Math.PI, shadow: false }));
    const hair = mat(look.hair);
    if (look.girl) {
      h.add(mesh(new THREE.SphereGeometry(0.29, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, { y: 0.02, rx: -0.3 }));
      h.add(mesh(sph(0.27, 16, 12), hair, { y: -0.02, z: -0.06, sz: 0.9 }));
      for (const s of [-1, 1]) {
        // örgüler
        for (let i = 0; i < 3; i++) h.add(mesh(sph(0.07 - i * 0.012, 10, 8), hair, { x: s * 0.27, y: -0.14 - i * 0.1, z: -0.06 }));
        h.add(mesh(sph(0.05, 8, 6), mat(look.accent), { x: s * 0.26, y: -0.1, z: -0.02 }));
      }
    } else {
      h.add(mesh(new THREE.SphereGeometry(0.285, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, { y: 0.02, rx: -0.15 }));
      // şapka
      h.add(mesh(new THREE.SphereGeometry(0.3, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), mat(look.accent), { y: 0.06, rx: -0.12 }));
      h.add(mesh(cyl(0.2, 0.2, 0.025, 16), mat(look.accent), { y: 0.13, z: 0.2, rx: 0.15, sz: 0.8 }));
    }
    this.head = h;
    r.add(h);
    // sulama kabı (sağ elde, gerektiğinde görünür)
    this.can = wateringCan();
    this.can.position.set(0.05, -0.32, 0.06);
    this.can.visible = false;
    this.armR.add(this.can);
    // hareketsiz alt parçaları birleştir (daha az çizim)
    freeze(h);
    freeze(this.legL);
    freeze(this.legR);
    freeze(this.armL);
    freeze(this.armR, new Set([this.can]));
    freeze(this.can);
    freeze(r, new Set([this.legL, this.legR, this.armL, this.armR, h]));
    this.group.traverse((o) => (o.userData.tap = { type: 'kid', name }));
  }

  get busy() {
    return this.tasks.length > 0;
  }

  /** Yapılacakları sıraya ekle (clear: önce mevcutları sil). */
  plan(tasks: Task[], clear = false) {
    if (clear) {
      this.tasks = [];
      this.tt = 0;
    }
    this.tasks.push(...tasks);
  }

  /** Mevcut işini bırakıp hemen sevinsin. */
  react(kind: 'cheer' | 'wave') {
    const cur = this.tasks[0];
    const front: Task = kind === 'cheer' ? { t: 'cheer', dur: 1.6 } : { t: 'wave', dur: 1.8 };
    if (cur && cur.t === 'swing') {
      // salıncaktayken sadece el sallar/sevinir, inmez
      this.tasks.unshift(front);
    } else {
      this.tasks.unshift(front);
    }
    this.tt = 0;
  }

  private faceTo(target: THREE.Vector3, dt: number) {
    const p = new THREE.Vector3();
    this.group.getWorldPosition(p);
    const want = Math.atan2(target.x - p.x, target.z - p.z);
    let d = want - this.group.rotation.y;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.group.rotation.y += d * Math.min(1, dt * 8);
    return Math.abs(d);
  }

  private pose(o: { lL?: number; lR?: number; aL?: number; aR?: number; aLz?: number; aRz?: number; y?: number; head?: number }, dt: number) {
    const k = Math.min(1, dt * 12);
    const lerp = (a: number, b: number) => a + (b - a) * k;
    this.legL.rotation.x = lerp(this.legL.rotation.x, o.lL ?? 0);
    this.legR.rotation.x = lerp(this.legR.rotation.x, o.lR ?? 0);
    this.armL.rotation.x = lerp(this.armL.rotation.x, o.aL ?? 0);
    this.armR.rotation.x = lerp(this.armR.rotation.x, o.aR ?? 0);
    this.armL.rotation.z = lerp(this.armL.rotation.z, o.aLz ?? 0.08);
    this.armR.rotation.z = lerp(this.armR.rotation.z, o.aRz ?? -0.08);
    this.root.position.y = o.y ?? lerp(this.root.position.y, 0);
    this.head.rotation.z = lerp(this.head.rotation.z, o.head ?? 0);
  }

  update(dt: number, time: number, idle: () => Task[]) {
    if (!this.tasks.length) this.plan(idle());
    const task = this.tasks[0];
    this.tt += dt;
    const done = () => {
      this.tasks.shift();
      this.tt = 0;
    };
    this.can.visible = task?.t === 'water';
    if (task !== this.cur) {
      this.cur = task;
      if (task?.t === 'water') this.onSula?.();
    }
    switch (task?.t) {
      case 'walk': {
        const pos = this.group.position;
        const to = task.to;
        const dx = to.x - pos.x;
        const dz = to.z - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.06) {
          done();
          break;
        }
        this.faceTo(to, dt);
        const step = Math.min(dist, dt * 1.5);
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
        this.walkPhase += dt * 11;
        const s = Math.sin(this.walkPhase);
        this.pose({ lL: s * 0.7, lR: -s * 0.7, aL: -s * 0.6, aR: s * 0.6, y: Math.abs(Math.cos(this.walkPhase)) * 0.04 }, dt);
        break;
      }
      case 'water': {
        this.faceTo(task.at, dt);
        const wob = Math.sin(time * 6) * 0.08;
        this.pose({ aR: -1.25 + wob, aRz: -0.15, aL: -0.2, head: 0.1 }, dt);
        this.can.rotation.z = -0.6 + wob;
        if (this.drip && Math.random() < dt * 22) {
          const p = new THREE.Vector3(0.16, 0.06, 0);
          this.can.localToWorld(p);
          this.drip(p);
        }
        if (this.tt > task.dur) done();
        break;
      }
      case 'cheer': {
        const j = Math.abs(Math.sin(this.tt * 7.5));
        this.pose({ aL: 0, aR: 0, aLz: 2.6 + Math.sin(this.tt * 15) * 0.2, aRz: -2.6 - Math.sin(this.tt * 15) * 0.2, y: this.onSwing ? 0 : j * 0.28, lL: -j * 0.3, lR: -j * 0.3 }, dt);
        if (this.tt > task.dur) done();
        break;
      }
      case 'wave': {
        this.pose({ aRz: -2.7 + Math.sin(this.tt * 12) * 0.35, aL: 0, head: Math.sin(this.tt * 3) * 0.12, lL: this.onSwing ? -1.4 : 0, lR: this.onSwing ? -1.4 : 0 }, dt);
        if (this.tt > task.dur) done();
        break;
      }
      case 'face': {
        if (this.faceTo(task.at, dt) < 0.05 || this.tt > 1) done();
        this.pose({}, dt);
        break;
      }
      case 'idle': {
        this.pose({ head: Math.sin(time * 1.3 + this.name.length) * 0.08, aL: Math.sin(time * 2) * 0.05, aR: -Math.sin(time * 2) * 0.05 }, dt);
        if (this.tt > task.dur) done();
        break;
      }
      case 'sit': {
        // bankta otur: önce oturma yerine kay, sonra bacaklar önde dinlen
        const pos = this.group.position;
        pos.x += (task.at.x - pos.x) * Math.min(1, dt * 6);
        pos.z += (task.at.z - pos.z) * Math.min(1, dt * 6);
        this.faceTo(task.look, dt);
        this.pose({ lL: -1.45, lR: -1.45, aL: -0.35, aR: -0.35, y: 0.1, head: Math.sin(time * 1.1) * 0.08 }, dt);
        if (this.tt > task.dur) done();
        break;
      }
      case 'swing': {
        // oturma pozu, iplere tutunur; salıncak sahne tarafından sallanır
        this.pose({ lL: -1.45, lR: -1.45, aL: -2.6, aR: -2.6, aLz: 0.25, aRz: -0.25, head: Math.sin(time * 1.6) * 0.05 }, dt);
        if (this.tt > 14) done();
        break;
      }
    }
  }

  get current() {
    return this.tasks[0]?.t;
  }
}
