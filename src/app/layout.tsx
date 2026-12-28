import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/instrument-sans/index.css";
import "@fontsource-variable/bricolage-grotesque/index.css";
import "@fontsource-variable/figtree/index.css";
import "./globals.css";
import type { ReactNode } from "react";
export const dynamic = "force-dynamic";
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#10294a" };
export default function Root({ children }: { children: ReactNode }) { return <html lang="en" suppressHydrationWarning><body>{children}</body></html>; }
