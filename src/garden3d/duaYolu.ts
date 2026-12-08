// Dua yolu (ezber bahçesi): ev ile ahırın arkasında, arka çitteki mor salkımlı kemerden geriye uzanan yol. Çocuğun
// başladığı her dua yolun iki yanında bir ağaç olur ve ezber ilerledikçe büyür: tohum → fidan → genç → büyük
// (onay bekler) → çiçek (onaylandı). Ağaçlar mor salkımlı (jakaranda + mor salkım), bahçedeki öbür ağaçlardan farklı.
//
// Telefon bütçesi (8 Aralık 2026 ölçümü): yakından ağaç başına 1-2 çizim; uzaktan (LOD) tek ağ, az köşeli. Ağaçlar güneşin
// gölge alanının dışında: gölge yok, dipte zemin halkası. Bütün tabelalar tek ağ + tek doku (atlas), parıltılar ve süzülen
// taç yaprakları bütün ağaçlar için tek `Points`, su damlaları tek `InstancedMesh`. Animasyon yalnız yol görünürken.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Asama = 'tohum' | 'fidan' | 'genc' | 'buyuk' | 'cicek';
export type DuaAgac = { id: string; ad: string; yer: number; asama: Asama; boy: number; susadi: boolean };

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Yolun ortası (x), kemerin yeri (z) ve ağaçların yerleri: kapıya en yakın sıradan başlar, önce yolun iki yanı. */
export const YOL_X = 2.3;
export const KEMER_Z = -13.05;
export const YOL_SON = -34;
export const DUA_ALAN = { x0: -4.2, x1: 8.8, z0: -35, z1: -13.2 };
export const DUA_YER: THREE.Vector3[] = (() => {
  const xs = [0.1, 4.5, -2.4, 7.0];
  const o: THREE.Vector3[] = [];
  for (let k = 0; k < 7; k++) for (const x of xs) o.push(V(x + (k % 2 ? 0.25 : -0.25) * (x < YOL_X ? 1 : -1), 0, -15.2 - k * 2.9));
  return o;
})();
/** Ağacın önünde, yol tarafında çocuğun duracağı yer. */
export const agacOnu = (yer: number) => {
  const p = DUA_YER[yer];
  return V(p.x + (p.x < YOL_X ? 1.0 : -1.0), 0, p.z + 1.15);
};
export const duaYolunda = (x: number, z: number) => z < DUA_ALAN.z1 + 0.25 && z > DUA_ALAN.z0 && x > DUA_ALAN.x0 && x < DUA_ALAN.x1;

function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}

type Renk = THREE.Color | ((y01: number) => THREE.Color);
type Uv = [number, number];
/** Köşe renkli parçaları toplayıp tek geometri yapar (her üçgenin rengi biraz farklı: köşeli canlı görünüş). */
class Yapici {
  gs: THREE.BufferGeometry[] = [];
  constructor(private r: () => number) {}
  add(geo: THREE.BufferGeometry, renk: Renk, m: THREE.Matrix4, titre = 0.06, uv?: Uv | [Uv, Uv]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i += 3) {
      const k = 1 + (this.r() - 0.5) * 2 * titre;
      for (let j = 0; j < 3; j++) {
        const y01 = (p.getY(i + j) - bb.min.y) / (bb.max.y - bb.min.y || 1);
        c.copy(typeof renk === 'function' ? renk(y01) : renk).multiplyScalar(k);
        col.set([c.r, c.g, c.b], (i + j) * 3);
      }
    }
    // doku koordinatı: tek nokta (düz renk) ya da [sol-alt, sağ-üst] aralığına yayılmış
    let uva: Float32Array | null = null;
    if (uv) {
      uva = new Float32Array(p.count * 2);
      const src = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        if (typeof uv[0] === 'number') uva.set(uv as Uv, i * 2);
        else {
          const [[u0, v0], [u1, v1]] = uv as [Uv, Uv];
          uva.set([u0 + (u1 - u0) * src.getX(i), v0 + (v1 - v0) * src.getY(i)], i * 2);
        }
      }
    }
    g.applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (uva) g.setAttribute('uv', new THREE.BufferAttribute(uva, 2));
    this.gs.push(g);
  }
  geo() {
    const g = mergeGeometries(this.gs, false)!;
    this.gs.forEach((x) => x.dispose());
    this.gs = [];
    g.computeVertexNormals();
    return g;
  }
  bitir(mat: THREE.Material) {
    const m = new THREE.Mesh(this.geo(), mat);
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  }
}

const M = (p: THREE.Vector3, q = new THREE.Quaternion(), s = V(1, 1, 1)) => new THREE.Matrix4().compose(p, q, s);
const Q = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
const yon = (a: THREE.Vector3, b: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());

const matVC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
// çiçekli ağaç hafifçe kendi ışığıyla parlar (göz alıcı olsun)
const matCicek = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, emissive: 0x4a1a80, emissiveIntensity: 0.35 });

/** Bir dal/gövde parçası: a'dan b'ye konik silindir. */
function dal(y: Yapici, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, renk: THREE.Color, seg = 6) {
  const L = a.distanceTo(b);
  y.add(new THREE.CylinderGeometry(r1, r0, L * 1.04, seg, 1, true), renk, M(a.clone().lerp(b, 0.5), yon(a, b)), 0.08);
}

/** Mor tonları. ton (0..1): ağaçtan ağaca küçük kayma, mordan pembeye (maviye kaymaz). */
function palet(ton: number) {
  const h = (hex: number) => {
    const c = new THREE.Color(hex);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    return new THREE.Color().setHSL((hsl.h + ton * 0.07 + 0.005) % 1, hsl.s, hsl.l);
  };
  return {
    koyu: h(0x5f22b0),
    orta: h(0x8a45e3),
    acik: h(0xab6cfa),
    lila: h(0xc999fb),
    pembe: h(0xf27ad2),
    beyaz: h(0xfbe6ff),
    yesil: new THREE.Color(0x7cb35a),
    yesilA: new THREE.Color(0x9ccc65),
  };
}

type Model = { yakin: THREE.Group; uzak: THREE.Mesh; tepe: THREE.Vector3; tabela: number };

/** Bir dua ağacı: yakın görünüş (gövde + taç; çiçeklide taç parlak) ve uzak görünüş (tek ağ, az köşeli). */
function agacModel(asama: Asama, tohum: number, ton: number): Model {
  const yap = (sade: boolean) => {
    const r = rng(tohum);
    const P = palet(ton);
    const y = new Yapici(r);
    const yt = new Yapici(r); // taç
    const kabuk = new THREE.Color(0x7b5a44);
    const kabukA = new THREE.Color(0x96705a);
    const toprak = new THREE.Color(0x6b4423);
    let tepe = V(0, 1, 0);
    // dip: toprak halkası; çiçeklide yere dökülmüş taç yaprak halısı (gölge yerine)
    y.add(
      new THREE.CircleGeometry(asama === 'cicek' ? 1.45 : asama === 'buyuk' ? 1.1 : 0.55, sade ? 8 : 12),
      asama === 'cicek' ? P.lila.clone().lerp(P.pembe, 0.3) : asama === 'buyuk' ? P.acik.clone().lerp(toprak, 0.55) : toprak,
      M(V(0, 0.03, 0), Q(-Math.PI / 2, 0, 0)),
      0.12
    );
    if (asama === 'tohum') {
      y.add(new THREE.SphereGeometry(0.32, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), toprak, M(V(0, 0, 0), undefined, V(1, 0.45, 1)), 0.1);
      dal(y, V(0, 0.1, 0), V(0.02, 0.32, 0), 0.025, 0.018, P.yesil, 5);
      for (const s of [-1, 1]) y.add(new THREE.IcosahedronGeometry(0.09, 0), P.yesilA, M(V(0.08 * s, 0.34, 0), undefined, V(1.4, 0.45, 0.8)));
      y.add(new THREE.IcosahedronGeometry(0.05, 0), P.acik, M(V(0.02, 0.4, 0)));
      tepe = V(0, 0.45, 0);
    } else if (asama === 'fidan') {
      // ince gövde + destek çubuğu + birkaç yaprak kümesi
      const a = V(0, 0, 0);
      const b = V(0.06, 0.55, 0.02);
      const c = V(-0.02, 1.0, 0.04);
      dal(y, a, b, 0.055, 0.04, kabukA, 5);
      dal(y, b, c, 0.04, 0.025, kabukA, 5);
      dal(y, V(-0.16, 0, -0.05), V(-0.16, 0.8, -0.05), 0.02, 0.02, new THREE.Color(0xc9a37a), 4);
      if (!sade) y.add(new THREE.TorusGeometry(0.1, 0.012, 3, 6), new THREE.Color(0xe8d9b0), M(V(-0.06, 0.55, -0.01), Q(Math.PI / 2, 0, 0), V(1, 0.6, 1)));
      const kum: [number, number, number, number, THREE.Color][] = [
        [0, 1.08, 0.03, 0.22, P.yesilA],
        [0.16, 0.92, 0.05, 0.16, P.yesil],
        [-0.15, 0.95, 0, 0.16, P.acik],
        [0.03, 1.25, 0, 0.13, P.acik],
      ];
      for (const [x, yy, z, rr, cc] of kum) y.add(new THREE.IcosahedronGeometry(rr, 0), cc, M(V(x, yy, z)));
      tepe = V(0, 1.35, 0);
    } else {
      const genc = asama === 'genc';
      const H = genc ? 1.7 : 2.6;
      const R0 = genc ? 0.11 : 0.19;
      // kıvrımlı gövde
      const lean = V((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.3);
      const pts = [0, 0.33, 0.66, 1].map((k) => V(lean.x * Math.sin(k * 2.2) + (k > 0.5 ? -lean.x * 0.4 : 0), k * H, lean.z * k));
      for (let i = 0; i < 3; i++) dal(y, pts[i], pts[i + 1], R0 * (1 - i * 0.25), R0 * (1 - (i + 1) * 0.25) + 0.02, i === 0 ? kabuk : kabukA, sade ? 5 : 6);
      // kök çıkıntıları
      if (!genc && !sade)
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + r();
          dal(y, V(0, 0.25, 0), V(Math.cos(a) * 0.42, 0.02, Math.sin(a) * 0.42), 0.09, 0.03, kabuk, 4);
        }
      const ust = pts[3];
      // taç: şemsiye biçimi (jakaranda gibi geniş, yassı); ortada büyük kubbe, çevresinde halka kümeler
      const RT = genc ? 0.62 : asama === 'cicek' ? 1.15 : 1.05;
      const nHalka = genc ? 4 : asama === 'cicek' ? 8 : 7;
      const tacY = ust.y + (genc ? 0.25 : 0.35);
      const renkler = genc
        ? [P.acik, P.yesilA, P.orta, P.yesil]
        : asama === 'buyuk'
          ? [P.orta, P.koyu, P.acik, P.orta, P.koyu, P.acik, P.orta]
          : [P.acik, P.orta, P.lila, P.pembe, P.acik, P.orta, P.lila, P.pembe];
      const kumeler: [THREE.Vector3, number][] = [];
      const orta = V(ust.x, tacY + (genc ? 0.2 : 0.35), ust.z);
      yt.add(new THREE.IcosahedronGeometry(genc ? 0.55 : 0.9, sade ? 0 : 1), genc || asama === 'cicek' ? P.acik : P.orta, M(orta, Q(r(), r(), r()), V(1, 0.7, 1)), 0.09);
      const a0 = r() * 6.28;
      for (let i = 0; i < nHalka; i++) {
        const a = a0 + (i / nHalka) * Math.PI * 2 + (r() - 0.5) * 0.4;
        const rr = (genc ? 0.38 : 0.55) * (0.85 + r() * 0.3);
        const c = V(ust.x + Math.cos(a) * RT, tacY - (genc ? 0.05 : 0.1) + r() * 0.2, ust.z + Math.sin(a) * RT);
        kumeler.push([c, rr]);
        const bas = pts[2].clone().lerp(ust, 0.5 + r() * 0.5);
        if (!sade) dal(y, bas, c.clone().lerp(bas, 0.25), R0 * 0.42, 0.03, kabukA, 4);
        yt.add(new THREE.IcosahedronGeometry(sade ? rr * 1.08 : rr, sade ? 0 : 1), renkler[i % renkler.length], M(c, Q(r() * 3, r() * 3, r() * 3), V(1, 0.72, 1)), 0.09);
      }
      // çiçekli ağaçta tacın üstünde pembe-beyaz çiçek benekleri
      if (asama === 'cicek' && !sade)
        for (let i = 0; i < 22; i++) {
          const [c, rr] = i % 3 === 0 ? [orta, 0.95] : kumeler[i % kumeler.length];
          const a = r() * 6.28;
          const b = r() * 1.2;
          const p = c.clone().add(V(Math.cos(a) * Math.sin(b) * rr, Math.cos(b) * rr * 0.72, Math.sin(a) * Math.sin(b) * rr));
          yt.add(new THREE.OctahedronGeometry(0.07 + r() * 0.04, 0), i % 3 === 0 ? P.lila.clone().lerp(P.pembe, 0.5) : P.pembe, M(p.lerp(c, 0.04)), 0.05);
        }
      // salkımlar: kümelerin altından sarkan uzun koniler, dipte koyu mor, uçta açık lila / beyaz
      const nSalkim = sade ? (genc ? 3 : 9) : genc ? 5 : asama === 'buyuk' ? 12 : 22;
      const ust2 = asama === 'cicek' ? P.acik : P.koyu;
      const uc = asama === 'cicek' ? P.beyaz : P.lila;
      for (let i = 0; i < nSalkim; i++) {
        const [c, rr] = kumeler[i % kumeler.length];
        const a = r() * Math.PI * 2;
        const d = 0.6 + r() * 0.45;
        const pos = c.clone().add(V(Math.cos(a) * rr * d, -rr * 0.45, Math.sin(a) * rr * d));
        const h = (genc ? 0.35 : asama === 'cicek' ? 0.8 : 0.55) * (0.7 + r() * 0.6);
        const q = Q(Math.PI + (r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25);
        yt.add(new THREE.ConeGeometry(genc ? 0.08 : sade ? 0.17 : 0.14, h, sade ? 4 : 6, 1, true), (k) => ust2.clone().lerp(uc, k), M(pos.add(V(0, -h / 2, 0)), q), 0.04);
      }
      tepe = V(ust.x, tacY + (genc ? 0.75 : 1.2), ust.z);
    }
    return { y, yt, tepe };
  };

  const yakin = new THREE.Group();
  const a = yap(false);
  const parlak = asama === 'cicek';
  if (a.yt.gs.length && parlak) {
    yakin.add(a.y.bitir(matVC), a.yt.bitir(matCicek));
  } else {
    a.y.gs.push(...a.yt.gs);
    yakin.add(a.y.bitir(matVC));
  }
  // uzaktan: tek ağ (gövde + taç), çiçeklide parlak malzeme
  const b = yap(true);
  b.y.gs.push(...b.yt.gs);
  const uzak = b.y.bitir(parlak ? matCicek : matVC);
  const tabela = asama === 'tohum' || asama === 'fidan' ? 0.55 : asama === 'genc' ? 0.7 : 1.05;
  return { yakin, uzak, tepe: a.tepe, tabela };
}

/** Dua yolunun kapısı: mor salkımlı kemer + "Dua Bahçesi" levhası (iki yüzü tek ağda). */
export function kemer(): THREE.Group {
  const r = rng(99);
  const P = palet(0.3);
  const y = new Yapici(r);
  const beyaz = new THREE.Color(0xfaf3e6);
  for (const s of [-1, 1]) y.add(new THREE.BoxGeometry(0.14, 2.3, 0.14), beyaz, M(V(s * 1.05, 1.15, 0)), 0.03);
  y.add(new THREE.TorusGeometry(1.05, 0.07, 4, 12, Math.PI), beyaz, M(V(0, 2.3, 0)), 0.03);
  // kemerin üstünde yapraklar ve sarkan salkımlar
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    const p = V(Math.cos(a) * 1.05, 2.3 + Math.sin(a) * 1.05, 0);
    y.add(new THREE.IcosahedronGeometry(0.2 + r() * 0.08, 0), i % 3 === 0 ? P.yesil : i % 2 ? P.orta : P.acik, M(p, Q(r() * 3, r() * 3, 0)), 0.1);
    if (i % 2 === 0 || i === 5) {
      const h = 0.35 + r() * 0.25;
      y.add(new THREE.ConeGeometry(0.09, h, 5, 1, true), (k) => P.koyu.clone().lerp(P.beyaz, k), M(p.clone().add(V(0, -0.15 - h / 2, (r() - 0.5) * 0.2)), Q(Math.PI, 0, 0)), 0.04);
    }
  }
  // yan direklerde sarmaşık
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) y.add(new THREE.IcosahedronGeometry(0.13, 0), k % 2 ? P.yesil : P.acik, M(V(s * 1.05 + (r() - 0.5) * 0.1, 0.4 + k * 0.5, 0.06)));
  const g = new THREE.Group();
  const m = y.bitir(matVC);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  // levha: iki yüz tek geometride (biri arkaya dönük), tek çizim
  const can = document.createElement('canvas');
  can.width = 512;
  can.height = 128;
  const x = can.getContext('2d')!;
  x.fillStyle = '#7c4dcc';
  x.beginPath();
  x.roundRect(4, 4, 504, 120, 40);
  x.fill();
  x.fillStyle = '#fff';
  x.font = 'bold 64px Nunito, "Trebuchet MS", sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('Dua Bahçesi', 256, 68);
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  const on = new THREE.PlaneGeometry(1.5, 0.375).translate(0, 3.0, 0.12);
  const arka = new THREE.PlaneGeometry(1.5, 0.375).rotateY(Math.PI).translate(0, 3.0, -0.12);
  const lev = new THREE.Mesh(mergeGeometries([on, arka])!, new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  lev.userData.keep = true;
  g.add(lev);
  return g;
}

/** Yol: kemerden geriye açık renkli toprak yol (kenarları biraz koyu). */
export function yol(): THREE.Mesh {
  const L = KEMER_Z - YOL_SON;
  const y = new Yapici(rng(5));
  y.add(new THREE.PlaneGeometry(1.5, L, 1, 12), new THREE.Color(0xe6d2ab), M(V(YOL_X, 0.02, (KEMER_Z + YOL_SON) / 2), Q(-Math.PI / 2, 0, 0)), 0.04);
  for (const s of [-1, 1]) y.add(new THREE.PlaneGeometry(0.16, L, 1, 12), new THREE.Color(0xc9b088), M(V(YOL_X + s * 0.83, 0.021, (KEMER_Z + YOL_SON) / 2), Q(-Math.PI / 2, 0, 0)), 0.05);
  // yolun sonunda küçük yuvarlak meydan
  y.add(new THREE.CircleGeometry(1.6, 16), new THREE.Color(0xe6d2ab), M(V(YOL_X, 0.022, YOL_SON + 0.6), Q(-Math.PI / 2, 0, 0)), 0.04);
  const m = y.bitir(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  m.receiveShadow = true;
  return m;
}

// ---------------- Ağaçların yönetimi ----------------
const HUCRE = { w: 256, h: 96, kol: 4, sat: 8 }; // tabela atlası: 4 × 8 hücre (28 yer + 1 düz beyaz)
const BEYAZ: Uv = [(HUCRE.kol - 0.5) / HUCRE.kol, 0.5 / HUCRE.sat]; // son hücre: düz beyaz (ahşap kısımlar)

type Kayit = { d: DuaAgac; lod: THREE.LOD; model: Model; born: number };

export class DuaYolu {
  readonly group = new THREE.Group();
  private agaclar = new Map<string, Kayit>();
  private tabelaMesh: THREE.Mesh | null = null;
  private atlas: THREE.CanvasTexture;
  private atlasCtx: CanvasRenderingContext2D;
  private tabelaMat: THREE.MeshStandardMaterial;
  private parilti: THREE.Points;
  private parMat: THREE.ShaderMaterial;
  private yaprak: THREE.Points;
  private yaprakTohum: { c: THREE.Vector3; a: number; rr: number; h: number; hiz: number }[] = [];
  private damla: THREE.InstancedMesh;
  private damlaYer: THREE.Vector3[] = [];
  private kutu = new THREE.Box3(V(DUA_ALAN.x0, 0, DUA_ALAN.z0), V(DUA_ALAN.x1, 5, DUA_ALAN.z1));
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4();

  constructor() {
    const can = document.createElement('canvas');
    can.width = HUCRE.w * HUCRE.kol;
    can.height = HUCRE.h * HUCRE.sat;
    this.atlasCtx = can.getContext('2d')!;
    this.atlasCtx.fillStyle = '#fff3dc';
    this.atlasCtx.fillRect(0, 0, can.width, can.height);
    this.atlasCtx.fillStyle = '#ffffff';
    this.atlasCtx.fillRect((HUCRE.kol - 1) * HUCRE.w, (HUCRE.sat - 1) * HUCRE.h, HUCRE.w, HUCRE.h);
    this.atlas = new THREE.CanvasTexture(can);
    this.atlas.colorSpace = THREE.SRGBColorSpace;
    this.atlas.flipY = true;
    this.tabelaMat = new THREE.MeshStandardMaterial({ map: this.atlas, vertexColors: true, roughness: 0.85, metalness: 0 });

    // parıltılar (çiçekli ağaçların çevresinde yanıp sönen altın yıldızcıklar)
    this.parMat = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute float faz; uniform float t; varying float a;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); a = 0.5 + 0.5*sin(t*2.2+faz);
          gl_PointSize = (10.0 + 26.0*a) * (12.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float a; void main(){ vec2 p = gl_PointCoord-0.5; float d = length(p);
        float yildiz = max(0.0, 1.0 - 72.0*abs(p.x*p.y)) * smoothstep(0.5,0.0,d);
        float k = smoothstep(0.5,0.0,d)*0.55 + yildiz*0.8; gl_FragColor = vec4(vec3(1.0,0.86,0.45)*k*a, 1.0); }`,
    });
    this.parilti = new THREE.Points(new THREE.BufferGeometry(), this.parMat);
    this.parilti.frustumCulled = false;
    this.yaprak = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xf6a8e4, size: 0.09, sizeAttenuation: true }));
    this.yaprak.frustumCulled = false;
    // susamış ağaçların üstünde zıplayan su damlası
    const d = new Yapici(rng(3));
    const mavi = new THREE.Color(0x4fc3f7);
    d.add(new THREE.SphereGeometry(0.16, 8, 6), mavi, M(V(0, 0, 0)), 0.04);
    d.add(new THREE.ConeGeometry(0.135, 0.24, 8, 1, true), mavi, M(V(0, 0.17, 0)), 0.04);
    d.add(new THREE.SphereGeometry(0.045, 6, 4), new THREE.Color(0xffffff), M(V(-0.06, 0.05, 0.12)), 0);
    this.damla = new THREE.InstancedMesh(d.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, emissive: 0x1e88e5, emissiveIntensity: 0.35 }), DUA_YER.length);
    this.damla.count = 0;
    this.damla.frustumCulled = false;
    this.damla.userData.tap = { type: 'dua' };
    this.group.add(this.parilti, this.yaprak, this.damla);
  }

  /** Durumla eşitle. Aşaması değişen ağaç yeniden kurulur; yeni ağaçlar (ilk açılış değilse) büyüyerek belirir. Değişen id'ler döner. */
  sync(list: DuaAgac[], t: number, ilk: boolean): string[] {
    const degisen: string[] = [];
    const ids = new Set(list.map((d) => d.id));
    for (const [id, k] of this.agaclar)
      if (!ids.has(id)) {
        this.sil(k);
        this.agaclar.delete(id);
      }
    for (const d of list) {
      if (d.yer < 0 || d.yer >= DUA_YER.length) continue;
      const k = this.agaclar.get(d.id);
      if (k && k.d.asama === d.asama && k.d.yer === d.yer) {
        k.d = d;
        k.lod.scale.setScalar(d.boy);
        continue;
      }
      if (k) this.sil(k);
      const model = agacModel(d.asama, d.yer * 7 + 3, (d.yer * 0.37) % 1);
      const lod = new THREE.LOD();
      lod.addLevel(model.yakin, 0);
      lod.addLevel(model.uzak, 24);
      lod.position.copy(DUA_YER[d.yer]);
      lod.rotation.y = d.yer * 1.3;
      lod.traverse((o) => (o.userData.tap = { type: 'dua', name: d.id }));
      this.group.add(lod);
      const born = ilk ? -10 : t;
      if (!ilk) lod.scale.setScalar(0.001);
      else lod.scale.setScalar(d.boy);
      this.agaclar.set(d.id, { d, lod, model, born });
      if (!ilk) degisen.push(d.id);
    }
    this.kurTabelalar();
    this.kurCicekler();
    this.damlaYer = [...this.agaclar.values()].filter((k) => k.d.susadi).map((k) => k.lod.position.clone().add(k.model.tepe.clone().multiplyScalar(k.d.boy)).add(V(0, 0.35, 0)));
    this.damla.count = this.damlaYer.length;
    return degisen;
  }

  private sil(k: Kayit) {
    k.lod.removeFromParent();
    k.lod.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
  }

  /** Bütün tabelalar tek ağda: direk + levha (ahşap, atlasın beyaz hücresi) ve yüz (atlasta duanın adı). */
  private kurTabelalar() {
    this.tabelaMesh?.removeFromParent();
    this.tabelaMesh?.geometry.dispose();
    this.tabelaMesh = null;
    if (!this.agaclar.size) return;
    const y = new Yapici(rng(11));
    const ahsap = new THREE.Color(0xa0703e);
    const krem = new THREE.Color(0xfff3dc);
    const x = this.atlasCtx;
    for (const k of this.agaclar.values()) {
      const n = k.d.yer;
      const cx = (n % HUCRE.kol) * HUCRE.w;
      const cy = Math.floor(n / HUCRE.kol) * HUCRE.h;
      x.fillStyle = '#fff3dc';
      x.fillRect(cx, cy, HUCRE.w, HUCRE.h);
      x.fillStyle = '#5b2d9e';
      let fs = 40;
      x.font = `bold ${fs}px Nunito, "Trebuchet MS", sans-serif`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      while (x.measureText(k.d.ad).width > HUCRE.w - 20 && fs > 18) x.font = `bold ${(fs -= 2)}px Nunito, "Trebuchet MS", sans-serif`;
      x.fillText(k.d.ad, cx + HUCRE.w / 2, cy + HUCRE.h / 2 + 2);
      // levhanın yeri: ağacın önünde, yol tarafına hafif dönük
      const p = DUA_YER[n];
      const yan = p.x < YOL_X ? 1 : -1;
      const ileri = k.model.tabela * Math.max(0.6, k.d.boy);
      const g = new THREE.Matrix4().compose(V(p.x + 0.3 * yan, 0, p.z + ileri), Q(0, yan * 0.35, 0), V(1, 1, 1));
      const ek = (geo: THREE.BufferGeometry, renk: THREE.Color, at: THREE.Vector3, uv: Uv | [Uv, Uv]) => y.add(geo, renk, g.clone().multiply(M(at)), 0.02, uv);
      ek(new THREE.BoxGeometry(0.06, 0.5, 0.06), ahsap, V(0, 0.25, 0), BEYAZ);
      ek(new THREE.BoxGeometry(0.78, 0.3, 0.05), krem, V(0, 0.52, 0.01), BEYAZ);
      ek(new THREE.BoxGeometry(0.84, 0.05, 0.07), ahsap, V(0, 0.68, 0.01), BEYAZ);
      const u0 = cx / (HUCRE.w * HUCRE.kol);
      const u1 = (cx + HUCRE.w) / (HUCRE.w * HUCRE.kol);
      const v1 = 1 - cy / (HUCRE.h * HUCRE.sat);
      const v0 = 1 - (cy + HUCRE.h) / (HUCRE.h * HUCRE.sat);
      ek(new THREE.PlaneGeometry(0.74, 0.27), new THREE.Color(0xffffff), V(0, 0.52, 0.04), [
        [u0, v0],
        [u1, v1],
      ]);
    }
    this.atlas.needsUpdate = true;
    const m = y.bitir(this.tabelaMat);
    m.userData.tap = { type: 'dua' };
    this.tabelaMesh = m;
    this.group.add(m);
  }

  /** Çiçekli ağaçların parıltıları ve süzülen taç yaprakları (hepsi tek Points). */
  private kurCicekler() {
    const cicek = [...this.agaclar.values()].filter((k) => k.d.asama === 'cicek');
    const r = rng(17);
    const n = cicek.length * 14;
    const pos = new Float32Array(n * 3);
    const faz = new Float32Array(n);
    cicek.forEach((k, j) => {
      const c = k.lod.position;
      for (let i = 0; i < 14; i++) {
        const a = r() * Math.PI * 2;
        const rr = 0.6 + r() * 1.1;
        pos.set([c.x + Math.cos(a) * rr, 1.6 + r() * 2.4, c.z + Math.sin(a) * rr], (j * 14 + i) * 3);
        faz[j * 14 + i] = r() * 6.28;
      }
    });
    this.parilti.geometry.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('faz', new THREE.BufferAttribute(faz, 1));
    this.parilti.geometry = g;
    this.yaprakTohum = cicek.flatMap((k) => Array.from({ length: 10 }, () => ({ c: k.lod.position.clone(), a: r() * 6.28, rr: 0.4 + r() * 1.2, h: r(), hiz: 0.25 + r() * 0.2 })));
    this.yaprak.geometry.dispose();
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.yaprakTohum.length * 3), 3));
    this.yaprak.geometry = g2;
  }

  /** Yol ekranda mı (animasyon yalnız o zaman). */
  gorunur(camera: THREE.Camera) {
    this.m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.m4);
    return this.frustum.intersectsBox(this.kutu);
  }

  update(t: number, camera: THREE.Camera) {
    // yeni/büyüyen ağaç: zıplayarak büyür (görünmese de biter)
    for (const k of this.agaclar.values()) {
      const a = t - k.born;
      if (a < 1.2) k.lod.scale.setScalar(k.d.boy * (a < 1 ? elastic(Math.max(0.001, a)) : 1));
    }
    if (!this.gorunur(camera)) return;
    this.parMat.uniforms.t.value = t;
    const yp = this.yaprak.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (yp) {
      this.yaprakTohum.forEach((p, i) => {
        const k = (p.h + t * p.hiz * 0.25) % 1;
        yp.setXYZ(i, p.c.x + Math.cos(p.a + k * 2) * p.rr + Math.sin(t + i) * 0.1, 3.2 * (1 - k) + 0.05, p.c.z + Math.sin(p.a + k * 2) * p.rr);
      });
      yp.needsUpdate = true;
    }
    const o = new THREE.Object3D();
    this.damlaYer.forEach((p, i) => {
      o.position.copy(p).add(V(0, Math.abs(Math.sin(t * 2.6 + i)) * 0.25, 0));
      o.rotation.y = t + i;
      o.updateMatrix();
      this.damla.setMatrixAt(i, o.matrix);
    });
    this.damla.instanceMatrix.needsUpdate = true;
  }

  /** Ağacın yeri (kamera ve çocuklar için). */
  yer(id: string) {
    const k = this.agaclar.get(id);
    return k ? { pos: k.lod.position.clone(), yer: k.d.yer, tepe: k.lod.position.clone().add(k.model.tepe.clone().multiplyScalar(k.d.boy)) } : null;
  }
  /** Ağacı kutla: yeniden zıplayarak büyür. */
  kutla(id: string, t: number) {
    const k = this.agaclar.get(id);
    if (k) k.born = t;
  }
  /** Bir noktaya en yakın ağaç (tabelaya ya da damlaya dokununca). */
  enYakin(p: THREE.Vector3) {
    let en: string | null = null;
    let d = 3;
    for (const [id, k] of this.agaclar) {
      const x = Math.hypot(k.lod.position.x - p.x, k.lod.position.z - p.z);
      if (x < d) [d, en] = [x, id];
    }
    return en;
  }
  get sayi() {
    return this.agaclar.size;
  }
  ids() {
    return [...this.agaclar.keys()];
  }
}

function elastic(x: number) {
  return x >= 1 ? 1 : Math.pow(2, -9 * x) * Math.sin(((x * 10 - 0.75) * (2 * Math.PI)) / 3) + 1;
}
