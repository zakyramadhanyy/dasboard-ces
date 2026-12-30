"use client";
import { tr } from "@/lib/i18n";
import { btn } from "@/lib/btn";
import { Crosshair, Pause, Play, RotateCcw, Unplug, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  FINGERS, GAUGE_MAX, KINDS, MIN_DUR, QUALITY, ROUNDS, STEPS_PER_ROUND, bell, doneCount, judge, num, range, roundOf, stepOf, type Kind, type Touch,
} from "@/lib/model";
import { beep, hush, speak } from "@/lib/sound";
import { useApp } from "@/lib/store";
import { Dialog, Progress } from "./Bits";
import { ParticleHand } from "./ParticleHand";
import { ObjectArt } from "./ObjectArt";

const TICK = 40;
type Phase = "siap" | "merekam" | "tersimpan";
type Engine = {
  phase: Phase; t: number; force: number; peak: number; dur: number; curve: number[];
  held: boolean; manual: boolean; last: Touch | null; history: number[];
};

const fresh = (): Engine => ({ phase: "siap", t: 0, force: 0, peak: 0, dur: 1, curve: [], held: false, manual: false, last: null, history: [] });

export function Record({ focus, setFocus }: { focus: boolean; setFocus: (v: boolean) => void }) {
  const { session, setSession, saveSession, settings, set, conn, connect, breakSensor, go, setToast, lang } = useApp();
  const [ui, setUi] = useState<Engine>(fresh);
  const [auto, setAuto] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const engine = useRef<Engine>(null!);
  engine.current ??= fresh();

  const s = session!;
  const index = s.queue[Math.min(s.pos, s.queue.length - 1)];
  const step = stepOf(index);
  const broken = conn.status !== "on";
  const halted = s.paused || broken || confirming;
  const live = useRef({ s, index, auto, speed, halted, settings });
  useEffect(() => { live.current = { s, index, auto, speed, halted, settings }; });

  useEffect(() => {
    const id = setInterval(() => {
      const e = engine.current;
      const { s, index, auto, speed, halted, settings } = live.current;
      if (halted) {
        if (e.phase === "merekam") Object.assign(e, { phase: "siap", curve: [] });
        if (e.force || e.t) { e.t = 0; e.force = 0; setUi({ ...e }); }
        return;
      }
      const dt = (TICK / 1000) * speed;
      const step = stepOf(index);
      e.t += dt;
      if (e.phase === "siap") {
        e.force = 0;
        if (e.held || (auto && e.t > 1.8)) {
          const weak = !s.redo && (index === 5 || index === 14);
          e.manual = e.held;
          e.peak = weak ? step.min * 0.6 : step.min + (step.max - step.min) * (0.25 + Math.random() * 0.5);
          e.dur = 0.9 + Math.random() * 0.3;
          e.phase = "merekam"; e.t = 0; e.curve = [0];
          if (settings.beep) beep(660);
        }
      } else if (e.phase === "merekam") {
        const top = step.gesture === "geser" ? 2.3 : 4.2;
        e.force = e.manual ? top * (1 - Math.exp(-e.t / 0.9)) : e.peak * bell(e.t / e.dur);
        if (e.manual ? e.held : e.t < e.dur) e.curve.push(e.force);
        else {
          const force = Math.max(...e.curve);
          const dur = e.manual ? e.t : e.dur;
          const touch: Touch = { force, dur, curve: [...e.curve, 0], q: judge(index, force, dur) };
          e.last = touch; e.phase = "tersimpan"; e.t = 0; e.force = 0;
          if (settings.beep) beep(touch.q === "ok" ? 880 : 330);
          setSession((x) => x && { ...x, touches: x.touches.map((v, i) => (i === index ? touch : v)) });
        }
      } else if (e.t > (e.last?.q === "ok" ? 0.9 : 1.8)) {
        e.phase = "siap"; e.t = 0;
        const end = s.pos + 1 >= s.queue.length;
        // Geser penunjuk sekarang juga supaya detak berikutnya tidak memakai indeks lama.
        live.current = { ...live.current, index: s.queue[s.pos + 1] ?? index, s: { ...s, pos: s.pos + 1 }, halted: end };
        setSession((x) => x && (end ? { ...x, stage: "periksa" } : { ...x, pos: s.pos + 1 }));
      }
      e.history.push(e.force);
      if (e.history.length > 180) e.history.shift();
      setUi({ ...e });
    }, TICK);
    return () => { clearInterval(id); hush(); };
  }, [setSession]);

  useEffect(() => {
    if (settings.voice && speed === 1 && !halted) speak(tr(step.title));
    else hush();
  }, [index, settings.voice, speed, halted, step.title, lang]);

  const togglePause = () => { if (!broken) setSession((x) => x && { ...x, paused: !x.paused }); };
  const canRepeat = s.pos > 0 || ui.phase === "tersimpan";
  const repeatAt = ui.phase === "tersimpan" ? s.pos : s.pos - 1;
  const repeat = () => {
    if (!canRepeat) return;
    const at = repeatAt;
    Object.assign(engine.current, { phase: "siap", t: 0, force: 0, curve: [] });
    setSession((x) => x && { ...x, pos: at, touches: x.touches.map((v, i) => (i === x.queue[at] ? null : v)) });
  };
  const zero = () => {
    if (broken || ui.phase === "merekam") return;
    Object.assign(engine.current, { phase: ui.phase, history: [], force: 0 });
    setToast(tr("Sensor sudah dinolkan."));
  };
  const stop = () => {
    const n = doneCount(s.touches);
    if (n) saveSession(s);
    setSession(null);
    go(n ? "dataset" : "beranda");
  };
  const hold = (v: boolean) => { engine.current.held = v; };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (confirming || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("select, input")) return;
      const k = e.key.toLowerCase();
      if (k === " ") { if (!el.closest("button")) { e.preventDefault(); togglePause(); } }
      else if (k === "r") repeat();
      else if (k === "z") zero();
      else if (k === "f") setFocus(!focus);
      else if (k === "s") set({ voice: !settings.voice });
      else if (k === "t") hold(true);
      else if (k === "escape") { e.preventDefault(); setConfirming(true); }
    };
    const up = (e: KeyboardEvent) => { if (e.key.toLowerCase() === "t") hold(false); };
    const away = () => hold(false);
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("pointerup", away);
    addEventListener("blur", away);
    return () => {
      removeEventListener("keydown", down); removeEventListener("keyup", up);
      removeEventListener("pointerup", away); removeEventListener("blur", away);
    };
  });

  const weakSave = ui.phase === "tersimpan" && ui.last && ui.last.q !== "ok";
  const look = broken ? "putus" : s.paused ? "jeda" : weakSave ? "lemah" : ui.phase;
  const statusText = broken ? tr("Sensor terputus") : s.paused ? tr("Dijeda")
    : ui.phase === "merekam" ? tr("Merekam {0} detik", num(ui.t))
    : ui.phase === "tersimpan" ? (weakSave ? tr(QUALITY[ui.last!.q].label) : tr("Tersimpan")) : tr("Siap, silakan sentuh");
  const hint = broken ? tr("Periksa kabel USB. Sentuhan yang sudah tersimpan tetap aman.")
    : s.paused ? tr("Tekan Lanjutkan saat tangan sudah siap.")
    : ui.phase === "tersimpan" ? (weakSave ? `${tr(QUALITY[ui.last!.q].advice)} ${tr("Tekan R untuk mengulang.")}` : tr("Angkat jari dan bersiap untuk langkah berikutnya."))
    : tr(step.hint);
  const firstOfRound = index - (index % STEPS_PER_ROUND);
  const doneZones = Array.from({ length: index - firstOfRound }, (_, i) => firstOfRound + i).filter((i) => s.touches[i]);
  const shown = ui.phase === "tersimpan" ? ui.last!.force : ui.force;

  return (
    <div className={`record ${settings.hand === "kiri" ? "left-hand" : ""} ${focus ? "" : "detailed"}`}
      onClick={(e) => { if (e.detail > 0) (document.activeElement as HTMLElement)?.blur(); }}>
      <div className="controls">
        {broken ? (
          <button className="ctl main" disabled={conn.status === "menghubungkan"} onClick={() => connect(s.mode)}><Unplug aria-hidden />{conn.status === "menghubungkan" ? tr("Menghubungkan…") : tr("Hubungkan lagi")}</button>
        ) : (
          <button className="ctl main" onClick={togglePause}>{s.paused ? <Play aria-hidden /> : <Pause aria-hidden />}{s.paused ? tr("Lanjutkan") : tr("Jeda")}<kbd>{tr("Spasi")}</kbd></button>
        )}
        <button className="ctl" disabled={!canRepeat} onClick={repeat}><RotateCcw aria-hidden />{canRepeat ? tr("Ulangi sentuhan {0}", s.queue[repeatAt] + 1) : tr("Ulangi terakhir")}<kbd>R</kbd></button>
        <button className="ctl" disabled={broken || ui.phase === "merekam"} onClick={zero}><Crosshair aria-hidden />{tr("Nol-kan sensor")}<kbd>Z</kbd></button>
        <button className="ctl stop" onClick={() => setConfirming(true)}><X aria-hidden />{tr("Hentikan")}<kbd>Esc</kbd></button>
      </div>

      <section className="stage" data-look={look}>
        <div className="stage-bar">
          <p className="phase" role="status"><i aria-hidden />{ui.phase === "merekam" && !halted ? <><span aria-hidden>{statusText}</span><span className="sr">{tr("Merekam")}</span></> : statusText}</p>
          <p>{s.redo ? tr("{0}, mengulang {1} dari {2}", tr(KINDS[s.kind as Kind]), s.pos + 1, s.queue.length) : tr("{0}, putaran {1} dari {2}, langkah {3} dari {4}", tr(KINDS[s.kind as Kind]), roundOf(index), ROUNDS, (index % STEPS_PER_ROUND) + 1, STEPS_PER_ROUND)}</p>
        </div>
        <Progress touches={s.touches} current={ui.phase === "tersimpan" ? undefined : index} />

        <div className="stage-mid">
          <div className="say">
            <h1>{tr(step.title)}</h1>
            <p className="hint">{hint}</p>
          </div>
          <ObjectArt kind={s.kind as Kind} active={index} done={doneZones} guide={ui.phase === "tersimpan" ? undefined : step.gesture} className={ui.phase === "merekam" || halted ? "still" : ""}
            force={ui.force} p={ui.phase === "merekam" ? Math.min(1, ui.t / ui.dur) : 0} />
        </div>

        <div className="gauges">
          <div className="gauge">
            <p><span>{tr("Gaya")}</span><b>{num(shown)} N</b><small>{tr("Target {0}", range(step))}</small></p>
            <div className="track"><i className="target" style={{ left: `${(step.min / GAUGE_MAX) * 100}%`, width: `${((step.max - step.min) / GAUGE_MAX) * 100}%` }} /><i className="fill" style={{ transform: `scaleX(${Math.min(1, shown / GAUGE_MAX)})` }} /></div>
          </div>
          <div className="gauge">
            <p><span>{tr("Durasi")}</span><b>{tr("{0} dtk", num(ui.phase === "merekam" ? ui.t : ui.phase === "tersimpan" ? ui.last!.dur : 0))}</b><small>{tr("Minimal {0} dtk", num(MIN_DUR))}</small></p>
            <div className="track"><i className="target" style={{ left: `${(MIN_DUR / 2) * 100}%`, right: 0 }} /><i className="fill" style={{ transform: `scaleX(${Math.min(1, (ui.phase === "merekam" ? ui.t : ui.phase === "tersimpan" ? ui.last!.dur : 0) / 2)})` }} /></div>
          </div>
        </div>
      </section>

      {!focus && (
        <aside className="detail" aria-label={tr("Detail sensor")}>
          <section>
            <h2>{tr("Kamera (contoh)")}</h2>
            <div className="cam"><ObjectArt kind={s.kind as Kind} solid /></div>
          </section>
          <section>
            <h2>{tr("Tekanan tiap jari")}</h2>
            <ParticleHand force={FINGERS.map((f) => ui.force * f.factor)} hand={settings.hand} className="small-hand" />
            <div className="maps">
              {FINGERS.map((f) => <div key={f.name}><b style={{ color: f.color }}>{tr(f.short)}</b><span>{num(ui.force * f.factor, 2)} N</span></div>)}
            </div>
          </section>
          <section>
            <h2>{tr("Beberapa detik terakhir")}</h2>
            <History data={ui.history} />
          </section>
        </aside>
      )}

      <div className="proto">
        <b>{tr("Kontrol prototipe")}</b>
        <label><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> {tr("Sentuh otomatis")}</label>
        <button className={btn("small")} onPointerDown={() => hold(true)} disabled={halted}>{tr("Tahan untuk menyentuh")} <kbd>T</kbd></button>
        <button className={btn("small")} aria-pressed={speed > 1} onClick={() => setSpeed(speed > 1 ? 1 : 5)}>{tr("Percepat 5×")}</button>
        <button className={btn("small")} disabled={broken} onClick={breakSensor}>{tr("Cabut sensor")}</button>
      </div>

      <Dialog open={confirming} onClose={() => setConfirming(false)} title={tr("Hentikan sampel ini?")}>
        <p>{doneCount(s.touches) === s.touches.length ? tr("Semua 20 sentuhan sudah tersimpan, termasuk yang belum sempat diulang.") : doneCount(s.touches) ? tr("{0} dari 20 sentuhan sudah tersimpan. Anda bisa melanjutkannya nanti dari Dataset.", doneCount(s.touches)) : tr("Belum ada sentuhan yang terekam, jadi tidak ada data yang disimpan.")}</p>
        <div className="row end">
          <button className={btn("danger")} onClick={stop}>{doneCount(s.touches) ? tr("Simpan dan hentikan") : tr("Hentikan")}</button>
          <button className={btn("primary")} autoFocus onClick={() => setConfirming(false)}>{tr("Lanjut merekam")}</button>
        </div>
      </Dialog>
    </div>
  );
}

function History({ data }: { data: number[] }) {
  const W = 280, H = 96;
  const y = (v: number) => H - 6 - (v / 4) * (H - 14);
  return (
      <svg className="history" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Grafik gaya empat jari")}>
        {[0, 2, 4].map((v) => <g key={v}><line x1="26" x2={W} y1={y(v)} y2={y(v)} className="gridline" /><text x="20" y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        {FINGERS.map((f) => <polyline key={f.name} fill="none" stroke={f.color} strokeWidth="1.8" points={data.map((v, i) => `${(26 + (i / 180) * (W - 26)).toFixed(1)},${y(v * f.factor).toFixed(1)}`).join(" ")} />)}
      </svg>
  );
}
