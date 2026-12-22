"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import {
  endRound,
  finishBout,
  finishEvent,
  reopenBout,
  startBout,
  startRound,
  type LiveResult,
} from "@/app/admin/sacensibas/[id]/tiesraide/actions";
import { SIDE, cornerName } from "@/components/admin/BoutEditor";
import type { AdminBout } from "@/lib/admin/data";

const METHOD = { KO: "KO/TKO", SUB: "Padošanās", DQ: "Diskvalifikācija", DEC: "Lēmums" } as const;
const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** The round clock: runs from round_started_at, stops at the round's length. */
export function RoundClock({ bout }: { bout: AdminBout }) {
  const limit = bout.round_minutes * 60000;
  const calc = () =>
    Math.min(
      limit,
      bout.clock_paused_ms +
        (bout.round_started_at ? Date.now() - new Date(bout.round_started_at).getTime() : 0),
    );
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setMs(calc());
    const first = setTimeout(tick, 0);
    const t = bout.round_started_at ? setInterval(tick, 500) : undefined;
    return () => {
      clearTimeout(first);
      if (t) clearInterval(t);
    };
    // calc reads only the bout's fields, listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bout.round_started_at, bout.clock_paused_ms, limit]);
  return (
    <span className="live-clock num" aria-label="Raunda laiks">
      {ms === null ? "–:––" : mmss(ms)}
      {ms !== null && ms >= limit && bout.round_started_at ? " (laiks beidzies)" : ""}
    </span>
  );
}

export function resultText(b: AdminBout): string {
  const r = b.result;
  if (!r) return "";
  if (r.winner === "nc") return `Bez rezultāta • ${r.round}. raunds ${r.time}`;
  if (r.winner === "draw") return `Neizšķirts • ${r.detail}`;
  const who = cornerName(b.corners.find((c) => c.corner === r.winner));
  return `Uzvar ${who} (${SIDE[r.winner].toLowerCase()}) • ${METHOD[(r.method ?? "DEC") as keyof typeof METHOD]}${
    r.method === "DEC"
      ? ` • ${r.detail}`
      : ` • ${r.round}. raunds ${r.time}${r.detail ? ` • ${r.detail}` : ""}`
  }`;
}

/** Bouts in order, the live one first; one main button for what comes next. */
export function LiveBoard({
  event,
  bouts,
}: {
  event: { id: string; status: string; slug: string };
  bouts: AdminBout[];
}) {
  const [msg, setMsg] = useState<LiveResult>({});
  const [pending, start] = useTransition();
  const [sheet, setSheet] = useState<string | null>(null);
  const live = bouts.find((b) => b.status === "live");
  const ordered = live ? [live, ...bouts.filter((b) => b !== live)] : bouts;
  const run = (fn: () => Promise<LiveResult>) => start(async () => setMsg(await fn()));

  return (
    <div className="live-board">
      <div className="adm-msgs" aria-live="polite">
        {msg.error && <p className="adm-err">{msg.error}</p>}
        {msg.ok && <p className="adm-ok">{msg.ok}</p>}
      </div>
      {event.status === "draft" && (
        <p className="adm-warn">
          Pasākums ir melnraksts: vispirms to publicējiet sadaļā Pamatinfo.
        </p>
      )}
      <ol className="adm-list live-list">
        {ordered.map((b) => {
          const red = b.corners.find((c) => c.corner === "red");
          const blue = b.corners.find((c) => c.corner === "blue");
          const running = !!b.round_started_at;
          const round = b.current_round ?? 0;
          const scored = new Set(b.cards.map((c) => c.round));
          return (
            <li className={`adm-row live-row${b.status === "live" ? " is-live" : ""}`} key={b.id}>
              <div className="main">
                <div className="name">
                  <span className="num">{b.position + 1}.</span>{" "}
                  <span className="corner-tag red">{SIDE.red}</span> {cornerName(red)}{" "}
                  <span className="vs">pret</span>{" "}
                  <span className="corner-tag blue">{SIDE.blue}</span> {cornerName(blue)}
                </div>
                <div className="meta">
                  {b.status === "scheduled" &&
                    `${b.rounds} × ${String(b.round_minutes).replace(".", ",")} min • gaida`}
                  {b.status === "live" && (
                    <>
                      {round === 0
                        ? "Cīņa sākta, 1. raunds vēl nav sākts"
                        : running
                          ? `${round}. raunds notiek • `
                          : `Pēc ${round}. raunda • `}
                      {round > 0 && <RoundClock bout={b} />}
                      {round > 0 && ` • novērtēti raundi: ${scored.size}/${round}`}
                    </>
                  )}
                  {b.status === "finished" && resultText(b)}
                </div>
              </div>
              <div className="acts">
                {b.status === "scheduled" && (
                  <button
                    className="btn btn-gold"
                    type="button"
                    disabled={pending || !!live || event.status === "draft"}
                    onClick={() => run(() => startBout(b.id))}
                  >
                    Sākt cīņu
                  </button>
                )}
                {b.status === "live" && running && (
                  <button
                    className="btn btn-gold"
                    type="button"
                    disabled={pending}
                    onClick={() => run(() => endRound(b.id))}
                  >
                    Beigt raundu
                  </button>
                )}
                {b.status === "live" && !running && round < b.rounds && (
                  <button
                    className="btn btn-gold"
                    type="button"
                    disabled={pending}
                    onClick={() => run(() => startRound(b.id))}
                  >
                    Sākt {round + 1}. raundu
                  </button>
                )}
                {b.status === "live" && round > 0 && (
                  <Link
                    className="btn btn-black"
                    href={`/admin/sacensibas/${event.id}/tiesraide/${b.id}`}
                  >
                    {round === b.rounds && !running ? "Punkti un lēmums" : "Vērtēt raundus"}
                  </Link>
                )}
                {b.status === "live" && (
                  <button
                    className="btn btn-outline"
                    type="button"
                    aria-expanded={sheet === b.id}
                    onClick={() => setSheet(sheet === b.id ? null : b.id)}
                  >
                    Rezultāts
                  </button>
                )}
                {b.status === "finished" && (
                  <button
                    className="btn btn-outline sm"
                    type="button"
                    disabled={pending || (!!live && live.id !== b.id)}
                    onClick={() => {
                      if (confirm("Atcelt rezultātu? Cīņa atkal notiks tajā raundā, kurā beidzās."))
                        run(() => reopenBout(b.id));
                    }}
                  >
                    Atcelt rezultātu
                  </button>
                )}
              </div>
              {sheet === b.id && b.status === "live" && (
                <ResultSheet
                  bout={b}
                  onDone={(r) => {
                    setMsg(r);
                    if (!r.error) setSheet(null);
                  }}
                />
              )}
            </li>
          );
        })}
      </ol>
      <div className="row-btns">
        <Link className="btn btn-outline" href={`/sacensibas/${event.slug}`}>
          Publiskā lapa
        </Link>
        {event.status === "live" && (
          <button
            className="btn btn-black"
            type="button"
            disabled={pending || !!live}
            onClick={() => {
              const left = bouts.filter((b) => b.status === "scheduled").length;
              if (
                confirm(
                  left ? `Pabeigt pasākumu? ${left} cīņas vēl nav notikušas.` : "Pabeigt pasākumu?",
                )
              )
                run(() => finishEvent(event.id));
            }}
          >
            Pabeigt pasākumu
          </button>
        )}
      </div>
    </div>
  );
}

/** KO/TKO, submission, disqualification or no contest; a decision comes from the cards. */
function ResultSheet({ bout, onDone }: { bout: AdminBout; onDone: (r: LiveResult) => void }) {
  const last = Math.max(bout.current_round ?? 1, 1);
  const [winner, setWinner] = useState<"red" | "blue" | "nc">("red");
  const [method, setMethod] = useState<"KO" | "SUB" | "DQ">("KO");
  const [round, setRound] = useState(last);
  const [time, setTime] = useState(bout.round_started_at ? "" : mmss(bout.clock_paused_ms));
  const [detail, setDetail] = useState("");
  const [pending, start] = useTransition();
  const lost = bout.cards.filter((c) => c.round >= round);
  const lostRounds = [...new Set(lost.map((c) => c.round))].sort();
  return (
    <form
      className="adm-form adm-card result-sheet"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () =>
          onDone(await finishBout(bout.id, { winner, method, round, time, detail })),
        );
      }}
    >
      <h3 className="adm-h3">Rezultāts bez lēmuma</h3>
      <p className="adm-note">
        Lēmumu pēc punktiem apstiprina vērtēšanas lapā, kad visi raundi novērtēti.
      </p>
      <div className="adm-grid">
        <label className="field">
          <span>Uzvarētājs</span>
          <select value={winner} onChange={(e) => setWinner(e.target.value as typeof winner)}>
            <option value="red">
              {SIDE.red}: {cornerName(bout.corners.find((c) => c.corner === "red"))}
            </option>
            <option value="blue">
              {SIDE.blue}: {cornerName(bout.corners.find((c) => c.corner === "blue"))}
            </option>
            <option value="nc">Bez rezultāta</option>
          </select>
        </label>
        {winner !== "nc" && (
          <label className="field">
            <span>Kā beidzās</span>
            <select value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
              <option value="KO">KO/TKO</option>
              <option value="SUB">Padošanās</option>
              <option value="DQ">Diskvalifikācija</option>
            </select>
          </label>
        )}
        <label className="field">
          <span>Raunds</span>
          <select value={round} onChange={(e) => setRound(Number(e.target.value))}>
            {Array.from({ length: last }, (_, i) => i + 1).map((r) => (
              <option key={r} value={r}>
                {r}.
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Laiks raundā (m:ss)</span>
          <input
            value={time}
            onChange={(e) => setTime(e.target.value)}
            placeholder="2:31"
            inputMode="numeric"
            required
          />
        </label>
      </div>
      <label className="field">
        <span>Sīkāk (nav obligāti)</span>
        <input
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          placeholder="piem. TKO (sitieni)"
        />
      </label>
      {lostRounds.length > 0 && (
        <p className="adm-warn">
          Uzmanību: tiesnešu kartītes par {lostRounds.join(", ")}. raundu tiks dzēstas, un, ja
          rezultātu vēlāk atcels, tās neatgriezīsies.
        </p>
      )}
      <div className="row-btns">
        <button className="btn btn-black" type="submit" disabled={pending}>
          {pending ? "Saglabā…" : "Apstiprināt rezultātu"}
        </button>
      </div>
    </form>
  );
}
