"use client";
import { LANGS, tr, when, type Lang } from "@/lib/i18n";
import { btn } from "@/lib/btn";
import { LogIn, LogOut, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useApp, type Settings, type SettingsTab, type Theme } from "@/lib/store";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHead } from "./PageHead";
import { Dialog, Status, Switch } from "./Bits";

function Group({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return <section className="set-group"><div><h2>{title}</h2><p>{note}</p></div><div className="fields">{children}</div></section>;
}

function Choice({ id, label, value, options, onChange, note }: {
  id: string; label: string; value: string; options: { value: string; label: string; lang?: string }[]; onChange: (v: string) => void; note?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} aria-describedby={note ? `${id}-note` : undefined}><SelectValue /></SelectTrigger>
        <SelectContent>{options.map((o) => <SelectItem key={o.value} value={o.value} lang={o.lang}>{o.label}</SelectItem>)}</SelectContent>
      </Select>
      {note && <small id={`${id}-note`}>{note}</small>}
    </div>
  );
}

export function SettingsView() {
  const { settings, set, setToast, conn, theme, setTheme, lang, setLang, settingsTab, setSettingsTab } = useApp();
  const [key, setKey] = useState("");
  const [server, setServer] = useState(settings.server);
  const [removing, setRemoving] = useState(false);
  const save = (patch: Partial<Settings>) => { set(patch); setToast(tr("Pengaturan tersimpan.")); };
  const validServer = /^https:\/\/[^\s/]+\.[^\s]+$/.test(server);
  const choice = (id: "hand" | "camera" | "port" | "focus", label: string, options: [string, string][], note?: string) => (
    <Choice id={id} label={label} value={settings[id]} note={note} options={options.map(([value, l]) => ({ value, label: l }))}
      onChange={(v) => save({ [id]: v } as Partial<Settings>)} />
  );
  const tabs: [SettingsTab, string][] = [["umum", tr("Umum")], ["perekaman", tr("Perekaman")], ["server", tr("Server dan Gemini")], ["uji", tr("Uji coba")]];

  return (
    <>
      <PageHead title={tr("Pengaturan")} />
      <Tabs className="page settings" value={settingsTab} onValueChange={(v) => setSettingsTab(v as SettingsTab)}>
        <TabsList aria-label={tr("Bagian pengaturan")}>
          {tabs.map(([id, label]) => <TabsTrigger key={id} value={id}>{label}</TabsTrigger>)}
        </TabsList>

        <TabsContent value="umum">
          <Group title={tr("Operator")} note={tr("Akun yang dipakai untuk mengunggah sampel.")}>
            <div className="set-card account">
              <Avatar className="size-12"><AvatarFallback className="bg-sidebar-accent font-semibold text-foreground">{settings.signedIn ? "T" : "?"}</AvatarFallback></Avatar>
              <div><b>{settings.signedIn ? "Test" : tr("Belum masuk")}</b><small>{settings.signedIn ? tr("Masuk sampai {0}", when("27 Jan 2027, 10.44")) : tr("Masuk untuk mengunggah sampel.")}</small></div>
              <button className={btn()} onClick={() => set({ signedIn: !settings.signedIn })}>{settings.signedIn ? <><LogOut size={16} aria-hidden /> {tr("Keluar")}</> : <><LogIn size={16} aria-hidden /> {tr("Masuk")}</>}</button>
            </div>
          </Group>
          <Group title={tr("Tampilan")} note={tr("Diingat di laptop ini.")}>
            <div className="field-pair">
              <Choice id="lang" label={tr("Bahasa")} value={lang} note={tr("Berlaku untuk semua layar dan suara instruksi.")} onChange={(v) => setLang(v as Lang)}
                options={(Object.keys(LANGS) as Lang[]).map((l) => ({ value: l, label: LANGS[l].name, lang: LANGS[l].tag }))} />
              <Choice id="theme" label={tr("Tema")} value={theme} onChange={(v) => setTheme(v as Theme)}
                options={[{ value: "terang", label: tr("Terang") }, { value: "gelap", label: tr("Gelap") }, { value: "sistem", label: tr("Ikuti sistem") }]} />
            </div>
          </Group>
        </TabsContent>

        <TabsContent value="perekaman">
          <Group title={tr("Perangkat")} note={tr("Dipakai saat sensor dihubungkan berikutnya.")}>
            <div className="field-pair">
              {choice("hand", tr("Tangan yang memakai sensor"), [["kanan", tr("Kanan (tombol di sisi kiri)")], ["kiri", tr("Kiri (tombol di sisi kanan)")]])}
              {choice("camera", tr("Kamera"), [["auto", tr("Otomatis (kamera laptop atau USB)")], ["laptop", tr("Kamera laptop")], ["usb", tr("Kamera USB")]])}
              {choice("port", tr("Port sensor"), [["auto", tr("Deteksi otomatis")], ["COM3", "COM3"], ["COM4", "COM4"]], conn.status === "on" ? tr("Putuskan sensor dulu agar port baru dipakai.") : undefined)}
            </div>
          </Group>
          <Group title={tr("Saat merekam")} note={tr("Perekaman sensor dan foto selalu lengkap di semua mode.")}>
            <div className="field-pair">
              {choice("focus", tr("Mode fokus"), [["auto", tr("Otomatis bila laptop lambat")], ["selalu", tr("Selalu nyala")], ["mati", tr("Mati, tampilkan detail sensor")]], tr("Menyembunyikan kamera, peta tekanan, dan grafik."))}
            </div>
            <div className="set-card">
              <Switch label={tr("Suara instruksi")} note={tr("Membacakan tiap langkah.")} checked={settings.voice} onChange={(v) => save({ voice: v })} />
              <Switch label={tr("Bunyi penanda")} note={tr("Berbunyi saat rekaman mulai dan tersimpan.")} checked={settings.beep} onChange={(v) => save({ beep: v })} />
            </div>
          </Group>
        </TabsContent>

        <TabsContent value="server">
          <Group title={tr("Server")} note={tr("Sampel selalu disimpan di laptop lebih dulu.")}>
            <div className="field">
              <label htmlFor="server">{tr("Alamat server")}</label>
              <input id="server" type="url" value={server} aria-invalid={!validServer} aria-describedby="server-note" onChange={(e) => setServer(e.target.value)}
                onBlur={() => { if (validServer && server !== settings.server) save({ server }); }} />
              <small id="server-note" className={validServer ? "" : "bad-text"}>{validServer ? tr("Harus memakai https.") : tr("Alamat belum benar. Contoh: https://be.gerakyuk.com")}</small>
            </div>
            <div className="set-card">
              <Switch label={tr("Unggah otomatis")} note={settings.autoUpload ? tr("Sampel lengkap langsung dikirim ke server.") : tr("Sampel hanya ada di laptop sampai Anda mengunggahnya.")} checked={settings.autoUpload} onChange={(v) => save({ autoUpload: v })} />
            </div>
          </Group>
          <Group title={tr("Kunci Gemini")} note={tr("Dipakai untuk mengenali benda. Terenkripsi di laptop dan tidak bisa dilihat lagi.")}>
            <form className="field" onSubmit={(e) => { e.preventDefault(); if (key.trim()) { setKey(""); save({ geminiKey: true }); } }}>
              <label htmlFor="key">{tr("Kunci API")} {settings.geminiKey ? <Status tone="ok">{tr("Tersimpan")}</Status> : <Status tone="bad">{tr("Belum ada")}</Status>}</label>
              <div className="row nowrap">
                <input id="key" type="password" autoComplete="off" value={key} placeholder={settings.geminiKey ? tr("Tempel kunci baru untuk mengganti") : tr("Tempel kunci di sini")} onChange={(e) => setKey(e.target.value)} />
                <button className={btn()} disabled={!key.trim()}>{settings.geminiKey ? tr("Ganti") : tr("Simpan")}</button>
              </div>
              <small>{tr("Di prototipe ini, isi kolom tidak disimpan. Jangan tempel kunci asli.")}</small>
            </form>
            {settings.geminiKey && (
              <div className="set-card account">
                <div><b>{tr("Hapus kunci")}</b><small>{tr("Data asli tidak bisa direkam sampai kunci baru ditambahkan.")}</small></div>
                <button className={btn("danger")} onClick={() => setRemoving(true)}><Trash2 size={16} aria-hidden /> {tr("Hapus kunci")}</button>
              </div>
            )}
          </Group>
        </TabsContent>

        <TabsContent value="uji">
          <Group title={tr("Uji kondisi gagal")} note={tr("Khusus prototipe, tidak ada di aplikasi asli.")}>
            <div className="set-card">
              <Switch label={tr("Server tidak terjangkau")} checked={settings.serverDown} onChange={(v) => set({ serverDown: v })} />
              <Switch label={tr("Gemini tidak terjangkau")} checked={settings.geminiDown} onChange={(v) => set({ geminiDown: v })} />
            </div>
          </Group>
        </TabsContent>
      </Tabs>
      <Dialog open={removing} onClose={() => setRemoving(false)} title={tr("Hapus kunci Gemini?")}>
        <p>{tr("Data asli tidak bisa direkam sampai kunci baru ditambahkan.")}</p>
        <div className="row end">
          <button className={btn()} autoFocus onClick={() => setRemoving(false)}>{tr("Batal")}</button>
          <button className={btn("danger")} onClick={() => { setRemoving(false); save({ geminiKey: false }); }}>{tr("Hapus kunci")}</button>
        </div>
      </Dialog>
    </>
  );
}
