"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "@/components/ui/Icon";
import { AuthButton } from "./AuthButton";
import { PHOTO_LICENSE, photoCredits } from "@/lib/sports";
import { NAV, sectionOf } from "./nav";

function useSection() {
  return sectionOf(usePathname() ?? "/");
}

const cur = (on: boolean) => (on ? ("page" as const) : undefined);

function Wordmark({ current }: { current?: boolean }) {
  return (
    <Link className="wordmark" href="/" aria-current={cur(!!current)}>
      Cīņu kalendārs
    </Link>
  );
}

/** Desktop: ink bar across the page. Wordmark, the sections next to it, "Pieslēgties" on the right. */
export function TopBar() {
  return <TopBarView section={useSection()} />;
}

export function TopBarView({ section }: { section: string | null }) {
  return (
    <header className="topbar dark">
      <div className="wrap topbar-in">
        <Wordmark current={section === "/"} />
        <nav className="topnav" aria-label="Galvenā izvēlne">
          {NAV.slice(1).map((n) => (
            <Link key={n.href} href={n.href} aria-current={cur(section === n.href)}>
              {n.label}
            </Link>
          ))}
        </nav>
        <AuthButton />
      </div>
    </header>
  );
}

/** Phone: ink top bar with the wordmark, the favourites star and "Pieslēgties". */
export function MobileTopBar() {
  return <MobileTopBarView section={useSection()} />;
}

export function MobileTopBarView({ section }: { section: string | null }) {
  return (
    <header className="mtop dark">
      <Wordmark current={section === "/"} />
      <Link
        className="mfav"
        href="/favoriti"
        aria-label="Favorīti"
        aria-current={cur(section === "/favoriti")}
      >
        <Icon name="star" />
      </Link>
      <AuthButton />
    </header>
  );
}

/** Phone: ink bottom tab bar, first five sections. The active tab is a gold field. */
export function TabBar() {
  return <TabBarView section={useSection()} />;
}

export function TabBarView({ section }: { section: string | null }) {
  return (
    <nav className="tabbar dark" aria-label="Galvenā izvēlne">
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
        <PhotoCredit />
      </div>
    </footer>
  );
}

/** The sport photos are CC BY 2.0: name the authors. Nothing shows when no photo has an author. */
function PhotoCredit() {
  const c = photoCredits();
  if (!c.length) return null;
  return (
    <p className="credit">
      Foto:{" "}
      {c.map((x, i) => (
        <span key={x.href}>
          {i ? ", " : null}
          <a href={x.href} rel="noopener noreferrer">
            {x.author}
          </a>
        </span>
      ))}
      .{" "}
      <a href={PHOTO_LICENSE.href} rel="noopener noreferrer">
        {PHOTO_LICENSE.name}
      </a>
      , pārveidoti melnbalti un apgriezti.
    </p>
  );
}

/** Belt pattern, the site's mark: under the header and between the sport cards and the main bout. */
export function Belt() {
  return <div className="belt" aria-hidden="true" />;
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
