import type { Demo, Ev } from "@/lib/data";
import { boutTag, boutTitleText, detail, evShort } from "@/lib/domain/format";
import { TagLine } from "@/components/events/TagLine";
import { ScoreAside, ScoreTable, VsBox, hasScores } from "./BoutParts";

/** Popup body for one bout (the prototype's openBout markup, minus the frame). */
export function boutSheet(d: Demo, e: Ev, i: number) {
  const bt = e.bouts[i];
  const scored = hasScores(d, e, bt);
  return {
    title: boutTitleText(d, e, i),
    body: (
      <>
        <div className="sheet-sub">
          <TagLine parts={boutTag(d, e, i)} />
          <p className="muted">
            {e.n} • {evShort(e)}
          </p>
        </div>
        <VsBox d={d} e={e} bt={bt} links={false} />
        {bt.res ? <p className="outcome">{detail(bt.res)}</p> : null}
        <div className="sheet-sec">
          <div className="sec-head">
            <h3 className="sec-title sm">{scored ? "Tiesnešu punkti" : "Tiesneši"}</h3>
            {scored ? <ScoreAside d={d} bt={bt} /> : null}
          </div>
          <ScoreTable d={d} e={e} i={i} />
        </div>
      </>
    ),
  };
}
