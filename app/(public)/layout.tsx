import { Suspense } from "react";
import {
  Belt,
  Footer,
  LegacyHash,
  MobileTopBar,
  MobileTopBarView,
  TabBar,
  TabBarView,
  TopBar,
  TopBarView,
} from "@/components/shell/Shell";
import { FiltersProvider } from "@/lib/client/filters";

// Desktop: ink top bar across the page. Phone: ink top bar + ink bottom tab bar. The belt pattern
// sits under the header.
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
      <Belt />
      <main className="page-main" id="main">
        {children}
      </main>
      <Footer />
      <Suspense fallback={<TabBarView section={null} />}>
        <TabBar />
      </Suspense>
      <Suspense fallback={null}>
        <LegacyHash />
      </Suspense>
    </FiltersProvider>
  );
}
