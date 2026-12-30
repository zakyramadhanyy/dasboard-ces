// Uji alur di Chrome terhadap index.html hasil build. Jalankan: npm test
// Tiap skenario memakai jendela sendiri dan berjalan bersamaan. SHOTS=<folder> menyimpan tangkapan layar.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { chromium } from "playwright-core";

const url = new URL("../index.html", import.meta.url).href;
// Skenario yang memuat ulang halaman dibuka lewat http: untuk file://, Chrome kadang terlambat menulis localStorage saat komputer sibuk.
const lewatHttp = ["inggris", "mandarin", "tema"];
const html = readFileSync(new URL("../index.html", import.meta.url));
const server = createServer((_, res) => res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html));
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const httpUrl = `http://127.0.0.1:${server.address().port}/`;
const shots = process.env.SHOTS;
const only = process.argv.slice(2);
let failed = 0;

const connect = async (t) => { await t.btn("Hubungkan sensor").click(); await t.btn("Mulai koleksi").waitFor(); };
const toRecord = async (t) => {
  await connect(t);
  await t.btn("Mulai koleksi").click();
  await t.p.locator(".scan").waitFor();
  await t.p.waitForTimeout(150);
  await t.enter();
  await t.p.getByText("Ini spons?").waitFor();
  await t.enter();
  await t.p.locator(".stage").waitFor();
};
const reload = async (t) => { await t.p.waitForTimeout(300); await t.p.reload(); };
const tab = (t, name) => t.p.getByRole("tab", { name }).click();
/** Memilih isi daftar pilihan di Pengaturan. */
const pick = async (t, label, option) => { await t.p.getByRole("combobox", { name: label }).click(); await t.p.getByRole("option", { name: option }).click(); };
/** Menjalankan fn di tiap tab Pengaturan. */
const eachTab = async (t, fn) => { for (let i = 0; i < 4; i++) { await t.p.getByRole("tab").nth(i).click(); await t.p.waitForTimeout(150); await fn(i + 1); } };
const look = (t, name) => t.p.locator(`[data-look=${name}]`).waitFor();

/** Menelusuri semua layar dalam satu bahasa: tidak boleh ada teks Indonesia tersisa atau tampilan yang meluap. */
const bahasa = (code, tag, sample) => async (t) => {
  const check = async (label) => {
    const r = await t.p.evaluate((zh) => {
      const words = zh ? /[A-Za-z]{3,}/g : /\b(yang|prototipe|dan|dari|sentuhan|sampel|jari|belum|untuk|tidak|tekan|benda|sesuai|unggah|putaran|gaya|durasi|sampai|dtk|detik|hasil|laptop ini|semua|sudah|kamera|kunci|masuk|simpan|ulangi|siap|langkah|pengaturan|beranda|spons|roti|terbaca|tutup|lihat|lanjutkan|jeda|spasi|hentikan|mode fokus|suara|foto)\b/gi;
      const okay = new Set(["GerakYuk", "Gemini", "Google", "USB", "Test", "SIM", "Enter", "Esc", "COM", "https", "gerakyuk", "com", "API", "English", "Bahasa", "Indonesia", "Toggle", "Sidebar"]);
      const seen = [document.title];
      for (const e of document.querySelectorAll("body *")) {
        if (e.closest("script, style, select[aria-label], #lang") || !e.checkVisibility()) continue;
        for (const a of ["aria-label", "title", "placeholder", "alt"]) if (e.hasAttribute(a)) seen.push(e.getAttribute(a));
        for (const n of e.childNodes) if (n.nodeType === 3) seen.push(n.data);
      }
      const left = seen.filter((x) => (x.match(words) ?? []).some((w) => !okay.has(w)));
      const cut = [...document.querySelectorAll(".view, .stage, .controls, .ctl, .home b, .home h2, .home dt, .panel > header small, .finger-cards button, .detail")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => `${e.className} ${e.textContent.slice(0, 30)}`);
      return { left: [...new Set(left)], cut };
    }, code === "zh");
    t.ok(`${label}: semua diterjemahkan ${r.left.join(" | ")}`, !r.left.length);
    t.ok(`${label}: tidak terpotong ${r.cut.join(" | ")}`, !r.cut.length);
  };
  const main = () => t.p.locator("main");
  await t.p.locator(".lang-pick select").selectOption(code);
  await check("beranda putus");
  await reload(t);
  await t.p.waitForTimeout(400);
  t.ok("bahasa diingat setelah dimuat ulang", (await t.p.evaluate(() => document.documentElement.lang)) === tag && await t.p.locator("body").isVisible());
  await t.go("koleksi"); await t.p.waitForTimeout(150); await check("koleksi kosong");
  await t.go("sensor"); await t.p.waitForTimeout(150); await check("sensor putus");
  await t.p.locator(".sensor-off button").first().click();
  await t.p.locator(".sensor-stage").waitFor();
  await t.p.waitForTimeout(1600);
  await check("sensor"); await t.shot(`${code}-sensor`);
  await t.go("beranda"); await t.p.waitForTimeout(200); await check("beranda");
  t.ok("angka dan tanggal mengikuti bahasa", (await main().innerText()).includes(sample));
  await t.shot(`${code}-beranda`);
  await t.p.setViewportSize({ width: 390, height: 844 }); await t.p.waitForTimeout(150); await check("beranda 390"); await t.shot(`${code}-390`);
  await t.p.setViewportSize({ width: 1366, height: 720 });
  await t.go("pengaturan"); await t.p.waitForTimeout(150); await eachTab(t, async (n) => { await check(`pengaturan tab ${n}`); await t.shot(`${code}-pengaturan-${n}`); });
  await t.go("dataset"); await t.p.waitForTimeout(150); await check("dataset");
  await t.p.locator(".samples tbody tr").nth(1).click(); await t.p.waitForTimeout(150); await check("detail sampel"); await t.shot(`${code}-detail`);
  await t.p.keyboard.press("Escape");
  await t.go("beranda");
  await t.p.locator(".hero button").first().click();
  await t.p.locator(".scan").waitFor(); await t.p.waitForTimeout(150); await check("pindai"); await t.shot(`${code}-pindai`);
  await t.enter();
  await t.p.locator(".hasil").waitFor(); await check("hasil pindai");
  await t.enter();
  await t.p.locator(".stage").waitFor(); await t.p.keyboard.press("f"); await t.p.waitForTimeout(100); await check("rekam siap");
  await look(t, "merekam"); await t.p.waitForTimeout(300); await check("merekam"); await t.shot(`${code}-rekam`);
  await look(t, "tersimpan"); await check("tersimpan");
  await t.p.keyboard.press("Space"); await look(t, "jeda"); await check("jeda");
  await t.p.locator(".proto button").last().click(); await look(t, "putus"); await check("putus");
  await t.p.keyboard.press("Escape"); await t.p.locator("dialog[open]").waitFor(); await check("dialog berhenti");
  await t.p.locator("dialog[open] button").first().click();
  await t.p.locator(".samples tbody tr").filter({ hasText: "S-0102" }).locator(".row button").first().click();
  await look(t, "jeda");
  await t.p.locator(".proto button").nth(1).click();
  await t.p.locator(".ctl.main").click();
  await t.p.locator(".review").waitFor({ timeout: 30000 }); await check("periksa"); await t.shot(`${code}-periksa`);
  await t.p.locator(".review header button").first().click();
  await t.p.locator(".done-mark").waitFor(); await check("selesai");
};

const skenario = {
  inggris: bahasa("en", "en-US", "28 Dec 10:46"),
  mandarin: bahasa("zh", "zh-CN", "12月28日 10:46"),
  async sensor(t) {
    await t.go("sensor");
    await t.p.waitForTimeout(1700);
    await t.shot("sensor-putus");
    await t.btn("Hubungkan sensor").click();
    await t.p.locator(".sensor-stage").waitFor();
    await t.p.waitForTimeout(1700);
    await t.shot("sensor-diam");
    const forces = async () => (await t.p.locator(".finger-cards strong").allInnerTexts()).map((v) => parseFloat(v.replace(",", ".")));
    const tips = [[0.7, 0.24], [0.4, 0.8], [0.095, 0.95], [-0.215, 0.83]];
    for (let i = 0; i < 4; i++) {
      const [x, y] = await t.p.evaluate(([x, y]) => {
        const b = document.querySelector(".sensor-stage .hand"), r = b.getBoundingClientRect(), v = (n) => parseFloat(b.style.getPropertyValue(n));
        return [r.left + v("--cx") + x * v("--u"), r.top + v("--cy") - y * v("--u")];
      }, tips[i]);
      await t.p.mouse.move(x, y);
      await t.p.mouse.down();
      await t.p.waitForTimeout(500);
      const f = await forces();
      t.ok(`klik jari ${i} hanya menekan jari itu (${f})`, f.every((v, j) => (j === i ? v > 1.5 : v < 1.5)));
      await t.shot(`sensor-tekan-${i}`);
      await t.p.mouse.up();
      await t.p.waitForTimeout(400);
    }
    t.ok("keempat jari terbaca", await t.p.getByText("Keempat jari terbaca. Sensor siap").count());
    const card = t.p.locator(".finger-cards button").nth(1);
    await card.focus();
    await t.p.keyboard.down("Space");
    await t.p.waitForTimeout(400);
    t.ok("kartu jari bisa ditekan lewat keyboard", (await forces())[1] > 1.5);
    await t.p.keyboard.up("Space");
  },
  async rekam(t) {
    await toRecord(t);
    await look(t, "merekam");
    await t.p.waitForTimeout(400);
    await t.shot("rekam");
    await look(t, "tersimpan");
    await t.p.keyboard.press("Space");
    await look(t, "jeda");
    await t.p.keyboard.press("Space");
    await t.p.keyboard.press("f");
    await look(t, "merekam");
    await t.p.waitForTimeout(500);
    await t.shot("rekam-detail");
    await t.p.locator(".proto input").uncheck();
    await look(t, "siap");
    await t.blur();
    const saved = () => t.p.locator(".stage .progress i.ok, .stage .progress i.warn").count();
    const before = await saved();
    await t.p.keyboard.down("t");
    await t.p.waitForTimeout(250);
    await t.p.keyboard.up("t");
    await look(t, "lemah");
    t.ok("sentuhan singkat ditandai", await t.p.getByText("Terlalu singkat").count());
    await t.p.keyboard.press("r");
    await look(t, "siap");
    t.ok("ulangi menghapus sentuhan", (await saved()) === before);
    await t.btn("Cabut sensor").click();
    await look(t, "putus");
    await t.btn("Hubungkan lagi").click();
    await look(t, "siap");
    await t.p.keyboard.press("Escape");
    await t.btn("Simpan dan hentikan").click();
    await t.p.getByText("Belum lengkap", { exact: true }).nth(1).waitFor();
    t.ok("sampel sebagian masuk dataset", await t.p.getByText("S-0105").count());
  },
  async lanjut(t) {
    await t.btn("Lanjutkan").first().click();
    await look(t, "jeda");
    await t.btn("Percepat").click();
    await t.btn("Lanjutkan").click();
    await t.p.getByText("1 sentuhan perlu dicek").waitFor({ timeout: 30000 });
    await t.shot("terang-periksa");
    await t.enter();
    await t.p.getByText("Semua sentuhan sesuai target").waitFor({ timeout: 15000 });
    await t.enter();
    await t.btn("Unggah sekarang").click();
    await t.p.locator("main").getByText("Terunggah", { exact: true }).waitFor();
    await t.btn("Lihat di Dataset").click();
    await t.btn("Lihat").first().click();
    await t.btn("Putar ulang").click();
    await t.p.waitForTimeout(400);
    await t.shot("terang-detail");
    t.ok("ulangi, simpan, unggah, putar ulang", true);
  },
  async tema(t) {
    // Kontras semua teks yang terlihat terhadap latar di belakangnya, minimal 4,5 (teks besar 3).
    const contrast = async (label) => {
      const bad = await t.p.evaluate(() => {
        const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
        const parse = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
        const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3]));
        const lum = (c) => c.slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
        const found = [];
        for (const e of document.querySelectorAll("body *")) {
          if (![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest(":disabled, .sr, script, style, option, .viewfinder")) continue;
          const chain = [];
          for (let x = e; x; x = x.parentElement) chain.unshift(parse(getComputedStyle(x).backgroundColor));
          const bg = chain.reduce((b, a) => over(a, b), [255, 255, 255]);
          const s = getComputedStyle(e), fg = over(parse(e instanceof SVGElement ? s.fill : s.color), bg);
          const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a), ratio = (hi + 0.05) / (lo + 0.05);
          if (ratio < (parseFloat(s.fontSize) >= 24 ? 3 : 4.5)) found.push(`${e.textContent.trim().slice(0, 24)} ${ratio.toFixed(1)}`);
        }
        return [...new Set(found)];
      });
      t.ok(`kontras teks ${label} ${bad.join(" | ")}`, !bad.length);
    };
    const isDark = () => t.p.evaluate(() => document.documentElement.classList.contains("dark"));
    t.ok("awalnya terang", !(await isDark()));
    await t.btn("Ganti ke mode gelap").click();
    t.ok("tombol mengganti ke gelap", await isDark());
    await reload(t);
    t.ok("gelap diingat setelah dimuat ulang", await isDark());
    await t.p.waitForTimeout(400);
    await connect(t);
    for (const v of ["beranda", "sensor", "dataset", "pengaturan"]) { await t.go(v); await t.p.waitForTimeout(250); await contrast(`gelap ${v}`); if (v === "pengaturan") await eachTab(t, async (n) => { await contrast(`gelap pengaturan tab ${n}`); await t.shot(`gelap-pengaturan-${n}`); }); }
    await t.btn("Ganti ke mode terang").click();
    t.ok("tombol mengganti ke terang", !(await isDark()));
    await reload(t);
    t.ok("tema diingat setelah dimuat ulang", !(await isDark()));
    await t.p.waitForTimeout(400);
    await t.p.emulateMedia({ colorScheme: "dark" });
    await t.go("pengaturan");
    await pick(t, "Tema", "Ikuti sistem");
    await t.p.waitForTimeout(100);
    const followed = await isDark();
    await t.p.emulateMedia({ colorScheme: "light" });
    await t.p.waitForTimeout(100);
    t.ok("mengikuti tema sistem", followed && !(await isDark()));
    await pick(t, "Tema", "Terang");
    await t.go("beranda");
    await connect(t);
    for (const v of ["beranda", "sensor", "dataset", "pengaturan"]) {
      await t.go(v);
      await t.p.waitForTimeout(v === "sensor" ? 1700 : 250);
      if (v === "sensor") { await t.p.locator(".finger-cards button").nth(1).focus(); await t.p.keyboard.down("Space"); await t.p.waitForTimeout(400); }
      await contrast(`terang ${v}`);
      await t.shot(`terang-${v}`);
      if (v === "pengaturan") await eachTab(t, (n) => contrast(`terang pengaturan tab ${n}`));
      if (v === "sensor") await t.p.keyboard.up("Space");
    }
    await t.go("beranda");
    await t.btn("Mulai koleksi").click();
    await t.p.locator(".scan").waitFor();
    await t.p.waitForTimeout(300);
    await contrast("terang pindai");
    await t.shot("terang-pindai");
    await t.enter();
    await t.p.getByText("Ini spons?").waitFor();
    await t.enter();
    await t.p.locator(".stage").waitFor();
    await t.p.keyboard.press("f");
    await contrast("terang siap");
    for (const look1 of ["merekam", "tersimpan"]) { await look(t, look1); await t.p.waitForTimeout(250); await contrast(`terang ${look1}`); await t.shot(`terang-${look1}`); }
    await t.btn("Cabut sensor").click();
    await look(t, "putus");
    await t.p.waitForTimeout(250);
    await contrast("terang putus");
  },
  async gagal(t) {
    await connect(t);
    await t.go("pengaturan");
    await tab(t, "Uji coba");
    await t.p.getByText("Gemini tidak terjangkau").click();
    await t.p.getByText("Server tidak terjangkau").last().click();
    await t.go("koleksi");
    await t.btn("Mulai koleksi").click();
    await t.p.locator(".scan").waitFor();
    await t.p.waitForTimeout(150);
    await t.enter();
    await t.p.getByRole("heading", { name: "Gemini tidak dapat" }).waitFor();
    await t.btn("Buka Pengaturan").click();
    await t.p.getByRole("tab").first().waitFor();
    t.ok("dari layar gagal langsung ke tab kunci Gemini", await t.p.getByRole("tab", { name: "Server dan Gemini", selected: true }).isVisible() && await t.p.getByLabel("Kunci API").isVisible());
    await t.go("koleksi");
    await t.btn("Batalkan").click();
    await t.btn("Unggah semua").click();
    await t.p.getByText("Server tidak terjangkau. Data").waitFor();
    t.ok("Gemini dan server gagal ditangani", true);
  },
  async kamera(t) {
    await t.go("pengaturan");
    await tab(t, "Perekaman");
    await t.p.getByRole("combobox", { name: "Kamera" }).click(); await t.p.waitForTimeout(250); await t.shot("pengaturan-daftar"); await t.p.keyboard.press("Escape");
    await pick(t, "Tangan yang memakai sensor", /^Kiri/);
    await t.go("sensor");
    await t.btn("Hubungkan sensor").click();
    await t.p.locator(".sensor-stage").waitFor();
    await t.p.waitForTimeout(1700);
    await t.shot("sensor-kiri");
    await t.btn("Mulai koleksi").click();
    await t.btn("Kamera").click();
    const live = () => t.p.waitForFunction(() => { const v = document.querySelector("video"); return v?.videoWidth > 0 && !v.paused && !document.querySelector(".viewfinder img"); });
    await live();
    await t.btn(/^Pindai/).click();
    await t.p.getByText("Pilih jenis benda").waitFor();
    t.ok("jenis wajib dipilih", await t.btn("Benar, mulai").isDisabled());
    await t.btn("Pindai ulang").click();
    await live();
    t.ok("kamera hidup lagi setelah pindai ulang", true);
  },
  async ukuran(t) {
    const check = async (label) => {
      const over = await t.p.evaluate(() => [".view", ".stage"].map((q) => document.querySelector(q)).filter(Boolean).map((e) => e.scrollWidth - e.clientWidth));
      t.ok(`tidak meluap: ${label}`, over.every((x) => x <= 1));
    };
    await connect(t);
    await t.p.setViewportSize({ width: 1440, height: 812 });
    t.ok("lencana Dataset menunjukkan 2 belum diunggah", (await t.p.locator(".side-badge").innerText()).startsWith("2"));
    const wide = () => t.p.locator('[data-slot="sidebar-container"]').evaluate((e) => e.offsetWidth);
    const before = await wide();
    await t.p.locator(".side-toggle").click();
    await t.p.waitForTimeout(400);
    const slim = await wide();
    await t.shot("menu-kecil");
    await t.p.locator(".side-toggle").click();
    await t.p.waitForTimeout(400);
    t.ok(`menu samping bisa diciutkan dan dibuka (${before}, ${slim})`, slim < 80 && (await wide()) === before);
    await t.p.waitForTimeout(200);
    await t.shot("beranda-1440");
    await t.p.locator(".recent .obj").nth(1).click();
    t.ok("pilih sampel di tabel mengganti grafik", (await t.p.locator(".force-panel header").innerText()).includes("S-0103"));
    const chart = await t.p.locator(".force-chart").boundingBox();
    // Titik ke-7 dari 20, sentuhan yang terlalu lemah di sampel ini.
    await t.p.mouse.move(chart.x + 44 + (chart.width - 58) * (6 / 19), chart.y + chart.height / 2);
    await t.p.waitForTimeout(300);
    const tip = await t.p.locator(".force-chart .recharts-tooltip-wrapper").innerText();
    t.ok(`keterangan grafik sentuhan 7 (${tip.replace(/\s+/g, " ")})`, tip.includes("Sentuhan 7") && tip.includes("0,5 N") && tip.includes("Terlalu lemah"));
    const marks = await t.p.evaluate(() => [document.querySelectorAll(".force-chart .recharts-line-dots .marker, .force-chart .marker").length, document.querySelectorAll(".force-chart .marker.off").length, !!document.querySelector(".force-chart .force-cursor")]);
    t.ok(`grafik punya penanda, penanda kuning, dan garis kursor (${marks})`, marks[0] >= 2 && marks[1] >= 1 && marks[2]);
    const legend = await t.p.locator(".force-chart .recharts-legend-wrapper").innerText();
    t.ok("legenda grafik lengkap", ["Gaya", "Di luar target"].every((x) => legend.includes(x)));
    await t.shot("grafik");
    await t.p.mouse.move(5, 5);
    await t.btn("Ganti ke mode gelap").click();
    await t.p.waitForTimeout(200);
    await t.shot("grafik-gelap");
    await t.btn("Ganti ke mode terang").click();
    const sizes = [[1280, 640], [1024, 700], [390, 844], [1800, 1015], [1920, 1080]];
    for (const [w, h] of sizes) {
      await t.p.setViewportSize({ width: w, height: h });
      for (const v of ["beranda", "sensor", "dataset", "pengaturan"]) {
        await t.go(v);
        await t.p.waitForTimeout(150);
        await check(`${v} ${w}`);
        if (v === "pengaturan") await eachTab(t, async (n) => { await check(`pengaturan tab ${n} ${w}`); await t.shot(`pengaturan-${n}-${w}`); });
        if (v === "dataset") {
          t.ok(`tombol dataset ada di baris saringan, bukan di kepala halaman: ${w}`, (await t.p.locator(".filter-actions").getByRole("button", { name: /Unggah semua|Buka folder/ }).count()) === 2 && !(await t.p.locator("main header").getByText(/Unggah semua|Buka folder/).count()));
          await t.shot(`dataset-${w}`);
          if (w === 1280) {
            await pick(t, "Asal data", "Simulasi");
            t.ok("simulasi: tidak ada saringan atau tombol unggah", !(await t.p.locator(".filters").getByText(/Belum diunggah|Unggah semua/).count()));
            await t.shot("dataset-simulasi");
            await pick(t, "Asal data", "Data asli");
            await t.p.locator(".filter-tabs button").nth(1).click();
            t.ok("saringan belum lengkap menyisakan 1 sampel", (await t.p.locator(".samples tbody tr").count()) === 1);
          }
        }
        if (v === "beranda") {
          t.ok(`teks beranda tidak terpotong: ${w}`, await t.p.evaluate(() => [...document.querySelectorAll(".home b, .home h2, .home dd, .home dt, .panel > header small")].every((e) => e.scrollWidth <= e.clientWidth + 1 || getComputedStyle(e).display === "inline")));
          await t.shot(`beranda-${w}`);
        }
        if (v === "sensor") {
          const s = await t.p.evaluate(() => { const v = document.querySelector(".view"); return { over: v.scrollHeight - v.clientHeight }; });
          t.ok(`cek sensor muat tanpa digulir: ${w} (${s.over})`, w < 1000 || s.over <= 1);
          t.ok(`tombol sensor ada di kotaknya: ${w}`, (await t.p.locator(".sensor-bar button").count()) === 2 && !(await t.p.locator("main header").getByText(/Nol-kan|Mulai koleksi/).count()));
          await t.p.waitForTimeout(1500); await t.shot(`sensor-${w}`); }
      }
    }
    await t.p.setViewportSize({ width: 1366, height: 720 });
    await t.go("beranda");
    await t.btn("Mulai koleksi").click();
    await t.p.locator(".scan").waitFor();
    await t.p.waitForTimeout(150);
    await t.enter();
    await t.p.getByText("Ini spons?").waitFor();
    await t.enter();
    await t.p.locator(".stage").waitFor();
    await t.p.keyboard.press("f");
    for (const [w, h] of sizes) {
      await t.p.setViewportSize({ width: w, height: h });
      await t.p.waitForTimeout(200);
      await check(`rekam ${w}`);
      const cut = await t.p.locator(".detail").evaluate((e) => e.scrollHeight - e.clientHeight);
      t.ok(`panel detail muat tanpa digulir: ${w} (${cut})`, cut <= 1);
      if (w === 1280) { await t.p.waitForTimeout(1800); await t.shot("rekam-1280"); }
    }
  },
};

const browser = await chromium.launch({ channel: "chrome", args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
await Promise.all(Object.entries(skenario).filter(([n]) => !only.length || only.includes(n)).map(async ([name, run]) => {
  const p = await (await browser.newContext({ viewport: { width: 1366, height: 720 } })).newPage();
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  p.on("requestfailed", (r) => errors.push(r.url().slice(0, 100)));
  const blur = () => p.evaluate(() => document.activeElement.blur());
  const t = {
    p, blur,
    btn: (n) => p.getByRole("button", { name: n }),
    go: (v) => p.evaluate((x) => { location.hash = x; }, v),
    enter: async () => { await blur(); await p.keyboard.press("Enter"); },
    shot: (n) => shots && p.screenshot({ path: `${shots}/${n}.png` }),
    ok: (n, v) => { if (!v) failed++; console.log(v ? "lolos" : "GAGAL", `${name}: ${n}`); },
  };
  try {
    await p.goto(lewatHttp.includes(name) ? httpUrl : url);
    await p.waitForTimeout(500);
    await run(t);
  } catch (e) { t.ok(`berhenti: ${e.message.split("\n").slice(0, 3).join(" ")}`, false); }
  t.ok(`tanpa error konsol ${errors.join("; ")}`, !errors.length);
}));
await browser.close();
process.exit(failed ? 1 : 0);
