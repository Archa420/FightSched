import Image from "next/image";
import type { CSSProperties } from "react";
import type { Demo } from "@/lib/data";
import { sportCards } from "@/lib/domain/sport-cards";
import { Icon } from "@/components/ui/Icon";
import { SportLink } from "./SportLink";

/**
 * Sport cards across the top of the home page: a black and white photo over a gold, ink or grey
 * field with the sport, its next event and counts. Text never sits on the photo. A sport without
 * a photo keeps only its field.
 */
export function SportCards({ d }: { d: Demo }) {
  const cards = sportCards(d);
  return (
    <nav className={`sports n${cards.length}`} aria-label="Sporta veidi">
      {cards.map((c) => (
        <SportLink key={c.key} sport={c.key} className={`sc ${c.tone}`}>
          {c.photo ? (
            <span
              className="sc-pic"
              style={{ "--pos": c.photo.pos, "--pos-m": c.photo.posPhone } as CSSProperties}
            >
              <Image
                src={c.photo.src}
                width={c.photo.width}
                height={c.photo.height}
                alt=""
                loading="eager"
                fetchPriority="high"
                sizes="(max-width: 760px) 46vw, 34vw"
              />
            </span>
          ) : null}
          <span className="sc-tx">
            <b className="sc-n">{c.name}</b>
            {c.next ? (
              <span className="sc-nx">
                <span className="sc-wh">
                  {c.next.live ? (
                    <span className="status live">
                      <span className="dot" aria-hidden="true" />
                      Tiešraide
                    </span>
                  ) : (
                    c.next.when
                  )}
                </span>
                <b>{c.next.name}</b>
                {c.next.main ? <span>{c.next.main}</span> : null}
              </span>
            ) : (
              <span className="sc-nx">
                <span>Nav gaidāmu sacensību</span>
              </span>
            )}
            <span className="sc-ft">
              <span>
                Gaidāmās: {c.upcoming} • Cīkstoņi: {c.fighters}
              </span>
              <Icon name="arrow" />
            </span>
          </span>
        </SportLink>
      ))}
    </nav>
  );
}
