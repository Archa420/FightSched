"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Icon } from "@/components/ui/Icon";

export type Sheet = { title: string; body: ReactNode };
const Open = createContext<(key: string) => void>(() => {});

/**
 * Hosts the bout popup for one page. Rows and bracket boxes call open(key); the sheets were
 * rendered on the server. Closes on the backdrop, ×, "Aizvērt", Esc and on navigation; focus
 * goes to × on open and back to the row on close.
 */
export function BoutDialogs({
  eventId,
  sheets,
  children,
}: {
  eventId: string;
  sheets: Record<string, Sheet>;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const [key, setKey] = useState<string | null>(null);
  const path = usePathname();

  const open = useCallback((k: string) => {
    trigger.current = document.activeElement as HTMLElement | null;
    setKey(k);
  }, []);
  const close = useCallback(() => ref.current?.close(), []);

  useEffect(() => {
    const dlg = ref.current;
    if (key && dlg && !dlg.open) {
      dlg.showModal();
      document.body.style.overflow = "hidden";
      dlg.querySelector<HTMLElement>(".x")?.focus();
    }
  }, [key]);

  // The prototype closed the popup on every hash change.
  useEffect(() => close(), [path, close]);

  const onClose = () => {
    document.body.style.overflow = "";
    setKey(null);
    trigger.current?.focus();
  };
  const sheet = key ? sheets[key] : null;

  return (
    <Open value={open}>
      {children}
      <dialog
        ref={ref}
        className="sheet"
        aria-labelledby="mt"
        onClose={onClose}
        onClick={(ev) => {
          if (ev.target === ev.currentTarget) close(); // backdrop
        }}
      >
        {sheet ? (
          <div className="sheet-in">
            <div className="sheet-head dark">
              <h2 className="sheet-title" id="mt">
                {sheet.title}
              </h2>
              <button type="button" className="x" aria-label="Aizvērt" onClick={close}>
                <Icon name="x" />
              </button>
            </div>
            <div className="sheet-body">{sheet.body}</div>
            <div className="sheet-foot">
              <button type="button" className="btn btn-outline" onClick={close}>
                Aizvērt
              </button>
              <Link
                className="btn btn-black"
                href={`/sacensibas/${eventId}/${key!.split("-").pop()}`}
              >
                Skatīt cīņu
              </Link>
            </div>
          </div>
        ) : null}
      </dialog>
    </Open>
  );
}

/** A button that opens the popup for bout `k` ("eventId-index"). */
export function OpenBout({
  k,
  className,
  label,
  children,
}: {
  k: string;
  className: string;
  label?: string;
  children: ReactNode;
}) {
  const open = useContext(Open);
  return (
    <button
      type="button"
      className={className}
      aria-haspopup="dialog"
      aria-label={label}
      data-bout={k}
      onClick={() => open(k)}
    >
      {children}
    </button>
  );
}
