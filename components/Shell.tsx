"use client";
import { tr, type Key } from "@/lib/i18n";
import { Database, Hand, House, Info, PanelLeftClose, PanelLeftOpen, Play, Settings as Gear } from "lucide-react";
import { useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarProvider, useSidebar,
} from "@/components/ui/sidebar";
import { isComplete } from "@/lib/model";
import { useApp, type View } from "@/lib/store";
import { Collect } from "./Collect";
import { DatasetView } from "./Dataset";
import { Home } from "./Home";
import { Logo, LogoMark } from "./Logo";
import { SensorCheck } from "./SensorCheck";
import { SettingsView } from "./Settings";

type Item = { id: View; label: Key; Icon: typeof House };
const NAV: { group: Key; items: Item[] }[] = [
  { group: "Ruang kerja", items: [
    { id: "beranda", label: "Beranda", Icon: House },
    { id: "sensor", label: "Cek sensor", Icon: Hand },
    { id: "koleksi", label: "Koleksi", Icon: Play },
    { id: "dataset", label: "Dataset", Icon: Database },
  ] },
  { group: "Sistem", items: [{ id: "pengaturan", label: "Pengaturan", Icon: Gear }] },
];

function AppSidebar() {
  const { view, go, settings, samples } = useApp();
  const { state, isMobile, setOpenMobile, toggleSidebar } = useSidebar();
  const pending = samples.filter((s) => s.mode === "asli" && isComplete(s) && (s.upload === "belum" || s.upload === "gagal")).length;
  const Toggle = state === "collapsed" && !isMobile ? PanelLeftOpen : PanelLeftClose;
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="flex-row items-center gap-3 overflow-hidden px-4 pt-3 pb-2 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:px-2">
        <Logo className="h-9 w-auto shrink-0 group-data-[collapsible=icon]:hidden" />
        <LogoMark className="hidden w-8 shrink-0 group-data-[collapsible=icon]:block" />
        <button className="side-toggle" onClick={toggleSidebar} aria-label={tr("Buka atau tutup menu")} title={tr("Buka atau tutup menu")}><Toggle size={18} aria-hidden /></button>
      </SidebarHeader>
      <SidebarContent className="gap-1 pt-3">
        <nav aria-label={tr("Menu utama")}>
          {NAV.map(({ group, items }) => (
            <SidebarGroup key={group}>
              <SidebarGroupLabel className="side-label">{tr(group)}</SidebarGroupLabel>
              <SidebarMenu>
                {items.map(({ id, label, Icon }) => (
                  <SidebarMenuItem key={id}>
                    <SidebarMenuButton className="side-item" isActive={view === id} aria-current={view === id ? "page" : undefined} tooltip={tr(label)}
                      onClick={() => { go(id); setOpenMobile(false); }}>
                      <Icon aria-hidden /><span>{tr(label)}</span>
                      {id === "dataset" && pending > 0 && <em className="side-badge" title={tr("Belum diunggah")}>{pending}<span className="sr"> {tr("Belum diunggah")}</span></em>}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter className="border-t px-4 py-3.5 group-data-[collapsible=icon]:px-2">
        <div className="flex items-center gap-3 overflow-hidden">
          <Avatar className="size-8"><AvatarFallback className="bg-sidebar-accent text-xs">{settings.signedIn ? "T" : "?"}</AvatarFallback></Avatar>
          <div className="text-sm leading-tight whitespace-nowrap group-data-[collapsible=icon]:hidden">
            <b className="block text-foreground">{settings.signedIn ? "Test" : tr("Belum masuk")}</b>
            <span className="text-[13px] text-muted-foreground">{!settings.signedIn ? tr("Data disimpan di laptop") : settings.serverDown ? tr("Server tidak terjangkau") : tr("Terhubung ke server")}</span>
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

export function Shell() {
  const { view, conn, session, toast } = useApp();
  const [open, setOpen] = useState(true);
  const [peek, setPeek] = useState(false);
  const slim = view === "koleksi" && session !== null && session.stage !== "selesai";
  const simulated = (conn.status !== "off" && conn.mode === "simulasi") || (view === "koleksi" && session?.mode === "simulasi");
  return (
    <SidebarProvider className="h-svh" open={slim ? peek : open} onOpenChange={slim ? setPeek : setOpen}>
      <title>{tr("GerakYuk: prototipe dataset taktil")}</title>
      <AppSidebar />
      <SidebarInset className="min-w-0 overflow-hidden">
        {simulated && <p className="sim-bar"><Info size={16} aria-hidden /> {tr("Mode simulasi. Data tiruan, disimpan terpisah, dan tidak bisa diunggah.")}</p>}
        <div className="view" key={view}>
          {view === "beranda" && <Home />}
          {view === "sensor" && <SensorCheck />}
          {view === "koleksi" && <Collect />}
          {view === "dataset" && <DatasetView />}
          {view === "pengaturan" && <SettingsView />}
        </div>
      </SidebarInset>
      <div className="toast" role="status">{toast && <p>{toast}</p>}</div>
    </SidebarProvider>
  );
}
