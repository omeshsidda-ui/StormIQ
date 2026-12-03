import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/noto-sans-telugu/telugu-400.css";
import "@fontsource/noto-sans-telugu/telugu-600.css";
import "@fontsource/noto-sans-telugu/telugu-700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "VayuAlert | Visakhapatnam Coastal Bulletin",
  description: "A Telugu and English coastal warning bulletin for Visakhapatnam, with official source links and a separate cyclone exercise.",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f4f0e5" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
