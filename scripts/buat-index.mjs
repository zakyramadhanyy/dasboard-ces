// Menggabungkan hasil `next build` menjadi satu index.html yang bisa dibuka dengan klik dua kali.
// Bergantung pada format chunk Turbopack; skrip berhenti dengan pesan bila formatnya berubah.
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";

const root = new URL("../", import.meta.url);
const read = (p, enc = "utf8") => readFileSync(new URL(`out${p}`, root), enc);
let html = read("/index.html");

// CSS: hanya font Latin yang ditanam, cukup untuk bahasa Indonesia.
let css = "";
for (const [, href] of html.matchAll(/<link rel="stylesheet" href="([^"]+\.css)"/g)) {
  css += read(href)
    .replace(/@font-face\{[^}]*\}/g, (face) => (/-latin-wght/.test(face) ? face : ""))
    .replace(/url\(\.\.\/media\/([^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${read(`/_next/static/media/${f}`, "base64")})`);
  // Data React ikut menyebut alamat CSS, jadi keduanya diarahkan ke lembar gaya kosong.
  html = html.replaceAll(href, "data:text/css,");
}

// JS: tiap chunk diberi tahu alamat asalnya karena skrip sebaris tidak punya src.
const CURRENT = '"object"==typeof document?document.currentScript:void 0';
const scripts = [];
const last = [];
html = html.replace(/<link rel="preload" as="script"[^>]*>/g, "");
html = html.replace(/<script src="([^"]+)"([^>]*)><\/script>/g, (_, src, attrs) => {
  if (/nomodule/i.test(attrs)) return "";
  const code = read(src);
  const runtime = basename(src).startsWith("turbopack-");
  if (!runtime && !code.includes(CURRENT)) throw new Error(`Format chunk tidak dikenal: ${basename(src)}`);
  // Runtime ditaruh paling akhir supaya semua chunk sudah terdaftar saat ia berjalan.
  (runtime ? last : scripts).push(code
    .replace(CURRENT, () => `({getAttribute:()=>${JSON.stringify(src)}})`)
    .replace(/<\/script/gi, "<\\/script")
    .replace(/<!--/g, "<\\!--"));
  // Penanda tanpa isi: React melihat skrip ini sudah ada dan tidak mengunduhnya lagi.
  return `<script type="text/plain" async="" src="${src}"></script>`;
});
if (!css || !scripts.length || last.length !== 1) throw new Error("CSS atau JS tidak ditemukan di out/index.html");

html = html.replace("</head>", () => `<style>${css}</style></head>`);
html = html.replace("</body>", () => `${[...scripts, ...last].map((s) => `<script>${s}</script>`).join("")}</body>`);
writeFileSync(new URL("index.html", root), html);
console.log(`index.html selesai (${Math.round(html.length / 1024)} KB)`);
