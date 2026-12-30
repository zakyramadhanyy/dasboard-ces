"use client";
import { tr } from "@/lib/i18n";
import { btn } from "@/lib/btn";
import { Crosshair, Info, Link2, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FINGERS, num } from "@/lib/model";
import { useApp } from "@/lib/store";
import { PageHead } from "./PageHead";
import { ParticleHand } from "./ParticleHand";
import { Status } from "./Bits";

const NONE = [0, 0, 0, 0];
const NOT_SEEN = [false, false, false, false];

export function SensorCheck() {
  const { conn, connect, newSession, session, go, setToast, settings } = useApp();
  const [held, setHeld] = useState<number | null>(null);
  const [force, setForce] = useState([0, 0, 0, 0]);
  const [seen, setSeen] = useState([false, false, false, false]);
  const heldRef = useRef<number | null>(null);
  const on = conn.status === "on";
  const busy = conn.status === "menghubungkan";

  useEffect(() => { heldRef.current = held; }, [held]);
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setForce((f) => {
      const next = f.map((v, i) => { const n = v + ((heldRef.current === i ? 2.6 : 0) - v) * 0.22; return n < 0.02 ? 0 : n; });
      return next.every((v, i) => v === f[i]) ? f : next;
    }), 40);
    const up = () => setHeld(null);
    addEventListener("pointerup", up);
    addEventListener("blur", up);
    return () => { clearInterval(id); removeEventListener("pointerup", up); removeEventListener("blur", up); };
  }, [on]);
  useEffect(() => {
    if (force.some((v, i) => v > 1 && !seen[i])) setSeen(seen.map((s, i) => s || force[i] > 1));
  }, [force, seen]);

  const count = seen.filter(Boolean).length;
  const active = session && session.stage !== "selesai";

  return (
    <>
      <PageHead title={tr("Cek sensor")} />
      <div className="page sensor-page">
        {!on ? (
          <div className="data-card sensor-off">
            <ParticleHand force={NONE} seen={NOT_SEEN} on={false} hand={settings.hand} className="h-72 w-full max-w-md" />
            <h2>{tr("Sensor belum terhubung")}</h2>
            <p>{tr("Pengecekan tersedia setelah sensor atau simulasi terhubung.")}</p>
            <div className="row">
              <button className={btn("primary")} disabled={busy} onClick={() => connect("asli")}><Link2 size={18} aria-hidden /> {busy ? tr("Menghubungkan…") : tr("Hubungkan sensor")}</button>
              <button className={btn()} disabled={busy} onClick={() => connect("simulasi")}>{tr("Coba tanpa sensor")}</button>
            </div>
          </div>
        ) : (
          <div className="data-card sensor-card">
            <div className="sensor-bar">
              <div>
                <p role="status">{count === 4 ? tr("Keempat jari terbaca. Sensor siap dipakai.") : tr("Tekan tiap jari ke meja secara bergantian. {0} dari 4 sudah terbaca.", count)}</p>
                <span className="sensor-steps" aria-hidden>{FINGERS.map((f, i) => <i key={f.name} className={i < count ? "done" : ""} />)}</span>
              </div>
              <div className="filter-actions">
                <button className={btn("small")} onClick={() => { setForce([0, 0, 0, 0]); setToast(tr("Sensor sudah dinolkan.")); }}><Crosshair aria-hidden /> {tr("Nol-kan sensor")}</button>
                <button className={btn(count === 4 ? "primary small" : "small")} onClick={() => (active ? go("koleksi") : newSession(conn.mode))}><Play aria-hidden /> {active ? tr("Lanjutkan koleksi") : tr("Mulai koleksi")}</button>
              </div>
            </div>
            <div className="sensor-stage">
              <ParticleHand force={force} seen={seen} hand={settings.hand} labels onPress={setHeld} />
              <div className="finger-cards">
                {FINGERS.map((f, i) => (
                  <button key={f.name} className={seen[i] ? "seen" : ""} onPointerDown={() => setHeld(i)}
                    onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") setHeld(i); }} onKeyUp={() => setHeld(null)} onBlur={() => setHeld((h) => (h === i ? null : h))}>
                    <span><b><i className="finger-dot" style={{ background: f.color }} aria-hidden />{tr(f.name)}</b>{seen[i] ? <Status tone="ok">{tr("Terbaca")}</Status> : <Status tone="mute">{tr("Belum dicoba")}</Status>}</span>
                    <strong>{num(force[i], 2)} <small>N</small></strong>
                    <i className="meter" aria-hidden><i style={{ transform: `scaleX(${Math.min(1, force[i] / 4)})`, background: f.color }} /></i>
                  </button>
                ))}
              </div>
            </div>
            <p className="proto-note"><Info size={16} aria-hidden /> {tr("Di prototipe ini, tahan klik pada jari atau kartunya untuk meniru tekanan.")}</p>
          </div>
        )}
      </div>
    </>
  );
}
