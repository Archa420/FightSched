import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Barlow_Semi_Condensed } from "next/font/google";
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/components.css";
import "@/styles/shell.css";
import "@/styles/pages.css";
import "@/styles/event.css";
import "@/styles/lists.css";
import "@/styles/admin.css";

// Headings, names, nav, buttons, labels and numbers.
const head = Barlow_Condensed({
  variable: "--font-head",
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700", "800"],
  display: "swap",
});

// Body text.
const body = Barlow_Semi_Condensed({
  variable: "--font-body",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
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
    <html lang="lv" className={`${head.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
