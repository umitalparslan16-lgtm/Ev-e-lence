// Bahçe süsleri (⭐, 8 Aralık 2026): ev ile ahırın arasındaki avluda çeşme ve lavanta tarhları, dua yoluna giden
// fenerli yol, ön bahçede piknik örtüsü, evin üstünde uçan balon, ahırın arkasında yel değirmeni.
// Hepsi kodla kurulur, az köşelidir; hareketsiz parçaları freeze ile birleşir. Yalnız görünürken oynar (world.ts).
import * as THREE from 'three';
import { mat, mesh, sph, cyl, box, cone, ico, freeze } from './models';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Çeşmenin yeri (avlunun ortası). Lavanta tarhları çevresinde, fenerler dua yoluna giden yolun iki yanında. */
export const CESME = V(-0.4, 0, -7.9);
export const PIKNIK = V(-6.2, 0, 8.3);
export const PIKNIK_RY = 0.35;
/** Yeri her süsün kendisi için [x, z, dönüş]; tekrar alınabilenlerde n. tanesi n. yerde. Önce en çok görünen yerler. */
export const AVLU_YER: Record<string, [number, number, number][]> = {
  cesme: [[CESME.x, CESME.z, 0]],
  lavanta: [Math.PI * 0.25, Math.PI * 1.75, Math.PI * 0.75, Math.PI * 1.25].map((a) => [CESME.x + Math.sin(a) * 1.75, CESME.z + Math.cos(a) * 1.75, a + Math.PI / 2]),
  lamba: [
    [1.62, -5.85, 0],
    [2.98, -5.85, 0],
    [1.62, -8.35, 0],
    [2.98, -8.35, 0],
    [1.62, -10.85, 0],
    [2.98, -10.85, 0],
  ],
  piknik: [[PIKNIK.x, PIKNIK.z, PIKNIK_RY]],
  ucanbalon: [[-3.6, -7.4, 0]],
  degirmen: [[-7.8, -15.2, 0.35]],
};
/** Uçan balonun yerden yüksekliği. */
const BALON_Y = 5.6;

/** Çocukların dolaşırken çarpmayacağı yerler (çeşme, tarhlar, yel değirmeni bahçenin dışında). */
export function avluEngel(id: string, x: number, z: number): { c: THREE.Vector3; r: number } | null {
  if (id === 'cesme') return { c: V(x, 0, z), r: 1.4 };
  if (id === 'lavanta') return { c: V(x, 0, z), r: 0.55 };
  if (id === 'lamba') return { c: V(x, 0, z), r: 0.2 };
  return null;
}
/** Çimen tutamları bu yerlerde bitmesin (süs alınmamış olsa da: yer hep hazır). */
export const avluDolu = (x: number, z: number) =>
  Math.hypot(x - CESME.x, z - CESME.z) < 2.3 || (Math.abs(x - PIKNIK.x) < 1.25 && Math.abs(z - PIKNIK.z) < 1.05);

export class AvluSus {
  group = new THREE.Group();
  born = -10;
  private sevT = -10;
  private faz = Math.random() * 6;
  private don: THREE.Object3D | null = null; // yel değirmeninin kanatları
  private fiskiye: THREE.Mesh | null = null; // çeşmenin ortasındaki su
  private damla: THREE.InstancedMesh | null = null; // çeşmeden sıçrayan damlalar
  private halka: THREE.Mesh[] = []; // çeşme havuzundaki dalgacıklar
  private perde: THREE.Mesh | null = null; // üst çanaktan dökülen su
  private balon: THREE.Group | null = null;
  private d = new THREE.Object3D();

  constructor(public id: string) {
    const g = this.group;
    const s = new THREE.Group();
    if (id === 'cesme') this.cesme(s);
    else if (id === 'lavanta') {
      const tas = mat(0xd8cfc2, { flat: true });
      s.add(mesh(box(1.04, 0.16, 0.46), tas, { y: 0.08 }));
      // bütün parçalar aynı gölge ve parlaklıkta: freeze() hepsini tek ağa birleştirsin (tarh başına 1 çizim + gölgesi)
      s.add(mesh(box(0.94, 0.04, 0.36), mat(0x6b4423), { y: 0.165 }));
      const yesil = mat(0x6d9b4a, { flat: true });
      for (const x of [-0.3, 0, 0.3]) s.add(mesh(ico(0.17, 0), yesil, { x, y: 0.24, sy: 0.65, ry: x * 4 }));
      const mor = [mat(0x9c6ade, { flat: true }), mat(0x7e57c2, { flat: true }), mat(0xb894f0, { flat: true })];
      for (let i = 0; i < 16; i++) {
        const x = -0.4 + (i % 8) * 0.115 + (i > 7 ? 0.05 : 0);
        const z = i > 7 ? -0.08 : 0.08;
        s.add(mesh(cone(0.038, 0.24, 4), mor[i % 3], { x, y: 0.42 + ((i * 7) % 5) * 0.018, z, rz: Math.sin(i * 2.3) * 0.2, rx: Math.cos(i * 1.7) * 0.15 }));
      }
    } else if (id === 'lamba') {
      // fenerin camı dışında her parça aynı gölge ve parlaklıkta: fener başına 2 çizim + gölgesi (altı fener olabilir)
      const koyu = mat(0x455a64, { rough: 0.5 });
      s.add(mesh(cyl(0.1, 0.12, 0.08, 6), koyu, { y: 0.04 }));
      s.add(mesh(cyl(0.032, 0.045, 1.25, 6), koyu, { y: 0.66 }));
      s.add(mesh(cyl(0.085, 0.065, 0.2, 6), mat(0xfff3c4, { emissive: 0xffcf5a, ei: 0.85 }), { y: 1.38, shadow: false }));
      s.add(mesh(cyl(0.07, 0.07, 0.03, 6), koyu, { y: 1.27 }));
      s.add(mesh(cone(0.13, 0.12, 6), mat(0x7e57c2, { rough: 0.5 }), { y: 1.54 }));
      s.add(mesh(sph(0.025, 5, 4), mat(0xffc93c, { rough: 0.35 }), { y: 1.62 }));
    } else if (id === 'piknik') {
      // mor kareli örtü, sepet, iki tabak, meyveler
      s.add(mesh(box(1.8, 0.02, 1.36), mat(0xfffaf2), { y: 0.012, shadow: false }));
      const lila = mat(0xb388ff);
      for (const x of [-0.66, -0.22, 0.22, 0.66]) s.add(mesh(box(0.2, 0.022, 1.36), lila, { x, y: 0.014, shadow: false }));
      for (const z of [-0.45, 0, 0.45]) s.add(mesh(box(1.8, 0.023, 0.2), lila, { y: 0.016, z, shadow: false }));
      const hasir = mat(0xc9955c, { flat: true });
      s.add(mesh(cyl(0.21, 0.17, 0.22, 8), hasir, { x: 0.5, y: 0.13, z: -0.32 }));
      s.add(mesh(box(0.44, 0.03, 0.22), mat(0xa1683a), { x: 0.5, y: 0.255, z: -0.38, rx: -0.5 }));
      s.add(mesh(new THREE.TorusGeometry(0.16, 0.018, 4, 10, Math.PI), hasir, { x: 0.5, y: 0.24, z: -0.3 }));
      for (const [x, z] of [[-0.45, 0.25], [0.05, 0.35]]) {
        s.add(mesh(cyl(0.14, 0.11, 0.025, 10), mat(0xffffff), { x, y: 0.04, z, shadow: false }));
        s.add(mesh(ico(0.05, 0), mat(0xe53935, { flat: true }), { x: x - 0.03, y: 0.09, z, shadow: false }));
        s.add(mesh(ico(0.045, 0), mat(0x8bc34a, { flat: true }), { x: x + 0.05, y: 0.09, z: z + 0.03, shadow: false }));
      }
      s.add(mesh(cyl(0.045, 0.05, 0.18, 6), mat(0xffa726), { x: -0.2, y: 0.1, z: -0.3 }));
      s.add(mesh(cyl(0.02, 0.03, 0.05, 6), mat(0xffffff), { x: -0.2, y: 0.21, z: -0.3, shadow: false }));
      s.add(mesh(sph(0.07, 6, 5), mat(0xffcc80), { x: 0.6, y: 0.05, z: 0.3, sy: 0.6, shadow: false })); // çörek
    } else if (id === 'ucanbalon') {
      const b = new THREE.Group();
      const renk = [0x9c6ade, 0xfff6e8, 0xff8fc8, 0x9c6ade, 0xfff6e8, 0xffd54f];
      for (let i = 0; i < 6; i++)
        b.add(mesh(new THREE.SphereGeometry(1.1, 2, 9, (i * Math.PI) / 3, Math.PI / 3), mat(renk[i], { rough: 0.6 }), { y: 1.55, sy: 1.18, shadow: false }));
      b.add(mesh(cyl(0.36, 0.22, 0.32, 8), mat(0x7e57c2), { y: 0.33, shadow: false }));
      for (const [x, z] of [[0.17, 0.17], [-0.17, 0.17], [0.17, -0.17], [-0.17, -0.17]])
        b.add(mesh(cyl(0.008, 0.008, 0.5, 3), mat(0x8d6e63), { x, y: -0.05, z, shadow: false }));
      b.add(mesh(box(0.46, 0.32, 0.46), mat(0xa1683a, { flat: true }), { y: -0.42, shadow: false }));
      b.add(mesh(box(0.5, 0.05, 0.5), mat(0x7a4a24), { y: -0.26, shadow: false }));
      freeze(b);
      b.position.y = BALON_Y;
      g.add(b);
      this.balon = b;
    } else if (id === 'degirmen') {
      const tas = mat(0xb8ada0, { flat: true });
      const duvar = mat(0xf5e6c8, { flat: true });
      const tahta = mat(0x8d5a2b);
      s.add(mesh(cyl(1.0, 1.15, 0.5, 8), tas, { y: 0.25 }));
      s.add(mesh(cyl(0.62, 0.95, 3.0, 8), duvar, { y: 2.0 }));
      s.add(mesh(cyl(0.7, 0.7, 0.12, 8), tahta, { y: 1.75 }));
      s.add(mesh(cone(0.88, 1.15, 8), mat(0xc8553d, { flat: true }), { y: 4.07 }));
      s.add(mesh(box(0.5, 0.85, 0.1), mat(0x6d4c41), { y: 0.92, z: 0.92, rx: -0.1 }));
      for (const y of [2.35, 3.05]) {
        s.add(mesh(box(0.34, 0.34, 0.06), mat(0xffffff), { y, z: 0.79 - (y - 2.35) * 0.1, rx: -0.1 }));
        s.add(mesh(box(0.26, 0.26, 0.07), mat(0x90caf9), { y, z: 0.8 - (y - 2.35) * 0.1, rx: -0.1 }));
      }
      s.add(mesh(cyl(0.015, 0.015, 0.6, 3), tahta, { y: 4.9 }));
      s.add(mesh(box(0.32, 0.18, 0.01), mat(0x9c6ade), { x: 0.16, y: 5.1, shadow: false })); // mor bayrak
      // kanatlar (döner)
      const k = new THREE.Group();
      k.position.set(0, 3.45, 0.82);
      k.add(mesh(cyl(0.13, 0.13, 0.35, 8), tahta, { rx: Math.PI / 2 }));
      const yelken = mat(0xfffdf5);
      for (let i = 0; i < 4; i++) {
        const kol = new THREE.Group();
        kol.rotation.z = (i * Math.PI) / 2;
        kol.add(mesh(box(0.07, 2.3, 0.05), tahta, { y: 1.15, z: 0.12 }));
        kol.add(mesh(box(0.44, 1.75, 0.03), yelken, { x: 0.25, y: 1.38, z: 0.1 }));
        for (const y of [0.7, 1.3, 1.9]) kol.add(mesh(box(0.5, 0.04, 0.04), tahta, { x: 0.25, y, z: 0.13, shadow: false }));
        k.add(kol);
      }
      freeze(k);
      g.add(k);
      this.don = k;
    }
    freeze(s);
    g.add(s);
  }

  /** Çeşme: taş havuz, ortada ayak, üst çanak; fıskiye, dökülen su, damlalar ve dalgacıklar ayrı (oynarlar). */
  private cesme(s: THREE.Group) {
    const tas = mat(0xe3d9cb, { flat: true });
    const tasK = mat(0xc4b8a6, { flat: true });
    const su = mat(0x72c7ef, { rough: 0.2 });
    s.add(mesh(cyl(1.28, 1.34, 0.08, 16), tasK, { y: 0.04 }));
    s.add(mesh(cyl(1.02, 1.1, 0.42, 16), tas, { y: 0.29 }));
    s.add(mesh(cyl(1.1, 1.1, 0.07, 16), tasK, { y: 0.52 }));
    const yuz = new THREE.CircleGeometry(0.95, 16);
    yuz.rotateX(-Math.PI / 2);
    s.add(mesh(yuz, su, { y: 0.47, shadow: false }));
    s.add(mesh(cyl(0.13, 0.2, 0.75, 8), tas, { y: 0.85 }));
    s.add(mesh(cyl(0.48, 0.16, 0.2, 12), tas, { y: 1.27 }));
    const ust = new THREE.CircleGeometry(0.43, 12);
    ust.rotateX(-Math.PI / 2);
    s.add(mesh(ust, su, { y: 1.36, shadow: false }));
    s.add(mesh(cyl(0.05, 0.08, 0.22, 8), tasK, { y: 1.47 }));
    s.add(mesh(sph(0.07, 8, 6), mat(0x9c6ade), { y: 1.6 })); // mor taş tepe (taşla aynı ağda)
    // dökülen su perdesi ve fıskiye (saydam, oynar)
    const suS = mat(0xbfe9ff, { transparent: true, opacity: 0.45, side: THREE.DoubleSide, emissive: 0x9fdfff, ei: 0.25 });
    const perde = mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.82, 14, 1, true), suS, { y: 0.92, shadow: false });
    this.group.add(perde);
    this.perde = perde;
    const f = mesh(cone(0.05, 0.42, 6), mat(0xdff4ff, { transparent: true, opacity: 0.75, emissive: 0xbfe9ff, ei: 0.3 }), { y: 1.86, shadow: false });
    this.group.add(f);
    this.fiskiye = f;
    const dm = new THREE.InstancedMesh(ico(0.032, 0), mat(0xd6f2ff, { emissive: 0xa8e1ff, ei: 0.5 }), 14);
    dm.castShadow = false;
    dm.frustumCulled = false;
    this.group.add(dm);
    this.damla = dm;
    const rg = new THREE.RingGeometry(0.85, 0.95, 20);
    rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 2; i++) {
      const r = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false }));
      r.position.y = 0.48;
      r.userData.faz = i * 0.5;
      this.group.add(r);
      this.halka.push(r);
    }
  }

  /** Dokununca: çeşme coşar, değirmen hızlanır, balon yükselir, diğerleri kıpırdar. */
  sev(t: number) {
    this.sevT = t;
  }

  /** Kalp/parıltı gösterilecek nokta (dünyada). */
  tepe() {
    const p = this.group.position.clone();
    const y = this.id === 'ucanbalon' ? BALON_Y + 2.8 : this.id === 'degirmen' ? 5.4 : this.id === 'cesme' ? 2.2 : this.id === 'lamba' ? 1.9 : 0.9;
    return p.setY(y);
  }
  /** Dokunulacak nokta (dünyada; testler için). */
  dokun() {
    this.group.updateMatrixWorld(true);
    if (this.balon) return this.balon.localToWorld(V(0, 1.55, 0));
    const l = { cesme: V(0, 0.3, 1.0), piknik: V(-0.3, 0.03, 0.45), lavanta: V(0, 0.1, 0.2), lamba: V(0, 1.38, 0), degirmen: V(0, 1.6, 0.8) }[this.id] ?? V(0, 0.3, 0);
    return this.group.localToWorld(l);
  }
  /** Kameranın bakacağı yer, açıları ve uzaklık. Bahçenin arkasında (z < -11.5) kamera yalnız dua yoluna bakabildiği
   * için yel değirmenine önünden, evin solundan bakılır. */
  bakis(): { at: THREE.Vector3; az: number; pol: number; dist: number } {
    const p = this.group.position.clone();
    if (this.id === 'ucanbalon') return { at: p.setY(BALON_Y + 0.6), az: 0.25, pol: 1.15, dist: 11 };
    if (this.id === 'degirmen') return { at: V(p.x - 0.8, 4.5, -11.0), az: -0.3, pol: 1.05, dist: 13 };
    if (this.id === 'cesme') return { at: p.setY(0.8), az: 0.15, pol: 0.95, dist: 7.5 };
    if (this.id === 'piknik') return { at: p.setY(0.4), az: 0.5, pol: 0.95, dist: 6.5 };
    return { at: p.setY(0.6), az: 0.15, pol: 0.95, dist: 6.5 };
  }

  update(dt: number, t: number) {
    const a = t - this.sevT;
    const cos = a < 2.5 ? 1 - a / 2.5 : 0; // coşku
    if (this.don) this.don.rotation.z -= dt * (0.7 + Math.sin(t * 0.3 + this.faz) * 0.25 + cos * 5);
    if (this.balon) {
      const b = this.balon;
      b.position.y = BALON_Y + Math.sin(t * 0.6 + this.faz) * 0.35 + Math.sin(Math.min(a, 2.5) * (Math.PI / 2.5)) * 1.2 * (a < 2.5 ? 1 : 0);
      b.position.x = Math.sin(t * 0.17 + this.faz) * 0.5;
      b.rotation.y = t * 0.12;
      b.rotation.z = Math.sin(t * 0.5 + this.faz) * 0.04;
    }
    if (this.fiskiye) {
      const k = 1 + cos * 0.9;
      this.fiskiye.scale.set(1, (0.85 + Math.sin(t * 9) * 0.12) * k, 1);
      this.fiskiye.position.y = 1.62 + 0.21 * this.fiskiye.scale.y;
      this.perde!.scale.set(1 + Math.sin(t * 7) * 0.015, 1, 1 + Math.cos(t * 6) * 0.015);
      const d = this.d;
      const dm = this.damla!;
      const n = dm.count;
      for (let i = 0; i < n; i++) {
        const u = (t * 0.85 + i / n) % 1;
        const aci = i * 2.4 + Math.floor(t * 0.85 + i / n) * 0.7;
        const r = 0.04 + u * (0.4 + cos * 0.25);
        d.position.set(Math.sin(aci) * r, 1.95 + (0.32 + cos * 0.35) * Math.sin(u * Math.PI) * 1.2 - u * 0.55, Math.cos(aci) * r);
        d.scale.setScalar(1 - u * 0.4);
        d.updateMatrix();
        dm.setMatrixAt(i, d.matrix);
      }
      dm.instanceMatrix.needsUpdate = true;
      for (const h of this.halka) {
        const ph = (t * 0.45 + (h.userData.faz as number)) % 1;
        h.scale.setScalar(0.25 + ph * 0.75);
        (h.material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - ph);
      }
    }
    if (!this.don && !this.balon && !this.fiskiye) this.group.rotation.z = Math.sin(a * 18) * 0.05 * cos;
  }
}
