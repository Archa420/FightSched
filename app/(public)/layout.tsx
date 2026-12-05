import { Suspense } from "react";
import {
  Footer,
  LegacyHash,
  MobileTopBar,
  MobileTopBarView,
  TabBar,
  TabBarView,
  TopBar,
  TopBarView,
} from "@/components/shell/Shell";
import { Promo } from "@/components/shell/Promo";
import { FiltersProvider } from "@/lib/client/filters";

// Desktop: white top bar at content width. Phone: top bar + bottom tab bar.
// The promo bar is fixed to the bottom (above the tab bar on phones).
// The bars read the URL, so each streams in; the fallback is the same bar without an active item.
export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <FiltersProvider>
      <Suspense fallback={<TopBarView section={null} />}>
        <TopBar />
      </Suspense>
      <Suspense fallback={<MobileTopBarView section={null} />}>
        <MobileTopBar />
      </Suspense>
      <main className="page-main" id="main">
        {children}
      </main>
      <Footer />
      <Suspense fallback={null}>
        <Promo />
      </Suspense>
      <Suspense fallback={<TabBarView section={null} />}>
        <TabBar />
      </Suspense>
      <Suspense fallback={null}>
        <LegacyHash />
      </Suspense>
    </FiltersProvider>
  );
}
