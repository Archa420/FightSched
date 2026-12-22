"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  decisionPreview,
  finishByDecision,
  submitRound,
  type Card,
} from "@/app/admin/sacensibas/[id]/tiesraide/actions";
import { SIDE, cornerName } from "@/components/admin/BoutEditor";
import { RoundClock, resultText } from "@/components/admin/LiveBoard";
import type { AdminBout } from "@/lib/admin/data";
import { useRoundQueue } from "@/lib/admin/offline-queue";

const MAIN: [number, number][] = [
  [10, 9],
  [9, 10],
  [10, 8],
  [8, 10],
  [10, 10],
];
const RARE: [number, number][] = [
  [10, 7],
  [7, 10],
];

/**
 * One row of big buttons per judge, then "Apstiprināt raundu". Confirmed rounds go through the
 * offline queue: "Saglabāts" only once the server has them.
 */
export function ModeratorScoring({ eventId, bout }: { eventId: string; bout: AdminBout }) {
  const judges = bout.judges.filter((j) => j.official);
  const running = !!bout.round_started_at;
  // Rounds that can be scored: every round that has ended.
  const lastEnded = running ? (bout.current_round ?? 1) - 1 : (bout.current_round ?? 0);
  const serverRounds = useMemo(() => new Set(bout.cards.map((c) => c.round)), [bout.cards]);
  const send = (round: number, cards: Card[]) => submitRound(bout.id, round, cards);
  const q = useRoundQueue<Card>(bout.id, send);
  const waiting = new Set(q.queue.map((x) => x.round));
  const firstOpen =
    Array.from({ length: lastEnded }, (_, i) => i + 1).find(
      (r) => !serverRounds.has(r) && !waiting.has(r),
    ) ?? Math.max(lastEnded, 1);
  const [round, setRound] = useState(firstOpen);
  // The page stays mounted when the moderator goes back to the board and returns (Next keeps the
  // previous route alive): once another round has ended, move to the first round still open.
  useEffect(() => {
    Promise.resolve().then(() => setRound(firstOpen));
    // Only when a round ends, not on every pick or queue change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastEnded]);
  const [picked, setPicked] = useState<Record<string, [number, number]>>({});
  const [more, setMore] = useState(false);

  // Picks for the chosen round: what the server has, else nothing yet. Reset only when the round
  // or that round's cards on the server change, not on every refresh of the page's data, so a
  // pick made meanwhile is never lost.
  const serverKey = bout.cards
    .filter((c) => c.round === round)
    .map((c) => `${c.official_id}:${c.red}-${c.blue}`)
    .sort()
    .join(",");
  useEffect(() => {
    const p: Record<string, [number, number]> = {};
    for (const c of bout.cards) if (c.round === round) p[c.official_id] = [c.red, c.blue];
    const queued = q.queue.find((x) => x.round === round);
    for (const c of queued?.cards ?? []) p[c.official_id] = [c.red, c.blue];
    Promise.resolve().then(() => setPicked(p));
    // Only when the round or its server cards change; the queue is read once here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, serverKey]);

  const complete = judges.length > 0 && judges.every((j) => picked[j.official!.id]);
  const red = cornerName(bout.corners.find((c) => c.corner === "red"));
  const blue = cornerName(bout.corners.find((c) => c.corner === "blue"));
  const allScored =
    !running &&
    bout.current_round === bout.rounds &&
    Array.from({ length: bout.rounds }, (_, i) => i + 1).every((r) => serverRounds.has(r));

  const confirmRound = () => {
    const cards = judges.map((j) => {
      const [r, b] = picked[j.official!.id];
      return { official_id: j.official!.id, red: r, blue: b };
    });
    q.enqueue(round, cards);
    const next = round + 1;
    if (next <= lastEnded) setRound(next);
  };

  if (bout.status === "finished")
    return (
      <div className="adm-card">
        <p className="adm-ok">Cīņa beigusies: {resultText(bout)}</p>
        <Link className="btn btn-black" href={`/admin/sacensibas/${eventId}/tiesraide`}>
          Atpakaļ uz tiešraidi
        </Link>
      </div>
    );

  return (
    <div className="scoring">
      {q.offline && (
        <p className="adm-warn offline-bar" role="status">
          Nav savienojuma
          {q.queue.length > 0
            ? `, ${q.queue.length} ${q.queue.length === 1 ? "raunds gaida" : "raundi gaida"} nosūtīšanu`
            : ""}
          .
        </p>
      )}
      {!q.offline && q.queue.length > 0 && (
        <p className="adm-note" role="status">
          Sūta… ({q.queue.length})
        </p>
      )}
      {q.refused && <p className="adm-err">{q.refused}</p>}

      <div className="score-head">
        <div className="side red">
          <span className="corner-tag red">{SIDE.red}</span>
          <strong>{red}</strong>
        </div>
        <div className="side blue">
          <span className="corner-tag blue">{SIDE.blue}</span>
          <strong>{blue}</strong>
        </div>
      </div>
      <p className="adm-note">
        {running ? (
          <>
            Notiek {bout.current_round}. raunds • <RoundClock bout={bout} />
          </>
        ) : lastEnded === 0 ? (
          "Vēl neviens raunds nav beidzies."
        ) : (
          `Pēc ${lastEnded}. raunda`
        )}
      </p>

      {lastEnded > 0 && (
        <>
          <div className="round-tabs" role="tablist" aria-label="Raunds">
            {Array.from({ length: lastEnded }, (_, i) => i + 1).map((r) => (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={r === round}
                className={`btn sm ${r === round ? "btn-black" : "btn-outline"}`}
                onClick={() => setRound(r)}
              >
                {r}. raunds
                {waiting.has(r) ? " • gaida" : serverRounds.has(r) ? " • saglabāts" : ""}
              </button>
            ))}
          </div>

          <div className="judge-rows">
            {judges.map((j) => {
              const id = j.official!.id;
              const cur = picked[id];
              return (
                <fieldset className="judge-row" key={id}>
                  <legend>
                    {j.seat}. {j.official!.full_name}
                  </legend>
                  <div className="score-btns">
                    {[...MAIN, ...(more ? RARE : [])].map(([r, b]) => {
                      const on = cur && cur[0] === r && cur[1] === b;
                      return (
                        <button
                          key={`${r}-${b}`}
                          type="button"
                          className={`score-btn${on ? " on" : ""}`}
                          aria-pressed={!!on}
                          aria-label={`${j.official!.full_name}: ${SIDE.red.toLowerCase()} ${r}, ${SIDE.blue.toLowerCase()} ${b}`}
                          onClick={() => setPicked((p) => ({ ...p, [id]: [r, b] }))}
                        >
                          {r}-{b}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
          </div>
          <p className="adm-note">Pirmais skaitlis: sarkanais stūris, otrais: zilais stūris.</p>
          <div className="row-btns">
            <button className="btn btn-outline sm" type="button" onClick={() => setMore((m) => !m)}>
              {more ? "Mazāk" : "Vēl (10-7, 7-10)"}
            </button>
            <button
              className="btn btn-gold big"
              type="button"
              disabled={!complete}
              onClick={confirmRound}
            >
              Apstiprināt {round}. raundu
            </button>
          </div>
          {q.confirmed.includes(round) && !waiting.has(round) && serverRounds.has(round) && (
            <p className="adm-ok">{round}. raunds saglabāts.</p>
          )}
        </>
      )}

      {allScored && q.queue.length === 0 && <Decision boutId={bout.id} />}

      <div className="row-btns">
        <Link className="btn btn-outline" href={`/admin/sacensibas/${eventId}/tiesraide`}>
          Atpakaļ uz tiešraidi
        </Link>
      </div>
    </div>
  );
}

/** After the last round: the decision the cards give, and the moderator confirms it. */
function Decision({ boutId }: { boutId: string }) {
  const [d, setD] = useState<{
    winner?: string;
    detail?: string;
    complete?: boolean;
    error?: string;
  } | null>(null);
  const [res, setRes] = useState<{ error?: string; ok?: string }>({});
  const [pending, start] = useTransition();
  useEffect(() => {
    let live = true;
    decisionPreview(boutId).then((x) => live && setD(x));
    return () => {
      live = false;
    };
  }, [boutId]);
  if (!d) return <p className="adm-note">Aprēķina lēmumu…</p>;
  if (d.error) return <p className="adm-err">{d.error}</p>;
  const who = d.winner === "red" ? SIDE.red : d.winner === "blue" ? SIDE.blue : "Neizšķirts";
  return (
    <div className="adm-card decision">
      <h3 className="adm-h3">Lēmums pēc kartītēm</h3>
      <p className="decision-line">
        {d.winner === "draw" ? "Neizšķirts" : `Uzvar: ${who} stūris`} • {d.detail}
      </p>
      {res.error && <p className="adm-err">{res.error}</p>}
      <button
        className="btn btn-gold big"
        type="button"
        disabled={pending || !d.complete}
        onClick={() => start(async () => setRes(await finishByDecision(boutId)))}
      >
        Apstiprināt lēmumu
      </button>
    </div>
  );
}
