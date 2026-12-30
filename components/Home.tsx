"use client";
import { tr, when } from "@/lib/i18n";
import { ChevronRight, CloudUpload, Hand, KeyRound, Link2, Play, Power, RotateCw, UserRound } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { btn } from "@/lib/btn";
import { GAUGE_MAX, KINDS, MIN_DUR, QUALITY, ROUNDS, STEPS, STEPS_PER_ROUND, TOTAL, bell, doneCount, flagged, isComplete, num, range, stepOf, type Kind, type Sample } from "@/lib/model";
import { useApp } from "@/lib/store";
import { Progress, Status, UploadStatus } from "./Bits";
import { ObjectArt } from "./ObjectArt";
import { PageHead } from "./PageHead";

/** Memperagakan empat gerakan koleksi secara berurutan. */
function Demo({ kind }: { kind: Kind }) {
  const [t, setT] = useState(0.9);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setT((x) => (x + 0.05) % (STEPS.length * 2.4)), 50);
    return () => clearInterval(id);
  }, []);
  const index = Math.floor(t / 2.4) % STEPS.length;
  const p = Math.min(1, Math.max(0, ((t % 2.4) - 0.4) / 1.5));
  const step = STEPS[index];
  const force = ((step.min + step.max) / 2) * bell(p);
  return (
    <figure className="min-w-0">
      <ObjectArt kind={kind} active={index} guide={step.gesture} force={force} p={p} className="still mx-auto h-28 w-full" />
      <figcaption className="flex justify-between gap-3 text-[13px] text-muted-foreground"><span>{tr("Peragaan: {0}", tr(step.title).toLowerCase())}</span><span className="tabular-nums">{num(force)} N</span></figcaption>
    </figure>
  );
}

function Panel({ title, note, actions, className = "", children }: { title: string; note?: ReactNode; actions?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`panel ${className}`}>
      <header><h2>{title}</h2>{note && <small>{note}</small>}{actions && <div className="panel-actions">{actions}</div>}</header>
      {children}
    </section>
  );
}

type Row = { no: number; gaya: number | null; off: boolean; mark: boolean; note: string };

/** Titik bercincin: gaya tertinggi, terendah, dan semua sentuhan di luar target. */
function Marker({ cx, cy, payload, always }: { cx?: number; cy?: number; payload?: Row; always?: boolean }) {
  if (cx == null || cy == null || !payload || payload.gaya === null || !(always || payload.mark)) return null;
  return <circle className={payload.off ? "marker off" : "marker"} cx={cx} cy={cy} r={6} />;
}

/** Gaya tiap sentuhan sebagai garis halus. Memakai komponen chart shadcn. */
function ForceChart({ sample }: { sample: Sample }) {
  const config = {
    gaya: { label: tr("Gaya"), color: "var(--green)" },
    luar: { label: tr("Di luar target"), color: "var(--amber-line)" },
  } satisfies ChartConfig;
  const forces = sample.touches.flatMap((t) => (t ? [t.force] : []));
  const top = sample.touches.findIndex((t) => t?.force === Math.max(...forces));
  const low = sample.touches.findIndex((t) => t?.force === Math.min(...forces));
  const rows: Row[] = sample.touches.map((t, i) => ({
    no: i + 1, gaya: t ? t.force : null, off: !!t && t.q !== "ok",
    mark: i === top || i === low || (!!t && t.q !== "ok"), note: t ? tr(QUALITY[t.q].label) : tr("Belum direkam"),
  }));
  return (
    <Panel title={tr("Gaya per sentuhan")} note={tr("{0} {1}, dalam newton", tr(KINDS[sample.kind]), sample.id)} className="force-panel">
      <div className="force-chart" role="group" aria-label={tr("{0} sentuhan terekam, {1} di luar target", doneCount(sample.touches), flagged(sample.touches).length)}>
        <ChartContainer config={config} className="absolute inset-0 aspect-auto">
          <LineChart data={rows} accessibilityLayer margin={{ left: 0, right: 4, top: 10, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="6 6" />
            <XAxis dataKey="no" tickLine={false} axisLine={false} tickMargin={8} minTickGap={12} padding={{ left: 10, right: 10 }} />
            <YAxis domain={[0, 4]} ticks={[0, 1, 2, 3, 4]} tickFormatter={(v) => `${v} N`} tickLine={false} axisLine={false} width={34} />
            <ChartTooltip cursor={{ className: "force-cursor" }} content={({ active, payload }) => {
              const row = payload?.[0]?.payload as Row | undefined;
              if (!active || !row) return null;
              const step = stepOf(row.no - 1);
              return (
                <div className="grid min-w-44 gap-1.5 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-xl">
                  <p className="font-medium">{tr("Sentuhan {0}: {1}", row.no, tr(step.title))}</p>
                  <p className="flex items-center gap-2"><i className="size-2.5 rounded-[2px]" style={{ background: row.off ? "var(--color-luar)" : "var(--color-gaya)" }} /><span className="text-muted-foreground">{row.note}</span>{row.gaya !== null && <b className="ml-auto pl-4 tabular-nums">{num(row.gaya)} N</b>}</p>
                  <p className="flex items-center gap-2"><i className="size-2.5" /><span className="text-muted-foreground">{tr("Rentang target")}</span><b className="ml-auto pl-4 tabular-nums">{range(step)}</b></p>
                </div>
              );
            }} />
            <ChartLegend content={() => <ChartLegendContent payload={(["gaya", "luar"] as const).map((k) => ({ value: k, dataKey: k, color: config[k].color, type: "square" as const }))} />} />
            <Line dataKey="gaya" type="monotone" className="force-line" stroke="var(--color-gaya)" strokeWidth={2.5} strokeLinecap="round" isAnimationActive={false}
              dot={({ key, cx, cy, payload }) => <Marker key={key} cx={cx} cy={cy} payload={payload} />}
              activeDot={({ cx, cy, payload }: { cx?: number; cy?: number; payload?: Row }) => <Marker cx={cx} cy={cy} payload={payload} always />} />
          </LineChart>
        </ChartContainer>
      </div>
    </Panel>
  );
}

export function Home() {
  const { conn, connect, disconnect, session, newSession, samples, resume, upload, settings, set, go, openSettings } = useApp();
  const [picked, setPicked] = useState<string | null>(null);
  const active = session && session.stage !== "selesai" ? session : null;
  const real = samples.filter((s) => s.mode === "asli");
  const complete = real.filter(isComplete);
  const waiting = (s: Sample) => isComplete(s) && (s.upload === "belum" || s.upload === "gagal");
  const pending = real.filter(waiting);
  const sending = real.some((s) => s.upload === "proses");
  const busy = conn.status === "menghubungkan";
  const shown = real.find((s) => s.id === picked) ?? complete[0] ?? real[0];

  const all = real.flatMap((s) => s.touches.flatMap((t, i) => (t ? [{ ...t, step: i % STEPS_PER_ROUND }] : [])));
  const good = all.filter((t) => t.q === "ok").length;
  const seconds = all.reduce((n, t) => n + t.dur, 0);
  const gestures = STEPS.map((step, i) => {
    const own = all.filter((t) => t.step === i);
    return { step, n: own.length, ok: own.filter((t) => t.q === "ok").length, avg: own.length ? own.reduce((n, t) => n + t.force, 0) / own.length : 0 };
  });
  const kinds = [...new Set(real.map((s) => s.kind))].map((kind) => {
    const own = real.filter((s) => s.kind === kind);
    return { kind, n: own.length, touches: own.reduce((n, s) => n + doneCount(s.touches), 0) };
  });

  const stats = [
    { label: tr("Sampel lengkap"), value: complete.length, hint: tr("{0} belum lengkap", real.length - complete.length) },
    { label: tr("Sentuhan terekam"), value: all.length, hint: tr("Dari {0} sampel", real.length) },
    { label: tr("Sesuai target"), value: `${all.length ? Math.floor((good / all.length) * 100) : 0}%`, hint: tr("{0} di luar target", all.length - good) },
    { label: tr("Durasi rata-rata"), value: tr("{0} dtk", num(all.length ? seconds / all.length : 0)), hint: tr("Minimal {0} dtk", num(MIN_DUR)) },
    { label: tr("Total rekaman"), value: tr("{0} dtk", Math.round(seconds)), hint: tr("Waktu jari menyentuh") },
    { label: tr("Belum diunggah"), value: pending.length, hint: pending.length ? tr("Hanya ada di laptop") : tr("Tidak ada yang menunggu") },
  ];

  return (
    <>
      <PageHead title={tr("Beranda")}>
        {conn.status === "on" && !active && <button className={btn("small")} onClick={disconnect}><Power aria-hidden /> {tr("Putuskan")}</button>}
      </PageHead>
      <div className="home">
        <section className="panel hero">
          <div aria-live="polite">
            {active ? (
              <>
                <h2>{active.kind ? tr("Sampel {0} belum selesai", tr(KINDS[active.kind]).toLowerCase()) : tr("Pemindaian belum selesai")}</h2>
                <p>{tr("{0} dari {1} sentuhan sudah terekam. Lanjutkan dari titik terakhir.", doneCount(active.touches), TOTAL)}</p>
                <div className="row"><button className={btn("primary")} onClick={() => go("koleksi")}><Play aria-hidden /> {tr("Lanjutkan koleksi")}</button></div>
              </>
            ) : conn.status === "on" ? (
              <>
                <h2>{conn.mode === "asli" ? tr("Sensor siap dipakai") : tr("Simulasi siap dipakai")}</h2>
                <p>{tr("Keempat jari terbaca. Siapkan roti atau spons di depan kamera.")}</p>
                <div className="row">
                  <button className={btn("primary")} onClick={() => newSession(conn.mode)}><Play aria-hidden /> {tr("Mulai koleksi")}</button>
                  <button className={btn()} onClick={() => go("sensor")}><Hand aria-hidden /> {tr("Cek sensor")}</button>
                </div>
              </>
            ) : (
              <>
                <h2>{conn.status === "putus" ? tr("Sensor terputus") : tr("Hubungkan sensor untuk mulai")}</h2>
                <p>{tr("Pasang sarung tangan, colokkan kabel USB data, lalu jauhkan jari dari benda apa pun.")}</p>
                <div className="row">
                  <button className={btn("primary")} disabled={busy} onClick={() => connect("asli")}><Link2 aria-hidden /> {busy ? tr("Menghubungkan…") : tr("Hubungkan sensor")}</button>
                  <button className={btn("ghost")} disabled={busy} onClick={() => connect("simulasi")}>{tr("Coba tanpa sensor")}</button>
                </div>
              </>
            )}
          </div>
          <Demo kind={active?.kind ?? "spons"} />
        </section>

        <Panel title={tr("Kesiapan")}>
          <ul className="ready">
            <li>
              <KeyRound size={17} aria-hidden />
              <div><b>{tr("Kunci Gemini")}</b><small>{settings.geminiKey ? tr("Tersimpan di laptop ini") : tr("Untuk mengenali benda")}</small></div>
              {settings.geminiKey ? <Status tone="ok">{tr("Siap")}</Status> : <button className={btn("small")} onClick={() => openSettings("server")}>{tr("Tambah kunci")}</button>}
            </li>
            <li>
              <UserRound size={17} aria-hidden />
              <div><b>{tr("Operator")}</b><small>{settings.signedIn ? tr("{0}, sampai {1}", "Test", when("27 Jan 2027")) : tr("Belum masuk")}</small></div>
              {settings.signedIn ? <Status tone="ok">{tr("Siap")}</Status> : <button className={btn("small")} onClick={() => openSettings("umum")}>{tr("Masuk")}</button>}
            </li>
            <li>
              <CloudUpload size={17} aria-hidden />
              <div><b>{tr("Unggah otomatis")}</b><small>{settings.autoUpload ? tr("Sampel lengkap langsung dikirim") : tr("Mati, unggah sendiri")}</small></div>
              {settings.autoUpload ? <Status tone="ok">{tr("Nyala")}</Status> : <button className={btn("small")} onClick={() => set({ autoUpload: true })}>{tr("Nyalakan")}</button>}
            </li>
          </ul>
        </Panel>

        <dl className="panel stats">
          {stats.map(({ label, value, hint }) => <div key={label}><dt>{label}</dt><dd>{value}</dd><small>{hint}</small></div>)}
        </dl>

        {shown && <ForceChart key={shown.id} sample={shown} />}

        <Panel title={tr("Hasil per gerakan")} note={tr("Gaya rata-rata")}>
          <ul className="gestures">
            {gestures.map(({ step, n, ok, avg }) => (
              <li key={step.title}>
                <p><b>{tr(step.title)}</b><b>{num(avg)} N</b></p>
                <div className="track"><i className="target" style={{ left: `${(step.min / GAUGE_MAX) * 100}%`, width: `${((step.max - step.min) / GAUGE_MAX) * 100}%` }} /><i className="fill" style={{ transform: `scaleX(${avg / GAUGE_MAX})` }} /></div>
                <p><small className={ok < n ? "warn-text" : ""}>{tr("{0} dari {1} sesuai", ok, n)}</small></p>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={tr("Sampel terbaru")} actions={<>
          {(pending.length > 0 || sending) && <button className={btn("small")} disabled={sending} onClick={() => upload(pending.map((s) => s.id))}><CloudUpload aria-hidden /> {sending ? tr("Mengunggah…") : tr("Unggah semua ({0})", pending.length)}</button>}
          <button className={btn("small ghost")} onClick={() => go("dataset")}>{tr("Buka Dataset")} <ChevronRight aria-hidden /></button>
        </>}>
          <div className="recent-wrap">
            <table className="samples recent">
              <thead><tr><th>{tr("Benda")}</th><th>{tr("Sentuhan")}</th><th>{tr("Hasil")}</th><th>{tr("Penyimpanan")}</th><th><span className="sr">{tr("Tindakan")}</span></th></tr></thead>
              <tbody>
                {real.slice(0, 5).map((s) => {
                  const off = flagged(s.touches).length;
                  return (
                    <tr key={s.id} className={s.id === shown?.id ? "on" : ""} onClick={() => setPicked(s.id)}>
                      <td><button className="obj" aria-pressed={s.id === shown?.id} title={tr("Tampilkan di grafik")}><ObjectArt kind={s.kind} solid className="thumb" /><span><b>{tr(KINDS[s.kind])}</b><small>{s.id}, {when(s.time, true)}</small></span></button></td>
                      <td><div className="count"><b>{doneCount(s.touches)}/{TOTAL}</b><Progress touches={s.touches} /></div></td>
                      <td>{!isComplete(s) ? <Status tone="warn">{tr("Belum lengkap")}</Status> : off ? <Status tone="warn">{tr("{0} di luar target", off)}</Status> : <Status tone="ok">{tr("Sesuai target")}</Status>}</td>
                      <td><UploadStatus upload={s.upload} simulated={false} /></td>
                      <td onClick={(e) => e.stopPropagation()}>
                        {!isComplete(s) ? <button className={btn("small")} disabled={busy || !!active} aria-label={tr("Lanjutkan {0} {1}", tr(KINDS[s.kind]), s.id)} title={active ? tr("Selesaikan sampel yang sedang direkam dulu") : tr("Lanjutkan")} onClick={() => resume(s)}><RotateCw aria-hidden /></button>
                          : waiting(s) && <button className={btn("small")} aria-label={tr(s.upload === "gagal" ? "Coba unggah lagi {0} {1}" : "Unggah {0} {1}", tr(KINDS[s.kind]), s.id)} title={s.upload === "gagal" ? tr("Coba unggah lagi") : tr("Unggah")} onClick={() => upload([s.id])}><CloudUpload aria-hidden /></button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title={tr("Benda terekam")} note={tr("{0} jenis", kinds.length)}>
          <ul className="kind-list">
            {kinds.map(({ kind, n, touches }) => (
              <li key={kind}>
                <ObjectArt kind={kind} solid className="thumb" />
                <div>
                  <p><b>{tr(KINDS[kind])}</b><small>{tr("{0} sampel", n)}</small></p>
                  <div className="meter"><i style={{ transform: `scaleX(${touches / (n * TOTAL)})` }} /></div>
                  <small>{tr("{0} dari {1} sentuhan", touches, n * TOTAL)}</small>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
