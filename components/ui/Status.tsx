import type { Status as S } from "@/lib/domain/format";

/** Live: gold dot + bold "Tiešraide" (never gold alone). Otherwise the relative or short date. */
export function Status({ s, className = "" }: { s: S; className?: string }) {
  return s.live ? (
    <span className={`status live ${className}`}>
      <span className="dot" aria-hidden="true" />
      {s.text}
    </span>
  ) : (
    <span className={`status ${className}`}>{s.text}</span>
  );
}

export function LiveDot() {
  return <span className="dot" aria-hidden="true" />;
}
