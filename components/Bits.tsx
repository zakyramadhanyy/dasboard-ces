"use client";
import { tr } from "@/lib/i18n";
import { useEffect, useRef, type ReactNode } from "react";
import {
  FINGERS, GAUGE_MAX, QUALITY, ROUNDS, STEPS, STEPS_PER_ROUND, num, stepOf, type Touch, type Upload,
} from "@/lib/model";

export function Status({ tone, children }: { tone: "ok" | "warn" | "bad" | "mute"; children: ReactNode }) {
  return <span className={`status ${tone}`}><i aria-hidden />{children}</span>;
}

export function UploadStatus({ upload, simulated }: { upload: Upload; simulated: boolean }) {
  if (simulated) return <Status tone="mute">{tr("Tidak untuk diunggah")}</Status>;
  if (upload === "ok") return <Status tone="ok">{tr("Terunggah")}</Status>;
  if (upload === "proses") return <Status tone="mute">{tr("Mengunggah…")}</Status>;
  if (upload === "gagal") return <Status tone="bad">{tr("Gagal terkirim")}</Status>;
  return <Status tone="warn">{tr("Hanya di laptop")}</Status>;
}

export function Dialog({ open, onClose, title, children, className = "" }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d?.open) d?.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={className} aria-label={title} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open && <div className="dialog-body"><h2>{title}</h2>{children}</div>}
    </dialog>
  );
}

export function Switch({ checked, onChange, label, note }: {
  checked: boolean; onChange: (v: boolean) => void; label: string; note?: string;
}) {
  return (
    <label className="switch">
      <span><b>{label}</b>{note && <small>{note}</small>}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function Progress({ touches, current }: { touches: (Touch | null)[]; current?: number }) {
  const done = touches.filter(Boolean).length;
  return (
    <div className="progress" role="img" aria-label={tr("{0} dari {1} sentuhan terekam", done, touches.length)}>
      {Array.from({ length: ROUNDS }, (_, r) => (
        <span key={r}>
          {touches.slice(r * STEPS_PER_ROUND, (r + 1) * STEPS_PER_ROUND).map((t, c) => {
            const i = r * STEPS_PER_ROUND + c;
            return <i key={c} className={i === current ? "now" : t ? (t.q === "ok" ? "ok" : "warn") : ""} />;
          })}
        </span>
      ))}
    </div>
  );
}

export function TouchGrid({ touches, selected, onSelect }: {
  touches: (Touch | null)[]; selected: number; onSelect: (i: number) => void;
}) {
  return (
    <table className="touch-grid">
      <thead>
        <tr><th scope="col">{tr("Putaran")}</th>{STEPS.map((s, i) => <th scope="col" key={i}>{i + 1}. {[tr("Tekan tengah"), tr("Cubit pinggir"), tr("Geser"), tr("Tekan area lain")][i]}</th>)}</tr>
      </thead>
      <tbody>
        {Array.from({ length: ROUNDS }, (_, r) => (
          <tr key={r}>
            <th scope="row">{r + 1}</th>
            {STEPS.map((_, c) => {
              const i = r * STEPS_PER_ROUND + c;
              const t = touches[i];
              return (
                <td key={c}>
                  <button className={`cell ${t ? t.q === "ok" ? "" : "warn" : "empty"}`} aria-pressed={selected === i}
                    disabled={!t} onClick={() => onSelect(i)}>
                    {t ? <><b>{num(t.force)} N</b><small>{t.q === "ok" ? tr("{0} dtk", num(t.dur)) : tr(QUALITY[t.q].label)}</small></> : <small>{tr("Belum direkam")}</small>}
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Kurva gaya satu sentuhan dengan pita target. */
export function TouchChart({ index, touch, head }: { index: number; touch: Touch; head?: number }) {
  const s = stepOf(index);
  const W = 320, H = 150, L = 34, B = 22;
  const y = (n: number) => 8 + (H - B - 8) * (1 - n / GAUGE_MAX);
  const x = (p: number) => L + (W - L - 8) * p;
  const pts = touch.curve.map((v, i) => `${x(i / Math.max(1, touch.curve.length - 1)).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const headForce = head === undefined ? 0 : touch.curve[Math.min(touch.curve.length - 1, Math.round(head * (touch.curve.length - 1)))];
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Gaya tertinggi {0} newton, target {1} sampai {2} newton", num(touch.force), num(s.min), num(s.max))}>
      <rect x={L} y={y(s.max)} width={W - L - 8} height={y(s.min) - y(s.max)} className="band" />
      <text x={W - 12} y={y(s.max) - 4} textAnchor="end">{tr("target")}</text>
      {[0, 2, 4].map((v) => <g key={v}><line x1={L} x2={W - 8} y1={y(v)} y2={y(v)} className="gridline" /><text x={L - 6} y={y(v) + 4} textAnchor="end">{v} N</text></g>)}
      <polyline points={pts} className="line" />
      {head !== undefined && <circle cx={x(head)} cy={y(headForce)} r="5" className="head" />}
      <text x={L} y={H - 5}>0</text><text x={W - 8} y={H - 5} textAnchor="end">{tr("{0} dtk", num(touch.dur))}</text>
    </svg>
  );
}

const DOTS = Array.from({ length: 40 }, (_, i) => ({ c: i % 5, r: Math.floor(i / 5) })).filter(({ c, r }) => !(r === 7 && (c === 0 || c === 4)));

export function PressureMap({ force, finger }: { force: number; finger: number }) {
  return (
    <svg className="pressure" viewBox="0 0 50 80" aria-hidden>
      {DOTS.map(({ c, r }) => {
        const d = Math.hypot(c - 2, (r - 4.4) * 0.7);
        const v = Math.min(1, (force / 3) * Math.max(0, 1.25 - d * 0.33));
        return <circle key={`${c}-${r}`} cx={5 + c * 10} cy={5 + r * 10} r="3.9" fill={FINGERS[finger].color} opacity={0.13 + 0.87 * v} />;
      })}
    </svg>
  );
}
