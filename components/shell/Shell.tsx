"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "@/components/ui/Icon";
import { AuthButton } from "./AuthButton";
import { NAV, sectionOf } from "./nav";

function useSection() {
  return sectionOf(usePathname() ?? "/");
}

const cur = (on: boolean) => (on ? ("page" as const) : undefined);
const item = (href: string) => NAV.find((n) => n.href === href)!;

function Wordmark({ current }: { current?: boolean }) {
  return (
    <Link className="wordmark" href="/" aria-current={cur(!!current)}>
      Cīņu kalendārs
    </Link>
  );
}

/** Desktop: white bar at content width. Sacensības, Cīkstoņi, Komandas · wordmark · Rezultāti, Favorīti. */
export function TopBar() {
  return <TopBarView section={useSection()} />;
}

export function TopBarView({ section }: { section: string | null }) {
  const link = (href: string) => {
    const n = item(href);
    return (
      <Link key={href} href={href} aria-current={cur(section === href)}>
        {n.label}
      </Link>
    );
  };
  return (
    <header className="topbar">
      <div className="topbar-in">
        <nav className="topnav left" aria-label="Galvenā izvēlne">
          {["/sacensibas", "/cikstoni", "/komandas"].map(link)}
        </nav>
        <Wordmark current={section === "/"} />
        <nav className="topnav right" aria-label="Rezultāti un favorīti">
          {["/rezultati", "/favoriti"].map(link)}
          <AuthButton />
        </nav>
      </div>
    </header>
  );
}

/** Phone: white top bar with the wordmark and the favourites star. */
export function MobileTopBar() {
  return <MobileTopBarView section={useSection()} />;
}

export function MobileTopBarView({ section }: { section: string | null }) {
  return (
    <header className="mtop">
      <Wordmark current={section === "/"} />
      <AuthButton />
      <Link
        className="mfav"
        href="/favoriti"
        aria-label="Favorīti"
        aria-current={cur(section === "/favoriti")}
      >
        <Icon name="star" />
      </Link>
    </header>
  );
}

/** Phone: bottom tab bar, first five sections. The active tab gets a gold bar and bold ink. */
export function TabBar() {
  return <TabBarView section={useSection()} />;
}

export function TabBarView({ section }: { section: string | null }) {
  return (
    <nav className="tabbar" aria-label="Galvenā izvēlne">
      {NAV.slice(0, 5).map((n) => (
        <Link key={n.href} href={n.href} aria-current={cur(section === n.href)}>
          <Icon name={n.icon} />
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

export function Footer() {
  return (
    <footer className="footer dark">
      <div className="wrap footer-in">
        <Link className="wordmark" href="/">
          Cīņu kalendārs
        </Link>
        <p>Demo versija ar izdomātiem datiem</p>
      </div>
    </footer>
  );
}

/** Old prototype links (#e-bfn14, #c-ozols…) land on their new paths. */
const LEGACY: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^#e-(.+)$/, (m) => `/sacensibas/${m[1]}`],
  [/^#f-(.+)-(\d+)$/, (m) => `/sacensibas/${m[1]}/${m[2]}`],
  [/^#c-(.+)$/, (m) => `/cikstoni/${m[1]}`],
  [/^#k-(.+)$/, (m) => `/komandas/${m[1]}`],
  [/^#(sacensibas|cikstoni|komandas|rezultati|favoriti)$/, (m) => `/${m[1]}`],
];

export function LegacyHash() {
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (path !== "/" || !location.hash) return;
    for (const [re, to] of LEGACY) {
      const m = location.hash.match(re);
      if (m) {
        router.replace(to(m));
        return;
      }
    }
  }, [path, router]);
  return null;
}
