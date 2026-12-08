import * as THREE from 'three';
import { World } from '@app/garden3d/world';
import { duaAgaci, kemer, type Asama } from './agac';

const host = document.getElementById('g')!;
const bos = new Proxy({}, { get: () => () => {} }) as any;
const w = new World(host, bos);
const kinds = ['🌷', '🌻', '🌹', '🌼', '🌳', '🍎'];
w.sync({
  garden: Array.from({ length: 9 }, (_, i) => ({ slot: i, kind: kinds[i % 6] })),
  slots: 9, toys: ['🛏️', '🧶', '⚽'], sel: null, giyili: [], dostlar: ['tavsan', 'kuzu'],
  oyun: [{ id: 'kaydirak', yer: 7, yon: 0 }, { id: 'atlikarinca', yer: 4, yon: 0 }, { id: 'oyunevi', yer: 9, yon: 0 }, { id: 'trambolin', yer: 2, yon: 0 }],
  cit: ['saksi', 'saksi', 'firildak', 'balon'], yerSec: null,
} as any);
const agaclar: { g: THREE.Group; tick: (t: number) => void }[] = [];
const api = {
  THREE, w,
  ekle(asama: Asama, x: number, z: number, opt: { ton?: number; ad?: string; ry?: number; tohum?: number } = {}) {
    const a = duaAgaci(asama, opt);
    const lod = new THREE.LOD();
    lod.addLevel(a.group, 0);
    if ((window as any).LOD !== false) lod.addLevel(duaAgaci(asama, { ...opt, sade: true }).group, 24);
    lod.position.set(x, 0, z);
    lod.rotation.y = opt.ry ?? 0;
    (w as any).scene.add(lod);
    agaclar.push({ g: lod as any, tick: a.tick });
    return a;
  },
  olc() {
    const r = (w as any).renderer as THREE.WebGLRenderer;
    return { draw: r.info.render.calls, tri: r.info.render.triangles };
  },
  agacOlc() {
    let tri = 0, mesh = 0;
    for (const a of agaclar) a.g.traverse((o: any) => { if (o.isMesh) { mesh++; const g = o.geometry; tri += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } });
    return { agac: agaclar.length, mesh, tri: Math.round(tri) };
  },
  kemer(x: number, z: number, s = 1) {
    const k = kemer();
    k.position.set(x, 0, z);
    k.scale.setScalar(s);
    (w as any).scene.add(k);
  },
  yol(x0: number, z0: number, x1: number, z1: number) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0)), new THREE.MeshStandardMaterial({ color: 0xe6d2ab, roughness: 1 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, 0.015, (z0 + z1) / 2);
    m.receiveShadow = true;
    (w as any).scene.add(m);
  },
  bak(x: number, y: number, z: number, az: number, pol: number, dist: number) { (w as any).bak(new THREE.Vector3(x, y, z), az, pol, dist, true); },
  focus(f: string) { (w as any).focus(f, true); },
};
(window as any).K = api;
(host as any).world = w;
function dongu(t: number) { for (const a of agaclar) a.tick(t / 1000); requestAnimationFrame(dongu); }
requestAnimationFrame(dongu);
