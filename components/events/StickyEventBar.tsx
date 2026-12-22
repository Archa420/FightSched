"use client";

import { useEffect, useState } from "react";
import { SaveButton } from "@/components/ui/Fav";

/** White bar that slides in once the event header (#ev-head) has scrolled away. */
export function StickyEventBar({
  id,
  name,
  line,
  image,
}: {
  id: string;
  name: string;
  line: string;
  image: { src: string; sport: boolean } | null;
}) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const head = document.getElementById("ev-head");
    if (!head) return;
    const io = new IntersectionObserver(([en]) => setShow(!en.isIntersecting), {
      rootMargin: "-72px 0px 0px 0px",
    });
    io.observe(head);
    return () => io.disconnect();
  }, []);
  return (
    <div className={`evbar${show ? " show" : ""}`} aria-hidden={!show} inert={!show}>
      <div className="wrap evbar-in">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={`evbar-img${image.sport ? " sport" : ""}`} src={image.src} alt="" />
        ) : null}
        <span className="evbar-txt">
          <b>{name}</b>
          <small>{line}</small>
        </span>
        <SaveButton k="e" id={id} variant="gold" />
      </div>
    </div>
  );
}
