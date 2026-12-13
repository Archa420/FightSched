"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string };

/** The panel's menu: only what the user's roles allow. The current section is underlined. */
export function AdminNav({ items, name }: { items: NavItem[]; name: string }) {
  const path = usePathname() ?? "";
  const current = (href: string) =>
    href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`);
  return (
    <>
      <nav className="adm-nav" aria-label="Paneļa izvēlne">
        {items.map((i) => (
          <Link key={i.href} href={i.href} aria-current={current(i.href) ? "page" : undefined}>
            {i.label}
          </Link>
        ))}
      </nav>
      <div className="adm-user">
        <span>{name}</span>
        <form action="/izrakstities" method="post">
          <button type="submit">Iziet</button>
        </form>
      </div>
    </>
  );
}
