import type { Metadata, Viewport } from "next";
import { Chakra_Petch } from "next/font/google";
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/components.css";
import "@/styles/shell.css";
import "@/styles/pages.css";
import "@/styles/home.css";
import "@/styles/event.css";
import "@/styles/lists.css";
import "@/styles/admin.css";

// One family for the whole site, panel included. Headings, names and records 700, buttons and
// emphasis 600, nav 500, text 400. --font-head and --font-body both point at it.
const chakra = Chakra_Petch({
  variable: "--font-chakra",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Cīņu kalendārs", template: "%s • Cīņu kalendārs" },
  description: "MMA, boksa un kikboksa sacensības Latvijā un Baltijā.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="lv" className={chakra.variable}>
      <body>{children}</body>
    </html>
  );
}
