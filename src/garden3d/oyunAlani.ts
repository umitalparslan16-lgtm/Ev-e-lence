// Oyun alanı: bahçenin solundaki çitli alan ve eşyaları (kaydırak, çift salıncak, tahterevalli, trambolin).
// Eşyalar kodla kurulur; hareketsiz parçalar freeze ile birleşir, yalnız oynayan parçalar (salıncak oturağı,
// tahterevalli kalası, trambolin minderi, kaydırakta çocuğun yolu) ayrı kalır.
// Her eşyanın bir ya da iki "binişi" var: çocuk giris noktasına yürür, anchor'a bağlanır, süre bitince inis'e iner.
import * as THREE from 'three';
import { mat, mesh, cyl, box, sph, cone, freeze } from './models';
import type { Kid, Poz } from './kid';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const torus = (r: number, t: number, rs = 8, ts = 24) => new THREE.TorusGeometry(r, t, rs, ts);

/** Bir biniş yeri (eşyaya göre yerel noktalar). */
export type Binis = {
  anchor: THREE.Object3D; // çocuk buna bağlanır
  at: THREE.Vector3; // anchor içinde çocuğun yeri
  ry: number; // anchor içinde çocuğun dönüşü
  poz: Poz;
  dur: number; // bir binişin süresi (sn)
  giris: THREE.Vector3; // binmeden önce yürüdüğü yer
  bak: THREE.Vector3; // binmeden önce baktığı yer
  inis: THREE.Vector3; // indiği yer
  inisRy: number; // indiğinde dönüşü (eşyaya göre)
  donus?: THREE.Vector3[]; // bir tur daha binmek için inişten girişe yürüdüğü ara noktalar
  tur?: number; // dokununca kaç kez biner (kaydırak: iki kez kayar)
};

export abstract class Esya {
  group = new THREE.Group();
  binisler: Binis[] = [];
  /** Biniş yerini kim ayırdı (yürüyorken de ayrılmış sayılır). */
  kim: (Kid | null)[] = [];
  /** Ayıran çocuğun biniş işleri: bunlar sıradan çıkınca yer boşalır. */
  isler: object[][] = [];
  /** İki kişilik (tahterevalli): dokununca iki çocuk birden gelir. */
  ikili = false;
  /** Çocukların etrafından dolaşacağı yarıçap. */
  yaricap = 1.15;
  /** Eşyanın kendi dönüşü (oyun alanında güzel görünsün diye; çocuğun çevirmesi bunun üstüne eklenir). */
  bas = 0;
  born = -10;
  hedefRy = 0;

  constructor(public id: string) {}

  /** Bu biniş yerinde şu an binmiş çocuk. */
  protected binen(i: number) {
    const k = this.kim[i];
    return k && k.binik === this.binisler[i].anchor ? k : null;
  }
  abstract update(dt: number, t: number): void;

  /** Yalnız biniş yerlerini hazırla (alt sınıflar binisler'i doldurduktan sonra). */
  protected hazir() {
    this.kim = this.binisler.map(() => null);
    this.isler = this.binisler.map(() => []);
    this.group.traverse((o) => (o.userData.tap = { type: 'oyun', name: this.id }));
  }
}

/** Ağaç kabuğu döşeme: eşyaların altındaki yumuşak zemin. */
function zemin(g: THREE.Group, rx: number, rz: number) {
  g.add(mesh(cyl(1, 1, 0.03, 22), mat(0xc9a27c, { rough: 1 }), { y: 0.015, sx: rx, sz: rz, shadow: false }));
  // birkaç koyu kabuk lekesi
  const d = mat(0xa98260, { rough: 1 });
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const r = 0.35 + ((i * 37) % 10) / 20;
    g.add(mesh(cyl(0.13, 0.13, 0.031, 7), d, { x: Math.cos(a) * r * rx, y: 0.016, z: Math.sin(a) * r * rz, shadow: false }));
  }
}

// ------------------------------------------------------------------ Kaydırak
export class Kaydirak extends Esya {
  private yol = new THREE.Group(); // çocuğu merdivenden yukarı, sonra kaydıraktan aşağı götürür
  constructor() {
    super('kaydirak');
    this.bas = Math.PI / 2; // yandan görünsün: kaydırak sağa doğru iner
    const g = this.group;
    const s = new THREE.Group();
    zemin(s, 0.95, 1.5);
    const post = mat(0x42a5f5);
    const red = mat(0xef5350);
    const yel = mat(0xffca28);
    const grn = mat(0x66bb6a);
    const PY = 0.86; // platform üstü
    // dört direk, platform, çatı
    for (const x of [-0.4, 0.4]) for (const z of [-0.85, -0.25]) s.add(mesh(cyl(0.045, 0.05, 1.85, 8), post, { x, y: 0.925, z }));
    s.add(mesh(box(0.9, 0.08, 0.72), mat(0xffb74d), { y: PY - 0.04, z: -0.55 }));
    s.add(mesh(cone(0.72, 0.42, 4), red, { y: 2.05, z: -0.55, ry: Math.PI / 4 }));
    s.add(mesh(sph(0.07, 10, 8), yel, { y: 2.3, z: -0.55 }));
    // yan korkuluklar
    for (const x of [-0.4, 0.4]) {
      s.add(mesh(box(0.04, 0.05, 0.62), yel, { x, y: PY + 0.42, z: -0.55 }));
      s.add(mesh(box(0.04, 0.05, 0.62), yel, { x, y: PY + 0.2, z: -0.55 }));
    }
    // merdiven (arkada): yerden platforma
    const ang = Math.atan2(0.42, PY);
    const len = Math.hypot(0.42, PY) + 0.1;
    for (const x of [-0.24, 0.24]) s.add(mesh(cyl(0.03, 0.03, len, 6), grn, { x, y: PY / 2, z: -1.06, rx: ang }));
    for (let i = 1; i <= 3; i++) {
      const f = i / 4;
      s.add(mesh(box(0.48, 0.035, 0.05), grn, { y: PY * f, z: -1.27 + 0.42 * f }));
    }
    // kaydırak: eğik oluk + düz bitiş
    const a = Math.atan2(PY - 0.3, 1.1);
    const L = Math.hypot(PY - 0.3, 1.1);
    const oluk = new THREE.Group();
    oluk.position.set(0, (PY + 0.3) / 2 - 0.02, -0.19 + 0.55);
    oluk.rotation.x = a;
    oluk.add(mesh(box(0.52, 0.05, L + 0.04), yel));
    for (const x of [-0.27, 0.27]) oluk.add(mesh(box(0.04, 0.16, L + 0.04), red, { x, y: 0.06 }));
    s.add(oluk);
    const son = new THREE.Group();
    son.position.set(0, 0.28, 1.12);
    son.add(mesh(box(0.52, 0.05, 0.42), yel));
    for (const x of [-0.27, 0.27]) son.add(mesh(box(0.04, 0.12, 0.42), red, { x, y: 0.05 }));
    s.add(son);
    for (const x of [-0.22, 0.22]) s.add(mesh(cyl(0.035, 0.035, 0.28, 6), post, { x, y: 0.14, z: 1.25 }));
    freeze(s);
    g.add(s);
    g.add(this.yol);
    this.binisler.push({
      anchor: this.yol,
      at: V(0, 0, 0),
      ry: 0,
      poz: 'tirman',
      dur: 3.6,
      giris: V(0, 0, -1.42),
      bak: V(0, 0.5, 0),
      inis: V(0, 0, 1.6),
      inisRy: 0,
      donus: [V(0.78, 0, 1.45), V(0.78, 0, -1.3)],
      tur: 2,
    });
    this.yolKoy(0);
    this.hazir();
  }

  /** Çocuğun yoldaki yeri: tırmanır, platformda oturur, kayar, sonda yavaşlar. */
  private yolKoy(t: number) {
    const y = this.yol;
    const lerp = THREE.MathUtils.lerp;
    let poz: Poz = 'tirman';
    if (t < 1.3) {
      const f = t / 1.3;
      y.position.set(0, f * 0.86, lerp(-1.3, -0.82, f));
      y.rotation.x = 0;
    } else if (t < 1.8) {
      const f = (t - 1.3) / 0.5;
      y.position.set(0, lerp(0.86, 0.56, f), lerp(-0.82, -0.28, f));
      y.rotation.x = 0;
      poz = f < 0.5 ? 'tirman' : 'kay';
    } else if (t < 2.75) {
      const f = (t - 1.8) / 0.95;
      const e = f * f; // hızlanarak kayar
      y.position.set(0, lerp(0.56, -0.02, e), lerp(-0.28, 0.98, e));
      y.rotation.x = 0.28;
      poz = 'kay';
    } else {
      const f = Math.min(1, (t - 2.75) / 0.6);
      const e = 1 - (1 - f) * (1 - f); // yavaşlar
      y.position.set(0, -0.02, lerp(0.98, 1.3, e));
      y.rotation.x = 0.28 * (1 - f);
      poz = 'kay';
    }
    return poz;
  }

  update() {
    const k = this.binen(0);
    if (!k) return;
    k.binPoz = this.yolKoy(k.binT);
  }
}

// ------------------------------------------------------------------ Çift salıncak
export class Salincak extends Esya {
  private pivots: THREE.Group[] = [];
  private aci = [0, 0];
  constructor() {
    super('salincak');
    this.bas = Math.PI / 2; // salınış yandan görünsün
    this.yaricap = 1.2;
    const g = this.group;
    const s = new THREE.Group();
    zemin(s, 1.25, 1.1);
    const H = 1.72;
    const leg = mat(0xef5350);
    s.add(mesh(cyl(0.06, 0.06, 2.1, 10), mat(0xffca28), { y: H, rz: Math.PI / 2 }));
    const a = Math.atan2(0.62, H);
    const L = Math.hypot(0.62, H) + 0.06;
    for (const x of [-1.0, 1.0]) {
      // A ayakları: tepede birleşir, yerde öne ve arkaya açılır
      for (const sz of [-1, 1]) s.add(mesh(cyl(0.05, 0.055, L, 8), leg, { x, y: H / 2, z: (sz * 0.62) / 2, rx: -sz * a }));
      s.add(mesh(box(0.06, 0.06, 0.86), leg, { x, y: 0.55 }));
      s.add(mesh(sph(0.08, 10, 8), mat(0x42a5f5), { x, y: H }));
    }
    freeze(s);
    g.add(s);
    const ip = mat(0xd9c39a);
    const oturak = [mat(0x66bb6a), mat(0x42a5f5)];
    [-0.48, 0.48].forEach((x, i) => {
      const p = new THREE.Group();
      p.position.set(x, H - 0.04, 0);
      for (const ix of [-0.2, 0.2]) p.add(mesh(cyl(0.015, 0.015, 1.06, 5), ip, { x: ix, y: -0.53 }));
      const seat = new THREE.Group();
      seat.position.y = -1.06;
      seat.add(mesh(box(0.5, 0.06, 0.28), oturak[i]));
      p.add(seat);
      freeze(p, new Set([seat]));
      freeze(seat);
      g.add(p);
      this.pivots.push(p);
      this.binisler.push({
        anchor: seat,
        at: V(0, -0.3, -0.06),
        ry: 0,
        poz: 'tutun',
        dur: 9,
        giris: V(x, 0, 0.62),
        bak: V(x, 0, 3),
        inis: V(x, 0, 0.72),
        inisRy: 0,
      });
    });
    this.hazir();
  }
  update(dt: number, t: number) {
    this.pivots.forEach((p, i) => {
      const on = !!this.binen(i);
      const want = on ? Math.sin(t * 2.1 + i * 1.7) * 0.42 : 0;
      this.aci[i] += (want - this.aci[i]) * Math.min(1, dt * (on ? 6 : 2));
      p.rotation.x = this.aci[i];
    });
  }
}

// ------------------------------------------------------------------ Tahterevalli
export class Tahterevalli extends Esya {
  private kalas = new THREE.Group();
  private egim = -0.28;
  constructor() {
    super('tahterevalli');
    this.ikili = true;
    this.yaricap = 1.25;
    const g = this.group;
    const s = new THREE.Group();
    zemin(s, 1.45, 0.85);
    const ayak = mat(0x42a5f5);
    // ortadaki dayanak: iki eğik ayak ve mil
    for (const z of [-0.16, 0.16]) for (const sx of [-1, 1]) s.add(mesh(box(0.08, 0.5, 0.08), ayak, { x: sx * 0.13, y: 0.22, z, rz: sx * 0.42 }));
    s.add(mesh(cyl(0.04, 0.04, 0.44, 8), mat(0x9e9e9e, { rough: 0.4 }), { y: 0.44, rx: Math.PI / 2 }));
    freeze(s);
    g.add(s);
    const k = this.kalas;
    k.position.y = 0.46;
    k.add(mesh(box(2.2, 0.07, 0.26), mat(0xffca28), { y: 0.04 }));
    const sap = mat(0xef5350);
    for (const sx of [-1, 1]) {
      k.add(mesh(box(0.3, 0.05, 0.3), sap, { x: sx * 0.95, y: 0.09 })); // oturak
      k.add(mesh(cyl(0.025, 0.025, 0.3, 6), sap, { x: sx * 0.7, y: 0.22 })); // tutamak direği
      k.add(mesh(cyl(0.02, 0.02, 0.26, 6), sap, { x: sx * 0.7, y: 0.36, rx: Math.PI / 2 }));
    }
    freeze(k);
    g.add(k);
    for (const sx of [1, -1])
      this.binisler.push({
        anchor: k,
        at: V(sx * 0.95, -0.19, 0),
        ry: -sx * (Math.PI / 2),
        poz: 'otur',
        dur: 11,
        giris: V(sx * 1.05, 0, 0.62),
        bak: V(0, 0.4, 0),
        inis: V(sx * 1.05, 0, 0.62),
        inisRy: 0,
      });
    this.hazir();
  }
  update(dt: number, t: number) {
    const a = this.binen(0);
    const b = this.binen(1);
    // önce gelen, öbürü yoldaysa onu bekler (süresi işlemez)
    if (a) a.bekle = !!this.kim[1] && !b;
    if (b) b.bekle = !!this.kim[0] && !a;
    // ikisi de bindiyse iner kalkar; tek kişi binmişse onun tarafı yerde bekler
    const want = a && b ? Math.sin(t * 1.9) * 0.3 : a ? -0.3 : b ? 0.3 : -0.28;
    this.egim += (want - this.egim) * Math.min(1, dt * (a && b ? 8 : 2.5));
    this.kalas.rotation.z = this.egim;
  }
}

// ------------------------------------------------------------------ Trambolin
export class Trambolin extends Esya {
  private minder = new THREE.Group();
  constructor() {
    super('trambolin');
    this.yaricap = 1.15;
    const g = this.group;
    const s = new THREE.Group();
    zemin(s, 1.2, 1.2);
    const Y = 0.42;
    const R = 0.95;
    const metal = mat(0x78909c, { rough: 0.5 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      s.add(mesh(cyl(0.03, 0.035, Y, 6), metal, { x: Math.cos(a) * (R - 0.05), y: Y / 2, z: Math.sin(a) * (R - 0.05) }));
      // file direkleri (yumuşak kaplı)
      s.add(mesh(cyl(0.035, 0.035, 0.95, 6), mat(0x42a5f5), { x: Math.cos(a) * R, y: Y + 0.47, z: Math.sin(a) * R }));
      s.add(mesh(sph(0.05, 8, 6), mat(0xffca28), { x: Math.cos(a) * R, y: Y + 0.96, z: Math.sin(a) * R }));
    }
    s.add(mesh(torus(R, 0.08, 6, 30), mat(0x26a69a), { y: Y, rx: Math.PI / 2 })); // kenar minderi
    // güvenlik filesi (yarı saydam) ve üst halka
    s.add(mesh(new THREE.CylinderGeometry(R, R, 0.9, 30, 1, true), mat(0xffffff, { transparent: true, opacity: 0.22, side: THREE.DoubleSide }), { y: Y + 0.48, shadow: false }));
    s.add(mesh(torus(R, 0.02, 5, 30), mat(0xffffff), { y: Y + 0.93, rx: Math.PI / 2, shadow: false }));
    // girişte iki basamak
    for (let i = 0; i < 2; i++) s.add(mesh(box(0.42, 0.04, 0.16), mat(0xffb74d), { y: 0.13 + i * 0.14, z: R + 0.28 - i * 0.16 }));
    for (const x of [-0.2, 0.2]) s.add(mesh(box(0.035, 0.34, 0.035), mat(0xffb74d), { x, y: 0.17, z: R + 0.2 }));
    freeze(s);
    g.add(s);
    const m = this.minder;
    m.position.y = Y - 0.01;
    m.add(mesh(cyl(R - 0.06, R - 0.06, 0.02, 30), mat(0x263238, { rough: 1 }), { shadow: false }));
    freeze(m);
    g.add(m);
    for (const sx of [-1, 1])
      this.binisler.push({
        anchor: m,
        at: V(sx * 0.33, 0.01, 0.05),
        ry: 0,
        poz: 'zipla',
        dur: 7,
        giris: V(sx * 0.3, 0, R + 0.62),
        bak: V(sx * 0.3, 0, 0),
        inis: V(sx * 0.3, 0, R + 0.7),
        inisRy: 0,
      });
    this.hazir();
  }
  update(dt: number) {
    // çocuk yere (minderin üstüne) indiğinde minder biraz çöker
    let cok = 0;
    for (let i = 0; i < this.binisler.length; i++) {
      const k = this.binen(i);
      if (k) cok = Math.max(cok, 1 - Math.min(1, k.yukseklik / 0.16));
    }
    const want = 0.41 - cok * 0.07;
    this.minder.position.y += (want - this.minder.position.y) * Math.min(1, dt * 20);
  }
}

export function esyaYap(id: string): Esya | null {
  if (id === 'kaydirak') return new Kaydirak();
  if (id === 'salincak') return new Salincak();
  if (id === 'tahterevalli') return new Tahterevalli();
  if (id === 'trambolin') return new Trambolin();
  return null;
}

/** Oyun alanının renkli çiti (direkler sırayla kırmızı, sarı, mavi, yeşil). */
export function renkliCit(len: number) {
  const g = new THREE.Group();
  const renk = [0xef5350, 0xffca28, 0x42a5f5, 0x66bb6a].map((c) => mat(c));
  const w = mat(0xffffff);
  const n = Math.max(2, Math.round(len / 0.36) + 1);
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i * len) / (n - 1);
    const m = renk[i % 4];
    g.add(mesh(box(0.14, 0.62, 0.05), m, { x, y: 0.31 }));
    g.add(mesh(cyl(0.07, 0.07, 0.05, 10), m, { x, y: 0.62, rx: Math.PI / 2 }));
  }
  g.add(mesh(box(len, 0.07, 0.04), w, { y: 0.48, z: 0.045 }));
  g.add(mesh(box(len, 0.07, 0.04), w, { y: 0.18, z: 0.045 }));
  return g;
}

/** Üçgen bayraklı süs ipi (iki direk arasında, hafif sarkık). */
export function bayrakIpi(len: number, h = 1.9) {
  const g = new THREE.Group();
  const direk = mat(0xffffff);
  for (const x of [-len / 2, len / 2]) {
    g.add(mesh(cyl(0.04, 0.05, h, 8), direk, { x, y: h / 2 }));
    g.add(mesh(sph(0.07, 8, 6), mat(0xffca28), { x, y: h }));
  }
  const renk = [0xef5350, 0xffca28, 0x42a5f5, 0x66bb6a, 0xab47bc].map((c) => mat(c, { side: THREE.DoubleSide }));
  const n = Math.round(len / 0.42);
  const ucgen = new THREE.BufferGeometry().setFromPoints([V(-0.13, 0, 0), V(0.13, 0, 0), V(0, -0.24, 0)]);
  ucgen.computeVertexNormals();
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const x = -len / 2 + f * len;
    const y = h - 0.08 - Math.sin(f * Math.PI) * 0.32;
    if (i > 0 && i < n) g.add(mesh(ucgen, renk[i % 5], { x, y, shadow: false }));
    if (i < n) {
      const x2 = -len / 2 + ((i + 1) / n) * len;
      const y2 = h - 0.08 - Math.sin(((i + 1) / n) * Math.PI) * 0.32;
      const d = Math.hypot(x2 - x, y2 - y);
      g.add(mesh(cyl(0.008, 0.008, d, 3), direk, { x: (x + x2) / 2, y: (y + y2) / 2, rz: -Math.atan2(x2 - x, y2 - y), shadow: false }));
    }
  }
  return g;
}
