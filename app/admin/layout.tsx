import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminNav, type NavItem } from "@/components/admin/AdminNav";
import { NotConfigured } from "@/components/admin/NotConfigured";
import { getSession, supabaseConfigured } from "@/lib/admin/session";

export const metadata: Metadata = { title: { default: "Panelis", template: "%s • Panelis" } };

// The shell is static; the menu reads the session, so it streams in behind its own boundary.
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <header className="adm-top">
        <div className="wrap adm-top-in">
          <Link className="wordmark" href="/">
            Cīņu kalendārs
          </Link>
          <Suspense fallback={null}>
            <Menu />
          </Suspense>
        </div>
      </header>
      <main className="wrap adm-main" id="main">
        {supabaseConfigured() ? children : <NotConfigured />}
      </main>
    </>
  );
}

async function Menu() {
  const s = await getSession();
  if (!s) return null;
  const items: NavItem[] = [];
  if (s.isCoach) {
    items.push({ href: "/admin/cikstoni", label: "Mani cīkstoņi" });
    items.push({ href: "/admin/pieteikumi", label: "Mani pieteikumi" });
  }
  if (s.isAdmin || s.fedIds.length > 0) {
    items.push({ href: "/admin", label: "Gaida apstiprinājumu" });
    items.push({ href: "/admin/sacensibas", label: "Sacensības" });
  }
  if (s.isAdmin || s.fedIds.length > 0 || s.modEventIds.length > 0)
    items.push({ href: "/admin/tiesraide", label: "Tiešraide" });
  if (s.isAdmin) items.push({ href: "/admin/federacijas", label: "Federācijas" });
  return <AdminNav items={items} name={s.name} />;
}
