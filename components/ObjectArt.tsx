import { tr } from "@/lib/i18n";
import { useApp } from "@/lib/store";
import { STEPS_PER_ROUND, type Gesture, type Kind } from "@/lib/model";

type P = [number, number];
type RGB = [number, number, number];
type Shape = { a: P; b: P; d: P; h: number; dome: number; round: number; color: RGB };

const loaf: Shape = { a: [92, 176], b: [216, 116], d: [204, 232], h: 14, dome: 62, round: 0.95, color: [226, 164, 84] };
const long: Shape = { a: [40, 206], b: [280, 92], d: [108, 240], h: 8, dome: 44, round: 0.9, color: [226, 164, 84] };
const SHAPES: Record<Kind, Shape> = {
  spons: { a: [50, 150], b: [230, 66], d: [178, 214], h: 54, dome: 0, round: 0, color: [58, 190, 142] },
  tawar: { a: [62, 156], b: [214, 84], d: [198, 220], h: 30, dome: 0, round: 0.45, color: [240, 206, 146] },
  baguette: long,
  basi: { ...long, color: [172, 142, 108] },
  croissant: { ...long, a: [62, 196], b: [262, 100], d: [138, 240], dome: 58 },
  pretzel: { ...loaf, dome: 34, color: [190, 118, 62] },
  bun: loaf,
  adonan: { ...loaf, dome: 40, color: [232, 220, 196] },
  lain: loaf,
};

/** Warna dasar, titik panas, zona aktif, dan zona selesai di tiap tema. */
const GELAP = { BODY: [12, 20, 16], HOT: [190, 255, 208], BLUE: [91, 155, 255], DONE: [52, 216, 101], shade: 0 } satisfies Record<string, RGB | number>;
const TERANG = { BODY: [255, 255, 255], HOT: [12, 92, 48], BLUE: [70, 130, 246], DONE: [31, 157, 77], shade: 0.22 } satisfies Record<string, RGB | number>;
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as RGB;
const css = (c: RGB) => `rgb(${c.join(" ")})`;

/** Zona [u0, v0, u1, v1] di permukaan atas untuk tiap langkah; langkah 4 berpindah tiap putaran. */
type Zone = [number, number, number, number];
const SPOTS: Zone[] = [[0.06, 0.1, 0.32, 0.44], [0.68, 0.1, 0.94, 0.44], [0.06, 0.56, 0.32, 0.9], [0.37, 0.02, 0.63, 0.26], [0.37, 0.74, 0.63, 0.98]];
const zone = (i: number): Zone =>
  ([[0.36, 0.3, 0.64, 0.7], [0.72, 0.5, 0.98, 0.98], [0.1, 0.36, 0.9, 0.64], SPOTS[Math.floor(i / STEPS_PER_ROUND) % 5]] as Zone[])[i % STEPS_PER_ROUND];

function Finger({ x, y, flip }: { x: number; y: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) ${flip ? "scale(1 -1)" : ""}`}>
      <rect x="-10" y="-62" width="20" height="64" rx="10" fill="var(--finger)" stroke="var(--finger-line)" strokeWidth="2" />
      <rect x="-6" y="-19" width="12" height="17" rx="6" fill="var(--green)" />
    </g>
  );
}

function Hand({ gesture, at }: { gesture: Gesture; at: P }) {
  const [x, y] = at;
  if (gesture === "cubit") {
    return (
      <g>
        <g className="g-pinch-top"><Finger x={x - 22} y={y - 6} /><Finger x={x} y={y - 2} /><Finger x={x + 22} y={y - 6} /></g>
        <g className="g-pinch-bottom"><Finger x={x} y={y + 56} flip /></g>
      </g>
    );
  }
  return (
    <g className={gesture === "geser" ? "g-slide" : "g-press"}>
      <Finger x={x - 22} y={y - 3} /><Finger x={x} y={y + 3} /><Finger x={x + 22} y={y - 3} />
    </g>
  );
}

/**
 * Jaring permukaan benda. `force` (newton) membuat jaring melekuk di titik sentuh,
 * `p` (0 sampai 1) memindahkan titik sentuh saat gerakan geser.
 */
export function ObjectArt({ kind, active, done = [], guide, force = 0, p = 0, solid = false, className = "" }: {
  kind: Kind; active?: number; done?: number[]; guide?: Gesture; force?: number; p?: number; solid?: boolean; className?: string;
}) {
  const { dark } = useApp();
  const { BODY, HOT, BLUE, DONE, shade }: { BODY: RGB; HOT: RGB; BLUE: RGB; DONE: RGB; shade: number } = dark ? GELAP : TERANG;
  const s = SHAPES[kind];
  // Di latar putih warna roti yang pucat digelapkan sedikit supaya garisnya terbaca.
  const skin = mix(s.color, [40, 30, 10], shade);
  const N = solid ? 8 : 18, M = solid ? 6 : 12;
  const z = active === undefined ? null : zone(active);
  const slides = active !== undefined && active % STEPS_PER_ROUND === 2;
  const cu = z ? (slides && force > 0 ? z[0] + 0.1 + p * (z[2] - z[0] - 0.2) : (z[0] + z[2]) / 2) : 0;
  const cv = z ? (z[1] + z[3]) / 2 : 0;
  const bend = (u: number, v: number) => (z && force > 0 ? Math.exp(-(((u - cu) / 0.17) ** 2 + ((v - cv) / 0.24) ** 2)) : 0);

  const at = (u0: number, v0: number, lift = true): P => {
    const x = 2 * u0 - 1, y = 2 * v0 - 1;
    const u = (x * Math.sqrt(1 - (s.round * y * y) / 2) + 1) / 2;
    const v = (y * Math.sqrt(1 - (s.round * x * x) / 2) + 1) / 2;
    const up = lift ? s.dome * Math.sqrt(Math.max(0, Math.sin(Math.PI * u0) * Math.sin(Math.PI * v0))) - bend(u0, v0) * force * 9 : 0;
    return [s.a[0] + u * (s.b[0] - s.a[0]) + v * (s.d[0] - s.a[0]), s.a[1] + u * (s.b[1] - s.a[1]) + v * (s.d[1] - s.a[1]) - up];
  };
  const pts = (...q: P[]) => q.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const inside = (q: Zone, u: number, v: number) => u >= q[0] && u <= q[2] && v >= q[1] && v <= q[3];
  const doneZones = done.map(zone);

  const edge = (fixed: "u" | "v", value: number, n: number) => Array.from({ length: n }, (_, i): [P, P] =>
    fixed === "v" ? [at(i / n, value), at((i + 1) / n, value)] : [at(value, i / n), at(value, (i + 1) / n)]);
  const side = kind === "spons" ? mix([240, 200, 40], [40, 30, 10], shade) : skin;
  const walls = [...edge("v", 0, N), ...edge("u", 1, M), ...edge("u", 0, M), ...edge("v", 1, N)];
  const fillBase = solid ? 0.8 : 0.2;

  const cells = [];
  for (let j = 0; j < M; j++) {
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N, v = (j + 0.5) / M;
      const heat = bend(u, v) * Math.min(1, force / 3);
      let fill = mix(BODY, solid ? s.color : skin, fillBase);
      if (doneZones.some((q) => inside(q, u, v))) fill = mix(BODY, DONE, 0.45);
      if (z && inside(z, u, v)) fill = mix(BODY, BLUE, 0.72);
      const line = mix(mix(BODY, skin, solid ? 0.95 : 0.62), HOT, heat);
      cells.push(<polygon key={`${i}-${j}`} points={pts(at(i / N, j / M), at((i + 1) / N, j / M), at((i + 1) / N, (j + 1) / M), at(i / N, (j + 1) / M))} fill={css(mix(fill, HOT, heat * 0.8))} stroke={css(line)} />);
    }
  }
  const outline = z && [
    ...Array.from({ length: 9 }, (_, i) => at(z[0] + ((z[2] - z[0]) * i) / 8, z[1])), ...Array.from({ length: 9 }, (_, i) => at(z[2], z[1] + ((z[3] - z[1]) * i) / 8)),
    ...Array.from({ length: 9 }, (_, i) => at(z[2] - ((z[2] - z[0]) * i) / 8, z[3])), ...Array.from({ length: 9 }, (_, i) => at(z[0], z[3] - ((z[3] - z[1]) * i) / 8)),
  ];

  return (
    <svg className={`object ${className}`} viewBox="20 20 380 280" role="img" aria-label={z ? tr("Benda dengan area sentuhan ditandai biru") : tr("Gambar benda")}>
      <g strokeWidth={solid ? 0.8 : 0.9} strokeLinejoin="round">
        {walls.map(([q, r], i) => (
          <polygon key={i} points={pts(q, r, [r[0], r[1] + s.h], [q[0], q[1] + s.h])} fill={css(mix(BODY, side, solid ? 0.6 : 0.13))} stroke={css(mix(BODY, side, solid ? 0.6 : 0.5))} />
        ))}
        {cells}
      </g>
      {outline && <polygon points={pts(...outline)} className="zone-hint" />}
      {z && guide && <Hand gesture={guide} at={at(cu, cv)} />}
    </svg>
  );
}
