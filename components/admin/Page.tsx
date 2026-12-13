import type { ReactNode } from "react";

/** A panel page's heading, with its main actions on the right. */
export function AdminHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="adm-head">
      <h1>{title}</h1>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

export function Loading() {
  return <p className="adm-empty">Ielādē…</p>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="adm-empty">{children}</p>;
}
