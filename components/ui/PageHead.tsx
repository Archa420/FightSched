import type { ReactNode } from "react";
import { BackLink } from "./Bits";

const RING = "/img/ring.jpg";

/**
 * Ink detail header (the prototype's pageHero), the same frame as the event header: back link,
 * badge row, big title, info lines, call to action. `below` sits under the header (stat band).
 */
export function PageHead({
  back,
  top,
  title,
  sub,
  lines = [],
  cta,
  image,
  below,
  className = "",
}: {
  back: { href: string; label: string };
  top?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  lines?: ReactNode[];
  cta?: ReactNode;
  image?: string | null;
  below?: ReactNode;
  className?: string;
}) {
  return (
    <>
      <header className={`ehead dark ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="ehead-bg" src={image || RING} alt="" />
        <div className="wrap ehead-in">
          <BackLink href={back.href} label={back.label} />
          {top ? <div className="ehead-top">{top}</div> : null}
          <h1 className="ehead-t">{title}</h1>
          {sub}
          {lines.length ? (
            <div className="ehead-lines">
              {lines.map((l, k) => (
                <span key={k}>{l}</span>
              ))}
            </div>
          ) : null}
          {cta ? <div className="ehead-cta">{cta}</div> : null}
        </div>
      </header>
      {below}
    </>
  );
}
