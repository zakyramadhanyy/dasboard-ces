import { BULAN, num, tr, type Key } from "./i18n";

export type Mode = "asli" | "simulasi";
export type Gesture = "tekan" | "cubit" | "geser";
export type Quality = "ok" | "lemah" | "kuat" | "singkat";
export type Kind = "spons" | "tawar" | "baguette" | "basi" | "croissant" | "pretzel" | "bun" | "adonan" | "lain";

export type Step = {
  gesture: Gesture;
  title: Key;
  hint: Key;
  min: number;
  max: number;
};

export type Touch = { force: number; dur: number; curve: number[]; q: Quality };

export type Upload = "belum" | "proses" | "ok" | "gagal";

export type Sample = {
  id: string;
  mode: Mode;
  kind: Kind;
  operator: string;
  time: string;
  touches: (Touch | null)[];
  upload: Upload;
};

export type Session = {
  id: string;
  mode: Mode;
  stage: "pindai" | "rekam" | "periksa" | "selesai";
  kind: Kind | null;
  touches: (Touch | null)[];
  /** Indeks sentuhan yang harus direkam pada putaran kerja ini. */
  queue: number[];
  pos: number;
  /** true bila hanya mengulang sentuhan tertentu dari layar Periksa. */
  redo: boolean;
  paused: boolean;
};

export const ROUNDS = 5;
export const STEPS_PER_ROUND = 4;
export const TOTAL = ROUNDS * STEPS_PER_ROUND;
export const MIN_DUR = 0.6;
export const GAUGE_MAX = 5;

/** Angka target adalah contoh. Ganti dengan ambang dari tim sensor. */
export const STEPS: Step[] = [
  { gesture: "tekan", title: "Tekan bagian tengah", hint: "Tekan lurus ke bawah, tahan, lalu angkat.", min: 2, max: 3.5 },
  { gesture: "cubit", title: "Cubit bagian pinggir", hint: "Jepit di antara ibu jari dan tiga jari lain.", min: 1.5, max: 3.2 },
  { gesture: "geser", title: "Geser di permukaan", hint: "Tempelkan jari, lalu geser pelan searah panah.", min: 0.8, max: 1.8 },
  { gesture: "tekan", title: "Tekan bagian yang belum tersentuh", hint: "Pilih area yang ditandai, tekan, lalu angkat.", min: 2, max: 3.5 },
];

export const stepOf = (i: number) => STEPS[i % STEPS_PER_ROUND];
export const roundOf = (i: number) => Math.floor(i / STEPS_PER_ROUND) + 1;

export const KINDS: Record<Kind, Key> = {
  spons: "Spons",
  tawar: "Roti tawar",
  baguette: "Baguette",
  basi: "Baguette basi",
  croissant: "Croissant",
  pretzel: "Pretzel",
  bun: "Roti bun lembut",
  adonan: "Adonan mentah",
  lain: "Roti lainnya",
};

/** `rgb` untuk WebGL yang tidak bisa membaca token CSS: [gelap, terang]. */
export const FINGERS: { name: Key; short: Key; factor: number; color: string; rgb: [string, string] }[] = [
  { name: "Ibu jari", short: "Ibu jari", factor: 1, color: "var(--jari-1)", rgb: ["#5b9bff", "#2563eb"] },
  { name: "Telunjuk", short: "Telunjuk", factor: 0.875, color: "var(--jari-2)", rgb: ["#f0a830", "#c26500"] },
  { name: "Jari tengah", short: "Tengah", factor: 0.76, color: "var(--jari-3)", rgb: ["#3ddc74", "#14883f"] },
  { name: "Jari manis", short: "Manis", factor: 0.65, color: "var(--jari-4)", rgb: ["#f27ac8", "#c81e6a"] },
];

export const QUALITY: Record<Quality, { label: Key; advice: Key }> = {
  ok: { label: "Sesuai", advice: "Gaya dan durasinya masuk target." },
  lemah: { label: "Terlalu lemah", advice: "Ulangi dengan tekanan lebih kuat." },
  kuat: { label: "Terlalu kuat", advice: "Ulangi dengan tekanan lebih ringan." },
  singkat: { label: "Terlalu singkat", advice: "Tahan jari sedikit lebih lama." },
};

export function judge(i: number, force: number, dur: number): Quality {
  const s = stepOf(i);
  if (dur < MIN_DUR) return "singkat";
  if (force < s.min) return "lemah";
  if (force > s.max) return "kuat";
  return "ok";
}

export { num };
export const range = (s: Step) => tr("{0} sampai {1} N", num(s.min), num(s.max));

export const doneCount = (t: (Touch | null)[]) => t.filter(Boolean).length;
export const isComplete = (s: { touches: (Touch | null)[] }) => s.touches.every(Boolean);
export const flagged = (t: (Touch | null)[]) => t.flatMap((x, i) => (x && x.q !== "ok" ? [i] : []));
export const missing = (t: (Touch | null)[]) => t.flatMap((x, i) => (x ? [] : [i]));

/** Bentuk gaya satu sentuhan otomatis, p dari 0 sampai 1. */
export const bell = (p: number) => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, p))), 0.6);

function seedTouch(i: number, seed: number, weak: boolean): Touch {
  const s = stepOf(i);
  const k = ((i * 37 + seed * 13) % 10) / 10;
  const force = weak ? s.min * 0.62 : s.min + (s.max - s.min) * (0.25 + k * 0.5);
  const dur = 0.9 + k * 0.3;
  const curve = Array.from({ length: 28 }, (_, n) => force * bell(n / 27));
  return { force, dur, curve, q: judge(i, force, dur) };
}

const seedSample = (id: string, mode: Mode, kind: Kind, time: string, count: number, upload: Upload, weak: number[], seed: number): Sample => ({
  id, mode, kind, time, upload, operator: "Test",
  touches: Array.from({ length: TOTAL }, (_, i) => (i < count ? seedTouch(i, seed, weak.includes(i)) : null)),
});

export const SEED: Sample[] = [
  seedSample("S-0104", "asli", "spons", "28 Des 2026, 10.46", 20, "ok", [], 1),
  seedSample("S-0103", "asli", "tawar", "28 Des 2026, 10.33", 20, "belum", [6], 2),
  seedSample("S-0102", "asli", "spons", "28 Des 2026, 10.27", 10, "belum", [], 3),
  seedSample("S-0101", "asli", "baguette", "28 Des 2026, 10.25", 20, "belum", [], 4),
  seedSample("SIM-0007", "simulasi", "spons", "28 Des 2026, 09.58", 20, "belum", [9], 5),
];

export function nowLabel() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}, ${p(d.getHours())}.${p(d.getMinutes())}`;
}
