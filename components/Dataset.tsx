"use client";
import { currentLang, tr, when } from "@/lib/i18n";
import { btn } from "@/lib/btn";
import { ChevronRight, CloudUpload, FolderOpen, Play, RotateCw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { KINDS, QUALITY, TOTAL, doneCount, flagged, isComplete, stepOf, type Mode, type Sample } from "@/lib/model";
import { useApp } from "@/lib/store";
import { Dialog, Progress, Status, TouchChart, TouchGrid, UploadStatus } from "./Bits";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHead } from "./PageHead";
import { ObjectArt } from "./ObjectArt";

type Filter = "semua" | "sebagian" | "belum";
const waiting = (s: Sample) => s.mode === "asli" && isComplete(s) && (s.upload === "belum" || s.upload === "gagal");

export function DatasetView() {
  const { samples, upload, resume, setToast, conn, connect, newSession, session } = useApp();
  const [mode, setMode] = useState<Mode>("asli");
  const [filter, setFilter] = useState<Filter>("semua");
  const [openId, setOpenId] = useState<string | null>(null);
  const inMode = samples.filter((s) => s.mode === mode);
  const tests: Record<Filter, (s: Sample) => boolean> = { semua: () => true, sebagian: (s) => !isComplete(s), belum: waiting };
  const rows = inMode.filter(tests[filter]);
  const pending = inMode.filter(waiting);
  const open = samples.find((s) => s.id === openId) ?? null;
  const busy = conn.status === "menghubungkan";
  const filters: [Filter, string][] = [["semua", tr("Semua")], ["sebagian", tr("Belum lengkap")], ...(mode === "asli" ? [["belum", tr("Belum diunggah")] as [Filter, string]] : [])];
  const inProgress = !!session && session.stage !== "selesai";

  return (
    <>
      <PageHead title={tr("Dataset")} />
      <div className="page">
        <div className="data-card">
        <div className="filters">
          <div className="filter-tabs" role="group" aria-label={tr("Saring sampel")}>
            {filters.map(([f, label]) => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{label} <span>{inMode.filter(tests[f]).length}</span></button>)}
          </div>
          <div className="filter-actions">
            <Select value={mode} onValueChange={(m) => { setMode(m as Mode); setFilter("semua"); }}>
              <SelectTrigger className="h-9 w-auto min-w-32 font-medium" aria-label={tr("Asal data")}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="asli">{tr("Data asli")}</SelectItem>
                <SelectItem value="simulasi">{tr("Simulasi")}</SelectItem>
              </SelectContent>
            </Select>
            <button className={btn("small")} aria-label={tr("Buka folder")} title={tr("Buka folder")} onClick={() => setToast(tr("Di aplikasi asli, folder dataset terbuka di Explorer."))}><FolderOpen aria-hidden /> <span className="folder-text">{tr("Buka folder")}</span></button>
            {pending.length > 0 && <button className={btn("primary small")} onClick={() => upload(pending.map((s) => s.id))}><CloudUpload aria-hidden /> {tr("Unggah semua ({0})", pending.length)}</button>}
          </div>
        </div>
        {rows.length === 0 ? (
          <div className="empty-box"><p>{inMode.length ? tr("Tidak ada sampel di saringan ini.") : tr("Belum ada sampel.")}</p>
            {inMode.length ? <button className={btn()} onClick={() => setFilter("semua")}>{tr("Tampilkan semua")}</button> : <button className={btn()} disabled={busy || inProgress} onClick={() => connect(mode, () => newSession(mode))}>{tr("Rekam sampel pertama")}</button>}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="samples">
              <thead><tr><th>{tr("Benda")}</th><th>{tr("Sentuhan")}</th><th>{tr("Hasil")}</th><th>{tr("Penyimpanan")}</th><th>{tr("Direkam")}</th><th><span className="sr">{tr("Tindakan")}</span></th></tr></thead>
              <tbody>
                {rows.map((s) => {
                  const weak = flagged(s.touches).length;
                  return (
                    <tr key={s.id} onClick={() => setOpenId(s.id)}>
                      <td><div className="obj"><ObjectArt kind={s.kind} solid className="thumb" /><div><b>{tr(KINDS[s.kind])}</b><small>{s.id}</small></div></div></td>
                      <td><b className="tn">{tr("{0} dari {1}", doneCount(s.touches), TOTAL)}</b><Progress touches={s.touches} /></td>
                      <td>{!isComplete(s) ? <Status tone="warn">{tr("Belum lengkap")}</Status> : weak ? <Status tone="warn">{tr("{0} di luar target", weak)}</Status> : <Status tone="ok">{tr("Sesuai target")}</Status>}</td>
                      <td><UploadStatus upload={s.upload} simulated={s.mode === "simulasi"} /></td>
                      <td>{when(s.time)}<small>{s.operator}</small></td>
                      <td onClick={(e) => e.stopPropagation()}><div className="row end">
                        {!isComplete(s) && <button className={btn("small")} disabled={busy || inProgress} aria-label={tr("Lanjutkan {0} {1}", tr(KINDS[s.kind]), s.id)} title={inProgress ? tr("Selesaikan sampel yang sedang direkam dulu") : tr("Lanjutkan")} onClick={() => resume(s)}><RotateCw aria-hidden /></button>}
                        {waiting(s) && <button className={btn("small")} aria-label={tr(s.upload === "gagal" ? "Coba unggah lagi {0} {1}" : "Unggah {0} {1}", tr(KINDS[s.kind]), s.id)} title={s.upload === "gagal" ? tr("Coba unggah lagi") : tr("Unggah")} onClick={() => upload([s.id])}><CloudUpload aria-hidden /></button>}
                        <button className={btn("small ghost")} aria-label={tr("Lihat {0} {1}", tr(KINDS[s.kind]), s.id)} title={tr("Lihat")} onClick={() => setOpenId(s.id)}><ChevronRight aria-hidden /></button>
                      </div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        </div>
      </div>
      <Dialog open={!!open} onClose={() => setOpenId(null)} title={open ? `${tr(KINDS[open.kind])}, ${open.id}` : ""} className="drawer">
        {open && <Detail key={open.id} sample={open} onClose={() => setOpenId(null)} />}
      </Dialog>
    </>
  );
}

function Detail({ sample, onClose }: { sample: Sample; onClose: () => void }) {
  const [sel, setSel] = useState(flagged(sample.touches)[0] ?? 0);
  const [head, setHead] = useState<number | undefined>();
  const [run, setRun] = useState(0);
  const t = sample.touches[sel];

  useEffect(() => {
    if (!run || !t) return;
    const t0 = performance.now();
    let id = requestAnimationFrame(function tick(now) {
      const p = Math.max(0, (now - t0) / 1000 / t.dur);
      setHead(p < 1 ? p : undefined);
      if (p < 1) id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [run, t]);

  return (
    <>
      <button className={`${btn("ghost")} close`} aria-label={tr("Tutup")} onClick={onClose}><X size={20} aria-hidden /></button>
      <p>{tr("{0}, operator {1}.", when(sample.time), sample.operator)} <UploadStatus upload={sample.upload} simulated={sample.mode === "simulasi"} /></p>
      {t && (
        <div className="replay">
          <div><h3>{tr("Sentuhan {0}: {1}", sel + 1, tr(stepOf(sel).title))}</h3><p>{tr(QUALITY[t.q].label)}{currentLang() === "zh" ? "。" : ". "}{t.q === "ok" ? tr(QUALITY.ok.advice) : ""}</p>
            <button className={btn()} onClick={() => setRun((r) => r + 1)}><Play size={16} aria-hidden /> {tr("Putar ulang")}</button></div>
          <TouchChart index={sel} touch={t} head={head} />
        </div>
      )}
      <TouchGrid touches={sample.touches} selected={sel} onSelect={(i) => { setSel(i); setRun(0); setHead(undefined); }} />
    </>
  );
}
