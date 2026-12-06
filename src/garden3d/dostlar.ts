// Bahçenin yeni dostları: kaplumbağa, tavşan, tavuk ile civcivleri, kuzu.
// Her biri kodla kurulur; hareketsiz parçaları freeze ile birleşir (hayvan başına 2-3 çizim).
// Hareket: alan içinde rastgele noktalara yürür/zıplar, durur, otlar/gagalar; dokununca sevinir.
import * as THREE from 'three';
import { mat, mesh, sph, cyl, box, cone, ico, freeze } from './models';

export type Alan = { x0: number; x1: number; z0: number; z1: number };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Bir yöne yumuşakça dön. */
function don(g: THREE.Object3D, to: THREE.Vector3, dt: number, k = 6) {
  const want = Math.atan2(to.x - g.position.x, to.z - g.position.z);
  let d = want - g.rotation.y;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  g.rotation.y += d * Math.min(1, dt * k);
}
const rastgele = (a: Alan) => V(a.x0 + Math.random() * (a.x1 - a.x0), 0, a.z0 + Math.random() * (a.z1 - a.z0));

export abstract class Dost {
  group = new THREE.Group(); // dünyadaki yeri (y = 0 zemin)
  protected govde = new THREE.Group(); // zıplama/eğilme için iç grup
  protected hedef: THREE.Vector3 | null = null;
  protected bekle = 1 + Math.random() * 2;
  protected sevinc = -10; // dokunulma zamanı
  born = -10;
  constructor(public id: string) {
    this.group.add(this.govde);
  }
  /** Dokunma için bütün parçalara işaret koy (modeller kurulduktan sonra). */
  protected isaretle() {
    this.group.traverse((o) => (o.userData.tap = { type: 'dost', name: this.id }));
  }
  sev(t: number) {
    this.sevinc = t;
  }
  /** Kalp gösterilecek nokta. */
  tepe() {
    return this.group.position.clone().setY(0.9);
  }
  abstract update(dt: number, t: number): void;
  /** Doğuş: zıplayarak büyüme. */
  protected olcek(t: number) {
    const a = t - this.born;
    this.group.scale.setScalar(a < 1 ? Math.max(0.001, elastic(a)) : 1);
  }
}

function elastic(x: number) {
  if (x >= 1) return 1;
  return Math.pow(2, -10 * x) * Math.sin(((x * 10 - 0.75) * (2 * Math.PI)) / 3) + 1;
}

// ---------------- Kuzu ----------------
export class Kuzu extends Dost {
  private bas = new THREE.Group();
  private ot = 0; // otlama süresi
  constructor(private alan: Alan) {
    super('kuzu');
    const yun = mat(0xf7f3ea, { flat: true, rough: 1 });
    const koyu = mat(0x4e3d37);
    const g = this.govde;
    // yün yığını
    for (const [x, y, z, r] of [[0, 0.42, 0, 0.2], [0, 0.44, 0.15, 0.17], [0, 0.43, -0.15, 0.17], [0.11, 0.4, 0.04, 0.15], [-0.11, 0.4, 0.04, 0.15], [0.1, 0.4, -0.12, 0.14], [-0.1, 0.4, -0.12, 0.14], [0, 0.55, 0.02, 0.14]])
      g.add(mesh(ico(r, 1), yun, { x, y, z }));
    for (const [x, z] of [[-0.09, 0.14], [0.09, 0.14], [-0.09, -0.13], [0.09, -0.13]]) g.add(mesh(cyl(0.032, 0.03, 0.3, 6), koyu, { x, y: 0.15, z }));
    g.add(mesh(ico(0.06, 0), yun, { y: 0.45, z: -0.3 })); // kuyruk
    // baş (otlarken eğilir)
    const b = this.bas;
    b.position.set(0, 0.52, 0.27);
    b.add(mesh(sph(0.1, 12, 10), koyu, { y: -0.02, z: 0.06, sy: 0.9, sz: 1.35 }));
    b.add(mesh(ico(0.08, 1), yun, { y: 0.08, z: 0.02 }));
    for (const s of [-1, 1]) {
      b.add(mesh(box(0.12, 0.03, 0.06), koyu, { x: s * 0.12, y: 0.02, z: 0.0, rz: s * -0.5 }));
      b.add(mesh(sph(0.018, 6, 4), mat(0x111111, { rough: 0.3 }), { x: s * 0.055, y: 0.02, z: 0.15, shadow: false }));
      b.add(mesh(sph(0.007, 4, 3), mat(0xffffff), { x: s * 0.05, y: 0.028, z: 0.167, shadow: false }));
    }
    b.add(mesh(sph(0.02, 6, 4), mat(0xf3a6b0), { y: -0.05, z: 0.19, shadow: false }));
    g.add(b);
    freeze(b);
    freeze(g, new Set([b]));
    this.isaretle();
  }
  update(dt: number, t: number) {
    this.olcek(t);
    const p = this.group.position;
    const s = t - this.sevinc;
    let y = 0;
    let basX = 0;
    if (s < 1.6) {
      y = Math.abs(Math.sin(s * 7.5)) * 0.25; // sevinçten sıçrar
    } else if (this.hedef) {
      const d = this.hedef.clone().sub(p).setY(0);
      if (d.length() < 0.05) {
        this.hedef = null;
        this.ot = 3 + Math.random() * 4;
      } else {
        don(this.group, this.hedef, dt, 4);
        p.addScaledVector(d.normalize(), Math.min(d.length(), dt * 0.35));
        y = Math.abs(Math.sin(t * 9)) * 0.025;
      }
    } else if (this.ot > 0) {
      this.ot -= dt;
      basX = 0.75 + Math.sin(t * 6) * 0.06; // otluyor
      if (this.ot <= 0) this.bekle = 0.5 + Math.random() * 1.5;
    } else {
      this.bekle -= dt;
      if (this.bekle <= 0) {
        if (Math.random() < 0.15) this.sevinc = t; // kuzular ara sıra kendiliğinden sıçrar
        this.hedef = rastgele(this.alan);
      }
    }
    this.govde.position.y = y;
    this.bas.rotation.x += (basX - this.bas.rotation.x) * Math.min(1, dt * 5);
  }
}

// ---------------- Tavuk ve civcivler ----------------
export class Tavuk extends Dost {
  private bas = new THREE.Group();
  private civ: THREE.Group[] = [];
  private gaga = 0;
  constructor(private alan: Alan) {
    super('civciv');
    const beyaz = mat(0xfaf1e4);
    const kahve = mat(0xc77b3f);
    const kirmizi = mat(0xe53935);
    const turuncu = mat(0xffa000);
    const g = this.govde;
    g.add(mesh(sph(0.16, 14, 10), beyaz, { y: 0.27, sz: 1.25 }));
    for (const s of [-1, 1]) g.add(mesh(sph(0.1, 10, 8), kahve, { x: s * 0.13, y: 0.28, z: -0.02, sx: 0.4, sz: 1.3 })); // kanatlar
    g.add(mesh(cone(0.1, 0.2, 8), beyaz, { y: 0.38, z: -0.17, rx: -0.6 })); // kuyruk
    g.add(mesh(cone(0.06, 0.12, 6), kahve, { y: 0.44, z: -0.21, rx: -0.5 }));
    for (const s of [-1, 1]) g.add(mesh(cyl(0.012, 0.012, 0.14, 5), turuncu, { x: s * 0.05, y: 0.07, z: 0.01 }));
    const b = this.bas;
    b.position.set(0, 0.4, 0.15);
    b.add(mesh(sph(0.085, 12, 10), beyaz));
    b.add(mesh(cone(0.025, 0.06, 6), turuncu, { z: 0.095, rx: Math.PI / 2 }));
    for (let i = 0; i < 3; i++) b.add(mesh(sph(0.025, 6, 4), kirmizi, { y: 0.08, z: 0.02 - i * 0.03 + 0.02 }));
    b.add(mesh(sph(0.02, 6, 4), kirmizi, { y: -0.05, z: 0.07, sy: 1.4 }));
    for (const s of [-1, 1]) b.add(mesh(sph(0.014, 6, 4), mat(0x111111, { rough: 0.3 }), { x: s * 0.055, y: 0.02, z: 0.06, shadow: false }));
    g.add(b);
    freeze(b);
    freeze(g, new Set([b]));
    // civcivler (tavuğun peşinden gider; dünyaya ayrı eklenir)
    const sari = mat(0xffe14d, { rough: 1 });
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Group();
      c.add(mesh(sph(0.065, 10, 8), sari, { y: 0.07, sz: 1.15 }));
      c.add(mesh(sph(0.045, 10, 8), sari, { y: 0.14, z: 0.04 }));
      c.add(mesh(cone(0.014, 0.03, 5), turuncu, { y: 0.135, z: 0.09, rx: Math.PI / 2 }));
      for (const s of [-1, 1]) c.add(mesh(sph(0.008, 4, 3), mat(0x111111), { x: s * 0.025, y: 0.15, z: 0.075, shadow: false }));
      freeze(c);
      c.userData.faz = i * 2.1;
      this.civ.push(c);
    }
    this.isaretle();
    for (const c of this.civ) c.traverse((o) => (o.userData.tap = { type: 'dost', name: this.id }));
  }
  /** Civcivler sahneye ayrıca eklenir (tavuğun grubuna değil: kendi başlarına koşuştururlar). */
  get civcivler() {
    return this.civ;
  }
  update(dt: number, t: number) {
    this.olcek(t);
    for (const c of this.civ) c.scale.copy(this.group.scale);
    const p = this.group.position;
    const s = t - this.sevinc;
    let y = 0;
    let egil = 0;
    if (s < 1.4) {
      y = Math.abs(Math.sin(s * 9)) * 0.18;
      this.govde.rotation.y = Math.sin(s * 14) * 0.25;
    } else {
      this.govde.rotation.y = 0;
      if (this.hedef) {
        const d = this.hedef.clone().sub(p).setY(0);
        if (d.length() < 0.05) {
          this.hedef = null;
          this.gaga = 2 + Math.random() * 3;
        } else {
          don(this.group, this.hedef, dt, 7);
          p.addScaledVector(d.normalize(), Math.min(d.length(), dt * 0.45));
          y = Math.abs(Math.sin(t * 12)) * 0.02;
          this.bas.position.z = 0.15 + Math.sin(t * 12) * 0.03; // yürürken baş ileri geri
        }
      } else if (this.gaga > 0) {
        this.gaga -= dt;
        egil = Math.max(0, Math.sin(t * 9)) > 0.6 ? 0.55 : 0.1; // yemi gagalar
        if (this.gaga <= 0) this.bekle = 0.5 + Math.random();
      } else {
        this.bekle -= dt;
        if (this.bekle <= 0) this.hedef = rastgele(this.alan);
      }
    }
    this.govde.position.y = y;
    this.govde.rotation.x += (egil - this.govde.rotation.x) * Math.min(1, dt * 14);
    // civcivler: tavuğun arkasında, biraz dağınık
    const geri = V(-Math.sin(this.group.rotation.y), 0, -Math.cos(this.group.rotation.y));
    const yan = V(geri.z, 0, -geri.x);
    this.civ.forEach((c, i) => {
      const f = c.userData.faz as number;
      const to = p.clone().addScaledVector(geri, 0.35 + i * 0.18).addScaledVector(yan, (i - 1) * 0.22 + Math.sin(t * 0.7 + f) * 0.12);
      const d = to.clone().sub(c.position).setY(0);
      const l = d.length();
      if (l > 0.04) {
        don(c, to, dt, 8);
        c.position.addScaledVector(d.normalize(), Math.min(l, dt * (l > 0.5 ? 0.9 : 0.45)));
        c.position.y = Math.abs(Math.sin(t * 16 + f)) * 0.03;
      } else c.position.y = s < 1.4 ? Math.abs(Math.sin(s * 10 + f)) * 0.12 : 0;
    });
  }
  tepe() {
    return this.group.position.clone().setY(0.75);
  }
}

// ---------------- Tavşan ----------------
export class Tavsan extends Dost {
  private bas = new THREE.Group();
  private zip = { from: new THREE.Vector3(), to: new THREE.Vector3(), t0: -10, bitti: true };
  private kalk = 0; // arka ayakları üstünde doğrulup etrafa bakma
  kulube = new THREE.Group();
  constructor(private alan: Alan, kulubeYeri: THREE.Vector3) {
    super('tavsan');
    const kurk = mat(0xf2efe9);
    const gri = mat(0xcfc8c0);
    const pembe = mat(0xf8a5b8);
    const g = this.govde;
    g.add(mesh(sph(0.14, 14, 10), kurk, { y: 0.15, sz: 1.3, sy: 0.95 }));
    g.add(mesh(sph(0.09, 10, 8), kurk, { y: 0.1, z: -0.1, sx: 1.3 })); // arka kalça
    g.add(mesh(sph(0.055, 8, 6), mat(0xffffff, { rough: 1 }), { y: 0.17, z: -0.2 })); // ponpon kuyruk
    for (const s of [-1, 1]) {
      g.add(mesh(sph(0.04, 8, 6), gri, { x: s * 0.07, y: 0.03, z: 0.11, sz: 1.4 }));
      g.add(mesh(sph(0.05, 8, 6), gri, { x: s * 0.09, y: 0.04, z: -0.12, sz: 2 }));
    }
    const b = this.bas;
    b.position.set(0, 0.27, 0.15);
    b.add(mesh(sph(0.095, 12, 10), kurk, { sz: 1.1 }));
    for (const s of [-1, 1]) {
      b.add(mesh(new THREE.CapsuleGeometry(0.032, 0.17, 4, 8), kurk, { x: s * 0.045, y: 0.16, z: -0.02, rz: s * -0.18, rx: -0.15 }));
      b.add(mesh(new THREE.CapsuleGeometry(0.016, 0.13, 3, 6), pembe, { x: s * 0.047, y: 0.16, z: 0.004, rz: s * -0.18, rx: -0.15, shadow: false }));
      b.add(mesh(sph(0.02, 6, 4), mat(0x2b1d1a, { rough: 0.3 }), { x: s * 0.055, y: 0.02, z: 0.08, shadow: false }));
      b.add(mesh(sph(0.007, 4, 3), mat(0xffffff), { x: s * 0.05, y: 0.03, z: 0.098, shadow: false }));
    }
    b.add(mesh(sph(0.016, 6, 4), pembe, { y: -0.015, z: 0.105, shadow: false }));
    g.add(b);
    freeze(b);
    freeze(g, new Set([b]));
    // kulübe: küçük ahşap ev, önünde havuç
    const k = this.kulube;
    k.position.copy(kulubeYeri);
    k.add(mesh(box(0.7, 0.42, 0.5), mat(0xd7a86e), { y: 0.25 }));
    k.add(mesh(box(0.8, 0.05, 0.62), mat(0x8d6e63), { y: 0.03 }));
    for (const s of [-1, 1]) k.add(mesh(box(0.46, 0.05, 0.6), mat(0x7cb342), { x: s * 0.19, y: 0.55, rz: -s * 0.55 }));
    k.add(mesh(cyl(0.12, 0.12, 0.02, 14), mat(0x4e342e), { y: 0.2, z: 0.255, rx: Math.PI / 2, sy: 1, shadow: false }));
    for (let i = 0; i < 3; i++) {
      k.add(mesh(cone(0.022, 0.13, 6), mat(0xff7043), { x: 0.35 + i * 0.07, y: 0.025, z: 0.42 - i * 0.05, rz: Math.PI / 2, ry: i }));
      k.add(mesh(cone(0.02, 0.05, 4), mat(0x66bb6a), { x: 0.27 + i * 0.07, y: 0.03, z: 0.42 - i * 0.05, rz: -Math.PI / 2, ry: i, shadow: false }));
    }
    freeze(k);
    this.isaretle();
    k.traverse((o) => (o.userData.tap = { type: 'dost', name: this.id }));
  }
  update(dt: number, t: number) {
    this.olcek(t);
    const p = this.group.position;
    const s = t - this.sevinc;
    const z = this.zip;
    const a = (t - z.t0) / 0.42; // bir zıplama 0.42 sn
    let y = 0;
    let dik = 0;
    if (a < 1) {
      p.lerpVectors(z.from, z.to, a);
      y = Math.sin(a * Math.PI) * (s < 2 ? 0.35 : 0.16);
      dik = -0.25 + a * 0.5;
    } else if (!z.bitti) {
      p.copy(z.to); // zıplama tam hedefte bitsin
      z.bitti = true;
    } else if (s < 2) {
      // sevinçle yerinde birkaç kez zıplar
      z.from.copy(p);
      z.to.copy(p);
      z.t0 = t;
      z.bitti = false;
    } else if (this.kalk > 0) {
      this.kalk -= dt;
      dik = -0.55;
      this.bas.rotation.y = Math.sin(t * 2) * 0.5;
      this.bas.rotation.x = Math.sin(t * 25) * 0.03; // burnunu oynatır
      if (this.kalk <= 0) this.bekle = 0.6 + Math.random() * 2;
    } else if (this.hedef) {
      const d = this.hedef.clone().sub(p).setY(0);
      if (d.length() < 0.08) {
        this.hedef = null;
        if (Math.random() < 0.5) this.kalk = 1.5 + Math.random() * 2;
        else this.bekle = 0.6 + Math.random() * 2;
      } else {
        don(this.group, this.hedef, 1, 1);
        z.from.copy(p);
        z.to.copy(p).addScaledVector(d.clone().normalize(), Math.min(d.length(), 0.32));
        z.t0 = t;
        z.bitti = false;
      }
    } else {
      this.bas.rotation.y *= 0.9;
      this.bekle -= dt;
      if (this.bekle <= 0) this.hedef = rastgele(this.alan);
    }
    this.govde.position.y = y;
    this.govde.rotation.x += (dik - this.govde.rotation.x) * Math.min(1, dt * 10);
  }
  tepe() {
    return this.group.position.clone().setY(0.7);
  }
}

// ---------------- Kaplumbağa ----------------
/** Göletin çevresinde yavaş yavaş dolaşır; dokununca başını kabuğuna çeker, sonra çıkarıp sevinir. */
export class Kaplumbaga extends Dost {
  private bas = new THREE.Group();
  private aci: number;
  private yuru = 0;
  constructor(private merkez: THREE.Vector3, private r: number, aci0: number) {
    super('kaplumbaga');
    this.aci = aci0;
    const kabuk = mat(0x5f8f3a, { flat: true });
    const koyu = mat(0x3f6b2a, { flat: true });
    const deri = mat(0xa5c86a);
    const g = this.govde;
    g.add(mesh(new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), kabuk, { y: 0.06, sy: 0.75, sz: 1.15 }));
    g.add(mesh(cyl(0.205, 0.2, 0.05, 16), mat(0xc9b26b), { y: 0.06, sz: 1.15 })); // kabuk kenarı
    for (const [x, z] of [[0, 0], [0.09, 0.1], [-0.09, 0.1], [0.09, -0.1], [-0.09, -0.1], [0, 0.16], [0, -0.16]])
      g.add(mesh(cyl(0.055, 0.06, 0.02, 6), koyu, { x, y: 0.06 + 0.15 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 0.05)) * 0.95, z, rx: -z * 1.6, rz: x * 1.6, shadow: false }));
    for (const [x, z] of [[-0.15, 0.13], [0.15, 0.13], [-0.15, -0.13], [0.15, -0.13]]) g.add(mesh(sph(0.045, 8, 6), deri, { x, y: 0.03, z, sx: 1.3 }));
    g.add(mesh(cone(0.03, 0.08, 5), deri, { y: 0.05, z: -0.24, rx: -Math.PI / 2 }));
    const b = this.bas;
    b.position.set(0, 0.08, 0.22);
    b.add(mesh(sph(0.065, 10, 8), deri, { z: 0.04, sz: 1.2 }));
    for (const s of [-1, 1]) b.add(mesh(sph(0.012, 5, 4), mat(0x111111), { x: s * 0.035, y: 0.025, z: 0.08, shadow: false }));
    g.add(b);
    freeze(b);
    freeze(g, new Set([b]));
    this.isaretle();
    this.yerlestir(0);
  }
  private yerlestir(dt: number) {
    const x = this.merkez.x + Math.cos(this.aci) * this.r;
    const z = this.merkez.z + Math.sin(this.aci) * this.r;
    this.group.position.set(x, 0, z);
    // gidiş yönüne bak (açı artarken teğet yön)
    const want = Math.atan2(-Math.sin(this.aci), Math.cos(this.aci));
    if (!dt) this.group.rotation.y = want;
    else {
      let d = want - this.group.rotation.y;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.group.rotation.y += d * Math.min(1, dt * 3);
    }
  }
  update(dt: number, t: number) {
    this.olcek(t);
    const s = t - this.sevinc;
    let icerde = 0; // başın kabuğa girme oranı
    if (s < 3) {
      icerde = s < 0.25 ? s / 0.25 : s < 1.8 ? 1 : Math.max(0, 1 - (s - 1.8) / 0.4);
      this.govde.position.y = s > 2.2 ? Math.abs(Math.sin((s - 2.2) * 8)) * 0.05 : 0;
    } else if (this.yuru > 0) {
      this.yuru -= dt;
      this.aci += (dt * 0.13) / this.r;
      this.yerlestir(dt);
      this.govde.rotation.z = Math.sin(t * 5) * 0.04;
      if (this.yuru <= 0) this.bekle = 2 + Math.random() * 4;
    } else {
      this.govde.rotation.z = 0;
      this.bekle -= dt;
      this.bas.rotation.x = Math.sin(t * 1.2) * 0.15;
      if (this.bekle <= 0) this.yuru = 4 + Math.random() * 6;
    }
    this.bas.position.z = 0.22 - icerde * 0.13;
    this.bas.scale.setScalar(1 - icerde * 0.35);
  }
  tepe() {
    return this.group.position.clone().setY(0.5);
  }
}
