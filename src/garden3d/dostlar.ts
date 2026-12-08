// Bahçenin dostları: kaplumbağa, tavşan, tavuk ile civcivleri, kuzu; 8 Aralık 2026: japon balıkları, kirpi, sincap, keçi yavrusu.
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
  /** Dokunulacak nokta (testler): gövdenin üstü. */
  dokun() {
    return this.group.position.clone().setY(0.2);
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

// ---------------- Japon balıkları ----------------
/** Göletin yüzeyine yakın yüzen beş balık (tek InstancedMesh, tek çizim). Ara sıra biri sudan sıçrar;
 * dokununca hepsi sırayla sıçrar. */
export class JaponBaligi extends Dost {
  private balik: THREE.InstancedMesh;
  private iz: { a: number; r: number; hiz: number; faz: number; zip: number }[] = [];
  private d = new THREE.Object3D();
  private sonraki = 4;
  constructor(merkez: THREE.Vector3, r: number) {
    super('japon');
    this.group.position.copy(merkez);
    // gövde + kuyruk + iki yüzgeç tek geometri
    const parcalar = [
      new THREE.SphereGeometry(0.075, 8, 6).scale(0.55, 0.42, 1.3),
      new THREE.ConeGeometry(0.05, 0.08, 4).rotateX(-Math.PI / 2).scale(1, 0.25, 1).translate(0, 0, -0.13),
      new THREE.ConeGeometry(0.03, 0.05, 3).rotateZ(Math.PI / 2).scale(1, 0.2, 1).translate(0.045, 0, 0.02),
      new THREE.ConeGeometry(0.03, 0.05, 3).rotateZ(-Math.PI / 2).scale(1, 0.2, 1).translate(-0.045, 0, 0.02),
    ].map((g) => g.toNonIndexed());
    const geo = new THREE.BufferGeometry();
    const pos: number[] = [];
    for (const p of parcalar) pos.push(...(p.attributes.position.array as Float32Array));
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    this.balik = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }), 5);
    const renk = [0xff7a1a, 0xfff3e0, 0xffc107, 0xff5a36, 0xffab40];
    for (let i = 0; i < 5; i++) {
      this.balik.setColorAt(i, new THREE.Color(renk[i]));
      this.iz.push({ a: i * 1.3, r: 0.35 + ((i * 0.37) % 1) * Math.min(0.75, r * 0.55), hiz: (0.35 + i * 0.07) * (i % 2 ? 1 : -1), faz: i * 1.9, zip: -10 });
    }
    this.balik.castShadow = false;
    this.balik.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0), 1.6); // dokunma için (balıklar yer değiştirir)
    this.balik.frustumCulled = false;
    this.govde.add(this.balik);
    this.isaretle();
  }
  sev(t: number) {
    super.sev(t);
    this.iz.forEach((b, i) => (b.zip = t + i * 0.18));
  }
  update(dt: number, t: number) {
    this.olcek(t);
    this.sonraki -= dt;
    if (this.sonraki <= 0) {
      this.sonraki = 5 + Math.random() * 7;
      this.iz[Math.floor(Math.random() * 5)].zip = t;
    }
    const d = this.d;
    this.iz.forEach((b, i) => {
      b.a += dt * b.hiz * (0.8 + Math.sin(t * 0.5 + b.faz) * 0.3);
      const r = b.r + Math.sin(t * 0.3 + b.faz) * 0.15;
      const x = Math.cos(b.a) * r;
      const z = Math.sin(b.a) * r;
      const yon = Math.atan2(-Math.sin(b.a) * Math.sign(b.hiz), Math.cos(b.a) * Math.sign(b.hiz)); // gidiş yönü
      const s = (t - b.zip) / 0.75; // sıçrama
      const y = s >= 0 && s < 1 ? Math.sin(s * Math.PI) * 0.42 : 0;
      d.position.set(x, 0.105 + y, z);
      d.rotation.set(s >= 0 && s < 1 ? (s - 0.5) * 2.2 : 0, yon, Math.sin(t * 9 + b.faz) * 0.08, 'YXZ');
      d.scale.setScalar(1 + (i % 3) * 0.12);
      d.updateMatrix();
      this.balik.setMatrixAt(i, d.matrix);
    });
    this.balik.instanceMatrix.needsUpdate = true;
  }
  tepe() {
    return this.group.position.clone().setY(0.6);
  }
}

// ---------------- Kirpi ----------------
/** Kuyunun yanında çimenlerde tıpış tıpış dolaşır, durup koklar; dokununca top olur, sonra açılıp sevinir. */
export class Kirpi extends Dost {
  private bas = new THREE.Group();
  private kokla = 0;
  constructor(private alan: Alan) {
    super('kirpi');
    const diken = mat(0x5d4037, { flat: true });
    const dikenA = mat(0x8d6e63, { flat: true });
    const ten = mat(0xe8c9a0);
    const g = this.govde;
    g.add(mesh(ico(0.15, 1), diken, { y: 0.13, sx: 1, sy: 0.72, sz: 1.22 }));
    g.add(mesh(sph(0.11, 8, 6), ten, { y: 0.08, z: 0.02, sx: 1.1, sy: 0.6, sz: 1.3 })); // karın
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 * 2.6;
      const yuk = 0.25 + ((i * 0.61) % 1) * 0.65; // 0: yanda, 1: tepede
      const yan = Math.cos(a) * Math.sqrt(1 - yuk * yuk);
      const z = -0.04 - ((i * 0.37) % 1) * 0.12 + Math.sin(a) * 0.04;
      const x = yan * 0.14;
      const y = 0.13 + yuk * 0.105;
      g.add(mesh(cone(0.028, 0.12, 4), i % 3 ? diken : dikenA, { x, y, z, rx: -1.2 + yuk * 0.4, rz: -yan * 1.1, shadow: false }));
    }
    for (const [x, z] of [[-0.07, 0.09], [0.07, 0.09], [-0.07, -0.1], [0.07, -0.1]]) g.add(mesh(sph(0.03, 6, 4), ten, { x, y: 0.025, z }));
    const b = this.bas;
    b.position.set(0, 0.11, 0.15);
    b.add(mesh(sph(0.07, 10, 8), ten, { z: 0.02, sz: 1.15 }));
    b.add(mesh(cone(0.04, 0.1, 6), ten, { z: 0.1, y: -0.01, rx: Math.PI / 2 }));
    b.add(mesh(sph(0.018, 6, 4), mat(0x2b1d1a, { rough: 0.3 }), { z: 0.15, y: -0.01, shadow: false }));
    for (const s of [-1, 1]) {
      b.add(mesh(sph(0.013, 6, 4), mat(0x111111, { rough: 0.3 }), { x: s * 0.035, y: 0.025, z: 0.065, shadow: false }));
      b.add(mesh(sph(0.022, 6, 4), mat(0xd7b58a), { x: s * 0.05, y: 0.055, z: 0.0, shadow: false }));
    }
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
    let top = 0; // top olma oranı
    if (s < 3) {
      top = s < 0.25 ? s / 0.25 : s < 1.8 ? 1 : Math.max(0, 1 - (s - 1.8) / 0.4);
      y = s > 2.2 ? Math.abs(Math.sin((s - 2.2) * 9)) * 0.08 : 0;
    } else if (this.hedef) {
      const d = this.hedef.clone().sub(p).setY(0);
      if (d.length() < 0.05) {
        this.hedef = null;
        this.kokla = 1.5 + Math.random() * 2.5;
      } else {
        don(this.group, this.hedef, dt, 8);
        p.addScaledVector(d.normalize(), Math.min(d.length(), dt * 0.32));
        y = Math.abs(Math.sin(t * 22)) * 0.015; // tıpış tıpış
      }
    } else if (this.kokla > 0) {
      this.kokla -= dt;
      this.bas.rotation.x = 0.25 + Math.sin(t * 14) * 0.08;
      this.bas.rotation.y = Math.sin(t * 2.2) * 0.4;
      if (this.kokla <= 0) this.bekle = 0.4 + Math.random() * 1.5;
    } else {
      this.bas.rotation.x *= 0.9;
      this.bas.rotation.y *= 0.9;
      this.bekle -= dt;
      if (this.bekle <= 0) this.hedef = rastgele(this.alan);
    }
    this.govde.position.y = y;
    this.govde.scale.set(1.25 * (1 + top * 0.08), 1.25 * (1 - top * 0.18), 1.25 * (1 - top * 0.22)); // gerçeğinden biraz büyük
    this.bas.position.z = 0.15 - top * 0.12;
    this.bas.scale.setScalar(1 - top * 0.6);
  }
  tepe() {
    return this.group.position.clone().setY(0.5);
  }
}

// ---------------- Sincap ----------------
/** Salıncaklı ağacın dibinde hoplar, oturup fındık kemirir, gövdeye tırmanıp yukarıdan bakar, iner.
 * Dokununca: yerdeyse hızla tırmanır, yukarıdaysa iner ve sevinir. Ağacın önünde (salıncağın öbür yanı). */
export class Sincap extends Dost {
  private egim = new THREE.Group(); // tırmanırken dikleşir
  private kuyruk = new THREE.Group();
  private hal: 'yer' | 'otur' | 'cik' | 'tepe' | 'in' = 'yer';
  private sure = 2;
  private h = 0; // gövdedeki yükseklik
  private zip = { from: new THREE.Vector3(), to: new THREE.Vector3(), t0: -10 };
  private hiz = 1;
  private static readonly ACI = 1.85; // ağacın hangi yanında tırmanır (radyan; z+ kameraya bakar)
  constructor(private agac: THREE.Vector3) {
    super('sincap');
    const kurk = mat(0xc8651b);
    const acik = mat(0xf3d9b1);
    const g = this.govde;
    g.add(mesh(sph(0.075, 10, 8), kurk, { y: 0.09, sz: 1.35 }));
    g.add(mesh(sph(0.05, 8, 6), acik, { y: 0.075, z: 0.04, sx: 1.1, sz: 1.3 }));
    for (const s of [-1, 1]) {
      g.add(mesh(sph(0.035, 6, 4), kurk, { x: s * 0.05, y: 0.05, z: -0.06, sz: 1.5 })); // arka bacak
      g.add(mesh(sph(0.018, 5, 4), kurk, { x: s * 0.035, y: 0.03, z: 0.08 })); // ön pati
    }
    // baş
    g.add(mesh(sph(0.055, 10, 8), kurk, { y: 0.15, z: 0.1 }));
    g.add(mesh(sph(0.03, 6, 5), acik, { y: 0.135, z: 0.145 }));
    g.add(mesh(sph(0.012, 5, 4), mat(0x3e2723), { y: 0.14, z: 0.175, shadow: false }));
    for (const s of [-1, 1]) {
      g.add(mesh(cone(0.02, 0.05, 4), kurk, { x: s * 0.03, y: 0.205, z: 0.085, rz: -s * 0.25 }));
      g.add(mesh(sph(0.012, 5, 4), mat(0x111111, { rough: 0.3 }), { x: s * 0.03, y: 0.165, z: 0.143, shadow: false }));
    }
    g.add(mesh(sph(0.022, 6, 4), mat(0x8d5a2b), { y: 0.1, z: 0.13, shadow: false })); // fındık
    // kocaman kabarık kuyruk (sallanır)
    const k = this.kuyruk;
    k.position.set(0, 0.09, -0.09);
    const kk = mat(0xd9792e, { flat: true });
    for (const [y, z, r] of [[0.03, -0.03, 0.045], [0.09, -0.06, 0.055], [0.16, -0.06, 0.06], [0.22, -0.02, 0.055], [0.25, 0.04, 0.045]] as [number, number, number][])
      k.add(mesh(ico(r, 1), kk, { y, z }));
    freeze(k);
    g.add(k);
    freeze(g, new Set([k]));
    this.group.remove(this.govde);
    this.egim.add(this.govde);
    this.egim.scale.setScalar(1.35); // bahçede görünsün diye gerçeğinden biraz büyük
    this.group.add(this.egim);
    this.isaretle();
    this.group.position.copy(this.yerNoktasi());
  }
  /** Ağacın önünde, gövdenin dibinden biraz uzakta rastgele bir yer. */
  private yerNoktasi() {
    const a = Sincap.ACI + (Math.random() - 0.5) * 1.6;
    const r = 0.6 + Math.random() * 0.8;
    return V(this.agac.x + Math.cos(a) * r, 0, this.agac.z + Math.sin(a) * r);
  }
  /** Gövdedeki yer (yükseklik h). */
  private govdeNoktasi(h: number) {
    const r = 0.34 - (0.12 * h) / 2.6 + 0.1;
    return V(this.agac.x + Math.cos(Sincap.ACI) * r, h, this.agac.z + Math.sin(Sincap.ACI) * r);
  }
  /** Kameranın bakacağı yer. */
  bakis() {
    return V(this.agac.x + Math.cos(Sincap.ACI) * 0.8, 0.9, this.agac.z + Math.sin(Sincap.ACI) * 0.8);
  }
  sev(t: number) {
    super.sev(t);
    if (this.hal === 'yer' || this.hal === 'otur') {
      this.hal = 'cik';
      this.hiz = 2.2;
    } else if (this.hal === 'tepe' || this.hal === 'cik') {
      this.hal = 'in';
      this.hiz = 2;
    }
  }
  update(dt: number, t: number) {
    this.olcek(t);
    const p = this.group.position;
    const agacaBak = Math.atan2(this.agac.x - p.x, this.agac.z - p.z);
    let egim = 0;
    let y = 0;
    this.kuyruk.rotation.x = Math.sin(t * 3) * 0.12;
    switch (this.hal) {
      case 'yer': {
        const a = (t - this.zip.t0) / 0.3;
        if (a < 1) {
          p.lerpVectors(this.zip.from, this.zip.to, a);
          y = Math.sin(a * Math.PI) * 0.1;
          don(this.group, this.zip.to, 1, 1);
          break;
        }
        this.sure -= dt;
        if (this.sure > 0) break;
        const r = Math.random();
        if (r < 0.25) {
          this.hal = 'otur';
          this.sure = 2 + Math.random() * 2.5;
        } else if (r < 0.45) {
          this.hal = 'cik';
          this.hiz = 1;
        } else {
          // birkaç hızlı hop
          this.zip.from.copy(p);
          const to = this.yerNoktasi();
          this.zip.to.copy(p).add(to.sub(p).setY(0).clampLength(0, 0.4));
          this.zip.t0 = t;
          this.sure = Math.random() < 0.6 ? 0.05 : 0.6 + Math.random() * 1.2;
        }
        break;
      }
      case 'otur':
        egim = -0.75; // arka ayakları üstünde fındık kemirir
        this.kuyruk.rotation.x = 0.5 + Math.sin(t * 4) * 0.1;
        this.govde.position.z = Math.sin(t * 18) * 0.004;
        this.sure -= dt;
        if (this.sure <= 0) {
          this.hal = 'yer';
          this.sure = 0.3;
        }
        break;
      case 'cik': {
        const dip = this.govdeNoktasi(0);
        if (this.h <= 0 && p.distanceTo(dip) > 0.04) {
          // önce gövdenin dibine koş
          don(this.group, dip, dt, 12);
          p.addScaledVector(dip.clone().sub(p).setY(0).normalize(), Math.min(p.distanceTo(dip), dt * 1.4 * this.hiz));
          y = Math.abs(Math.sin(t * 20)) * 0.03;
          break;
        }
        this.h = Math.min(1.75, this.h + dt * 0.7 * this.hiz);
        p.copy(this.govdeNoktasi(this.h));
        this.group.rotation.y = agacaBak;
        egim = -Math.PI / 2;
        if (this.h >= 1.75) {
          this.hal = 'tepe';
          this.sure = 3 + Math.random() * 4;
        }
        break;
      }
      case 'tepe':
        p.copy(this.govdeNoktasi(this.h));
        this.group.rotation.y = agacaBak;
        egim = -Math.PI / 2 + Math.sin(t * 1.5) * 0.15; // yukarıdan bakınır
        this.sure -= dt;
        if (this.sure <= 0) {
          this.hal = 'in';
          this.hiz = 1;
        }
        break;
      case 'in':
        this.h = Math.max(0, this.h - dt * 0.8 * this.hiz);
        p.copy(this.govdeNoktasi(this.h));
        this.group.rotation.y = agacaBak;
        egim = Math.PI / 2; // başı aşağı iner
        if (this.h <= 0) {
          this.hal = 'yer';
          this.sure = 0.5;
          this.group.rotation.y += Math.PI;
          p.copy(this.yerNoktasi().lerp(p, 0.6));
          if (t - this.sevinc < 6) this.zip.t0 = -10;
        }
        break;
    }
    this.egim.rotation.x += (egim - this.egim.rotation.x) * Math.min(1, dt * 10);
    this.egim.position.y = y;
  }
  tepe() {
    return this.group.position.clone().setY(this.group.position.y + 0.45);
  }
}

// ---------------- Keçi yavrusu ----------------
/** Ağılda dolaşır, otlar; sık sık dört ayağıyla birden hoplar (bazen havada döner). Dokununca sevinçle zıplar. */
export class Keci extends Dost {
  private bas = new THREE.Group();
  private ot = 0;
  private hop = { t0: -10, n: 0, don: false };
  constructor(private alan: Alan) {
    super('keci');
    const beyaz = mat(0xfaf6ef);
    const kahve = mat(0x9c6b4e);
    const gri = mat(0xb9aea4);
    const g = this.govde;
    g.add(mesh(sph(0.15, 12, 8), beyaz, { y: 0.4, sx: 0.85, sy: 0.82, sz: 1.32 }));
    g.add(mesh(sph(0.08, 8, 6), kahve, { x: 0.075, y: 0.44, z: -0.04, sx: 0.6, sz: 1.3 })); // yan beneği
    for (const [x, z] of [[-0.07, 0.12], [0.07, 0.12], [-0.07, -0.12], [0.07, -0.12]]) {
      g.add(mesh(cyl(0.024, 0.02, 0.3, 5), beyaz, { x, y: 0.17, z }));
      g.add(mesh(cyl(0.024, 0.024, 0.04, 5), mat(0x5d4037), { x, y: 0.02, z }));
    }
    g.add(mesh(cone(0.035, 0.09, 5), beyaz, { y: 0.52, z: -0.19, rx: -0.5 })); // dik kuyruk
    const b = this.bas;
    b.position.set(0, 0.56, 0.2);
    b.add(mesh(cyl(0.05, 0.06, 0.12, 6), beyaz, { y: -0.04, z: -0.03, rx: 0.5 })); // boyun
    b.add(mesh(sph(0.08, 10, 8), beyaz, { y: 0.03, z: 0.03, sz: 1.2 }));
    b.add(mesh(sph(0.05, 8, 6), mat(0xf5e1da), { y: 0.0, z: 0.11 }));
    b.add(mesh(sph(0.012, 5, 4), mat(0x5d4037), { y: 0.015, z: 0.155, shadow: false }));
    b.add(mesh(cone(0.016, 0.06, 4), gri, { y: -0.06, z: 0.09, rx: Math.PI, shadow: false })); // sakal
    for (const s of [-1, 1]) {
      b.add(mesh(cone(0.016, 0.08, 5), gri, { x: s * 0.03, y: 0.11, z: 0.0, rx: -0.45, shadow: false })); // boynuz
      b.add(mesh(sph(0.03, 6, 4), kahve, { x: s * 0.085, y: 0.03, z: 0.0, sx: 1.5, sy: 0.45, sz: 0.8, rz: s * 0.5 })); // sarkık kulak
      b.add(mesh(sph(0.014, 6, 4), mat(0x111111, { rough: 0.3 }), { x: s * 0.045, y: 0.045, z: 0.085, shadow: false }));
    }
    g.add(b);
    freeze(b);
    freeze(g, new Set([b]));
    this.isaretle();
  }
  sev(t: number) {
    super.sev(t);
    this.hop = { t0: t, n: 3, don: true };
  }
  update(dt: number, t: number) {
    this.olcek(t);
    const p = this.group.position;
    let y = 0;
    let basX = 0;
    const h = (t - this.hop.t0) / 0.45; // bir hop 0.45 sn
    if (h < 1) {
      y = Math.sin(h * Math.PI) * 0.28;
      this.govde.rotation.y = this.hop.don ? h * Math.PI * 2 : 0;
      this.govde.rotation.x = Math.sin(h * Math.PI * 2) * 0.15;
      if (this.hedef) {
        const d = this.hedef.clone().sub(p).setY(0);
        p.addScaledVector(d.normalize(), Math.min(d.length(), dt * 0.6));
      }
    } else if (this.hop.n > 0) {
      this.hop.n--;
      this.hop.t0 = t + 0.05;
      this.hop.don = this.hop.don && this.hop.n > 0 ? Math.random() < 0.5 : Math.random() < 0.2;
    } else if (this.hedef) {
      this.govde.rotation.set(0, 0, 0);
      const d = this.hedef.clone().sub(p).setY(0);
      if (d.length() < 0.05) {
        this.hedef = null;
        this.ot = 2 + Math.random() * 3;
      } else {
        don(this.group, this.hedef, dt, 5);
        p.addScaledVector(d.normalize(), Math.min(d.length(), dt * 0.4));
        y = Math.abs(Math.sin(t * 10)) * 0.02;
      }
    } else if (this.ot > 0) {
      this.ot -= dt;
      basX = 0.8 + Math.sin(t * 7) * 0.06;
      if (this.ot <= 0) this.bekle = 0.4 + Math.random() * 1.2;
    } else {
      this.bekle -= dt;
      if (this.bekle <= 0) {
        this.hedef = rastgele(this.alan);
        if (Math.random() < 0.35) this.hop = { t0: t, n: 1 + Math.floor(Math.random() * 3), don: Math.random() < 0.25 };
      }
    }
    this.govde.position.y = y;
    this.bas.rotation.x += (basX - this.bas.rotation.x) * Math.min(1, dt * 5);
  }
  tepe() {
    return this.group.position.clone().setY(0.95);
  }
  dokun() {
    return this.group.position.clone().setY(0.4 + this.govde.position.y); // gövde bacakların üstünde
  }
}
