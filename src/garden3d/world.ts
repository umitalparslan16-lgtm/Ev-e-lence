// 3B bahçe sahnesi. Preact tarafı sync() ile durumu verir; dokunuşlar olaylar ile geri bildirilir.
//
// Yerleşim (yukarıdan, kamera +z tarafında):
//   arkada ev (sol) ve ahır (sağ) · ortada tarla (büyüdükçe önce yana, sonra öne genişler)
//   solda salıncaklı ağaç ve bank · sağda kedi köşesi (kulübe, minder, hediyeler) · sağ önde gölet
//   sol çitin dışında oyun alanı (salıncaklı ağacın yanındaki kapıdan girilir; 3 × 4 yer, çitinde süsler)
//   ev ile ahırın arkasında dua yolu (arka çitteki mor kemerden girilir; her ezber yolun iki yanında bir ağaç)
// Tarla ne kadar büyürse büyüsün kedi köşesine ve gölete ulaşmaz; çocuklar göletin, kedi köşesinin,
// ağacın ve bankın etrafından dolaşır; oyun alanında eşyaların arasındaki yollardan yürür.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as M from './models';
import * as P from './props';
import { freeze } from './models';
import { Kid, type Task, type BinGorev } from './kid';
import { esyaYap, renkliCit, bayrakIpi, CitSus, type Esya, type OyunSesi } from './oyunAlani';
import { susModel, ikramModel } from './susler';
import { Dost, Kuzu, Tavuk, Tavsan, Kaplumbaga, JaponBaligi, Kirpi, Sincap, Keci, type Alan } from './dostlar';
import { AvluSus, AVLU_YER, avluEngel, avluDolu, PIKNIK, PIKNIK_RY, CESME } from './avlu';
import { DuaYolu, kemer, yol as duaYoluZemini, agacOnu, duaYolunda, YOL_X, KEMER_Z, DUA_ALAN, type DuaAgac } from './duaYolu';
import { efekt } from '../lib/audio';

export type GardenView = {
  garden: { slot: number; kind: string }[];
  slots: number;
  toys: string[];
  sel: string | null;
  giyili: string[]; // kedinin taktığı süsler
  dostlar: string[];
  oyun: { id: string; yer: number; yon: number }[]; // oyun alanının eşyaları (yer -1: henüz konmadı)
  yerSec: { id: string; mod: 'koy' | 'tasi' } | null; // oyun alanında yer seçiliyor (parlayan yerler)
  cit: string[]; // oyun alanının çit süsleri (alındıkları sırayla; aynı süsün n. tanesi CIT_YER'deki n. yerde)
  avlu: string[]; // bahçe süsleri (alındıkları sırayla; aynı süsün n. tanesi AVLU_YER'deki n. yerde)
  dua: DuaAgac[]; // dua yolunun ağaçları (başlanan her ezber bir ağaç)
};
export type GardenEvents = {
  plot: (slot: number) => void;
  plant: (slot: number) => void;
  kid: (name: string) => void;
  cat: () => void;
  watered: (name: string) => void;
  dost: (id: string) => void;
  ped: (yer: number) => void; // yer seçerken parlayan bir yere dokunuldu
  oyun: (id: string) => void; // oyun alanında bir eşyaya dokunuldu
  dua: (id: string) => void; // dua yolunda bir ağaca dokunuldu
};
export type Focus = 'field' | 'cat' | 'dost' | 'pond' | 'swing' | 'oyun' | 'dua' | 'all';

export function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PITCH = 1.42; // parseller arası
const PLOT = 1.08;
const Z0 = -3.3; // ilk sıra
const HOUSE = V(-5.6, 0, -9.8);
const BARN = V(6.0, 0, -10.0);
const SWING_TREE = V(-7.9, 0, -0.8);
const BENCH = V(-7.7, 0, 3.1);
const BENCH_RY = 1.15; // bank sahnenin ortasına baksın
const CATC = V(8.1, 0, -1.4); // kedi köşesinin ortası
const CAT_RY = -0.55; // köşenin önü sahnenin ortasına baksın
const POND = V(8.0, 0, 5.1);
const POND_R = 1.75;
const WELL = V(-9.3, 0, 7.0);
const DOSTC = V(9.2, 0, -5.6); // yeni dostların köşesi (ahırla kedi köşesi arası, saman balyalarının önü)
/** Ağıl: tavuk, civcivler, kuzu ve tavşan bunun içinde dolaşır (sağı çalı, arkası saman ve ahır). */
const AGIL = { x0: 7.95, x1: 10.55, z0: -7.4, z1: -4.05 };
const AGIL_ICI: Alan = { x0: 8.35, x1: 9.85, z0: -6.9, z1: -4.45 };
const KULUBE = V(10.05, 0, -4.75); // tavşan kulübesi
/** Ağılda yaşayan dostlar (çocuklar çitin yanına gidip seyreder). */
const AGIL_DOST = new Set(['kuzu', 'civciv', 'tavsan', 'keci']);
/** Kirpinin dolaştığı yer: kuyu ile salıncaklı ağaç arası, bankın arkası. */
const KIRPI_ALAN: Alan = { x0: -10.3, x1: -8.9, z0: 1.3, z1: 5.7 };
const DEGIRMEN = AVLU_YER.degirmen[0];
const YARD = { x: 11.5, back: -13, front: 11.5 }; // çevre çiti
const DECK_Y = 0.14;
/** Oyun alanı: sol çitin dışında, salıncaklı ağacın yanındaki kapıdan girilir. 3 sütun × 4 sıra yer (2.8 m). */
const OA = { x0: -20.7, x1: -11.5, z0: -7.6, z1: 4.4 };
const OA_PITCH = 2.8;
const OA_AX = [-11.9, -14.7, -17.5, -20.3]; // yerlerin arasındaki yürüme yolları (x sabit)
const OA_AZ = [-7.2, -4.4, -1.6, 1.2, 4.0]; // (z sabit)
const KAPI_Z = -1.6;
const KAPI_IC = V(-10.8, 0, KAPI_Z); // kapının bahçe tarafı
const KAPI_DIS = V(-12.2, 0, KAPI_Z); // kapının oyun alanı tarafı
const OA_MERKEZ = V(-16.1, 0, -1.6);
const KAPI2_IC = V(YOL_X, 0, -12.15); // dua yolu kapısının bahçe tarafı
const KAPI2_DIS = V(YOL_X, 0, KEMER_Z - 0.9); // kapının yol tarafı
const pedPos = (i: number) => V(-13.3 - (i % 3) * OA_PITCH, 0, -5.8 + Math.floor(i / 3) * OA_PITCH);
const oyunAlaninda = (x: number, z: number) => x < OA.x1 - 0.1 && x > OA.x0 && z > OA.z0 && z < OA.z1;
/** Çit süslerinin yerleri [x, z, dönüş] (dönüş: süsün önü çitin dışına baksın). Önce en çok görünen yerler gelir;
 * hepsi çitin üstünde ya da dışında, çocukların yürüdüğü yollar boş kalır. */
const CIT_ON = (x: number): [number, number, number] => [x, OA.z1, 0]; // ön çit (kameraya bakar)
const CIT_SOL = (z: number): [number, number, number] => [OA.x0, z, -Math.PI / 2]; // sol çit
const CIT_YER: Record<string, [number, number, number][]> = {
  saksi: [-16.87, -15.33, -18.4, -13.8, -19.93, -12.27].map(CIT_ON),
  firildak: [...[-16.1, -19.17, -13.04].map(CIT_ON), ...[2.4, -3.8, -6.2].map(CIT_SOL)],
  balon: [
    [-11.5, -0.4, Math.PI / 2], // kapının iki yanı
    [-11.5, -2.8, Math.PI / 2],
    [OA.x0, OA.z1, -Math.PI / 4], // ön köşeler
    [OA.x0, OA.z0, -Math.PI * 0.75],
  ],
  fener: [
    [OA.x0 - 0.35, OA.z1 + 0.35, -Math.PI / 4],
    [-11.9, OA.z1 + 0.35, 0],
    [OA.x0 - 0.35, -1.6, -Math.PI / 2],
    [OA.x0 - 0.35, OA.z0 - 0.35, -Math.PI * 0.75],
  ],
};

/** Hediyelerin kedi köşesindeki yeri (köşeye göre): x, z, dönüş. */
const TOY_SPOT: Record<string, [number, number, number]> = {
  '🛏️': [0, 0, 0],
  '🧶': [0.62, 0.5, 0],
  '🐟': [-0.62, 0.42, 0.5],
  '🎀': [-0.1, 0.9, 0.3],
  '🧸': [-0.84, -0.34, 1.1],
  '⚽': [0.8, -0.28, 0],
  '🐭': [0.32, 0.92, -0.6],
  '🦋': [0, 0, 0],
  '🪶': [1.73, -0.15, Math.PI],
  '🥣': [-1.72, 0.5, 0.9],
  '🏰': [-1.52, -1.06, 0.9],
  '🧺': [0.92, -1.6, -0.5],
  '🌈': [1.56, 0.9, Math.PI / 3 + Math.PI / 2],
  '🎈': [1.43, -1.0, 0],
};
const ON_DECK = new Set(['🛏️', '🧶', '🐟', '🎀', '🧸', '⚽', '🐭', '🦋']);

type PlantSlot = { group: THREE.Group; kind: string; born: number; wiggle: number };
type Scatter = { mesh: THREE.InstancedMesh; pts: { x: number; z: number; y: number; s: number; ry: number }[] };
type CatGoal = { pos: THREE.Vector3; look: THREE.Vector3; act: 'bat' | 'eat' | 'sit' | 'crouch' | 'look' | 'home'; dur?: number };
/** İkram kabının kedi köşesindeki yeri (köşeye göre), kedinin yemek için durduğu yer. */
const IKRAM_AT = V(0.04, DECK_Y, 0.58); // yatağın hemen önü: kedi yatağından uzanıp yer

export class World {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 0.1, 220);
  private controls: OrbitControls;
  private raf = 0;
  private last = performance.now();
  private time = 0;
  private ro: ResizeObserver;
  private fx: HTMLDivElement;
  private fly: { t0: number; fromT: THREE.Vector3; fromP: THREE.Vector3; toT: THREE.Vector3; toP: THREE.Vector3 } | null = null;

  private field = new THREE.Group();
  private plots: { group: THREE.Group; soil: THREE.MeshStandardMaterial; pos: THREE.Vector3; marker: THREE.Mesh }[] = [];
  private plants = new Map<number, PlantSlot>();
  private cols = 3;
  private slots = 0;
  private sel: string | null = null;
  private first = true;
  private grass: Scatter[] = [];
  private obstacles: { c: THREE.Vector3; r: number }[] = [];

  private kids: Kid[] = [];
  private nextWaterer = 1;
  private swing!: { pivot: THREE.Group; seat: THREE.Group };
  private corner = new THREE.Group(); // kedi köşesi (kedi ve hediyeler bunun içinde)
  private cushion!: THREE.Mesh;
  private cat!: ReturnType<typeof M.kitten>;
  private catJump = -1;
  private catY = DECK_Y + 0.04; // kedinin zıplamasız yüksekliği
  private catMode: { mode: 'home' | 'go' | 'play' | 'back'; t0: number; next: number; from: THREE.Vector3; goal: CatGoal | null } = {
    mode: 'home',
    t0: 0,
    next: 6,
    from: new THREE.Vector3(),
    goal: null,
  };
  private toys = new Map<string, THREE.Group>();
  private susler = new Map<string, THREE.Group>(); // kedinin taktığı süslerin modelleri
  private ikramKap: { group: THREE.Group; icerik: THREE.Group; t0: number; bitti: number } | null = null;
  private dostlar = new Map<string, Dost>();
  private oyunlar = new Map<string, Esya>(); // oyun alanına konmuş eşyalar
  private oyunDurum = new Map<string, { yer: number; yon: number }>();
  private citler = new Map<string, CitSus>(); // çit süsleri ("saksi#0", "saksi#1"…)
  private avlular = new Map<string, AvluSus>(); // bahçe süsleri ("lamba#0", "cesme#0"…)
  private maxTy = 1.5; // kameranın bakış noktası en çok bu yükseklikte
  private duaYolu = new DuaYolu(); // dua yolunun ağaçları
  private pedler: { isik: THREE.Mesh; halka: THREE.Mesh }[] = [];
  private pedMat = new THREE.MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.4, depthWrite: false });
  private yerSec: GardenView['yerSec'] = null;
  private ducks: THREE.Group[] = [];
  private ripples: THREE.Mesh[] = [];
  private tapRp!: THREE.Mesh; // göle dokununca yayılan halka (yalnız o an görünür)
  private tapRpT = -10;
  private flies: ReturnType<typeof M.butterfly>[] = [];
  private birds: THREE.Group[] = [];
  private clouds: THREE.Group[] = [];
  private smoke: THREE.Mesh[] = [];
  private chimney = new THREE.Vector3();
  private drops: { m: THREE.Mesh; v: THREE.Vector3; life: number }[] = [];
  private dropGeo = new THREE.SphereGeometry(0.03, 6, 4);
  private dropMat = M.mat(0x4fc3f7, { rough: 0.2, emissive: 0x1e88e5, ei: 0.3 });
  private ray = new THREE.Raycaster();
  private down: { x: number; y: number; t: number } | null = null;

  constructor(private host: HTMLElement, private ev: GardenEvents) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.classList.add('g3d-canvas');
    this.fx = document.createElement('div');
    this.fx.className = 'g3d-fx';
    host.appendChild(this.fx);
    (host as unknown as { world: World }).world = this;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = false; // yere paralel kaydır
    this.controls.panSpeed = 0.8;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 30;
    this.controls.minPolarAngle = 0.45;
    this.controls.maxPolarAngle = 1.25;
    this.controls.minAzimuthAngle = -1.2;
    this.controls.maxAzimuthAngle = 1.2;
    this.controls.rotateSpeed = 0.6;
    this.controls.addEventListener('start', () => (this.fly = null));

    this.build();
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerup', this.onUp);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    document.addEventListener('visibilitychange', this.onVis);
    this.loop();
  }

  // ---------------- Sahne kurulumu ----------------
  private build() {
    const sc0 = this.scene;
    const s = new THREE.Group(); // hareketsiz parçalar: sonunda birleştirilir
    sc0.fog = new THREE.Fog(0xd8eef8, 32, 95);
    sc0.add(P.skyDome(0x4fa8e8, 0x9fd4f5, 0xd8eef8));
    sc0.add(new THREE.HemisphereLight(0xe3f3ff, 0x6c9a4c, 1.15));
    const sun = new THREE.DirectionalLight(0xfff0d6, 2.7);
    sun.position.set(10, 17, 9);
    sun.target.position.set(0, 0, -1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -19; // solda oyun alanı da gölgede kalsın
    sc.right = 17;
    sc.top = 17;
    sc.bottom = -17;
    sc.near = 2;
    sc.far = 60;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.035;
    sc0.add(sun, sun.target);

    // Zemin: bahçe içi bakımlı çim, dışı kır
    const inYard = (x: number, z: number) => (Math.abs(x) < YARD.x && z > YARD.back && z < YARD.front) || oyunAlaninda(x, z);
    sc0.add(P.ground(inYard));
    const rnd = P.rand(7);

    // Hareketsiz alanlar (çimen/çiçek bunların üstünde bitmesin)
    const blocked = (x: number, z: number) =>
      Math.hypot(x - POND.x, z - POND.z) < POND_R * 1.3 ||
      Math.hypot(x - CATC.x, z - CATC.z) < 1.45 ||
      (Math.abs(x - HOUSE.x) < 2.6 && Math.abs(z - HOUSE.z) < 2.1) ||
      (Math.abs(x - BARN.x) < 2 && Math.abs(z - BARN.z) < 1.8) ||
      Math.hypot(x - WELL.x, z - WELL.z) < 0.8 ||
      (x < OA.x1 + 0.3 && x > OA.x0 - 0.3 && z > OA.z0 - 0.3 && z < OA.z1 + 0.3) || // oyun alanı
      (Math.abs(x - YOL_X) < 1.1 && z < YARD.back + 0.8) || // dua yolu
      avluDolu(x, z); // çeşmenin ve piknik örtüsünün yeri

    // Çim tutamları (örnekli, renkleri ayrı ayrı)
    const blades = new THREE.InstancedMesh(P.grassBlades(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 1100);
    const bladePts: Scatter['pts'] = [];
    const gc = [0x5ea443, 0x6fb44f, 0x84c45c, 0x4f9a3c];
    for (let i = 0; i < 1100; i++) {
      let x = 0;
      let z = 0;
      do {
        x = (rnd() - 0.5) * 34;
        z = -16 + rnd() * 31;
      } while (blocked(x, z));
      bladePts.push({ x, z, y: 0, s: 0.75 + rnd() * 0.8, ry: rnd() * 6.3 });
      blades.setColorAt(i, new THREE.Color(gc[i % 4]));
    }
    blades.receiveShadow = true;
    sc0.add(blades);
    this.grass.push({ mesh: blades, pts: bladePts });
    // Kır çiçekleri
    const wild = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, flatShading: true }), 220);
    const wildPts: Scatter['pts'] = [];
    const wc = [0xffffff, 0xffe066, 0xff8fab, 0xb39ddb, 0xffb74d];
    for (let i = 0; i < 220; i++) {
      let x = 0;
      let z = 0;
      do {
        x = (rnd() - 0.5) * 34;
        z = -16 + rnd() * 31;
      } while (blocked(x, z));
      wildPts.push({ x, z, y: 0.12 + rnd() * 0.08, s: 0.8 + rnd() * 0.6, ry: 0 });
      wild.setColorAt(i, new THREE.Color(wc[i % 5]));
    }
    sc0.add(wild);
    this.grass.push({ mesh: wild, pts: wildPts });

    // Uzak tepeler, bahçe dışındaki ağaçlar
    const hills: [number, number, number, number, number][] = [
      [-24, -38, 14, 0x86c168, 0.36], [2, -55, 18, 0x7cb862, 0.3], [27, -38, 15, 0x86c168, 0.34], [-42, -16, 13, 0x8fc56f, 0.32], [42, -14, 13, 0x8fc56f, 0.32], [-40, 16, 12, 0x8fc56f, 0.28], [40, 18, 12, 0x8fc56f, 0.28],
    ];
    for (const [x, z, r, c, sy] of hills) s.add(M.mesh(M.sph(r, 28, 14), M.mat(c, { flat: true }), { x, z, sy, shadow: false }));
    const outside: [number, number][] = [];
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + rnd() * 0.15;
      const r = 15 + rnd() * 7;
      const x = Math.cos(a) * r * 1.05;
      const z = Math.sin(a) * r - 2;
      if (z > 10 && Math.abs(x) < 12) continue; // kameranın önünü kapatmasın
      if (x > OA.x0 - 2.5 && x < OA.x1 && z > OA.z0 - 2.5 && z < OA.z1 + 2.5) continue; // oyun alanının yeri
      if (x > DUA_ALAN.x0 - 2 && x < DUA_ALAN.x1 + 2 && z < YARD.back + 0.5) continue; // dua yolunun yeri
      if (Math.hypot(x - DEGIRMEN[0], z - DEGIRMEN[1]) < 3.4) continue; // yel değirmeninin yeri
      outside.push([x, z]);
    }
    outside.forEach(([x, z], i) => {
      const t = i % 3 === 0 ? M.tree({ s: 1.2 + rnd() * 0.5, dark: i % 2 === 0 }) : M.pine(1.1 + rnd() * 0.6);
      t.position.set(x, 0, z);
      t.rotation.y = rnd() * 6;
      s.add(t);
    });
    // Bahçe içindeki ağaçlar
    for (const [x, z, sc2, apples] of [[-9.6, -4.6, 1.15, true], [9.9, 9.6, 1.0, false], [-9.8, 10, 1.05, true], [3.6, -12, 0.9, false]] as [number, number, number, boolean][]) {
      const t = M.tree({ s: sc2, apples });
      t.position.set(x, 0, z);
      t.rotation.y = x;
      s.add(t);
    }

    // Çevre çiti ve kapı
    const rail = (len: number, x: number, z: number, ry: number) => {
      const f = P.railFence(len);
      f.position.set(x, 0, z);
      f.rotation.y = ry;
      s.add(f);
    };
    // sol çitte oyun alanına açılan kapı
    const k0 = KAPI_Z - 1.1;
    const k1 = KAPI_Z + 1.1;
    rail(k0 - YARD.back, -YARD.x, (k0 + YARD.back) / 2, Math.PI / 2);
    rail(YARD.front - k1, -YARD.x, (YARD.front + k1) / 2, Math.PI / 2);
    const ok = P.gate(2.0);
    ok.position.set(-YARD.x, 0, KAPI_Z);
    ok.rotation.y = Math.PI / 2;
    s.add(ok);
    rail(YARD.front - YARD.back, YARD.x, (YARD.front + YARD.back) / 2, Math.PI / 2);
    // oyun alanının renkli çiti ve arkasında bayraklı ip
    for (const [len, x, z, ry] of [
      [OA.x1 - OA.x0, (OA.x0 + OA.x1) / 2, OA.z0, 0],
      [OA.x1 - OA.x0, (OA.x0 + OA.x1) / 2, OA.z1, 0],
      [OA.z1 - OA.z0, OA.x0, (OA.z0 + OA.z1) / 2, Math.PI / 2],
    ] as [number, number, number, number][]) {
      const c = renkliCit(len);
      c.position.set(x, 0, z);
      c.rotation.y = ry;
      s.add(c);
    }
    const bi = bayrakIpi(OA.x1 - OA.x0 - 1.2, 2.2);
    bi.position.set((OA.x0 + OA.x1) / 2, 0, OA.z0 + 0.15);
    s.add(bi);
    // arka çitte dua yolunun kemerli kapısı
    const kx0 = YOL_X - 1.05;
    const kx1 = YOL_X + 1.05;
    rail(kx0 + YARD.x, (kx0 - YARD.x) / 2, YARD.back, 0);
    rail(YARD.x - kx1, (YARD.x + kx1) / 2, YARD.back, 0);
    const km = kemer();
    km.position.set(YOL_X, 0, KEMER_Z);
    km.scale.setScalar(0.9);
    s.add(km);
    s.add(duaYoluZemini());
    rail(YARD.x - 1.2, -(YARD.x + 1.2) / 2, YARD.front, 0);
    rail(YARD.x - 1.2, (YARD.x + 1.2) / 2, YARD.front, 0);
    const gt = P.gate(2.4);
    gt.position.set(0, 0, YARD.front);
    s.add(gt);
    for (const x of [-1.75, 1.75]) {
      const l = P.lanternPost(1.5);
      l.position.set(x, 0, YARD.front - 0.5);
      s.add(l);
    }
    const mb = P.mailbox();
    mb.position.set(2.6, 0, YARD.front - 0.6);
    mb.rotation.y = -0.3;
    s.add(mb);
    // budanmış çalılar
    for (const [len, x, z, ry, seed] of [[5, -YARD.x + 0.6, 6.5, Math.PI / 2, 3], [4, YARD.x - 0.6, -5.6, Math.PI / 2, 4], [6, -1.5, YARD.back + 0.7, 0, 5]] as [number, number, number, number, number][]) {
      const h = P.hedge(len, seed);
      h.position.set(x, 0, z);
      h.rotation.y = ry;
      s.add(h);
    }

    // Ev, ahır, salıncaklı ağaç, bank, kuyu
    const h = M.house();
    h.group.position.copy(HOUSE);
    h.group.rotation.y = 0.22;
    s.add(h.group);
    h.group.updateMatrixWorld(true);
    this.chimney = h.group.localToWorld(h.chimney.clone());
    const b = M.barn();
    b.position.copy(BARN);
    b.rotation.y = -0.3;
    s.add(b);
    const st = M.swingTree();
    st.group.position.copy(SWING_TREE);
    s.add(st.group);
    this.swing = { pivot: st.pivot, seat: st.seat };
    const bn = P.bench();
    bn.position.copy(BENCH);
    bn.rotation.y = BENCH_RY;
    s.add(bn);
    const wl = P.well();
    wl.position.copy(WELL);
    wl.rotation.y = 0.6;
    s.add(wl);
    // ev önü çiçek tarhları, odun yığını, el arabası, saman, kuş evi
    for (const [x, z, w, d, ry, seed] of [[-7.8, -7.5, 1.7, 0.7, 0.22, 21], [-3.4, -7.0, 1.7, 0.7, 0.22, 22], [0, -5.05, 3.4, 0.6, 0, 23], [-8.6, 4.9, 1.4, 0.7, BENCH_RY, 24]] as [number, number, number, number, number, number][]) {
      const fb = P.flowerBed(w, d, seed);
      fb.position.set(x, 0, z);
      fb.rotation.y = ry;
      s.add(fb);
    }
    const wp = P.woodpile();
    wp.position.set(-8.8, 0, -9.4);
    wp.rotation.y = Math.PI / 2 + 0.2;
    s.add(wp);
    const wb = P.wheelbarrow();
    wb.position.set(3.4, 0, -7.6);
    wb.rotation.y = 0.7;
    s.add(wb);
    for (const [x, z, y, ry] of [[8.9, -8.2, 0, 0.3], [9.4, -7.3, 0, -0.2], [9.1, -7.75, 0.5, 0.1]] as [number, number, number, number][]) {
      const hb = P.hayBale();
      hb.position.set(x, y, z);
      hb.rotation.y = ry;
      s.add(hb);
    }
    const bh = P.birdhouse();
    bh.position.set(-10.2, 0, 1.6);
    bh.rotation.y = 1.2;
    s.add(bh);
    // taş yollar: ev kapısından salıncağa, ahırdan kedi köşesine, gölete
    s.add(M.stonePath([[-5.2, -7.6], [-5.55, -6.85], [-5.95, -6.1], [-6.35, -5.35], [-6.75, -4.6], [-7.05, -3.85], [-7.25, -3.1], [-7.25, -2.35]]));
    s.add(M.stonePath([[5.55, -8.35], [5.85, -7.6], [6.25, -6.85], [6.7, -6.15], [7.15, -5.45], [7.5, -4.75], [7.65, -4.05]]));
    s.add(M.stonePath([[6.4, 1.1], [6.25, 1.85], [6.15, 2.6]]));
    // ağıl: solda ve önde alçak çit (sağı çalı, arkası saman)
    {
      const f1 = M.fence(AGIL.z1 - AGIL.z0);
      f1.position.set(AGIL.x0, 0, (AGIL.z0 + AGIL.z1) / 2);
      f1.rotation.y = Math.PI / 2;
      const f2 = M.fence(AGIL.x1 - AGIL.x0);
      f2.position.set((AGIL.x0 + AGIL.x1) / 2, 0, AGIL.z1);
      s.add(f1, f2);
    }
    for (const [x, z] of [[6.3, -3.7], [6.3, 3.0], [-6.6, -2.7]] as [number, number][]) {
      const l = P.lanternPost(1.3);
      l.position.set(x, 0, z);
      s.add(l);
    }

    // Gölet: dalgacıklar ve ördekler
    const pd = P.bigPond(POND_R);
    pd.group.position.copy(POND);
    pd.water.userData.tap = { type: 'pond' };
    s.add(pd.group);
    this.tapRp = P.ripple();
    this.tapRp.visible = false;
    sc0.add(this.tapRp);
    for (let i = 0; i < 3; i++) {
      const rp = P.ripple();
      rp.userData.phase = i / 3;
      rp.userData.at = new THREE.Vector2();
      this.ripples.push(rp);
      sc0.add(rp);
    }
    for (let i = 0; i < 3; i++) {
      const dk = M.duck();
      dk.scale.setScalar(i === 2 ? 0.55 : i ? 0.8 : 1);
      this.ducks.push(freeze(dk) as THREE.Group);
      sc0.add(dk);
    }

    // Duman, bulutlar, kelebekler, kuşlar
    for (let i = 0; i < 6; i++) {
      const m = M.mesh(M.ico(0.22, 1), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, transparent: true, opacity: 0.7, roughness: 1, flatShading: true }), { shadow: false });
      m.userData.phase = i / 6;
      this.smoke.push(m);
      sc0.add(m);
    }
    for (let i = 0; i < 6; i++) {
      const c = M.cloud();
      c.position.set(-30 + i * 12, 13 + (i % 3) * 2.5, -30 - (i % 2) * 8);
      c.scale.setScalar(1.8 + (i % 3) * 0.5);
      this.clouds.push(freeze(c) as THREE.Group);
      sc0.add(c);
    }
    [0xffb74d, 0x81d4fa, 0xf48fb1, 0xfff176].forEach((c) => {
      const bf = M.butterfly(c);
      this.flies.push(bf);
      sc0.add(bf.group);
    });
    for (const c of [0x42a5f5, 0xef5350, 0xffb300]) {
      const bd = P.bird(c);
      this.birds.push(freeze(bd) as THREE.Group);
      sc0.add(bd);
    }

    // Kedi köşesi: platform, kulübe, minder; kedi ve hediyeler bu grubun içinde
    this.corner.position.copy(CATC);
    this.corner.rotation.y = CAT_RY;
    const cc = M.catCorner();
    this.cushion = cc.cushion;
    freeze(cc.group);
    cc.group.traverse((o) => (o.userData.tap = { type: 'cat' }));
    this.corner.add(cc.group);
    this.cat = M.kitten();
    this.cat.group.position.set(0, DECK_Y + 0.04, 0);
    this.cat.group.traverse((o) => (o.userData.tap = { type: 'cat' }));
    this.corner.add(this.cat.group);
    sc0.add(this.corner);

    // Çocukların etrafından dolaşacağı engeller
    this.obstacles = [
      { c: POND.clone(), r: POND_R * 1.35 },
      { c: CATC.clone(), r: 2.35 },
      { c: SWING_TREE.clone(), r: 0.65 },
      { c: BENCH.clone(), r: 1.0 },
      { c: WELL.clone(), r: 0.9 },
      { c: V((AGIL.x0 + AGIL.x1) / 2, 0, (AGIL.z0 + AGIL.z1) / 2), r: 1.75 },
    ];

    // Çocuklar
    const elif = new Kid('Elif', { girl: true, shirt: 0xff8fab, pants: 0xffffff, hair: 0x4a2c1a, accent: 0xffd54f });
    const yusuf = new Kid('Yusuf', { girl: false, shirt: 0x4fc3f7, pants: 0x3949ab, hair: 0x2b1a10, accent: 0xff7043 });
    elif.group.position.set(-6.2, 0, 1.4);
    yusuf.group.position.set(3.4, 0, 1.8);
    for (const k of [elif, yusuf]) {
      k.drip = (p) => this.addDrop(p);
      k.onSula = () => void efekt('su');
      sc0.add(k.group);
    }
    this.kids = [elif, yusuf];

    // Oyun alanının yerleri: yer seçerken parlar (dokunma kutusu görünmez ama dokunulur)
    const pedGeo = new THREE.PlaneGeometry(2.3, 2.3);
    pedGeo.rotateX(-Math.PI / 2);
    const kutu = new THREE.BoxGeometry(2.6, 0.04, 2.6);
    const halka = new THREE.TorusGeometry(0.42, 0.05, 6, 24);
    const halkaMat = M.mat(0xffd54f, { emissive: 0xffc107, ei: 0.8 });
    for (let i = 0; i < 12; i++) {
      const p = pedPos(i);
      const hedef = new THREE.Mesh(kutu, this.pedMat);
      hedef.position.copy(p).setY(0.02);
      hedef.visible = false;
      hedef.userData.tap = { type: 'ped', slot: i };
      const isik = new THREE.Mesh(pedGeo, this.pedMat);
      isik.position.copy(p).setY(0.05);
      isik.visible = false;
      isik.userData.tap = { type: 'ped', slot: i };
      const hk = M.mesh(halka, halkaMat, { x: p.x, y: 0.9, z: p.z, rx: Math.PI / 2, shadow: false });
      hk.visible = false;
      hk.userData.tap = { type: 'ped', slot: i };
      sc0.add(hedef, isik, hk);
      this.pedler.push({ isik, halka: hk });
    }
    sc0.add(this.field);
    sc0.add(this.duaYolu.group);
    sc0.add(s);
    freeze(s, new Set([st.pivot]));
    freeze(st.pivot, new Set([st.seat]));
  }

  // ---------------- Tarla ----------------
  private plotPos(slot: number) {
    const c = slot % this.cols;
    const r = Math.floor(slot / this.cols);
    return new THREE.Vector3((c - (this.cols - 1) / 2) * PITCH, 0, Z0 + r * PITCH);
  }
  private get rows() {
    return Math.ceil(Math.max(this.slots, 9) / this.cols);
  }
  private get fieldEndZ() {
    return Z0 + (this.rows - 1) * PITCH + PLOT / 2;
  }
  private get fieldHalfW() {
    return (this.cols * PITCH) / 2 + 0.25;
  }
  private inField(x: number, z: number, m = 0) {
    return Math.abs(x) < this.fieldHalfW + m && z > Z0 - PLOT / 2 - 0.35 - m && z < this.fieldEndZ + 0.45 + m;
  }

  /** Tarla büyüyünce altında kalan çimenleri gizle. */
  private placeGrass() {
    const d = new THREE.Object3D();
    for (const g of this.grass) {
      g.pts.forEach((p, i) => {
        const hide = this.inField(p.x, p.z, 0.35);
        d.position.set(p.x, p.y, p.z);
        d.rotation.set(0, p.ry, 0);
        d.scale.setScalar(hide ? 0.0001 : p.s);
        d.updateMatrix();
        g.mesh.setMatrixAt(i, d.matrix);
      });
      g.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Yürüyüş yolu (çocuğun bulunduğu yerden). */
  private route(k: Kid, to: THREE.Vector3): Task[] {
    const from = new THREE.Vector3();
    k.group.getWorldPosition(from).setY(0);
    return this.yol(from, to).map((p) => ({ t: 'walk' as const, to: p }));
  }

  /** from'dan to'ya yürüme noktaları (from hariç). Oyun alanına kapıdan girilir, içinde eşyaların arasındaki yollardan gidilir. */
  private yol(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
    // dua yolu: arka çitteki kemerden girilir, içinde yolun ortasından yürünür
    const da = duaYolunda(from.x, from.z);
    const db = duaYolunda(to.x, to.z);
    if (da && db) return this.duaIci(from, to);
    if (db) return [...this.yol(from, KAPI2_IC), KAPI2_DIS.clone(), ...this.duaIci(KAPI2_DIS, to)];
    if (da) return [...this.duaIci(from, KAPI2_DIS), KAPI2_IC.clone(), ...this.yol(KAPI2_IC, to)];
    const a = oyunAlaninda(from.x, from.z);
    const b = oyunAlaninda(to.x, to.z);
    if (a && b) return this.alanYolu(from, to);
    if (!a && !b) return this.bahceYolu(from, to);
    if (b) return [...this.bahceYolu(from, KAPI_IC), KAPI_DIS.clone(), ...this.alanYolu(KAPI_DIS, to)];
    return [...this.alanYolu(from, KAPI_DIS), KAPI_IC.clone(), ...this.bahceYolu(KAPI_IC, to)];
  }

  /** Dua yolunda: ağacın önündeki yerden sıranın arasından yolun ortasına çık, ortadan yürü, aynı yoldan hedefe gir. */
  private duaIci(from: THREE.Vector3, to: THREE.Vector3) {
    const cik = (p: THREE.Vector3) => (Math.abs(p.x - YOL_X) < 0.3 ? [] : [V(p.x, 0, p.z + 0.35), V(YOL_X, 0, p.z + 0.35)]);
    const pts = [...cik(from), ...cik(to).reverse(), to.clone().setY(0)];
    let son = from;
    return pts.filter((p) => {
      const ok = p.distanceTo(son) > 0.05;
      if (ok) son = p;
      return ok;
    });
  }

  /** Oyun alanında: en yakın ara yola çık, ara yollardan git, hedefe in (eşyaların içinden geçmez). */
  private alanYolu(from: THREE.Vector3, to: THREE.Vector3) {
    const yakin = (list: number[], v: number) => list.reduce((b, x) => (Math.abs(x - v) < Math.abs(b - v) ? x : b));
    const cik = (p: THREE.Vector3) => {
      const x = yakin(OA_AX, p.x);
      const z = yakin(OA_AZ, p.z);
      return Math.abs(p.x - x) < Math.abs(p.z - z) ? { p: V(x, 0, p.z), dik: true, v: x } : { p: V(p.x, 0, z), dik: false, v: z };
    };
    const A = cik(from);
    const B = cik(to);
    const pts = [A.p];
    if (A.dik && B.dik) {
      if (A.v !== B.v) {
        const z = yakin(OA_AZ, (from.z + to.z) / 2);
        pts.push(V(A.v, 0, z), V(B.v, 0, z));
      }
    } else if (!A.dik && !B.dik) {
      if (A.v !== B.v) {
        const x = yakin(OA_AX, (from.x + to.x) / 2);
        pts.push(V(x, 0, A.v), V(x, 0, B.v));
      }
    } else if (A.dik) pts.push(V(A.v, 0, B.v));
    else pts.push(V(B.v, 0, A.v));
    pts.push(B.p, to.clone().setY(0));
    let son = from;
    return pts.filter((p) => {
      const ok = p.distanceTo(son) > 0.05;
      if (ok) son = p;
      return ok;
    });
  }

  /** Bahçede: tarlanın içinden geçme, göletin/kedi köşesinin/ağacın etrafından dolaş. */
  private bahceYolu(from: THREE.Vector3, to: THREE.Vector3) {
    from = from.clone().setY(0);
    const w = this.fieldHalfW + 0.25;
    const z1 = Z0 - PLOT / 2 - 0.6;
    const z2 = this.fieldEndZ + 0.7;
    const inside = (x: number, z: number) => Math.abs(x) < w && z > z1 && z < z2;
    let cross = false;
    for (let i = 1; i < 24 && !cross; i++) {
      const f = i / 24;
      cross = inside(from.x + (to.x - from.x) * f, from.z + (to.z - from.z) * f);
    }
    const pts = [from];
    if (cross) {
      const sx = from.x < 0 ? -1 : 1;
      if (from.z < z2) pts.push(V(sx * (w + 0.35), 0, from.z));
      pts.push(V(sx * (w + 0.35), 0, z2 + 0.3));
    }
    pts.push(to.clone().setY(0));
    this.avoid(pts);
    return pts.slice(1);
  }

  /** Yol bir engelin (gölet, kedi köşesi…) içinden geçiyorsa yanından dolaşan ara noktalar ekle. */
  private avoid(pts: THREE.Vector3[]) {
    for (let iter = 0; iter < 10; iter++) {
      let added = false;
      for (let i = 0; i < pts.length - 1 && !added; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        for (const o of this.obstacles) {
          if (a.distanceTo(o.c) < o.r - 0.05 || b.distanceTo(o.c) < o.r - 0.05) continue; // başlangıç/hedef engelin yanında
          const ab = b.clone().sub(a);
          const len2 = ab.lengthSq();
          if (len2 < 1e-6) continue;
          const t = THREE.MathUtils.clamp(o.c.clone().sub(a).dot(ab) / len2, 0, 1);
          const p = a.clone().addScaledVector(ab, t);
          if (p.distanceTo(o.c) >= o.r) continue;
          let dir = p.clone().sub(o.c).setY(0);
          if (dir.lengthSq() < 1e-4) dir = V(-ab.z, 0, ab.x);
          dir.normalize();
          const q = o.c.clone().addScaledVector(dir, o.r + 0.3);
          if (this.inField(q.x, q.z, 0.3)) q.x = Math.sign(q.x || 1) * (this.fieldHalfW + 0.65);
          pts.splice(i + 1, 0, q);
          added = true;
          break;
        }
      }
      if (!added) break;
    }
  }

  private buildField() {
    for (const p of this.plants.values()) p.group.removeFromParent();
    disposeTree(this.field);
    this.field.clear();
    this.plots = [];
    const ring = new THREE.TorusGeometry(0.28, 0.035, 6, 24);
    for (let i = 0; i < this.slots; i++) {
      const p = M.plot(PLOT);
      const pos = this.plotPos(i);
      p.group.position.copy(pos);
      p.group.traverse((o) => (o.userData.tap = { type: 'plot', slot: i }));
      const marker = M.mesh(ring, M.mat(0xffd54f, { emissive: 0xffc107, ei: 0.8 }), { y: 0.55, rx: Math.PI / 2, shadow: false });
      marker.visible = false;
      marker.userData.keep = true;
      marker.userData.tap = { type: 'plot', slot: i };
      p.group.add(marker);
      this.field.add(p.group);
      this.plots.push({ group: p.group, soil: p.soil, pos, marker });
    }
    // Tarlanın çiti (önde giriş boşluğu)
    const w = this.fieldHalfW;
    const z1 = Z0 - PLOT / 2 - 0.35;
    const z2 = this.fieldEndZ + 0.45;
    const add = (len: number, x: number, z: number, ry: number) => {
      const f = M.fence(len);
      f.position.set(x, 0, z);
      f.rotation.y = ry;
      this.field.add(f);
    };
    add(w * 2, 0, z1, 0);
    add(z2 - z1, -w, (z1 + z2) / 2, Math.PI / 2);
    add(z2 - z1, w, (z1 + z2) / 2, Math.PI / 2);
    // önde, çocukların geçtiği yollar kadar açık bırak
    const gap = ((this.cols - 1) / 2) * PITCH - PITCH / 2 + 0.35;
    add(w - gap, -(w + gap) / 2, z2, 0);
    add(w - gap, (w + gap) / 2, z2, 0);
    freeze(this.field);
    for (const [slot, p] of this.plants) {
      p.group.position.copy(this.plotPos(slot)).setY(0.2);
      this.field.add(p.group);
    }
    this.placeGrass();
  }

  // ---------------- Durum eşitleme ----------------
  sync(v: GardenView) {
    const cols = v.slots <= 9 ? 3 : v.slots <= 16 ? 4 : v.slots <= 30 ? 5 : v.slots <= 48 ? 6 : 7;
    const relayout = cols !== this.cols || v.slots !== this.slots;
    this.cols = cols;
    this.slots = v.slots;
    if (relayout) this.buildField();
    if (v.sel && !this.sel && !this.first) this.focus('field');
    this.sel = v.sel;
    for (const pl of this.plots) pl.marker.visible = false;

    const born: number[] = [];
    for (const g of v.garden) {
      const have = this.plants.get(g.slot);
      if (have && have.kind === g.kind) continue;
      if (have) have.group.removeFromParent();
      const grp = new THREE.Group();
      grp.add(freeze(M.plantModel(g.kind)));
      grp.position.copy(this.plotPos(g.slot)).setY(0.2);
      grp.rotation.y = (g.slot * 1.7) % 1 - 0.5;
      grp.traverse((o) => (o.userData.tap = { type: 'plant', slot: g.slot }));
      this.field.add(grp);
      const p: PlantSlot = { group: grp, kind: g.kind, born: this.first ? -10 : this.time, wiggle: -10 };
      if (!this.first) {
        grp.scale.setScalar(0.001);
        born.push(g.slot);
      }
      this.plants.set(g.slot, p);
    }
    // Yeni oyuncaklar
    const newToys: string[] = [];
    for (const t of v.toys) {
      if (this.toys.has(t) || !TOY_SPOT[t]) continue;
      const m = this.addToy(t);
      if (!this.first) {
        newToys.push(t);
        m.scale.setScalar(0.001);
        m.userData.born = this.time;
      }
    }
    this.cushion.visible = !this.toys.has('🛏️');
    // Kedinin süsleri: çıkarılanlar kalkar, yeni takılanlar belirir
    for (const [id, m] of this.susler)
      if (!v.giyili.includes(id)) {
        m.removeFromParent();
        this.susler.delete(id);
      }
    let yeniSus = false;
    for (const id of v.giyili) {
      if (this.susler.has(id)) continue;
      const sm = susModel(id);
      if (!sm) continue;
      const parent = sm.yer === 'bas' || sm.yer === 'yuz' ? this.cat.head : sm.yer === 'boyun' ? this.cat.group : this.cat.body;
      sm.group.traverse((o) => (o.userData.tap = { type: 'cat' }));
      parent.add(sm.group);
      this.susler.set(id, sm.group);
      if (!this.first) {
        sm.group.userData.born = this.time;
        sm.group.scale.setScalar(0.001);
        yeniSus = true;
      }
    }
    // Yeni dostlar
    for (const id of v.dostlar) {
      if (this.dostlar.has(id)) continue;
      const d = this.dostEkle(id);
      if (!d || this.first) continue;
      d.born = this.time;
      d.group.scale.setScalar(0.001);
      this.dostSev(id, 0.3);
      setTimeout(() => this.sparkle(d.tepe(), '✨'), 300);
      for (const k of this.kids) k.react('cheer');
      this.ev.dost(id);
    }
    // Oyun alanı: yeni konan eşya belirir, taşınan yeni yerinde belirir, çevrilen döner
    this.yerSec = v.yerSec;
    let yeniOyun: Esya | null = null;
    for (const o of v.oyun) {
      if (o.yer < 0) continue;
      let e = this.oyunlar.get(o.id);
      if (!e) {
        e = esyaYap(o.id) ?? undefined;
        if (!e) continue;
        const es = e;
        es.ses = (ad) => this.oyunSesi(es, ad);
        this.scene.add(e.group);
        this.oyunlar.set(o.id, e);
      }
      const once = this.oyunDurum.get(o.id);
      const ry = e.bas + (o.yon * Math.PI) / 2;
      e.hedefRy = ry;
      if (!once || once.yer !== o.yer) {
        if (once) this.oyundanIn(e);
        e.group.position.copy(pedPos(o.yer));
        if (!once) e.group.rotation.y = ry;
        if (!this.first) {
          e.born = this.time;
          e.group.scale.setScalar(0.001);
          this.sparkle(e.group.position.clone().setY(1.4), '✨');
          if (!once) yeniOyun = e;
        }
      } else if (once.yon !== o.yon) this.oyundanIn(e);
      this.oyunDurum.set(o.id, { yer: o.yer, yon: o.yon });
    }
    if (yeniOyun) {
      const e = yeniOyun;
      this.esyayaBak(e);
      for (const k of this.kids) k.react('cheer');
      setTimeout(() => this.oyna(e.id, false), 1300);
    }
    // Çit süsleri: her biri kendi sırasındaki yerine
    const sayac = new Map<string, number>();
    let yeniCit: CitSus | null = null;
    for (const id of v.cit) {
      const n = sayac.get(id) ?? 0;
      sayac.set(id, n + 1);
      const ad = `${id}#${n}`;
      const yer = CIT_YER[id]?.[n];
      if (this.citler.has(ad) || !yer) continue;
      const c = new CitSus(id);
      c.group.position.set(yer[0], 0, yer[1]);
      c.group.rotation.y = yer[2];
      c.group.traverse((o) => (o.userData.tap = { type: 'cit', name: ad }));
      this.scene.add(c.group);
      this.citler.set(ad, c);
      if (!this.first) {
        c.born = this.time;
        c.group.scale.setScalar(0.001);
        this.sparkle(c.group.position.clone().setY(1.1), '✨');
        yeniCit = c;
      }
    }
    if (yeniCit) {
      const wide = this.camera.aspect < 0.9 ? 1 : 0.8;
      const p = yeniCit.group.position;
      this.bak(V(THREE.MathUtils.clamp(p.x, OA.x0 + 2, OA.x1 - 2), 0.6, THREE.MathUtils.clamp(p.z, OA.z0 + 2, OA.z1 - 1)), 0.25, 0.95, 10 * wide);
      for (const k of this.kids) k.react('cheer');
    }
    // Bahçe süsleri: her biri kendi sırasındaki yerine
    const sayac2 = new Map<string, number>();
    let yeniAvlu: AvluSus | null = null;
    for (const id of v.avlu ?? []) {
      const n = sayac2.get(id) ?? 0;
      sayac2.set(id, n + 1);
      const ad = `${id}#${n}`;
      const yer = AVLU_YER[id]?.[n];
      if (this.avlular.has(ad) || !yer) continue;
      const a = new AvluSus(id);
      a.group.position.set(yer[0], 0, yer[1]);
      a.group.rotation.y = yer[2];
      a.group.traverse((o) => (o.userData.tap = { type: 'avlu', name: ad }));
      this.scene.add(a.group);
      this.avlular.set(ad, a);
      const en = avluEngel(id, yer[0], yer[1]);
      if (en) this.obstacles.push(en);
      if (!this.first) {
        a.born = this.time;
        a.group.scale.setScalar(0.001);
        setTimeout(() => this.sparkle(a.tepe(), '✨'), 500);
        yeniAvlu = a;
      }
    }
    if (yeniAvlu) {
      const a = yeniAvlu;
      this.avluyaBak(a);
      for (const k of this.kids) k.react('cheer');
      if (a.id === 'piknik') setTimeout(() => this.piknigeOtur(), 1200);
      else if (a.id === 'cesme') setTimeout(() => this.cesmeyeGel(), 1200);
    }

    if (yeniSus) {
      this.focus('cat');
      this.catJump = this.time;
      const p = new THREE.Vector3();
      this.cat.group.getWorldPosition(p);
      this.sparkle(p.setY(p.y + 0.9), '✨');
      for (const k of this.kids) k.react('cheer');
    }

    // Dua yolu
    this.duaYolu.sync(v.dua ?? [], this.time, this.first);

    if (this.first) {
      // çocuklar tarlanın dışında başlasın
      this.kids[1].group.position.set(this.fieldHalfW + 0.9, 0, this.fieldEndZ + 1.3);
      this.focus('field', true);
    }
    for (const slot of born) {
      this.sparkle(this.plotPos(slot).setY(0.8), '✨');
      this.sendWaterer(slot);
    }
    if (newToys.length) {
      this.focus('cat');
      const p = new THREE.Vector3();
      this.toys.get(newToys[0])!.getWorldPosition(p);
      setTimeout(() => this.heart(p.setY(1.1), '💕'), 900);
      for (const k of this.kids) k.react('cheer');
      this.catJump = this.time;
      this.catGo(newToys[0], 1.2);
    }
    this.first = false;
  }

  private addToy(t: string) {
    const m = M.toyModel(t);
    const inner = m.userData.inner as THREE.Group;
    const wings = (m.userData.wings as THREE.Group[] | undefined) ?? [];
    freeze(m, new Set([inner]));
    freeze(inner, new Set(wings));
    wings.forEach((w) => freeze(w));
    const [x, z, ry] = TOY_SPOT[t];
    m.position.set(x, ON_DECK.has(t) ? DECK_Y : 0, z);
    m.rotation.y = ry;
    m.traverse((o) => (o.userData.tap = { type: 'cat' }));
    this.corner.add(m);
    this.toys.set(t, m);
    return m;
  }

  private sendWaterer(slot: number) {
    const k = this.kids[this.nextWaterer];
    this.nextWaterer = 1 - this.nextWaterer;
    const pos = this.plotPos(slot);
    const col = slot % this.cols;
    const side = col === this.cols - 1 ? -1 : 1;
    const ax = pos.x + (side * PITCH) / 2;
    const frontZ = this.fieldEndZ + 0.9;
    k.plan(
      [
        ...this.route(k, new THREE.Vector3(ax, 0, frontZ)),
        { t: 'walk', to: new THREE.Vector3(ax, 0, pos.z) },
        { t: 'water', at: pos, dur: 2.6 },
        { t: 'cheer', dur: 1.3 },
        { t: 'walk', to: new THREE.Vector3(ax, 0, frontZ) },
      ],
      true
    );
    this.ev.watered(k.name);
    const other = this.kids.find((x) => x !== k)!;
    other.react('cheer');
  }

  /** İkram: kap kedinin önüne konur, kedi gelip yer (Garden satın alınca çağırır). */
  ikram(id: string) {
    this.ikramKap?.group.removeFromParent();
    const k = ikramModel(id);
    k.group.position.copy(IKRAM_AT);
    k.group.scale.setScalar(0.001);
    k.group.traverse((o) => (o.userData.tap = { type: 'cat' }));
    this.corner.add(k.group);
    this.ikramKap = { ...k, t0: this.time, bitti: -1 };
    this.focus('cat');
    const cm = this.catMode;
    cm.goal = { ...this.catHome(), look: IKRAM_AT.clone(), act: 'eat', dur: 6 };
    cm.goal.pos.z = 0.06;
    cm.mode = 'go';
    cm.from.copy(this.cat.group.position).setY(this.catY);
    cm.t0 = this.time + 0.6;
    for (const kd of this.kids) kd.react('cheer');
  }

  private dostEkle(id: string) {
    let d: Dost;
    if (id === 'kuzu') d = new Kuzu(AGIL_ICI);
    else if (id === 'civciv') d = new Tavuk(AGIL_ICI);
    else if (id === 'tavsan') d = new Tavsan(AGIL_ICI, KULUBE);
    else if (id === 'keci') d = new Keci(AGIL_ICI);
    else if (id === 'kaplumbaga') d = new Kaplumbaga(POND, POND_R * 1.3 + 0.12, 1.1);
    else if (id === 'japon') d = new JaponBaligi(POND, POND_R);
    else if (id === 'kirpi') d = new Kirpi(KIRPI_ALAN);
    else if (id === 'sincap') d = new Sincap(SWING_TREE);
    else return null;
    if (AGIL_DOST.has(id)) {
      const i = ['kuzu', 'civciv', 'tavsan', 'keci'].indexOf(id);
      d.group.position.set(AGIL_ICI.x0 + 0.3 + (i % 3) * 0.6, 0, AGIL_ICI.z0 + 0.8 + (i % 2) * 1.1);
      d.group.rotation.y = -0.6;
    } else if (id === 'kirpi') d.group.position.set((KIRPI_ALAN.x0 + KIRPI_ALAN.x1) / 2, 0, (KIRPI_ALAN.z0 + KIRPI_ALAN.z1) / 2);
    this.scene.add(d.group);
    if (d instanceof Tavuk)
      d.civcivler.forEach((c, i) => {
        c.position.copy(d.group.position).add(V(-0.3 + i * 0.2, 0, -0.4));
        this.scene.add(c);
      });
    if (d instanceof Tavsan) {
      d.kulube.rotation.y = -0.45;
      this.scene.add(d.kulube);
    }
    this.dostlar.set(id, d);
    return d;
  }

  /** Bir dosta dokununca ya da Dostlar sekmesinde seçilince: kamera ona gider, dost sevinir. */
  dostSev(id: string, gecikme = 0) {
    const d = this.dostlar.get(id);
    if (!d) return this.focus('dost');
    const wide = this.camera.aspect < 0.9 ? 1 : 0.8;
    const yer = id === 'sincap' ? (d as Sincap).bakis() : d.group.position.clone().setY(0.3);
    const az = id === 'kaplumbaga' || id === 'japon' ? -0.3 : id === 'kirpi' || id === 'sincap' ? 0.45 : -0.45;
    this.bak(yer, az, id === 'japon' ? 0.85 : 0.95, (id === 'japon' ? 6 : id === 'sincap' ? 7 : 6.5) * wide);
    setTimeout(() => {
      d.sev(this.time);
      this.heart(d.tepe(), '💕');
    }, gecikme * 1000 + 600);
  }

  /** Alınmış bir oyuncağa dokununca kedi gidip onunla oynasın. */
  kediOyna(t: string) {
    if (!this.toys.has(t)) return;
    this.focus('cat');
    this.catGo(t, 0.3);
  }

  // ---------------- Oyun alanı ----------------
  /** Bir eşyaya dokununca (ya da dükkânda alınmış eşyaya basınca): çocuk(lar) gidip oynar. */
  oyna(id: string, bak = true) {
    const e = this.oyunlar.get(id);
    if (!e) return;
    if (bak) this.esyayaBak(e);
    const bos = e.kim.map((k, i) => (k ? -1 : i)).filter((i) => i >= 0);
    if (e.ikili) {
      // tahterevalli: iki çocuk birden (biri zaten bindiyse öbürü gelir)
      if (!bos.length) return this.oyundakiler(e).forEach((k) => k.react('cheer'));
      for (const i of bos) {
        const k = this.kids.find((x) => !e.kim.includes(x));
        if (k) k.plan(this.binIsleri(k, e, i), true);
      }
      return;
    }
    if (!bos.length) return this.oyundakiler(e).forEach((k) => k.react('cheer'));
    const sec = this.kids.filter((k) => !e.kim.includes(k));
    const k = sec.find((x) => !x.binik) ?? sec[0];
    if (k) k.plan(this.binIsleri(k, e, bos[0]), true);
  }

  private oyundakiler(e: Esya) {
    return e.kim.filter((k): k is Kid => !!k);
  }

  /** Çocuğun bir eşyaya gidip binme işleri (yerini ayırır). */
  private binIsleri(k: Kid, e: Esya, i: number): Task[] {
    this.birak(k);
    k.in(); // bir şeye binmişse önce insin (yol yerden hesaplansın)
    e.group.updateMatrixWorld(true);
    const b = e.binisler[i];
    const w = (v: THREE.Vector3) => e.group.localToWorld(v.clone()).setY(0);
    const isler: Task[] = [];
    const binler: BinGorev[] = [];
    for (let r = 0; r < (b.tur ?? 1); r++) {
      if (r === 0) isler.push(...this.route(k, w(b.giris)));
      else isler.push(...(b.donus ?? []).map((p) => ({ t: 'walk' as const, to: w(p) })), { t: 'walk', to: w(b.giris) });
      const bin: BinGorev = { t: 'bin', anchor: b.anchor, at: b.at, ry: b.ry, poz: b.poz, dur: b.dur, inis: w(b.inis), inisRy: e.group.rotation.y + b.inisRy };
      binler.push(bin);
      isler.push({ t: 'face', at: e.group.localToWorld(b.bak.clone()) }, bin, { t: 'cheer', dur: 1.1 });
    }
    e.kim[i] = k;
    e.isler[i] = binler;
    return isler;
  }

  /** Çocuğun ayırdığı bütün yerleri bırak. */
  private birak(k: Kid) {
    for (const e of this.oyunlar.values())
      e.kim.forEach((x, i) => {
        if (x === k) {
          e.kim[i] = null;
          e.isler[i] = [];
        }
      });
  }

  /** Eşya taşınınca ya da çevrilince üstündekiler iner, sevinir. */
  private oyundanIn(e: Esya) {
    for (const k of this.oyundakiler(e)) {
      this.birak(k);
      k.plan([{ t: 'cheer', dur: 1.2 }], true);
    }
  }

  /** Eşyanın bir ses anı: eşya ekranda görünüyorsa çalar (ekran dışındaki oyun sessizdir). */
  private oyunSesi(e: Esya, ad: OyunSesi) {
    const p = e.group.position.clone().setY(0.6).project(this.camera);
    if (Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 && p.z < 1) void efekt(ad);
  }

  private esyayaBak(e: Esya) {
    const wide = this.camera.aspect < 0.9 ? 1 : 0.8;
    this.bak(e.group.position.clone().setY(0.6), 0.3, 0.95, 8 * wide);
  }

  // ---------------- Bahçe süsleri ----------------
  /** Bu süsten alınmış ilk tane (yoksa undefined). */
  private avlu(id: string) {
    return this.avlular.get(`${id}#0`);
  }

  private avluyaBak(a: AvluSus) {
    const wide = this.camera.aspect < 0.9 ? 1 : 0.8;
    const b = a.bakis();
    this.bak(b.at, b.az, b.pol, b.dist * wide);
  }

  /** Dükkânda alınmış bir bahçe süsüne basınca: kamera ona gider, süs kıpırdar. */
  avluBak(id: string) {
    const a = this.avlu(id);
    if (!a) return;
    this.avluyaBak(a);
    setTimeout(() => this.avluTik(a), 700);
  }

  private avluTik(a: AvluSus) {
    a.sev(this.time);
    this.sparkle(a.tepe(), a.id === 'lavanta' ? '🦋' : '✨');
    if (a.id === 'cesme') {
      const p = a.group.position.clone().setY(0.8).project(this.camera);
      if (Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 && p.z < 1) void efekt('sicrama');
    } else if (a.id === 'piknik') this.piknigeOtur();
    else if (a.id === 'ucanbalon')
      for (const k of this.kids) if (!k.binik) k.plan([{ t: 'face', at: a.tepe() }, { t: 'wave', dur: 1.8 }, { t: 'idle', dur: 1 }], true);
  }

  /** Piknik örtüsünde oturma işleri (i: 0 Elif solda, 1 Yusuf sağda). */
  private piknikIsleri(k: Kid, sure = 7 + Math.random() * 5): Task[] {
    this.birak(k);
    k.in();
    const i = this.kids.indexOf(k);
    const w = (x: number, z: number) => V(x, 0, z).applyAxisAngle(V(0, 1, 0), PIKNIK_RY).add(PIKNIK);
    const otur = w(i ? 0.42 : -0.5, i ? 0.1 : 0.22);
    const dur = w(i ? 0.6 : -0.7, 1.05);
    const bak = w(i ? -0.2 : 0.25, 1.8);
    return [...this.route(k, dur), { t: 'sit', at: otur, look: bak, dur: sure, yer: true }, { t: 'walk', to: dur }];
  }

  /** İki çocuk da piknik örtüsüne gelip oturur. */
  private piknigeOtur() {
    if (!this.avlu('piknik')) return;
    const sure = 9 + Math.random() * 3;
    for (const k of this.kids) k.plan(this.piknikIsleri(k, sure), true);
  }

  /** Çeşmenin önüne gidip seyretme (yan: 0 sol, 1 sağ). */
  private cesmeIsleri(k: Kid, yan: number): Task[] {
    this.birak(k);
    k.in();
    const yer = CESME.clone().add(V(yan ? 0.75 : -0.55, 0, 1.75));
    return [...this.route(k, yer), { t: 'face', at: CESME }, { t: 'wave', dur: 1.2 }, { t: 'idle', dur: 3 + Math.random() * 2 }];
  }

  private cesmeyeGel() {
    this.kids.forEach((k, i) => k.plan([...this.cesmeIsleri(k, i), { t: 'cheer', dur: 1.2 }], true));
  }

  // ---------------- Çocukların boş zaman davranışı ----------------
  private idleFor(k: Kid): Task[] {
    const rnd = Math.random;
    const front = this.fieldEndZ + 1.2;
    // oyun alanında eşya varsa sık sık oraya gidip oynar
    if (this.oyunlar.size && rnd() < 0.32) {
      const diger = this.kids.find((x) => x !== k)!;
      const tt = this.oyunlar.get('tahterevalli');
      // tahterevalli: öbürü de boştaysa birlikte
      if (tt && rnd() < 0.3 && diger.bos && !diger.binik && tt.kim.every((x) => !x)) {
        diger.plan(this.binIsleri(diger, tt, 1), true);
        diger.bos = true;
        return this.binIsleri(k, tt, 0);
      }
      const list = [...this.oyunlar.values()].filter((e) => !e.ikili && e.kim.some((x) => !x));
      if (list.length) {
        const e = list[Math.floor(rnd() * list.length)];
        return this.binIsleri(k, e, e.kim.findIndex((x) => !x));
      }
    }
    // dua yolunda ağaç varsa ara sıra yolda yürüyüp bir ağacın önünde durur, el sallar
    if (this.duaYolu.sayi && rnd() < 0.14) {
      const ids = this.duaYolu.ids();
      const y = this.duaYolu.yer(ids[Math.floor(rnd() * ids.length)])!;
      const spot = agacOnu(y.yer);
      return [...this.route(k, spot), { t: 'face' as const, at: y.pos }, { t: 'wave' as const, dur: 1.4 }, { t: 'idle' as const, dur: 3 + rnd() * 3 }];
    }
    // piknik örtüsü varsa ara sıra oturup dinlenir; çeşme varsa yanına gidip seyreder
    if (this.avlu('piknik') && rnd() < 0.1) return this.piknikIsleri(k);
    if (this.avlu('cesme') && rnd() < 0.1) return this.cesmeIsleri(k, rnd() < 0.5 ? 0 : 1);
    // ağılda dost varsa ara sıra çitin yanına gidip onları seyreder
    if ([...this.dostlar.keys()].some((d) => AGIL_DOST.has(d)) && rnd() < 0.18) {
      const spot = V(AGIL.x0 - 0.5, 0, -5.6 + rnd() * 1.1);
      const ic = V((AGIL_ICI.x0 + AGIL_ICI.x1) / 2, 0, (AGIL_ICI.z0 + AGIL_ICI.z1) / 2);
      return [...this.route(k, spot), { t: 'face' as const, at: ic }, { t: 'wave' as const, dur: 1.2 }, { t: 'idle' as const, dur: 3 + rnd() * 3 }];
    }
    if (k.name === 'Elif') {
      const r = rnd();
      if (r < 0.55) {
        const spot = V(SWING_TREE.x + 1.15, 0, SWING_TREE.z + 0.25);
        const sal: BinGorev = { t: 'bin', anchor: this.swing.seat, at: V(0, -0.3, -0.06), ry: 0, poz: 'tutun', dur: 14, inis: V(SWING_TREE.x + 1.15, 0, SWING_TREE.z + 0.75), inisRy: 0 };
        return [...this.route(k, spot), { t: 'face' as const, at: spot.clone().setZ(spot.z + 5) }, sal];
      }
      if (r < 0.75) {
        // bankta otur
        const fwd = V(Math.sin(BENCH_RY), 0, Math.cos(BENCH_RY));
        const seat = BENCH.clone().addScaledVector(fwd, 0.05);
        const stand = BENCH.clone().addScaledVector(fwd, 0.75);
        return [...this.route(k, stand), { t: 'sit' as const, at: seat, look: BENCH.clone().addScaledVector(fwd, 5), dur: 5 + rnd() * 3 }, { t: 'walk' as const, to: stand }];
      }
      const p = V(-1.5 + rnd() * 2, 0, front + rnd() * 1.4);
      return [...this.route(k, p), { t: 'face' as const, at: this.camera.position }, { t: 'wave' as const, dur: 1.6 }, { t: 'idle' as const, dur: 2 }];
    }
    const r = rnd();
    if (r < 0.38) {
      const spot = this.corner.localToWorld(V(-1.35, 0, 2.25)).setY(0);
      const cat = new THREE.Vector3();
      this.cat.group.getWorldPosition(cat);
      return [...this.route(k, spot), { t: 'face' as const, at: cat }, { t: 'wave' as const, dur: 1.2 }, { t: 'idle' as const, dur: 3 + rnd() * 2 }];
    }
    if (r < 0.62) {
      const p = POND.clone().add(V(-1.3, 0, 2.45));
      return [...this.route(k, p), { t: 'face' as const, at: POND }, { t: 'idle' as const, dur: 3.5 }];
    }
    const p = V(-1.8 + rnd() * 3.6, 0, front + rnd() * 1.5);
    return [...this.route(k, p), { t: 'face' as const, at: this.camera.position }, { t: 'idle' as const, dur: 2 + rnd() * 2 }];
  }

  // ---------------- Kedi ----------------
  private catHome(): CatGoal {
    return { pos: V(0, DECK_Y + (this.toys.has('🛏️') ? 0.1 : 0.04), 0), look: V(0, 0, 3), act: 'home' };
  }

  /** Kedi bir hediyenin yanına gidip onunla oynasın (köşeye göre yerel konumlar). */
  private catGoal(t: string): CatGoal | null {
    const toy = this.toys.get(t);
    if (!toy) return null;
    const at = toy.position.clone();
    const toCenter = V(-at.x, 0, -at.z);
    const d = toCenter.length();
    if (d > 1e-3) toCenter.divideScalar(d);
    const local = (x: number, y: number, z: number) => this.corner.worldToLocal(toy.localToWorld(V(x, y, z)));
    switch (t) {
      case '🛏️':
        return this.catHome();
      case '🦋':
        return { pos: V(0.35, DECK_Y, 0.35), look: V(0, 1.2, 0), act: 'look' };
      case '🏰':
        return { pos: local(0.3, 1.29, 0.15), look: V(0, 0, 3), act: 'sit' };
      case '🧺':
        return { pos: local(0, 0.1, 0), look: V(0, 0, 3), act: 'sit' };
      case '🌈':
        return { pos: local(0, 0, 0.78), look: local(0, 0.1, 0), act: 'crouch' };
      case '🥣':
        return { pos: local(-0.22, 0, 0.36), look: local(-0.22, 0, 0), act: 'eat' };
      case '🎈':
        return { pos: at.clone().addScaledVector(toCenter, 0.5).setY(0), look: at.clone().setY(1.3), act: 'look' };
      case '🪶':
        return { pos: local(0.3, 0, -0.75).setY(0), look: local(0.3, 0.45, 0), act: 'bat' };
      default: {
        const pos = at.clone().addScaledVector(toCenter, ON_DECK.has(t) ? 0.4 : 0.6);
        pos.y = ON_DECK.has(t) || Math.hypot(pos.x, pos.z) < 1.25 ? DECK_Y : 0;
        return { pos, look: at.clone(), act: 'bat' };
      }
    }
  }

  private catGo(t: string, delay = 0) {
    const goal = this.catGoal(t);
    if (!goal) return;
    const cm = this.catMode;
    cm.goal = goal;
    cm.mode = 'go';
    cm.from.copy(this.cat.group.position).setY(this.catY);
    cm.t0 = this.time + delay;
  }

  private tickCat(t: number, dt: number) {
    const c = this.cat;
    const cm = this.catMode;
    c.tail.rotation.y = Math.sin(t * (cm.mode === 'play' ? 7 : 3)) * 0.4;
    let headZ = Math.sin(t * 0.9) * 0.12;
    let headX = 0;
    let bodySy = 1 + Math.sin(t * 2.5) * 0.02;
    let hop = 0;
    const pos = c.group.position;
    pos.y = this.catY;
    const face = (look: THREE.Vector3, k = 6) => {
      const want = Math.atan2(look.x - pos.x, look.z - pos.z);
      let d = want - c.group.rotation.y;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      c.group.rotation.y += d * Math.min(1, dt * k);
    };
    if (cm.mode === 'home' && t > cm.next && this.toys.size) {
      const list = [...this.toys.keys()].filter((k) => k !== '🛏️');
      if (list.length) this.catGo(list[Math.floor(Math.random() * list.length)]);
      else cm.next = t + 10;
    }
    if ((cm.mode === 'go' || cm.mode === 'back') && cm.goal && t >= cm.t0) {
      const g = cm.goal;
      const total = Math.max(0.01, Math.hypot(g.pos.x - cm.from.x, g.pos.z - cm.from.z));
      const left = Math.hypot(g.pos.x - pos.x, g.pos.z - pos.z);
      if (left > 0.03) {
        const step = Math.min(left, dt * 0.95);
        pos.x += ((g.pos.x - pos.x) / left) * step;
        pos.z += ((g.pos.z - pos.z) / left) * step;
        face(g.pos, 8);
        const prog = 1 - Math.min(1, (left - step) / total);
        const dy = g.pos.y - cm.from.y;
        pos.y = cm.from.y + dy * prog + (Math.abs(dy) > 0.25 ? Math.sin(prog * Math.PI) * 0.35 : 0);
        hop = Math.abs(Math.sin(t * 14)) * 0.025;
        headZ = 0;
      } else {
        pos.set(g.pos.x, g.pos.y, g.pos.z);
        if (cm.mode === 'go' && g.act !== 'home') {
          cm.mode = 'play';
          cm.t0 = t;
          this.kickNear(g);
        } else {
          cm.mode = 'home';
          cm.goal = null;
          cm.next = t + 9 + Math.random() * 9;
        }
      }
    } else if (cm.mode === 'play' && cm.goal) {
      const g = cm.goal;
      const a = t - cm.t0;
      face(g.look, 5);
      if (g.act === 'bat') {
        headX = 0.25 + Math.sin(a * 9) * 0.15;
        hop = Math.max(0, Math.sin(a * 4.5)) * 0.06;
        if (Math.floor(a * 1.2) !== Math.floor((a - dt) * 1.2)) this.kickNear(g);
      } else if (g.act === 'eat') {
        headX = (g.dur ? 0.7 : 0.45) + Math.sin(a * 8) * 0.1;
        if (this.ikramKap && Math.floor(a / 1.5) !== Math.floor((a - dt) / 1.5)) {
          const p = new THREE.Vector3();
          c.group.getWorldPosition(p);
          this.heart(p.setY(p.y + 0.8), '💕');
        }
      } else if (g.act === 'look') {
        headX = -0.45 + Math.sin(a * 2) * 0.1;
        hop = a % 2.4 < 0.5 ? Math.sin(((a % 2.4) / 0.5) * Math.PI) * 0.3 : 0;
      } else if (g.act === 'crouch') {
        bodySy = 0.8;
      } else if (g.act === 'sit') {
        headZ = Math.sin(t * 0.7) * 0.2;
      }
      if (a > (g.dur ?? (g.act === 'sit' ? 6 : 4))) {
        if (g.dur && this.ikramKap) this.ikramKap.bitti = t;
        cm.mode = 'back';
        cm.from.copy(pos);
        cm.goal = this.catHome();
        cm.t0 = t;
      }
    } else if (cm.mode === 'home') {
      const home = this.catHome();
      pos.y += (home.pos.y - pos.y) * Math.min(1, dt * 4);
      face(home.look, 1.5);
    }
    c.head.rotation.z = headZ;
    c.head.rotation.x += (headX - c.head.rotation.x) * Math.min(1, dt * 8);
    c.body.scale.y = bodySy;
    this.catY = pos.y;
    // dokununca zıpla ve dön
    const cj = t - this.catJump;
    if (cj < 0.9) {
      pos.y += Math.sin((cj / 0.9) * Math.PI) * 0.45;
      c.group.rotation.y += dt * ((Math.PI * 2) / 0.9);
    } else pos.y += hop;
  }

  /** Kedinin yanındaki oyuncak tepki versin (yuvarlanır, kaçar, sallanır). */
  private kickNear(g: CatGoal) {
    let best: THREE.Group | null = null;
    let bd = 1.1;
    for (const m of this.toys.values()) {
      const d = Math.hypot(m.position.x - g.pos.x, m.position.z - g.pos.z);
      if (d < bd) {
        bd = d;
        best = m;
      }
    }
    if (best) best.userData.kick = this.time;
  }

  private tickToys(t: number) {
    for (const [k, m] of this.toys) {
      const born = m.userData.born as number | undefined;
      let sc = 1;
      if (born !== undefined) {
        const a = t - born;
        sc = a < 1 ? elastic(Math.max(0.001, a)) : 1;
      }
      m.scale.setScalar(sc);
      const inner = m.userData.inner as THREE.Group;
      const kick = t - ((m.userData.kick as number | undefined) ?? -99);
      switch (m.userData.anim as M.ToyAnim) {
        case 'roll': {
          const r = k === '🧶' ? 0.17 : 0.12;
          const d = kick < 1.8 ? Math.sin((kick / 1.8) * Math.PI) * 0.32 : 0;
          inner.position.x = d;
          inner.rotation.z = -d / r;
          inner.rotation.x = kick < 1.8 ? 0 : Math.sin(t * 0.8) * 0.12;
          break;
        }
        case 'fly': {
          const a = t * 0.9;
          inner.position.set(Math.sin(a) * 0.75, 0.8 + Math.sin(t * 2.3) * 0.14, Math.cos(a) * 0.75);
          inner.rotation.y = a + Math.PI / 2;
          const [L, R] = m.userData.wings as THREE.Group[];
          L.rotation.z = Math.sin(t * 18) * 0.7;
          R.rotation.z = -Math.sin(t * 18) * 0.7;
          break;
        }
        case 'bob':
          inner.position.y = Math.sin(t * 1.3) * 0.06 + (kick < 1 ? Math.sin(kick * Math.PI) * 0.18 : 0);
          inner.rotation.z = Math.sin(t * 0.7) * 0.06;
          break;
        case 'scurry':
          if (kick < 2.2) {
            const a = (kick / 2.2) * Math.PI * 2;
            inner.position.set(Math.sin(a) * 0.28, 0, (1 - Math.cos(a)) * 0.16);
            inner.rotation.y = Math.atan2(Math.cos(a) * 0.28, Math.sin(a) * 0.16);
          } else {
            inner.position.set(0, 0, 0);
            inner.rotation.y = Math.sin(t * 7) * 0.05 * (Math.sin(t * 0.5) > 0.6 ? 1 : 0);
          }
          break;
        case 'sway':
          inner.rotation.z = Math.sin(t * 2.2) * 0.18 + (kick < 2 ? Math.sin(kick * 12) * 0.5 * (1 - kick / 2) : 0);
          inner.rotation.x = Math.sin(t * 1.7) * 0.12;
          break;
        case 'flop':
          inner.rotation.z = kick < 1.2 ? Math.sin(kick * 20) * 0.4 * (1 - kick / 1.2) : 0;
          inner.position.y = 0.09 + (kick < 1.2 ? Math.abs(Math.sin(kick * 10)) * 0.1 * (1 - kick / 1.2) : 0);
          break;
        default:
          if (kick < 0.6) m.scale.set(sc, sc * (1 - Math.sin((kick / 0.6) * Math.PI) * 0.12), sc);
      }
    }
  }

  // ---------------- Kamera ----------------
  private presets(): Record<Focus, { target: THREE.Vector3; az: number; pol: number; dist: number }> {
    const midZ = (Z0 - PLOT / 2 + this.fieldEndZ) / 2;
    const wide = this.camera.aspect < 0.9 ? 1 : 0.8; // dikey ekranda biraz geri
    return {
      field: { target: V(0, 0.3, midZ + 0.4), az: 0, pol: 0.9, dist: (7.8 + this.cols * 1.5 + (this.rows - 3) * 1.1) * wide },
      cat: { target: CATC.clone().setY(0.45), az: -0.5, pol: 0.92, dist: 7 * wide },
      dost: { target: DOSTC.clone().setY(0.3), az: -0.45, pol: 0.95, dist: 8 * wide },
      pond: { target: POND.clone().setY(0.2), az: -0.3, pol: 0.95, dist: 8 * wide },
      swing: { target: SWING_TREE.clone().add(V(1, 0.7, 2.1)), az: 0.55, pol: 1.0, dist: 9.5 * wide },
      oyun: { target: OA_MERKEZ.clone().setY(0.3), az: 0.1, pol: 0.86, dist: 16.5 * wide },
      dua: { target: V(YOL_X, 0.6, -19.5), az: 0, pol: 0.98, dist: 13 * wide },
      all: { target: V(0.4, 0, -0.8), az: 0, pol: 0.86, dist: 27 * wide },
    };
  }

  /** Dua yolunda bir ağaca bak. kutla: ağaç yeniden zıplayarak büyür, parıldar, çocuklar koşup sevinir ("Ağacımı gör"). */
  duaBak(id: string, kutla = false) {
    const y = this.duaYolu.yer(id);
    if (!y) return this.focus('dua');
    const wide = this.camera.aspect < 0.9 ? 1 : 0.8;
    const yan = y.pos.x < YOL_X ? -1 : 1;
    this.bak(V((y.pos.x + YOL_X) / 2, Math.min(1.6, y.tepe.y * 0.45), y.pos.z), 0.28 * yan, 1.0, (y.tepe.y > 2 ? 9 : 6.5) * wide);
    if (!kutla) return;
    setTimeout(() => {
      this.duaYolu.kutla(id, this.time);
      this.sparkle(y.tepe.clone().add(V(0, 0.3, 0)), '🌸');
    }, 900);
    setTimeout(() => this.sparkle(y.tepe.clone().add(V(0.5, -0.4, 0.4)), '✨'), 1500);
    const on = agacOnu(y.yer);
    this.kids.forEach((k, i) => {
      const yer = on.clone().add(V(i ? 0.7 * (y.pos.x < YOL_X ? 1 : -1) : 0, 0, i * 0.45));
      k.plan([...this.route(k, yer), { t: 'face', at: y.pos }, { t: 'cheer', dur: 1.6 }, { t: 'wave', dur: 1.4 }, { t: 'idle', dur: 4 }], true);
    });
  }

  /** Sulama bitti: çocuklardan biri ağaca gidip sular, öbürü sevinir. */
  duaSula(id: string) {
    const y = this.duaYolu.yer(id);
    if (!y) return;
    const k = this.kids[this.nextWaterer];
    this.nextWaterer = 1 - this.nextWaterer;
    const on = agacOnu(y.yer);
    k.plan([...this.route(k, on), { t: 'face', at: y.pos }, { t: 'water', at: y.pos, dur: 3 }, { t: 'cheer', dur: 1.3 }, { t: 'idle', dur: 3 }], true);
    const o = this.kids.find((x) => x !== k)!;
    o.plan([...this.route(o, on.clone().add(V(y.pos.x < YOL_X ? 0.8 : -0.8, 0, 0.5))), { t: 'face', at: y.pos }, { t: 'cheer', dur: 1.4 }, { t: 'idle', dur: 4 }], true);
  }

  /** Kamerayı bir bölgeye yumuşakça götür (çocuk için kısayol düğmeleri). */
  focus(f: Focus, instant = false) {
    const p = this.presets()[f];
    this.bak(p.target, p.az, p.pol, p.dist, instant);
  }

  /** Kamerayı bir noktaya yumuşakça çevir (az: yatay açı, pol: dikeyden açı, dist: uzaklık). */
  private bak(target: THREE.Vector3, az: number, pol: number, dist: number, instant = false) {
    this.maxTy = Math.max(1.5, target.y); // havadaki şeye (uçan balon) bakılabilsin; sonraki bakışta yine 1.5
    const p = { target, az, pol, dist };
    const pos = p.target
      .clone()
      .add(V(Math.sin(p.pol) * Math.sin(p.az), Math.cos(p.pol), Math.sin(p.pol) * Math.cos(p.az)).multiplyScalar(p.dist));
    if (instant) {
      this.fly = null;
      this.controls.target.copy(p.target);
      this.camera.position.copy(pos);
      this.controls.update();
      return;
    }
    this.fly = { t0: this.time, fromT: this.controls.target.clone(), fromP: this.camera.position.clone(), toT: p.target, toP: pos };
  }

  // ---------------- Efektler ----------------
  private addDrop(p: THREE.Vector3) {
    const m = new THREE.Mesh(this.dropGeo, this.dropMat);
    m.position.copy(p);
    this.scene.add(m);
    this.drops.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 0.4, -0.2, (Math.random() - 0.5) * 0.4), life: 0.9 });
  }

  private screen(p: THREE.Vector3) {
    const v = p.clone().project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height };
  }
  private floatText(p: THREE.Vector3, txt: string, cls: string) {
    const { x, y } = this.screen(p);
    const e = document.createElement('span');
    e.className = `g3d-float ${cls}`;
    e.textContent = txt;
    e.style.left = `${x}px`;
    e.style.top = `${y}px`;
    this.fx.appendChild(e);
    setTimeout(() => e.remove(), 1600);
  }
  private sparkle(p: THREE.Vector3, t = '✨') {
    for (let i = 0; i < 3; i++) setTimeout(() => this.floatText(p.clone().add(new THREE.Vector3((i - 1) * 0.4, i * 0.15, 0)), t, 'sp'), i * 120);
  }
  private heart(p: THREE.Vector3, t = '💕') {
    this.floatText(p, t, 'heart');
  }

  // ---------------- Dokunma ----------------
  // Süre parmağın kendi zamanıyla ölçülür (e.timeStamp): uzun bir kare iki olayın arasına girerse dokunma kaybolmasın.
  private onDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  };
  private onUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || e.timeStamp - d.t > 600) return;
    const first = this.vurus(e.clientX, e.clientY);
    if (!first) return;
    const tap = first.tap;
    if (tap.type === 'kid') {
      const k = this.kids.find((x) => x.name === tap.name)!;
      k.react(Math.random() < 0.5 ? 'cheer' : 'wave');
      const p = new THREE.Vector3();
      k.group.getWorldPosition(p);
      this.heart(p.setY(p.y + 1.6), '💖');
      this.ev.kid(k.name);
    } else if (tap.type === 'cat') {
      this.catJump = this.time;
      const p = new THREE.Vector3();
      this.cat.group.getWorldPosition(p);
      this.heart(p.setY(p.y + 1), '💕');
      this.ev.cat();
    } else if (tap.type === 'dost' && tap.name) {
      const d = this.dostlar.get(tap.name);
      if (d) {
        d.sev(this.time);
        this.heart(d.tepe(), '💕');
      }
    } else if (tap.type === 'ped' && tap.slot !== undefined) {
      if (this.yerSec) this.ev.ped(tap.slot);
    } else if (tap.type === 'oyun' && tap.name) {
      const ys = this.yerSec;
      if (ys) {
        // yer seçerken bir eşyaya dokunmak onun yerine dokunmaktır (taşırken yer değiştirir)
        const yer = this.oyunDurum.get(tap.name)?.yer;
        if (yer !== undefined && ys.mod === 'tasi') this.ev.ped(yer);
      } else {
        this.oyna(tap.name);
        this.ev.oyun(tap.name);
      }
    } else if (tap.type === 'avlu' && tap.name) {
      const a = this.avlular.get(tap.name);
      if (a) this.avluTik(a);
    } else if (tap.type === 'cit' && tap.name) {
      const c = this.citler.get(tap.name);
      if (c) {
        c.sev(this.time);
        this.sparkle(c.group.position.clone().setY(1.2), '✨');
      }
    } else if (tap.type === 'dua') {
      // ağaca, tabelasına ya da su damlasına: en yakın ağaç
      const id = tap.name ?? this.duaYolu.enYakin(first.point);
      const y = id && this.duaYolu.yer(id);
      if (y) {
        this.sparkle(y.tepe.clone().setY(Math.max(1, y.tepe.y - 0.6)), '✨');
        this.ev.dua(id!);
      }
    } else if (tap.type === 'pond') {
      // gölete dokununca: küçük sıçrama sesi, halka ve damlalar
      efekt('sicrama');
      this.tapRpT = this.time;
      this.tapRp.position.set(first.point.x, 0.07, first.point.z);
      this.floatText(first.point.clone().setY(0.35), '💦', 'sp');
    } else if (tap.type === 'plot' && tap.slot !== undefined) {
      if (this.plants.has(tap.slot)) this.tapPlant(tap.slot);
      else this.ev.plot(tap.slot);
    } else if (tap.type === 'plant' && tap.slot !== undefined) {
      this.tapPlant(tap.slot);
    }
  };
  private tapPlant(slot: number) {
    const p = this.plants.get(slot);
    if (!p) return;
    p.wiggle = this.time;
    this.sparkle(this.plotPos(slot).setY(1.1), '✨');
    this.ev.plant(slot);
  }

  // ---------------- Döngü ----------------
  private onVis = () => {
    if (document.hidden) cancelAnimationFrame(this.raf);
    else {
      this.last = performance.now();
      this.loop();
    }
  };

  private resize() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.9 ? 48 : 42;
    this.camera.updateProjectionMatrix();
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.tick(dt);
    if (this.fly) {
      const k = Math.min(1, (this.time - this.fly.t0) / 1.3);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      this.controls.target.lerpVectors(this.fly.fromT, this.fly.toT, e);
      this.camera.position.lerpVectors(this.fly.fromP, this.fly.toP, e);
      if (k >= 1) this.fly = null;
    }
    // kaydırırken bahçenin dışına taşma
    const tg = this.controls.target;
    const cz = THREE.MathUtils.clamp(tg.z, -28, 10) - tg.z; // arkada dua yolu
    // solda oyun alanı; ev ile ahırın arkasında yalnız dua yolu
    const cx = (tg.z + cz < -11.5 ? THREE.MathUtils.clamp(tg.x, DUA_ALAN.x0 + 1.5, DUA_ALAN.x1 - 2) : THREE.MathUtils.clamp(tg.x, -19.5, 10)) - tg.x;
    const cy = THREE.MathUtils.clamp(tg.y, 0, this.maxTy) - tg.y;
    if (cx || cz || cy) {
      tg.add(V(cx, cy, cz));
      this.camera.position.add(V(cx, cy, cz));
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  private tick(dt: number) {
    const t = this.time;
    this.duaYolu.update(t, this.camera);
    // Bitkiler: doğuş (zıplayarak büyüme), hafif rüzgâr, dokununca sallanma
    for (const p of this.plants.values()) {
      const age = t - p.born;
      if (age < 1) p.group.scale.setScalar(elastic(Math.max(0.001, age)));
      else if (p.group.scale.x !== 1) p.group.scale.setScalar(1);
      const w = t - p.wiggle;
      const wig = w < 1 ? Math.sin(w * 20) * 0.25 * (1 - w) : 0;
      p.group.rotation.z = Math.sin(t * 1.6 + p.group.position.x) * 0.03 + wig;
    }
    // Ekilecek yerler parlasın
    const glow = 0.35 + Math.sin(t * 4) * 0.25;
    this.plots.forEach((pl, i) => {
      const empty = !this.plants.has(i);
      const on = !!this.sel && empty;
      pl.marker.visible = on;
      if (on) {
        pl.marker.rotation.z = t * 1.5;
        pl.marker.position.y = 0.55 + Math.sin(t * 3 + i) * 0.06;
      }
      pl.soil.emissive.setHex(on ? 0xffc94d : 0x000000);
      pl.soil.emissiveIntensity = on ? glow : 0;
    });
    // Çocuklar
    for (const k of this.kids) k.update(dt, t, () => this.idleFor(k));
    const swinging = this.kids.some((k) => k.binik === this.swing.seat);
    const target = swinging ? Math.sin(t * 2.1) * 0.38 : 0;
    this.swing.pivot.rotation.x += (target - this.swing.pivot.rotation.x) * Math.min(1, dt * (swinging ? 6 : 2));
    // Oyun alanı: eşyalar oynar, belirir, döner; işi biten çocuğun yeri boşalır
    for (const e of this.oyunlar.values()) {
      e.kim.forEach((k, i) => {
        if (k && !e.isler[i].some((g) => k.sirada(g as Task))) {
          e.kim[i] = null;
          e.isler[i] = [];
        }
      });
      e.update(dt, t);
      const a = t - e.born;
      if (a < 1.2) e.group.scale.setScalar(a < 1 ? elastic(Math.max(0.001, a)) : 1);
      let d = e.hedefRy - e.group.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) > 1e-3) e.group.rotation.y += d * Math.min(1, dt * 7);
    }
    for (const c of this.citler.values()) {
      c.update(dt, t);
      const a = t - c.born;
      if (a < 1.2) c.group.scale.setScalar(a < 1 ? elastic(Math.max(0.001, a)) : 1);
    }
    for (const c of this.avlular.values()) {
      c.update(dt, t);
      const a = t - c.born;
      if (a < 1.2) c.group.scale.setScalar(a < 1 ? elastic(Math.max(0.001, a)) : 1);
    }
    {
      const ys = this.yerSec;
      const dolu = new Set([...this.oyunDurum.values()].map((x) => x.yer));
      const kendi = ys ? this.oyunDurum.get(ys.id)?.yer : undefined;
      this.pedler.forEach((p, i) => {
        const on = !!ys && i !== kendi && (ys.mod === 'tasi' || !dolu.has(i));
        p.isik.visible = p.halka.visible = on;
        if (on) {
          p.halka.rotation.z = t * 1.5;
          p.halka.position.y = 0.9 + Math.sin(t * 3 + i) * 0.06;
        }
      });
      this.pedMat.opacity = 0.32 + Math.sin(t * 4) * 0.14;
    }
    // Su damlaları
    this.drops = this.drops.filter((d) => {
      d.life -= dt;
      d.v.y -= 9 * dt;
      d.m.position.addScaledVector(d.v, dt);
      if (d.life <= 0 || d.m.position.y < 0.2) {
        d.m.removeFromParent();
        return false;
      }
      return true;
    });
    this.tickCat(t, dt);
    this.tickToys(t);
    for (const d of this.dostlar.values()) d.update(dt, t);
    for (const m of this.susler.values()) {
      const born = m.userData.born as number | undefined;
      if (born === undefined) continue;
      const a = t - born;
      m.scale.setScalar(a < 1 ? elastic(Math.max(0.001, a)) : 1);
      if (a >= 1) delete m.userData.born;
    }
    if (this.ikramKap) {
      const k = this.ikramKap;
      const a = t - k.t0;
      const eating = this.catMode.mode === 'play' && this.catMode.goal?.dur;
      if (k.bitti < 0) {
        k.group.scale.setScalar(a < 1 ? elastic(Math.max(0.001, a)) : 1);
        if (eating) k.icerik.scale.setScalar(Math.max(0.15, k.icerik.scale.x - dt * 0.14));
      } else {
        const b = (t - k.bitti) / 0.6;
        k.group.scale.setScalar(Math.max(0.001, 1 - b));
        if (b >= 1) {
          k.group.removeFromParent();
          this.ikramKap = null;
        }
      }
    }
    // Ördekler gölette döner, dalgacıklar yayılır
    this.ducks.forEach((dk, i) => {
      const a = t * (0.3 + i * 0.08) + i * 2.1;
      const r = 1.0 - i * 0.28;
      dk.position.set(POND.x + Math.cos(a) * r, 0.08 + Math.sin(t * 3 + i) * 0.015, POND.z + Math.sin(a) * r);
      dk.rotation.y = -a;
    });
    {
      const ph = (t - this.tapRpT) / 1.1;
      this.tapRp.visible = ph < 1;
      if (ph < 1) {
        this.tapRp.scale.setScalar(0.08 + ph * 0.7);
        (this.tapRp.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - ph);
      }
    }
    for (const rp of this.ripples) {
      const ph = (t * 0.33 + (rp.userData.phase as number)) % 1;
      const at = rp.userData.at as THREE.Vector2;
      if (ph < (rp.userData.lastPh ?? 1)) at.set((Math.random() - 0.5) * POND_R, (Math.random() - 0.5) * POND_R);
      rp.userData.lastPh = ph;
      rp.position.set(POND.x + at.x, 0.065, POND.z + at.y);
      rp.scale.setScalar(0.1 + ph * 0.45);
      (rp.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - ph);
    }
    // Kelebekler çiçeklerin üstünde
    this.flies.forEach((f, i) => {
      const a = t * (0.35 + i * 0.11) + i * 2;
      const cx = i % 2 ? 0 : -7.5;
      const cz = i % 2 ? -1.5 : -6;
      f.group.position.set(cx + Math.sin(a) * (2 + i * 0.4), 1.1 + Math.sin(t * 2 + i) * 0.3, cz + Math.cos(a * 1.3) * 2);
      f.group.rotation.y = a + Math.PI / 2;
      f.L.rotation.z = Math.sin(t * 16 + i) * 0.8;
      f.R.rotation.z = -Math.sin(t * 16 + i) * 0.8;
    });
    // Kuşlar: biri kuş evinde, ikisi gökte süzülür
    this.birds.forEach((bd, i) => {
      if (i === 0) {
        const hopT = t % 6;
        bd.position.set(-10.2 + Math.cos(1.2) * 0.15, 2.18 + (hopT < 0.3 ? Math.sin((hopT / 0.3) * Math.PI) * 0.12 : 0), 1.6 + Math.sin(1.2) * 0.15);
        bd.rotation.y = 1.2 + Math.sin(t * 0.7) * 0.6;
      } else {
        const a = t * 0.25 + i * 3;
        bd.position.set(Math.cos(a) * 12, 7 + i + Math.sin(t * 0.9 + i) * 0.5, -4 + Math.sin(a) * 8);
        bd.rotation.y = -a;
        bd.rotation.z = Math.sin(t * 6 + i) * 0.25;
      }
    });
    // Bulutlar ve baca dumanı
    for (const cl of this.clouds) {
      cl.position.x += dt * 0.3;
      if (cl.position.x > 40) cl.position.x = -40;
    }
    for (const m of this.smoke) {
      const ph = ((t * 0.25 + (m.userData.phase as number)) % 1 + 1) % 1;
      m.position.set(this.chimney.x + Math.sin(ph * 5) * 0.2 + ph * 0.6, this.chimney.y + ph * 2.2, this.chimney.z);
      m.scale.setScalar(0.5 + ph * 1.4);
      (m.material as THREE.MeshStandardMaterial).opacity = 0.75 * (1 - ph);
    }
  }

  /** Bir parselin / çocuğun ekrandaki yeri (testler için). */
  screenOf(what: 'plot' | 'Elif' | 'Yusuf' | 'cat' | 'pond' | 'dost' | 'ped' | 'oyun' | 'cit' | 'dua' | 'avlu', slot = 0, ad = '') {
    const p = new THREE.Vector3();
    if (what === 'plot') p.copy(this.plotPos(slot)).setY(0.2);
    else if (what === 'dua') {
      const y = this.duaYolu.yer(ad)!;
      p.copy(y.pos).lerp(y.tepe, 0.55); // gövdenin ortası
    }
    else if (what === 'ped') p.copy(pedPos(slot)).add(V(0.6, 0.05, 0.6)); // eşyanın kendisinden biraz yana
    else if (what === 'oyun') p.copy(this.oyunlar.get(ad)!.group.position).setY(0.45);
    else if (what === 'cit') new THREE.Box3().setFromObject(this.citler.get(ad)!.group).getCenter(p); // süsün ortası
    else if (what === 'avlu') p.copy(this.avlular.get(ad)!.dokun());
    else if (what === 'dost') p.copy(this.dostlar.get(ad)!.group.position).setY(0.2);
    else if (what === 'pond') p.set(POND.x - 0.3, 0.05, POND.z + 0.25); // ördeklerin yolundan uzak bir nokta
    else if (what === 'cat') this.cat.group.getWorldPosition(p).setY(p.y + 0.3);
    else this.kids.find((k) => k.name === what)!.group.getWorldPosition(p).setY(p.y + 0.6);
    const r = this.renderer.domElement.getBoundingClientRect();
    const v = this.screen(p);
    return { x: r.left + v.x, y: r.top + v.y };
  }

  /** Ekranın bu noktasına dokunulunca ilk vurulan dokunulabilir şey (dokunma işleyicisi ve testler kullanır). */
  vurus(x: number, y: number) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const h = this.ray.intersectObjects(this.scene.children, true).find((h) => h.object.userData.tap);
    return h ? { tap: h.object.userData.tap as { type: string; slot?: number; name?: string }, point: h.point } : null;
  }

  /** Test/teşhis: çizim çağrısı ve üçgen sayısı. */
  stats() {
    return { calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles };
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    document.removeEventListener('visibilitychange', this.onVis);
    this.ro.disconnect();
    this.controls.dispose();
    disposeTree(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.fx.remove();
  }
}

function disposeTree(o: THREE.Object3D) {
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
  });
}

function elastic(x: number) {
  if (x >= 1) return 1;
  return Math.pow(2, -10 * x) * Math.sin(((x * 10 - 0.75) * (2 * Math.PI)) / 3) + 1;
}
