// Hüdhüd (ibibik) 3B modeli: koddan kurulur, dış dosya yok.
// Eksenler: kuş +z yönüne bakar, +y yukarı, +x kuşun solu. Ayaklar y=0'da.
import * as THREE from 'three';

const col = (hex: number) => new THREE.Color(hex);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Bir geometrinin köşelerini fonksiyona göre boya (renk geçişleri için). */
function paint(g: THREE.BufferGeometry, f: (p: THREE.Vector3) => THREE.Color) {
  const pos = g.attributes.position;
  const out = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    f(p).toArray(out, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}

const C = {
  cinnamon: col(0xe48a48),
  cinnamonD: col(0xc8692f),
  peach: col(0xf6b27a),
  cream: col(0xfbe0c4),
  pink: col(0xf3c3a6),
  black: col(0x1c1512),
  white: col(0xfbf4e6),
};

/** Uçları siyah, altında beyaz bant olan tepelik tüyü (y boyunca uzar). */
function crestFeatherGeo(len: number) {
  const g = new THREE.SphereGeometry(1, 14, 10);
  g.translate(0, 1, 0);
  g.scale(0.014, len / 2, 0.062);
  return paint(g, (p) => {
    const t = p.y / len;
    if (t > 0.8) return C.black.clone();
    if (t > 0.67) return C.white.clone().lerp(C.black, smooth(0.77, 0.8, t));
    return C.cinnamon.clone().lerp(C.peach, t * 1.2).lerp(C.white, smooth(0.6, 0.67, t));
  });
}

/** Kuyruk tüyü (-z boyunca): siyah, ortasında beyaz bant. */
function tailFeatherGeo(len: number) {
  const g = new THREE.SphereGeometry(1, 12, 8);
  g.translate(0, 0, -1);
  g.scale(0.085, 0.024, len / 2);
  return paint(g, (p) => {
    const t = -p.z / len;
    return Math.abs(t - 0.5) < 0.11 ? C.white.clone() : C.black.clone();
  });
}

/** Kanadın deseni: siyah zemin, enine beyaz bantlar, omuzda tarçın rengi. */
let wingTex: THREE.CanvasTexture | null = null;
function wingTexture() {
  if (wingTex) return wingTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#1d1613';
  x.fillRect(0, 0, 256, 128);
  // beyaz bantlar (hafif eğik)
  x.fillStyle = '#fbf3e4';
  for (const u of [0.13, 0.28, 0.43, 0.58, 0.75]) {
    x.beginPath();
    const w = u > 0.7 ? 15 : 12;
    x.moveTo(u * 256 - w / 2 + 6, 0);
    x.lineTo(u * 256 + w / 2 + 6, 0);
    x.lineTo(u * 256 + w / 2 - 6, 128);
    x.lineTo(u * 256 - w / 2 - 6, 128);
    x.fill();
  }
  // tüy çizgileri
  x.strokeStyle = 'rgba(0,0,0,0.35)';
  x.lineWidth = 1.5;
  for (let i = 0; i < 30; i++) {
    x.beginPath();
    x.moveTo(i * 9, 128);
    x.lineTo(i * 9 + 4, 50);
    x.stroke();
  }
  // omuz ve ön kenar tarçın
  const gr = x.createLinearGradient(0, 0, 26, 0);
  gr.addColorStop(0, '#e48a48');
  gr.addColorStop(1, 'rgba(228,138,72,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 26, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  wingTex = tex;
  return tex;
}

/** Kanadın yarısı (iç: omuzdan dirseğe, dış: dirsekten uca). XZ düzleminde, açıklık +x. */
function wingGeo(part: 'inner' | 'outer') {
  const s = new THREE.Shape();
  // (x: açıklık 0..1, y: ön kenar +, arka kenar -)
  if (part === 'inner') {
    s.moveTo(0, 0.09);
    s.quadraticCurveTo(0.22, 0.15, 0.47, 0.12);
    s.lineTo(0.47, -0.46);
    const tips: [number, number][] = [[0.4, -0.5], [0.32, -0.47], [0.24, -0.5], [0.15, -0.46], [0.06, -0.4]];
    let px = 0.47;
    for (const [x, y] of tips) {
      s.quadraticCurveTo((px + x) / 2, y - 0.05, x, y + 0.03);
      px = x;
    }
    s.quadraticCurveTo(-0.02, -0.3, 0, -0.12);
    s.closePath();
  } else {
    s.moveTo(0.45, 0.12);
    s.quadraticCurveTo(0.75, 0.1, 1.0, -0.08);
    const tips: [number, number][] = [[0.95, -0.24], [0.88, -0.3], [0.8, -0.38], [0.71, -0.42], [0.62, -0.47], [0.53, -0.48], [0.45, -0.46]];
    let px = 1.0;
    let py = -0.08;
    for (const [x, y] of tips) {
      s.quadraticCurveTo(px + 0.02, (py + y) / 2 - 0.04, x, y);
      px = x;
      py = y;
    }
    s.closePath();
  }
  const g = new THREE.ShapeGeometry(s, 10);
  // doku koordinatları bütün kanat için ortak
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, x, (y + 0.52) / 0.7);
    // hafif kavis: ön kenar yukarı, uçlar aşağı
    pos.setZ(i, -0.05 * Math.sin(Math.PI * Math.min(1, x)) * (0.3 + (0.15 - y)));
  }
  g.rotateX(Math.PI / 2); // şekil y'si -> +z (ön kenar öne)
  g.translate(part === 'outer' ? -0.45 : 0, 0, 0); // dış parça dirsekten döner
  g.computeVertexNormals();
  return g;
}

/** Sivri, aşağı kıvrık gaga: yarıçapı uca doğru incelen tüp. */
function beakGeo(len: number, r0: number, drop: number, flat = 0.8) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -drop * 0.1, len * 0.35),
    new THREE.Vector3(0, -drop * 0.45, len * 0.7),
    new THREE.Vector3(0, -drop, len),
  ]);
  const N = 24;
  const g = new THREE.TubeGeometry(curve, N, 1, 10, false);
  const pos = g.attributes.position;
  const p = new THREE.Vector3();
  // TubeGeometry'de her halka (radial+1) köşe; merkezine göre yarıçapı küçült
  for (let i = 0; i <= N; i++) {
    const c = curve.getPointAt(i / N);
    const r = r0 * Math.pow(1 - (i / N) * 0.93, 1.1);
    for (let j = 0; j <= 10; j++) {
      const k = i * 11 + j;
      p.fromBufferAttribute(pos, k).sub(c);
      p.multiplyScalar(r);
      p.y *= flat;
      p.add(c);
      pos.setXYZ(k, p.x, p.y, p.z);
    }
  }
  g.computeVertexNormals();
  return paint(g, (q) => col(0x5c4a42).lerp(C.black, smooth(0, len * 0.5, q.z)));
}

// ---- Gövde + boyun + baş: tek parça, kıvrık bir omurga boyunca süpürülmüş yüzey ----
// Omurga (gövde uzayında, x=0 düzleminde): kuyruk ucundan düz ileri, sonra yay çizerek yukarı (boyun), sonra baş.
const SP = { tailY: 0.19, tailZ: -0.47, a0: 0.17, len0: 0.55, Rc: 0.3, a1: 1.45, len2: 0.42 };
const SP_T1 = new THREE.Vector3(0, SP.tailY + Math.sin(SP.a0) * SP.len0, SP.tailZ + Math.cos(SP.a0) * SP.len0);
const SP_C = SP_T1.clone().add(new THREE.Vector3(0, Math.cos(SP.a0), -Math.sin(SP.a0)).multiplyScalar(SP.Rc));
const SP_E1 = SP_C.clone().add(new THREE.Vector3(0, -Math.cos(SP.a1), Math.sin(SP.a1)).multiplyScalar(SP.Rc));
const SP_ARC = SP.Rc * (SP.a1 - SP.a0);
const SP_L = SP.len0 + SP_ARC + SP.len2;
const HEAD_R = 0.2;
const S_HEAD = SP_L - HEAD_R; // baş merkezi (omurga üzerinde)
/** Omurga noktası ve yükselme açısı (yay uzunluğu s'de). */
function spineAt(s: number, P: THREE.Vector3) {
  if (s <= SP.len0) {
    P.set(0, SP.tailY + Math.sin(SP.a0) * s, SP.tailZ + Math.cos(SP.a0) * s);
    return SP.a0;
  }
  if (s <= SP.len0 + SP_ARC) {
    const a = SP.a0 + (s - SP.len0) / SP.Rc;
    P.set(0, SP_C.y - SP.Rc * Math.cos(a), SP_C.z + SP.Rc * Math.sin(a));
    return a;
  }
  const d = s - SP.len0 - SP_ARC;
  P.set(0, SP_E1.y + Math.sin(SP.a1) * d, SP_E1.z + Math.cos(SP.a1) * d);
  return SP.a1;
}
const smax = (a: number, b: number, k: number) => {
  const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (a - b)) / k));
  return b + (a - b) * h + k * h * (1 - h);
};
/** Kesit yarıçapı: elips gövde, ince boyun, yuvarlak baş; birleşim yerleri yumuşak. */
function radiusAt(s: number) {
  const body = 0.28 * Math.sqrt(Math.max(0, 1 - ((s - 0.44) / 0.44) ** 2));
  const head = HEAD_R * Math.sqrt(Math.max(0, 1 - ((s - S_HEAD) / HEAD_R) ** 2));
  const neck = 0.148 * smooth(0.45, 0.7, s) * (1 - smooth(S_HEAD, S_HEAD + 0.12, s));
  return smax(smax(body, neck, 0.1), head, 0.07);
}
/** Boyun kemiğinin dönme noktası (baş buradan döner, boyun yumuşakça bükülür). */
const NECK_S = 0.87;
const NECK_PIVOT = new THREE.Vector3();
spineAt(NECK_S, NECK_PIVOT);
/** Baş merkezinin boyun kemiğine göre yeri. */
const HEAD_C = new THREE.Vector3();
spineAt(S_HEAD, HEAD_C);
HEAD_C.sub(NECK_PIVOT);

function trunkGeo() {
  const N = 84; // halka sayısı
  const M = 40; // halka başına köşe
  const pos: number[] = [];
  const colr: number[] = [];
  const sIdx: number[] = [];
  const sW: number[] = [];
  const P = new THREE.Vector3();
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  const push = (x: THREE.Vector3, s: number, sinF: number, cosF: number) => {
    pos.push(x.x, x.y, x.z);
    trunkColor(s, sinF, cosF, x, c);
    colr.push(c.r, c.g, c.b);
    const w = smooth(0.74, 0.97, s);
    sIdx.push(0, 1, 0, 0);
    sW.push(1 - w, w, 0, 0);
  };
  spineAt(0, P);
  push(P, 0, 0, 0);
  for (let k = 1; k < N; k++) {
    const s = (SP_L * (1 - Math.cos((Math.PI * k) / N))) / 2;
    const a = spineAt(s, P);
    const r = radiusAt(s);
    const wx = 0.95 + 0.05 * smooth(0.8, 1.0, s);
    const Uy = Math.cos(a);
    const Uz = -Math.sin(a); // sırt yönü
    for (let j = 0; j < M; j++) {
      const f = (j / M) * Math.PI * 2;
      const sf = Math.sin(f);
      const cf = Math.cos(f);
      const ry = r * (sf < 0 ? 1 + 0.06 * (1 - smooth(0.7, 0.9, s)) : 1);
      v.set(r * wx * cf, Uy * ry * sf, Uz * ry * sf).add(P);
      push(v, s, sf, cf);
    }
  }
  spineAt(SP_L, P);
  push(P, SP_L, 0, 0);
  const idx: number[] = [];
  const last = 1 + (N - 1) * M;
  const at = (ring: number, j: number) => 1 + ring * M + ((j + M) % M);
  for (let j = 0; j < M; j++) idx.push(0, at(0, j + 1), at(0, j));
  for (let i = 0; i < N - 2; i++)
    for (let j = 0; j < M; j++) idx.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
  for (let j = 0; j < M; j++) idx.push(last, at(N - 2, j), at(N - 2, j + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sIdx, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sW, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  // yön denetimi: normaller dışarı baksın
  const n = g.attributes.normal;
  const probe = at(Math.floor(N / 3), M / 4);
  spineAt((SP_L * (1 - Math.cos((Math.PI * (Math.floor(N / 3) + 1)) / N))) / 2, P);
  v.fromBufferAttribute(g.attributes.position, probe).sub(P);
  if (v.dot(new THREE.Vector3().fromBufferAttribute(n, probe)) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}

/** Tüy renkleri: baş-boyun-göğüs pembemsi tarçın, karın krem, sırtın arkası siyah-beyaz çizgili. */
function trunkColor(s: number, sinF: number, cosF: number, p: THREE.Vector3, out: THREE.Color) {
  const base = C.cinnamon.clone().lerp(C.pink, 0.18);
  // baş: tepesi daha turuncu, yüz ve gerdan açık
  const head = smooth(0.9, 1.05, s);
  if (head > 0) {
    const front = smooth(0.0, 0.6, -sinF); // sırtın tersi = yüz/gerdan
    base.lerp(C.peach, 0.35 * head * front).lerp(C.cinnamon, 0.3 * head * smooth(0.3, 0.9, sinF));
  }
  // karın ve kuyruk altı açık krem
  const belly = smooth(-0.15, -0.75, sinF) * (1 - smooth(0.7, 0.88, s));
  base.lerp(C.cream, belly * (0.45 + 0.35 * smooth(0.45, 0.1, s)));
  // sırt ortası koyu tarçın
  const back = smooth(0.2, 0.7, sinF) * smooth(0.25, 0.4, s) * (1 - smooth(0.62, 0.78, s));
  base.lerp(C.cinnamonD, back * 0.5);
  // sırtın arkası ve kuyruk sokumu: siyah-beyaz bantlar
  const rump = smooth(0.25, 0.65, sinF) * (1 - smooth(0.26, 0.4, s)) * smooth(0.0, 0.05, s);
  if (rump > 0) {
    const band = Math.sin(((0.4 - s) * Math.PI * 2) / 0.085);
    const zebra = band > 0.25 ? C.white : C.black;
    base.lerp(zebra, rump);
  }
  void cosF;
  void p;
  return out.copy(base);
}

let geoCache: ReturnType<typeof buildGeos> | null = null;
function buildGeos() {
  const crest = [0.16, 0.21, 0.26, 0.3, 0.32, 0.33, 0.32, 0.3, 0.27, 0.23, 0.18].map((l) => crestFeatherGeo(l));
  const tail = [0.5, 0.54, 0.56, 0.54, 0.5].map((l) => tailFeatherGeo(l));
  return {
    trunk: trunkGeo(),
    crest,
    tail,
    beakU: beakGeo(0.46, 0.045, 0.12, 0.75),
    beakL: beakGeo(0.41, 0.032, 0.1, 0.6),
    wingIn: wingGeo('inner'),
    wingOut: wingGeo('outer'),
    eye: new THREE.SphereGeometry(1, 20, 14),
    leg: new THREE.CylinderGeometry(0.02, 0.024, 1, 8),
    toe: new THREE.CapsuleGeometry(0.014, 0.09, 3, 6),
  };
}

let matCache: Record<string, THREE.Material> | null = null;
function mats() {
  if (matCache) return matCache;
  const tex = wingTexture();
  matCache = {
    feather: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 }),
    featherSide: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }),
    beak: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }),
    wing: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, side: THREE.DoubleSide }),
    eye: new THREE.MeshStandardMaterial({ color: 0x1a110e, roughness: 0.08, metalness: 0.1 }),
    iris: new THREE.MeshStandardMaterial({ color: 0x5a3220, roughness: 0.2 }),
    shine: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    leg: new THREE.MeshStandardMaterial({ color: 0x4d4446, roughness: 0.55 }),
  };
  return matCache;
}

export type Rig = ReturnType<typeof buildHoopoe>;
/** Kalça yüksekliği (bacak boyu). Ayaklar y=0, tepelik kapalıyken baş üstü ~1.2. */
export const HIP = 0.29;
/** Kuşun boyu (tepelik kapalı, kutuya sığdırmak için). */
export const HEIGHT = 1.25;

/** Bir Hüdhüd kur. Döndürülen parçalar stage.ts tarafından canlandırılır. */
export function buildHoopoe() {
  const G = (geoCache ??= buildGeos());
  const M = mats();
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => new THREE.Mesh(g, m);

  const root = new THREE.Group();
  // Bacaklar (kalçadan aşağı)
  const legs: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.1, HIP, 0.03);
    const shin = mesh(G.leg, M.leg);
    shin.scale.set(1, HIP, 1);
    shin.position.y = -HIP / 2;
    leg.add(shin);
    const foot = new THREE.Group();
    foot.position.y = -HIP;
    for (const a of [-0.45, 0, 0.45]) {
      const t = mesh(G.toe, M.leg);
      t.rotation.set(Math.PI / 2, a, 0);
      t.position.set(Math.sin(a) * 0.05, 0.012, Math.cos(a) * 0.05);
      foot.add(t);
    }
    const back = mesh(G.toe, M.leg);
    back.rotation.set(-Math.PI / 2, 0, 0);
    back.position.set(0, 0.012, -0.045);
    foot.add(back);
    leg.add(foot);
    root.add(leg);
    legs.push(leg);
  }

  // Gövde (kalçadan eğilir)
  const bodyG = new THREE.Group();
  bodyG.position.set(0, HIP, 0);
  root.add(bodyG);
  // Tek parça gövde-boyun-baş; baş, boyun kemiğiyle döner
  const body = new THREE.SkinnedMesh(G.trunk, M.feather);
  body.frustumCulled = false;
  const spineBone = new THREE.Bone();
  const headG = new THREE.Bone();
  headG.position.copy(NECK_PIVOT);
  spineBone.add(headG);
  body.add(spineBone);
  body.bind(new THREE.Skeleton([spineBone, headG]));
  bodyG.add(body);
  const hc = HEAD_C;
  // gözler
  const eyes: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const dir = new THREE.Vector3(sx * 0.72, 0.26, 0.62).normalize();
    const e = new THREE.Group();
    e.position.copy(hc).addScaledVector(dir, HEAD_R - 0.028);
    e.lookAt(e.position.clone().add(dir));
    const ball = mesh(G.eye, M.eye);
    ball.scale.setScalar(0.052);
    e.add(ball);
    const iris = mesh(G.eye, M.iris);
    iris.scale.set(0.036, 0.036, 0.02);
    iris.position.z = 0.04;
    e.add(iris);
    const pupil = mesh(G.eye, M.eye);
    pupil.scale.set(0.022, 0.022, 0.012);
    pupil.position.z = 0.05;
    e.add(pupil);
    const sh = mesh(G.eye, M.shine);
    sh.scale.setScalar(0.013);
    sh.position.set(0.012, 0.018, 0.048);
    e.add(sh);
    const sh2 = mesh(G.eye, M.shine);
    sh2.scale.setScalar(0.006);
    sh2.position.set(-0.014, -0.014, 0.048);
    e.add(sh2);
    headG.add(e);
    eyes.push(e);
  }
  // gaga: üst sabit, alt çene açılır
  const beakBase = new THREE.Vector3(0, hc.y - 0.02, hc.z + HEAD_R - 0.02);
  const beakU = mesh(G.beakU, M.beak);
  beakU.position.copy(beakBase);
  headG.add(beakU);
  const jaw = new THREE.Group();
  jaw.position.copy(beakBase).add(new THREE.Vector3(0, -0.02, -0.01));
  jaw.add(mesh(G.beakL, M.beak));
  headG.add(jaw);
  // tepelik: başın üst çizgisi boyunca dizili tüyler (yelpaze gibi açılır)
  const crest: { g: THREE.Group; up: number; down: number }[] = [];
  const n = G.crest.length;
  G.crest.forEach((geo, i) => {
    const t = i / (n - 1);
    const b = 0.75 - t * 2.0; // ön (alın) -> arka (ense)
    const g = new THREE.Group();
    g.position.set(0, hc.y + Math.cos(b) * (HEAD_R - 0.015), hc.z + Math.sin(b) * (HEAD_R - 0.015));
    g.add(mesh(geo, M.featherSide));
    headG.add(g);
    crest.push({ g, up: 0.95 - t * 2.15, down: -1.55 - t * 0.35 });
  });

  // Kanatlar: omuz + dirsek
  const wings: { shoulder: THREE.Group; holder: THREE.Group; elbow: THREE.Group; side: number }[] = [];
  for (const side of [1, -1]) {
    const shoulder = new THREE.Group();
    const inner = mesh(G.wingIn, M.wing);
    const elbow = new THREE.Group();
    elbow.position.x = 0.45;
    elbow.add(mesh(G.wingOut, M.wing));
    const holder = new THREE.Group(); // sağ kanat için aynalama
    holder.scale.x = side;
    holder.add(inner, elbow);
    shoulder.add(holder);
    bodyG.add(shoulder);
    wings.push({ shoulder, holder, elbow, side });
  }

  // Kuyruk
  const tailG = new THREE.Group();
  tailG.position.set(0, 0.255, -0.33);
  G.tail.forEach((geo, i) => {
    const f = mesh(geo, M.feather);
    f.rotation.y = (i - 2) * 0.09;
    f.position.x = (i - 2) * 0.025;
    f.position.y = Math.abs(i - 2) * -0.004;
    tailG.add(f);
  });
  bodyG.add(tailG);

  const rig = { root, bodyG, body, headG, jaw, eyes, crest, wings, tailG, legs };
  poseWings(rig, 0, 0, 0, 0);
  return rig;
}

// Kanat pozu. Kapalı kanat gövdenin yanına yatar (ön kenar yukarıda, uçlar kuyruğa doğru),
// açık kanat yana uzanır ve çırpar. İkisi arasında dörtlü (quaternion) geçiş.
const FOLD = new THREE.Quaternion()
  .setFromEuler(new THREE.Euler(-1.75, Math.PI / 2, 0, 'YXZ'))
  .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.2));
const FOLD_POS = new THREE.Vector3(0.268, 0.43, 0.15);
const OPEN_POS = new THREE.Vector3(0.2, 0.42, 0.14);
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _q = new THREE.Quaternion();
const _p = new THREE.Quaternion();
/**
 * s: 0 kapalı .. 1 açık. flap: açık kanadın yukarı/aşağı açısı. fore: dirsekten dış kanadın bükülmesi.
 * sweep: süzülürken kanatların geriye yatması.
 */
export function poseWings(R: Pick<Rig, 'wings'>, s: number, flap: number, fore: number, sweep: number) {
  for (const w of R.wings) {
    _p.setFromEuler(_e.set(0, sweep, flap));
    _q.slerpQuaternions(FOLD, _p, s);
    if (w.side < 0) _q.set(_q.x, -_q.y, -_q.z, _q.w); // sağ kanat: aynası
    w.shoulder.quaternion.copy(_q);
    w.shoulder.position.lerpVectors(FOLD_POS, OPEN_POS, s);
    w.shoulder.position.x *= w.side;
    w.elbow.rotation.z = lerp(0.22, fore, s);
    w.holder.scale.set(w.side * lerp(0.86, 1, s), 1, lerp(0.62, 1, s));
  }
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Yerdeki yumuşak gölge. */
export function shadowBlob() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(60,30,10,0.45)');
  g.addColorStop(1, 'rgba(60,30,10,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })
  );
  return m;
}
