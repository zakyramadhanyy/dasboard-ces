"use client";
import { LANGS, tr, type Lang } from "@/lib/i18n";
import { Languages, Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { btn } from "@/lib/btn";
import { useApp } from "@/lib/store";
import { Status } from "./Bits";

const CONN = { off: ["mute", "Sensor belum terhubung"], menghubungkan: ["mute", "Menghubungkan…"], on: ["ok", "Sensor terhubung"], putus: ["bad", "Sensor terputus"] } as const;

export function PageHead({ title, children }: { title: ReactNode; children?: ReactNode }) {
  const { conn, dark, setTheme, lang, setLang } = useApp();
  const swap = dark ? tr("Ganti ke mode terang") : tr("Ganti ke mode gelap");
  const [tone, label] = CONN[conn.status];
  return (
    <header className="sticky top-0 z-10 flex min-h-14 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b bg-background px-4 py-2 sm:px-6">
      <SidebarTrigger className="-ml-1 size-9 md:hidden" aria-label={tr("Buka atau tutup menu")} />
      {typeof title === "string" ? <h1 className="truncate text-base font-semibold">{title}</h1> : title}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <span className="mr-2 hidden sm:inline-flex"><Status tone={tone}>{conn.status === "on" && conn.mode === "simulasi" ? tr("Simulasi terhubung") : tr(label)}</Status></span>
        {children}
        <label className="lang-pick" title={tr("Ganti bahasa")}>
          <Languages size={16} aria-hidden /><span aria-hidden>{LANGS[lang].short}</span>
          <select aria-label={tr("Ganti bahasa")} value={lang} onChange={(e) => { setLang(e.target.value as Lang); e.target.blur(); }}>
            {(Object.keys(LANGS) as Lang[]).map((l) => <option key={l} value={l} lang={LANGS[l].tag}>{LANGS[l].name}</option>)}
          </select>
        </label>
        <button className={`${btn("small ghost")} w-9 px-0`} aria-label={swap} title={swap}
          onClick={(e) => { setTheme(dark ? "terang" : "gelap"); if (e.detail) e.currentTarget.blur(); }}>{dark ? <Sun aria-hidden /> : <Moon aria-hidden />}</button>
      </div>
    </header>
  );
}
