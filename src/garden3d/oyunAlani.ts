// Oyun alanı: bahçenin solundaki çitli alan, eşyaları (yaylı at, kum havuzu, tırtıl tünel, trambolin, çift salıncak,
// tahterevalli, atlıkarınca, kaydırak, top havuzu, oyun evi) ve çit süsleri (çiçek kutusu, fırıldak, balonlar, fener).
// Eşyalar kodla kurulur; hareketsiz parçalar freeze ile birleşir, yalnız oynayan parçalar (salıncak oturağı,
// tahterevalli kalası, trambolin minderi, dönen platform, çocuğun yolu…) ayrı kalır.
// Her eşyanın bir ya da iki "binişi" var: çocuk giris noktasına yürür, anchor'a bağlanır, süre bitince inis'e iner.
import * as THREE from 'three';
import { mat, mesh, cyl, box, sph, cone, ico, freeze } from './models';
import type { Kid, Poz } from './kid';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const torus = (r: number, t: number, rs = 8, ts = 24) => new THREE.TorusGeometry(r, t, rs, ts);

/** Eşyanın çıkardığı sesler (dünya, eşya ekrandaysa çalar). */
export type OyunSesi = 'kay' | 'boing' | 'toplar';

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
  /** Bir ses anı (kayış, zıplama, topa dalış); dünya bağlar. */
  ses?: (ad: OyunSesi) => void;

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

  private kaydi = false;
  update() {
    const k = this.binen(0);
    if (!k) return;
    k.binPoz = this.yolKoy(k.binT);
    if (k.binT < 1.7) this.kaydi = false;
    else if (!this.kaydi && k.binT < 2.4) {
      this.kaydi = true;
      this.ses?.('kay');
    }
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
  private tur = [0, 0];
  update(dt: number) {
    // çocuk yere (minderin üstüne) indiğinde minder biraz çöker; her yeni zıplayışta "boing" (ses kendisi seyrekleşir)
    let cok = 0;
    for (let i = 0; i < this.binisler.length; i++) {
      const k = this.binen(i);
      if (k) {
        cok = Math.max(cok, 1 - Math.min(1, k.yukseklik / 0.16));
        const n = Math.floor(k.binT / 0.8);
        if (n !== this.tur[i]) this.ses?.('boing');
        this.tur[i] = n;
      } else this.tur[i] = -1;
    }
    const want = 0.41 - cok * 0.07;
    this.minder.position.y += (want - this.minder.position.y) * Math.min(1, dt * 20);
  }
}

// ------------------------------------------------------------------ Yaylı at
export class YayliAt extends Esya {
  private at = new THREE.Group(); // yayın üstünde sallanan at
  private aci = 0;
  constructor() {
    super('yayliat');
    this.bas = Math.PI / 2; // yandan görünsün: ileri geri sallanışı görülür
    this.yaricap = 0.95;
    const g = this.group;
    const s = new THREE.Group();
    zemin(s, 0.8, 0.8);
    s.add(mesh(cyl(0.2, 0.25, 0.06, 10), mat(0x78909c, { rough: 0.5 }), { y: 0.03 }));
    const yay = mat(0xef5350, { rough: 0.4 });
    for (let i = 0; i < 4; i++) s.add(mesh(torus(0.1, 0.024, 4, 10), yay, { y: 0.1 + i * 0.075, rx: Math.PI / 2 }));
    freeze(s);
    g.add(s);
    const a = this.at;
    a.position.y = 0.38;
    const govde = mat(0xffd54f);
    const yele = mat(0x8d6e63);
    const kirmizi = mat(0xef5350);
    const mavi = mat(0x42a5f5);
    a.add(mesh(sph(0.2, 10, 7), govde, { y: 0.2, sx: 0.85, sz: 1.55 })); // gövde (at +z'ye bakar)
    a.add(mesh(cyl(0.08, 0.11, 0.32, 8), govde, { y: 0.4, z: 0.24, rx: 0.5 })); // boyun
    a.add(mesh(box(0.16, 0.16, 0.3), govde, { y: 0.56, z: 0.36 })); // baş
    a.add(mesh(box(0.13, 0.11, 0.08), mat(0xffb74d), { y: 0.52, z: 0.52 })); // burun
    for (const x of [-1, 1]) {
      a.add(mesh(sph(0.026, 6, 4), mat(0x2b2118, { rough: 0.3 }), { x: x * 0.085, y: 0.61, z: 0.42, shadow: false }));
      a.add(mesh(cone(0.04, 0.1, 4), govde, { x: x * 0.05, y: 0.68, z: 0.28 })); // kulak
    }
    a.add(mesh(box(0.05, 0.07, 0.34), yele, { y: 0.5, z: 0.17, rx: 0.5 })); // yele
    a.add(mesh(box(0.05, 0.05, 0.16), yele, { y: 0.66, z: 0.36 }));
    a.add(mesh(cone(0.05, 0.24, 5), yele, { y: 0.24, z: -0.36, rx: -2.2 })); // kuyruk
    for (const x of [-1, 1]) for (const z of [-1, 1]) a.add(mesh(cyl(0.04, 0.035, 0.16, 6), govde, { x: x * 0.09, y: 0.04, z: z * 0.17 }));
    a.add(mesh(box(0.25, 0.04, 0.24), kirmizi, { y: 0.39, z: -0.02 })); // eyer
    a.add(mesh(cyl(0.018, 0.018, 0.36, 6), mavi, { y: 0.5, z: 0.3, rz: Math.PI / 2 })); // tutamak
    a.add(mesh(cyl(0.018, 0.018, 0.5, 6), mavi, { y: 0.1, z: 0.06, rz: Math.PI / 2 })); // ayaklık
    freeze(a);
    g.add(a);
    this.binisler.push({
      anchor: a,
      at: V(0, 0.08, -0.05),
      ry: 0,
      poz: 'at',
      dur: 8,
      giris: V(-0.78, 0, 0.05),
      bak: V(0, 0.5, 0),
      inis: V(-0.78, 0, 0.05),
      inisRy: -Math.PI / 2,
    });
    this.hazir();
  }
  update(dt: number, t: number) {
    const on = !!this.binen(0);
    const want = on ? Math.sin(t * 3.2) * 0.2 : 0;
    this.aci += (want - this.aci) * Math.min(1, dt * (on ? 6 : 2));
    this.at.rotation.x = this.aci;
    this.at.rotation.z = on ? Math.sin(t * 1.6) * 0.05 : this.at.rotation.z * 0.94;
  }
}

// ------------------------------------------------------------------ Kum havuzu
export class KumHavuzu extends Esya {
  private tepe: THREE.Mesh; // kum tepesi: kazdıkça büyür, kimse yokken yavaşça çöker
  private boy = 0.4;
  constructor() {
    super('kumhavuzu');
    this.yaricap = 1.2;
    const g = this.group;
    const s = new THREE.Group();
    const W = 1.9;
    const tahta = mat(0xd7a36b);
    const koyu = mat(0xb9844f);
    for (const [x, z, w, d] of [
      [0, W / 2 - 0.07, W, 0.14],
      [0, -W / 2 + 0.07, W, 0.14],
      [W / 2 - 0.07, 0, 0.14, W - 0.28],
      [-W / 2 + 0.07, 0, 0.14, W - 0.28],
    ])
      s.add(mesh(box(w, 0.26, d), tahta, { x, y: 0.13, z }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) s.add(mesh(box(0.22, 0.05, 0.22), koyu, { x: sx * (W / 2 - 0.1), y: 0.285, z: sz * (W / 2 - 0.1) }));
    const kum = mat(0xf2d49b, { rough: 1 });
    s.add(mesh(box(W - 0.28, 0.1, W - 0.28), kum, { y: 0.15, shadow: false }));
    // arka köşede küçük kum kalesi, öbüründe kova
    const kale = mat(0xe6c07f, { rough: 1 });
    s.add(mesh(cyl(0.14, 0.16, 0.16, 8), kale, { x: -0.52, y: 0.28, z: -0.52 }));
    s.add(mesh(cone(0.1, 0.14, 8), kale, { x: -0.52, y: 0.43, z: -0.52 }));
    s.add(mesh(cyl(0.006, 0.006, 0.16, 3), mat(0x8d6e63), { x: -0.52, y: 0.56, z: -0.52, shadow: false }));
    s.add(mesh(box(0.08, 0.05, 0.01), mat(0xef5350), { x: -0.48, y: 0.61, z: -0.52, shadow: false }));
    s.add(mesh(cyl(0.1, 0.075, 0.17, 8), mat(0xef5350), { x: 0.55, y: 0.28, z: -0.5 }));
    s.add(mesh(torus(0.085, 0.01, 3, 8), mat(0xffca28), { x: 0.55, y: 0.36, z: -0.5, rz: 0.3, shadow: false }));
    freeze(s);
    g.add(s);
    this.tepe = mesh(new THREE.SphereGeometry(0.3, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xe8c27e, { rough: 1 }), { y: 0.2, z: -0.05, shadow: false });
    g.add(this.tepe);
    // iki çocuk karşılıklı oturur (biri solda, biri sağda), aradaki tepeyi kazar
    const yer = new THREE.Group();
    g.add(yer);
    for (const sx of [-1, 1])
      this.binisler.push({
        anchor: yer,
        at: V(sx * 0.6, -0.1, 0.05),
        ry: (-sx * Math.PI) / 2,
        poz: 'kaz',
        dur: 11,
        giris: V(sx * 1.25, 0, 0.35),
        bak: V(0, 0.2, 0),
        inis: V(sx * 1.25, 0, 0.35),
        inisRy: 0,
      });
    this.hazir();
  }
  update(dt: number) {
    const kazan = (this.binen(0) ? 1 : 0) + (this.binen(1) ? 1 : 0);
    this.boy = kazan ? Math.min(1.3, this.boy + dt * 0.05 * kazan) : Math.max(0.4, this.boy - dt * 0.004);
    this.tepe.scale.set(0.8 + this.boy * 0.25, this.boy, 0.8 + this.boy * 0.25);
  }
}

// ------------------------------------------------------------------ Tırtıl tünel
export class Tunel extends Esya {
  private yol = new THREE.Group(); // çocuğu tünelin bir ucundan öbürüne taşır, öne yatırır
  constructor() {
    super('tunel');
    this.yaricap = 1.35;
    const g = this.group;
    const s = new THREE.Group();
    zemin(s, 1.4, 0.8);
    const R = 0.5;
    const Y = 0.42;
    const L = 2.0;
    const n = 4;
    const renk = [mat(0x8bc34a, { side: THREE.DoubleSide }), mat(0xaed581, { side: THREE.DoubleSide })];
    const halka = mat(0x689f38, { side: THREE.DoubleSide });
    for (let i = 0; i < n; i++) s.add(mesh(new THREE.CylinderGeometry(R, R, L / n, 14, 1, true), renk[i % 2], { x: -L / 2 + (i + 0.5) * (L / n), y: Y, rz: Math.PI / 2 }));
    for (let i = 0; i <= n; i++) s.add(mesh(new THREE.CylinderGeometry(R + 0.04, R + 0.04, 0.07, 14, 1, true), halka, { x: -L / 2 + (i * L) / n, y: Y, rz: Math.PI / 2 }));
    // tırtılın başı (çıkış ucunun üstünde) ve kuyruğu
    const bas = new THREE.Group();
    bas.position.set(L / 2 + 0.02, Y + R + 0.08, 0);
    bas.add(mesh(sph(0.34, 12, 9), mat(0x9ccc65)));
    for (const z of [-1, 1]) {
      bas.add(mesh(sph(0.085, 8, 6), mat(0xffffff), { x: 0.24, y: 0.08, z: z * 0.13, shadow: false }));
      bas.add(mesh(sph(0.045, 6, 4), mat(0x2b2118, { rough: 0.3 }), { x: 0.31, y: 0.08, z: z * 0.13, shadow: false }));
      bas.add(mesh(sph(0.05, 6, 4), mat(0xff8a80), { x: 0.27, y: -0.08, z: z * 0.2, sx: 0.5, shadow: false }));
      bas.add(mesh(cyl(0.012, 0.012, 0.3, 4), mat(0x558b2f), { x: -0.05, y: 0.42, z: z * 0.12, rx: z * 0.35, rz: 0.25 }));
      bas.add(mesh(sph(0.045, 6, 4), mat(0xef5350), { x: -0.09, y: 0.56, z: z * 0.17 }));
    }
    bas.add(mesh(new THREE.TorusGeometry(0.08, 0.015, 4, 8, Math.PI), mat(0x33691e), { x: 0.31, y: -0.06, ry: Math.PI / 2, rz: Math.PI, shadow: false }));
    s.add(bas);
    s.add(mesh(cone(0.12, 0.28, 6), mat(0x8bc34a), { x: -L / 2 - 0.08, y: Y + R - 0.02, rz: 1.9 }));
    freeze(s);
    g.add(s);
    g.add(this.yol);
    this.binisler.push({
      anchor: this.yol,
      at: V(0, -0.36, 0),
      ry: Math.PI / 2,
      poz: 'yuru',
      dur: 6,
      giris: V(-1.55, 0, 0),
      bak: V(0, 0.4, 0),
      inis: V(1.55, 0, 0),
      inisRy: Math.PI / 2,
      donus: [V(1.55, 0, 0.95), V(-1.55, 0, 0.95)],
      tur: 2,
    });
    this.yolKoy(0);
    this.hazir();
  }
  /** Girişte eğilir, tünelin içinden emekler, çıkışta doğrulur. */
  private yolKoy(t: number): Poz {
    const lerp = THREE.MathUtils.lerp;
    let x: number;
    let egim: number;
    if (t < 0.5) {
      const f = t / 0.5;
      x = lerp(-1.55, -1.25, f);
      egim = f * 1.3;
    } else if (t < 5.5) {
      x = lerp(-1.25, 1.25, (t - 0.5) / 5);
      egim = 1.3;
    } else {
      const f = Math.min(1, (t - 5.5) / 0.5);
      x = lerp(1.25, 1.55, f);
      egim = (1 - f) * 1.3;
    }
    this.yol.position.set(x, 0.36, 0);
    this.yol.rotation.z = -egim;
    return egim > 0.6 ? 'emekle' : 'yuru';
  }
  update() {
    const k = this.binen(0);
    if (k) k.binPoz = this.yolKoy(k.binT);
  }
}

// ------------------------------------------------------------------ Atlıkarınca
export class Atlikarinca extends Esya {
  private don = new THREE.Group(); // dönen platform (oturaklar, direkler, çatı)
  private hiz = 0;
  private aci = 0;
  constructor() {
    super('atlikarinca');
    this.yaricap = 1.25;
    const g = this.group;
    const s = new THREE.Group();
    zemin(s, 1.2, 1.2);
    s.add(mesh(cyl(0.3, 0.36, 0.16, 10), mat(0x78909c, { rough: 0.5 }), { y: 0.08 }));
    freeze(s);
    g.add(s);
    const d = this.don;
    d.add(mesh(cyl(1.0, 1.0, 0.08, 20), mat(0xffca28), { y: 0.2 }));
    d.add(mesh(torus(1.0, 0.05, 4, 20), mat(0xef5350), { y: 0.23, rx: Math.PI / 2 }));
    d.add(mesh(cyl(0.06, 0.06, 1.8, 8), mat(0xffffff), { y: 1.1 }));
    d.add(mesh(cone(1.06, 0.5, 8), mat(0xef5350, { flat: true }), { y: 2.22 }));
    d.add(mesh(cyl(1.06, 1.06, 0.1, 8), mat(0xffffff, { flat: true }), { y: 1.92 }));
    d.add(mesh(sph(0.09, 8, 6), mat(0xffca28), { y: 2.52 }));
    const renk = [0x42a5f5, 0x66bb6a, 0xab47bc, 0xff7043];
    const oturaklar: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) {
      const fi = (i * Math.PI) / 2;
      const o = new THREE.Group();
      o.position.set(Math.sin(fi) * 0.62, 0.36, Math.cos(fi) * 0.62);
      o.rotation.y = fi + Math.PI / 2; // oturağın önü dönüş yönüne baksın
      const m = mat(renk[i]);
      o.add(mesh(box(0.3, 0.08, 0.3), m));
      o.add(mesh(box(0.3, 0.28, 0.05), m, { y: 0.16, z: -0.15 }));
      o.add(mesh(cyl(0.025, 0.025, 1.7, 6), mat(0xffffff), { y: 0.73, z: 0.22 }));
      d.add(o);
      oturaklar.push(o);
    }
    freeze(d, new Set(oturaklar));
    for (const o of oturaklar) freeze(o);
    g.add(d);
    // iki çocuk karşılıklı oturaklara biner (sağdaki ve soldaki), direğe tutunur
    for (const [i, sx] of [
      [1, 1],
      [3, -1],
    ])
      this.binisler.push({
        anchor: oturaklar[i],
        at: V(0, -0.28, -0.04),
        ry: 0,
        poz: 'otur',
        dur: 10,
        giris: V(sx * 1.3, 0, 0.3),
        bak: V(0, 0.5, 0),
        inis: V(sx * 1.3, 0, 0.3),
        inisRy: 0,
      });
    this.hazir();
  }
  update(dt: number) {
    const a = this.binen(0);
    const b = this.binen(1);
    // biri binmiş, öbürü yoldaysa dönmez, onu bekler (binen çocuğun süresi işlemez)
    const bekle = (!!this.kim[0] && !a) || (!!this.kim[1] && !b);
    if (a) a.bekle = bekle;
    if (b) b.bekle = bekle;
    const TAU = Math.PI * 2;
    if ((a || b) && !bekle) this.hiz += (1.1 - this.hiz) * Math.min(1, dt * 1.2);
    else {
      // yavaşlayıp ilk duruşuna (oturaklar binme yerlerinin önünde) gelir
      const kalan = Math.ceil(this.aci / TAU - 1e-3) * TAU - this.aci;
      this.hiz = Math.min(this.hiz, Math.max(0.25, kalan * 1.1));
      if (kalan < this.hiz * dt || kalan < 1e-3) {
        this.aci += kalan;
        this.hiz = 0;
      }
    }
    this.aci += this.hiz * dt;
    if (this.aci > TAU * 100) this.aci -= TAU * 100;
    this.don.rotation.y = this.aci;
  }
}

// ------------------------------------------------------------------ Top havuzu
export class TopHavuzu extends Esya {
  private yerler: THREE.Group[] = []; // çocuğun bağlandığı nokta: kenara çıkar, içeri atlar, oynar, çıkar
  private toplar: THREE.Mesh[] = []; // çocukların havaya attığı toplar
  private daldi = [false, false];
  constructor() {
    super('tophavuzu');
    this.yaricap = 1.25;
    const g = this.group;
    const s = new THREE.Group();
    s.add(mesh(cyl(0.95, 0.95, 0.04, 16), mat(0x1565c0), { y: 0.02, shadow: false }));
    s.add(mesh(torus(0.95, 0.2, 6, 20), mat(0x42a5f5, { rough: 0.4 }), { y: 0.2, rx: Math.PI / 2 }));
    s.add(mesh(torus(0.95, 0.17, 6, 20), mat(0xffffff, { rough: 0.4 }), { y: 0.52, rx: Math.PI / 2 }));
    s.add(mesh(cyl(0.82, 0.82, 0.02, 16), mat(0x283593, { rough: 1 }), { y: 0.3, shadow: false })); // topların arası gölgeli görünsün
    freeze(s);
    g.add(s);
    // toplar: tek çizimde (örnekli), renk renk
    const renk = [0xef5350, 0xffca28, 0x42a5f5, 0x66bb6a, 0xab47bc, 0xff7043];
    const geo = new THREE.IcosahedronGeometry(0.085, 0);
    const N = 96;
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, flatShading: true }), N);
    let r = 7;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const d = new THREE.Object3D();
    for (let i = 0; i < N; i++) {
      const rr = Math.sqrt(rnd()) * 0.8;
      const a = rnd() * Math.PI * 2;
      d.position.set(Math.cos(a) * rr, 0.34 + rnd() * 0.1 + (1 - rr * rr) * 0.05, Math.sin(a) * rr);
      d.rotation.set(rnd() * 3, rnd() * 3, 0);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
      im.setColorAt(i, new THREE.Color(renk[i % renk.length]));
    }
    im.castShadow = false;
    im.receiveShadow = true;
    g.add(im);
    for (const sx of [-1, 1]) {
      const y = new THREE.Group();
      g.add(y);
      this.yerler.push(y);
      const top = mesh(new THREE.IcosahedronGeometry(0.085, 1), mat(renk[sx < 0 ? 1 : 2], { rough: 0.45 }), { shadow: false });
      top.visible = false;
      g.add(top);
      this.toplar.push(top);
      this.binisler.push({
        anchor: y,
        at: V(0, 0, 0),
        ry: 0,
        poz: 'top',
        dur: 10,
        giris: V(sx * 0.45, 0, 1.35),
        bak: V(0, 0.3, 0),
        inis: V(sx * 0.45, 0, 1.35),
        inisRy: 0,
      });
    }
    this.yerKoy(0, 0);
    this.yerKoy(1, 0);
    this.hazir();
  }
  /** i. çocuğun yeri: kenara tırmanır, topların içine atlar, belden aşağısı topların içinde oynar, çıkar. */
  private yerKoy(i: number, t: number, dur = 10) {
    const sx = i ? 1 : -1;
    const lerp = THREE.MathUtils.lerp;
    const y = this.yerler[i];
    const yer = V(sx * 0.45, 0, 1.3);
    const kenar = V(sx * 0.45, 0.62, 0.8);
    const ic = V(sx * 0.36, -0.06, i ? -0.12 : 0.12);
    let poz: Poz = 'top';
    if (t < 0.35) {
      y.position.lerpVectors(yer, kenar, t / 0.35);
      y.rotation.y = Math.PI;
      poz = 'yuru';
    } else if (t < 0.9) {
      const f = (t - 0.35) / 0.55;
      y.position.lerpVectors(kenar, ic, f);
      y.position.y += Math.sin(f * Math.PI) * 0.35;
      y.rotation.y = Math.PI;
    } else if (t < dur - 0.9) {
      y.position.copy(ic);
      y.position.y += Math.sin(t * 3 + i) * 0.03;
      y.rotation.y = lerp(y.rotation.y, i ? -0.4 : 0.4, 0.05); // kameraya dönük oynar
    } else {
      const f = Math.min(1, (t - (dur - 0.9)) / 0.9);
      if (f < 0.5) y.position.lerpVectors(ic, kenar, f * 2);
      else y.position.lerpVectors(kenar, yer, (f - 0.5) * 2);
      y.rotation.y = 0;
      poz = 'yuru';
    }
    return poz;
  }
  update(dt: number, t: number) {
    for (let i = 0; i < 2; i++) {
      const k = this.binen(i);
      const top = this.toplar[i];
      if (!k) {
        top.visible = false;
        this.daldi[i] = false;
        continue;
      }
      const bt = k.binT;
      k.binPoz = this.yerKoy(i, bt, this.binisler[i].dur);
      if (bt > 0.85 && !this.daldi[i]) {
        this.daldi[i] = true;
        this.ses?.('toplar');
      }
      if (bt < 0.85) this.daldi[i] = false;
      // oynarken elindeki topu havaya atar, top ötede topların arasına düşer
      const oyun = bt > 1.2 && bt < this.binisler[i].dur - 1.2;
      top.visible = oyun;
      if (oyun) {
        const u = ((t + i * 0.7) % 1.4) / 1.4;
        const p = this.yerler[i].position;
        const sx = i ? 1 : -1;
        top.position.set(p.x - sx * u * 0.5, 0.95 + Math.sin(u * Math.PI) * 0.75 - u * 0.5, p.z - u * 0.3);
      }
    }
  }
}

// ------------------------------------------------------------------ Oyun evi
export class OyunEvi extends Esya {
  private yol = new THREE.Group(); // çocuğu kapıdan içeri, pencereye, sonra dışarı götürür
  constructor() {
    super('oyunevi');
    this.yaricap = 1.2;
    const g = this.group;
    const s = new THREE.Group();
    const W = 1.5;
    const D = 1.3;
    const H = 1.25;
    const T = 0.06;
    const Y0 = 0.08;
    const duvar = mat(0xffe0b2);
    const beyaz = mat(0xffffff);
    s.add(mesh(box(W + 0.2, Y0, D + 0.2), mat(0xc69c6d), { y: Y0 / 2 })); // döşeme
    s.add(mesh(box(W, H, T), duvar, { y: Y0 + H / 2, z: -D / 2 }));
    for (const sx of [-1, 1]) s.add(mesh(box(T, H, D), duvar, { x: (sx * W) / 2, y: Y0 + H / 2 }));
    // ön duvar: solda kapı (x -0.6..-0.1), sağda pencere (x 0.15..0.6, y 0.7..1.12)
    const on = (x0: number, x1: number, y0: number, y1: number) => s.add(mesh(box(x1 - x0, y1 - y0, T), duvar, { x: (x0 + x1) / 2, y: Y0 + (y0 + y1) / 2, z: D / 2 }));
    on(-W / 2, -0.6, 0, H);
    on(-0.6, -0.1, 1.0, H);
    on(-0.1, 0.15, 0, H);
    on(0.15, 0.6, 0, 0.7);
    on(0.15, 0.6, 1.12, H);
    on(0.6, W / 2, 0, H);
    // kapı kenarı, pencere çerçevesi, kepenkler, çiçeklik
    const z = D / 2 + 0.035;
    s.add(mesh(box(0.06, 1.0, 0.03), beyaz, { x: -0.6, y: Y0 + 0.5, z }));
    s.add(mesh(box(0.06, 1.0, 0.03), beyaz, { x: -0.1, y: Y0 + 0.5, z }));
    s.add(mesh(box(0.56, 0.06, 0.03), beyaz, { x: -0.35, y: Y0 + 1.0, z }));
    for (const y of [0.7, 1.12]) s.add(mesh(box(0.51, 0.05, 0.03), beyaz, { x: 0.375, y: Y0 + y, z }));
    for (const x of [0.15, 0.6]) s.add(mesh(box(0.05, 0.47, 0.03), beyaz, { x, y: Y0 + 0.91, z }));
    const yesil = mat(0x66bb6a);
    for (const x of [0.03, 0.72]) s.add(mesh(box(0.18, 0.42, 0.025), yesil, { x, y: Y0 + 0.91, z }));
    s.add(mesh(box(0.5, 0.1, 0.12), mat(0x8d6e63), { x: 0.375, y: Y0 + 0.64, z: D / 2 + 0.08 }));
    const cicek = [0xff4f7b, 0xffd166, 0xb39ddb];
    for (let i = 0; i < 3; i++) s.add(mesh(ico(0.06, 0), mat(cicek[i], { flat: true }), { x: 0.22 + i * 0.15, y: Y0 + 0.73, z: D / 2 + 0.08, shadow: false }));
    // açık kapı (dışarı doğru açılmış)
    const mente = new THREE.Group();
    mente.position.set(-0.6, Y0, D / 2 + 0.03);
    mente.rotation.y = -2.1;
    mente.add(mesh(box(0.48, 0.97, 0.04), mat(0x42a5f5), { x: 0.24, y: 0.49 }));
    mente.add(mesh(sph(0.03, 6, 4), mat(0xffca28), { x: 0.42, y: 0.5, z: 0.03, shadow: false }));
    s.add(mente);
    // çatı: önde üçgen alınlık (yuvarlak pencereli), iki eğik çatı
    const tri = new THREE.Shape();
    tri.moveTo(-W / 2, 0);
    tri.lineTo(0, 0.67);
    tri.lineTo(W / 2, 0);
    tri.closePath();
    const alin = new THREE.ExtrudeGeometry(tri, { depth: T, bevelEnabled: false });
    for (const zz of [D / 2 - T, -D / 2]) s.add(mesh(alin, duvar, { y: Y0 + H, z: zz }));
    s.add(mesh(cyl(0.12, 0.12, 0.03, 12), beyaz, { y: Y0 + H + 0.27, z: D / 2 + 0.01, rx: Math.PI / 2 }));
    s.add(mesh(cyl(0.085, 0.085, 0.035, 12), mat(0x9fd3f0, { rough: 0.2 }), { y: Y0 + H + 0.27, z: D / 2 + 0.015, rx: Math.PI / 2 }));
    const kirmizi = mat(0xef5350);
    const a = Math.atan2(0.67, W / 2 + 0.12);
    const ls = Math.hypot(0.67, W / 2 + 0.12) + 0.06;
    for (const sx of [-1, 1]) s.add(mesh(box(ls, 0.07, D + 0.28), kirmizi, { x: (sx * (W / 2 + 0.12)) / 2, y: Y0 + H + 0.67 / 2 + 0.04, rz: -sx * a }));
    s.add(mesh(box(0.16, 0.36, 0.16), mat(0xb5523b), { x: 0.42, y: Y0 + H + 0.55, z: -0.25 })); // baca
    s.add(mesh(sph(0.06, 8, 6), mat(0xffca28), { y: Y0 + H + 0.73, z: D / 2 + 0.1 }));
    freeze(s);
    g.add(s);
    g.add(this.yol);
    this.binisler.push({
      anchor: this.yol,
      at: V(0, 0, 0),
      ry: 0,
      poz: 'yuru',
      dur: 8,
      giris: V(-0.35, 0, 1.08),
      bak: V(-0.35, 0.5, 0),
      inis: V(-0.35, 0, 1.08),
      inisRy: 0,
    });
    this.yolKoy(0);
    this.hazir();
  }
  /** Kapıdan girer, pencereye gider, el sallar, geri dönüp çıkar. */
  private yolKoy(t: number, dur = 8): Poz {
    const y = this.yol;
    const kapiDis = V(-0.35, 0, 1.05);
    const kapiIc = V(-0.35, 0.08, 0.1);
    const pencere = V(0.38, -0.07, 0.3); // içeride biraz çömelir ki yüzü pencereden görünsün (bacakları duvarın arkasında)
    const git = (a: THREE.Vector3, b: THREE.Vector3, f: number) => {
      y.position.lerpVectors(a, b, f);
      y.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    };
    if (t < 0.8) git(kapiDis, kapiIc, t / 0.8);
    else if (t < 1.7) git(kapiIc, pencere, (t - 0.8) / 0.9);
    else if (t < dur - 1.7) {
      y.position.copy(pencere);
      y.rotation.y = 0;
      return 'el';
    } else if (t < dur - 0.8) git(pencere, kapiIc, (t - (dur - 1.7)) / 0.9);
    else git(kapiIc, kapiDis, Math.min(1, (t - (dur - 0.8)) / 0.8));
    return 'yuru';
  }
  update() {
    const k = this.binen(0);
    if (k) k.binPoz = this.yolKoy(k.binT, this.binisler[0].dur);
  }
}

const ESYALAR: Record<string, () => Esya> = {
  kaydirak: () => new Kaydirak(),
  salincak: () => new Salincak(),
  tahterevalli: () => new Tahterevalli(),
  trambolin: () => new Trambolin(),
  yayliat: () => new YayliAt(),
  kumhavuzu: () => new KumHavuzu(),
  tunel: () => new Tunel(),
  atlikarinca: () => new Atlikarinca(),
  tophavuzu: () => new TopHavuzu(),
  oyunevi: () => new OyunEvi(),
};
export function esyaYap(id: string): Esya | null {
  return ESYALAR[id]?.() ?? null;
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

// ------------------------------------------------------------------ Çit süsleri
/** Oyun alanının çitindeki küçük bir süs. Yerel +z çitin dışına bakar; çocukların yürüdüğü yollara taşmaz.
 * Gölge düşürmez (küçük, ucuz). Fırıldak döner, balonlar sallanır; dokununca kıpırdar. */
export class CitSus {
  group = new THREE.Group();
  born = -10;
  private sevT = -10;
  private don: THREE.Object3D | null = null; // fırıldağın kanatları
  private sallan: THREE.Object3D | null = null; // balon demeti
  private faz = Math.random() * 6;

  constructor(public id: string) {
    const g = this.group;
    const s = new THREE.Group();
    const o = { shadow: false };
    if (id === 'saksi') {
      // çitin dışına asılı çiçek kutusu
      const tahta = mat(0xa1683a);
      s.add(mesh(box(0.52, 0.15, 0.16), tahta, { y: 0.4, z: 0.15, ...o }));
      for (const x of [-0.18, 0.18]) s.add(mesh(box(0.04, 0.16, 0.08), mat(0x8d5a2b), { x, y: 0.48, z: 0.08, ...o }));
      s.add(mesh(box(0.48, 0.03, 0.13), mat(0x5d4037, { rough: 1 }), { y: 0.48, z: 0.15, ...o }));
      const renk = [0xff4f7b, 0xffd166, 0xffffff, 0xb39ddb, 0xff8a65];
      for (let i = 0; i < 5; i++) {
        const x = -0.2 + i * 0.1;
        s.add(mesh(ico(0.045, 0), mat(0x5cae5a, { flat: true }), { x: x + 0.03, y: 0.52, z: 0.12 + (i % 2) * 0.05, ...o }));
        s.add(mesh(ico(0.055, 0), mat(renk[i], { flat: true }), { x, y: 0.58 + (i % 2) * 0.04, z: 0.15 + ((i + 1) % 2) * 0.03, ...o }));
        s.add(mesh(sph(0.02, 5, 4), mat(0xffc107), { x, y: 0.6 + (i % 2) * 0.04, z: 0.2, ...o }));
      }
    } else if (id === 'firildak') {
      // çit direğine bağlı rüzgâr fırıldağı
      s.add(mesh(cyl(0.012, 0.012, 0.6, 4), mat(0xffffff), { y: 0.7, z: 0.06, ...o }));
      const k = new THREE.Group();
      k.position.set(0, 1.0, 0.09);
      const renk = [0xef5350, 0xffca28, 0x42a5f5, 0x66bb6a];
      // iki yüzlü kanat (ön + arka üçgen): DoubleSide gerekmez, freeze hepsini tek çizime birleştirir
      const kanat = new THREE.BufferGeometry().setFromPoints([V(0, 0, 0.003), V(0.17, 0.02, 0.003), V(0.02, 0.17, 0.003), V(0, 0, -0.003), V(0.02, 0.17, -0.003), V(0.17, 0.02, -0.003)]);
      kanat.computeVertexNormals();
      for (let i = 0; i < 4; i++) k.add(mesh(kanat, mat(renk[i]), { rz: (i * Math.PI) / 2, ...o }));
      k.add(mesh(sph(0.025, 6, 4), mat(0xffffff), { z: 0.01, ...o }));
      freeze(k);
      g.add(k);
      this.don = k;
    } else if (id === 'balon') {
      // çite bağlı üç balon
      const d = new THREE.Group();
      d.position.y = 0.6;
      const renk = [0xef5350, 0x42a5f5, 0xffca28];
      const yer: [number, number, number][] = [[-0.13, 0.95, 0.02], [0.12, 1.05, -0.04], [0, 1.22, 0.06]];
      yer.forEach(([x, y, z], i) => {
        d.add(mesh(sph(0.15, 9, 7), mat(renk[i], { rough: 0.35 }), { x, y, z, sy: 1.18, ...o }));
        d.add(mesh(cone(0.03, 0.05, 4), mat(renk[i], { rough: 0.35 }), { x, y: y - 0.19, z, rx: Math.PI, ...o }));
        const l = Math.hypot(x, y - 0.2, z);
        d.add(mesh(cyl(0.004, 0.004, l, 3), mat(0xffffff), { x: x / 2, y: (y - 0.2) / 2 + 0.1, z: z / 2, rz: -Math.atan2(x, y - 0.2), rx: Math.atan2(z, y - 0.2), ...o }));
      });
      freeze(d);
      g.add(d);
      this.sallan = d;
    } else if (id === 'fener') {
      // çitin dışında direkli fener (yanmış gibi parlar; ışık kaynağı değil)
      const koyu = mat(0x37474f, { rough: 0.5 });
      s.add(mesh(cyl(0.035, 0.05, 1.75, 6), koyu, { y: 0.875, ...o }));
      s.add(mesh(cyl(0.09, 0.11, 0.08, 6), koyu, { y: 0.04, ...o }));
      s.add(mesh(box(0.3, 0.03, 0.03), koyu, { y: 1.68, z: 0.13, ry: Math.PI / 2, ...o }));
      s.add(mesh(cyl(0.006, 0.006, 0.12, 3), koyu, { y: 1.62, z: 0.26, ...o }));
      s.add(mesh(cyl(0.09, 0.08, 0.2, 6), mat(0xffe08a, { emissive: 0xffc04d, ei: 0.9 }), { y: 1.44, z: 0.26, ...o }));
      s.add(mesh(cone(0.13, 0.1, 6), mat(0xc62828), { y: 1.59, z: 0.26, ...o }));
      s.add(mesh(cyl(0.07, 0.09, 0.04, 6), mat(0xc62828), { y: 1.33, z: 0.26, ...o }));
    }
    freeze(s);
    g.add(s);
  }

  /** Dokununca: fırıldak hızlanır, balonlar zıplar, diğerleri kıpırdar. */
  sev(t: number) {
    this.sevT = t;
  }

  update(dt: number, t: number) {
    const a = t - this.sevT;
    const coskun = a < 2 ? 1 - a / 2 : 0;
    if (this.don) this.don.rotation.z -= dt * (2.2 + Math.sin(t * 0.7 + this.faz) * 1.2 + coskun * 14);
    if (this.sallan) {
      this.sallan.rotation.z = Math.sin(t * 1.3 + this.faz) * 0.07;
      this.sallan.rotation.x = Math.sin(t * 0.9 + this.faz) * 0.05;
      this.sallan.position.y = 0.6 + Math.sin(a * 9) * 0.08 * coskun;
    }
    if (!this.don && !this.sallan) this.group.rotation.z = Math.sin(a * 18) * 0.06 * coskun;
  }
}
