/**
 * Bentuk tangan sebagai awan titik: telapak menghadap pengguna, jari ke atas, ibu jari di kanan (tangan kanan).
 * Satu satuan kira-kira sepanjang telapak. +y ke atas, +z ke arah pengguna.
 */
type V3 = [number, number, number];
type Cone = { a: V3; b: V3; ra: number; rb: number };

/** Urutan sama dengan FINGERS: ibu jari, telunjuk, tengah, manis. Kelingking (4) tidak bersensor. */
const BONES: Cone[][] = [
  [{ a: [0.2, -0.46, 0.04], b: [0.51, -0.12, 0.09], ra: 0.17, rb: 0.112 }, { a: [0.51, -0.12, 0.09], b: [0.7, 0.24, 0.12], ra: 0.112, rb: 0.088 }],
  [{ a: [0.28, 0.1, 0], b: [0.35, 0.47, 0.03], ra: 0.102, rb: 0.09 }, { a: [0.35, 0.47, 0.03], b: [0.4, 0.82, 0.08], ra: 0.09, rb: 0.076 }],
  [{ a: [0.07, 0.16, 0], b: [0.085, 0.58, 0.03], ra: 0.104, rb: 0.092 }, { a: [0.085, 0.58, 0.03], b: [0.095, 0.98, 0.08], ra: 0.092, rb: 0.078 }],
  [{ a: [-0.13, 0.12, 0], b: [-0.18, 0.5, 0.03], ra: 0.1, rb: 0.087 }, { a: [-0.18, 0.5, 0.03], b: [-0.215, 0.86, 0.08], ra: 0.087, rb: 0.074 }],
  [{ a: [-0.31, 0, 0], b: [-0.41, 0.29, 0.03], ra: 0.086, rb: 0.074 }, { a: [-0.41, 0.29, 0.03], b: [-0.48, 0.55, 0.07], ra: 0.074, rb: 0.063 }],
];
const PALM: { cone: Cone; finger: number }[] = [
  { cone: { a: [0.1, -0.6, 0], b: [0.27, 0.06, 0], ra: 0.19, rb: 0.13 }, finger: 1 },
  { cone: { a: [0.04, -0.6, 0], b: [0.07, 0.12, 0], ra: 0.19, rb: 0.13 }, finger: 2 },
  { cone: { a: [-0.04, -0.6, 0], b: [-0.13, 0.08, 0], ra: 0.19, rb: 0.13 }, finger: 3 },
  { cone: { a: [-0.1, -0.6, 0], b: [-0.29, -0.04, 0], ra: 0.19, rb: 0.12 }, finger: 4 },
  { cone: { a: [0, -0.6, 0], b: [0, -1.5, 0], ra: 0.23, rb: 0.27 }, finger: 4 },
];

/** Titik ujung jari, dipakai untuk label dan deteksi sentuhan. */
export const TIPS: V3[] = BONES.slice(0, 4).map((b) => b[1].b);
export const KNUCKLES: V3[] = BONES.slice(0, 4).map((b) => b[0].a);
/** Pusat bantalan sensor: sedikit di bawah ujung ruas terakhir. */
export const PADS: V3[] = BONES.slice(0, 4).map(([, c]) => [0, 1, 2].map((k) => c.a[k] + (c.b[k] - c.a[k]) * 0.84) as V3);

const cone = (x: number, y: number, z: number, { a, b, ra, rb }: Cone) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - (ra + (rb - ra) * t);
};
const blend = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** Jarak ke permukaan tangan, dan jari yang memiliki titik itu. */
function hand(x: number, y: number, z: number): { d: number; finger: number } {
  let palm = 9, owner = 4, near = 9;
  for (const p of PALM) {
    const d = cone(x, y, z * 1.25, p.cone);
    if (d < near) { near = d; owner = p.finger; }
    palm = blend(palm, d, 0.12);
  }
  let d = palm;
  for (let f = 0; f < BONES.length; f++) {
    const own = blend(cone(x, y, z, BONES[f][0]), cone(x, y, z, BONES[f][1]), 0.03);
    if (own < near) { near = own; owner = f; }
    d = Math.min(d, blend(palm, own, f === 0 ? 0.14 : 0.07));
  }
  return { d, finger: owner };
}

function normal(x: number, y: number, z: number): V3 {
  const e = 0.004;
  const g: V3 = [hand(x + e, y, z).d - hand(x - e, y, z).d, hand(x, y + e, z).d - hand(x, y - e, z).d, hand(x, y, z + e).d - hand(x, y, z - e).d];
  const l = Math.hypot(...g) || 1;
  return [g[0] / l, g[1] / l, g[2] / l];
}

/** Acak berbenih supaya bentuknya selalu sama. */
function mulberry(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type HandCloud = { count: number; pos: Float32Array; nor: Float32Array; seed: Float32Array; info: Float32Array };
const GRAINS = 26;
let cached: HandCloud | null = null;

/** info per titik: jari, jenis (0 permukaan, 1 titik sensor), jarak ke bantalan, kekuatan di dalam bantalan. */
export function handCloud(surface = 32000): HandCloud {
  if (cached) return cached;
  const rand = mulberry(7);
  const taxels: { x: number; y: number; f: number; w: number }[] = [];
  PADS.forEach((p, f) => {
    const [, tip] = BONES[f];
    const len = Math.hypot(tip.b[0] - tip.a[0], tip.b[1] - tip.a[1]);
    const up = [(tip.b[0] - tip.a[0]) / len, (tip.b[1] - tip.a[1]) / len];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 5; c++) {
      if (r === 7 && (c === 0 || c === 4)) continue;
      const u = (c - 2) * 0.025, v = (r - 3.5) * 0.029;
      taxels.push({ x: p[0] + up[1] * u + up[0] * v, y: p[1] - up[0] * u + up[1] * v, f, w: Math.exp(-(((c - 2) / 2.2) ** 2 + ((r - 3.5) / 3.4) ** 2)) });
    }
  });
  const count = surface + taxels.length * GRAINS;
  const out: HandCloud = { count, pos: new Float32Array(count * 3), nor: new Float32Array(count * 3), seed: new Float32Array(count * 3), info: new Float32Array(count * 4) };
  const put = (i: number, p: V3, n: V3, info: number[]) => {
    out.pos.set(p, i * 3); out.nor.set(n, i * 3); out.info.set(info, i * 4);
    out.seed.set([rand(), rand(), rand()], i * 3);
  };

  // Titik acak di kulit tipis sekitar permukaan, lalu ditarik ke permukaan: kerapatannya rata.
  for (let i = 0; i < surface;) {
    const x = -0.62 + rand() * 1.5, y = -1.3 + rand() * 2.42, z = -0.34 + rand() * 0.68;
    const { d, finger } = hand(x, y, z);
    if (Math.abs(d) > 0.035) continue;
    const n = normal(x, y, z);
    const p: V3 = [x - n[0] * d, y - n[1] * d, z - n[2] * d];
    const pad = PADS[finger];
    put(i++, p, n, [finger, 0, pad ? Math.hypot(p[0] - pad[0], p[1] - pad[1], (p[2] - pad[2]) * 0.6) : 9, 0]);
  }
  // Titik sensor: gugus kecil di sisi depan ujung jari.
  let i = surface;
  for (const t of taxels) {
    let z = 0.4;
    for (let s = 0; s < 24; s++) z -= hand(t.x, t.y, z).d * 0.9;
    const n = normal(t.x, t.y, z);
    for (let g = 0; g < GRAINS; g++) {
      const a = rand() * 6.283, r = Math.sqrt(rand()) * 0.0085;
      put(i++, [t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, z + 0.004], n, [t.f, 1, 0, t.w]);
    }
  }
  return (cached = out);
}
