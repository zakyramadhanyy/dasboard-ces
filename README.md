# GerakYuk Taktil: prototipe UI dan UX

Prototipe antarmuka untuk aplikasi dataset taktil. Sensor, Gemini, dan server ditiru; tidak ada data yang dikirim dan data hilang saat halaman dimuat ulang.

## Mencoba

Buka `index.html` di Chrome atau Edge, tanpa server. Berkas ini hasil build, jadi ubah kodenya di `app/`, `components/`, dan `lib/`.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # membuat ulang index.html
npm test         # menguji alur di Chrome terhadap index.html
```

## Struktur

| Lokasi | Isi |
|---|---|
| `lib/model.ts` | Langkah, target gaya dan durasi (masih angka contoh), penilaian sentuhan, data awal |
| `lib/i18n.ts` | Kamus Indonesia, Inggris, dan Mandarin. Teks baru ditulis `tr("…")` dan wajib punya terjemahan, kalau tidak build gagal |
| `lib/store.tsx` | Keadaan aplikasi serta tiruan sambungan sensor dan unggahan |
| `components/Record.tsx` | Layar rekam dan mesin sentuhan tiruan |
| `components/` lainnya | Satu berkas per layar, ditambah `Bits.tsx`, `ObjectArt.tsx`, dan `ParticleHand.tsx` (tangan partikel WebGL; bentuknya di `lib/hand-shape.ts`) |
| `components/ui/` | Komponen shadcn/ui (dipasang lewat CLI) |
| `app/globals.css` | Token tema terang (`:root`) dan gelap (`.dark`), serta gaya layar koleksi |
| `scripts/buat-index.mjs` | Menggabungkan hasil build menjadi satu `index.html` |
# dasboard-ces
