"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { LANGS, applyLang, tr, type Lang } from "./i18n";
import { SEED, TOTAL, isComplete, missing, nowLabel, type Kind, type Mode, type Sample, type Session, type Upload } from "./model";

export type View = "beranda" | "sensor" | "koleksi" | "dataset" | "pengaturan";
const VIEWS: View[] = ["beranda", "sensor", "koleksi", "dataset", "pengaturan"];

export type Theme = "gelap" | "terang" | "sistem";
const THEME_KEY = "gerakyuk-tema";
const LANG_KEY = "gerakyuk-bahasa";

export type Conn = { status: "off" | "menghubungkan" | "on" | "putus"; mode: Mode };

export type SettingsTab = "umum" | "perekaman" | "server" | "uji";

export type Settings = {
  geminiKey: boolean;
  signedIn: boolean;
  server: string;
  autoUpload: boolean;
  hand: "kanan" | "kiri";
  camera: string;
  port: string;
  focus: "auto" | "selalu" | "mati";
  voice: boolean;
  beep: boolean;
  serverDown: boolean;
  geminiDown: boolean;
};

const DEFAULTS: Settings = {
  geminiKey: true, signedIn: true, server: "https://be.gerakyuk.com", autoUpload: false,
  hand: "kanan", camera: "auto", port: "auto", focus: "auto", voice: true, beep: true,
  serverDown: false, geminiDown: false,
};

function useStore() {
  const [view, setView] = useState<View>("beranda");
  const [conn, setConn] = useState<Conn>({ status: "off", mode: "asli" });
  const [samples, setSamples] = useState<Sample[]>(SEED);
  const [session, setSession] = useState<Session | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("umum");
  const [toast, setToast] = useState("");
  const [theme, setThemeState] = useState<Theme | null>(null);
  const [dark, setDark] = useState(false);
  const [lang, setLangState] = useState<Lang>("id");
  const settingsRef = useRef(settings);
  const connTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const counter = useRef(105);

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch { /* penyimpanan diblokir */ }
    setThemeState(saved === "gelap" || saved === "sistem" ? saved : "terang");
  }, []);
  useEffect(() => {
    if (!theme) return;
    const system = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const next = theme === "sistem" ? system.matches : theme === "gelap";
      document.documentElement.classList.toggle("dark", next);
      setDark(next);
    };
    apply();
    system.addEventListener("change", apply);
    return () => system.removeEventListener("change", apply);
  }, [theme]);
  const showLang = useCallback((l: Lang) => {
    applyLang(l);
    setLangState(l);
    setToast("");
    document.documentElement.lang = LANGS[l].tag;
  }, []);
  const setLang = useCallback((l: Lang) => {
    showLang(l);
    try { localStorage.setItem(LANG_KEY, l); } catch { /* bahasa tetap berlaku sampai halaman ditutup */ }
  }, [showLang]);
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(LANG_KEY); } catch { /* penyimpanan diblokir */ }
    if (saved === "en" || saved === "zh") showLang(saved);
  }, [showLang]);
  // Halaman disembunyikan oleh skrip di layout sampai bahasa tersimpan terpasang.
  useEffect(() => { if (lang !== "id") document.documentElement.removeAttribute("data-tunggu"); }, [lang]);
  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    try { localStorage.setItem(THEME_KEY, t); } catch { /* tema tetap berlaku sampai halaman ditutup */ }
  }, []);

  useEffect(() => { settingsRef.current = settings; }, [settings]);

  useEffect(() => {
    const read = () => {
      const v = location.hash.slice(1) as View;
      const next = VIEWS.includes(v) ? v : "beranda";
      setView(next);
      if (next !== "koleksi") setSession((s) => (s?.stage === "rekam" ? { ...s, paused: true } : s));
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const go = useCallback((v: View) => { location.hash = v; }, []);
  const openSettings = useCallback((tab: SettingsTab) => { setSettingsTab(tab); location.hash = "pengaturan"; }, []);

  const set = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), []);

  const connect = useCallback((mode: Mode, then?: () => void) => {
    clearTimeout(connTimer.current);
    setConn({ status: "menghubungkan", mode });
    connTimer.current = setTimeout(() => {
      setConn({ status: "on", mode });
      then?.();
    }, mode === "asli" ? 1300 : 500);
  }, []);

  const disconnect = useCallback(() => {
    clearTimeout(connTimer.current);
    setConn((c) => ({ ...c, status: "off" }));
  }, []);

  const breakSensor = useCallback(() => setConn((c) => ({ ...c, status: "putus" })), []);

  const newSession = useCallback((mode: Mode) => {
    const n = String(counter.current++).padStart(4, "0");
    setSession({
      id: mode === "asli" ? `S-${n}` : `SIM-${n}`, mode, stage: "pindai", kind: null,
      touches: Array(TOTAL).fill(null), queue: Array.from({ length: TOTAL }, (_, i) => i), pos: 0, redo: false, paused: false,
    });
    location.hash = "koleksi";
  }, []);

  const resume = useCallback((s: Sample) => {
    const start = () => {
      setSession({ id: s.id, mode: s.mode, stage: "rekam", kind: s.kind, touches: [...s.touches], queue: missing(s.touches), pos: 0, redo: false, paused: true });
      location.hash = "koleksi";
    };
    if (conn.status === "on" && conn.mode === s.mode) start();
    else connect(s.mode, start);
  }, [conn, connect]);

  const mark = useCallback((ids: string[], upload: Upload) =>
    setSamples((all) => all.map((s) => (ids.includes(s.id) ? { ...s, upload } : s))), []);

  const upload = useCallback((ids: string[]) => {
    if (!settingsRef.current.signedIn) {
      setToast(tr("Masuk ke server dulu lewat Pengaturan untuk mengunggah."));
      return;
    }
    mark(ids, "proses");
    ids.forEach((id, n) => setTimeout(() => {
      const failed = settingsRef.current.serverDown;
      mark([id], failed ? "gagal" : "ok");
      if (n === ids.length - 1) setToast(failed ? tr("Server tidak terjangkau. Data tetap aman di laptop.") : tr("{0} sampel terunggah.", ids.length));
    }, 1300 + n * 700));
  }, [mark]);

  const saveSession = useCallback((s: Session) => {
    const sample: Sample = {
      id: s.id, mode: s.mode, kind: s.kind as Kind, operator: "Test", time: nowLabel(), touches: s.touches, upload: "belum",
    };
    setSamples((all) => [sample, ...all.filter((x) => x.id !== s.id)]);
    if (s.mode === "asli" && isComplete(s) && settingsRef.current.autoUpload) setTimeout(() => upload([s.id]), 0);
  }, [upload]);

  return {
    theme: theme ?? "terang", dark, setTheme, lang, setLang, view, go, conn, connect, disconnect, breakSensor, samples, session, setSession, newSession, resume,
    saveSession, upload, settings, set, settingsTab, setSettingsTab, openSettings, toast, setToast,
  };
}

const Ctx = createContext<ReturnType<typeof useStore> | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useStore()}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp dipakai di luar AppProvider");
  return v;
}
