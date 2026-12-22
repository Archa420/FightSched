import type { ReactNode } from "react";
import { BackLink } from "./Bits";

/**
 * Ink detail header for bout, fighter and team pages: back link, badge row, big title, info lines,
 * call to action. Plain ink, no photo (the sport photos never stand next to a fighter's name).
 * `below` sits under the header (stat band).
 */
export function PageHead({
  back,
  top,
  title,
  sub,
  lines = [],
  cta,
  below,
  className = "",
}: {
  back: { href: string; label: string };
  top?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  lines?: ReactNode[];
  cta?: ReactNode;
  below?: ReactNode;
  className?: string;
}) {
  return (
    <>
      <header className={`ehead dark ${className}`}>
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
