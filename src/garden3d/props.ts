// Bahçenin çevresi: gökyüzü, zemin, çim, gölet, çitler ve küçük eşyalar.
// Hepsi koddan kurulur (dış dosya yok); hareketsiz olanlar world.ts'te birleştirilir (freeze).
import * as THREE from 'three';
import { mat, mesh, box, sph, cyl, ico, cone, C } from './models';

export function rand(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Yumuşak geçişli gökyüzü kubbesi (sisten etkilenmez). */
export function skyDome(top = 0x4fa8e8, mid = 0x9fd4f5, horizon = 0xe4f4fb) {
  const g = new THREE.SphereGeometry(95, 32, 16);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const a = new THREE.Color(top);
  const b = new THREE.Color(mid);
  const h = new THREE.Color(horizon);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = Math.max(0, pos.getY(i) / 95);
    if (y < 0.18) c.copy(h).lerp(b, y / 0.18);
    else c.copy(b).lerp(a, Math.min(1, (y - 0.18) / 0.6));
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -1;
  return m;
}

/** Benekli çimen zemin: renk köşe noktalarında değişir (tek çizim). inside: bakımlı çim alanı. */
export function ground(inside: (x: number, z: number) => boolean) {
  const g = new THREE.PlaneGeometry(160, 160, 96, 96);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const lawn = [new THREE.Color(0x86c95f), new THREE.Color(0x9ad672), new THREE.Color(0x77bb55)];
  const wild = [new THREE.Color(0x7dba57), new THREE.Color(0x98c763), new THREE.Color(0x6aa64b)];
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 0.31 + Math.cos(z * 0.23) * 1.7) * Math.cos(z * 0.27 - x * 0.11);
    const n2 = Math.sin(x * 1.13 + z * 0.71) * Math.sin(z * 1.37 - x * 0.53);
    const p = inside(x, z) ? lawn : wild;
    c.copy(p[0]).lerp(n1 > 0 ? p[1] : p[2], Math.min(1, Math.abs(n1) * 0.9 + n2 * 0.15));
    c.toArray(col, i * 3);
    // uzakta hafif engebe (ev ile ahırın arkasındaki dua yolu düz kalır)
    const r = Math.hypot(x, z * 1.2);
    const yol = Math.hypot(Math.max(-6 - x, 0, x - 10.5), Math.max(-37 - z, 0, z + 12.5));
    if (r > 24) pos.setY(i, (r - 24) * 0.05 * (1 + n1 * 0.6) * Math.min(1, yol / 6));
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  m.receiveShadow = true;
  return m;
}

/** Çim tutamı: üç ince yaprak (örnekli çizim için tek geometri). */
export function grassBlades() {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.ConeGeometry(0.035, 0.32 - i * 0.05, 3, 1, true); // tabanı yerde görünmez: açık koni (1100 tutamda ~10 bin üçgen az)
    b.translate(0, (0.32 - i * 0.05) / 2, 0);
    b.rotateZ((i - 1) * 0.35);
    b.rotateY(i * 2.1);
    b.translate((i - 1) * 0.04, 0, (i % 2) * 0.03);
    parts.push(b.toNonIndexed());
  }
  const pos: number[] = [];
  const nor: number[] = [];
  for (const p of parts) {
    pos.push(...(p.attributes.position.array as Float32Array));
    nor.push(...(p.attributes.normal.array as Float32Array));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

export function rock(s = 1, color = 0xb9b2a5) {
  return mesh(ico(0.3 * s, 0), mat(color, { flat: true, rough: 1 }), { sy: 0.55 });
}

/** Doğal kenarlı büyük gölet: taşlar, kum, sazlar, nilüferler. water: dalgacıklar için. */
export function bigPond(R: number) {
  const g = new THREE.Group();
  const r = rand(11);
  const shape = new THREE.Shape();
  const N = 28;
  const rad: number[] = [];
  for (let i = 0; i < N; i++) rad.push(R * (0.9 + 0.12 * Math.sin(i * 1.7) + 0.06 * Math.cos(i * 3.1)));
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const rr = rad[i % N];
    if (i === 0) shape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else shape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const flat = (geo: THREE.BufferGeometry) => geo.rotateX(-Math.PI / 2);
  // kum kenarı ve derin su
  g.add(mesh(flat(new THREE.ShapeGeometry(shape, 2)), mat(0xe2d2a6, { rough: 1 }), { y: 0.012, sx: 1.16, sz: 1.16, shadow: false }));
  g.add(mesh(flat(new THREE.ShapeGeometry(shape, 2)), mat(0x3f9fc6, { rough: 0.1 }), { y: 0.03, shadow: false }));
  const water = mesh(flat(new THREE.ShapeGeometry(shape, 2)), mat(0x5ec4e8, { rough: 0.05, emissive: 0x1b6f9c, ei: 0.22, transparent: true, opacity: 0.82 }), {
    y: 0.05,
    sx: 0.97,
    sz: 0.97,
    shadow: false,
  });
  g.add(water);
  // kenar taşları
  for (let i = 0; i < N * 1.5; i += 1) {
    if (i % 5 === 4) continue;
    const a = (i / (N * 1.5)) * Math.PI * 2 + r() * 0.1;
    const rr = rad[Math.floor(i / 1.5) % N] * (1.04 + r() * 0.06);
    const st = rock(0.32 + r() * 0.32, [0xb9b2a5, 0xcfc7b8, 0xa79f92][i % 3]);
    st.position.set(Math.cos(a) * rr, 0.05, -Math.sin(a) * rr);
    st.rotation.y = r() * 3;
    g.add(st);
  }
  // sazlar ve kamışlar (arka kenarda)
  for (let i = 0; i < 14; i++) {
    const a = 1.9 + (i / 14) * 1.3 + r() * 0.08;
    const rr = R * (0.95 + r() * 0.12);
    const h = 0.6 + r() * 0.5;
    const x = Math.cos(a) * rr;
    const z = -Math.sin(a) * rr;
    g.add(mesh(cyl(0.012, 0.02, h, 4), mat(0x5f8f3e), { x, y: h / 2, z, rz: (r() - 0.5) * 0.25, rx: (r() - 0.5) * 0.25 }));
    if (i % 3 === 0) g.add(mesh(new THREE.CapsuleGeometry(0.03, 0.13, 3, 6), mat(0x7b4a2a), { x, y: h + 0.02, z }));
    if (i % 2) g.add(mesh(cone(0.03, h * 0.8, 3), mat(0x7fb24f, { flat: true }), { x: x + 0.06, y: h * 0.4, z: z + 0.04, rz: 0.3 }));
  }
  // nilüferler
  for (const [x, z, s, fl] of [[0.7, 0.5, 1, 0xff8fab], [-0.6, -0.5, 0.85, 0], [-0.9, 0.55, 0.7, 0xffffff], [0.35, -0.85, 0.75, 0]] as [number, number, number, number][]) {
    const pad = new THREE.CircleGeometry(0.2 * s, 14, 0.4, Math.PI * 2 - 0.4);
    g.add(mesh(flat(pad), mat(0x4caf50, { side: THREE.DoubleSide }), { x, y: 0.065, z, ry: x * 3, shadow: false }));
    if (fl) {
      for (let k = 0; k < 6; k++) g.add(mesh(cone(0.035, 0.1, 4), mat(fl), { x: x + Math.cos(k) * 0.04, y: 0.1, z: z + Math.sin(k) * 0.04, rz: Math.cos(k) * 0.5, rx: Math.sin(k) * 0.5, shadow: false }));
      g.add(mesh(sph(0.025, 6, 4), mat(0xffd54f), { x, y: 0.11, z, shadow: false }));
    }
  }
  water.userData.keep = true;
  return { group: g, water };
}

/** Dalgacık halkası (gölette yayılıp kaybolur). */
export function ripple() {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false })
  );
  return m;
}

/** Ahşap köy çiti: direkler + iki kalas. */
export function railFence(len: number) {
  const g = new THREE.Group();
  const post = mat(0x9a6c40, { flat: true, rough: 1 });
  const rail = mat(0xb5824f, { rough: 1 });
  const n = Math.max(2, Math.round(len / 1.7) + 1);
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i * len) / (n - 1);
    g.add(mesh(cyl(0.07, 0.085, 0.85, 6), post, { x, y: 0.42, ry: i }));
  }
  g.add(mesh(box(len, 0.09, 0.06), rail, { y: 0.62, z: 0.06 }));
  g.add(mesh(box(len, 0.09, 0.06), rail, { y: 0.32, z: 0.06 }));
  return g;
}

/** Bahçe kapısı (iki direk, kemer, açık iki kanat). */
export function gate(w = 2.2) {
  const g = new THREE.Group();
  const wood = mat(0x9a6c40, { flat: true });
  for (const s of [-1, 1]) {
    g.add(mesh(box(0.18, 1.5, 0.18), wood, { x: (s * w) / 2, y: 0.75 }));
    g.add(mesh(sph(0.12, 10, 8), mat(0xf3ead8), { x: (s * w) / 2, y: 1.58 }));
    const leaf = new THREE.Group();
    leaf.position.set((s * w) / 2, 0, 0);
    leaf.rotation.y = s * 1.1;
    for (let i = 0; i < 4; i++) leaf.add(mesh(box(0.08, 0.75, 0.05), mat(0xf3ead8), { x: -s * (0.15 + i * 0.22), y: 0.5 }));
    leaf.add(mesh(box(0.85, 0.07, 0.05), mat(0xf3ead8), { x: -s * 0.48, y: 0.65, z: 0.04 }));
    leaf.add(mesh(box(0.85, 0.07, 0.05), mat(0xf3ead8), { x: -s * 0.48, y: 0.3, z: 0.04 }));
    g.add(leaf);
  }
  const arch = new THREE.TorusGeometry(w / 2, 0.06, 6, 20, Math.PI);
  g.add(mesh(arch, wood, { y: 1.45, sy: 0.45 }));
  // kemerde sarmaşık çiçekleri
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    g.add(mesh(ico(0.1, 0), mat(i % 2 ? C.leaf : C.leafD, { flat: true }), { x: Math.cos(a) * (w / 2), y: 1.45 + Math.sin(a) * (w / 2) * 0.45, z: 0.05 }));
    if (i % 2 === 0) g.add(mesh(sph(0.05, 6, 4), mat(0xff8fab), { x: Math.cos(a) * (w / 2), y: 1.5 + Math.sin(a) * (w / 2) * 0.45, z: 0.12, shadow: false }));
  }
  return g;
}

/** Budanmış çit (yuvarlak çalı sırası). */
export function hedge(len: number, seed = 3) {
  const g = new THREE.Group();
  const r = rand(seed);
  const n = Math.max(2, Math.round(len / 0.55));
  const greens = [0x4e9a47, 0x5aa752, 0x468f40];
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * (len / n);
    g.add(mesh(ico(0.38 + r() * 0.08, 1), mat(greens[i % 3], { flat: true }), { x, y: 0.36, z: (r() - 0.5) * 0.1, sy: 0.95 }));
  }
  return g;
}

/** Ahşap kenarlı çiçek tarhı. */
export function flowerBed(w: number, d: number, seed = 5) {
  const g = new THREE.Group();
  const r = rand(seed);
  const wood = mat(0x9c6b3c, { rough: 1 });
  for (const s of [-1, 1]) {
    g.add(mesh(box(w + 0.1, 0.2, 0.1), wood, { y: 0.1, z: (s * d) / 2 }));
    g.add(mesh(box(0.1, 0.2, d + 0.1), wood, { x: (s * w) / 2, y: 0.1 }));
  }
  g.add(mesh(box(w - 0.04, 0.16, d - 0.04), mat(C.soil), { y: 0.08, shadow: false }));
  const cols = [0xff6f91, 0xffd166, 0xb388ff, 0xff8fab, 0xffffff, 0xff9f43];
  const n = Math.round(w * d * 9);
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * (w - 0.25);
    const z = (r() - 0.5) * (d - 0.25);
    const h = 0.18 + r() * 0.18;
    g.add(mesh(cyl(0.012, 0.012, h, 4), mat(C.leafD), { x, y: 0.16 + h / 2, z, shadow: false }));
    g.add(mesh(ico(0.055 + r() * 0.03, 0), mat(cols[i % cols.length], { flat: true }), { x, y: 0.17 + h, z }));
    if (i % 2) g.add(mesh(ico(0.07, 0), mat(C.leaf, { flat: true }), { x: x + 0.05, y: 0.2, z: z - 0.04, sy: 0.6, shadow: false }));
  }
  return g;
}

/** Bank. */
export function bench() {
  const g = new THREE.Group();
  const wood = mat(0xb07a46, { rough: 0.9 });
  const iron = mat(0x3c3f46, { rough: 0.6 });
  for (let i = 0; i < 3; i++) g.add(mesh(box(1.5, 0.05, 0.13), wood, { y: 0.45, z: -0.16 + i * 0.16 }));
  for (let i = 0; i < 2; i++) g.add(mesh(box(1.5, 0.12, 0.04), wood, { y: 0.72 + i * 0.17, z: -0.28, rx: -0.15 }));
  for (const s of [-1, 1]) {
    g.add(mesh(box(0.06, 0.45, 0.06), iron, { x: s * 0.65, y: 0.22, z: 0.15 }));
    g.add(mesh(box(0.06, 0.9, 0.06), iron, { x: s * 0.65, y: 0.45, z: -0.25, rx: -0.12 }));
    g.add(mesh(box(0.06, 0.05, 0.5), iron, { x: s * 0.68, y: 0.6, z: -0.02 }));
  }
  return g;
}

/** El arabası (içinde toprak ve çiçek). */
export function wheelbarrow() {
  const g = new THREE.Group();
  const red = mat(0xd84f3f, { rough: 0.5 });
  g.add(mesh(cyl(0.38, 0.3, 0.3, 4), red, { y: 0.45, ry: Math.PI / 4, sx: 1.2, sz: 0.8 }));
  g.add(mesh(cyl(0.3, 0.3, 0.05, 12), mat(C.soil), { y: 0.58, sx: 1.05, sz: 0.65 }));
  for (let i = 0; i < 4; i++) g.add(mesh(ico(0.06, 0), mat([0xffd166, 0xff6f91, 0xffffff, 0xb388ff][i], { flat: true }), { x: -0.15 + i * 0.1, y: 0.66, z: (i % 2) * 0.08 - 0.04 }));
  g.add(mesh(cyl(0.17, 0.17, 0.07, 14), mat(0x333333), { x: 0.5, y: 0.17, rx: Math.PI / 2 }));
  g.add(mesh(cyl(0.06, 0.06, 0.09, 8), mat(0xbdbdbd), { x: 0.5, y: 0.17, rx: Math.PI / 2 }));
  for (const s of [-1, 1]) {
    g.add(mesh(cyl(0.025, 0.025, 1.1, 6), mat(0x8d6e63), { x: -0.15, y: 0.42, z: s * 0.22, rz: Math.PI / 2 - 0.25 }));
    g.add(mesh(cyl(0.025, 0.025, 0.3, 6), mat(0x8d6e63), { x: -0.25, y: 0.18, z: s * 0.18 }));
  }
  return g;
}

export function mailbox() {
  const g = new THREE.Group();
  g.add(mesh(box(0.1, 1, 0.1), mat(0x8d6e63), { y: 0.5 }));
  g.add(mesh(box(0.32, 0.26, 0.5), mat(0x42a5f5, { rough: 0.5 }), { y: 1.1 }));
  g.add(mesh(cyl(0.16, 0.16, 0.5, 12), mat(0x42a5f5, { rough: 0.5 }), { y: 1.23, rx: Math.PI / 2, sx: 1 }));
  g.add(mesh(box(0.04, 0.22, 0.05), mat(0xe53935), { x: 0.19, y: 1.25, z: 0.1 }));
  g.add(mesh(box(0.04, 0.08, 0.12), mat(0xe53935), { x: 0.19, y: 1.34, z: 0.15 }));
  return g;
}

/** Fener direği: lamba hafifçe parlar. */
export function lanternPost(h = 1.6) {
  const g = new THREE.Group();
  const iron = mat(0x2f3338, { rough: 0.5 });
  g.add(mesh(cyl(0.05, 0.07, h, 8), iron, { y: h / 2 }));
  g.add(mesh(cyl(0.11, 0.11, 0.04, 8), iron, { y: h + 0.02 }));
  g.add(mesh(cyl(0.09, 0.09, 0.24, 8), mat(0xfff2c2, { emissive: 0xffcf66, ei: 0.85, rough: 0.3 }), { y: h + 0.16 }));
  g.add(mesh(cone(0.15, 0.14, 8), iron, { y: h + 0.35 }));
  g.add(mesh(sph(0.03, 6, 4), iron, { y: h + 0.44 }));
  return g;
}

export function hayBale() {
  const g = new THREE.Group();
  g.add(mesh(box(0.9, 0.5, 0.55), mat(0xe8c25a, { flat: true, rough: 1 }), { y: 0.25 }));
  for (const x of [-0.25, 0.25]) g.add(mesh(box(0.04, 0.52, 0.57), mat(0xb58f35), { x, y: 0.25 }));
  return g;
}

export function woodpile() {
  const g = new THREE.Group();
  const log = mat(0x8a5a33, { flat: true });
  const end = mat(0xd9b27c);
  let k = 0;
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 4 - row; i++) {
      const x = -0.42 + i * 0.28 + row * 0.14;
      const y = 0.13 + row * 0.23;
      g.add(mesh(cyl(0.13, 0.13, 0.9, 8), log, { x, y, rx: Math.PI / 2, ry: (k++ % 3) * 0.05 }));
      g.add(mesh(cyl(0.11, 0.11, 0.92, 8), end, { x, y, rx: Math.PI / 2, shadow: false }));
    }
  return g;
}

/** Direk üstünde kuş evi. */
export function birdhouse() {
  const g = new THREE.Group();
  g.add(mesh(box(0.08, 1.7, 0.08), mat(0x8d6e63), { y: 0.85 }));
  g.add(mesh(box(0.34, 0.36, 0.3), mat(0xffcc80), { y: 1.86 }));
  for (const s of [-1, 1]) g.add(mesh(box(0.26, 0.04, 0.38), mat(0xd84f3f), { x: s * 0.11, y: 2.1, rz: -s * 0.7 }));
  g.add(mesh(cyl(0.05, 0.05, 0.02, 10), mat(0x3e2723), { y: 1.9, z: 0.16, rx: Math.PI / 2 }));
  g.add(mesh(cyl(0.012, 0.012, 0.1, 4), mat(0x3e2723), { y: 1.8, z: 0.19, rx: Math.PI / 2 }));
  return g;
}

/** Kuş (kuş evinin üstünde / uçarken). */
export function bird(color = 0x42a5f5) {
  const g = new THREE.Group();
  g.add(mesh(sph(0.07, 10, 8), mat(color), { sz: 1.4 }));
  g.add(mesh(sph(0.05, 10, 8), mat(color), { y: 0.05, z: 0.07 }));
  g.add(mesh(cone(0.015, 0.05, 4), mat(0xffb300), { y: 0.05, z: 0.13, rx: Math.PI / 2 }));
  g.add(mesh(sph(0.045, 8, 6), mat(0xffe0b2), { y: -0.01, z: 0.04, sx: 0.8, sz: 0.9 }));
  g.add(mesh(cone(0.04, 0.1, 4), mat(color), { z: -0.12, rx: -Math.PI / 2 - 0.3, sx: 1.4, sy: 0.3 }));
  return g;
}

/** Su kuyusu. */
export function well() {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.6, 0.62, 0.7, 14), mat(0xbdb5a6, { flat: true }), { y: 0.35 }));
  g.add(mesh(cyl(0.5, 0.5, 0.05, 14), mat(0x2d5f7a, { rough: 0.2 }), { y: 0.62 }));
  for (const s of [-1, 1]) g.add(mesh(box(0.09, 1.2, 0.09), mat(0x8a5a33), { x: s * 0.55, y: 1.1 }));
  g.add(mesh(cyl(0.06, 0.06, 1.2, 8), mat(0x8a5a33), { y: 1.45, rz: Math.PI / 2 }));
  for (const s of [-1, 1]) g.add(mesh(box(0.45, 0.06, 0.9), mat(C.roof), { x: s * 0.27, y: 1.88, rz: -s * 0.75 }));
  g.add(mesh(cyl(0.012, 0.012, 0.6, 4), mat(0xd9c39a), { y: 1.13 }));
  g.add(mesh(cyl(0.09, 0.07, 0.16, 10), mat(0x8a5a33), { y: 0.8 }));
  return g;
}
