import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/geist";
import "./globals.css";

export const metadata: Metadata = {
  icons: { icon: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%20-4%20108%20108%22%3E%3Cpath%20d%3D%22M77.79%2023.32%20A41.5%2041.5%200%201%200%2087.5%2050%20L72.5%2050%20A26.5%2026.5%200%201%201%2066.30%2032.97%20Z%22%20fill%3D%22%230F5C2E%22%2F%3E%3Cpath%20d%3D%22M50%2042.5%20H88.0%20V57.5%20H50%20Z%22%20fill%3D%22%232DB84B%22%2F%3E%3Cpath%20d%3D%22M88.0%2037%20L104%2050%20L88.0%2063%20Z%22%20fill%3D%22%23F03A2E%22%2F%3E%3C%2Fsvg%3E" },
  description: "Prototipe antarmuka untuk merekam sentuhan 4 jari.",
};

/** Berjalan sebelum halaman tampil supaya tema dan bahasa tidak berkedip saat dimuat. */
const THEME = `try{var t=localStorage.getItem("gerakyuk-tema");if(t==="gelap"||(t==="sistem"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark");var l=localStorage.getItem("gerakyuk-bahasa");if(l==="en"||l==="zh")document.documentElement.setAttribute("data-tunggu","")}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body>{children}</body>
    </html>
  );
}
