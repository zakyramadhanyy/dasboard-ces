"use client";
import { tr } from "@/lib/i18n";
import { btn } from "@/lib/btn";
import { Check, Eye, EyeOff, Link2, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";
import { KINDS } from "@/lib/model";
import { useApp } from "@/lib/store";
import { UploadStatus } from "./Bits";
import { PageHead } from "./PageHead";
import { ObjectArt } from "./ObjectArt";
import { Record } from "./Record";
import { Review } from "./Review";
import { Scan } from "./Scan";

const STAGES = [["pindai", "Pindai"], ["rekam", "Rekam"], ["periksa", "Periksa"]] as const;

export function Collect() {
  const { session, conn, connect, newSession, settings, set } = useApp();
  const [focus, setFocus] = useState(settings.focus !== "mati");
  const blur = () => (document.activeElement as HTMLElement | null)?.blur();
  if (!session) {
    const on = conn.status === "on";
    const busy = conn.status === "menghubungkan";
    return (
      <>
        <PageHead title={tr("Koleksi")} />
        <div className="page center">
          <ObjectArt kind="spons" />
          <h2>{on ? tr("Siap memulai sampel baru") : tr("Sensor belum terhubung")}</h2>
          <p>{on ? tr("Letakkan roti atau spons di depan kamera.") : tr("Hubungkan sensor, atau coba alurnya dengan simulasi.")}</p>
          <div className="row">
            {on ? <button className={btn("primary big")} onClick={() => newSession(conn.mode)}><Play size={18} aria-hidden /> {tr("Mulai koleksi")}</button> : (
              <>
                <button className={btn("primary big")} disabled={busy} onClick={() => connect("asli", () => newSession("asli"))}><Link2 size={18} aria-hidden /> {busy ? tr("Menghubungkan…") : tr("Hubungkan dan mulai")}</button>
                <button className={btn()} disabled={busy} onClick={() => connect("simulasi", () => newSession("simulasi"))}>{tr("Coba tanpa sensor")}</button>
              </>
            )}
          </div>
        </div>
      </>
    );
  }
  if (session.stage === "selesai") return <Done />;
  return (
    <>
    <PageHead title={
      <ol className="stages" aria-label={tr("Tahap koleksi")}>
        {STAGES.map(([id, label]) => <li key={id} aria-current={session.stage === id ? "step" : undefined}>{tr(label)}</li>)}
      </ol>
    }>
      {session.stage === "rekam" && (
        <>
          <button className={btn("small")} aria-pressed={settings.voice} onClick={(e) => { set({ voice: !settings.voice }); if (e.detail) blur(); }}>{settings.voice ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />} {tr("Suara")} <kbd>S</kbd></button>
          <button className={btn("small")} aria-pressed={focus} onClick={(e) => { setFocus(!focus); if (e.detail) blur(); }}>{focus ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {tr("Mode fokus")} <kbd>F</kbd></button>
        </>
      )}
    </PageHead>
    <div className="collect">
      {session.stage === "pindai" && <Scan key={session.id} />}
      {session.stage === "rekam" && <Record key={session.id + session.redo + session.queue.join()} focus={focus} setFocus={setFocus} />}
      {session.stage === "periksa" && <Review />}
    </div>
    </>
  );
}

function Done() {
  const { session, samples, newSession, setSession, upload, go, conn, connect } = useApp();
  const sample = samples.find((s) => s.id === session?.id);
  const mode = session!.mode;
  const next = () => (conn.status === "on" && conn.mode === mode ? newSession(mode) : connect(mode, () => newSession(mode)));
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key.toLowerCase() === "n" && !e.repeat && !e.metaKey && !e.ctrlKey) next(); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  if (!sample) return null;
  return (
    <>
    <PageHead title={tr("Koleksi")} />
    <div className="page center">
      <span className="done-mark"><Check size={34} aria-hidden /></span>
      <h1>{tr("Sampel {0} tersimpan", tr(KINDS[sample.kind]).toLowerCase())}</h1>
      <p>{tr("20 sentuhan ada di laptop dengan nomor {0}.", sample.id)}</p>
      <UploadStatus upload={sample.upload} simulated={sample.mode === "simulasi"} />
      <div className="row">
        <button className={btn("primary big")} onClick={next}><Play size={18} aria-hidden /> {tr("Sampel berikutnya")} <kbd>N</kbd></button>
        {sample.mode === "asli" && (sample.upload === "belum" || sample.upload === "gagal") && <button className={btn()} onClick={() => upload([sample.id])}>{sample.upload === "gagal" ? tr("Coba unggah lagi") : tr("Unggah sekarang")}</button>}
        <button className={btn("ghost")} onClick={() => { setSession(null); go("dataset"); }}>{tr("Lihat di Dataset")}</button>
      </div>
    </div>
    </>
  );
}
