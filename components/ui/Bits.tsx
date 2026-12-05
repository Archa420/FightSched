import Link from "next/link";
import type { ReactNode } from "react";
import type { Ev } from "@/lib/data";
import { dateBlock } from "@/lib/domain/format";
import { Icon } from "./Icon";

/** Small uppercase back link on detail pages. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link className="back" href={href}>
      <Icon name="back" />
      {label}
    </Link>
  );
}

/** Ink date block: white day, gold month. */
export function DateBlock({ e }: { e: Ev }) {
  const d = dateBlock(e);
  return (
    <span className="date dark" aria-hidden="true">
      <b className="num">{d.day}</b>
      <small>{d.month}</small>
    </span>
  );
}

/** White stat band: five numbers. `lead` marks the one the prototype highlighted. */
export function StatBand({ items }: { items: [ReactNode, string, boolean?][] }) {
  return (
    <div className="statband">
      {items.map(([v, l, lead], k) => (
        <span className={`st${lead ? " st-lead" : ""}`} key={k}>
          <b className="num">{v}</b>
          <small className="label">{l}</small>
        </span>
      ))}
    </div>
  );
}

export function SectionHead({
  title,
  href,
  more,
  aside,
  id,
  as: H = "h2",
}: {
  title: ReactNode;
  href?: string;
  more?: string;
  aside?: ReactNode;
  id?: string;
  as?: "h2" | "h3";
}) {
  return (
    <div className="sec-head">
      <H className="sec-title" id={id}>
        {title}
      </H>
      {aside}
      {href && more ? (
        <Link className="more" href={href}>
          {more}
          <Icon name="arrow" />
        </Link>
      ) : null}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

/** Surname big, first name small above it (long-name safe). */
export function Name({ full, className = "" }: { full: string; className?: string }) {
  const parts = full.split(" ");
  const last = parts.length > 1 ? parts.slice(-1)[0] : full;
  const first = parts.length > 1 ? parts.slice(0, -1).join(" ") : "";
  return (
    <span className={`nm ${className}`}>
      {first ? <span className="nm-first">{first}</span> : null}
      <span className="nm-last">{last}</span>
    </span>
  );
}
