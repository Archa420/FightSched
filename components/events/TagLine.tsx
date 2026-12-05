import { Fragment } from "react";
import type { TagPart } from "@/lib/domain/format";

/** "Galvenā cīņa • Titula cīņa • Revanšs • Sieviešu salmu svars". The title is set bold. */
export function TagLine({ parts, className = "" }: { parts: TagPart[]; className?: string }) {
  return (
    <p className={`tagline ${className}`}>
      {parts.map((p, k) => (
        <Fragment key={k}>
          {k ? " • " : null}
          {p.title ? <b className="tag-title">{p.text}</b> : p.text}
        </Fragment>
      ))}
    </p>
  );
}
