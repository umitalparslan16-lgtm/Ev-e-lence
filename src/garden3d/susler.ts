// Kedinin süsleri ve ikram kapları. Hepsi küçük, kodla kurulur ve freeze ile tek çizime birleşir.
// Konumlar kedi modelinin (models.ts › kitten) parçalarına göredir:
//   bas/yuz -> kafa grubu (kafa merkezi 0,0,0; yarıçap ~0.17)   boyun -> kedinin kendisi   sirt/ayak -> gövde grubu
import * as THREE from 'three';
import { mat, mesh, sph, cyl, box, cone, freeze } from './models';
import type { Yuva } from '../lib/katalog';

const torus = (r: number, t: number, rs = 8, ts = 24) => new THREE.TorusGeometry(r, t, rs, ts);

/** Süsün modeli ve nereye takılacağı. */
export function susModel(id: string): { group: THREE.Group; yer: Yuva } | null {
  const g = new THREE.Group();
  let yer: Yuva = 'bas';
  switch (id) {
    case 'tac': {
      const gold = mat(0xffc93c, { rough: 0.35 });
      g.position.set(0, 0.165, -0.01);
      g.rotation.z = 0.08;
      g.add(mesh(cyl(0.088, 0.08, 0.06, 20), gold, { y: 0.025 }));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.add(mesh(cone(0.026, 0.075, 6), gold, { x: Math.sin(a) * 0.082, y: 0.09, z: Math.cos(a) * 0.082 }));
        g.add(mesh(sph(0.014, 6, 4), gold, { x: Math.sin(a) * 0.082, y: 0.13, z: Math.cos(a) * 0.082 }));
      }
      g.add(mesh(sph(0.021, 8, 6), mat(0xe53950, { rough: 0.3 }), { y: 0.027, z: 0.086, sz: 0.5 }));
      g.add(mesh(sph(0.016, 8, 6), mat(0x42a5f5, { rough: 0.3 }), { x: 0.06, y: 0.027, z: 0.063, sz: 0.5, ry: 0.7 }));
      g.add(mesh(sph(0.016, 8, 6), mat(0x66bb6a, { rough: 0.3 }), { x: -0.06, y: 0.027, z: 0.063, sz: 0.5, ry: -0.7 }));
      break;
    }
    case 'sapka': {
      const hat = mat(0x5b3f8c);
      g.position.set(0.03, 0.165, -0.02);
      g.rotation.z = -0.22;
      g.add(mesh(cyl(0.105, 0.105, 0.014, 24), hat, { y: 0.0 }));
      g.add(mesh(cyl(0.062, 0.068, 0.12, 20), hat, { y: 0.066 }));
      g.add(mesh(cyl(0.07, 0.07, 0.026, 20), mat(0xf06292), { y: 0.022 }));
      g.add(mesh(sph(0.022, 8, 6), mat(0xffeb3b), { x: 0.05, y: 0.03, z: 0.045 }));
      break;
    }
    case 'cicek': {
      g.position.set(0, 0.115, 0);
      g.rotation.x = -0.12;
      g.add(mesh(torus(0.125, 0.012, 6, 28), mat(0x4caf50), { rx: Math.PI / 2 }));
      const renk = [0xff8fab, 0xffffff, 0xffd54f, 0xce93d8];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        const x = Math.sin(a) * 0.125;
        const z = Math.cos(a) * 0.125;
        const c = mat(renk[i % 4]);
        for (let k = 0; k < 5; k++) {
          const b = (k / 5) * Math.PI * 2;
          g.add(mesh(sph(0.016, 6, 4), c, { x: x + Math.sin(b) * 0.018, y: 0.012 + Math.cos(b) * 0.018 * 0.4, z: z + Math.cos(b) * 0.018, shadow: false }));
        }
        g.add(mesh(sph(0.012, 6, 4), mat(0xffb300), { x, y: 0.02, z, shadow: false }));
      }
      break;
    }
    case 'gozluk': {
      yer = 'yuz';
      const f = mat(0xe84a7f, { rough: 0.4 });
      for (const s of [-1, 1]) {
        g.add(mesh(torus(0.042, 0.008, 6, 18), f, { x: s * 0.066, y: 0.022, z: 0.172, shadow: false }));
        g.add(mesh(box(0.008, 0.008, 0.12), f, { x: s * 0.112, y: 0.03, z: 0.115, ry: s * 0.25, shadow: false }));
      }
      g.add(mesh(cyl(0.006, 0.006, 0.05, 5), f, { y: 0.032, z: 0.18, rz: Math.PI / 2, shadow: false }));
      break;
    }
    case 'tasma':
    case 'atki': {
      yer = 'boyun';
      // boyun: gövdeden kafaya giden eksene dik halka
      // kafa ile gövdenin birleştiği yerde, önü (çene altı) aşağıda 30° eğik halka
      g.position.set(0, 0.355, 0.215);
      g.rotation.x = -1.05;
      if (id === 'tasma') {
        g.add(mesh(torus(0.14, 0.02, 6, 28), mat(0xe53935), {}));
        g.add(mesh(sph(0.034, 10, 8), mat(0xffc93c, { rough: 0.3 }), { y: -0.157, z: 0.03 }));
        g.add(mesh(box(0.034, 0.007, 0.012), mat(0x5d4037), { y: -0.17, z: 0.06, rx: 0.5, shadow: false }));
      } else {
        const a = mat(0x4fc3f7, { rough: 1 });
        const b = mat(0xffffff, { rough: 1 });
        g.add(mesh(torus(0.145, 0.032, 8, 28), a, { z: 0.02 }));
        g.add(mesh(torus(0.145, 0.03, 8, 28), b, { z: -0.025 }));
        // sarkan uç
        g.add(mesh(box(0.065, 0.025, 0.17), a, { x: 0.06, y: -0.17, z: -0.07, rx: 0.2, rz: 0.2 }));
        g.add(mesh(box(0.067, 0.027, 0.035), b, { x: 0.064, y: -0.19, z: -0.16, rx: 0.2, rz: 0.2 }));
      }
      break;
    }
    case 'canta': {
      yer = 'sirt';
      const o = mat(0xff9800);
      g.position.set(0, 0.4, -0.04);
      g.add(mesh(box(0.17, 0.11, 0.16), o, { y: 0.05 }));
      g.add(mesh(cyl(0.085, 0.085, 0.16, 12), o, { y: 0.105, rz: Math.PI / 2 }));
      g.add(mesh(box(0.1, 0.06, 0.02), mat(0xffcc80), { y: 0.04, z: -0.085 }));
      g.add(mesh(sph(0.012, 6, 4), mat(0x6d4c41), { y: 0.07, z: -0.096 }));
      for (const s of [-1, 1]) g.add(mesh(box(0.02, 0.17, 0.03), mat(0xe65100), { x: s * 0.09, y: -0.03, z: 0.05, rz: s * 0.35 }));
      break;
    }
    case 'patik': {
      yer = 'ayak';
      const p = mat(0xf48fb1, { rough: 1 });
      const w = mat(0xffffff, { rough: 1 });
      for (const [x, z] of [[-0.1, 0.175], [0.1, 0.175], [-0.1, -0.145], [0.1, -0.145]]) {
        g.add(mesh(cyl(0.056, 0.06, 0.075, 10), p, { x, y: 0.035, z }));
        g.add(mesh(torus(0.054, 0.014, 5, 12), w, { x, y: 0.075, z, rx: Math.PI / 2 }));
      }
      break;
    }
    default:
      return null;
  }
  freeze(g);
  return { group: g, yer };
}

/** İkram kabı: süt kâsesi ya da tabakta balık. icerik: kedi yedikçe küçülür. */
export function ikramModel(id: string) {
  const g = new THREE.Group();
  const icerik = new THREE.Group();
  if (id === 'sut') {
    g.add(mesh(cyl(0.12, 0.085, 0.07, 18), mat(0x64b5f6), { y: 0.035 }));
    g.add(mesh(torus(0.115, 0.012, 6, 20), mat(0xffffff), { y: 0.07, rx: Math.PI / 2 }));
    icerik.position.y = 0.062;
    icerik.add(mesh(cyl(0.104, 0.104, 0.012, 18), mat(0xfffdf5, { rough: 0.3 }), { shadow: false }));
  } else {
    g.add(mesh(cyl(0.15, 0.12, 0.025, 20), mat(0xffffff, { rough: 0.4 }), { y: 0.013 }));
    g.add(mesh(torus(0.145, 0.01, 5, 22), mat(0x4fc3f7), { y: 0.026, rx: Math.PI / 2 }));
    icerik.position.y = 0.05;
    const f = mat(0xff8a65);
    icerik.add(mesh(sph(0.05, 12, 8), f, { sx: 1.9, sy: 0.6 }));
    icerik.add(mesh(cone(0.04, 0.06, 6), f, { x: -0.115, rz: Math.PI / 2, sx: 0.4 }));
    icerik.add(mesh(sph(0.009, 6, 4), mat(0x222222), { x: 0.065, y: 0.012, z: 0.02 }));
  }
  freeze(g);
  freeze(icerik);
  g.add(icerik);
  return { group: g, icerik };
}
