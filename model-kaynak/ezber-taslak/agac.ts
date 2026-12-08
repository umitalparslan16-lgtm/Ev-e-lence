// DENEME: ezber ağacı (mor salkımlı, jakaranda/mor salkım karışımı). Her ağaç tek ağ: köşe renkli, az köşeli.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Asama = 'tohum' | 'fidan' | 'genc' | 'buyuk' | 'cicek';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

type Renk = THREE.Color | ((y01: number) => THREE.Color);
class Yapici {
  gs: THREE.BufferGeometry[] = [];
  constructor(private r: () => number) {}
  /** geo'yu yerleştirip köşe rengini yazar; titre: her üçgenin rengi biraz farklı (köşeli canlı görünüş). */
  add(geo: THREE.BufferGeometry, renk: Renk, m: THREE.Matrix4, titre = 0.06) {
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
    g.applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.gs.push(g);
  }
  bitir(mat: THREE.Material, golge = true) {
    const g = mergeGeometries(this.gs, false)!;
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = golge;
    m.receiveShadow = true;
    return m;
  }
}

const M = (p: THREE.Vector3, q = new THREE.Quaternion(), s = V(1, 1, 1)) => new THREE.Matrix4().compose(p, q, s);
const yon = (a: THREE.Vector3, b: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());

const matVC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
// çiçekli ağaç hafifçe kendi ışığıyla parlar (göz alıcı olsun)
const matCicek = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, emissive: 0x4a1a80, emissiveIntensity: 0.35 });

/** Bir dal/gövde parçası: a'dan b'ye konik silindir. */
function dal(y: Yapici, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, renk: THREE.Color, seg = 6) {
  const L = a.distanceTo(b);
  const geo = new THREE.CylinderGeometry(r1, r0, L * 1.04, seg, 1, true);
  y.add(geo, renk, M(a.clone().lerp(b, 0.5), yon(a, b)), 0.08);
}

// Mor tonları (ton: 0..1 arası ağaçtan ağaca küçük kayma)
function palet(ton: number) {
  const h = (hex: number, dh = 0, ds = 0, dl = 0) => {
    const c = new THREE.Color(hex);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    return new THREE.Color().setHSL((hsl.h + dh + ton * 0.075 - 0.015 + 1) % 1, Math.min(1, hsl.s + ds), Math.min(1, hsl.l + dl));
  };
  return {
    koyu: h(0x5a22b5),
    orta: h(0x8445e8),
    acik: h(0xa66bff),
    lila: h(0xc596ff),
    pembe: h(0xf27ad2),
    beyaz: h(0xfbe6ff),
    yesil: new THREE.Color(0x7cb35a),
    yesilA: new THREE.Color(0x9ccc65),
  };
}

export type Agac = { group: THREE.Group; tick: (t: number) => void; tepe: THREE.Vector3 };

export function duaAgaci(asama: Asama, o: { ton?: number; ad?: string; tohum?: number; susadi?: boolean; sade?: boolean } = {}): Agac {
  const sade = !!o.sade; // uzaktan görünüş: az köşeli, tabelasız, gölgesiz
  const r = rng(o.tohum ?? 1);
  const P = palet(o.ton ?? r());
  const y = new Yapici(r);
  const group = new THREE.Group();
  const kabuk = new THREE.Color(0x7b5a44);
  const kabukA = new THREE.Color(0x96705a);
  const toprak = new THREE.Color(0x6b4423);
  const ticks: ((t: number) => void)[] = [];
  let tepe = V(0, 1, 0);
  const yt = new Yapici(r); // taç (çiçeklide parlak malzeme)

  // Dip: toprak halkası; çiçeklide yere dökülmüş taç yaprak halısı
  const zemin = new THREE.CircleGeometry(asama === 'cicek' ? 1.45 : asama === 'buyuk' ? 1.1 : 0.55, 12);
  y.add(zemin, asama === 'cicek' ? P.lila.clone().lerp(P.pembe, 0.3) : asama === 'buyuk' ? P.acik.clone().lerp(toprak, 0.55) : toprak, M(V(0, 0.02, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))), 0.12);

  if (asama === 'tohum') {
    y.add(new THREE.SphereGeometry(0.32, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), toprak, M(V(0, 0, 0), undefined, V(1, 0.45, 1)), 0.1);
    dal(y, V(0, 0.1, 0), V(0.02, 0.32, 0), 0.025, 0.018, P.yesil, 5);
    for (const s of [-1, 1]) y.add(new THREE.IcosahedronGeometry(0.09, 0), P.yesilA, M(V(0.08 * s, 0.34, 0), undefined, V(1.4, 0.45, 0.8)));
    y.add(new THREE.IcosahedronGeometry(0.05, 0), P.acik, M(V(0.02, 0.4, 0)));
    tepe = V(0, 0.45, 0);
  } else if (asama === 'fidan') {
    // ince gövde + destek çubuğu + birkaç yaprak kümesi
    const a = V(0, 0, 0), b = V(0.06, 0.55, 0.02), c = V(-0.02, 1.0, 0.04);
    dal(y, a, b, 0.055, 0.04, kabukA, 5);
    dal(y, b, c, 0.04, 0.025, kabukA, 5);
    dal(y, V(-0.16, 0, -0.05), V(-0.16, 0.8, -0.05), 0.02, 0.02, new THREE.Color(0xc9a37a), 4);
    y.add(new THREE.TorusGeometry(0.1, 0.012, 3, 6), new THREE.Color(0xe8d9b0), M(V(-0.06, 0.55, -0.01), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), V(1, 0.6, 1)));
    const kum: [number, number, number, number, THREE.Color][] = [
      [0, 1.08, 0.03, 0.22, P.yesilA], [0.16, 0.92, 0.05, 0.16, P.yesil], [-0.15, 0.95, 0, 0.16, P.acik], [0.03, 1.25, 0, 0.13, P.acik],
    ];
    for (const [x, yy, z, rr, cc] of kum) y.add(new THREE.IcosahedronGeometry(rr, 0), cc, M(V(x, yy, z)));
    tepe = V(0, 1.35, 0);
  } else {
    const H = asama === 'genc' ? 1.7 : 2.6;
    const R0 = asama === 'genc' ? 0.11 : 0.19;
    // kıvrımlı gövde
    const lean = V((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.3);
    const pts = [0, 0.33, 0.66, 1].map((k) => V(lean.x * Math.sin(k * 2.2) + (k > 0.5 ? -lean.x * 0.4 : 0), k * H, lean.z * k));
    for (let i = 0; i < 3; i++) dal(y, pts[i], pts[i + 1], R0 * (1 - i * 0.25), R0 * (1 - (i + 1) * 0.25) + 0.02, i === 0 ? kabuk : kabukA, 6);
    // kök çıkıntıları
    if (asama !== 'genc' && !sade) for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + r();
      dal(y, V(0, 0.25, 0), V(Math.cos(a) * 0.42, 0.02, Math.sin(a) * 0.42), 0.09, 0.03, kabuk, 4);
    }
    const ust = pts[3];
    const genc = asama === 'genc';
    // taç: şemsiye biçimi (jakaranda gibi geniş, yassı); ortada büyük kubbe, çevresinde halka kümeler
    const RT = genc ? 0.62 : asama === 'cicek' ? 1.15 : 1.05; // halka yarıçapı
    const nHalka = genc ? 4 : asama === 'cicek' ? 8 : 7;
    const tacY = ust.y + (genc ? 0.25 : 0.35);
    const renkler = genc ? [P.acik, P.yesilA, P.orta, P.yesil] : asama === 'buyuk' ? [P.orta, P.koyu, P.acik, P.orta, P.koyu, P.acik, P.orta] : [P.acik, P.orta, P.lila, P.pembe, P.acik, P.orta, P.lila, P.pembe];
    const kumeler: [THREE.Vector3, number][] = [];
    const orta = V(ust.x, tacY + (genc ? 0.2 : 0.35), ust.z);
    yt.add(new THREE.IcosahedronGeometry(genc ? 0.55 : 0.9, 1), genc ? P.acik : asama === 'buyuk' ? P.orta : P.acik, M(orta, new THREE.Quaternion().setFromEuler(new THREE.Euler(r(), r(), r())), V(1, 0.7, 1)), 0.09);
    const a0 = r() * 6.28;
    for (let i = 0; i < nHalka; i++) {
      const a = a0 + (i / nHalka) * Math.PI * 2 + (r() - 0.5) * 0.4;
      const rr = (genc ? 0.38 : 0.55) * (0.85 + r() * 0.3);
      const c = V(ust.x + Math.cos(a) * RT, tacY - (genc ? 0.05 : 0.1) + r() * 0.2, ust.z + Math.sin(a) * RT);
      kumeler.push([c, rr]);
      // ana dal: gövdenin üstünden kümeye
      const bas = pts[2].clone().lerp(ust, 0.5 + r() * 0.5);
      if (!sade) dal(y, bas, c.clone().lerp(bas, 0.25), R0 * 0.42, 0.03, kabukA, 4);
      yt.add(new THREE.IcosahedronGeometry(sade ? rr * 1.08 : rr, sade ? 0 : 1), renkler[i % renkler.length], M(c, new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3)), V(1, 0.72, 1)), 0.09);
    }
    // çiçekli ağaçta tacın üstünde pembe-beyaz çiçek benekleri
    if (asama === 'cicek' && !sade) for (let i = 0; i < 22; i++) {
      const [c, rr] = i % 3 === 0 ? [orta, 0.95] : kumeler[i % kumeler.length];
      const a = r() * 6.28, b = r() * 1.2;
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
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI + (r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25));
      yt.add(new THREE.ConeGeometry(genc ? 0.08 : sade ? 0.17 : 0.14, h, sade ? 4 : 6, 1, true), (k) => ust2.clone().lerp(uc, k), M(pos.add(V(0, -h / 2, 0)), q), 0.04);
    }
    tepe = V(ust.x, tacY + (genc ? 0.75 : 1.2), ust.z);
  }

  group.add(y.bitir(matVC, !sade));
  if (yt.gs.length) group.add(yt.bitir(asama === 'cicek' ? matCicek : matVC, !sade));

  // Tabela: dipte küçük direk + levha, üstünde adı
  if (o.ad && !sade) {
    const t = new Yapici(r);
    const ahsap = new THREE.Color(0xa0703e);
    t.add(new THREE.BoxGeometry(0.06, 0.5, 0.06), ahsap, M(V(0, 0.25, 0)));
    t.add(new THREE.BoxGeometry(0.78, 0.3, 0.05), new THREE.Color(0xfff3dc), M(V(0, 0.52, 0.01)), 0.02);
    t.add(new THREE.BoxGeometry(0.84, 0.05, 0.07), ahsap, M(V(0, 0.68, 0.01)));
    const tab = t.bitir(matVC, false);
    const can = document.createElement('canvas');
    can.width = 256;
    can.height = 96;
    const x = can.getContext('2d')!;
    x.fillStyle = '#fff3dc';
    x.fillRect(0, 0, 256, 96);
    x.fillStyle = '#5b2d9e';
    x.font = 'bold 40px Nunito, "Trebuchet MS", sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const yazi = o.ad;
    let fs = 40;
    while (x.measureText(yazi).width > 236 && fs > 20) x.font = `bold ${(fs -= 2)}px Nunito, "Trebuchet MS", sans-serif`;
    x.fillText(yazi, 128, 50);
    const tex = new THREE.CanvasTexture(can);
    tex.colorSpace = THREE.SRGBColorSpace;
    const yuz = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.27), new THREE.MeshBasicMaterial({ map: tex }));
    yuz.position.set(0, 0.52, 0.04);
    const levha = new THREE.Group();
    levha.add(tab, yuz);
    const ileri = asama === 'tohum' || asama === 'fidan' ? 0.55 : asama === 'genc' ? 0.7 : 1.05;
    levha.position.set(0.25, 0, ileri);
    levha.rotation.y = -0.12;
    group.add(levha);
  }

  // Çiçekli ağaç: parıltılar ve süzülen taç yapraklar
  if (asama === 'cicek' && !sade) {
    const n = 14;
    const pos = new Float32Array(n * 3);
    const faz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const rr = 0.6 + r() * 1.1;
      pos.set([Math.cos(a) * rr, 1.6 + r() * 2.4, Math.sin(a) * rr], i * 3);
      faz[i] = r() * 6.28;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('faz', new THREE.BufferAttribute(faz, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute float faz; uniform float t; varying float a;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); a = 0.5 + 0.5*sin(t*2.2+faz);
          gl_PointSize = (10.0 + 26.0*a) * (12.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float a; void main(){ vec2 p = gl_PointCoord-0.5; float d = length(p);
        float yildiz = max(0.0, 1.0 - 9.0*abs(p.x*p.y)*8.0) * smoothstep(0.5,0.0,d);
        float k = smoothstep(0.5,0.0,d)*0.55 + yildiz*0.8; gl_FragColor = vec4(vec3(1.0,0.86,0.45)*k*a, 1.0); }`,
    });
    const pp = new THREE.Points(g, m);
    group.add(pp);
    // süzülen taç yapraklar
    const np = 10;
    const yp = new Float32Array(np * 3);
    const tohum = Array.from({ length: np }, () => ({ a: r() * 6.28, rr: 0.4 + r() * 1.2, h: r(), hiz: 0.25 + r() * 0.2 }));
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(yp, 3));
    const m2 = new THREE.PointsMaterial({ color: P.pembe.clone().lerp(P.beyaz, 0.3), size: 0.09, sizeAttenuation: true });
    const yaprak = new THREE.Points(g2, m2);
    group.add(yaprak);
    ticks.push((t) => {
      m.uniforms.t.value = t;
      tohum.forEach((p, i) => {
        const k = (p.h + t * p.hiz * 0.25) % 1;
        yp.set([Math.cos(p.a + k * 2) * p.rr + Math.sin(t + i) * 0.1, 3.2 * (1 - k) + 0.05, Math.sin(p.a + k * 2) * p.rr], i * 3);
      });
      g2.attributes.position.needsUpdate = true;
    });
  }

  // Susamış (tekrar zamanı): üstünde zıplayan su damlası; ceza yok, ağaç yine güzel
  if (o.susadi && !sade) {
    const d = new Yapici(r);
    const mavi = new THREE.Color(0x4fc3f7);
    d.add(new THREE.SphereGeometry(0.16, 8, 6), mavi, M(V(0, 0, 0)), 0.04);
    d.add(new THREE.ConeGeometry(0.135, 0.24, 8, 1, true), mavi, M(V(0, 0.17, 0)), 0.04);
    d.add(new THREE.SphereGeometry(0.045, 6, 4), new THREE.Color(0xffffff), M(V(-0.06, 0.05, 0.12)), 0);
    const damla = d.bitir(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, emissive: 0x1e88e5, emissiveIntensity: 0.35 }), false);
    const yer = tepe.clone().add(V(0, 0.35, 0));
    group.add(damla);
    ticks.push((t) => {
      damla.position.copy(yer).add(V(0, Math.abs(Math.sin(t * 2.6)) * 0.25, 0));
      damla.rotation.y = t;
    });
  }

  return { group, tepe, tick: (t) => ticks.forEach((f) => f(t)) };
}

/** Dua bahçesinin kapısı: mor salkımlı kemer + "Dua Bahçesi" levhası. */
export function kemer(): THREE.Group {
  const r = rng(99);
  const P = palet(0.5);
  const y = new Yapici(r);
  const beyaz = new THREE.Color(0xfaf3e6);
  for (const s of [-1, 1]) {
    y.add(new THREE.BoxGeometry(0.14, 2.3, 0.14), beyaz, M(V(s * 1.05, 1.15, 0)), 0.03);
  }
  y.add(new THREE.TorusGeometry(1.05, 0.07, 4, 12, Math.PI), beyaz, M(V(0, 2.3, 0)), 0.03);
  // kemerin üstünde yapraklar ve sarkan salkımlar
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    const p = V(Math.cos(a) * 1.05, 2.3 + Math.sin(a) * 1.05, 0);
    y.add(new THREE.IcosahedronGeometry(0.2 + r() * 0.08, 0), i % 3 === 0 ? P.yesil : i % 2 ? P.orta : P.acik, M(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 3, 0))), 0.1);
    if (i % 2 === 0 || i === 5) {
      const h = 0.35 + r() * 0.25;
      y.add(new THREE.ConeGeometry(0.09, h, 5, 1, true), (k) => P.koyu.clone().lerp(P.beyaz, k), M(p.clone().add(V(0, -0.15 - h / 2, (r() - 0.5) * 0.2)), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0))), 0.04);
    }
  }
  // yan direklerde sarmaşık
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) y.add(new THREE.IcosahedronGeometry(0.13, 0), k % 2 ? P.yesil : P.acik, M(V(s * 1.05 + (r() - 0.5) * 0.1, 0.4 + k * 0.5, 0.06)));
  const g = new THREE.Group();
  g.add(y.bitir(matVC));
  // levha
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
  const lev = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  lev.position.set(0, 3.0, 0.12);
  g.add(lev);
  const lev2 = lev.clone();
  lev2.position.z = -0.12;
  lev2.rotation.y = Math.PI;
  g.add(lev2);
  return g;
}
