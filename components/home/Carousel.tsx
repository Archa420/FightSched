"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

/**
 * Horizontal row of cards. Native scroll with snap (so phones swipe); ‹ › arrows appear only
 * when the row overflows and scroll by one card.
 */
export function Carousel({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ over: false, start: true, end: true });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () =>
      setEdge({
        over: el.scrollWidth > el.clientWidth + 1,
        start: el.scrollLeft <= 1,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
      });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    el.addEventListener("scroll", update, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, []);

  const step = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    const by = card ? card.getBoundingClientRect().width + 16 : el.clientWidth;
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * by, behavior: smooth ? "smooth" : "auto" });
  };

  return (
    <div className="carousel">
      {edge.over ? (
        <div className="car-arrows">
          <button
            type="button"
            aria-label="Iepriekšējās"
            disabled={edge.start}
            onClick={() => step(-1)}
          >
            <Icon name="prev" />
          </button>
          <button type="button" aria-label="Nākamās" disabled={edge.end} onClick={() => step(1)}>
            <Icon name="next" />
          </button>
        </div>
      ) : null}
      <div className="car-track" ref={ref} role="list" aria-label={label}>
        {children}
      </div>
    </div>
  );
}
