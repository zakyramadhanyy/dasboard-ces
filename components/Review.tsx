"use client";
import { tr } from "@/lib/i18n";
import { btn } from "@/lib/btn";
import { Check, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { KINDS, QUALITY, flagged, num, range, roundOf, stepOf, type Kind } from "@/lib/model";
import { useApp } from "@/lib/store";
import { TouchChart, TouchGrid } from "./Bits";
import { ObjectArt } from "./ObjectArt";

export function Review() {
  const { session, setSession, saveSession } = useApp();
  const s = session!;
  const weak = flagged(s.touches);
  const [sel, setSel] = useState(weak[0] ?? 0);
  const t = s.touches[sel]!;
  const redo = (queue: number[]) => setSession({ ...s, stage: "rekam", queue, pos: 0, redo: true, paused: false });
  const save = () => { saveSession(s); setSession({ ...s, stage: "selesai" }); };
  const main = () => (weak.length ? redo(weak) : save());

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Enter" && !e.repeat && !(e.target as HTMLElement).closest("button")) main(); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  return (
    <div className="review">
      <header>
        <div>
          <h1>{weak.length ? tr("{0} sentuhan perlu dicek", weak.length) : tr("Semua sentuhan sesuai target")}</h1>
          <p>{tr("{0}, 20 sentuhan terekam.", tr(KINDS[s.kind as Kind]))} {weak.length ? tr("Ulangi yang ditandai, atau simpan apa adanya.") : tr("Sampel siap disimpan.")}</p>
        </div>
        <div className="row">
          {weak.length > 0 && <button className={btn("big")} onClick={save}>{tr("Simpan apa adanya")}</button>}
          <button className={btn("primary big")} onClick={main}>{weak.length ? <><RotateCcw size={18} aria-hidden /> {tr("Ulangi {0} sentuhan", weak.length)}</> : <><Check size={18} aria-hidden /> {tr("Simpan sampel")}</>} <kbd>Enter</kbd></button>
        </div>
      </header>
      <div className="review-body">
        <TouchGrid touches={s.touches} selected={sel} onSelect={setSel} />
        <section className="inspect" aria-live="polite">
          <h2>{tr("Sentuhan {0}: {1}", sel + 1, tr(stepOf(sel).title))}</h2>
          <p>{tr("Putaran {0}. Target {1}.", roundOf(sel), range(stepOf(sel)))}</p>
          <ObjectArt kind={s.kind as Kind} active={sel} />
          <TouchChart index={sel} touch={t} />
          <p className={t.q === "ok" ? "" : "warn-text"}><b>{tr(QUALITY[t.q].label)}, {num(t.force)} N.</b> {tr(QUALITY[t.q].advice)}</p>
          <button className={btn()} onClick={() => redo([sel])}><RotateCcw size={16} aria-hidden /> {tr("Ulangi sentuhan ini")}</button>
        </section>
      </div>
    </div>
  );
}
