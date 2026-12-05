import type { IconName } from "@/components/ui/Icon";

export type NavItem = { href: string; label: string; icon: IconName };

// Same order and labels as the prototype's NAV. The tab bar shows the first five;
// Favorīti sits in the mobile top bar instead.
export const NAV: NavItem[] = [
  { href: "/", label: "Sākums", icon: "home" },
  { href: "/sacensibas", label: "Sacensības", icon: "cal" },
  { href: "/cikstoni", label: "Cīkstoņi", icon: "users" },
  { href: "/komandas", label: "Komandas", icon: "shield" },
  { href: "/rezultati", label: "Rezultāti", icon: "list" },
  { href: "/favoriti", label: "Favorīti", icon: "star" },
];

/** Which top-level section a pathname belongs to (bout pages live under Sacensības). */
export function sectionOf(pathname: string): string {
  if (pathname === "/") return "/";
  const first = "/" + (pathname.split("/")[1] ?? "");
  return NAV.some((n) => n.href === first) ? first : "/";
}
