"use client";
import { tr, type Key } from "@/lib/i18n";
import { btn } from "@/lib/btn";
import { Camera, Check, ImageUp, RotateCw, ScanLine, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { KINDS, type Kind } from "@/lib/model";
import { useApp } from "@/lib/store";
import { ObjectArt } from "./ObjectArt";

type Source = "contoh" | "webcam" | "foto";
type Result = { kind: Kind | null; sure: number; note?: Key };
const EXAMPLES: { kind: Kind; sure: number }[] = [{ kind: "spons", sure: 95 }, { kind: "tawar", sure: 91 }, { kind: "baguette", sure: 62 }];

export function Scan() {
  const { session, setSession, settings, go, openSettings } = useApp();
  const [source, setSource] = useState<Source>("contoh");
  const [example, setExample] = useState<Kind>("spons");
  const [photo, setPhoto] = useState("");
  const [frozen, setFrozen] = useState("");
  const [camError, setCamError] = useState(false);
  const [state, setState] = useState<"siap" | "memindai" | "hasil" | "gagal">("siap");
  const [result, setResult] = useState<Result | null>(null);
  const [kind, setKind] = useState<Kind | null>(null);
  const [picking, setPicking] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  useEffect(() => {
    if (source !== "webcam") return;
    let stream: MediaStream | undefined;
    let gone = false;
    setCamError(false);
    (navigator.mediaDevices?.getUserMedia({ video: true }) ?? Promise.reject()).then((s) => {
      if (gone) return s.getTracks().forEach((t) => t.stop());
      stream = s;
      if (video.current) video.current.srcObject = s;
    }).catch(() => !gone && setCamError(true));
    return () => { gone = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [source]);

  const reset = useCallback(() => {
    clearTimeout(timer.current);
    setState("siap"); setResult(null); setKind(null); setPicking(false); setFrozen("");
  }, []);

  const pick = (s: Source) => { if (s === "foto") file.current?.click(); else { setSource(s); reset(); } };
  const ready = source === "contoh" || (source === "webcam" ? !camError : !!photo);

  const scan = () => {
    if (!ready || state === "memindai") return;
    if (source === "webcam" && video.current?.videoWidth) {
      const c = document.createElement("canvas");
      c.width = video.current.videoWidth; c.height = video.current.videoHeight;
      c.getContext("2d")?.drawImage(video.current, 0, 0);
      setFrozen(c.toDataURL("image/jpeg", 0.8));
    }
    setState("memindai");
    timer.current = setTimeout(() => {
      const blocked = settings.geminiDown || !settings.geminiKey;
      if (blocked && session?.mode === "asli") return setState("gagal");
      const ex = EXAMPLES.find((e) => e.kind === example)!;
      const res: Result = blocked ? { kind: null, sure: 0, note: "Gemini tidak dapat diakses. Dalam simulasi, Anda bisa memilih jenisnya sendiri." }
        : source === "contoh" ? ex
        : { kind: null, sure: 0, note: "Prototipe tidak mengirim gambar Anda ke Gemini. Pilih jenisnya sendiri." };
      setResult(res); setKind(res.kind); setPicking(res.sure < 80); setState("hasil");
    }, 1300);
  };

  const start = () => { if (kind) setSession((s) => s && { ...s, kind, stage: "rekam" }); };
  const cancel = () => { setSession(null); go("beranda"); };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat || (e.target as HTMLElement).closest("button, input, select")) return;
      if (e.key === "Enter") { if (state === "hasil") start(); else scan(); }
      if (e.key === "Escape") cancel();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  return (
    <div className="scan" onClick={(e) => { if (e.detail > 0) (document.activeElement as HTMLElement)?.blur(); }}>
      <div className={`viewfinder ${state}`}>
        {source === "contoh" && <ObjectArt kind={example} solid={state !== "hasil"} />}
        {source === "webcam" && <><video ref={video} autoPlay playsInline muted />{frozen && <img src={frozen} alt={tr("Gambar yang dipindai")} />}</>}
        {source === "foto" && photo && <img src={photo} alt={tr("Foto pilihan Anda")} />}
        {!camError && <span className="frame" aria-hidden />}
        {camError && source === "webcam" && <p className="cam-error" role="alert">{tr("Kamera tidak bisa dibuka. Izinkan akses kamera di browser, atau pakai gambar contoh.")}</p>}
      </div>

      <div className="scan-panel" aria-live="polite">
        {state === "hasil" && result ? (
          <>
            {result.kind && kind === result.kind ? (
              <><h1>{result.sure >= 80 ? tr("Ini {0}?", tr(KINDS[result.kind]).toLowerCase()) : tr("Mungkin {0}", tr(KINDS[result.kind]).toLowerCase())}</h1>
                <p>{result.sure >= 80 ? tr("Gemini {0}% yakin.", result.sure) : tr("Gemini hanya {0}% yakin. Pastikan jenisnya sebelum merekam.", result.sure)}</p></>
            ) : (
              <><h1>{kind ? tr(KINDS[kind]) : tr("Pilih jenis benda")}</h1><p>{kind ? tr("Dipilih oleh operator.") : result.note && tr(result.note)}</p></>
            )}
            {picking && (
              <div className="kinds" role="group" aria-label={tr("Jenis benda")}>
                {(Object.keys(KINDS) as Kind[]).map((k) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{tr(KINDS[k])}</button>)}
              </div>
            )}
            <button className={btn("primary big wide")} disabled={!kind} onClick={start}><Check size={20} aria-hidden /> {tr("Benar, mulai merekam")} <kbd>Enter</kbd></button>
            <div className="row">
              {!picking && <button className={btn()} onClick={() => setPicking(true)}>{tr("Bukan, ganti jenis")}</button>}
              <button className={btn()} onClick={reset}><RotateCw size={16} aria-hidden /> {tr("Pindai ulang")}</button>
            </div>
          </>
        ) : state === "gagal" ? (
          <>
            <h1>{tr("Gemini tidak dapat diakses")}</h1>
            <p>{settings.geminiKey ? tr("Periksa koneksi internet, lalu coba lagi.") : tr("Kunci Gemini belum ada. Tambahkan di Pengaturan.")} {tr("Data asli tidak bisa direkam sebelum benda dikenali.")}</p>
            <button className={btn("primary big wide")} onClick={scan}><RotateCw size={18} aria-hidden /> {tr("Coba lagi")}</button>
            <button className={btn()} onClick={() => openSettings("server")}>{tr("Buka Pengaturan")}</button>
          </>
        ) : (
          <>
            <h1>{tr("Letakkan benda di dalam bingkai")}</h1>
            <p>{tr("Pastikan seluruh roti atau spons terlihat dan tidak tertutup tangan.")}</p>
            <div className="segmented" role="group" aria-label={tr("Sumber gambar")}>
              <button aria-pressed={source === "contoh"} onClick={() => pick("contoh")}>{tr("Contoh")}</button>
              <button aria-pressed={source === "webcam"} onClick={() => pick("webcam")}><Camera size={16} aria-hidden /> {tr("Kamera")}</button>
              <button aria-pressed={source === "foto"} onClick={() => pick("foto")}><ImageUp size={16} aria-hidden /> {tr("Foto")}</button>
            </div>
            {source === "contoh" && (
              <div className="examples" role="group" aria-label={tr("Benda contoh")}>
                {EXAMPLES.map((e) => <button key={e.kind} aria-pressed={example === e.kind} onClick={() => setExample(e.kind)}><ObjectArt kind={e.kind} solid />{tr(KINDS[e.kind])}</button>)}
              </div>
            )}
            <button className={btn("primary big wide")} disabled={!ready || state === "memindai"} onClick={scan}>
              <ScanLine size={20} aria-hidden /> {state === "memindai" ? tr("Mengenali benda…") : <>{tr("Pindai")} <kbd>Enter</kbd></>}
            </button>
            <small>{tr("Di aplikasi asli, foto dikirim ke Google Gemini hanya saat Pindai ditekan.")}</small>
          </>
        )}
        <button className={`${btn("ghost")} cancel`} onClick={cancel}><X size={16} aria-hidden /> {tr("Batalkan sampel")} <kbd>Esc</kbd></button>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) { setPhoto(URL.createObjectURL(f)); setSource("foto"); reset(); }
          e.target.value = "";
        }} />
      </div>
    </div>
  );
}
