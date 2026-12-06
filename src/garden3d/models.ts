// Bahçenin 3B modelleri: hepsi basit geometrilerden kod ile kurulur (dış dosya yok, çevrimdışı çalışır).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type MatOpts = { flat?: boolean; rough?: number; emissive?: number; ei?: number; transparent?: boolean; opacity?: number; side?: THREE.Side };
const cache = new Map<string, THREE.MeshStandardMaterial>();

/** Paylaşılan malzeme (aynı renk bir kez oluşturulur). */
export function mat(color: number, o: MatOpts = {}) {
  const key = `${color}|${JSON.stringify(o)}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: o.rough ?? 0.85,
      metalness: 0,
      flatShading: o.flat ?? false,
      emissive: o.emissive ?? 0x000000,
      emissiveIntensity: o.ei ?? 1,
      transparent: o.transparent ?? false,
      opacity: o.opacity ?? 1,
      side: o.side ?? THREE.FrontSide,
    });
    cache.set(key, m);
  }
  return m;
}

type Place = { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number; sx?: number; sy?: number; sz?: number; shadow?: boolean };

export function mesh(geo: THREE.BufferGeometry, m: THREE.Material, p: Place = {}) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(p.x ?? 0, p.y ?? 0, p.z ?? 0);
  o.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
  const s = p.s ?? 1;
  o.scale.set((p.sx ?? 1) * s, (p.sy ?? 1) * s, (p.sz ?? 1) * s);
  o.castShadow = p.shadow ?? true;
  o.receiveShadow = true;
  return o;
}

export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const sph = (r: number, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
export const cyl = (rt: number, rb: number, h: number, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const ico = (r: number, d = 1) => new THREE.IcosahedronGeometry(r, d);
export const cone = (r: number, h: number, seg = 12) => new THREE.ConeGeometry(r, h, seg);

export const C = {
  grass: 0x8fd16a,
  grassD: 0x6fb850,
  soil: 0x6b4423,
  soilD: 0x553519,
  wood: 0xa0703e,
  woodD: 0x7a5230,
  wall: 0xfff1d6,
  roof: 0xc8553d,
  roofD: 0xa9432f,
  white: 0xffffff,
  glass: 0x9fd3f0,
  leaf: 0x5cae5a,
  leafD: 0x3f8f45,
  leafL: 0x7cc96a,
  trunk: 0x8a5a33,
  skin: 0xf6cfa9,
  stone: 0xc9c2b4,
};

// ---------- Ev ----------
export function house() {
  const g = new THREE.Group();
  g.add(mesh(box(4.4, 0.3, 3.4), mat(0xb8a68e), { y: 0.15 }));
  g.add(mesh(box(4, 2.4, 3), mat(C.wall), { y: 1.5 }));
  // Ahşap köşe dikmeleri ve kuşak
  for (const x of [-2, 2]) for (const z of [-1.5, 1.5]) g.add(mesh(box(0.2, 2.5, 0.2), mat(C.woodD), { x, y: 1.5, z }));
  g.add(mesh(box(4.1, 0.14, 3.1), mat(C.woodD), { y: 2.7 }));
  // Üçgen alın duvarı
  const tri = new THREE.Shape();
  tri.moveTo(-2, 0);
  tri.lineTo(0, 1.45);
  tri.lineTo(2, 0);
  tri.closePath();
  const gable = new THREE.ExtrudeGeometry(tri, { depth: 3, bevelEnabled: false });
  gable.translate(0, 0, -1.5);
  g.add(mesh(gable, mat(C.wall), { y: 2.75 }));
  // Çatı kiremitleri: iki eğimli plaka + mahya
  const ang = Math.atan2(1.6, 2.4);
  const len = Math.hypot(2.4, 1.6) + 0.45;
  for (const sgn of [-1, 1]) {
    const slab = new THREE.Group();
    slab.position.set(sgn * 1.2, 2.75 + 0.8 + 0.12, 0);
    slab.rotation.z = -sgn * ang;
    slab.add(mesh(box(len, 0.16, 3.7), mat(C.roof)));
    // kiremit sıraları
    for (let i = 0; i < 5; i++) slab.add(mesh(box(len, 0.05, 0.12), mat(C.roofD), { y: 0.1, z: -1.6 + i * 0.8 }));
    for (let i = 0; i < 4; i++) slab.add(mesh(box(0.06, 0.04, 3.7), mat(C.roofD), { x: -len / 2 + 0.4 + i * (len - 0.8) / 3, y: 0.09 }));
    g.add(slab);
  }
  g.add(mesh(cyl(0.13, 0.13, 3.8), mat(C.roofD), { y: 4.42, rx: Math.PI / 2 }));
  // Baca
  g.add(mesh(box(0.55, 1.4, 0.55), mat(0xb5523b), { x: 1.15, y: 4.2, z: -0.6 }));
  g.add(mesh(box(0.68, 0.14, 0.68), mat(0x8e3f2d), { x: 1.15, y: 4.92, z: -0.6 }));
  // Kapı
  g.add(mesh(box(1, 1.65, 0.1), mat(C.white), { y: 1.12, z: 1.52 }));
  g.add(mesh(box(0.82, 1.5, 0.12), mat(0x8a5a33), { y: 1.05, z: 1.53 }));
  for (let i = 0; i < 3; i++) g.add(mesh(box(0.7, 0.04, 0.02), mat(0x6e4626), { y: 0.55 + i * 0.45, z: 1.6 }));
  g.add(mesh(sph(0.05), mat(0xf2c14e, { rough: 0.3 }), { x: 0.28, y: 1.05, z: 1.62 }));
  // Basamaklar
  g.add(mesh(box(1.4, 0.15, 0.5), mat(C.stone), { y: 0.08, z: 1.95 }));
  // Kapı lambası
  g.add(mesh(box(0.14, 0.22, 0.14), mat(0xffe9a8, { emissive: 0xffd36b, ei: 0.6 }), { x: -0.7, y: 1.9, z: 1.6 }));
  // Pencereler (ön ve yanlar) + çiçek kutuları
  const win = (x: number, z: number, ry: number, flowers = true) => {
    const w = new THREE.Group();
    w.position.set(x, 1.65, z);
    w.rotation.y = ry;
    w.add(mesh(box(0.95, 0.95, 0.08), mat(C.white)));
    w.add(mesh(box(0.76, 0.76, 0.1), mat(C.glass, { rough: 0.2, emissive: 0x3a6e8c, ei: 0.25 })));
    w.add(mesh(box(0.06, 0.76, 0.12), mat(C.white)));
    w.add(mesh(box(0.76, 0.06, 0.12), mat(C.white)));
    // panjurlar
    for (const sx of [-1, 1]) w.add(mesh(box(0.3, 0.95, 0.05), mat(0x5aa9e6), { x: sx * 0.66, z: 0.02 }));
    if (flowers) {
      w.add(mesh(box(1, 0.2, 0.26), mat(C.wood), { y: -0.58, z: 0.14 }));
      const cols = [0xff6f91, 0xffd166, 0xff8fab, 0xb388ff, 0xff6f91];
      cols.forEach((c, i) => {
        w.add(mesh(sph(0.075, 8, 6), mat(c), { x: -0.38 + i * 0.19, y: -0.42, z: 0.18 }));
        w.add(mesh(sph(0.06, 6, 5), mat(C.leaf), { x: -0.3 + i * 0.19, y: -0.46, z: 0.24 }));
      });
    }
    g.add(w);
  };
  win(-1.25, 1.52, 0);
  win(1.25, 1.52, 0);
  win(2.02, 0, Math.PI / 2);
  win(-2.02, 0, -Math.PI / 2);
  // Alında yuvarlak pencere
  g.add(mesh(cyl(0.34, 0.34, 0.08, 20), mat(C.white), { y: 3.35, z: 1.52, rx: Math.PI / 2 }));
  g.add(mesh(cyl(0.26, 0.26, 0.1, 20), mat(C.glass, { rough: 0.2, emissive: 0x3a6e8c, ei: 0.25 }), { y: 3.35, z: 1.53, rx: Math.PI / 2 }));
  return { group: g, chimney: new THREE.Vector3(1.15, 5.1, -0.6) };
}

// ---------- Ahır ----------
export function barn() {
  const g = new THREE.Group();
  const red = mat(0xc0392b);
  g.add(mesh(box(3, 2.4, 2.6), red, { y: 1.2 }));
  const tri = new THREE.Shape();
  tri.moveTo(-1.5, 0);
  tri.lineTo(0, 1.2);
  tri.lineTo(1.5, 0);
  tri.closePath();
  const gable = new THREE.ExtrudeGeometry(tri, { depth: 2.6, bevelEnabled: false });
  gable.translate(0, 0, -1.3);
  g.add(mesh(gable, red, { y: 2.4 }));
  const ang = Math.atan2(1.2, 1.5);
  const len = Math.hypot(1.5, 1.2) + 0.35;
  for (const sgn of [-1, 1]) g.add(mesh(box(len, 0.14, 2.9), mat(0x6d6a75), { x: sgn * 0.75, y: 3.08, z: 0, rz: -sgn * ang }));
  // Beyaz çerçeveler
  const w = mat(C.white);
  for (const x of [-1.5, 1.5]) g.add(mesh(box(0.12, 2.4, 0.12), w, { x, y: 1.2, z: 1.31 }));
  g.add(mesh(box(3.05, 0.12, 0.12), w, { y: 2.4, z: 1.31 }));
  // Büyük kapı ve X
  g.add(mesh(box(1.3, 1.6, 0.06), mat(0xa93226), { y: 0.8, z: 1.31 }));
  g.add(mesh(box(1.42, 1.72, 0.04), w, { y: 0.82, z: 1.3 }));
  g.add(mesh(box(1.3, 1.6, 0.06), mat(0xa93226), { y: 0.8, z: 1.33 }));
  for (const sgn of [-1, 1]) g.add(mesh(box(0.1, 2, 0.04), w, { y: 0.8, z: 1.37, rz: sgn * Math.atan2(1.3, 1.6) }));
  // Saman penceresi
  g.add(mesh(box(0.6, 0.5, 0.06), w, { y: 2.85, z: 1.31 }));
  g.add(mesh(box(0.48, 0.38, 0.08), mat(0xe8c25a), { y: 2.85, z: 1.32 }));
  // Saman balyaları
  const hay = mat(0xe8c25a, { flat: true });
  g.add(mesh(cyl(0.42, 0.42, 0.7, 14), hay, { x: 1.9, y: 0.42, z: 1.2, rz: Math.PI / 2 }));
  g.add(mesh(cyl(0.42, 0.42, 0.7, 14), hay, { x: 2.1, y: 0.42, z: 0.2, rz: Math.PI / 2, ry: 0.4 }));
  return g;
}

// ---------- Ağaçlar ----------
export function tree(o: { apples?: boolean; s?: number; dark?: boolean } = {}) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.13, 0.2, 1.3, 8), mat(C.trunk, { flat: true }), { y: 0.65 }));
  const greens = o.dark ? [C.leafD, 0x37803d, C.leafD] : [C.leaf, C.leafD, C.leafL];
  const blobs: [number, number, number, number][] = [
    [0, 1.75, 0, 0.75],
    [0.45, 1.5, 0.1, 0.55],
    [-0.45, 1.55, -0.05, 0.58],
    [0.05, 2.2, -0.05, 0.55],
    [0, 1.5, 0.4, 0.5],
  ];
  blobs.forEach(([x, y, z, r], i) => g.add(mesh(ico(r, 1), mat(greens[i % 3], { flat: true }), { x, y, z })));
  if (o.apples) {
    const red = mat(0xe53935, { rough: 0.45 });
    const pts: [number, number, number][] = [
      [0.5, 1.9, 0.45], [-0.4, 1.75, 0.55], [0.15, 1.45, 0.75], [0.7, 1.45, 0.3], [-0.65, 1.4, 0.3], [-0.1, 2.35, 0.4], [0.35, 2.15, 0.45],
    ];
    for (const [x, y, z] of pts) g.add(mesh(sph(0.1, 10, 8), red, { x, y, z }));
  }
  g.scale.setScalar(o.s ?? 1);
  return g;
}

export function pine(s = 1) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.1, 0.14, 0.6, 6), mat(C.trunk), { y: 0.3 }));
  const gr = mat(0x2f7d4a, { flat: true });
  [0, 1, 2].forEach((i) => g.add(mesh(cone(0.9 - i * 0.22, 1.1, 8), gr, { y: 0.9 + i * 0.6 })));
  g.scale.setScalar(s);
  return g;
}

/** Salıncaklı büyük ağaç. seat: çocuğun oturacağı grup; pivot: sallanan kısım. */
export function swingTree() {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.22, 0.34, 2.6, 9), mat(C.trunk, { flat: true }), { y: 1.3 }));
  // yan dal
  g.add(mesh(cyl(0.09, 0.14, 1.9, 7), mat(C.trunk, { flat: true }), { x: 0.85, y: 2.55, rz: -1.25 }));
  const blobs: [number, number, number, number][] = [
    [0, 3.2, 0, 1.15], [1.0, 3.0, 0.2, 0.85], [-0.9, 2.95, 0.1, 0.85], [0.2, 3.9, -0.1, 0.8], [1.6, 2.85, -0.2, 0.6], [0.3, 2.9, 0.8, 0.7],
  ];
  const greens = [C.leaf, C.leafD, C.leafL];
  blobs.forEach(([x, y, z, r], i) => g.add(mesh(ico(r, 1), mat(greens[i % 3], { flat: true }), { x, y, z })));
  const pivot = new THREE.Group();
  pivot.position.set(1.15, 2.58, 0);
  const rope = mat(0xd9c39a);
  // İpler yan yana (x), salıncak öne-arkaya (z) sallanır: pivot.rotation.x
  for (const x of [-0.27, 0.27]) pivot.add(mesh(cyl(0.02, 0.02, 1.95, 5), rope, { x, y: -0.98 }));
  const seat = new THREE.Group();
  seat.position.y = -1.95;
  seat.add(mesh(box(0.68, 0.07, 0.34), mat(C.wood)));
  pivot.add(seat);
  g.add(pivot);
  return { group: g, pivot, seat };
}

// ---------- Çit ----------
export function fence(len: number) {
  const g = new THREE.Group();
  const w = mat(0xf3ead8);
  const n = Math.max(2, Math.round(len / 0.7) + 1);
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i * len) / (n - 1);
    g.add(mesh(box(0.1, 0.62, 0.1), w, { x, y: 0.31 }));
    g.add(mesh(cone(0.075, 0.12, 4), w, { x, y: 0.68, ry: Math.PI / 4 }));
  }
  g.add(mesh(box(len, 0.07, 0.05), w, { y: 0.45, z: 0.06 }));
  g.add(mesh(box(len, 0.07, 0.05), w, { y: 0.22, z: 0.06 }));
  return g;
}

// ---------- Tarla parseli ----------
export function plot(size = 1.1) {
  const g = new THREE.Group();
  const wood = mat(C.wood);
  const t = 0.1;
  for (const s of [-1, 1]) {
    g.add(mesh(box(size + t, 0.26, t), wood, { y: 0.13, z: (s * size) / 2 }));
    g.add(mesh(box(t, 0.26, size + t), wood, { x: (s * size) / 2, y: 0.13 }));
  }
  const soilMat = mat(C.soil).clone(); // parlayabilsin diye kendi malzemesi
  const soil = mesh(box(size - 0.04, 0.2, size - 0.04), soilMat, { y: 0.1, shadow: false });
  soil.userData.keep = true;
  g.add(soil);
  // karık izleri
  for (let i = -1; i <= 1; i++) g.add(mesh(box(size - 0.16, 0.03, 0.07), mat(C.soilD), { y: 0.205, z: i * 0.3, shadow: false }));
  return { group: g, soil: soilMat };
}

// ---------- Bitkiler ----------
function stem(h: number, x = 0, z = 0, lean = 0) {
  return mesh(cyl(0.025, 0.03, h, 6), mat(0x4f9a3f), { x, y: h / 2, z, rz: lean });
}
function leaf(x: number, y: number, z: number, ry: number, s = 1) {
  return mesh(sph(0.1, 8, 6), mat(0x5fb04a), { x, y, z, ry, rz: 0.6, sx: 0.45 * s, sy: 1.6 * s, sz: 0.25 * s });
}

const tulipCup = (() => {
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.09, 0.03), new THREE.Vector2(0.13, 0.12), new THREE.Vector2(0.12, 0.22), new THREE.Vector2(0.08, 0.27)];
  return new THREE.LatheGeometry(pts, 10);
})();

function tulip(color: number, h: number) {
  const g = new THREE.Group();
  g.add(stem(h));
  g.add(leaf(0.06, 0.15, 0, 0.3));
  g.add(leaf(-0.06, 0.12, 0.02, Math.PI + 0.3, 0.9));
  g.add(mesh(tulipCup, mat(color, { side: THREE.DoubleSide }), { y: h - 0.02 }));
  return g;
}

function sunflower(h: number) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.035, 0.045, h, 6), mat(0x4f9a3f), { y: h / 2 }));
  g.add(leaf(0.1, h * 0.4, 0, 0.2, 1.4));
  g.add(leaf(-0.1, h * 0.55, 0, Math.PI, 1.3));
  const head = new THREE.Group();
  head.position.set(0, h, 0.04);
  head.rotation.x = -0.35;
  head.add(mesh(cyl(0.14, 0.14, 0.06, 16), mat(0x6b3d1e), { rx: Math.PI / 2 }));
  const pet = mat(0xffc928);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    head.add(mesh(sph(0.1, 8, 6), pet, { x: Math.cos(a) * 0.21, y: Math.sin(a) * 0.21, rz: a + Math.PI / 2, sx: 0.45, sy: 1, sz: 0.2 }));
  }
  g.add(head);
  return g;
}

function blossom(petal: number, center: number, r = 0.11, n = 8) {
  const g = new THREE.Group();
  const pm = mat(petal);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    g.add(mesh(sph(r, 8, 6), pm, { x: Math.cos(a) * r * 1.1, z: Math.sin(a) * r * 1.1, ry: -a, sx: 1, sy: 0.25, sz: 0.5 }));
  }
  g.add(mesh(sph(r * 0.6, 10, 8), mat(center), { y: 0.02, sy: 0.6 }));
  return g;
}

function bush(r: number) {
  const g = new THREE.Group();
  const gr = [C.leafD, C.leaf, 0x4a9a4c];
  [[0, r * 0.9, 0, r], [r * 0.6, r * 0.7, 0.1, r * 0.7], [-r * 0.6, r * 0.7, -0.05, r * 0.72], [0, r * 0.75, r * 0.55, r * 0.6]].forEach(([x, y, z, rr], i) =>
    g.add(mesh(ico(rr, 1), mat(gr[i % 3], { flat: true }), { x, y, z }))
  );
  return g;
}

/** Ekilen bitki modeli (emoji türüne göre). Yere oturur, en fazla ~1.3 birim. */
export function plantModel(kind: string) {
  const g = new THREE.Group();
  if (kind === '🌷') {
    const cols = [0xff4f7b, 0xff8fb1, 0xff4f7b, 0xffd166, 0xe83e6c];
    const spots: [number, number][] = [[0, 0], [0.28, 0.15], [-0.27, 0.12], [0.12, -0.27], [-0.15, -0.25]];
    spots.forEach(([x, z], i) => {
      const t = tulip(cols[i], 0.5 + ((i * 37) % 10) / 50);
      t.position.set(x, 0, z);
      t.rotation.y = i;
      g.add(t);
    });
  } else if (kind === '🌻') {
    const a = sunflower(1.05);
    a.position.set(-0.12, 0, 0);
    const b = sunflower(0.8);
    b.position.set(0.2, 0, 0.15);
    b.rotation.y = 0.3;
    g.add(a, b);
  } else if (kind === '🌹') {
    g.add(bush(0.3));
    const red = mat(0xd61f3c, { flat: true });
    const pts: [number, number, number][] = [[0, 0.62, 0.12], [0.25, 0.5, 0.2], [-0.24, 0.52, 0.18], [0.1, 0.42, 0.38], [-0.12, 0.62, -0.1]];
    for (const [x, y, z] of pts) {
      g.add(mesh(ico(0.09, 0), red, { x, y, z, ry: x * 9 }));
      g.add(mesh(ico(0.06, 0), mat(0xb0122b, { flat: true }), { x, y: y + 0.04, z: z + 0.02 }));
    }
  } else if (kind === '🌼') {
    const spots: [number, number, number][] = [[0, 0, 0.36], [0.27, 0.15, 0.3], [-0.26, 0.1, 0.28], [0.1, -0.26, 0.32], [-0.18, -0.22, 0.26], [0.3, -0.18, 0.24]];
    spots.forEach(([x, z, h], i) => {
      const f = new THREE.Group();
      f.position.set(x, 0, z);
      f.add(stem(h));
      const b = blossom(i % 2 ? 0xffe066 : 0xffffff, 0xf4a259, 0.08, 9);
      b.position.y = h;
      b.rotation.x = -0.3;
      f.add(b);
      g.add(f);
    });
  } else if (kind === '🌳' || kind === '🍎') {
    const t = tree({ apples: kind === '🍎', s: 0.62 });
    g.add(t);
  } else {
    g.add(bush(0.3));
  }
  return g;
}

// ---------- Kedicik ----------
export function kitten() {
  const g = new THREE.Group();
  const fur = mat(0xf0a04b);
  const furL = mat(0xffd6a0);
  const body = new THREE.Group();
  body.add(mesh(sph(0.2, 16, 12), fur, { y: 0.24, sx: 1, sy: 0.85, sz: 1.45 }));
  body.add(mesh(sph(0.14, 12, 10), furL, { y: 0.2, z: 0.12, sx: 1, sy: 0.7, sz: 1.3 }));
  for (let i = 0; i < 3; i++) body.add(mesh(box(0.36, 0.03, 0.04), mat(0xd9822f), { y: 0.38, z: -0.12 + i * 0.12, rx: 0.1, shadow: false }));
  for (const [x, z] of [[-0.1, 0.16], [0.1, 0.16], [-0.1, -0.16], [0.1, -0.16]]) {
    body.add(mesh(cyl(0.045, 0.05, 0.13, 8), fur, { x, y: 0.1, z }));
    body.add(mesh(sph(0.052, 10, 8), furL, { x, y: 0.03, z: z + 0.015, sy: 0.6, sz: 1.2 })); // beyaz patiler
  }
  g.add(body);
  const head = new THREE.Group();
  head.position.set(0, 0.46, 0.27);
  head.add(mesh(sph(0.17, 16, 12), fur, { sx: 1.1 }));
  head.add(mesh(sph(0.09, 10, 8), furL, { y: -0.05, z: 0.11, sx: 1.2, sy: 0.8 }));
  for (const sx of [-1, 1]) {
    head.add(mesh(cone(0.07, 0.14, 4), fur, { x: sx * 0.1, y: 0.15, ry: Math.PI / 4, rz: -sx * 0.25 }));
    head.add(mesh(sph(0.03, 8, 6), mat(0x2b2b2b, { rough: 0.3 }), { x: sx * 0.065, y: 0.02, z: 0.15 }));
    head.add(mesh(sph(0.009, 6, 4), mat(C.white), { x: sx * 0.06, y: 0.035, z: 0.175, shadow: false }));
  }
  head.add(mesh(sph(0.022, 8, 6), mat(0xff8fab), { y: -0.03, z: 0.19 }));
  // kulak içi, alında çizgiler, bıyıklar
  for (const sx of [-1, 1]) {
    head.add(mesh(cone(0.04, 0.09, 4), mat(0xffb3c6), { x: sx * 0.1, y: 0.14, z: 0.02, ry: Math.PI / 4, rz: -sx * 0.25, shadow: false }));
    for (const k of [-1, 0, 1]) head.add(mesh(cyl(0.003, 0.003, 0.16, 3), mat(0xfafafa), { x: sx * 0.12, y: -0.035 + k * 0.018, z: 0.16, rz: Math.PI / 2 + sx * k * 0.15, ry: -sx * 0.25, shadow: false }));
  }
  for (const k of [-1, 0, 1]) head.add(mesh(box(0.022, 0.07, 0.02), mat(0xd9822f), { x: k * 0.04, y: 0.11, z: 0.12 - Math.abs(k) * 0.01, rx: -0.5, shadow: false }));
  g.add(head);
  // kuyruk
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.3, -0.26),
    new THREE.Vector3(0, 0.42, -0.42),
    new THREE.Vector3(0.05, 0.62, -0.46),
    new THREE.Vector3(0.12, 0.7, -0.38),
  ]);
  const tail = new THREE.Group();
  tail.add(mesh(new THREE.TubeGeometry(curve, 12, 0.04, 6), fur));
  g.add(tail);
  freeze(body);
  freeze(head);
  freeze(tail);
  return { group: g, head, tail, body };
}

// ---------- Kedinin oyuncakları ----------
/** Oyuncağın hareketi: world.ts canlandırır. */
export type ToyAnim = 'none' | 'roll' | 'fly' | 'bob' | 'scurry' | 'sway' | 'flop';

/** Kedinin hediyeleri: her biri ayrı model. userData.anim ile nasıl hareket edeceği söylenir. */
export function toyModel(kind: string) {
  const g = new THREE.Group();
  let anim: ToyAnim = 'none';
  const inner = new THREE.Group(); // dönen/sallanan kısım
  g.add(inner);
  if (kind === '🧶') {
    // yün yumağı: sarılmış ip halkaları + yerde uzanan ip
    const pink = mat(0xe84a7f, { rough: 1 });
    inner.position.y = 0.17;
    inner.add(mesh(sph(0.17, 18, 14), pink));
    for (let i = 0; i < 7; i++) inner.add(mesh(new THREE.TorusGeometry(0.168, 0.014, 5, 28), mat(i % 2 ? 0xc2185b : 0xf06292, { rough: 1 }), { rx: i * 0.9, ry: i * 1.37, shadow: false }));
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.12, 0.03, 0.1), new THREE.Vector3(0.35, 0.015, 0.2), new THREE.Vector3(0.5, 0.015, 0.05), new THREE.Vector3(0.7, 0.015, 0.18)]);
    g.add(mesh(new THREE.TubeGeometry(curve, 20, 0.012, 5), pink, { shadow: false }));
    anim = 'roll';
  } else if (kind === '🐟') {
    // peluş balık
    inner.position.y = 0.09;
    inner.add(mesh(sph(0.13, 16, 12), mat(0x4fa3e0), { sx: 1.7, sy: 0.75, sz: 0.6 }));
    inner.add(mesh(sph(0.11, 14, 10), mat(0xbfe6ff), { y: -0.03, sx: 1.5, sy: 0.5, sz: 0.55 }));
    for (let i = 0; i < 3; i++) inner.add(mesh(new THREE.TorusGeometry(0.075 - i * 0.008, 0.014, 5, 16), mat(0xff9f43), { x: -0.05 + i * 0.09, rx: 0, ry: Math.PI / 2, sx: 1, sy: 1.1, shadow: false }));
    inner.add(mesh(cone(0.1, 0.16, 4), mat(0xff9f43), { x: -0.27, rz: Math.PI / 2, sx: 1, sz: 0.25 }));
    inner.add(mesh(cone(0.05, 0.1, 4), mat(0xff9f43), { y: 0.1, rz: 0.4, sz: 0.25 }));
    for (const s of [-1, 1]) {
      inner.add(mesh(sph(0.03, 10, 8), mat(C.white), { x: 0.15, y: 0.03, z: s * 0.06 }));
      inner.add(mesh(sph(0.016, 8, 6), mat(0x222222, { rough: 0.3 }), { x: 0.17, y: 0.03, z: s * 0.08, shadow: false }));
    }
    anim = 'flop';
  } else if (kind === '🎀') {
    // kurdele: iki ilmek, düğüm, iki kuyruk
    const red = mat(0xff4f87, { rough: 0.5 });
    inner.position.y = 0.14;
    for (const s of [-1, 1]) {
      inner.add(mesh(new THREE.TorusGeometry(0.09, 0.035, 8, 20), red, { x: s * 0.1, sx: 1.25, sy: 0.85, sz: 0.5, rz: s * 0.25 }));
      inner.add(mesh(box(0.05, 0.16, 0.02), red, { x: s * 0.05, y: -0.1, rz: s * 0.45 }));
    }
    inner.add(mesh(sph(0.045, 12, 10), mat(0xd81b60, { rough: 0.5 }), { sx: 1.1 }));
  } else if (kind === '🦋') {
    // kelebek (havada döner)
    const wing = mat(0x9c6ade, { side: THREE.DoubleSide });
    const wing2 = mat(0xffd54f, { side: THREE.DoubleSide });
    const L = new THREE.Group();
    const R = new THREE.Group();
    for (const [grp, s] of [[L, -1], [R, 1]] as [THREE.Group, number][]) {
      grp.add(mesh(new THREE.CircleGeometry(0.12, 14), wing, { x: s * 0.1, z: -0.03, sx: 1, sy: 0.85, rx: -Math.PI / 2, shadow: false }));
      grp.add(mesh(new THREE.CircleGeometry(0.08, 12), wing2, { x: s * 0.08, z: 0.09, rx: -Math.PI / 2, shadow: false }));
      grp.add(mesh(new THREE.CircleGeometry(0.03, 10), mat(C.white, { side: THREE.DoubleSide }), { x: s * 0.12, y: 0.002, z: -0.04, rx: -Math.PI / 2, shadow: false }));
    }
    inner.add(L, R, mesh(cyl(0.015, 0.015, 0.18, 6), mat(0x333333), { rx: Math.PI / 2 }));
    g.userData.wings = [L, R];
    anim = 'fly';
  } else if (kind === '🧸') {
    // oturan oyuncak ayı
    const b = mat(0xb07442);
    const l = mat(0xe8c39a);
    g.add(mesh(sph(0.15, 14, 12), b, { y: 0.15, sy: 1.1, sz: 0.9 }));
    g.add(mesh(sph(0.1, 12, 10), l, { y: 0.14, z: 0.07, sy: 1.15, sz: 0.6 }));
    g.add(mesh(sph(0.115, 14, 12), b, { y: 0.36 }));
    g.add(mesh(sph(0.055, 10, 8), l, { y: 0.33, z: 0.09, sz: 0.8 }));
    g.add(mesh(sph(0.018, 8, 6), mat(0x2b1a10, { rough: 0.3 }), { y: 0.35, z: 0.14 }));
    for (const s of [-1, 1]) {
      g.add(mesh(sph(0.045, 10, 8), b, { x: s * 0.09, y: 0.46, z: -0.01 }));
      g.add(mesh(sph(0.025, 8, 6), l, { x: s * 0.09, y: 0.46, z: 0.02 }));
      g.add(mesh(sph(0.016, 8, 6), mat(0x1a1a1a, { rough: 0.3 }), { x: s * 0.04, y: 0.39, z: 0.1 }));
      g.add(mesh(sph(0.05, 10, 8), b, { x: s * 0.15, y: 0.2, z: 0.06, sy: 1.3 }));
      g.add(mesh(sph(0.06, 10, 8), b, { x: s * 0.08, y: 0.05, z: 0.12, sz: 1.4 }));
      g.add(mesh(sph(0.035, 8, 6), l, { x: s * 0.08, y: 0.05, z: 0.2 }));
    }
    g.add(mesh(new THREE.TorusGeometry(0.075, 0.018, 6, 16), mat(0xe53935), { y: 0.27, rx: Math.PI / 2 }));
  } else if (kind === '🛏️') {
    // yuvarlak peluş kedi yatağı (kedi üstünde oturur)
    g.add(mesh(cyl(0.42, 0.44, 0.1, 28), mat(0x6c4bb6), { y: 0.05 }));
    g.add(mesh(new THREE.TorusGeometry(0.38, 0.1, 12, 32), mat(0x8e6bd8, { rough: 1 }), { y: 0.15, rx: Math.PI / 2 }));
    g.add(mesh(cyl(0.3, 0.3, 0.08, 28), mat(0xe9defa, { rough: 1 }), { y: 0.12 }));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(mesh(sph(0.025, 8, 6), mat(C.white), { x: Math.cos(a) * 0.38, y: 0.26, z: Math.sin(a) * 0.38, shadow: false }));
    }
  } else if (kind === '🐭') {
    // fare oyuncağı (koşturur)
    const grey = mat(0x9e9e9e, { rough: 1 });
    inner.add(mesh(sph(0.08, 14, 10), grey, { y: 0.065, sx: 0.8, sy: 0.75, sz: 1.35 }));
    inner.add(mesh(cone(0.045, 0.08, 10), grey, { y: 0.06, z: 0.13, rx: Math.PI / 2 }));
    inner.add(mesh(sph(0.014, 6, 4), mat(0xff8fab), { y: 0.06, z: 0.175, shadow: false }));
    for (const s of [-1, 1]) {
      inner.add(mesh(cyl(0.035, 0.035, 0.008, 12), mat(0xffb3c6), { x: s * 0.045, y: 0.12, z: 0.05, rx: Math.PI / 2, rz: s * 0.3, shadow: false }));
      inner.add(mesh(sph(0.01, 6, 4), mat(0x111111), { x: s * 0.025, y: 0.08, z: 0.13, shadow: false }));
    }
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.05, -0.1), new THREE.Vector3(0.03, 0.03, -0.2), new THREE.Vector3(-0.04, 0.02, -0.3), new THREE.Vector3(0.02, 0.015, -0.38)]);
    inner.add(mesh(new THREE.TubeGeometry(curve, 12, 0.007, 4), mat(0xff8fab), { shadow: false }));
    anim = 'scurry';
  } else if (kind === '⚽') {
    // içinde çıngırak olan delikli top
    inner.position.y = 0.12;
    const cols = [0x29b6f6, 0xffca28, 0xef5350];
    for (let i = 0; i < 3; i++) inner.add(mesh(new THREE.TorusGeometry(0.12, 0.018, 8, 28), mat(cols[i], { rough: 0.4 }), { rx: i === 1 ? Math.PI / 2 : 0, ry: i === 2 ? Math.PI / 2 : 0 }));
    inner.add(mesh(sph(0.045, 12, 10), mat(0xffd54f, { rough: 0.25, emissive: 0x8a6d00, ei: 0.25 })));
    anim = 'roll';
  } else if (kind === '🪶') {
    // tüylü olta: yere saplı sap, ucunda sallanan tüyler
    g.add(mesh(cyl(0.012, 0.016, 0.9, 6), mat(0x8d6e63), { x: 0, y: 0.42, rz: -0.35 }));
    inner.position.set(0.3, 0.84, 0);
    inner.add(mesh(cyl(0.004, 0.004, 0.3, 4), mat(0xeeeeee), { y: -0.15, shadow: false }));
    const fc = [0xff7043, 0x26c6da, 0xab47bc, 0xffee58];
    fc.forEach((c, i) => inner.add(mesh(cone(0.035, 0.22, 6), mat(c, { rough: 1 }), { y: -0.38, x: (i - 1.5) * 0.03, rz: (i - 1.5) * 0.35, sz: 0.35 })));
    anim = 'sway';
  } else if (kind === '🥣') {
    // mama ve su kabı
    const bowl = (x: number, color: number, fill: number, kibble: boolean) => {
      const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.16, 0), new THREE.Vector2(0.2, 0.1), new THREE.Vector2(0.18, 0.11), new THREE.Vector2(0.15, 0.03), new THREE.Vector2(0, 0.03)];
      g.add(mesh(new THREE.LatheGeometry(pts, 24), mat(color, { rough: 0.35, side: THREE.DoubleSide }), { x }));
      if (kibble) for (let i = 0; i < 14; i++) g.add(mesh(sph(0.025, 6, 4), mat(i % 3 ? 0xa0632b : 0xc98a4b), { x: x + Math.cos(i * 2.3) * 0.09 * ((i % 4) / 4 + 0.2), y: 0.07, z: Math.sin(i * 2.3) * 0.09 * ((i % 4) / 4 + 0.2), shadow: false }));
      else g.add(mesh(cyl(0.155, 0.155, 0.01, 20), mat(fill, { rough: 0.1, emissive: 0x0d47a1, ei: 0.15 }), { x, y: 0.07, shadow: false }));
    };
    bowl(-0.22, 0xff8a65, 0, true);
    bowl(0.22, 0x4fc3f7, 0x81d4fa, false);
    g.add(mesh(box(0.8, 0.02, 0.42), mat(0xfff3e0), { y: 0.01, shadow: false }));
  } else if (kind === '🏰') {
    // kedi şatosu (tırmalama kulesi)
    const post = mat(0xd7b98e, { rough: 1, flat: true });
    const plush = mat(0x8e6bd8, { rough: 1 });
    g.add(mesh(box(0.9, 0.08, 0.7), plush, { y: 0.04 }));
    for (const [x, z, h] of [[-0.28, -0.18, 0.75], [0.3, 0.15, 1.15], [0.28, -0.2, 0.55]] as [number, number, number][]) {
      g.add(mesh(cyl(0.06, 0.06, h, 10), post, { x, y: h / 2 + 0.08, z }));
      for (let i = 0; i < Math.floor(h / 0.12); i++) g.add(mesh(new THREE.TorusGeometry(0.062, 0.008, 4, 12), mat(0xbf9b6a), { x, y: 0.14 + i * 0.12, z, rx: Math.PI / 2, shadow: false }));
    }
    g.add(mesh(cyl(0.24, 0.24, 0.06, 20), plush, { x: -0.28, y: 0.86, z: -0.18 }));
    g.add(mesh(cyl(0.22, 0.22, 0.06, 20), plush, { x: 0.3, y: 1.26, z: 0.15 }));
    // kutu ev, yuvarlak kapı
    g.add(mesh(box(0.42, 0.36, 0.38), plush, { x: 0.28, y: 0.78, z: -0.2 }));
    g.add(mesh(cyl(0.11, 0.11, 0.02, 18), mat(0x3a2a6a), { x: 0.28, y: 0.76, z: -0.005, rx: Math.PI / 2, shadow: false }));
    // sarkan ponpon
    g.add(mesh(cyl(0.004, 0.004, 0.3, 4), mat(0xeeeeee), { x: -0.45, y: 0.72, z: -0.18, shadow: false }));
    g.add(mesh(sph(0.05, 10, 8), mat(0xffca28, { rough: 1 }), { x: -0.45, y: 0.56, z: -0.18 }));
  } else if (kind === '🧺') {
    // hasır sepet, içinde battaniye
    const wick = mat(0xc89b5e, { rough: 1, flat: true });
    const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.3, 0), new THREE.Vector2(0.36, 0.22), new THREE.Vector2(0.34, 0.23), new THREE.Vector2(0.28, 0.03), new THREE.Vector2(0, 0.03)];
    g.add(mesh(new THREE.LatheGeometry(pts, 26), wick, { sz: 0.8 }));
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.TorusGeometry(0.31 + i * 0.012, 0.012, 4, 30), mat(0xa77b43, { rough: 1 }), { y: 0.04 + i * 0.055, rx: Math.PI / 2, sy: 0.8, shadow: false }));
    g.add(mesh(sph(0.28, 16, 10), mat(0x81c784, { rough: 1 }), { y: 0.15, sy: 0.35, sz: 0.75 }));
    g.add(mesh(new THREE.TorusGeometry(0.3, 0.02, 6, 24, Math.PI), wick, { y: 0.22 }));
  } else if (kind === '🌈') {
    // gökkuşağı tüneli
    const cols = [0xef5350, 0xffa726, 0xffee58, 0x66bb6a, 0x42a5f5, 0xab47bc];
    cols.forEach((c, i) => g.add(mesh(new THREE.TorusGeometry(0.34, 0.065, 8, 24, Math.PI), mat(c, { rough: 0.9 }), { z: -0.4 + i * 0.16 })));
    g.add(mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.9, 24, 1, true, -Math.PI / 2, Math.PI), mat(0x5b4a85, { side: THREE.BackSide, rough: 1 }), { rx: -Math.PI / 2, shadow: false }));
    g.add(mesh(box(0.66, 0.01, 0.9), mat(0xd1c4e9), { y: 0.005, shadow: false }));
  } else if (kind === '🎈') {
    // uçan balonlar (ağırlığa bağlı)
    g.add(mesh(cyl(0.07, 0.08, 0.08, 10), mat(0xffd54f, { rough: 0.4 }), { y: 0.04 }));
    const cols = [0xff5c8a, 0x4fc3f7, 0xffca28];
    cols.forEach((c, i) => {
      const b = new THREE.Group();
      b.position.set((i - 1) * 0.16, 1.15 + (i % 2) * 0.18, (i % 2) * 0.08);
      b.add(mesh(sph(0.16, 18, 14), mat(c, { rough: 0.25, emissive: c, ei: 0.08 }), { sy: 1.18 }));
      b.add(mesh(cone(0.03, 0.05, 6), mat(c), { y: -0.2, rx: Math.PI }));
      b.add(mesh(sph(0.03, 6, 4), mat(C.white, { emissive: 0xffffff, ei: 0.5 }), { x: -0.06, y: 0.07, z: 0.12, shadow: false }));
      inner.add(b);
      const len = b.position.length();
      const str = mesh(cyl(0.004, 0.004, len, 4), mat(0xffffff), { shadow: false });
      str.position.copy(b.position.clone().multiplyScalar(0.5)).setY(b.position.y / 2 + 0.04);
      str.lookAt(b.position.clone().setY(b.position.y + 0.04));
      str.rotateX(Math.PI / 2);
      inner.add(str);
    });
    anim = 'bob';
  }
  g.userData.anim = anim;
  g.userData.inner = inner;
  return g;
}

/** Kedi köşesi: yuvarlak ahşap platform, kulübe, minder. */
export function catCorner() {
  const g = new THREE.Group();
  const plank = mat(0xc08a52, { rough: 0.9 });
  const plankD = mat(0x9c6b3c, { rough: 0.9 });
  g.add(mesh(cyl(1.22, 1.26, 0.12, 36), plankD, { y: 0.06 }));
  for (let i = -5; i <= 5; i++) {
    const w = 2 * Math.sqrt(Math.max(0, 1.18 * 1.18 - (i * 0.21) ** 2));
    if (w > 0.1) g.add(mesh(box(0.19, 0.03, w), i % 2 ? plank : mat(0xb57f49, { rough: 0.9 }), { x: i * 0.21, y: 0.125, shadow: false }));
  }
  // kulübe (arka)
  const hut = new THREE.Group();
  hut.position.set(-0.15, 0, -1.6);
  hut.add(mesh(box(0.95, 0.7, 0.8), mat(0xf6e3c4), { y: 0.35 }));
  const ang = Math.atan2(0.4, 0.5);
  for (const sgn of [-1, 1]) hut.add(mesh(box(0.72, 0.07, 0.95), mat(0x5c9ded), { x: sgn * 0.27, y: 0.88, rz: -sgn * ang }));
  const tri = new THREE.Shape();
  tri.moveTo(-0.475, 0);
  tri.lineTo(0, 0.4);
  tri.lineTo(0.475, 0);
  tri.closePath();
  const gable = new THREE.ExtrudeGeometry(tri, { depth: 0.8, bevelEnabled: false });
  gable.translate(0, 0, -0.4);
  hut.add(mesh(gable, mat(0xf6e3c4), { y: 0.7 }));
  hut.add(mesh(cyl(0.22, 0.22, 0.04, 22), mat(0x3e2a1c), { y: 0.33, z: 0.4, rx: Math.PI / 2, shadow: false }));
  hut.add(mesh(box(0.5, 0.12, 0.04), mat(C.wood), { y: 0.62, z: 0.41, shadow: false }));
  hut.add(mesh(sph(0.04, 8, 6), mat(0xff8fab), { y: 0.62, z: 0.44, shadow: false }));
  g.add(hut);
  // minder (yatak yoksa kedi bunun üstünde)
  const mat0 = mesh(cyl(0.36, 0.38, 0.06, 24), mat(0xffb74d, { rough: 1 }), { y: 0.15 });
  mat0.userData.keep = true;
  g.add(mat0);
  // ahşap korkuluk direkleri ve fenerler
  for (const a of [2.2, 2.7, 3.6, 4.1]) {
    g.add(mesh(cyl(0.05, 0.06, 0.55, 8), plankD, { x: Math.sin(a) * 1.18, y: 0.38, z: Math.cos(a) * 1.18 }));
    g.add(mesh(sph(0.07, 10, 8), mat(0xfff3c4, { emissive: 0xffd36b, ei: 0.7 }), { x: Math.sin(a) * 1.18, y: 0.7, z: Math.cos(a) * 1.18, shadow: false }));
  }
  return { group: g, cushion: mat0 };
}

// ---------- Su birikintisi (gölet) ve ördek ----------
export function pond() {
  const g = new THREE.Group();
  g.add(mesh(cyl(1.5, 1.6, 0.12, 28), mat(C.stone, { flat: true }), { y: 0.03, shadow: false }));
  g.add(mesh(cyl(1.32, 1.32, 0.1, 28), mat(0x5ec4e8, { rough: 0.15, emissive: 0x1a6f99, ei: 0.25 }), { y: 0.07, shadow: false }));
  // nilüfer yaprakları
  for (const [x, z] of [[0.6, 0.5], [-0.5, -0.4], [-0.7, 0.4]]) g.add(mesh(cyl(0.18, 0.18, 0.02, 12), mat(0x4caf50), { x, y: 0.13, z, shadow: false }));
  g.add(mesh(sph(0.06, 8, 6), mat(0xff8fab), { x: 0.6, y: 0.17, z: 0.5 }));
  // kenar taşları ve sazlar
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    g.add(mesh(ico(0.16, 0), mat(i % 2 ? 0xb8b0a2 : 0xd3ccbf, { flat: true }), { x: Math.cos(a) * 1.5, y: 0.08, z: Math.sin(a) * 1.5, sy: 0.6 }));
  }
  for (const a of [2.4, 2.6, 2.8]) g.add(mesh(cyl(0.02, 0.025, 0.7, 5), mat(0x6a994e), { x: Math.cos(a) * 1.35, y: 0.35, z: Math.sin(a) * 1.35, rz: (a - 2.6) * 0.8 }));
  return g;
}

export function duck() {
  const g = new THREE.Group();
  g.add(mesh(sph(0.16, 12, 10), mat(C.white), { y: 0.12, sx: 0.9, sy: 0.7, sz: 1.3 }));
  g.add(mesh(sph(0.1, 12, 10), mat(C.white), { y: 0.3, z: 0.13 }));
  g.add(mesh(cone(0.05, 0.12, 6), mat(0xff9800), { y: 0.29, z: 0.26, rx: Math.PI / 2 }));
  for (const s of [-1, 1]) g.add(mesh(sph(0.018, 6, 4), mat(0x222222), { x: s * 0.06, y: 0.33, z: 0.19 }));
  g.add(mesh(cone(0.06, 0.1, 5), mat(C.white), { y: 0.2, z: -0.22, rx: -2.2 }));
  return g;
}

export function butterfly(color: number) {
  const g = new THREE.Group();
  const wing = mat(color, { side: THREE.DoubleSide });
  const L = new THREE.Group();
  const R = new THREE.Group();
  L.add(mesh(new THREE.CircleGeometry(0.1, 10), wing, { x: -0.09, rx: -Math.PI / 2, sy: 0.8, shadow: false }));
  R.add(mesh(new THREE.CircleGeometry(0.1, 10), wing, { x: 0.09, rx: -Math.PI / 2, sy: 0.8, shadow: false }));
  g.add(L, R, mesh(cyl(0.012, 0.012, 0.14, 5), mat(0x333333), { rx: Math.PI / 2, shadow: false }));
  return { group: g, L, R };
}

export function cloud() {
  const g = new THREE.Group();
  const w = mat(C.white, { flat: true, rough: 1 });
  [[0, 0, 0, 1], [1, -0.2, 0.1, 0.75], [-1, -0.25, 0, 0.7], [0.45, 0.4, -0.1, 0.65]].forEach(([x, y, z, r]) => g.add(mesh(ico(r, 1), w, { x, y, z, shadow: false })));
  return g;
}

export function stonePath(points: [number, number][]) {
  const g = new THREE.Group();
  points.forEach(([x, z], i) => g.add(mesh(cyl(0.3, 0.32, 0.06, 7), mat(i % 2 ? 0xd8d0c0 : 0xcfc6b4, { flat: true }), { x, y: 0.03, z, ry: i, shadow: false })));
  return g;
}

/** Sulama kabı (çocuğun elinde). */
export function wateringCan() {
  const g = new THREE.Group();
  const m = mat(0x4fc3f7, { rough: 0.4 });
  g.add(mesh(cyl(0.08, 0.09, 0.14, 12), m));
  g.add(mesh(cyl(0.012, 0.02, 0.2, 6), m, { x: 0.12, y: 0.04, rz: -1 }));
  g.add(mesh(new THREE.TorusGeometry(0.05, 0.012, 5, 10, Math.PI), m, { y: 0.08, x: -0.02, rz: 0 }));
  return g;
}

// ---------- Birleştirme (telefonda akıcılık için) ----------

const vcCache = new Map<number, THREE.MeshStandardMaterial>();
/** Renkleri köşelerde taşıyan ortak malzeme (yalnız iki tane: mat ve parlak). */
function vcMat(rough: number) {
  let m = vcCache.get(rough);
  if (!m) vcCache.set(rough, (m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0 })));
  return m;
}

/**
 * Bir grubun hareketsiz parçalarını birleştirir (yüzlerce çizim çağrısı -> birkaç).
 * Düz renkli parçalar (ışımayan, saydam olmayan) renkleri köşelere yazılarak TEK ağa birleşir: çok renkli bir
 * model 1-2 çizim olur. Köşeli (flat) görünüş, yüz normalleri hesaplanarak korunur. Işıyan/saydam parçalar
 * malzemelerine göre ayrı birleşir. skip içindeki nesnelere ve userData.keep olan ağlara dokunulmaz.
 */
export function freeze(root: THREE.Object3D, skip: Set<THREE.Object3D> = new Set()) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const groups = new Map<string, { m: THREE.Material; cast: boolean; gs: THREE.BufferGeometry[] }>();
  const remove: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D) => {
    if (skip.has(o)) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && !m.userData.keep && !Array.isArray(m.material)) {
      const sm = m.material as THREE.MeshStandardMaterial;
      const plain = !!sm.isMeshStandardMaterial && !sm.transparent && sm.emissive.getHex() === 0 && sm.side === THREE.FrontSide && !sm.map && !sm.vertexColors;
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'color' && sm.vertexColors)) g.deleteAttribute(k);
      let key: string;
      let mt: THREE.Material = m.material;
      if (plain) {
        if (sm.flatShading) g.computeVertexNormals(); // köşeli görünüş: dizinsiz geometride yüz normali
        const n = g.attributes.position.count;
        const col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) col.set([sm.color.r, sm.color.g, sm.color.b], i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        const rough = sm.roughness < 0.55 ? 0.35 : 0.85;
        mt = vcMat(rough);
        key = `vc|${rough}|${m.castShadow}`;
      } else key = `${m.material.uuid}|${m.castShadow}`;
      if (!groups.has(key)) groups.set(key, { m: mt, cast: m.castShadow, gs: [] });
      groups.get(key)!.gs.push(g);
      remove.push(m);
    }
    for (const c of [...o.children]) walk(c);
  };
  walk(root);
  for (const m of remove) m.removeFromParent();
  for (const { m, cast, gs } of groups.values()) {
    const merged = mergeGeometries(gs, false);
    gs.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, m);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}
